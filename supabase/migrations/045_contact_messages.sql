-- ========================================
-- TEL & CASH — Migration 045
-- Boîte « Messages clients » du back-office (déc. 2026)
-- Chaque message du formulaire /contact est gardé en base, en plus de
-- l'e-mail envoyé à la boutique : plus aucun message perdu si l'e-mail
-- tombe en spam ou si l'envoi échoue.
-- ========================================

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  name         TEXT NOT NULL,
  email        TEXT NOT NULL,
  order_ref    TEXT,
  message      TEXT NOT NULL,
  email_sent   BOOLEAN NOT NULL DEFAULT false,
  email_error  TEXT,
  handled_at   TIMESTAMPTZ,
  handled_by   UUID REFERENCES public.profiles(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_created ON public.contact_messages (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contact_messages_todo ON public.contact_messages (created_at DESC) WHERE handled_at IS NULL;

-- Accès réservé au serveur (clé service) : aucune politique pour anon / authenticated.
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.contact_messages IS
  'Messages du formulaire /contact. Lus dans /admin/messages. Conservation : 3 ans max (RGPD), à purger.';
