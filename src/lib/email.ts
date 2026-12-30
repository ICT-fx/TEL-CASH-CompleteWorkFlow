// Envoi d'emails transactionnels via Resend (API HTTP directe — pas de dépendance
// npm). Serveur uniquement (lit RESEND_API_KEY).
//
// Si RESEND_API_KEY est absente, l'envoi est ignoré proprement (aucun crash) :
// la génération du bordereau ne doit jamais échouer à cause de l'email.

import {
  PICKUP_STORE_NAME, PICKUP_STORE_ADDRESS_LINE1,
  PICKUP_STORE_ADDRESS_LINE2, PICKUP_STORE_PHONE, PICKUP_STORE_HOURS,
} from '@/lib/shipping';
import { formatPickupCodeForDisplay } from '@/lib/pickupCode';

function env(n: string): string {
  return (process.env[n] || '').trim();
}

export function isEmailConfigured(): boolean {
  return Boolean(env('SMTP_HOST') || env('RESEND_API_KEY'));
}

// Adresse de la boutique qui reçoit les notifications « nouvelle commande ».
// Priorité : MERCHANT_EMAIL > adresse de l'expéditeur RESEND_FROM > défaut enseigne.
export function merchantEmail(): string {
  const explicit = env('MERCHANT_EMAIL');
  if (explicit) return explicit;
  const from = env('RESEND_FROM');
  // Extrait l'adresse d'un format « Nom <email@x> » si présent.
  const m = from.match(/<([^>]+)>/);
  if (m) return m[1].trim();
  if (from.includes('@')) return from;
  return 'infos@telandcash.fr';
}

// Copie de contrôle des e-mails adressés à la boutique (messages du site,
// nouvelles commandes, demandes SAV). EMAIL_COPY_TO = une ou plusieurs
// adresses séparées par des virgules (ex. la boîte de l'agence). Vide = rien.
export function merchantCopyAddresses(): string[] {
  const main = merchantEmail().toLowerCase();
  return env('EMAIL_COPY_TO')
    .split(',')
    .map((a) => a.trim())
    .filter((a) => a.includes('@') && a.toLowerCase() !== main);
}

export interface EmailResult {
  sent: boolean;
  reason?: string;
}

// Format monétaire FR (12.5 → « 12,50 € »).
function eur(n: number): string {
  return `${n.toFixed(2).replace('.', ',')} €`;
}

export interface OrderEmailLine {
  name: string;
  quantity: number;
  unitPrice: number; // prix unitaire payé (€)
}

// Adresse expéditeur commune aux deux transports.
// Priorité : EMAIL_FROM > RESEND_FROM > SMTP_USER > défaut enseigne.
function fromAddress(): string {
  return (
    env('EMAIL_FROM') ||
    env('RESEND_FROM') ||
    env('SMTP_USER') ||
    'TEL & CASH <infos@telandcash.fr>'
  );
}

// Envoi via le SMTP de la boîte pro du domaine (OVH, IONOS, Gandi…).
// Transport retenu dès que SMTP_HOST est défini. Port 465 = SSL implicite,
// 587 = STARTTLS. nodemailer est importé dynamiquement (serveur uniquement).
// Options d'envoi : « Répondre » qui va directement au client (replyTo) et
// copie cachée de contrôle (bcc, voir EMAIL_COPY_TO).
// headers : en-têtes ajoutés (ex. List-Unsubscribe pour les e-mails relationnels
// et marketing, RFC 8058). text : version texte brut (multipart/alternative).
export interface SendOpts { replyTo?: string; bcc?: string[]; headers?: Record<string, string>; text?: string; from?: string }

async function sendViaSmtp(to: string, subject: string, html: string, opts: SendOpts = {}): Promise<EmailResult> {
  const host = env('SMTP_HOST');
  const port = parseInt(env('SMTP_PORT') || '465', 10);
  const user = env('SMTP_USER');
  const pass = env('SMTP_PASSWORD');
  try {
    const nodemailer = (await import('nodemailer')).default;
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: user ? { user, pass } : undefined,
    });
    await transporter.sendMail({
      from: opts.from || fromAddress(), to, subject, html,
      ...(opts.text ? { text: opts.text } : {}),
      ...(opts.headers ? { headers: opts.headers } : {}),
      ...(opts.replyTo ? { replyTo: opts.replyTo } : {}),
      ...(opts.bcc && opts.bcc.length ? { bcc: opts.bcc } : {}),
    });
    return { sent: true };
  } catch (e: any) {
    return { sent: false, reason: e?.message || 'erreur SMTP' };
  }
}

// Envoi via l'API HTTP Resend (fallback si aucun SMTP configuré).
async function sendViaResend(to: string, subject: string, html: string, opts: SendOpts = {}): Promise<EmailResult> {
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: opts.from || fromAddress(), to, subject, html,
        ...(opts.text ? { text: opts.text } : {}),
        ...(opts.headers ? { headers: opts.headers } : {}),
        ...(opts.replyTo ? { reply_to: opts.replyTo } : {}),
        ...(opts.bcc && opts.bcc.length ? { bcc: opts.bcc } : {}),
      }),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => '');
      return { sent: false, reason: `Resend HTTP ${res.status} ${t}`.trim() };
    }
    return { sent: true };
  } catch (e: any) {
    return { sent: false, reason: e?.message || 'erreur réseau' };
  }
}

// Bloc « Votre facture » réutilisé dans les emails d'expédition / retrait.
function invoiceBlock(invoiceUrl?: string | null): string {
  if (!invoiceUrl) return '';
  return `
      <p style="margin:18px 0 0;font-size:14px;color:#5A6172">
        🧾 Votre facture : <a href="${invoiceUrl}" style="color:#2F6BFF;font-weight:700">la consulter / la télécharger</a>
      </p>`;
}

