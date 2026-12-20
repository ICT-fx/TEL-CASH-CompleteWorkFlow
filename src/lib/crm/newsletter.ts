// Newsletter : outils partagés (normalisation, jetons, preuve du consentement,
// en-têtes de désinscription). Serveur uniquement.

import { createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto';

/** Texte exact affiché sous le formulaire. Changer le texte = changer la version. */
export const CONSENT_VERSION = '2026-12-20';
export const CONSENT_TEXT =
  "J'accepte de recevoir la newsletter de TEL & CASH (arrivages, conseils, nouvelles de la boutique, 2 e-mails par mois au plus). " +
  'Désinscription en un clic dans chaque e-mail. Détails : page Confidentialité.';

/** Durée de validité du lien de confirmation. */
export const CONFIRM_TTL_DAYS = 7;
/** Au plus 3 e-mails de confirmation par adresse et par 24 h (anti-abus). */
export const MAX_CONFIRM_PER_DAY = 3;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(raw: unknown): string | null {
  const e = String(raw || '').trim().toLowerCase();
  if (e.length > 200 || !EMAIL_RE.test(e)) return null;
  return e;
}

export function sha256(s: string): string {
  return createHash('sha256').update(s).digest('hex');
}

/** Jeton envoyé par e-mail ; seule son empreinte est stockée en base. */
export function newConfirmToken(): { token: string; hash: string } {
  const token = randomBytes(24).toString('base64url');
  return { token, hash: sha256(token) };
}

/** Empreinte de l'IP (preuve de consentement sans garder l'IP en clair). */
export function ipHash(ip: string): string {
  return sha256(`${process.env.CONSENT_IP_SALT || 'tel-and-cash'}:${ip}`);
}

// Jeton de désinscription signé : « <adresse en base64url>.<HMAC> ». Marche
// pour tout le monde (compte, invité, abonné) sans ligne en base ni connexion.
function unsubSecret(): string {
  return process.env.UNSUBSCRIBE_SECRET || process.env.CRON_SECRET || 'dev-only-secret';
}
export function signEmailToken(email: string): string {
  const e = Buffer.from(email.toLowerCase()).toString('base64url');
  const mac = createHmac('sha256', unsubSecret()).update(e).digest('base64url').slice(0, 32);
  return `${e}.${mac}`;
}
export function verifyEmailToken(token: string): string | null {
  const [e, mac] = String(token || '').split('.');
  if (!e || !mac) return null;
  const good = createHmac('sha256', unsubSecret()).update(e).digest('base64url').slice(0, 32);
  const a = Buffer.from(mac); const b = Buffer.from(good);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return normalizeEmail(Buffer.from(e, 'base64url').toString());
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || 'https://www.telandcash.fr').replace(/\/$/, '');
}

export function unsubscribePageUrl(token: string, list: 'newsletter' | 'review'): string {
  return `${siteUrl()}/newsletter/preferences?t=${encodeURIComponent(token)}&l=${list}`;
}

export function unsubscribeOneClickUrl(token: string, list: 'newsletter' | 'review'): string {
  return `${siteUrl()}/api/newsletter/unsubscribe?t=${encodeURIComponent(token)}&l=${list}`;
}

/** En-têtes RFC 2369 / RFC 8058 (désinscription en un clic dans Gmail, Yahoo…). */
export function listUnsubscribeHeaders(token: string, list: 'newsletter' | 'review'): Record<string, string> {
  return {
    'List-Unsubscribe': `<${unsubscribeOneClickUrl(token, list)}>, <mailto:infos@telandcash.fr?subject=desinscription>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  };
}

/** Expéditeur des envois marketing (sous-domaine conseillé, voir la spec). */
export function marketingFrom(): string | undefined {
  return (process.env.MARKETING_EMAIL_FROM || '').trim() || undefined;
}

// Limite simple par IP en mémoire (par instance) : 5 inscriptions / 15 min.
const hits = new Map<string, number[]>();
export function rateLimited(ip: string, max = 5, windowMs = 15 * 60_000): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > max;
}
