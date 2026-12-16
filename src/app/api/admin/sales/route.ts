import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { requireAdmin } from '@/lib/auth';
import { deltaPct, fetchAll, isCountedSale, loadSales, summarize } from '@/lib/admin/sales';
import { loadSupplierCostIndex } from '@/lib/admin/orderMargin';
import { loadRealCosts, realOrderMargin, type RealMarginLine } from '@/lib/admin/purchasePrice';
import { parisDayKey, parisMidnight, parisMonthKey, parisStartOfDay } from '@/lib/admin/parisTime';

const DAY = 24 * 60 * 60 * 1000;

// GET /api/admin/sales?period=7|30|365 — écran « Ventes et marge ».
// CA net (même définition partout : lib/admin/sales), marge par jour et par
// modèle (même calcul que la liste des commandes : lib/admin/orderMargin).
// Lecture seule.
export async function GET(request: Request) {
  try {
    const { response } = await requireAdmin();
    if (response) return response;
    const db = createAdminClient();

    const p = new URL(request.url).searchParams.get('period');
    const days = p === '7' ? 7 : p === '365' ? 365 : 30;
    const monthly = days === 365;
    const now = new Date();
    // Jours et mois au sens de Paris (le serveur tourne en UTC).
    const [py, pm] = parisDayKey(now).split('-').map(Number);
    const monthStart = (offset: number) => {
      const d = new Date(Date.UTC(py, pm - 1 + offset, 1));
      return parisMidnight(d.toISOString().slice(0, 10));
    };
    const since = monthly ? monthStart(-11) : parisStartOfDay(now, -(days - 1));
    const prevSince = monthly ? monthStart(-23) : parisStartOfDay(now, -(2 * days - 1));

    const { orders: all } = await loadSales(db, { since: prevSince });
    const cur = summarize(all, since);
    const prev = summarize(all, prevSince, since);
    const sales = all.filter((o) => o.createdAt >= since && isCountedSale(o));

    // Lignes de commande + clés de variante, par paquets.
    type Row = { id: string; order_id: string; quantity: number | null; price_at_purchase: number | string | null; cost_at_purchase: number | string | null; product_name: string | null; product: unknown };
    const ids = sales.map((o) => o.id);
    const rows: Row[] = [];
    for (let i = 0; i < ids.length; i += 150) {
      rows.push(...await fetchAll<Row>((from, to) => db
        .from('order_items')
        .select('id, order_id, quantity, price_at_purchase, cost_at_purchase, product_name, product:products(brand, model, storage_capacity, grade, brand_k, model_k, storage_k, grade_k, color_k)')
        .in('order_id', ids.slice(i, i + 150))
        .range(from, to)));
    }
    type P = { brand?: string | null; model?: string | null; storage_capacity?: string | null; grade?: string | null; brand_k?: string | null; model_k?: string | null; storage_k?: string | null; grade_k?: string | null; color_k?: string | null };
    const prodOf = (r: Row) => (Array.isArray(r.product) ? r.product[0] : r.product) as P | null;
    const index = await loadSupplierCostIndex(db, rows.map((r) => prodOf(r)?.model_k));
    // Remises (parrainage) par commande : déduites de la marge.
    const discountOf = new Map<string, number>();
    for (let i = 0; i < ids.length; i += 150) {
      const { data } = await db.from('orders').select('id, discount_amount').in('id', ids.slice(i, i + 150));
      for (const d of data ?? []) discountOf.set(d.id as string, Number(d.discount_amount) || 0);
    }

    // Prix d'achat RÉELS saisis par Édouard : seule base de la marge.
    const real = await loadRealCosts(db, ids);
    const toLine = (r: Row): RealMarginLine => {
      const pr = prodOf(r);
      return {
        quantity: r.quantity ?? 1,
        price: Number(r.price_at_purchase) || 0,
        realCost: real.byItem.get(r.id) ?? null,
        indicativeCost: index.lookup(pr ? { brand_k: pr.brand_k ?? null, model_k: pr.model_k ?? null, storage_k: pr.storage_k ?? null, grade_k: pr.grade_k ?? null, color_k: pr.color_k ?? null } : null),
      };
    };

    // Marge par commande (au prorata de ce qui reste encaissé si remboursement partiel).
    // Une vente sans prix d'achat saisi n'entre PAS dans la marge.
    const byOrder = new Map<string, Row[]>();
    for (const r of rows) byOrder.set(r.order_id, [...(byOrder.get(r.order_id) ?? []), r]);
    let marginTotal = 0, marginRevenue = 0, pricedOrders = 0;
    const marginOf = new Map<string, number>();
    const missing: { id: string; date: string; label: string; price: number; indicative: number | null; items: { id: string; label: string; price: number; quantity: number; indicative: number | null; real: number | null }[] }[] = [];
    const labelOf = (r: Row) => {
      const pr = prodOf(r);
      return pr ? [[pr.brand, pr.model].filter(Boolean).join(' '), pr.storage_capacity, pr.grade ? `grade ${pr.grade}` : null].filter(Boolean).join(' · ') : (r.product_name || 'Produit');
    };
    for (const o of sales) {
      const orderRows = byOrder.get(o.id) ?? [];
      const m = realOrderMargin(orderRows.map(toLine), discountOf.get(o.id) ?? 0, real.available);
      if (m.amount == null) {
        missing.push({
          id: o.id,
          date: o.createdAt.toISOString(),
          label: orderRows.map(labelOf).join(' + ') || 'Commande',
          price: o.gross,
          indicative: m.indicativeCost,
          items: orderRows.map((r) => ({ id: r.id, label: labelOf(r), price: Number(r.price_at_purchase) || 0, quantity: r.quantity ?? 1, indicative: toLine(r).indicativeCost ?? null, real: real.byItem.get(r.id) ?? null })),
        });
        continue;
      }
      const ratio = o.gross > 0 ? o.net / o.gross : 1;
      const amt = m.amount * ratio;
      marginOf.set(o.id, amt);
      marginTotal += amt;
      marginRevenue += o.net;
      pricedOrders += 1;
    }
    missing.sort((a, b) => b.date.localeCompare(a.date));

    // Série par jour (ou par mois sur 12 mois).
    const buckets: { key: string; label: string; net: number; margin: number }[] = [];
    const keyOf = (d: Date) => (monthly ? parisMonthKey(d) : parisDayKey(d));
    if (monthly) {
      for (let i = 0; i < 12; i++) {
        const d = new Date(Date.UTC(py, pm - 1 - 11 + i, 15));
        buckets.push({ key: d.toISOString().slice(0, 7), label: d.toLocaleDateString('fr-FR', { month: 'short', timeZone: 'UTC' }), net: 0, margin: 0 });
      }
    } else {
      for (let i = 0; i < days; i++) {
        const d = parisStartOfDay(now, i - (days - 1));
        buckets.push({ key: parisDayKey(d), label: new Date(d.getTime() + 12 * 3600_000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' }), net: 0, margin: 0 });
      }
    }
    const bIndex = new Map(buckets.map((b, i) => [b.key, i]));
    for (const o of sales) {
      const i = bIndex.get(keyOf(o.createdAt));
      if (i == null) continue;
      buckets[i].net += o.net;
      buckets[i].margin += marginOf.get(o.id) ?? 0;
    }

    // Par modèle (marque + modèle + stockage + grade) : seulement les ventes avec prix d'achat saisi.
    const models = new Map<string, { label: string; qty: number; revenue: number; margin: number; known: number; estimated: boolean }>();
    for (const r of rows) {
      if (!marginOf.has(r.order_id)) continue;
      const label = labelOf(r);
      const ln = toLine(r);
      const m = realOrderMargin([ln]);
      const cur2 = models.get(label) ?? { label, qty: 0, revenue: 0, margin: 0, known: 0, estimated: false };
      cur2.qty += ln.quantity;
      cur2.revenue += ln.price * ln.quantity;
      if (m.amount != null) { cur2.margin += m.amount; cur2.known += ln.price * ln.quantity; }
      models.set(label, cur2);
    }
    const byModel = Array.from(models.values())
      .map((m) => ({ ...m, revenue: Math.round(m.revenue), margin: Math.round(m.margin), pct: m.known > 0 ? Math.round((m.margin / m.known) * 1000) / 10 : null }))
      .sort((a, b) => b.margin - a.margin);

    return NextResponse.json({
      period: days,
      granularity: monthly ? 'month' : 'day',
      kpis: {
        net: cur.net, netDelta: deltaPct(cur.net, prev.net),
        orders: cur.orders, ordersDiff: cur.orders - prev.orders,
        avgBasket: cur.avgBasket, refunded: cur.refunded,
        margin: Math.round(marginTotal), marginPct: marginRevenue > 0 ? Math.round((marginTotal / marginRevenue) * 1000) / 10 : null,
        pricedOrders, unknownOrders: missing.length, estimatedOrders: 0,
      },
      purchasePriceReady: real.available,
      missing: missing.slice(0, 100),
      series: buckets.map((b) => ({ ...b, net: Math.round(b.net), margin: Math.round(b.margin) })),
      byModel,
    });
  } catch {
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
