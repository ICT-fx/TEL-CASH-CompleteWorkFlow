import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { getAdminAccess, requireAdmin } from '@/lib/auth';
import { can } from '@/lib/admin/permissions';
import { loadRealCosts, realOrderMargin } from '@/lib/admin/purchasePrice';
import { buildOrderNumberMap } from '@/lib/orderNumber';
import { stripPickupCodeSecrets } from '@/lib/pickupCode';
import { loadSupplierCostIndex, type MarginItem } from '@/lib/admin/orderMargin';
import { fetchAll } from '@/lib/admin/sales';

// GET /api/admin/orders — List all orders
export async function GET(request: Request) {
  try {
    const { profile, response } = await requireAdmin();
    if (response) return response;

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = (page - 1) * limit;

    const supabase = createAdminClient();

    let query = supabase
      .from('orders')
      .select('*, profile:profiles(email, full_name)', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    // Statuts d'avant-paiement : pré-commandes jamais finalisées (panier
    // abandonné au paiement). On ne les affiche jamais dans l'admin.
    const PRE_PAYMENT_STATUSES = ['pending', 'awaiting_payment', 'failed'];

    if (status && status !== 'all') {
      if (status === 'active') {
        query = query.in('status', ['paid', 'supplier_ordered', 'shipped', 'delivered']);
      } else {
        query = query.eq('status', status);
        const delivery = searchParams.get('delivery');
        if (delivery === 'pickup') query = query.eq('delivery_method', 'pickup');
        else if (delivery === 'home') query = query.or('delivery_method.is.null,delivery_method.neq.pickup');
      }
    } else {
      // "Toutes" = uniquement les commandes réellement payées (et au-delà).
      query = query.not('status', 'in', `(${PRE_PAYMENT_STATUSES.join(',')})`);
    }

    const { data: orders, error, count } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    // Readable order numbers (n°1, n°2…) derived from the full order set.
    // Toutes les commandes (paginé, ordre stable) : n° lisibles et compteurs des onglets.
    const allOrders = await fetchAll<{ id: string; created_at: string; status: string; delivery_method: string | null }>((from, to) => supabase
      .from('orders')
      .select('id, created_at, status, delivery_method')
      .order('created_at')
      .order('id')
      .range(from, to));
    const numberMap = buildOrderNumberMap(allOrders || []);

    // Compteurs par statut pour les onglets (hors pré-paiement).
    const counts: Record<string, number> = { all: 0 };
    for (const o of allOrders || []) {
      const s = (o as any).status as string;
      if (PRE_PAYMENT_STATUSES.includes(s)) continue;
      counts.all += 1;
      counts[s] = (counts[s] || 0) + 1;
      // « Expédiée » couvre deux étapes différentes : colis parti, ou prêt en boutique.
      if (s === 'shipped') {
        const k = (o as any).delivery_method === 'pickup' ? 'shipped_pickup' : 'shipped_home';
        counts[k] = (counts[k] || 0) + 1;
      }
    }

    // Articles des commandes affichées : titres produits pour aperçu en liste.
    const orderIds = (orders || []).map((o) => o.id);
    const itemsByOrder = new Map<
      string,
      { id: string; title: string; quantity: number; price: number; storage: string | null; color: string | null; grade: string | null; real_cost?: number | null; indicative_cost?: number | null }[]
    >();
    const marginItemsByOrder = new Map<string, MarginItem[]>();
    if (orderIds.length > 0) {
      const { data: items } = await supabase
        .from('order_items')
        .select('id, order_id, product_name, quantity, price_at_purchase, cost_at_purchase, product:products(brand, model, storage_capacity, color, grade, brand_k, model_k, storage_k, grade_k, color_k)')
        .in('order_id', orderIds);
      for (const it of items || []) {
        const p = (it as any).product;
        const title = [p?.brand, p?.model].filter(Boolean).join(' ') || (it as any).product_name || 'Produit';
        const list = itemsByOrder.get((it as any).order_id) || [];
        list.push({
          id: (it as any).id,
          title,
          quantity: (it as any).quantity ?? 1,
          price: Number((it as any).price_at_purchase) || 0,
          storage: p?.storage_capacity ?? null,
          color: p?.color ?? null,
          grade: p?.grade ?? null,
        });
        itemsByOrder.set((it as any).order_id, list);
        const mList = marginItemsByOrder.get((it as any).order_id) || [];
        mList.push({
          quantity: (it as any).quantity ?? 1,
          price: Number((it as any).price_at_purchase) || 0,
          costAtPurchase: (it as any).cost_at_purchase == null ? null : Number((it as any).cost_at_purchase),
          keys: p ? { brand_k: p.brand_k ?? null, model_k: p.model_k ?? null, storage_k: p.storage_k ?? null, grade_k: p.grade_k ?? null, color_k: p.color_k ?? null } : null,
        });
        marginItemsByOrder.set((it as any).order_id, mList);
      }
    }

    // Marge = prix de vente − prix d'achat RÉEL saisi par Édouard (lib/admin/purchasePrice).
    // Le prix fournisseur actuel n'est qu'une indication à côté du champ de saisie.
    // Ces chiffres ne sont envoyés qu'aux comptes qui ont l'accès « Ventes, marges et prix d'achat ».
    const access = await getAdminAccess(profile);
    const showMoney = can(access, 'finances');
    const supplierIndex = showMoney
      ? await loadSupplierCostIndex(supabase, Array.from(marginItemsByOrder.values()).flat().map((m) => m.keys?.model_k))
      : null;
    const real = showMoney ? await loadRealCosts(supabase, orderIds) : null;
    if (showMoney && supplierIndex && real) {
      for (const [orderId, list] of itemsByOrder) {
        const mList = marginItemsByOrder.get(orderId) || [];
        list.forEach((it, i) => {
          it.real_cost = real.byItem.get(it.id) ?? null;
          it.indicative_cost = supplierIndex.lookup(mList[i]?.keys ?? null);
        });
      }
    }

    const numberedOrders = (orders || []).map((o) => {
      const items = itemsByOrder.get(o.id) || [];
      const base = {
        ...stripPickupCodeSecrets(o),
        order_number: numberMap.get(o.id) ?? null,
        items: showMoney ? items : items.map(({ real_cost: _r, indicative_cost: _i, ...rest }) => rest),
      };
      if (!showMoney || !real) return base;
      return {
        ...base,
        margin: realOrderMargin(
          items.map((it) => ({ quantity: it.quantity, price: it.price, realCost: it.real_cost ?? null, indicativeCost: it.indicative_cost ?? null })),
          Number((o as any).discount_amount) || 0,
          real.available,
        ),
      };
    });

    return NextResponse.json({
      orders: numberedOrders,
      canSeeMoney: showMoney,
      purchasePriceReady: real?.available ?? null,
      counts,
      pagination: { page, limit, total: count || 0 },
    });
  } catch (err) {
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
