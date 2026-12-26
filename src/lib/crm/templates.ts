// Gabarits des e-mails relationnels et marketing de TEL & CASH.
// Chaque e-mail fournit : 2 objets distincts (A/B), un préheader, le HTML
// responsive (tables, mode sombre, images non nécessaires) et le texte brut.
//
// Faits utilisés (tous vérifiés sur le site ou auprès d'Édouard) :
// 60 points de contrôle, batterie ≥ 85 %, garantie 24 mois tous grades,
// retours 30 jours pour les achats en ligne, retrait gratuit en boutique,
// rachat et réparation en boutique, note Google relevée dans lib/store.ts.
// Aucune remise : la promesse « -10 € » de l'ancien bloc n'existe pas en base.

import {
  PICKUP_STORE_ADDRESS_LINE1, PICKUP_STORE_ADDRESS_LINE2,
  PICKUP_STORE_PHONE, PICKUP_STORE_HOURS_SHORT,
} from '@/lib/shipping';
import { GOOGLE_RATING } from '@/lib/store';

export interface Rendered {
  subjects: [string, string];
  preheader: string;
  html: string;
  text: string;
}

const NAVY = '#0B1437';
const BLUE = '#2F6BFF';
const INK = '#1F2533';
const MUTED = '#5A6172';
const PAPER = '#F5F3EE';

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
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 8px"><tr>
  <td class="btn" bgcolor="${BLUE}" style="border-radius:12px">
    <a href="${esc(href)}" style="display:inline-block;padding:15px 26px;font:700 16px/1.2 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#ffffff;text-decoration:none;border-radius:12px">${label}</a>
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
    ? `<br><a href="${esc(o.unsubscribeUrl)}" style="color:${MUTED};text-decoration:underline">Ne plus recevoir ces e-mails</a>`
    : '';
  return `<!DOCTYPE html>
<html lang="fr" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>TEL &amp; CASH</title>
<style>
  body{margin:0;padding:0;background:${PAPER}}
  a{color:${BLUE}}
  @media (max-width:600px){ .card{padding:26px 20px !important} h1{font-size:25px !important} }
  @media (prefers-color-scheme:dark){
    body,.bg{background:#0E1220 !important}
    .card{background:#161B2C !important;border-color:#262D45 !important}
    .ink,h1,h2,p,li,td{color:#E8EAF2 !important}
    .muted{color:#A7AEC2 !important}
    .note{background:#1E2540 !important}
  }
</style>
</head>
<body class="bg" style="margin:0;padding:0;background:${PAPER}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(o.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bg" style="background:${PAPER}">
<tr><td align="center" style="padding:28px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:580px">
    <tr><td style="padding:0 6px 16px;font:800 20px/1 -apple-system,Segoe UI,Roboto,Arial,sans-serif;letter-spacing:-.4px;color:${NAVY}" class="ink">
      TEL <span style="color:${BLUE}">&amp;</span> CASH <span style="font-weight:500;font-size:13px;color:${MUTED}" class="muted">&nbsp;· Angers</span>
    </td></tr>
    <tr><td class="card" style="background:#ffffff;border:1px solid #E6E2D8;border-radius:18px;padding:36px 34px;font:16px/1.62 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:${INK}">
      ${o.body}
    </td></tr>
    <tr><td class="muted" style="padding:20px 10px 0;font:12px/1.6 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:${MUTED};text-align:center">
      TEL &amp; CASH · ${PICKUP_STORE_ADDRESS_LINE1}, ${PICKUP_STORE_ADDRESS_LINE2} · ${PICKUP_STORE_PHONE}<br>
      ${o.footerReason}${unsub}
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
}

const SIGN_HTML = `<p style="margin:26px 0 0">Édouard<br><span class="muted" style="color:${MUTED};font-size:14px">TEL &amp; CASH · ${PICKUP_STORE_ADDRESS_LINE1}, Angers · ${PICKUP_STORE_PHONE}</span></p>`;
const SIGN_TEXT = `Édouard\nTEL & CASH · ${PICKUP_STORE_ADDRESS_LINE1}, Angers · ${PICKUP_STORE_PHONE}`;
const p = (s: string) => `<p style="margin:0 0 16px">${s}</p>`;

function textFooter(reason: string, unsub?: string): string {
  return `\n\n—\nTEL & CASH · ${PICKUP_STORE_ADDRESS_LINE1}, ${PICKUP_STORE_ADDRESS_LINE2} · ${PICKUP_STORE_PHONE}\n${reason}${unsub ? `\nNe plus recevoir ces e-mails : ${unsub}` : ''}`;
}

// ─── 1. Confirmation d'inscription (double opt-in) ──────────────────────────
export function confirmEmail(o: { confirmUrl: string }): Rendered {
  const preheader = 'Un clic pour confirmer. Sans ce clic, on ne vous écrira jamais.';
  const body = `
    <h1 style="margin:0 0 18px;font-size:28px;line-height:1.2;color:${NAVY}">Un clic, et c'est bon.</h1>
    ${p("Vous venez de demander à recevoir les nouvelles de la boutique. Pour être sûrs que c'est bien vous, on a besoin d'une confirmation.")}
    ${button(o.confirmUrl, 'Je confirme mon inscription')}
    <p class="muted" style="margin:14px 0 0;font-size:14px;color:${MUTED}">Ce lien est valable 7 jours. Ce n'est pas vous ? Ignorez ce message : sans clic, votre adresse ne sera jamais utilisée.</p>`;
  const text = `Un clic, et c'est bon.

Vous venez de demander à recevoir les nouvelles de la boutique TEL & CASH. Pour être sûrs que c'est bien vous, confirmez ici :
${o.confirmUrl}

Ce lien est valable 7 jours. Ce n'est pas vous ? Ignorez ce message : sans clic, votre adresse ne sera jamais utilisée.${textFooter('Vous recevez ce message car cette adresse a été saisie sur telandcash.fr.')}`;
  return {
    subjects: ['Confirmez votre inscription (un clic)', 'Dernière étape avant nos nouvelles'],
    preheader,
    html: layout({ preheader, body, footerReason: 'Vous recevez ce message car cette adresse a été saisie sur telandcash.fr.' }),
    text,
  };
}

