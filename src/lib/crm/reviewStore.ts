// Implémentation Supabase de la file « demande d'avis J+10 » (serveur uniquement).
import type { SupabaseClient } from '@supabase/supabase-js';
import { orderCustomerEmail, orderCustomerName } from '@/lib/orderCustomer';
import { REVIEW_KIND, REVIEW_LAST_DAY, type SkipReason } from './reviewRequest';
import type { CandidateRow, QueueRow, ReviewStore } from './reviewQueue';
import type { CampaignRow } from './reviewCampaign';

export interface CandidateWithDetails extends CandidateRow {
  orderNumber: string;
  customerName: string | null;
  productName: string | null;
}

const ORDER_SELECT =
  'id, order_number, status, delivery_method, shipped_at, pickup_code_verified_at, refunded_at, user_id, guest_email, shipping_address, ' +
  'profile:profiles(email, full_name, marketing_opt_out), items:order_items(product:products(brand, model))';

const OPEN_RETURN = ['requested', 'approved', 'label_sent', 'in_transit', 'received', 'inspecting', 'refunded'];

function d(v: unknown): Date | null {
  return v ? new Date(String(v)) : null;
}

export function createReviewStore(db: SupabaseClient): ReviewStore & {
  details(orderId: string): Promise<CandidateWithDetails | null>;
  listPast(): Promise<(CandidateWithDetails & CampaignRow)[]>;
} {
  async function hydrate(rows: any[]): Promise<CandidateWithDetails[]> {
    if (!rows.length) return [];
    const ids = rows.map((r) => r.id);
    const emails = rows.map((r) => (orderCustomerEmail(r) || '').toLowerCase()).filter(Boolean);
    const [ret, disp, sup, queued] = await Promise.all([
      db.from('return_requests').select('order_id, status').in('order_id', ids),
      db.from('disputes').select('order_id').in('order_id', ids),
      emails.length
        ? db.from('email_suppressions').select('email_normalized, scope').in('email_normalized', emails).in('scope', ['marketing', 'review', 'all'])
        : Promise.resolve({ data: [] as any[] }),
      db.from('scheduled_emails').select('order_id').eq('kind', REVIEW_KIND).in('order_id', ids),
    ]);
    const returns = new Set((ret.data || []).filter((r: any) => OPEN_RETURN.includes(r.status)).map((r: any) => r.order_id));
    const disputes = new Set((disp.data || []).map((r: any) => r.order_id));
    const suppressed = new Set((sup.data || []).map((r: any) => r.email_normalized));
    const inQueue = new Set((queued.data || []).map((r: any) => r.order_id));
    return rows.map((r) => {
      const profile = Array.isArray(r.profile) ? r.profile[0] : r.profile;
      const email = orderCustomerEmail(r);
      const item = (r.items || [])[0]?.product;
      // « iPhone 13 » plutôt que « Apple iPhone 13 » : le modèle seul se lit mieux.
      const product = item ? String(item.model || item.brand || '').trim() : '';
      return {
        orderId: r.id,
        orderNumber: r.order_number || String(r.id).slice(0, 8).toUpperCase(),
        customerName: orderCustomerName(r),
        productName: product || null,
        status: r.status,
        deliveryMethod: r.delivery_method ?? null,
        shippedAt: d(r.shipped_at),
        pickedUpAt: d(r.pickup_code_verified_at),
        refundedAt: d(r.refunded_at),
        hasReturn: returns.has(r.id),
        hasDispute: disputes.has(r.id),
        email,
        optedOut: !!profile?.marketing_opt_out,
        suppressed: !!email && suppressed.has(email.toLowerCase()),
        alreadyQueued: inQueue.has(r.id),
      };
    });
  }

  async function one(orderId: string) {
    const { data } = await db.from('orders').select(ORDER_SELECT).eq('id', orderId).maybeSingle();
    if (!data) return null;
    const [row] = await hydrate([data]);
    return { ...row, alreadyQueued: false };
  }

  return {
    async listCandidates(now) {
      // Fenêtre large (J+14 + marge) ; la règle fine est dans reviewDecision.
      const since = new Date(now.getTime() - (REVIEW_LAST_DAY + 2) * 86400_000).toISOString();
      const [home, pickup] = await Promise.all([
        db.from('orders').select(ORDER_SELECT).gte('shipped_at', since).limit(500),
        db.from('orders').select(ORDER_SELECT).gte('pickup_code_verified_at', since).limit(500),
      ]);
      if (home.error) throw new Error(`lecture commandes : ${home.error.message}`);
      const seen = new Set<string>();
      const rows = [...(home.data || []), ...(pickup.data || [])].filter((r: any) => !seen.has(r.id) && seen.add(r.id));
      return hydrate(rows);
    },
    // Campagne unique : toutes les commandes payées (triées ensuite par reviewCampaign).
    async listPast() {
      const { data, error } = await db.from('orders')
        .select(`${ORDER_SELECT}, created_at, shipping_confirmed_at`)
        .in('status', ['shipped', 'delivered']).order('created_at', { ascending: false }).limit(1000);
      if (error) throw new Error(`lecture commandes : ${error.message}`);
      const raw = (data || []) as any[];
      const rows = await hydrate(raw);
      return rows.map((r, i) => ({
        ...r,
        orderedAt: new Date(raw[i].created_at),
        handedAt: r.deliveryMethod === 'pickup' ? r.pickedUpAt : r.shippedAt ?? d(raw[i].shipping_confirmed_at),
      }));
    },
    recheck: one,
    details: one,
    async claim(key, orderId, dueAt) {
      const { error } = await db.from('scheduled_emails').insert({
        kind: REVIEW_KIND, idempotency_key: key, order_id: orderId, due_at: dueAt.toISOString(), status: 'sending',
      });
      if (!error) return true;
      if (error.code === '23505') return false; // clé déjà prise
      throw new Error(`réservation : ${error.message}`);
    },
    async listRetries(now) {
      const { data } = await db.from('scheduled_emails')
        .select('idempotency_key, order_id, attempts')
        .eq('kind', REVIEW_KIND).eq('status', 'failed')
        .not('next_attempt_at', 'is', null).lte('next_attempt_at', now.toISOString()).limit(100);
      return (data || []).map((r: any): QueueRow => ({ key: r.idempotency_key, orderId: r.order_id, attempts: r.attempts }));
    },
    async markSent(key, now) {
      await db.from('scheduled_emails').update({ status: 'sent', sent_at: now.toISOString(), next_attempt_at: null, updated_at: now.toISOString() }).eq('idempotency_key', key);
    },
    async markSkipped(key, reason: SkipReason, now) {
      await db.from('scheduled_emails').update({ status: 'skipped', skip_reason: reason, next_attempt_at: null, updated_at: now.toISOString() }).eq('idempotency_key', key);
    },
    async markFailed(key, attempts, next, error, now) {
      await db.from('scheduled_emails').update({
        status: 'failed', attempts, next_attempt_at: next ? next.toISOString() : null, last_error: error, updated_at: now.toISOString(),
      }).eq('idempotency_key', key);
    },
  };
}
