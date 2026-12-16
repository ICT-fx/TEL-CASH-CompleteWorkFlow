-- =====================================================================
-- 044 — Prix d'achat réel par vente + comptes employés du back-office
-- (décembre 2026)
--
-- 1) order_items.purchase_price_real : prix d'achat RÉEL saisi par Édouard
--    sur chaque vente (il achète parfois un autre grade que celui affiché).
--    La marge se calcule désormais uniquement avec ce prix ; une vente sans
--    prix saisi est exclue des statistiques de marge.
--
-- 2) profiles.role accepte 'staff' (employé) et la table staff_access garde
--    les rubriques auxquelles chaque employé a accès. Seul un administrateur
--    (role = 'admin') crée les comptes et choisit les accès, depuis l'écran
--    Back-office › Équipe. is_admin() ne change pas : un employé n'a AUCUN
--    droit direct sur les tables (tout passe par les routes /api/admin, qui
--    utilisent la clé service et vérifient ses accès).
--
-- Sans risque : uniquement des ajouts. Le site déjà en ligne fonctionne
-- avant ET après cette migration. Rejouable (IF NOT EXISTS / IF EXISTS).
-- =====================================================================

BEGIN;

-- ── 1. Prix d'achat réel ──────────────────────────────────────────────
ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS purchase_price_real NUMERIC(10,2)
    CHECK (purchase_price_real IS NULL OR purchase_price_real >= 0),
  ADD COLUMN IF NOT EXISTS purchase_price_set_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS purchase_price_set_by UUID;  -- sans FK (cf. 041, E6)

-- ── 2. Rôle « employé » ───────────────────────────────────────────────
-- Retire l'ancienne contrainte sur role, quel que soit son nom.
DO $$
DECLARE c record;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%role%'
  LOOP
    EXECUTE format('ALTER TABLE public.profiles DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check CHECK (role IN ('customer', 'admin', 'staff'));

CREATE TABLE IF NOT EXISTS public.staff_access (
  user_id     UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  permissions TEXT[] NOT NULL DEFAULT '{}',
  created_by  UUID,
  updated_by  UUID,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.staff_access ENABLE ROW LEVEL SECURITY;

-- L'employé lit SA ligne (le middleware en a besoin) ; personne n'écrit
-- en direct : seules les routes admin (clé service) modifient les accès.
DROP POLICY IF EXISTS "Staff reads own access" ON public.staff_access;
CREATE POLICY "Staff reads own access"
  ON public.staff_access FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

REVOKE INSERT, UPDATE, DELETE ON public.staff_access FROM anon, authenticated;

COMMIT;

-- Vérification (doit renvoyer 2 lignes « oui ») :
-- SELECT 'purchase_price_real' AS quoi, CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns
--   WHERE table_name = 'order_items' AND column_name = 'purchase_price_real') THEN 'oui' ELSE 'non' END
-- UNION ALL
-- SELECT 'staff_access', CASE WHEN to_regclass('public.staff_access') IS NOT NULL THEN 'oui' ELSE 'non' END;
