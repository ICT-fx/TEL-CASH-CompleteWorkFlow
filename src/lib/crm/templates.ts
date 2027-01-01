// Gabarits des e-mails relationnels et marketing de TEL & CASH.
// Ton (décision de Yanis, 26/12/2026) : voix d'enseigne professionnelle, en
// « nous », signée « L'équipe Tel and Cash », comme les grands du secteur
// (Back Market, Fnac, Recommerce). Pas de première personne au nom d'Édouard.
// Inscription sans e-mail de confirmation ni mail de bienvenue (consentement
// par case non cochée, preuve gardée en base, désinscription en un clic).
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
  // Commande au nom d'une société (« SARL Dupont ») : pas de prénom.
  if (/^(sarl|sas|sasu|eurl|sci|sa|ei|eirl|snc|société|societe|association|asso|entreprise)$/i.test(f)) return null;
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
const SIGN_HTML = `<p style="margin:24px 0 0">L'équipe Tel and Cash<br><span class="muted" style="color:${MUTED}">Téléphones reconditionnés, rachat et réparation à Angers</span></p>`;
const SIGN_TEXT = "L'équipe Tel and Cash\nTéléphones reconditionnés, rachat et réparation à Angers";

function textFooter(reason: string, unsub?: string): string {
  return `\n\n—\nTel and Cash, ${PICKUP_STORE_ADDRESS_LINE1}, ${PICKUP_STORE_ADDRESS_LINE2}. ${reason}${unsub ? `\nSe désinscrire : ${unsub}` : ''}`;
}

// ─── 1. J+10 après l'expédition effective ou le retrait : avis Trustpilot ────
export function reviewRequestEmail(o: {
  customerName?: string | null;
  productName?: string | null;
  orderNumber: string;
  reviewUrl: string;
  unsubscribeUrl: string;
  /** Retrait en boutique : base = jour du retrait, pas de colis. */
  pickup?: boolean;
  /** Campagne unique de janvier vers les commandes passées : vœux, puis demande d'avis. */
  past?: boolean;
}): Rendered {
  const prenom = firstName(o.customerName);
  const model = (o.productName || '').trim();
  const votre = model ? `votre ${model}` : 'votre téléphone';
  const Votre = model ? `Votre ${model}` : 'Votre téléphone';
  const subjectA = o.past
    ? `Bonne année${prenom ? ` ${prenom}` : ''} ! Comment se passe ${votre} ?`
    : prenom ? `${prenom}, comment se passe ${votre} ?` : `Comment se passe ${votre} ?`;
  const preheader = 'Votre avis sur Trustpilot en deux minutes, et notre équipe reste là si besoin.';
  const reason = 'Vous recevez ce message car vous avez commandé chez Tel and Cash.';
  // Pas de durée dans le texte (demande de Yanis du 26/12) : l'envoi reste à J+10.
  const first = o.past
    ? `Toute l'équipe de Tel and Cash vous souhaite une très belle année. Il y a quelque temps, vous avez choisi ${votre} chez nous, et nous espérons sincèrement qu'il vous plaît toujours.`
    : o.pickup
    ? `Vous avez récupéré ${votre} dans notre boutique d'Angers. Avez-vous eu le temps de vous faire un avis ? Nous espérons sincèrement qu'il vous plaît.`
    : `${Votre} est bien parti de notre boutique d'Angers. Avez-vous eu le temps de vous faire un avis ? Nous espérons sincèrement qu'il vous plaît.`;
  const ask = "Si vous avez deux minutes, votre retour sur Trustpilot nous aiderait beaucoup. Ce qui vous a plu comme ce qui peut être amélioré : chaque avis aide d'autres clients à choisir, et nous aide à faire encore mieux.";
  const help = "Et si quelque chose ne va pas avec votre téléphone, répondez simplement à cet e-mail. Il est garanti 24 mois et notre équipe s'en occupe avec plaisir, en boutique ou à distance.";
  const once = `Commande ${o.orderNumber}. Ce message ne vous est envoyé qu'une seule fois.`;
  const body = `
    ${p(esc(prenom ? `Bonjour ${prenom},` : 'Bonjour,'))}
    ${p(esc(first))}
    ${p(esc(ask))}
    ${button(o.reviewUrl, 'Laisser un avis sur Trustpilot')}
    ${p(esc(help))}
    <p style="margin:24px 0 0">Merci beaucoup pour votre confiance,</p>
    ${SIGN_HTML}
    <p class="muted" style="margin:20px 0 0;font-size:14px;color:${MUTED}">${nb(esc(once))}</p>`;
  const html = layout({ preheader, body, footerReason: reason, unsubscribeUrl: o.unsubscribeUrl });
  const text = `${prenom ? `Bonjour ${prenom},` : 'Bonjour,'}

${first}

${ask}

Laisser un avis sur Trustpilot : ${o.reviewUrl}

${help}

Merci beaucoup pour votre confiance,
${SIGN_TEXT}

${once}${textFooter(reason, o.unsubscribeUrl)}`;
  return { subjects: [subjectA, 'Votre avis sur votre commande Tel and Cash'], preheader, html, text };
}

