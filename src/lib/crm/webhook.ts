// Vérification de signature des webhooks Resend (format Svix) et règles d'exclusion.
import { createHmac, timingSafeEqual } from 'crypto';

/** Tolérance d'horloge : 5 minutes (protection contre le rejeu). */
const TOLERANCE_S = 5 * 60;

export function verifySvix(
  secret: string, headers: { id: string | null; timestamp: string | null; signature: string | null }, body: string, now = Date.now(),
): boolean {
  const { id, timestamp, signature } = headers;
  if (!secret || !id || !timestamp || !signature) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(now / 1000 - ts) > TOLERANCE_S) return false;
  const key = Buffer.from(secret.startsWith('whsec_') ? secret.slice(6) : secret, 'base64');
  const expected = createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest();
  return signature.split(' ').some((part) => {
    const [v, sig] = part.split(',');
    if (v !== 'v1' || !sig) return false;
    const got = Buffer.from(sig, 'base64');
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}

export type SuppressionAction = { scope: 'all'; reason: 'hard_bounce' | 'complaint' } | null;

/** Rebond définitif ou plainte → plus aucun e-mail marketing ni avis à cette adresse. */
export function suppressionFor(type: string, data: any): SuppressionAction {
  if (type === 'email.complained') return { scope: 'all', reason: 'complaint' };
  if (type === 'email.bounced') {
    const t = String(data?.bounce?.type || '').toLowerCase();
    // Resend : « Permanent » = adresse inexistante ; « Transient » = boîte pleine, etc.
    if (!t || t === 'permanent' || t === 'hard') return { scope: 'all', reason: 'hard_bounce' };
  }
  return null;
}
