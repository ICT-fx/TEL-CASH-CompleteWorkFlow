import { describe, it, expect } from 'vitest';
import { runReviewQueue, type ReviewStore, type CandidateRow, type QueueRow } from './reviewQueue';
import { reviewDecision, parisDaysBetween, reviewDueDate, type ReviewConfig } from './reviewRequest';
import type { SkipReason } from './reviewRequest';

// Horloge simulée : toutes les dates sont des instants UTC explicites.
const SHIPPED = new Date('2027-01-05T16:30:00Z'); // 5 janv., 17 h 30 à Paris
const cfg: ReviewConfig = { startAt: new Date('2027-01-01T00:00:00Z'), includePickup: false };
const at = (iso: string) => new Date(iso);

function order(over: Partial<CandidateRow> = {}): CandidateRow {
  return {
    orderId: 'o1', status: 'shipped', deliveryMethod: 'home', shippedAt: SHIPPED, pickedUpAt: null,
    refundedAt: null, hasReturn: false, hasDispute: false, email: 'client@example.test',
    optedOut: false, suppressed: false, alreadyQueued: false, ...over,
  };
}

// Fausse base : commandes + file avec clé unique (comme la contrainte SQL).
class FakeStore implements ReviewStore {
  orders = new Map<string, CandidateRow>();
  queue = new Map<string, { orderId: string; status: string; attempts: number; next: Date | null; reason?: string }>();
  constructor(rows: CandidateRow[]) { rows.forEach((r) => this.orders.set(r.orderId, r)); }
  async listCandidates() {
    return [...this.orders.values()].map((o) => ({ ...o, alreadyQueued: [...this.queue.values()].some((q) => q.orderId === o.orderId) }));
  }
  async recheck(id: string) { const o = this.orders.get(id); return o ? { ...o } : null; }
  async claim(key: string, orderId: string) {
    if (this.queue.has(key)) return false;
    this.queue.set(key, { orderId, status: 'sending', attempts: 0, next: null });
    return true;
  }
  async listRetries(now: Date): Promise<QueueRow[]> {
    return [...this.queue.entries()]
      .filter(([, q]) => q.status === 'failed' && q.next && q.next <= now)
      .map(([key, q]) => ({ key, orderId: q.orderId, attempts: q.attempts }));
  }
  async markSent(key: string) { this.queue.get(key)!.status = 'sent'; }
  async markSkipped(key: string, reason: SkipReason) { const q = this.queue.get(key)!; q.status = 'skipped'; q.reason = reason; }
  async markFailed(key: string, attempts: number, next: Date | null) { const q = this.queue.get(key)!; q.status = 'failed'; q.attempts = attempts; q.next = next; }
}

function okSender(log: string[]) {
  return async (r: CandidateRow) => { log.push(r.orderId); return { sent: true }; };
}

describe('J+10 — calcul des jours (Paris, calendaire)', () => {
  it('expédié le 5 janv. 17 h 30 → J+10 le 15 janv.', () => {
    expect(reviewDueDate(SHIPPED)).toBe('2027-01-15');
  });
  it('compte en dates de Paris, pas en tranches de 24 h', () => {
    // 5 janv. 23 h 30 Paris (22 h 30 UTC) → 6 janv. 00 h 30 Paris = 1 jour
    expect(parisDaysBetween(at('2027-01-05T22:30:00Z'), at('2027-01-05T23:30:00Z'))).toBe(1);
  });
  it('passage à l’heure d’été (28 mars 2027) sans décalage', () => {
    expect(parisDaysBetween(at('2027-03-20T09:00:00Z'), at('2027-03-30T08:00:00Z'))).toBe(10);
  });
});

