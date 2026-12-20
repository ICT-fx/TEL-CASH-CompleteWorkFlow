import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { requireAdmin } from '@/lib/auth';
import {
  isBoxtalConfigured,
  createBoxtalShipment,
  downloadBoxtalLabel,
  parcelWeightKg,
  boxtalBase,
  BOXTAL_PENDING_PREFIX,
  looksLikeCarrierTracking,
  type BoxtalAddress,
} from '@/lib/boxtal';
import { sendShippedEmail } from '@/lib/email';
import { getOrderInvoiceLinksSafe, bestInvoiceLink } from '@/lib/invoice';
import { buildOrderNumberMap } from '@/lib/orderNumber';
import { orderCustomerEmail, orderCustomerName, orderCustomerPhone } from '@/lib/orderCustomer';
import { markShipped } from '@/lib/crm/shippedAt';

export const runtime = 'nodejs';

const LABELS_BUCKET = 'shipping-labels';

function countryIso(v: string | null | undefined): string {
  const s = (v || '').trim();
  if (!s) return 'FR';
  if (s.length === 2) return s.toUpperCase();
  if (/france/i.test(s)) return 'FR';
  return s.slice(0, 2).toUpperCase();
}

// Adresse client à partir de order.shipping_address (forme du checkout) + email.
function customerAddress(addr: any, email: string, phoneFallback: string): BoxtalAddress {
  const street = (addr?.address || '').trim();
  const numMatch = street.match(/^(\d+)/);
  return {
    type: 'RESIDENTIAL',
    email,
    phone: (addr?.phone || phoneFallback || '').toString(),
    firstName: addr?.firstName || '',
    lastName: addr?.lastName || '',
    number: numMatch ? numMatch[1] : null,
    street: numMatch ? street.replace(/^\d+\s*/, '') : street,
    postalCode: (addr?.zipCode || addr?.postalCode || '').toString(),
    city: addr?.city || '',
    countryIsoCode: countryIso(addr?.country),
  };
}

async function ensureBucket(supabase: ReturnType<typeof createAdminClient>) {
  const { data } = await supabase.storage.listBuckets();
  if (!data?.some((b) => b.name === LABELS_BUCKET)) {
    await supabase.storage.createBucket(LABELS_BUCKET, { public: false });
  }
}

