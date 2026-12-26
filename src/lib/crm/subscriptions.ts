// Opérations base de la newsletter (serveur). Les routes API restent minces.
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  CONFIRM_TTL_DAYS, CONSENT_TEXT, CONSENT_VERSION, MAX_CONFIRM_PER_DAY,
  newConfirmToken, sha256, siteUrl, signEmailToken, unsubscribePageUrl,
  listUnsubscribeHeaders, marketingFrom,
} from './newsletter';
import { confirmEmail, welcomeEmail } from './templates';
import { sendEmail } from '@/lib/email';
import { MARKETING_PAUSED } from './pause';

export type SubscribeOutcome = 'confirm_sent' | 'already_subscribed' | 'throttled' | 'blocked' | 'send_failed';

/**
 * Inscription (étape 1 du double opt-in). Le résultat détaillé sert aux logs et
 * aux tests ; la réponse HTTP, elle, est identique dans tous les cas pour ne
 * jamais révéler si une adresse est déjà inscrite.
 */
export async function subscribe(db: SupabaseClient, email: string, ctx: { ipHash: string; source: string }, now = new Date()): Promise<SubscribeOutcome> {
  const { data: sup } = await db.from('email_suppressions').select('scope, reason')
    .eq('email_normalized', email).eq('scope', 'all').maybeSingle();
  if (sup) return 'blocked'; // rebond définitif ou plainte : on n'écrit plus

  const { data: row } = await db.from('newsletter_subscribers').select('*').eq('email_normalized', email).maybeSingle();
  if (row?.status === 'subscribed') return 'already_subscribed';
  if (row?.status === 'bounced' || row?.status === 'complained') return 'blocked';

  const sentRecently = row?.confirm_sent_at && now.getTime() - new Date(row.confirm_sent_at).getTime() < 86400_000;
  const count = sentRecently ? row.confirm_send_count : 0;
  if (count >= MAX_CONFIRM_PER_DAY) return 'throttled';

  const { token, hash } = newConfirmToken();
  const fields = {
    email,
    email_normalized: email,
    status: 'pending',
    source: ctx.source,
    consent_text: CONSENT_TEXT,
    consent_version: CONSENT_VERSION,
    consent_at: now.toISOString(),
    consent_ip_hash: ctx.ipHash,
    confirm_token_hash: hash,
    confirm_sent_at: now.toISOString(),
    confirm_send_count: count + 1,
    updated_at: now.toISOString(),
  };
  const { error } = row
    ? await db.from('newsletter_subscribers').update(fields).eq('id', row.id)
    : await db.from('newsletter_subscribers').insert(fields);
  if (error) throw new Error(`newsletter : ${error.message}`);

  const mail = confirmEmail({ confirmUrl: `${siteUrl()}/api/newsletter/confirm?t=${encodeURIComponent(token)}` });
  const res = await sendEmail(email, mail.subjects[0], mail.html, { text: mail.text, from: marketingFrom() });
  return res.sent ? 'confirm_sent' : 'send_failed';
}

export type ConfirmOutcome = 'confirmed' | 'already' | 'expired' | 'invalid';

/** Étape 2 : clic sur le lien. Envoie le mail de bienvenue une seule fois. */
export async function confirm(db: SupabaseClient, token: string, now = new Date()): Promise<ConfirmOutcome> {
  if (!token || token.length > 100) return 'invalid';
  const { data: row } = await db.from('newsletter_subscribers').select('*').eq('confirm_token_hash', sha256(token)).maybeSingle();
  if (!row) return 'invalid';
  if (row.status === 'subscribed') return 'already';
  if (row.status !== 'pending') return 'invalid';
  if (now.getTime() - new Date(row.confirm_sent_at).getTime() > CONFIRM_TTL_DAYS * 86400_000) return 'expired';

  // Mise à jour conditionnelle : deux clics simultanés ne donnent qu'une bienvenue.
  const { data: won } = await db.from('newsletter_subscribers')
    .update({ status: 'subscribed', confirmed_at: now.toISOString(), unsubscribed_at: null, updated_at: now.toISOString() })
    .eq('id', row.id).eq('status', 'pending').select('id');
  if (!won?.length) return 'already';

  // Réinscription volontaire : on lève l'exclusion « désinscription » (pas les rebonds/plaintes).
  await db.from('email_suppressions').delete().eq('email_normalized', row.email_normalized).eq('reason', 'unsubscribe');

  if (MARKETING_PAUSED) return 'confirmed'; // pause : pas de mail de bienvenue
  const { data: claim } = await db.from('newsletter_subscribers')
    .update({ welcome_sent_at: now.toISOString() }).eq('id', row.id).is('welcome_sent_at', null).select('id');
  if (claim?.length) {
    const t = signEmailToken(row.email_normalized);
    const mail = welcomeEmail({ siteUrl: siteUrl(), unsubscribeUrl: unsubscribePageUrl(t, 'newsletter') });
    const res = await sendEmail(row.email_normalized, mail.subjects[0], mail.html, {
      text: mail.text, from: marketingFrom(), headers: listUnsubscribeHeaders(t, 'newsletter'),
    });
    if (!res.sent) await db.from('newsletter_subscribers').update({ welcome_sent_at: null }).eq('id', row.id);
  }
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