describe('J+10 — horloge simulée', () => {
  it('J+9 : rien ne part', async () => {
    const s = new FakeStore([order()]); const log: string[] = [];
    const r = await runReviewQueue(s, okSender(log), cfg, at('2027-01-14T09:00:00Z'));
    expect(log).toEqual([]); expect(r.sent).toBe(0);
  });
  it('J+10 juste avant minuit la veille (14 janv. 23 h 59 Paris) : rien', async () => {
    const s = new FakeStore([order()]); const log: string[] = [];
    await runReviewQueue(s, okSender(log), cfg, at('2027-01-14T22:59:00Z'));
    expect(log).toEqual([]);
  });
  it('J+10 (15 janv., cron 10 h Paris) : un envoi', async () => {
    const s = new FakeStore([order()]); const log: string[] = [];
    const r = await runReviewQueue(s, okSender(log), cfg, at('2027-01-15T09:00:00Z'));
    expect(log).toEqual(['o1']); expect(r.sent).toBe(1);
  });
  it('exécution répétée le même jour et les jours suivants : toujours un seul envoi', async () => {
    const s = new FakeStore([order()]); const log: string[] = [];
    await runReviewQueue(s, okSender(log), cfg, at('2027-01-15T09:00:00Z'));
    await runReviewQueue(s, okSender(log), cfg, at('2027-01-15T09:00:05Z'));
    await runReviewQueue(s, okSender(log), cfg, at('2027-01-16T09:00:00Z'));
    expect(log).toEqual(['o1']);
  });
  it('événement reçu deux fois (même commande deux fois dans la liste) : un seul envoi', async () => {
    const s = new FakeStore([order()]); const log: string[] = [];
    const dup = await s.listCandidates();
    s.listCandidates = async () => [...dup, ...dup];
    const r = await runReviewQueue(s, okSender(log), cfg, at('2027-01-15T09:00:00Z'));
    expect(log).toEqual(['o1']); expect(r.claimedElsewhere).toBe(1);
  });
  it('deux crons en parallèle : un seul envoi', async () => {
    const s = new FakeStore([order()]); const log: string[] = [];
    await Promise.all([
      runReviewQueue(s, okSender(log), cfg, at('2027-01-15T09:00:00Z')),
      runReviewQueue(s, okSender(log), cfg, at('2027-01-15T09:00:00Z')),
    ]);
    expect(log).toEqual(['o1']);
  });
  it('désinscription tardive (entre la sélection et l’envoi) : bloque', async () => {
    const s = new FakeStore([order()]); const log: string[] = [];
    const orig = s.recheck.bind(s);
    s.recheck = async (id) => { const o = await orig(id); return o && { ...o, optedOut: true }; };
    const r = await runReviewQueue(s, okSender(log), cfg, at('2027-01-15T09:00:00Z'));
    expect(log).toEqual([]); expect(r.skipped.opted_out).toBe(1);
  });
  it('retour ouvert ou remboursement avant J+10 : bloque', async () => {
    for (const over of [{ hasReturn: true }, { refundedAt: at('2027-01-10T10:00:00Z') }, { status: 'refunded' }, { hasDispute: true }]) {
      const s = new FakeStore([order(over)]); const log: string[] = [];
      await runReviewQueue(s, okSender(log), cfg, at('2027-01-15T09:00:00Z'));
      expect(log).toEqual([]);
    }
  });
  it('aucune relance historique : expédié avant la mise en service', async () => {
    const s = new FakeStore([order({ shippedAt: at('2026-12-20T10:00:00Z') })]); const log: string[] = [];
    const r = await runReviewQueue(s, okSender(log), cfg, at('2027-01-15T09:00:00Z'));
    expect(log).toEqual([]); expect(r.skipped.before_start).toBe(1);
  });
  it('panne longue : rien au-delà de J+14', async () => {
    const s = new FakeStore([order()]); const log: string[] = [];
    await runReviewQueue(s, okSender(log), cfg, at('2027-01-20T09:00:00Z'));
    expect(log).toEqual([]);
  });
  it('retrait boutique exclu par défaut, inclus si l’option est activée', async () => {
    const pickup = order({ deliveryMethod: 'pickup', shippedAt: null, pickedUpAt: SHIPPED, status: 'delivered' });
    expect(reviewDecision(pickup, cfg, at('2027-01-15T09:00:00Z'))).toMatchObject({ send: false, reason: 'pickup_excluded' });
    expect(reviewDecision(pickup, { ...cfg, includePickup: true }, at('2027-01-15T09:00:00Z'))).toMatchObject({ send: true });
  });
  it('sans expédition effective (bordereau créé, pas de n° transporteur) : rien', async () => {
    const s = new FakeStore([order({ shippedAt: null })]); const log: string[] = [];
    await runReviewQueue(s, okSender(log), cfg, at('2027-01-15T09:00:00Z'));
    expect(log).toEqual([]);
  });
  it('échec d’envoi : reprise à +1 h, puis succès, sans doublon', async () => {
    const s = new FakeStore([order()]); const log: string[] = [];
    let fail = true;
    const flaky = async (r: CandidateRow) => { if (fail) { fail = false; return { sent: false, reason: 'HTTP 500 pour client@example.test' }; } log.push(r.orderId); return { sent: true }; };
    const r1 = await runReviewQueue(s, flaky, cfg, at('2027-01-15T09:00:00Z'));
    expect(r1.failed).toBe(1);
    await runReviewQueue(s, flaky, cfg, at('2027-01-15T09:30:00Z')); // trop tôt
    expect(log).toEqual([]);
    await runReviewQueue(s, flaky, cfg, at('2027-01-15T10:01:00Z'));
    expect(log).toEqual(['o1']);
    await runReviewQueue(s, flaky, cfg, at('2027-01-16T09:00:00Z'));
    expect(log).toEqual(['o1']);
  });
  it('mode test (dryRun) : liste sans rien envoyer ni réserver', async () => {
    const s = new FakeStore([order()]); const log: string[] = [];
    const r = await runReviewQueue(s, okSender(log), cfg, at('2027-01-15T09:00:00Z'), { dryRun: true });
    expect(r.dryRunWouldSend).toEqual(['o1']); expect(log).toEqual([]); expect(s.queue.size).toBe(0);
  });
});
