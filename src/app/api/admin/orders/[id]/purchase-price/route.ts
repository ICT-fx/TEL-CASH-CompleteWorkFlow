import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { requireAdmin } from '@/lib/auth';
import { parsePurchasePrice } from '@/lib/admin/purchasePrice';

// PUT /api/admin/orders/[id]/purchase-price — Édouard saisit le prix d'achat
// RÉEL de chaque article vendu (ce qu'il a vraiment payé pour l'appareil remis
// au client). Body : { items: [{ id: <order_item id>, price: "289,50" | null }] }.
// Réservé aux comptes qui ont l'accès « Ventes, marges et prix d'achat »
// (contrôlé par le middleware, lib/admin/permissions).
export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const { profile, response } = await requireAdmin();
    if (response) return response;

    const body = await request.json().catch(() => ({}));
    const list = Array.isArray(body.items) ? body.items : [];
    if (list.length === 0 || list.length > 50) {
      return NextResponse.json({ error: 'Aucun prix à enregistrer.' }, { status: 400 });
    }

    const db = createAdminClient();
    const { data: lines, error: linesErr } = await db
      .from('order_items')
      .select('id')
      .eq('order_id', id);
    if (linesErr) return NextResponse.json({ error: 'Commande introuvable.' }, { status: 404 });
    const valid = new Set((lines ?? []).map((l) => l.id as string));

    const now = new Date().toISOString();
    const saved: { id: string; price: number | null }[] = [];
    for (const raw of list) {
      const itemId = String(raw?.id || '');
      if (!valid.has(itemId)) return NextResponse.json({ error: 'Article inconnu dans cette commande.' }, { status: 400 });
      const parsed = parsePurchasePrice(raw?.price);
      if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
      const { error } = await db
        .from('order_items')
        .update({
          purchase_price_real: parsed.value,
          purchase_price_set_at: parsed.value == null ? null : now,
          purchase_price_set_by: parsed.value == null ? null : profile.id,
        })
        .eq('id', itemId)
        .eq('order_id', id);
      if (error) {
        const notReady = /purchase_price/.test(error.message || '');
        return NextResponse.json(
          { error: notReady ? 'La mise à jour de la base n’est pas encore faite (migration 044). Réessaie après.' : 'Enregistrement impossible.' },
          { status: notReady ? 409 : 500 },
        );
      }
      saved.push({ id: itemId, price: parsed.value });
    }
    return NextResponse.json({ ok: true, saved });
  } catch {
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