// Dispatcher : SMTP en priorité (boîte pro du domaine), sinon Resend.
export async function sendEmail(to: string, subject: string, html: string, opts: SendOpts = {}): Promise<EmailResult> {
  if (!to) return { sent: false, reason: 'destinataire manquant' };
  if (env('SMTP_HOST')) return sendViaSmtp(to, subject, html, opts);
  if (env('RESEND_API_KEY')) return sendViaResend(to, subject, html, opts);
  return { sent: false, reason: 'aucun fournisseur email configuré (SMTP_HOST ou RESEND_API_KEY)' };
}

// Email « Votre commande est expédiée » avec n° de suivi + lien Chronopost.
export async function sendShippedEmail(opts: {
  to: string;
  customerName?: string | null;
  orderNumber: string;
  trackingNumber: string;
  trackingUrl?: string | null; // peut être absent tant que Chronopost n'a pas pris en charge
  invoiceUrl?: string | null;
}): Promise<EmailResult> {
  const name = (opts.customerName || '').trim();
  const subject = `Votre commande ${opts.orderNumber} est expédiée ✦ TEL & CASH`;
  const trackBlock = opts.trackingUrl
    ? `<a href="${opts.trackingUrl}" style="display:inline-block;background:#2F6BFF;color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:10px">Suivre mon colis</a>`
    : `<p style="color:#9AA3B2;font-size:12px;margin:0">Le lien de suivi Chronopost sera actif dès la prise en charge du colis.</p>`;
  const html = `
  <div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:560px;margin:0 auto;color:#0B1437">
    <div style="background:#0B1437;padding:24px;border-radius:16px 16px 0 0;text-align:center">
      <span style="color:#fff;font-size:22px;font-weight:800;letter-spacing:-.5px">TEL <span style="color:#2F6BFF">&amp;</span> CASH</span>
    </div>
    <div style="border:1px solid #eef;border-top:0;padding:28px;border-radius:0 0 16px 16px">
      <h1 style="font-size:20px;margin:0 0 8px">Bonne nouvelle${name ? `, ${name}` : ''} — votre commande est expédiée 🚚</h1>
      <p style="color:#5A6172;font-size:14px;line-height:1.6">
        Votre commande <strong>${opts.orderNumber}</strong> vient de partir en <strong>Chronopost</strong>.
      </p>
      <div style="background:#F7F9FF;border:1px solid #E7EAF1;border-radius:12px;padding:16px;margin:18px 0">
        <p style="margin:0 0 4px;font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#6B7A99;font-weight:700">N° de colis Chronopost</p>
        <p style="margin:0;font-size:18px;font-weight:800;letter-spacing:.5px">${opts.trackingNumber}</p>
      </div>
      ${trackBlock}
      ${invoiceBlock(opts.invoiceUrl)}
      <p style="color:#9AA3B2;font-size:12px;line-height:1.6;margin-top:22px">
        Une question ? Répondez à cet email ou écrivez-nous à infos@telandcash.fr — garantie 24 mois incluse.
      </p>
    </div>
  </div>`;
  return sendEmail(opts.to, subject, html);
}

// Email « Votre commande est prête à retirer » — remise en main propre en
// boutique, pas de suivi transporteur (contrairement à sendShippedEmail).
//
// Contient le code de retrait (anti-fraude comptoir — cf. lib/pickupCode.ts),
// affiché en gros, en TEXTE SEUL — pas de QR : beaucoup de clients mail
// (Gmail compris, en pratique constaté) bloquent ou n'affichent pas les
// images en data URI, donc le QR n'apparaissait tout simplement pas. Le
// code texte suffit, le commerçant n'a besoin d'aucun scanner. Ce code
// n'apparaît QUE dans cet email — jamais dans la confirmation de commande,
// jamais côté admin.
export async function sendPickupReadyEmail(opts: {
  to: string;
  customerName?: string | null;
  orderNumber: string;
  pickupCode: string;
  invoiceUrl?: string | null;
}): Promise<EmailResult> {
  const name = (opts.customerName || '').trim();
  const subject = `Votre commande ${opts.orderNumber} est prête à retirer ✦ TEL & CASH`;
  const displayCode = formatPickupCodeForDisplay(opts.pickupCode);
  const html = `
  <div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:560px;margin:0 auto;color:#0B1437">
    <div style="background:#0B1437;padding:24px;border-radius:16px 16px 0 0;text-align:center">
      <span style="color:#fff;font-size:22px;font-weight:800;letter-spacing:-.5px">TEL <span style="color:#2F6BFF">&amp;</span> CASH</span>
    </div>
    <div style="border:1px solid #eef;border-top:0;padding:28px;border-radius:0 0 16px 16px">
      <h1 style="font-size:20px;margin:0 0 8px">Bonne nouvelle${name ? `, ${name}` : ''} — votre commande est prête 🎉</h1>
      <p style="color:#5A6172;font-size:14px;line-height:1.6">
        Votre commande <strong>${opts.orderNumber}</strong> vous attend en boutique, gratuitement.
      </p>
      <div style="background:#0B1437;border-radius:14px;padding:22px;margin:18px 0;text-align:center">
        <p style="margin:0 0 10px;font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#9AA3B2;font-weight:700">Votre code de retrait</p>
        <p style="margin:0;font-size:32px;font-weight:800;letter-spacing:3px;color:#fff;font-family:monospace">${displayCode}</p>
      </div>
      <div style="background:#F7F9FF;border:1px solid #E7EAF1;border-radius:12px;padding:20px;margin:18px 0">
        <p style="margin:0 0 10px;font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#6B7A99;font-weight:700">Adresse de retrait</p>
        <table role="presentation" style="width:100%;border-collapse:collapse">
          <tr>
            <td style="padding:0 10px 0 0;vertical-align:top;font-size:16px;line-height:1.5">📍</td>
            <td style="vertical-align:top">
              <p style="margin:0;font-size:15px;font-weight:700">${PICKUP_STORE_NAME}</p>
              <p style="margin:2px 0 0;font-size:14px;color:#5A6172">${PICKUP_STORE_ADDRESS_LINE1}, ${PICKUP_STORE_ADDRESS_LINE2}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:10px 10px 0 0;vertical-align:top;font-size:16px;line-height:1.5">🕒</td>
            <td style="padding-top:10px;vertical-align:top;font-size:14px;color:#5A6172">${PICKUP_STORE_HOURS}</td>
          </tr>
          <tr>
            <td style="padding:6px 10px 0 0;vertical-align:top;font-size:16px;line-height:1.5">📞</td>
            <td style="padding-top:6px;vertical-align:top;font-size:14px;color:#5A6172">${PICKUP_STORE_PHONE}</td>
          </tr>
        </table>
      </div>
      <div style="margin:18px 0">
        <p style="margin:0 0 8px;font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#6B7A99;font-weight:700">À apporter le jour du retrait</p>
        <ul style="margin:0;padding:0 0 0 20px;color:#5A6172;font-size:14px;line-height:1.9">
          <li>Votre <strong>nom et prénom</strong> (ceux de la commande)</li>
          <li>Le <strong>code de retrait</strong> ci-dessus</li>
          <li>Une <strong>pièce d'identité</strong></li>
        </ul>
      </div>
      ${invoiceBlock(opts.invoiceUrl)}
      <p style="color:#9AA3B2;font-size:12px;line-height:1.6;margin-top:22px">
        Une question ? Répondez à cet email ou écrivez-nous à infos@telandcash.fr — garantie 24 mois incluse.
      </p>
    </div>
  </div>`;
  return sendEmail(opts.to, subject, html);
}

