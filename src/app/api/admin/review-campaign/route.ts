import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { requireOwner } from '@/lib/auth';
import { sendEmail } from '@/lib/email';
import { buildOrderNumberMap } from '@/lib/orderNumber';
import { fetchAll } from '@/lib/admin/sales';
import { createReviewStore } from '@/lib/crm/reviewStore';
import { campaignSelection } from '@/lib/crm/reviewCampaign';
import { reviewIdempotencyKey } from '@/lib/crm/reviewRequest';
import { firstName, reviewRequestEmail } from '@/lib/crm/templates';
import { listUnsubscribeHeaders, marketingFrom, signEmailToken, unsubscribePageUrl } from '@/lib/crm/newsletter';

// Campagne UNIQUE « votre avis » vers les commandes déjà remises (déc. 2026).
// GET  : aperçu, n'envoie rien.
// POST { confirm: 'ENVOYER', orderIds: [...] } : envoie à ces commandes, et
//        seulement si elles sont encore dans la sélection au moment de l'envoi.
// Même clé que le cron J+10 : une commande déjà sollicitée ne l'est jamais deux
// fois, ni par cette campagne ni par le cron. Administrateurs uniquement.
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const MAX_PER_CALL = 25;
const PAUSE_MS = 700; // Resend : 2 envois par seconde au plus

const REVIEW_URL = process.env.REVIEW_URL_HOME || 'https://fr.trustpilot.com/evaluate/telandcash.fr';
const mask = (e: string) => e.replace(/^(.{2}).*(@.*)$/, '$1***$2');

async function load() {
  const db = createAdminClient();
  const store = createReviewStore(db);
  const { send, skipped } = campaignSelection(await store.listPast(), new Date());
  const all = await fetchAll<{ id: string; created_at: string }>((from, to) =>
    db.from('orders').select('id, created_at').order('created_at').order('id').range(from, to));
  const numbers = buildOrderNumberMap(all || []);
  return { store, send, skipped, numbers };
}

export async function GET() {
  const { response } = await requireOwner();
  if (response) return response;
  const { send, skipped, numbers } = await load();
  return NextResponse.json({
    count: send.length,
    skipped,
    orders: send.map((r) => ({
      id: r.orderId, n: numbers.get(r.orderId) ?? null, prenom: firstName(r.customerName), produit: r.productName,
      retrait: r.deliveryMethod === 'pickup', email: mask(r.email || ''),
    })),
  });
}

export async function POST(request: Request) {
  const { response } = await requireOwner();
  if (response) return response;
  const body = await request.json().catch(() => null);
  const ids: string[] = Array.isArray(body?.orderIds) ? body.orderIds.filter((x: unknown) => typeof x === 'string') : [];
  if (body?.confirm !== 'ENVOYER' || !ids.length) {
    return NextResponse.json({ error: 'Confirmation ou commandes manquantes' }, { status: 400 });
  }
  if (ids.length > MAX_PER_CALL) return NextResponse.json({ error: `${MAX_PER_CALL} commandes maximum par envoi` }, { status: 400 });

  const { store, send, numbers } = await load();
  const wanted = new Set(ids);
  const targets = send.filter((r) => wanted.has(r.orderId));
  const report = { sent: [] as number[], failed: [] as number[], alreadyDone: 0, notEligible: wanted.size - targets.length };
  for (const r of targets) {
    const n = numbers.get(r.orderId) ?? 0;
    const key = reviewIdempotencyKey(r.orderId);
    // Réservé AVANT l'envoi : un double clic ou deux onglets ne doublonnent pas.
    if (!(await store.claim(key, r.orderId, new Date()))) { report.alreadyDone++; continue; }
    const email = r.email!;
    const token = signEmailToken(email);
    const pickup = r.deliveryMethod === 'pickup';
    const mail = reviewRequestEmail({
      customerName: r.customerName, productName: r.productName, orderNumber: n ? `n°${n}` : r.orderNumber,
      reviewUrl: REVIEW_URL, pickup, past: true, unsubscribeUrl: unsubscribePageUrl(token, 'review'),
    });
    let res: { sent: boolean; reason?: string };
    try {
      res = await sendEmail(email, mail.subjects[0], mail.html, {
        text: mail.text, from: marketingFrom(), replyTo: 'infos@telandcash.fr', headers: listUnsubscribeHeaders(token, 'review'),
      });
    } catch (e: any) {
      res = { sent: false, reason: e?.message };
    }
    if (res.sent) { await store.markSent(key, new Date()); report.sent.push(n); }
    else {
      // Pas de reprise automatique (next = null) : le cron ne doit pas renvoyer avec le texte « il y a 10 jours ».
      const err = String(res.reason || 'échec').replace(/[^\s@<>]+@[^\s@<>]+/g, '[adresse]').slice(0, 300);
      await store.markFailed(key, 1, null, err, new Date());
      report.failed.push(n);
    }
    await new Promise((ok) => setTimeout(ok, PAUSE_MS));
  }
  return NextResponse.json(report);
}
