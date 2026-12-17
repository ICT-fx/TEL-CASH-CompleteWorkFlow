import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { createAdminClient } from '@/lib/supabase-admin';
import { requireAdmin } from '@/lib/auth';
import { getOrderInvoiceLinks } from '@/lib/invoice';
import { sendInvoiceEmail } from '@/lib/email';
import { buildOrderNumberMap } from '@/lib/orderNumber';
import { orderCustomerEmail, orderCustomerName } from '@/lib/orderCustomer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// POST /api/cron/send-missing-invoices[?dryRun=1&limit=25]
// « Envoyer la facture » en lot, pour toutes les commandes payées qui ne l'ont
// jamais reçue (stripe_receipt_url vide). Même logique que le bouton par
// commande (send-invoice) : lien facture Stripe, repli reçu, puis enregistre le
// lien → une commande traitée n'est jamais renvoyée (relançable sans doublon).
// Contexte (17/12/2026) : avant le correctif du webhook, la facture n'arrivait
// au client que si Stripe l'envoyait lui-même (option Dashboard).
// Auth : admin connecté, ou « Authorization: Bearer <CRON_SECRET> ».
const PAID_STATUSES = ['paid', 'processing', 'shipped', 'delivered'];

async function authorize(request: Request): Promise<NextResponse | null> {
  const secret = process.env.CRON_SECRET;
  const got = Buffer.from(request.headers.get('authorization') || '');
  const want = Buffer.from(`Bearer ${secret || ''}`);
  if (secret && got.length === want.length && timingSafeEqual(got, want)) return null;
  const { response } = await requireAdmin();
  return response ?? null;
}

export async function POST(request: Request) {
  const denied = await authorize(request);
  if (denied) return denied;
  const params = new URL(request.url).searchParams;
  const dryRun = params.get('dryRun') === '1';
  const limit = Math.min(Math.max(Number(params.get('limit')) || 25, 1), 100);

  const supabase = createAdminClient();
  const { data: candidates, error } = await supabase
    .from('orders')
    .select('*, profile:profiles(email, full_name, phone)')
    .in('status', PAID_STATUSES)
    .is('stripe_receipt_url', null)
    .is('stripe_refund_id', null)
    .order('created_at', { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const pending = (candidates || []).filter((o: any) => o.stripe_session_id || o.stripe_payment_intent);
  const batch = pending.slice(0, limit);

  const { data: allOrders } = await supabase.from('orders').select('id, created_at');
  const numbers = buildOrderNumberMap(allOrders || []);

  const results: { id: string; number: string; ok: boolean; kind?: string; reason?: string }[] = [];
  for (const order of batch as any[]) {
    const n = numbers.get(order.id);
    const number = n != null ? `n°${n}` : `#${order.id.slice(0, 8)}`;
    const to = orderCustomerEmail(order);
    if (!to) { results.push({ id: order.id, number, ok: false, reason: 'pas d’email client' }); continue; }
    try {
      const links = await getOrderInvoiceLinks(order);
      const url = links.invoiceUrl || links.invoicePdf || links.receiptUrl;
      if (!url) { results.push({ id: order.id, number, ok: false, reason: 'aucune facture ni reçu Stripe' }); continue; }
      const isReceipt = !links.invoiceUrl && !links.invoicePdf;
      if (!dryRun) {
        const r = await sendInvoiceEmail({
          to,
          customerName: orderCustomerName(order),
          orderNumber: number,
          invoiceUrl: url,
          invoicePdf: links.invoicePdf,
          isReceipt,
        });
        if (!r.sent) { results.push({ id: order.id, number, ok: false, reason: r.reason }); continue; }
        await supabase.from('orders').update({ stripe_receipt_url: url }).eq('id', order.id);
        await new Promise((res) => setTimeout(res, 600)); // limite de débit du fournisseur email
      }
      results.push({ id: order.id, number, ok: true, kind: isReceipt ? 'reçu' : 'facture' });
    } catch (e: any) {
      results.push({ id: order.id, number, ok: false, reason: e?.message || 'erreur Stripe' });
    }
  }

  return NextResponse.json({
    dryRun,
    totalMissing: pending.length,
    processed: results.length,
    sent: results.filter((r) => r.ok).length,
    remaining: pending.length - results.filter((r) => r.ok && !dryRun).length,
    failures: results.filter((r) => !r.ok),
    kinds: results.reduce<Record<string, number>>((acc, r) => { if (r.kind) acc[r.kind] = (acc[r.kind] || 0) + 1; return acc; }, {}),
  });
}
