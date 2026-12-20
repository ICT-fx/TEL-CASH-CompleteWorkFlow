-- ========================================
-- TEL & CASH — Migration 046
-- CRM e-mail (déc. 2026) : newsletter avec double opt-in, liste d'exclusion,
-- file d'envoi idempotente (demande d'avis J+10 après expédition effective),
-- journal des événements du prestataire (webhooks Resend).
--
-- Réversible : voir le bloc DOWN en bas (commenté).
-- Aucune donnée existante n'est modifiée ; les tables sont réservées au
-- serveur (RLS activée, aucune politique pour anon / authenticated).
-- ========================================

-- 1) Date d'expédition effective -------------------------------------------
-- Domicile : moment où le n° Chronopost réel est rattaché et l'e-mail
-- « commande expédiée » part (shipping-label ou cron boxtal-tracking).
-- Jamais la date d'achat, de paiement ni de création du bordereau seule.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS shipped_at TIMESTAMPTZ;

COMMENT ON COLUMN public.orders.shipped_at IS
  'Expédition effective (domicile) : n° transporteur réel rattaché + e-mail « expédiée » envoyé. Base du J+10.';

-- 2) Abonnés newsletter ------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email                TEXT NOT NULL,
  email_normalized     TEXT NOT NULL,
  status               TEXT NOT NULL DEFAULT 'pending'
                       CHECK (status IN ('pending', 'subscribed', 'unsubscribed', 'bounced', 'complained')),
  source               TEXT NOT NULL DEFAULT 'site',
  -- Preuve du consentement (CNIL) : texte exact affiché, sa version, l'heure.
  consent_text         TEXT,
  consent_version      TEXT,
  consent_at           TIMESTAMPTZ,
  consent_ip_hash      TEXT,
  confirm_token_hash   TEXT,
  confirm_sent_at      TIMESTAMPTZ,
  confirm_send_count   INT NOT NULL DEFAULT 0,
  confirmed_at         TIMESTAMPTZ,
  unsubscribed_at      TIMESTAMPTZ,
  unsubscribe_token    UUID NOT NULL DEFAULT gen_random_uuid(),
  welcome_sent_at      TIMESTAMPTZ,
  profile_id           UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_newsletter_email ON public.newsletter_subscribers (email_normalized);
CREATE UNIQUE INDEX IF NOT EXISTS idx_newsletter_unsub_token ON public.newsletter_subscribers (unsubscribe_token);
CREATE INDEX IF NOT EXISTS idx_newsletter_confirm_token ON public.newsletter_subscribers (confirm_token_hash);
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

-- 3) Liste d'exclusion -------------------------------------------------------
-- scope 'marketing' : newsletter + demandes d'avis ; 'all' : tout sauf les
-- e-mails indispensables à une commande en cours (rebond définitif, plainte).
CREATE TABLE IF NOT EXISTS public.email_suppressions (
  email_normalized TEXT NOT NULL,
  scope            TEXT NOT NULL CHECK (scope IN ('marketing', 'review', 'all')),
  reason           TEXT NOT NULL CHECK (reason IN ('unsubscribe', 'hard_bounce', 'complaint', 'manual')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (email_normalized, scope)
);
ALTER TABLE public.email_suppressions ENABLE ROW LEVEL SECURITY;

-- 4) File d'envoi idempotente -----------------------------------------------
-- Une ligne par (type, commande) grâce à idempotency_key UNIQUE : un même
-- événement reçu deux fois ne peut produire qu'un envoi.
CREATE TABLE IF NOT EXISTS public.scheduled_emails (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind             TEXT NOT NULL,                         -- 'review_request_j10'
  idempotency_key  TEXT NOT NULL UNIQUE,                  -- 'review_request_j10:<order_id>'
  order_id         UUID REFERENCES public.orders(id) ON DELETE CASCADE,
  due_at           TIMESTAMPTZ NOT NULL,
  status           TEXT NOT NULL DEFAULT 'sending'
                   CHECK (status IN ('sending', 'sent', 'skipped', 'failed')),
  attempts         INT NOT NULL DEFAULT 0,
  next_attempt_at  TIMESTAMPTZ,
  last_error       TEXT,                                  -- sans adresse ni nom
  skip_reason      TEXT,
  sent_at          TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_scheduled_emails_retry ON public.scheduled_emails (next_attempt_at) WHERE status = 'failed';
ALTER TABLE public.scheduled_emails ENABLE ROW LEVEL SECURITY;

-- 5) Événements du prestataire (webhook Resend), idempotents par svix-id ------
CREATE TABLE IF NOT EXISTS public.email_events (
  provider_event_id TEXT PRIMARY KEY,
  type              TEXT NOT NULL,
  email_hash        TEXT,              -- SHA-256 de l'adresse, jamais l'adresse
  received_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.email_events ENABLE ROW LEVEL SECURITY;

-- DOWN (à exécuter à la main pour revenir en arrière) :
-- DROP TABLE IF EXISTS public.email_events;
-- DROP TABLE IF EXISTS public.scheduled_emails;
-- DROP TABLE IF EXISTS public.email_suppressions;
-- DROP TABLE IF EXISTS public.newsletter_subscribers;
-- ALTER TABLE public.orders DROP COLUMN IF EXISTS shipped_at;
