// Gabarits des e-mails relationnels et marketing de TEL & CASH.
// Chaque e-mail fournit : 2 objets distincts (A/B), un préheader, le HTML
// responsive (tables, mode sombre, images non nécessaires) et le texte brut.
//
// Faits utilisés (tous vérifiés sur le site ou auprès d'Édouard) :
// 60 points de contrôle, batterie ≥ 85 %, garantie 24 mois tous grades,
// retours 30 jours pour les achats en ligne, retrait gratuit en boutique,
// rachat et réparation en boutique, note Google relevée dans lib/store.ts.
// Aucune remise : la promesse « -10 € » de l'ancien bloc n'existe pas en base.

import { PICKUP_STORE_ADDRESS_LINE1, PICKUP_STORE_ADDRESS_LINE2 } from '@/lib/shipping';

export interface Rendered {
  subjects: [string, string];
  preheader: string;
  html: string;
  text: string;
}

// Mise en page v2 (26/12/2026, après refus du style « éclaté ») : une seule
// colonne, fond blanc, aucune carte ni encadré, un bouton au plus, adresse une
// seule fois en pied. Inspirée des lettres d'Ann Handley, Huckberry, Copyhackers.
const NAVY = '#0B1437';
const INK = '#1F2533';
const MUTED = '#6B7080';

export function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Prénom propre ou null (« jean » → « Jean » ; vide, e-mail ou trop long → null). */
export function firstName(full?: string | null): string | null {
  const f = (full || '').trim().split(/\s+/)[0] || '';
  if (!f || f.length > 30 || f.includes('@') || /\d/.test(f)) return null;
  return f.charAt(0).toUpperCase() + f.slice(1).toLowerCase();
}

