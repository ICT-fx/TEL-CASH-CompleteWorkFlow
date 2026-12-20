// Demande d'avis « J+10 après l'expédition effective » — règles pures (sans
// base ni réseau) partagées par le cron et les tests à horloge simulée.
//
// Définitions (voir docs/specs/2026-12-20-crm-emails.md) :
//  - Expédition effective (domicile) = orders.shipped_at : posé quand le
//    n° Chronopost réel est rattaché et que l'e-mail « expédiée » part.
//    Ce n'est NI la date d'achat, NI le paiement, NI la création du
//    bordereau seule, NI la livraison.
//  - J+10 = 10 jours CALENDAIRES, comptés en dates de Paris (Europe/Paris) :
//    expédié le 3 → éligible le 13, au passage du cron (10 h à Paris).
//  - Retrait en boutique : pas d'expédition → exclu par défaut
//    (option includePickup, base = retrait vérifié), décision à valider.

export const REVIEW_KIND = 'review_request_j10';
export const REVIEW_DELAY_DAYS = 10;
/** Au-delà de J+14, on n'envoie plus (panne longue, rattrapage) : jamais de rafale tardive. */
export const REVIEW_LAST_DAY = 14;
/** Reprises après échec : +1 h, +6 h, +24 h, puis abandon. */
export const RETRY_DELAYS_MS = [3600_000, 6 * 3600_000, 24 * 3600_000];
export const PARIS_TZ = 'Europe/Paris';

export function reviewIdempotencyKey(orderId: string): string {
  return `${REVIEW_KIND}:${orderId}`;
}

/** Date calendaire à Paris, format AAAA-MM-JJ. */
export function parisDate(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: PARIS_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

/** Ajoute n jours à une date AAAA-MM-JJ (calendaire, sans heure). */
export function addDays(ymd: string, n: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

/** Nombre de jours calendaires (Paris) entre deux instants. */
export function parisDaysBetween(from: Date, to: Date): number {
  const a = parisDate(from).split('-').map(Number);
  const b = parisDate(to).split('-').map(Number);
  return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86400_000);
}

export type SkipReason =
  | 'not_shipped'        // pas d'expédition effective connue
  | 'pickup_excluded'    // retrait boutique (option désactivée)
  | 'before_start'       // expédié avant la mise en service : pas de rattrapage historique
  | 'not_due'            // pas encore J+10
  | 'too_late'           // au-delà de J+14
  | 'cancelled'          // annulée
  | 'refunded'           // remboursée (totalement ou en partie)
  | 'return_open'        // retour / SAV en cours ou fait
  | 'dispute'            // litige bancaire
  | 'no_email'
  | 'opted_out'          // désinscrit (compte) ou en liste d'exclusion
  | 'already_handled';   // ligne déjà présente dans la file (envoyée, ignorée ou en cours)

export interface ReviewCandidate {
  status: string;
  deliveryMethod: string | null;
  shippedAt: Date | null;
  pickedUpAt: Date | null;
  refundedAt: Date | null;
  hasReturn: boolean;
  hasDispute: boolean;
  email: string | null;
  optedOut: boolean;
  suppressed: boolean;
  alreadyQueued: boolean;
}

export interface ReviewConfig {
  /** Instant de mise en service : rien d'expédié avant n'est sollicité. */
  startAt: Date;
  includePickup: boolean;
}

export type Decision = { send: true; baseDate: Date; day: number } | { send: false; reason: SkipReason; day?: number };

export function reviewDecision(c: ReviewCandidate, cfg: ReviewConfig, now: Date): Decision {
  if (c.alreadyQueued) return { send: false, reason: 'already_handled' };
  if (c.status === 'cancelled') return { send: false, reason: 'cancelled' };
  if (c.status === 'refunded' || c.refundedAt) return { send: false, reason: 'refunded' };
  if (c.hasDispute) return { send: false, reason: 'dispute' };
  if (c.hasReturn) return { send: false, reason: 'return_open' };

  const isPickup = c.deliveryMethod === 'pickup';
  if (isPickup && !cfg.includePickup) return { send: false, reason: 'pickup_excluded' };
  const base = isPickup ? c.pickedUpAt : c.shippedAt;
  if (!base || !['shipped', 'delivered'].includes(c.status)) return { send: false, reason: 'not_shipped' };
  if (base.getTime() < cfg.startAt.getTime()) return { send: false, reason: 'before_start' };

  const day = parisDaysBetween(base, now);
  if (day < REVIEW_DELAY_DAYS) return { send: false, reason: 'not_due', day };
  if (day > REVIEW_LAST_DAY) return { send: false, reason: 'too_late', day };

  if (!c.email) return { send: false, reason: 'no_email', day };
  if (c.optedOut || c.suppressed) return { send: false, reason: 'opted_out', day };
  return { send: true, baseDate: base, day };
}

/** Prochaine tentative après `attempts` échecs (null = on abandonne). */
export function nextAttemptAt(attempts: number, now: Date): Date | null {
  const delay = RETRY_DELAYS_MS[attempts - 1];
  return delay == null ? null : new Date(now.getTime() + delay);
}

/** Date (Paris) où la demande partira, pour l'affichage admin. */
export function reviewDueDate(base: Date): string {
  return addDays(parisDate(base), REVIEW_DELAY_DAYS);
}
