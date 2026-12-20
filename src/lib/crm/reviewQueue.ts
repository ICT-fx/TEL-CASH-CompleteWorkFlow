// Exécution de la file « demande d'avis J+10 ». La base et l'envoi sont
// injectés (store, sender) : le cron passe Supabase + Resend, les tests une
// fausse base en mémoire et une horloge simulée.
//
// Garanties :
//  - un seul envoi par commande : la ligne est « réservée » (INSERT sur une
//    clé unique) AVANT l'envoi ; un 2e passage, un doublon d'événement ou deux
//    crons simultanés tombent sur la clé et s'arrêtent ;
//  - éligibilité revérifiée juste avant l'envoi (retour, remboursement,
//    désinscription survenus entre-temps) ;
//  - échec d'envoi → reprises à +1 h, +6 h, +24 h puis abandon, jamais après J+14 ;
//  - une ligne restée « sending » (plantage pendant l'envoi) n'est jamais
//    renvoyée automatiquement : mieux vaut un e-mail manqué qu'un doublon.

import {
  REVIEW_KIND, reviewDecision, reviewIdempotencyKey, nextAttemptAt,
  type ReviewCandidate, type ReviewConfig, type SkipReason,
} from './reviewRequest';

export interface CandidateRow extends ReviewCandidate {
  orderId: string;
}

export interface QueueRow {
  key: string;
  orderId: string;
  attempts: number;
}

export interface ReviewStore {
  /** Commandes expédiées / retirées récemment (fenêtre large, filtrée ensuite). */
  listCandidates(now: Date): Promise<CandidateRow[]>;
  /** Relit une commande juste avant l'envoi (sans tenir compte de la file). */
  recheck(orderId: string): Promise<CandidateRow | null>;
  /** Réserve l'envoi. false = clé déjà prise (déjà traité ou en cours ailleurs). */
  claim(key: string, orderId: string, dueAt: Date): Promise<boolean>;
  listRetries(now: Date): Promise<QueueRow[]>;
  markSent(key: string, now: Date): Promise<void>;
  markSkipped(key: string, reason: SkipReason, now: Date): Promise<void>;
  markFailed(key: string, attempts: number, next: Date | null, error: string, now: Date): Promise<void>;
}

export type ReviewSender = (row: CandidateRow) => Promise<{ sent: boolean; reason?: string }>;

export interface RunReport {
  sent: number;
  failed: number;
  skipped: Partial<Record<SkipReason, number>>;
  claimedElsewhere: number;
  dryRunWouldSend: string[];
}

function bump(r: RunReport, reason: SkipReason) {
  r.skipped[reason] = (r.skipped[reason] || 0) + 1;
}

async function sendClaimed(
  store: ReviewStore, sender: ReviewSender, cfg: ReviewConfig, now: Date,
  key: string, orderId: string, attemptsBefore: number, report: RunReport,
) {
  const fresh = await store.recheck(orderId);
  const d = fresh ? reviewDecision({ ...fresh, alreadyQueued: false }, cfg, now) : { send: false as const, reason: 'not_shipped' as SkipReason };
  if (!d.send || !fresh) {
    await store.markSkipped(key, d.send ? 'not_shipped' : d.reason, now);
    bump(report, d.send ? 'not_shipped' : d.reason);
    return;
  }
  let res: { sent: boolean; reason?: string };
  try {
    res = await sender(fresh);
  } catch (e: any) {
    res = { sent: false, reason: e?.message || 'erreur inconnue' };
  }
  if (res.sent) {
    await store.markSent(key, now);
    report.sent++;
  } else {
    const attempts = attemptsBefore + 1;
    // Erreur courte, sans données personnelles.
    const err = String(res.reason || 'échec').replace(/[^\s@<>]+@[^\s@<>]+/g, '[adresse]').slice(0, 300);
    await store.markFailed(key, attempts, nextAttemptAt(attempts, now), err, now);
    report.failed++;
  }
}

export async function runReviewQueue(
  store: ReviewStore, sender: ReviewSender, cfg: ReviewConfig, now: Date,
  opts: { dryRun?: boolean } = {},
): Promise<RunReport> {
  const report: RunReport = { sent: 0, failed: 0, skipped: {}, claimedElsewhere: 0, dryRunWouldSend: [] };

  // 1) Reprises des échecs arrivés à échéance.
  if (!opts.dryRun) {
    for (const r of await store.listRetries(now)) {
      await sendClaimed(store, sender, cfg, now, r.key, r.orderId, r.attempts, report);
    }
  }

  // 2) Nouvelles échéances.
  for (const c of await store.listCandidates(now)) {
    const d = reviewDecision(c, cfg, now);
    if (!d.send) {
      if (d.reason !== 'not_due' && d.reason !== 'already_handled') bump(report, d.reason);
      continue;
    }
    if (opts.dryRun) {
      report.dryRunWouldSend.push(c.orderId);
      continue;
    }
    const key = reviewIdempotencyKey(c.orderId);
    if (!(await store.claim(key, c.orderId, now))) {
      report.claimedElsewhere++;
      continue;
    }
    await sendClaimed(store, sender, cfg, now, key, c.orderId, 0, report);
  }
  return report;
}

export { REVIEW_KIND };