// Email « Votre facture » — envoyé par le bouton admin « Envoyer la facture »
// (avant : simple toast « bientôt disponible », rien ne partait).
export async function sendInvoiceEmail(opts: {
  to: string;
  customerName?: string | null;
  orderNumber: string;
  invoiceUrl: string;
  invoicePdf?: string | null;
  isReceipt?: boolean; // true = reçu de paiement (pas de facture Stripe rattachée)
}): Promise<EmailResult> {
  const name = (opts.customerName || '').trim();
  const doc = opts.isReceipt ? 'reçu' : 'facture';
  const subject = `Votre ${doc} — commande ${opts.orderNumber} ✦ TEL & CASH`;
  const pdfLine = opts.invoicePdf && !opts.isReceipt
    ? `<p style="margin:14px 0 0;font-size:13px"><a href="${opts.invoicePdf}" style="color:#2F6BFF">Télécharger directement le PDF</a></p>`
    : '';
  const html = `
  <div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:560px;margin:0 auto;color:#0B1437">
    <div style="background:#0B1437;padding:24px;border-radius:16px 16px 0 0;text-align:center">
      <span style="color:#fff;font-size:22px;font-weight:800;letter-spacing:-.5px">TEL <span style="color:#2F6BFF">&amp;</span> CASH</span>
    </div>
    <div style="border:1px solid #eef;border-top:0;padding:28px;border-radius:0 0 16px 16px">
      <h1 style="font-size:20px;margin:0 0 8px">Votre ${doc}${name ? `, ${name}` : ''} 🧾</h1>
      <p style="color:#5A6172;font-size:14px;line-height:1.6">
        Voici votre ${doc} pour la commande <strong>${opts.orderNumber}</strong>.
      </p>
      <a href="${opts.invoiceUrl}" style="display:inline-block;background:#2F6BFF;color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:10px;margin-top:8px">Voir ma ${doc}</a>
      ${pdfLine}
      <p style="color:#9AA3B2;font-size:12px;line-height:1.6;margin-top:22px">
        Une question ? Répondez à cet email ou écrivez-nous à infos@telandcash.fr — garantie 24 mois incluse.
      </p>
    </div>
  </div>`;
  return sendEmail(opts.to, subject, html);
}

// Email « Mise à jour de commande » — couvre les transitions de statut qui
// n'ont pas d'email dédié : 'paid' est notifié au webhook Stripe
// (sendOrderConfirmationEmail), 'shipped' l'est via sendShippedEmail /
// sendPickupReadyEmail selon le mode de livraison, 'cancelled'/'refunded'
// via sendOrderCancelledEmail — sans ce mail-ci, le client ne recevait rien
// entre "commande confirmée" et "expédiée/prête", ni de mot de clôture après
// remise en main propre. Ne contient JAMAIS le code de retrait (cf.
// sendPickupReadyEmail, seul canal autorisé pour ce secret).
export async function sendOrderStatusUpdateEmail(opts: {
  to: string;
  customerName?: string | null;
  orderNumber: string;
  status: 'supplier_ordered' | 'delivered';
  deliveryMethod?: string | null;
}): Promise<EmailResult> {
  const name = (opts.customerName || '').trim();
  const isPickup = opts.deliveryMethod === 'pickup';
  const copy = opts.status === 'supplier_ordered'
    ? {
        subject: `Commande ${opts.orderNumber} en préparation ✦ TEL & CASH`,
        title: 'Votre commande est en préparation 🔧',
        body: isPickup
          ? "Nous avons commandé votre appareil auprès de notre fournisseur. Vous serez prévenu·e par email dès qu'il sera prêt à retirer en boutique."
          : 'Nous avons commandé votre appareil auprès de notre fournisseur. Vous recevrez le numéro de suivi Chronopost dès son expédition.',
      }
    : {
        subject: `Commande ${opts.orderNumber} ${isPickup ? 'retirée' : 'livrée'} ✦ TEL & CASH`,
        title: isPickup ? 'Commande retirée, merci ! 🎉' : 'Commande livrée, merci ! 🎉',
        body: isPickup
          ? 'Votre commande a bien été retirée en boutique.'
          : 'Votre commande vous a été livrée.',
      };
  const html = `
  <div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:560px;margin:0 auto;color:#0B1437">
    <div style="background:#0B1437;padding:24px;border-radius:16px 16px 0 0;text-align:center">
      <span style="color:#fff;font-size:22px;font-weight:800;letter-spacing:-.5px">TEL <span style="color:#2F6BFF">&amp;</span> CASH</span>
    </div>
    <div style="border:1px solid #eef;border-top:0;padding:28px;border-radius:0 0 16px 16px">
      <h1 style="font-size:20px;margin:0 0 8px">${copy.title}</h1>
      <p style="color:#5A6172;font-size:14px;line-height:1.6">
        Commande <strong>${opts.orderNumber}</strong>${name ? ` — merci ${name}` : ''}. ${copy.body}
      </p>
      <p style="color:#9AA3B2;font-size:12px;line-height:1.6;margin-top:22px">
        Une question ? Répondez à cet email ou écrivez-nous à infos@telandcash.fr — garantie 24 mois incluse.
      </p>
    </div>
  </div>`;
  return sendEmail(opts.to, copy.subject, html);
}

