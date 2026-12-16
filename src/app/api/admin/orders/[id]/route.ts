import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { getAdminAccess, requireAdmin } from '@/lib/auth';
import { can } from '@/lib/admin/permissions';
import { loadRealCosts, realOrderMargin } from '@/lib/admin/purchasePrice';
import { buildOrderNumberMap } from '@/lib/orderNumber';
import { boxtalAuthCheck } from '@/lib/boxtal';
import { stripPickupCodeSecrets } from '@/lib/pickupCode';
import { sendOrderStatusUpdateEmail } from '@/lib/email';
import { loadSupplierCostIndex } from '@/lib/admin/orderMargin';
import { orderCustomerEmail, orderCustomerName } from '@/lib/orderCustomer';
import { isPendingBoxtalRef } from '@/lib/boxtal';
import { syncOrderTracking } from '@/lib/trackingSync';

// Statuts génériques notifiés par email depuis cette route (menu déroulant +
// bouton "Marquer comme retirée/livrée"). Volontairement PAS 'shipped' : ce
// statut a ses propres emails dédiés (sendShippedEmail / sendPickupReadyEmail,
// avec pour le retrait la case de confirmation obligatoire côté UI) — les
// déclencher ici court-circuiterait cette garde. PAS non plus
// 'cancelled'/'refunded' (gérés par la route /refund) ni 'paid' (webhook Stripe).
const STATUS_UPDATE_EMAIL_STATUSES = new Set(['supplier_ordered', 'delivered']);

// GET /api/admin/orders/[id] — Get order detail (admin)
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { profile, response } = await requireAdmin();
    if (response) return response;

    const supabase = createAdminClient();

    const { data: order, error } = await supabase
      .from('orders')
      .select('*, profile:profiles(email, full_name, phone)')
      .eq('id', id)
      .single();

    if (error || !order) {
      return NextResponse.json({ error: 'Commande introuvable' }, { status: 404 });
    }

    // N° Chronopost en attente → tentative de récupération à l'ouverture
    // (best-effort, en plus du cron quotidien). Envoie l'email de suivi si trouvé.
    if (isPendingBoxtalRef(order.tracking_number)) {
      try {
        const r = await syncOrderTracking(supabase, order);
        if (r.updated && r.trackingNumber) order.tracking_number = r.trackingNumber;
      } catch (e) {
        console.warn('Synchro suivi Boxtal impossible:', e);
      }
    }

    const { data: items } = await supabase
      .from('order_items')
      .select('*, product:products(brand, model, images, imei, storage_capacity, color, grade, category, product_type, brand_k, model_k, storage_k, grade_k, color_k)')
      .eq('order_id', id);

    // Readable order number (n°1, n°2…) derived from the full order set.
    const { data: allOrders } = await supabase
      .from('orders')
      .select('id, created_at');
    const numberMap = buildOrderNumberMap(allOrders || []);

    // « configuré » = clés présentes ET auth V3 OK sur la base configurée
    // (BOXTAL_API_BASE). boxtalError porte la raison exacte de l'échec
    // (HTTP status, clés manquantes...) pour l'afficher à l'admin au lieu
    // d'un message générique qui ne dit pas si le problème est "pas de clés"
    // ou "clés présentes mais refusées".
    const { ok: boxtalConfigured, reason: boxtalError } = await boxtalAuthCheck();

    // Le code de retrait lui-même ne doit JAMAIS atteindre l'admin (cf.
    // lib/pickupCode.ts) — seul son statut de vérification est utile côté UI.
    // "Qui a validé" est résolu séparément (pas d'embed FK — cf. migration 041).
    let pickupCodeVerifiedByName: string | null = null;
    if (order.pickup_code_verified_by) {
      const { data: verifier } = await supabase
        .from('profiles')
        .select('full_name, email')
        .eq('id', order.pickup_code_verified_by)
        .single();
      pickupCodeVerifiedByName = verifier?.full_name || verifier?.email || null;
    }
    const numberedOrder = {
      ...stripPickupCodeSecrets(order),
      order_number: numberMap.get(order.id) ?? null,
      has_pickup_code: Boolean(order.pickup_code),
      pickup_code_verified_by_name: pickupCodeVerifiedByName,
    };

    // Marge = prix de vente − prix d'achat RÉEL saisi (lib/admin/purchasePrice).
    // Prix d'achat, coûts et marge : seulement pour l'accès « Ventes, marges et prix d'achat ».
    const access = await getAdminAccess(profile);
    const showMoney = can(access, 'finances');
    let margin = null;
    let purchasePriceReady: boolean | null = null;
    let outItems: any[] = items || [];
    if (showMoney) {
      const supplierIndex = await loadSupplierCostIndex(supabase, (items || []).map((it: any) => it.product?.model_k));
      const real = await loadRealCosts(supabase, [id]);
      purchasePriceReady = real.available;
      outItems = (items || []).map((it: any) => ({
        ...it,
        real_cost: real.byItem.get(it.id) ?? null,
        real_cost_set_at: real.setAtByItem.get(it.id) ?? null,
        indicative_cost: supplierIndex.lookup(it.product ? { brand_k: it.product.brand_k ?? null, model_k: it.product.model_k ?? null, storage_k: it.product.storage_k ?? null, grade_k: it.product.grade_k ?? null, color_k: it.product.color_k ?? null } : null),
      }));
      margin = realOrderMargin(outItems.map((it: any) => ({
        quantity: it.quantity ?? 1,
        price: Number(it.price_at_purchase) || 0,
        realCost: it.real_cost,
        indicativeCost: it.indicative_cost,
      })), Number(order.discount_amount) || 0, real.available);
    } else {
      // Jamais de coût d'achat pour un employé sans cet accès.
      outItems = (items || []).map(({ cost_at_purchase: _c, purchase_price_real: _p, purchase_price_set_by: _b, purchase_price_set_at: _a, ...rest }: any) => rest);
    }

    return NextResponse.json({ order: numberedOrder, items: outItems, boxtalConfigured, boxtalError, margin, canSeeMoney: showMoney, purchasePriceReady });
  } catch (err) {
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}

