-- ========================================
-- TEL & CASH — Migration 047
-- Réponses aux messages clients depuis le back-office (déc. 2026)
-- Avant : le bouton « Répondre » de /admin/messages était un lien mailto:
-- qui ne faisait rien sans logiciel de messagerie installé, et la réponse
-- ne laissait aucune trace. Désormais la réponse est écrite dans le
-- back-office, envoyée au client par e-mail par le site, et gardée ici.
-- ========================================

CREATE TABLE IF NOT EXISTS public.contact_message_replies (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id   UUID NOT NULL REFERENCES public.contact_messages(id) ON DELETE CASCADE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  body         TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 10000),
  author_id    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  author_name  TEXT
);

CREATE INDEX IF NOT EXISTS idx_contact_message_replies_message
  ON public.contact_message_replies (message_id, created_at);

-- Accès réservé au serveur (clé service) : aucune politique pour anon / authenticated.
ALTER TABLE public.contact_message_replies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.contact_message_replies FROM anon, authenticated;

COMMENT ON TABLE public.contact_message_replies IS
  'Réponses envoyées par e-mail aux messages du formulaire /contact (écran /admin/messages). Supprimées avec le message.';