// POST — génère le bordereau Boxtal (Chronopost express) pour la commande.
// Idempotent : ne régénère pas si un suivi existe déjà, sauf ?regenerate=true.
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const { response } = await requireAdmin();
    if (response) return response;

    if (!isBoxtalConfigured()) {
      return NextResponse.json({ error: 'Configurer Boxtal (clés API manquantes).' }, { status: 400 });
    }

    const url = new URL(request.url);
    const regenerate = url.searchParams.get('regenerate') === 'true';

    const supabase = createAdminClient();
    const { data: order, error } = await supabase
      .from('orders')
      .select('*, profile:profiles(email, full_name, phone)')
      .eq('id', id)
      .single();
    if (error || !order) {
      return NextResponse.json({ error: 'Commande introuvable' }, { status: 404 });
    }

    // Idempotence : bordereau déjà généré → on renvoie l'existant.
    if (order.tracking_number && !regenerate) {
      return NextResponse.json({
        alreadyGenerated: true,
        tracking_number: order.tracking_number,
        tracking_url: order.tracking_url,
      });
    }

    if (!order.shipping_address) {
      return NextResponse.json({ error: 'Aucune adresse de livraison sur la commande.' }, { status: 400 });
    }

    const { data: items } = await supabase
      .from('order_items')
      .select('quantity, product:products(category, product_type)')
      .eq('order_id', id);
    const weightKg = parcelWeightKg(
      (items || []).map((it: any) => ({
        category: it.product?.category,
        product_type: it.product?.product_type,
        quantity: it.quantity,
      })),
    );

    // Email réel du client : profil (compte) → guest_email (invité) → adresse.
    // Le repli boutique ne sert QU'À Boxtal (champ obligatoire), jamais de
    // destinataire à l'email d'expédition — sinon un invité ne recevrait pas
    // son suivi (parti à la boutique à la place).
    const realCustomerEmail = orderCustomerEmail(order);
    const customerEmail = realCustomerEmail || 'client@telandcash.fr';
    const customer = customerAddress(order.shipping_address, customerEmail, orderCustomerPhone(order) || '');

    // Adresse minimale requise par Chronopost.
    if (!customer.postalCode || !customer.city || !customer.street) {
      return NextResponse.json({ error: 'Adresse de livraison incomplète (rue, code postal, ville).' }, { status: 400 });
    }

    let shipment;
    try {
      shipment = await createBoxtalShipment({
        orderId: order.id,
        totalAmount: Number(order.total_amount) || 1,
        customer,
        weightKg,
      });
    } catch (e: any) {
      return NextResponse.json({ error: e?.message || 'Erreur Boxtal.' }, { status: 502 });
    }

    // Téléchargement + stockage du PDF (si Boxtal a fourni une URL de label).
    let labelStored = false;
    if (shipment.labelUrl) {
      try {
        const pdf = await downloadBoxtalLabel(shipment.labelUrl);
        await ensureBucket(supabase);
        await supabase.storage
          .from(LABELS_BUCKET)
          .upload(`orders/${id}.pdf`, pdf, { contentType: 'application/pdf', upsert: true });
        labelStored = true;
      } catch (e) {
        console.error('Boxtal label storage error:', e);
      }
    }

    // Référence de suivi.
    // ⚠️ Bug corrigé le 06/11/2026 : avant, si le n° Chronopost n'était pas
    // encore connu (cas quasi systématique, Boxtal V3 est asynchrone), on
    // envoyait au client la référence INTERNE Boxtal comme « référence de
    // suivi » → numéro faux pour le client. Et la mise à jour en base échouait
    // en silence (fulfillment_status='shipped' refusé par la contrainte CHECK
    // de la migration 004) → rien n'était enregistré, chaque clic recréait une
    // nouvelle expédition Boxtal.
    // Désormais :
    //  - n° Chronopost connu → enregistré + email client immédiat ;
    //  - sinon → réf. Boxtal stockée "BX:<id>" (jamais montrée au client),
    //    et le cron /api/cron/boxtal-tracking enverra l'email avec le VRAI
    //    numéro dès que Chronopost l'attribue.
    const carrierNumber = looksLikeCarrierTracking(shipment.trackingNumber) ? shipment.trackingNumber : null;
    const reference = carrierNumber || (shipment.orderId ? `${BOXTAL_PENDING_PREFIX}${shipment.orderId}` : null);

    const update: Record<string, any> = {
      fulfillment_status: 'fulfilled', // valeurs autorisées : unfulfilled|partial|fulfilled|cancelled
      shipping_confirmed_at: new Date().toISOString(),
      tracking_url: carrierNumber ? shipment.trackingUrl : null,
    };
    if (reference) update.tracking_number = reference;
    const { error: updErr } = await supabase.from('orders').update(update).eq('id', id);
    if (updErr) {
      console.error('shipping-label: mise à jour commande impossible', updErr);
      return NextResponse.json({
        error: `Bordereau créé chez Boxtal (réf. ${shipment.orderId}) mais non enregistré sur la commande : ${updErr.message}. Ne pas régénérer — prévenir le développeur.`,
      }, { status: 500 });
    }

    // Expédition effective (base du J+10) : seulement avec un vrai n° transporteur.
    // Mise à jour séparée et sans effet bloquant : si la migration 046 n'est pas
    // encore passée, la colonne n'existe pas et on continue normalement.
    if (carrierNumber) await markShipped(supabase, id);

    // Email client « commande expédiée » UNIQUEMENT avec un vrai n° Chronopost.
    let email: { sent: boolean; reason?: string } = {
      sent: false,
      reason: 'en attente du n° Chronopost — email envoyé automatiquement dès la prise en charge',
    };
    if (carrierNumber && realCustomerEmail) {
      const { data: allOrders } = await supabase.from('orders').select('id, created_at');
      const orderNumber = buildOrderNumberMap(allOrders || []).get(id) || `#${String(id).slice(0, 8)}`;
      const invoice = await getOrderInvoiceLinksSafe(order);
      email = await sendShippedEmail({
        to: realCustomerEmail,
        customerName: orderCustomerName(order),
        orderNumber: `n°${orderNumber}`,
        trackingNumber: carrierNumber,
        trackingUrl: shipment.trackingUrl || null,
        invoiceUrl: bestInvoiceLink(invoice),
      });
    }

    return NextResponse.json({
      success: true,
      tracking_number: carrierNumber,
      tracking_pending: !carrierNumber,
      tracking_url: carrierNumber ? shipment.trackingUrl : null,
      boxtal_order_id: shipment.orderId,
      label_stored: labelStored,
      label_available: Boolean(shipment.labelUrl || labelStored),
      email,
      // Réponse brute Boxtal : utile pour confirmer les champs label/suivi exacts
      // lors du premier vrai test (sandbox / prod).
      boxtal_raw: shipment.raw,
      env_base: boxtalBase(),
    });
  } catch (err: any) {
    console.error('shipping-label POST error:', err);
    return NextResponse.json({ error: err?.message || 'Erreur serveur' }, { status: 500 });
  }
}

// GET — renvoie le PDF du bordereau stocké (téléchargement admin).
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const { response } = await requireAdmin();
    if (response) return response;

    const supabase = createAdminClient();
    const { data, error } = await supabase.storage.from(LABELS_BUCKET).download(`orders/${id}.pdf`);
    if (error || !data) {
      return NextResponse.json({ error: 'Bordereau introuvable.' }, { status: 404 });
    }
    const buf = Buffer.from(await data.arrayBuffer());
    return new NextResponse(buf, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="bordereau-${String(id).slice(0, 8)}.pdf"`,
      },
    });
  } catch (err) {
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