// Lignes produits rendues en HTML (réutilisé client + marchand).
function renderLines(lines: OrderEmailLine[]): string {
  return lines
    .map(
      (l) => `
      <tr>
        <td style="padding:8px 0;font-size:14px;color:#0B1437">${l.quantity}× ${l.name}</td>
        <td style="padding:8px 0;font-size:14px;color:#0B1437;text-align:right;white-space:nowrap">${eur(
          l.unitPrice * l.quantity
        )}</td>
      </tr>`
    )
    .join('');
}

// Email « Confirmation de commande » envoyé au CLIENT à la réception du paiement.
// La facture est générée par Stripe (invoice_creation), mais son envoi par Stripe
// dépend d'une option du Dashboard (« E-mails clients ») : on n'en dépend plus,
// le webhook récupère le lien de la facture et le passe ici (invoiceUrl / invoicePdf).
export async function sendOrderConfirmationEmail(opts: {
  to: string;
  customerName?: string | null;
  orderNumber: string;
  lines: OrderEmailLine[];
  total: number;
  deliveryMethod?: string | null; // 'pickup' → pas de délai transporteur, info retrait
  invoiceUrl?: string | null;     // page facture Stripe (ou reçu en repli)
  invoicePdf?: string | null;     // lien direct PDF de la facture
  isReceipt?: boolean;            // true = pas de facture rattachée, lien = reçu
}): Promise<EmailResult> {
  const name = (opts.customerName || '').trim();
  const subject = `Commande ${opts.orderNumber} confirmée ✦ TEL & CASH`;
  const doc = opts.isReceipt ? 'reçu de paiement' : 'facture';
  const invoiceLine = opts.invoiceUrl
    ? `Votre <strong>${doc}</strong> est disponible ci-dessous.`
    : `Votre <strong>facture</strong> vous sera transmise par email très prochainement.`;
  const invoiceCta = opts.invoiceUrl
    ? `
      <div style="text-align:center;margin:22px 0 6px">
        <a href="${opts.invoiceUrl}" style="display:inline-block;background:#2F6BFF;color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:10px">🧾 Voir / télécharger ma ${doc}</a>
      </div>${opts.invoicePdf && !opts.isReceipt && opts.invoicePdf !== opts.invoiceUrl
        ? `
      <p style="text-align:center;margin:8px 0 0;font-size:13px"><a href="${opts.invoicePdf}" style="color:#2F6BFF">Télécharger directement le PDF</a></p>`
        : ''}`
    : '';
  const deliveryLine = opts.deliveryMethod === 'pickup'
    ? `Votre commande sera à retirer <strong>gratuitement en boutique</strong> (${PICKUP_STORE_NAME}, ${PICKUP_STORE_ADDRESS_LINE1}, ${PICKUP_STORE_ADDRESS_LINE2} — ${PICKUP_STORE_HOURS}) sous 24 à 48h. Vous recevrez un email dès qu'elle est prête — munissez-vous d'une pièce d'identité.`
    : `Nous préparons votre colis, vous recevrez le numéro de suivi Chronopost dès l'expédition.`;
  const html = `
  <div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:560px;margin:0 auto;color:#0B1437">
    <div style="background:#0B1437;padding:24px;border-radius:16px 16px 0 0;text-align:center">
      <span style="color:#fff;font-size:22px;font-weight:800;letter-spacing:-.5px">TEL <span style="color:#2F6BFF">&amp;</span> CASH</span>
    </div>
    <div style="border:1px solid #eef;border-top:0;padding:28px;border-radius:0 0 16px 16px">
      <h1 style="font-size:20px;margin:0 0 8px">Merci${name ? `, ${name}` : ''} — votre commande est confirmée ✅</h1>
      <p style="color:#5A6172;font-size:14px;line-height:1.6">
        Nous avons bien reçu votre paiement pour la commande <strong>${opts.orderNumber}</strong>.
        ${invoiceLine} ${deliveryLine}
      </p>
      <div style="background:#F7F9FF;border:1px solid #E7EAF1;border-radius:12px;padding:16px;margin:18px 0">
        <table style="width:100%;border-collapse:collapse">${renderLines(opts.lines)}
          <tr><td colspan="2" style="border-top:1px solid #E7EAF1;padding-top:10px"></td></tr>
          <tr>
            <td style="font-size:15px;font-weight:800">Total payé</td>
            <td style="font-size:15px;font-weight:800;text-align:right">${eur(opts.total)}</td>
          </tr>
        </table>
      </div>${invoiceCta}
      <p style="color:#9AA3B2;font-size:12px;line-height:1.6;margin-top:22px">
        Une question ? Répondez à cet email ou écrivez-nous à infos@telandcash.fr — garantie 24 mois incluse.
      </p>
    </div>
  </div>`;
  return sendEmail(opts.to, subject, html);
}