// ─── 2. Newsletter n°1 : revendre son téléphone sans laisser ses données ────
// Sujet n°1 de la recherche du 26/12 (pic de reventes après Noël). Étapes
// tirées de la procédure officielle Apple (support.apple.com/fr-fr/HT201351)
// et de l'aide Google Android (réinitialisation, protection contre le vol).
export function newsletter1Email(o: { siteUrl: string; unsubscribeUrl: string }): Rendered {
  const buyback = utm(`${o.siteUrl}/rachat-telephone-angers`, 'newsletter_1', 'rachat');
  const preheader = 'Sauvegarde, comptes, effacement : la méthode pour iPhone et Android.';
  const reason = 'Vous recevez ce message car cette adresse est inscrite à la newsletter de Tel and Cash.';
  const intro = "Après les fêtes, beaucoup d'anciens téléphones changent de main. Avant de vendre ou de donner le vôtre, quelques minutes suffisent pour qu'il ne reste rien de vos photos, messages et comptes.";
  const lead = 'Les 5 étapes, dans cet ordre :';
  const steps = [
    'Sauvegardez vos données : iCloud ou ordinateur sur iPhone, compte Google sur Android.',
    "Si une Apple Watch est jumelée, dissociez-la d'abord : elle se sauvegarde au passage.",
    "Déconnectez vos comptes. Sur iPhone, déconnectez-vous de votre compte Apple, ce qui désactive « Localiser ». Sur Android, retirez votre compte Google : sans cela, le téléphone reste verrouillé pour son prochain propriétaire.",
    "Effacez tout. iPhone : Réglages, Général, Transférer ou réinitialiser l'iPhone, Effacer contenu et réglages. Android : menu Réinitialisation des Paramètres (l'intitulé varie selon la marque).",
    'Retirez la carte SIM et, s’il y en a une, la carte mémoire. Si vous utilisez une eSIM, voyez avec votre opérateur avant de l’effacer.',
  ];
  const bridge = 'Vous souhaitez le revendre ? Nous rachetons les smartphones dans notre boutique du 10 rue Saint-Étienne, avec une estimation sur place selon le modèle et son état.';
  const body = `
    ${p('Bonjour,')}
    ${p(esc(intro))}
    ${p(esc(lead))}
    <ol style="margin:0 0 18px;padding-left:22px">${steps.map((t) => `<li style="margin:0 0 10px">${nb(esc(t))}</li>`).join('')}</ol>
    ${p(esc(bridge))}
    ${button(buyback, 'Faire estimer mon téléphone')}
    ${SIGN_HTML}`;
  const html = layout({ preheader, body, footerReason: reason, unsubscribeUrl: o.unsubscribeUrl });
  const text = `Bonjour,

${intro}

${lead}

${steps.map((t, i) => `${i + 1}. ${t}`).join('\n')}

${bridge}

Faire estimer mon téléphone : ${buyback}

${SIGN_TEXT}${textFooter(reason, o.unsubscribeUrl)}`;
  return { subjects: ['Avant de revendre votre téléphone : 5 étapes à ne pas oublier', 'Revendre son téléphone sans y laisser ses données'], preheader, html, text };
}