// ─── 2. Bienvenue ───────────────────────────────────────────────────────────
export function welcomeEmail(o: { siteUrl: string; unsubscribeUrl: string }): Rendered {
  const preheader = "Ce que vous allez recevoir, et ce que vous ne recevrez jamais.";
  const shop = utm(`${o.siteUrl}/products`, 'bienvenue');
  const story = utm(`${o.siteUrl}/reconditionnement`, 'bienvenue', 'controle');
  const body = `
    <h1 style="margin:0 0 18px;font-size:28px;line-height:1.2;color:${NAVY}">Bienvenue rue Saint-Étienne.</h1>
    ${p("C'est Édouard. Merci de nous suivre.")}
    ${p("Tel and Cash, c'est une boutique à Angers, un atelier, et des téléphones qu'on contrôle un par un avant de les vendre. Pas un entrepôt à l'autre bout de l'Europe.")}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="note" style="background:#F3F6FF;border-radius:14px;margin:6px 0 20px"><tr><td style="padding:18px 20px;font-size:15px;line-height:1.7">
      <strong>Ce que vous allez recevoir</strong><br>
      · Les arrivages qui valent le coup, quand il y en a<br>
      · Des conseils simples pour faire durer votre téléphone<br>
      · Les nouvelles de la boutique, rien de plus<br><br>
      <strong>Ce que vous ne recevrez jamais</strong><br>
      · Un mail par jour<br>
      · De fausses promos « plus que 2 h ! »
    </td></tr></table>
    ${p(`Chaque téléphone passe <strong>60 points de contrôle</strong>, avec une batterie à <strong>85 % minimum</strong>, et il est <strong>garanti 24 mois</strong>. <a href="${esc(story)}">Voir comment on les contrôle</a>.`)}
    ${button(shop, 'Voir les téléphones en stock')}
    ${SIGN_HTML}`;
  const text = `Bienvenue rue Saint-Étienne.

C'est Édouard. Merci de nous suivre.

Tel and Cash, c'est une boutique à Angers, un atelier, et des téléphones qu'on contrôle un par un avant de les vendre. Pas un entrepôt à l'autre bout de l'Europe.

Ce que vous allez recevoir :
- Les arrivages qui valent le coup, quand il y en a
- Des conseils simples pour faire durer votre téléphone
- Les nouvelles de la boutique, rien de plus

Ce que vous ne recevrez jamais :
- Un mail par jour
- De fausses promos « plus que 2 h ! »

Chaque téléphone passe 60 points de contrôle, avec une batterie à 85 % minimum, et il est garanti 24 mois.
Comment on les contrôle : ${story}

Voir les téléphones en stock : ${shop}

${SIGN_TEXT}${textFooter('Vous recevez ce message car vous vous êtes inscrit à la newsletter sur telandcash.fr.', o.unsubscribeUrl)}`;
  return {
    subjects: ['Bienvenue chez Tel and Cash, rue Saint-Étienne', 'Ce que vous allez recevoir (et jamais)'],
    preheader,
    html: layout({ preheader, body, footerReason: 'Vous recevez ce message car vous vous êtes inscrit à la newsletter sur telandcash.fr.', unsubscribeUrl: o.unsubscribeUrl }),
    text,
  };
}