// PUT /api/admin/orders/[id] — Update order status / tracking
export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { profile, response } = await requireAdmin();
    if (response) return response;

    const body = await request.json();
    const updateData: Record<string, any> = {};

    // Vendeur au comptoir (accès « Vérifier un retrait » sans « Commandes ») :
    // il peut seulement marquer « retirée » une commande en retrait boutique
    // dont le code a été vérifié (garde-fou juste en dessous).
    const access = await getAdminAccess(profile);
    if (!can(access, 'orders')) {
      const keys = Object.keys(body || {});
      if (body?.status !== 'delivered' || keys.some((k) => k !== 'status')) {
        return NextResponse.json({ error: "Tu n'as pas accès à cette action." }, { status: 403 });
      }
      const { data: cur } = await createAdminClient()
        .from('orders').select('delivery_method').eq('id', id).single();
      if (cur?.delivery_method !== 'pickup') {
        return NextResponse.json({ error: "Tu n'as pas accès à cette action." }, { status: 403 });
      }
    }

    // Garde-fous serveur (avant : contournables via le menu « Changer le statut ») :
    //  - « Prête / Expédiée » doit passer par /ship (IMEI + photos, et surtout
    //    l'email du CODE DE RETRAIT) — sinon le client ne reçoit jamais son code ;
    //  - « Retirée » en retrait boutique exige un code vérifié.
    if (body.status === 'shipped' || body.status === 'delivered') {
      const supa = createAdminClient();
      const { data: cur } = await supa
        .from('orders')
        .select('status, delivery_method, pickup_code_verified_at')
        .eq('id', id)
        .single();
      if (cur && body.status === 'shipped' && cur.status !== 'shipped') {
        return NextResponse.json(
          { error: cur.delivery_method === 'pickup'
              ? 'Utilise le bouton « Marquer prête à retirer » : c\'est lui qui envoie le code de retrait au client.'
              : 'Utilise le bouton « Expédier (IMEI + photos) ».' },
          { status: 400 }
        );
      }
      if (cur && body.status === 'delivered' && cur.delivery_method === 'pickup' && !cur.pickup_code_verified_at) {
        return NextResponse.json(
          { error: 'Code de retrait non vérifié — vérifie le code du client avant de marquer la commande comme retirée.' },
          { status: 400 }
        );
      }
    }

    if (body.status) updateData.status = body.status;
    if (body.tracking_number) updateData.tracking_number = body.tracking_number;
    if (body.tracking_url !== undefined) updateData.tracking_url = body.tracking_url;
    if (body.notes) updateData.notes = body.notes;

    const supabase = createAdminClient();

    // Statut avant mise à jour, pour ne notifier que sur un vrai changement
    // (évite un email en boucle si l'admin re-sauvegarde le même statut).
    const previousStatus = body.status
      ? (await supabase.from('orders').select('status').eq('id', id).single()).data?.status
      : null;

    const { data: order, error } = await supabase
      .from('orders')
      .update(updateData)
      .eq('id', id)
      .select('*, profile:profiles(email, full_name)')
      .single();

    if (error || !order) {
      return NextResponse.json({ error: 'Commande introuvable' }, { status: 404 });
    }

    // Compte → email du profil ; invité → guest_email (cf. lib/orderCustomer).
    const customerEmail = orderCustomerEmail(order);
    if (
      body.status &&
      body.status !== previousStatus &&
      STATUS_UPDATE_EMAIL_STATUSES.has(body.status) &&
      customerEmail
    ) {
      const numberMap = buildOrderNumberMap(
        (await supabase.from('orders').select('id, created_at')).data || []
      );
      // AWAIT obligatoire : sur Vercel, une promesse non attendue est coupée
      // dès que la réponse part → l'email ne partait souvent jamais.
      await sendOrderStatusUpdateEmail({
        to: customerEmail,
        customerName: orderCustomerName(order),
        orderNumber: `n°${numberMap.get(order.id) ?? order.id.slice(0, 8).toUpperCase()}`,
        status: body.status as 'supplier_ordered' | 'delivered',
        deliveryMethod: order.delivery_method,
      }).catch(() => {});
    }

    return NextResponse.json({ order: stripPickupCodeSecrets(order) });
  } catch (err) {
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
