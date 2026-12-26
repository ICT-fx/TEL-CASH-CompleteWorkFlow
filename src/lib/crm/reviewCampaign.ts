// Campagne UNIQUE « votre avis » vers les commandes passées, avant la mise en
// route du cron J+10. Règles pures, testées. Aucun tri selon la satisfaction :
// seuls des critères objectifs écartent une commande.
import type { CandidateRow } from './reviewQueue';
import { REVIEW_DELAY_DAYS, parisDaysBetween } from './reviewRequest';

export type CampaignSkip =
  | 'not_handed_over' | 'too_recent' | 'cancelled_or_refunded' | 'dispute' | 'return_open'
  | 'no_email' | 'opted_out' | 'already_handled' | 'same_customer';

/** handedAt : expédition (réelle, sinon bordereau) ou retrait vérifié ; null = inconnue. */
export type CampaignRow = CandidateRow & { orderedAt: Date; handedAt: Date | null };

/** Au-delà, la date de remise ne compte plus : d'anciens retraits ont été validés en bloc le 17/12. */
const OLD_ORDER_DAYS = 30;

export function campaignSkip(c: CampaignRow, now: Date): CampaignSkip | null {
  if (c.alreadyQueued) return 'already_handled';
  if (c.status === 'cancelled' || c.status === 'refunded' || c.refundedAt) return 'cancelled_or_refunded';
  if (c.hasDispute) return 'dispute';
  if (c.hasReturn) return 'return_open';
  const isPickup = c.deliveryMethod === 'pickup';
  // « shipped » + retrait = prête en boutique mais pas encore retirée.
  const handed = isPickup ? c.status === 'delivered' : ['shipped', 'delivered'].includes(c.status);
  if (!handed) return 'not_handed_over';
  const since = c.handedAt ?? c.orderedAt;
  if (parisDaysBetween(c.orderedAt, now) < OLD_ORDER_DAYS && parisDaysBetween(since, now) < REVIEW_DELAY_DAYS) return 'too_recent';
  if (!c.email) return 'no_email';
  if (c.optedOut || c.suppressed) return 'opted_out';
  return null;
}

/** Une seule demande par adresse : on garde la commande la plus récente. */
export function campaignSelection<T extends CampaignRow>(rows: T[], now: Date): { send: T[]; skipped: Partial<Record<CampaignSkip, number>> } {
  const skipped: Partial<Record<CampaignSkip, number>> = {};
  const seen = new Set<string>();
  const send: T[] = [];
  for (const r of [...rows].sort((a, b) => b.orderedAt.getTime() - a.orderedAt.getTime())) {
    let why = campaignSkip(r, now);
    const mail = (r.email || '').trim().toLowerCase();
    if (!why && seen.has(mail)) why = 'same_customer';
    if (why) { skipped[why] = (skipped[why] || 0) + 1; continue; }
    seen.add(mail);
    send.push(r);
  }
  return { send, skipped };
}
