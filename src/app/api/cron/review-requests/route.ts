import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { requireAdmin } from '@/lib/auth';
import { sendEmail } from '@/lib/email';
import { buildOrderNumberMap } from '@/lib/orderNumber';
import { runReviewQueue } from '@/lib/crm/reviewQueue';
import { createReviewStore } from '@/lib/crm/reviewStore';
import { reviewRequestEmail } from '@/lib/crm/templates';
import { listUnsubscribeHeaders, marketingFrom, signEmailToken, unsubscribePageUrl } from '@/lib/crm/newsletter';
import { REVIEW_REQUESTS_LIVE_SINCE, REVIEW_REQUESTS_PAUSED } from '@/lib/crm/pause';

// Demande d'avis J+10 après l'expédition effective (voir lib/crm/reviewRequest.ts).
//
// ACTIVÉ depuis le 26/12/2026 (voir lib/crm/pause.ts) pour les commandes
// expédiées ou retirées à partir de REVIEW_REQUESTS_LIVE_SINCE.
//   REVIEW_REQUESTS_ENABLED=false (Vercel) coupe les envois.
//   REVIEW_REQUESTS_START_AT ne peut que reculer le départ, jamais l'avancer.
// Lien d'avis : Trustpilot (décision de Yanis du 20/12 : Google a déjà assez
// d'avis). Surchargeable par REVIEW_URL_HOME / REVIEW_URL_PICKUP.
// Retraits en boutique inclus (décision du 20/12) ; REVIEW_REQUESTS_INCLUDE_PICKUP=false pour les exclure.
// Sinon le cron tourne « à blanc » (dryRun) et renvoie seulement le nombre de
// commandes qui SERAIENT concernées, sans rien réserver ni envoyer.
// ?dryRun=1 force le mode à blanc (admin connecté ou CRON_SECRET).
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function authorize(request: Request): Promise<NextResponse | null> {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get('authorization') === `Bearer ${secret}`) return null;
  const { response } = await requireAdmin();
  return response ?? null;
}

export async function GET(request: Request) {
  const denied = await authorize(request);
  if (denied) return denied;

  const enabled = !REVIEW_REQUESTS_PAUSED && process.env.REVIEW_REQUESTS_ENABLED !== 'false';
  const liveSince = new Date(REVIEW_REQUESTS_LIVE_SINCE);
  const envStart = process.env.REVIEW_REQUESTS_START_AT ? new Date(process.env.REVIEW_REQUESTS_START_AT) : null;
  // On garde la date la plus tardive : jamais de sollicitation avant l'activation.
  const startAt = envStart && !isNaN(envStart.getTime()) && envStart > liveSince ? envStart : liveSince;
  const reviewUrlHome = process.env.REVIEW_URL_HOME || 'https://fr.trustpilot.com/evaluate/telandcash.fr';
  const reviewUrlPickup = process.env.REVIEW_URL_PICKUP || reviewUrlHome;
  const includePickup = process.env.REVIEW_REQUESTS_INCLUDE_PICKUP !== 'false';
  const forcedDry = new URL(request.url).searchParams.get('dryRun') === '1';
  const ready = enabled && !!startAt && !isNaN(startAt.getTime());
  const dryRun = forcedDry || !ready;

  const db = createAdminClient();
  const store = createReviewStore(db);
  // Même numérotation que les autres e-mails clients (« n°156 »), calculée une fois.
  let numbers: Map<string, number> | null = null;
  const orderLabel = async (id: string, fallback: string) => {
    if (!numbers) {
      const { data } = await db.from('orders').select('id, created_at');
      numbers = buildOrderNumberMap(data || []);
    }
    const n = numbers.get(id);
    return n != null ? `n°${n}` : fallback;
  };
  const report = await runReviewQueue(
    store,
    async (row) => {
      const full = await store.details(row.orderId);
      if (!full?.email) return { sent: false, reason: 'adresse absente' };
      const token = signEmailToken(full.email);
      const mail = reviewRequestEmail({
        customerName: full.customerName,
        productName: full.productName,
        orderNumber: await orderLabel(full.orderId, full.orderNumber),
        reviewUrl: full.deliveryMethod === 'pickup' ? reviewUrlPickup : reviewUrlHome,
        pickup: full.deliveryMethod === 'pickup',
        unsubscribeUrl: unsubscribePageUrl(token, 'review'),
      });
      return sendEmail(full.email, mail.subjects[0], mail.html, {
        text: mail.text,
        from: marketingFrom(),
        replyTo: 'infos@telandcash.fr',
        headers: listUnsubscribeHeaders(token, 'review'),
      });
    },
    { startAt: startAt && !isNaN(startAt.getTime()) ? startAt : new Date(), includePickup },
    new Date(),
    { dryRun },
  );

  // Pas d'identifiant de commande dans la réponse en mode à blanc : un nombre suffit.
  return NextResponse.json({
    mode: dryRun ? 'dry_run' : 'live',
    paused: REVIEW_REQUESTS_PAUSED || undefined,
    notReadyBecause: ready ? undefined : [
      !enabled && 'REVIEW_REQUESTS_ENABLED',
      (!startAt || isNaN(startAt.getTime())) && 'REVIEW_REQUESTS_START_AT',
    ].filter(Boolean),
    sent: report.sent,
    failed: report.failed,
    skipped: report.skipped,
    claimedElsewhere: report.claimedElsewhere,
    wouldSend: report.dryRunWouldSend.length,
  });
}