/** Ajoute des UTM (aucune donnée personnelle) à un lien du site. */
export function utm(url: string, campaign: string, content = 'cta'): string {
  let u: URL;
  try { u = new URL(url); } catch { return url; }
  // Seulement nos propres pages (pas Trustpilot dont l'URL contient « telandcash.fr »).
  if (!/(^|\.)telandcash\.fr$/.test(u.hostname)) return url;
  u.searchParams.set('utm_source', 'email');
  u.searchParams.set('utm_medium', 'crm');
  u.searchParams.set('utm_campaign', campaign);
  u.searchParams.set('utm_content', content);
  return u.toString();
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0"><tr>
  <td class="btn" bgcolor="${NAVY}" style="border-radius:6px">
    <a href="${esc(href)}" style="display:inline-block;padding:13px 22px;font:600 16px/1.2 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#ffffff;text-decoration:none;border-radius:6px">${label}</a>
  </td></tr></table>`;
}

interface LayoutOpts {
  preheader: string;
  body: string;
  /** Pied : pourquoi ce message + lien de désinscription (absent pour la confirmation). */
  footerReason: string;
  unsubscribeUrl?: string;
}

export function layout(o: LayoutOpts): string {
  const unsub = o.unsubscribeUrl
    ? ` <a href="${esc(o.unsubscribeUrl)}" style="color:${MUTED};text-decoration:underline">Se désinscrire</a>`
    : '';
  return `<!DOCTYPE html>
<html lang="fr" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>Tel and Cash</title>
<style>
  body{margin:0;padding:0;background:#ffffff}
  a{color:${NAVY}}
  @media (max-width:600px){ .wrap{padding:28px 20px !important} }
  @media (prefers-color-scheme:dark){
    body,.bg{background:#111318 !important}
    p,li,td,.ink{color:#E6E7EB !important}
    a{color:#E6E7EB !important}
    .muted,.muted a{color:#9A9EAA !important}
    .rule{border-top-color:#2A2D35 !important}
    .btn{background:#E6E7EB !important}
    .btn a{color:#111318 !important}
  }
</style>
</head>
<body class="bg" style="margin:0;padding:0;background:#ffffff">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(o.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bg" style="background:#ffffff">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">
    <tr><td class="wrap" style="padding:40px 24px;font:17px/1.6 Georgia,'Times New Roman',serif;color:${INK}">
      <p class="muted" style="margin:0 0 28px;font:600 13px/1 -apple-system,Segoe UI,Roboto,Arial,sans-serif;letter-spacing:.04em;color:${MUTED}">TEL &amp; CASH</p>
      ${o.body}
      <p class="muted rule" style="margin:40px 0 0;padding-top:16px;border-top:1px solid #E7E7EA;font:12px/1.6 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:${MUTED}">
        Tel and Cash, ${PICKUP_STORE_ADDRESS_LINE1}, ${PICKUP_STORE_ADDRESS_LINE2}. ${o.footerReason}${unsub}
      </p>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
}

// Typographie française : espace insécable avant ? ! : ; (pas de « ? » seul en début de ligne).
const nb = (s: string) => s.replace(/ ([?!:;])/g, '&nbsp;$1');
const p = (s: string) => `<p style="margin:0 0 18px">${nb(s)}</p>`;
const SIGN_HTML = `<p style="margin:24px 0 0">Édouard<br><span class="muted" style="color:${MUTED}">Tel and Cash, Angers</span></p>`;
const SIGN_TEXT = 'Édouard\nTel and Cash, Angers';

function textFooter(reason: string, unsub?: string): string {
  return `\n\n—\nTel and Cash, ${PICKUP_STORE_ADDRESS_LINE1}, ${PICKUP_STORE_ADDRESS_LINE2}. ${reason}${unsub ? `\nSe désinscrire : ${unsub}` : ''}`;
}

// ─── 1. Confirmation d'inscription (double opt-in) ──────────────────────────
export function confirmEmail(o: { confirmUrl: string }): Rendered {
  const preheader = 'Un clic sur le bouton et vous recevrez la lettre de Tel and Cash.';
  const body = `
    ${p('Bonjour,')}
    ${p("Vous avez laissé votre adresse sur telandcash.fr pour recevoir notre lettre. Il reste à confirmer que c'est bien vous.")}
    ${button(o.confirmUrl, 'Confirmer mon adresse')}
    ${p("Le lien marche 7 jours. Si ce n'est pas vous, ne faites rien : sans ce clic, on n'envoie rien.")}
    <p style="margin:24px 0 0">Édouard, Tel and Cash</p>`;
  const html = layout({ preheader, body, footerReason: 'Vous recevez ce message car cette adresse a été saisie sur telandcash.fr.' });
  const text = `Bonjour,

Vous avez laissé votre adresse sur telandcash.fr pour recevoir notre lettre. Il reste à confirmer que c'est bien vous.

Confirmer mon adresse : ${o.confirmUrl}

Le lien marche 7 jours. Si ce n'est pas vous, ne faites rien : sans ce clic, on n'envoie rien.

Édouard, Tel and Cash${textFooter('Vous recevez ce message car cette adresse a été saisie sur telandcash.fr.')}`;
  return { subjects: ['Confirmez votre adresse', 'Il manque un clic'], preheader, html, text };
}

// ─── 2. Bienvenue (après confirmation) ──────────────────────────────────────
export function welcomeEmail(o: { siteUrl: string; unsubscribeUrl: string }): Rendered {
  const preheader = "Je vous écris quand j'ai quelque chose d'utile à dire. Et j'ai une question pour vous.";
  const reason = 'Vous recevez ce message car cette adresse est inscrite à la lettre de Tel and Cash.';
  const lines = [
    'Bonjour,',
    `Merci pour l'inscription. Je m'appelle Édouard, je tiens Tel and Cash au ${PICKUP_STORE_ADDRESS_LINE1}, à Angers. On vend des téléphones reconditionnés, on rachète les vôtres et on les répare.`,
    "Je vous écrirai quand j'aurai quelque chose d'utile : un arrivage intéressant, un conseil pour faire durer votre téléphone, une nouvelle de la boutique.",
    "Pour situer : chaque téléphone qu'on vend passe 60 points de contrôle. Il part avec une batterie à 85 % minimum et 24 mois de garantie, quel que soit le grade.",
    'Une question pour finir : vous avez quel téléphone en ce moment, et depuis combien de temps ? Répondez simplement à ce mail. Je lis les réponses.',
  ];
  const ps = `PS : la boutique est ouverte du lundi au samedi, de 10 h à 19 h.`;
  const body = `${lines.map((l) => p(esc(l))).join('\n')}${SIGN_HTML}<p style="margin:24px 0 0">${nb(esc(ps))}</p>`;
  const html = layout({ preheader, body, footerReason: reason, unsubscribeUrl: o.unsubscribeUrl });
  const text = `${lines.join('\n\n')}\n\n${SIGN_TEXT}\n\n${ps}${textFooter(reason, o.unsubscribeUrl)}`;
  return { subjects: ["Bienvenue. C'est Édouard.", 'Ce que vous allez recevoir de nous'], preheader, html, text };
}

// ─── 3. J+10 après l'expédition effective ou le retrait : avis + aide ────────
export function reviewRequestEmail(o: {
  customerName?: string | null;
  productName?: string | null;
  orderNumber: string;
  reviewUrl: string;
  unsubscribeUrl: string;
  /** Retrait en boutique : base = jour du retrait, pas de colis. */
  pickup?: boolean;
}): Rendered {
  const prenom = firstName(o.customerName);
  const model = (o.productName || '').trim();
  const votre = model ? `votre ${model}` : 'votre téléphone';
  const Votre = model ? `Votre ${model}` : 'Votre téléphone';
  const subjectA = prenom ? `${prenom}, comment ça se passe avec ${votre} ?` : `Comment ça se passe avec ${votre} ?`;
  const preheader = "Deux minutes sur Trustpilot, en bien comme en moins bien. Et s'il y a un souci, on le règle.";
  const reason = 'Vous recevez ce message car vous avez commandé chez Tel and Cash.';
  const first = o.pickup
    ? `Vous avez récupéré ${votre} en boutique il y a 10 jours. Vous avez eu le temps de vous faire un avis.`
    : `${Votre} est parti de la boutique il y a 10 jours. Vous avez eu le temps de vous faire un avis.`;
  const ask = "Est-ce que vous pouvez le raconter sur Trustpilot ? Ce qui va bien, ce qui va moins bien, tout compte. C'est ce que lisent les gens qui hésitent à acheter chez nous, et c'est comme ça qu'on voit ce qu'on doit corriger.";
  const help = "Et si quelque chose ne va pas avec le téléphone, répondez à ce mail, même en une ligne. Il est garanti 24 mois : on s'en occupe, en boutique ou à distance.";
  const once = `Commande ${o.orderNumber}. On ne vous envoie ce message qu'une fois.`;
  const body = `
    ${p(esc(prenom ? `Bonjour ${prenom},` : 'Bonjour,'))}
    ${p(esc(first))}
    ${p(esc(ask))}
    ${button(o.reviewUrl, 'Laisser un avis sur Trustpilot')}
    ${p(esc(help))}
    <p style="margin:24px 0 0">Merci,<br>Édouard<br><span class="muted" style="color:${MUTED}">Tel and Cash, Angers</span></p>
    <p class="muted" style="margin:20px 0 0;font-size:14px;color:${MUTED}">${nb(esc(once))}</p>`;
  const html = layout({ preheader, body, footerReason: reason, unsubscribeUrl: o.unsubscribeUrl });
  const text = `${prenom ? `Bonjour ${prenom},` : 'Bonjour,'}

${first}

${ask}

Laisser un avis sur Trustpilot : ${o.reviewUrl}

${help}

Merci,
${SIGN_TEXT}

${once}${textFooter(reason, o.unsubscribeUrl)}`;
  return { subjects: [subjectA, 'Alors, ce téléphone ?'], preheader, html, text };
}

// ─── 4. Newsletter n°1 : un seul sujet, la batterie ──────────────────────────
export function newsletter1Email(o: { siteUrl: string; unsubscribeUrl: string }): Rendered {
  const shop = utm(`${o.siteUrl}/products`, 'newsletter_1', 'stock');
  const preheader = "Ce qu'on vérifie avant de vendre un téléphone, et ce que vous pouvez faire chez vous.";
  const reason = 'Vous recevez ce message car cette adresse est inscrite à la lettre de Tel and Cash.';
  const intro = "Sur les 60 points qu'on vérifie avant de vendre un téléphone, la batterie est celui que vous sentez tous les jours. Notre règle : 85 % de sa capacité d'origine au minimum. En dessous, on ne le met pas en vente.";
  const lead = "Une fois chez vous, c'est vous qui décidez combien de temps elle tient :";
  const tips = [
    "Ne le laissez pas charger au soleil, sur un radiateur ou sous l'oreiller. La chaleur use une batterie plus vite que les recharges.",
    'Activez la recharge optimisée (iPhone) ou la protection de la batterie (Android). La nuit, le téléphone attend avant de monter à 100 %.',
    'Si la vôtre ne tient plus la journée, passez nous la montrer. On vous dit franchement si ça vaut le coup de la changer.',
  ];
  const bridge = "Et si vous cherchez un téléphone, tous ceux qu'on a en stock partent avec une batterie à 85 % minimum et 24 mois de garantie.";
  const ps = 'PS : dans la prochaine lettre, comment on estime le vieux téléphone qui dort dans votre tiroir.';
  const body = `
    ${p('Bonjour,')}
    ${p(esc(intro))}
    ${p(esc(lead))}
    <ol style="margin:0 0 18px;padding-left:22px">${tips.map((t) => `<li style="margin:0 0 10px">${nb(esc(t))}</li>`).join('')}</ol>
    ${p(esc(bridge))}
    ${button(shop, 'Voir les téléphones en stock')}
    ${SIGN_HTML}
    <p style="margin:24px 0 0">${nb(esc(ps))}</p>`;
  const html = layout({ preheader, body, footerReason: reason, unsubscribeUrl: o.unsubscribeUrl });
  const text = `Bonjour,

${intro}

${lead}

${tips.map((t, i) => `${i + 1}. ${t}`).join('\n')}

${bridge}

Voir les téléphones en stock : ${shop}

${SIGN_TEXT}

${ps}${textFooter(reason, o.unsubscribeUrl)}`;
  return { subjects: ['Pourquoi on refuse les batteries sous 85 %', '3 réglages pour que votre batterie dure'], preheader, html, text };
}
