import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { getAdminAccess, requireAdmin } from '@/lib/auth';
import { can } from '@/lib/admin/permissions';
import { fetchAll, loadSales } from '@/lib/admin/sales';
import { loadRealCosts } from '@/lib/admin/purchasePrice';

// GET /api/admin/margins/stats — marges réalisées.
// Depuis déc. 2026 : uniquement les articles dont Édouard a saisi le prix
// d'achat RÉEL (lib/admin/purchasePrice). Les autres sont exclus : avant, le
// prix d'achat « figé » à la vente était celui du produit annoncé (souvent un
// grade A alors qu'Édouard achète un grade B), d'où des marges fausses.
// Mêmes ventes que partout ailleurs (lib/admin/sales : tests exclus).
export async function GET() {
  const { profile, response } = await requireAdmin();
  if (response) return response;
  if (!can(await getAdminAccess(profile), 'finances')) {
    return NextResponse.json({ stats: null });
  }
  const db = createAdminClient();

  const { orders } = await loadSales(db);
  const sold = orders.filter((o) => o.net > 0);
  const ids = sold.map((o) => o.id);
  const real = await loadRealCosts(db, ids);

  type Row = { id: string; order_id: string; quantity: number | null; price_at_purchase: number | string | null };
  const items: Row[] = [];
  for (let i = 0; i < ids.length; i += 150) {
    items.push(...await fetchAll<Row>((from, to) => db
      .from('order_items')
      .select('id, order_id, quantity, price_at_purchase')
      .in('order_id', ids.slice(i, i + 150))
      .range(from, to)));
  }

  let totalMarginEuro = 0;
  let totalCost = 0;
  let salesCount = 0;
  let missing = 0;
  for (const it of items) {
    const qty = it.quantity || 1;
    const cost = real.byItem.get(it.id);
    if (cost == null) { missing += qty; continue; }
    const price = Number(it.price_at_purchase) || 0;
    totalMarginEuro += (price - cost) * qty;
    totalCost += cost * qty;
    salesCount += qty;
  }

  const avgMarginPct = totalCost > 0 ? totalMarginEuro / totalCost : 0;
  return NextResponse.json({
    stats: { totalMarginEuro, salesCount, avgMarginPct, missing, ready: real.available },
  });
}