// Email « Nouvelle commande » envoyé à la BOUTIQUE (TEL & CASH) à chaque paiement.
// `supplierUnavailable` : articles dont le miroir fournisseur (Fluxitron) était
// grisé au moment du paiement. La commande reste PAYÉE (jamais de remboursement
// automatique) : l'admin vérifie l'approvisionnement et rembourse manuellement
// depuis le dashboard Stripe si elle ne peut pas être honorée.
export async function sendNewOrderMerchantEmail(opts: {
  orderNumber: string;
  orderId: string;
  customerName?: string | null;
  customerEmail?: string | null;
  lines: OrderEmailLine[];
  total: number;
  shippingMethod?: string | null;
  deliveryMethod?: string | null; // 'pickup' → affiché en priorité, pour repérer sans ouvrir la commande
  supplierUnavailable?: { name: string; requested: number }[];
}): Promise<EmailResult> {
  const to = merchantEmail();
  const supplierAlert = Boolean(opts.supplierUnavailable && opts.supplierUnavailable.length);
  const subject = supplierAlert
    ? `🛒 Nouvelle commande ${opts.orderNumber} — ${eur(opts.total)} ⚠️ vérifier dispo fournisseur`
    : `🛒 Nouvelle commande ${opts.orderNumber} — ${eur(opts.total)}`;
  const appUrl = (env('NEXT_PUBLIC_APP_URL') || '').replace(/\/$/, '');
  const adminLink = appUrl ? `${appUrl}/admin/orders/${opts.orderId}` : '';
  const supplierBlock = supplierAlert
    ? `<div style="background:#FFFAEB;border:1px solid #F5D998;border-radius:10px;padding:12px;margin:14px 0">
           <p style="margin:0 0 4px;font-weight:800;color:#B54708;font-size:13px">⚠️ Disponibilité fournisseur à vérifier</p>
           <p style="margin:0 0 6px;color:#7A5A0B;font-size:13px">Au moment du paiement, le miroir fournisseur n'indiquait pas de stock pour : ${opts.supplierUnavailable!
             .map((o) => `${o.name} (commandé : ${o.requested})`)
             .join(', ')}.</p>
           <p style="margin:0;color:#7A5A0B;font-size:13px;font-weight:700">La commande est payée. Vérifier l'approvisionnement ; si elle ne peut pas être honorée, rembourser manuellement depuis le dashboard Stripe.</p>
         </div>`
    : '';
  const html = `
  <div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:560px;margin:0 auto;color:#0B1437">
    <div style="border:1px solid #E7EAF1;border-radius:14px;padding:24px">
      <h1 style="font-size:18px;margin:0 0 6px">🛒 Nouvelle commande payée</h1>
      <p style="color:#5A6172;font-size:14px;margin:0 0 14px">
        <strong>${opts.orderNumber}</strong>${
          opts.customerName ? ` — ${opts.customerName}` : ''
        }${opts.customerEmail ? ` (${opts.customerEmail})` : ''}
      </p>
      ${supplierBlock}
      <table style="width:100%;border-collapse:collapse">${renderLines(opts.lines)}
        <tr><td colspan="2" style="border-top:1px solid #E7EAF1;padding-top:10px"></td></tr>
        <tr>
          <td style="font-size:15px;font-weight:800">Total</td>
          <td style="font-size:15px;font-weight:800;text-align:right">${eur(opts.total)}</td>
        </tr>
      </table>
      <p style="color:#5A6172;font-size:13px;margin:14px 0 0">Livraison : ${
        opts.deliveryMethod === 'pickup' ? `Retrait magasin (${PICKUP_STORE_ADDRESS_LINE2})` : (opts.shippingMethod || '—')
      }</p>
      ${
        adminLink
          ? `<a href="${adminLink}" style="display:inline-block;margin-top:16px;background:#2F6BFF;color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:11px 20px;border-radius:10px">Voir dans l'admin</a>`
          : ''
      }
    </div>
  </div>`;
  return sendEmail(to, subject, html, {
    replyTo: opts.customerEmail || undefined,
    bcc: merchantCopyAddresses(),
  });
}

// Alerte BOUTIQUE : un client vient de faire une demande de retour / SAV
// depuis son compte. Avant, la demande n'apparaissait que dans le back-office.
export async function sendReturnRequestMerchantEmail(opts: {
  rmaNumber: string;
  returnId: string;
  orderNumber?: string | null;
  customerEmail?: string | null;
  reason: string;
  description?: string | null;
}): Promise<EmailResult> {
  const appUrl = (env('NEXT_PUBLIC_APP_URL') || '').replace(/\/$/, '');
  const link = appUrl ? `${appUrl}/admin/returns/${opts.returnId}` : '';
  const subject = `🔧 Demande SAV ${opts.rmaNumber}${opts.orderNumber ? ` — commande ${opts.orderNumber}` : ''}`;
  const desc = opts.description ? escapeHtml(opts.description).replace(/\n/g, '<br>') : '';
  const html = `
  <div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:560px;margin:0 auto;color:#0B1437">
    <div style="border:1px solid #E7EAF1;border-radius:14px;padding:24px">
      <h1 style="font-size:18px;margin:0 0 6px">🔧 Nouvelle demande de retour / SAV</h1>
      <p style="color:#5A6172;font-size:14px;margin:0 0 12px"><strong>${escapeHtml(opts.rmaNumber)}</strong>${
        opts.orderNumber ? ` · commande ${escapeHtml(opts.orderNumber)}` : ''
      }${opts.customerEmail ? ` · ${escapeHtml(opts.customerEmail)}` : ''}</p>
      <p style="margin:0 0 6px;font-size:14px"><b>Motif :</b> ${escapeHtml(opts.reason)}</p>
      ${desc ? `<div style="margin-top:10px;padding:14px;background:#F6F2E9;border-radius:8px;font-size:15px;line-height:1.5">${desc}</div>` : ''}
      ${link ? `<a href="${link}" style="display:inline-block;margin-top:16px;background:#2F6BFF;color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:11px 20px;border-radius:10px">Ouvrir la demande</a>` : ''}
    </div>
  </div>`;
  return sendEmail(merchantEmail(), subject, html, {
    replyTo: opts.customerEmail || undefined,
    bcc: merchantCopyAddresses(),
  });
}

// Email « Panier abandonné » envoyé au CLIENT ~24 h après un checkout non
// finalisé (commande restée 'pending', jamais payée). Relance simple, une
// seule fois. `promoCode` est plumbé pour une éventuelle offre future (-5 %)
// mais reste optionnel : tant qu'il n'est pas fourni, l'email n'affiche aucune
// remise (relance simple, conformément à la demande).
export async function sendAbandonedCartEmail(opts: {
  to: string;
  customerName?: string | null;
  resumeUrl: string;               // lien pour reprendre le panier (/cart)
  lines: OrderEmailLine[];
  total: number;
  // Argument commercial affiché tel quel — pas un code à valider, rien à
  // générer ni consommer côté serveur. Le geste (protection offerte, posée
  // en boutique) reste au bon vouloir du vendeur au moment de la remise.
  freeGift?: string | null;
  unsubscribeUrl?: string; // lien RGPD de désinscription (pied d'email)
}): Promise<EmailResult> {
  const name = (opts.customerName || '').trim();
  const subject = 'Vous avez oublié quelque chose ? ✦ TEL & CASH';
  const promoBlock = opts.freeGift
    ? `<div style="background:#F2FBF5;border:1px solid #CDEBD6;border-radius:12px;padding:16px;margin:18px 0;text-align:center">
         <p style="margin:0 0 4px;font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#3B8C5A;font-weight:700">En cadeau</p>
         <p style="margin:0;font-size:15px;font-weight:700;color:#1B6E3B">${opts.freeGift}</p>
       </div>`
    : '';
  const html = `
  <div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:560px;margin:0 auto;color:#0B1437">
    <div style="background:#0B1437;padding:24px;border-radius:16px 16px 0 0;text-align:center">
      <span style="color:#fff;font-size:22px;font-weight:800;letter-spacing:-.5px">TEL <span style="color:#2F6BFF">&amp;</span> CASH</span>
    </div>
    <div style="border:1px solid #eef;border-top:0;padding:28px;border-radius:0 0 16px 16px">
      <h1 style="font-size:20px;margin:0 0 8px">Vous avez oublié quelque chose${name ? `, ${name}` : ''} ? 🛒</h1>
      <p style="color:#5A6172;font-size:14px;line-height:1.6">
        Votre panier vous attend toujours chez TEL &amp; CASH. Nos téléphones reconditionnés
        partent vite — finalisez votre commande avant qu'il ne soit trop tard.
      </p>
      <div style="background:#F7F9FF;border:1px solid #E7EAF1;border-radius:12px;padding:16px;margin:18px 0">
        <table style="width:100%;border-collapse:collapse">${renderLines(opts.lines)}
          <tr><td colspan="2" style="border-top:1px solid #E7EAF1;padding-top:10px"></td></tr>
          <tr>
            <td style="font-size:15px;font-weight:800">Total</td>
            <td style="font-size:15px;font-weight:800;text-align:right">${eur(opts.total)}</td>
          </tr>
        </table>
      </div>
      ${promoBlock}
      <div style="text-align:center;margin:22px 0 6px">
        <a href="${opts.resumeUrl}" style="display:inline-block;background:#2F6BFF;color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:13px 26px;border-radius:10px">Reprendre mon panier</a>
      </div>
      <p style="color:#9AA3B2;font-size:12px;line-height:1.6;margin-top:22px">
        Une question ? Répondez à cet email ou écrivez-nous à infos@telandcash.fr — garantie 24 mois incluse.
      </p>
      ${opts.unsubscribeUrl
        ? `<p style="color:#B7BECC;font-size:11px;line-height:1.5;margin-top:10px">
             Vous ne souhaitez plus recevoir ces relances ?
             <a href="${opts.unsubscribeUrl}" style="color:#B7BECC;text-decoration:underline">Se désinscrire</a>.
           </p>`
        : ''}
    </div>
  </div>`;
  return sendEmail(opts.to, subject, html);
}

// Échappe le HTML d'un texte saisi librement (raison d'annulation) afin d'éviter
// toute injection dans l'email, puis on convertira les sauts de ligne en <br>.
function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Email « Commande annulée et remboursée » envoyé au CLIENT par l'admin.
// Contient le message personnalisé (raison) + le montant remboursé.
// La facture/avoir éventuel et le reçu de remboursement sont gérés par Stripe.
export async function sendOrderCancelledEmail(opts: {
  to: string;
  customerName?: string | null;
  orderNumber: string;
  reason: string;
  refundAmount: number;
}): Promise<EmailResult> {
  const name = (opts.customerName || '').trim();
  const reasonHtml = escapeHtml(opts.reason.trim()).replace(/\n/g, '<br>');
  const subject = `Votre commande ${opts.orderNumber} a été annulée et remboursée`;
  const html = `
  <div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:560px;margin:0 auto;color:#0B1437">
    <div style="background:#0B1437;padding:24px;border-radius:16px 16px 0 0;text-align:center">
      <span style="color:#fff;font-size:22px;font-weight:800;letter-spacing:-.5px">TEL <span style="color:#2F6BFF">&amp;</span> CASH</span>
    </div>
    <div style="border:1px solid #eef;border-top:0;padding:28px;border-radius:0 0 16px 16px">
      <h1 style="font-size:20px;margin:0 0 8px">Votre commande ${opts.orderNumber} a été annulée</h1>
      <p style="color:#5A6172;font-size:14px;line-height:1.6">
        Bonjour${name ? ` ${name}` : ''}, nous avons dû annuler votre commande
        <strong>${opts.orderNumber}</strong> et vous rembourser intégralement.
      </p>
      <div style="background:#F7F9FF;border:1px solid #E7EAF1;border-radius:12px;padding:16px;margin:18px 0">
        <p style="margin:0 0 6px;font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#6B7A99;font-weight:700">Message de l'équipe</p>
        <p style="margin:0;font-size:14px;color:#0B1437;line-height:1.6">${reasonHtml}</p>
      </div>
      <div style="background:#F2FBF5;border:1px solid #CDEBD6;border-radius:12px;padding:16px;margin:18px 0">
        <p style="margin:0 0 4px;font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#3B8C5A;font-weight:700">Montant remboursé</p>
        <p style="margin:0;font-size:18px;font-weight:800;color:#1B6E3B">${eur(opts.refundAmount)}</p>
      </div>
      <p style="color:#5A6172;font-size:13px;line-height:1.6">
        Le remboursement apparaîtra sur votre moyen de paiement sous <strong>5 à 10 jours ouvrés</strong>.
        Stripe vous envoie également un reçu de remboursement par email.
      </p>
      <p style="color:#9AA3B2;font-size:12px;line-height:1.6;margin-top:22px">
        Toutes nos excuses pour la gêne occasionnée. Une question ? Répondez à cet email
        ou écrivez-nous à infos@telandcash.fr.
      </p>
    </div>
  </div>`;
  return sendEmail(opts.to, subject, html);
}

// Email « Commande annulée & remboursée » envoyé au CLIENT quand un article
// commandé s'est révélé indisponible au moment réel du paiement (stock épuisé
// chez le fournisseur). Le paiement a été automatiquement remboursé.
export async function sendOrderRefundedEmail(opts: {
  to: string;
  customerName?: string | null;
  orderNumber: string;
  unavailable: string[]; // noms des articles devenus indisponibles
  total: number;
  refunded: boolean; // false = remboursement auto échoué (traitement manuel en cours)
}): Promise<EmailResult> {
  const name = (opts.customerName || '').trim();
  const subject = `Commande ${opts.orderNumber} — article indisponible, vous êtes remboursé`;
  const refundLine = opts.refunded
    ? `Nous venons de vous <strong>rembourser intégralement</strong> (${eur(
        opts.total
      )}). Le montant réapparaîtra sur votre moyen de paiement sous <strong>5 à 10 jours ouvrés</strong>, selon votre banque.`
    : `Votre <strong>remboursement intégral</strong> (${eur(
        opts.total
      )}) est en cours de traitement par notre équipe et vous parviendra sous quelques jours.`;
  const html = `
  <div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:560px;margin:0 auto;color:#0B1437">
    <div style="background:#0B1437;padding:24px;border-radius:16px 16px 0 0;text-align:center">
      <span style="color:#fff;font-size:22px;font-weight:800;letter-spacing:-.5px">TEL <span style="color:#2F6BFF">&amp;</span> CASH</span>
    </div>
    <div style="border:1px solid #eef;border-top:0;padding:28px;border-radius:0 0 16px 16px">
      <h1 style="font-size:20px;margin:0 0 8px">Toutes nos excuses${name ? `, ${name}` : ''} 🙏</h1>
      <p style="color:#5A6172;font-size:14px;line-height:1.6">
        Malheureusement, ${
          opts.unavailable.length > 1 ? 'les articles suivants sont devenus' : "l'article suivant est devenu"
        } <strong>indisponible</strong> juste avant la préparation de votre commande
        <strong>${opts.orderNumber}</strong> :
      </p>
      <div style="background:#FFF7F7;border:1px solid #F3C9C9;border-radius:12px;padding:14px 16px;margin:16px 0">
        <p style="margin:0;color:#7A271A;font-size:14px;font-weight:700">${opts.unavailable.join(', ')}</p>
      </div>
      <p style="color:#5A6172;font-size:14px;line-height:1.6">${refundLine}</p>
      <p style="color:#5A6172;font-size:14px;line-height:1.6">
        Notre stock est habituellement synchronisé en continu, mais ce produit est parti juste avant
        votre paiement. Nous sommes sincèrement désolés pour la déception.
      </p>
      <p style="color:#9AA3B2;font-size:12px;line-height:1.6;margin-top:22px">
        Besoin d'aide pour trouver un modèle équivalent ? Répondez à cet email ou écrivez-nous à infos@telandcash.fr.
      </p>
    </div>
  </div>`;
  return sendEmail(opts.to, subject, html);
}

// Résumé du soir envoyé à la boutique (cron /api/cron/daily-summary, ~19 h).
// Une lecture de 10 secondes : ce qui s'est vendu, ce qui reste à faire demain.
export interface DailySummary {
  dateLabel: string;
  net: number;
  orders: number;
  margin: number | null;
  /** Ventes dont le prix d'achat réel n'est pas encore saisi (pas dans la marge). */
  missingPrice?: number;
  todo: { label: string; n: number; href: string }[];
  sales: { label: string; amount: number }[];
}
export async function sendDailySummaryEmail(s: DailySummary): Promise<EmailResult> {
  const to = merchantEmail();
  const appUrl = (env('NEXT_PUBLIC_APP_URL') || '').replace(/\/$/, '');
  const subject = s.orders > 0
    ? `Ta journée : ${s.orders} vente${s.orders > 1 ? 's' : ''} · ${eur(s.net)}`
    : 'Ta journée : pas de vente aujourd’hui';
  const todo = s.todo.filter((t) => t.n > 0);
  const html = `
  <div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:560px;margin:0 auto;color:#0B1437">
    <div style="border:1px solid #E7EAF1;border-radius:14px;padding:24px">
      <p style="margin:0;color:#5A6172;font-size:13px">${escapeHtml(s.dateLabel)}</p>
      <h1 style="font-size:20px;margin:4px 0 16px">Tes 24 dernières heures chez Tel and Cash</h1>
      <table style="width:100%;border-collapse:collapse;margin-bottom:16px"><tr>
        <td style="background:#F3F7FF;border-radius:10px;padding:12px"><div style="font-size:12px;color:#5A6172">Ventes</div><div style="font-size:22px;font-weight:800">${eur(s.net)}</div></td>
        <td style="width:8px"></td>
        <td style="background:#F3F7FF;border-radius:10px;padding:12px"><div style="font-size:12px;color:#5A6172">Commandes</div><div style="font-size:22px;font-weight:800">${s.orders}</div></td>
        <td style="width:8px"></td>
        <td style="background:#F3F7FF;border-radius:10px;padding:12px"><div style="font-size:12px;color:#5A6172">Marge</div><div style="font-size:22px;font-weight:800">${s.margin == null ? '—' : eur(s.margin)}</div></td>
      </tr></table>
      ${s.missingPrice ? `<p style="margin:-6px 0 16px;font-size:13px;color:#B45309">${s.missingPrice} vente${s.missingPrice > 1 ? 's' : ''} sans prix d’achat saisi, pas compté${s.missingPrice > 1 ? 'es' : 'e'} dans la marge${appUrl ? ` · <a href="${appUrl}/admin/ventes#a-completer" style="color:#2F6BFF">compléter</a>` : ''}</p>` : ''}
      ${s.sales.length ? `<p style="margin:0 0 6px;font-weight:700;font-size:14px">Vendu</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:16px">${s.sales.map((l) => `<tr><td style="padding:5px 0;font-size:14px">${escapeHtml(l.label)}</td><td style="padding:5px 0;font-size:14px;text-align:right;font-weight:700">${eur(l.amount)}</td></tr>`).join('')}</table>` : ''}
      <p style="margin:0 0 6px;font-weight:700;font-size:14px">${todo.length ? 'Pour demain' : 'Rien en attente pour demain'}</p>
      ${todo.map((t) => `<p style="margin:0 0 6px;font-size:14px"><strong>${t.n}</strong> ${escapeHtml(t.label)}${appUrl ? ` · <a href="${appUrl}${t.href}" style="color:#2F6BFF">ouvrir</a>` : ''}</p>`).join('')}
      ${appUrl ? `<a href="${appUrl}/admin" style="display:inline-block;margin-top:14px;background:#2F6BFF;color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:11px 20px;border-radius:10px">Ouvrir le back-office</a>` : ''}
    </div>
  </div>`;
  return sendEmail(to, subject, html);
}

// Message du formulaire /contact → boîte de la boutique (merchantEmail).
export async function sendContactMessageEmail(opts: {
  name: string;
  email: string;
  orderRef?: string;
  message: string;
}): Promise<EmailResult> {
  const name = escapeHtml(opts.name);
  const email = escapeHtml(opts.email);
  const order = opts.orderRef ? escapeHtml(opts.orderRef) : '';
  const message = escapeHtml(opts.message).replace(/\n/g, '<br>');
  const subject = `Nouveau message du site — ${opts.name.slice(0, 60)}`;
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;color:#0B1437">
      <h2 style="margin:0 0 12px">Nouveau message depuis telandcash.fr/contact</h2>
      <p style="margin:0 0 6px"><b>Nom :</b> ${name}</p>
      <p style="margin:0 0 6px"><b>Email :</b> <a href="mailto:${email}">${email}</a></p>
      ${order ? `<p style="margin:0 0 6px"><b>N° de commande :</b> ${order}</p>` : ''}
      <div style="margin-top:14px;padding:14px;background:#F6F2E9;border-radius:8px;font-size:15px;line-height:1.5">${message}</div>
      <p style="margin-top:16px;font-size:12px;color:#5A6172">Pour répondre : bouton « Répondre » dans le back-office (Messages clients), ou répondez directement à cet e-mail.</p>
    </div>`;
  return sendEmail(merchantEmail(), subject, html, { replyTo: opts.email, bcc: merchantCopyAddresses() });
}