// ─── 3. J+10 après l'expédition effective : avis + aide ─────────────────────
export function reviewRequestEmail(o: {
  customerName?: string | null;
  productName?: string | null;
  orderNumber: string;
  reviewUrl: string;
  unsubscribeUrl: string;
  /** Retrait en boutique : base = jour du retrait, pas de colis. */
  pickup?: boolean;
  /** Campagne unique vers les commandes passées : on ne dit pas « il y a 10 jours ». */
  past?: boolean;
}): Rendered {
  const prenom = firstName(o.customerName);
  const hello = prenom ? `Bonjour ${esc(prenom)},` : 'Bonjour,';
  const model = (o.productName || '').trim();
  const modelHtml = model ? `votre ${esc(model)}` : 'votre téléphone';
  const modelText = model ? `votre ${model}` : 'votre téléphone';
  const preheader = "Deux minutes, le bon comme le moins bon. Et s'il y a un souci, c'est moi qui lis.";
  const body = `
    <p style="margin:0 0 16px">${hello}</p>
    <h1 style="margin:0 0 18px;font-size:27px;line-height:1.22;color:${NAVY}">Alors, ${modelHtml}, il tient ses promesses&nbsp;?</h1>
    ${p("C'est Édouard, de la boutique rue Saint-Étienne à Angers.")}
    ${p(o.past ? `Il y a quelque temps, vous avez choisi ${modelHtml} chez nous. Avant de vous le confier, on l'a passé entre nos mains : 60 points de contrôle, batterie vérifiée, nettoyé. Comme chaque téléphone qu'on vend.` : o.pickup ? `Il y a 10 jours, vous repartiez de la boutique avec ${modelHtml}. Avant de vous le remettre, on l'a passé entre nos mains : 60 points de contrôle, batterie vérifiée, nettoyé. Comme chaque téléphone qu'on vend.` : `Il y a 10 jours, ${modelHtml} partait de notre atelier. Avant de partir, il est passé entre nos mains : 60 points de contrôle, batterie vérifiée, nettoyé, emballé. Comme chaque téléphone qu'on vend.`)}
    ${p("Les grandes enseignes ont des budgets pub. Nous, on a vous. Votre avis, bon ou moins bon, aide un Angevin qui hésite à se décider. Et il nous dit honnêtement où on doit faire mieux. On les lit tous.")}
    ${button(o.reviewUrl, 'Donner mon avis (2 minutes)')}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="note" style="background:#F3F6FF;border-radius:14px;margin:18px 0 4px"><tr><td style="padding:16px 18px;font-size:15px;line-height:1.6">
      <strong>Un souci avec le téléphone&nbsp;?</strong> Répondez simplement à ce mail, même en trois mots. Vous êtes couvert <strong>24 mois</strong>, et on règle ça ensemble, en boutique ou à distance.
    </td></tr></table>
    ${SIGN_HTML}
    <p class="muted" style="margin:18px 0 0;font-size:13px;color:${MUTED}">Commande ${esc(o.orderNumber)}. Ce message est envoyé une seule fois.</p>`;
  const text = `${prenom ? `Bonjour ${prenom},` : 'Bonjour,'}

Alors, ${modelText}, il tient ses promesses ?

C'est Édouard, de la boutique rue Saint-Étienne à Angers.

${o.past ? `Il y a quelque temps, vous avez choisi ${modelText} chez nous. Avant de vous le confier, on l'a passé entre nos mains : 60 points de contrôle, batterie vérifiée, nettoyé. Comme chaque téléphone qu'on vend.` : o.pickup ? `Il y a 10 jours, vous repartiez de la boutique avec ${modelText}. Avant de vous le remettre, on l'a passé entre nos mains : 60 points de contrôle, batterie vérifiée, nettoyé. Comme chaque téléphone qu'on vend.` : `Il y a 10 jours, ${modelText} partait de notre atelier. Avant de partir, il est passé entre nos mains : 60 points de contrôle, batterie vérifiée, nettoyé, emballé. Comme chaque téléphone qu'on vend.`}

Les grandes enseignes ont des budgets pub. Nous, on a vous. Votre avis, bon ou moins bon, aide un Angevin qui hésite à se décider. Et il nous dit honnêtement où on doit faire mieux. On les lit tous.

Donner mon avis (2 minutes) : ${o.reviewUrl}

Un souci avec le téléphone ? Répondez simplement à ce mail, même en trois mots. Vous êtes couvert 24 mois, et on règle ça ensemble, en boutique ou à distance.

${SIGN_TEXT}

Commande ${o.orderNumber}. Ce message est envoyé une seule fois.${textFooter('Vous recevez ce message car vous avez commandé sur telandcash.fr.', o.unsubscribeUrl)}`;
  return {
    subjects: [
      model ? `${prenom ? `${prenom}, votre` : 'Votre'} ${model} tient ses promesses ?` : `${prenom ? `${prenom}, votre` : 'Votre'} téléphone tient ses promesses ?`,
      'Une question d’Édouard, de la rue Saint-Étienne',
    ],
    preheader,
    html: layout({ preheader, body, footerReason: 'Vous recevez ce message car vous avez commandé sur telandcash.fr.', unsubscribeUrl: o.unsubscribeUrl }),
    text,
  };
}

// ─── 4. Première newsletter ─────────────────────────────────────────────────
export function newsletter1Email(o: { siteUrl: string; unsubscribeUrl: string }): Rendered {
  const preheader = "Ce qu'on regarde vraiment avant de vendre un téléphone, et 3 réflexes pour que le vôtre dure.";
  const c = 'newsletter-01';
  const control = utm(`${o.siteUrl}/reconditionnement`, c, 'controle');
  const shop = utm(`${o.siteUrl}/products`, c, 'stock');
  const rachat = utm(`${o.siteUrl}/rachat-telephone-angers`, c, 'rachat');
  const rating = GOOGLE_RATING
    ? `${GOOGLE_RATING.average.toFixed(1).replace('.', ',')}/5 sur ${GOOGLE_RATING.count} avis Google`
    : null;
  const h2 = (s: string) => `<h2 style="margin:30px 0 10px;font-size:19px;line-height:1.3;color:${NAVY}">${s}</h2>`;
  const body = `
    <p class="muted" style="margin:0 0 8px;font-size:13px;letter-spacing:.6px;text-transform:uppercase;color:${MUTED}">La lettre de la boutique · n°1</p>
    <h1 style="margin:0 0 18px;font-size:28px;line-height:1.2;color:${NAVY}">Un téléphone reconditionné, ça se juge à ce qu'on ne voit pas.</h1>
    ${p("Un écran propre, tout le monde sait faire. Ce qui compte, c'est la batterie, les capteurs, le micro, la charge. Ce qui lâche trois mois plus tard si personne n'a regardé.")}
    ${h2('Ce qu’on vérifie avant de vous le vendre')}
    ${p(`Chaque téléphone passe <strong>60 points de contrôle</strong> à l'atelier. La batterie doit tenir <strong>85 % minimum</strong> de sa capacité d'origine. En dessous, on ne vend pas. Et tout ce qui sort de chez nous est <strong>garanti 24 mois</strong>, quel que soit le grade. <a href="${esc(control)}">Le détail des contrôles</a>.`)}
    ${h2('3 réflexes pour que votre téléphone dure')}
    <ol style="margin:0 0 16px;padding-left:20px">
      <li style="margin:0 0 8px">Évitez de le laisser charger en plein soleil ou sur un radiateur : la chaleur use la batterie plus vite que les recharges.</li>
      <li style="margin:0 0 8px">Activez la recharge optimisée (iPhone) ou la protection de batterie (Android). Le téléphone s'arrête alors avant 100 % la nuit.</li>
      <li style="margin:0">Une coque et un verre trempé coûtent bien moins cher qu'un écran. On les pose en boutique.</li>
    </ol>
    ${h2('Votre ancien téléphone dort dans un tiroir ?')}
    ${p(`On le rachète en boutique. Apportez-le, on l'estime devant vous selon le modèle et l'état. <a href="${esc(rachat)}">Comment ça marche</a>.`)}
    ${rating ? `<p class="muted" style="margin:24px 0 0;font-size:14px;color:${MUTED}">Merci à vous : ${rating} (relevé du ${GOOGLE_RATING!.checkedOn.split('-').reverse().join('/')}).</p>` : ''}
    ${button(shop, 'Voir ce qui est en stock')}
    ${SIGN_HTML}`;
  const text = `La lettre de la boutique · n°1

Un téléphone reconditionné, ça se juge à ce qu'on ne voit pas.

Un écran propre, tout le monde sait faire. Ce qui compte, c'est la batterie, les capteurs, le micro, la charge. Ce qui lâche trois mois plus tard si personne n'a regardé.

CE QU'ON VÉRIFIE AVANT DE VOUS LE VENDRE
Chaque téléphone passe 60 points de contrôle à l'atelier. La batterie doit tenir 85 % minimum de sa capacité d'origine. En dessous, on ne vend pas. Et tout ce qui sort de chez nous est garanti 24 mois, quel que soit le grade.
Le détail des contrôles : ${control}

3 RÉFLEXES POUR QUE VOTRE TÉLÉPHONE DURE
1. Évitez de le laisser charger en plein soleil ou sur un radiateur : la chaleur use la batterie plus vite que les recharges.
2. Activez la recharge optimisée (iPhone) ou la protection de batterie (Android). Le téléphone s'arrête alors avant 100 % la nuit.
3. Une coque et un verre trempé coûtent bien moins cher qu'un écran. On les pose en boutique.

VOTRE ANCIEN TÉLÉPHONE DORT DANS UN TIROIR ?
On le rachète en boutique. Apportez-le, on l'estime devant vous selon le modèle et l'état.
Comment ça marche : ${rachat}
${rating ? `\nMerci à vous : ${rating} (relevé du ${GOOGLE_RATING!.checkedOn.split('-').reverse().join('/')}).\n` : ''}
Voir ce qui est en stock : ${shop}

${SIGN_TEXT}
Boutique ouverte ${PICKUP_STORE_HOURS_SHORT}.${textFooter('Vous recevez ce message car vous êtes inscrit à la newsletter de telandcash.fr.', o.unsubscribeUrl)}`;
  return {
    subjects: ['Ce qu’on vérifie avant de vous vendre un téléphone', '85 % minimum : notre règle pour la batterie'],
    preheader,
    html: layout({ preheader, body, footerReason: 'Vous recevez ce message car vous êtes inscrit à la newsletter de telandcash.fr.', unsubscribeUrl: o.unsubscribeUrl }),
    text,
  };
}
