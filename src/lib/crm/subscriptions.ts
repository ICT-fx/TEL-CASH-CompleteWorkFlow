// Opérations base de la newsletter (serveur). Les routes API restent minces.
import type { SupabaseClient } from '@supabase/supabase-js';
import { CONFIRM_TTL_DAYS, CONSENT_TEXT, CONSENT_VERSION, sha256 } from './newsletter';

export type SubscribeOutcome = 'subscribed' | 'already_subscribed' | 'blocked';

/**
 * Inscription directe (sans e-mail de confirmation, décision de Yanis du
 * 26/12/2026). La CNIL exige un consentement libre, spécifique et éclairé par
 * un acte positif (case non cochée), pas de double opt-in : on garde la preuve
 * (texte et version du consentement, date, IP hachée, source) et la
 * désinscription en un clic dans chaque envoi. Aucun e-mail ne part à
 * l'inscription. La réponse HTTP reste identique dans tous les cas pour ne
 * jamais révéler si une adresse est déjà inscrite.
 */
export async function subscribe(db: SupabaseClient, email: string, ctx: { ipHash: string; source: string }, now = new Date()): Promise<SubscribeOutcome> {
  const { data: sup } = await db.from('email_suppressions').select('scope, reason')
    .eq('email_normalized', email).eq('scope', 'all').maybeSingle();
  if (sup) return 'blocked'; // rebond définitif ou plainte : on n'écrit plus

  const { data: row } = await db.from('newsletter_subscribers').select('*').eq('email_normalized', email).maybeSingle();
  if (row?.status === 'subscribed') return 'already_subscribed';
  if (row?.status === 'bounced' || row?.status === 'complained') return 'blocked';

  const iso = now.toISOString();
  const fields = {
    email,
    email_normalized: email,
    status: 'subscribed',
    source: ctx.source,
    consent_text: CONSENT_TEXT,
    consent_version: CONSENT_VERSION,
    consent_at: iso,
    consent_ip_hash: ctx.ipHash,
    confirmed_at: iso,
    unsubscribed_at: null,
    confirm_token_hash: null,
    updated_at: iso,
  };
  const { error } = row
    ? await db.from('newsletter_subscribers').update(fields).eq('id', row.id)
    : await db.from('newsletter_subscribers').insert(fields);
  if (error) throw new Error(`newsletter : ${error.message}`);

  // Réinscription volontaire : on lève l'exclusion « désinscription » (pas les rebonds/plaintes).
  await db.from('email_suppressions').delete().eq('email_normalized', email).eq('reason', 'unsubscribe');
  return 'subscribed';
}

export type ConfirmOutcome = 'confirmed' | 'already' | 'expired' | 'invalid';

/**
 * Ancien lien de confirmation (inscriptions faites avant le 26/12/2026).
 * Valide l'inscription, sans mail de bienvenue (supprimé).
 */
export async function confirm(db: SupabaseClient, token: string, now = new Date()): Promise<ConfirmOutcome> {
  if (!token || token.length > 100) return 'invalid';
  const { data: row } = await db.from('newsletter_subscribers').select('*').eq('confirm_token_hash', sha256(token)).maybeSingle();
  if (!row) return 'invalid';
  if (row.status === 'subscribed') return 'already';
  if (row.status !== 'pending') return 'invalid';
  if (now.getTime() - new Date(row.confirm_sent_at).getTime() > CONFIRM_TTL_DAYS * 86400_000) return 'expired';

  const { data: won } = await db.from('newsletter_subscribers')
    .update({ status: 'subscribed', confirmed_at: now.toISOString(), unsubscribed_at: null, updated_at: now.toISOString() })
    .eq('id', row.id).eq('status', 'pending').select('id');
  if (!won?.length) return 'already';
  await db.from('email_suppressions').delete().eq('email_normalized', row.email_normalized).eq('reason', 'unsubscribe');
  return 'confirmed';
}

/** Désinscription sans connexion. Idempotente. list = 'newsletter' | 'review'. */
export async function unsubscribe(db: SupabaseClient, email: string, list: 'newsletter' | 'review', now = new Date()) {
  const scope = list === 'review' ? 'review' : 'marketing';
  await db.from('email_suppressions').upsert(
    { email_normalized: email, scope, reason: 'unsubscribe' },
    { onConflict: 'email_normalized,scope', ignoreDuplicates: true },
  );
  if (list === 'newsletter') {
    await db.from('newsletter_subscribers')
      .update({ status: 'unsubscribed', unsubscribed_at: now.toISOString(), updated_at: now.toISOString() })
      .eq('email_normalized', email).in('status', ['pending', 'subscribed']);
  }
}