// Réponse de la boutique à un message /contact, écrite dans /admin/messages.
// Le client peut répondre à cet e-mail : sa réponse arrive dans la boîte de
// la boutique (replyTo = merchantEmail). Le message d'origine est rappelé.
export async function sendContactReplyEmail(opts: {
  to: string;
  customerName?: string | null;
  subject: string;
  reply: string;
  originalMessage: string;
  originalDate: string;
}): Promise<EmailResult> {
  const name = escapeHtml((opts.customerName || '').trim());
  const reply = escapeHtml(opts.reply).replace(/\n/g, '<br>');
  const original = escapeHtml(opts.originalMessage).replace(/\n/g, '<br>');
  const date = new Date(opts.originalDate).toLocaleDateString('fr-FR', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris',
  });
  const html = `
  <div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:560px;margin:0 auto;color:#0B1437">
    <div style="background:#0B1437;padding:24px;border-radius:16px 16px 0 0;text-align:center">
      <span style="color:#fff;font-size:22px;font-weight:800;letter-spacing:-.5px">TEL <span style="color:#2F6BFF">&amp;</span> CASH</span>
    </div>
    <div style="border:1px solid #eef;border-top:0;padding:28px;border-radius:0 0 16px 16px">
      <p style="margin:0 0 14px;font-size:15px">Bonjour${name ? ` ${name}` : ''},</p>
      <div style="font-size:15px;line-height:1.6;color:#0B1437">${reply}</div>
      <p style="margin:22px 0 0;font-size:14px;color:#5A6172">L'équipe TEL &amp; CASH</p>
      <div style="background:#F7F9FF;border:1px solid #E7EAF1;border-radius:12px;padding:14px 16px;margin:24px 0 0">
        <p style="margin:0 0 6px;font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#6B7A99;font-weight:700">Votre message du ${date}</p>
        <p style="margin:0;font-size:13px;color:#5A6172;line-height:1.55">${original}</p>
      </div>
      <p style="color:#9AA3B2;font-size:12px;line-height:1.6;margin-top:18px">
        Pour nous répondre, répondez simplement à cet e-mail.
      </p>
    </div>
  </div>`;
  const text = `Bonjour${opts.customerName ? ` ${opts.customerName.trim()}` : ''},\n\n${opts.reply}\n\nL'équipe TEL & CASH\n\n--- Votre message du ${date} ---\n${opts.originalMessage}\n\nPour nous répondre, répondez simplement à cet e-mail.`;
  return sendEmail(opts.to, opts.subject, html, {
    replyTo: merchantEmail(),
    bcc: merchantCopyAddresses(),
    text,
  });
}
