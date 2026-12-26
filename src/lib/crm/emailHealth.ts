// Santé des e-mails : agrège la liste des envois Resend en indicateurs SANS
// donnée personnelle (ni adresse, ni sujet, ni n° de commande).
export type MailKind =
  | 'order_confirmation' | 'merchant_new_order' | 'contact' | 'sav_alert' | 'daily_summary'
  | 'shipped' | 'pickup' | 'invoice' | 'review_request' | 'newsletter' | 'other';

const RULES: [RegExp, MailKind][] = [
  [/^Commande .+ confirmée/, 'order_confirmation'],
  [/^🛒 Nouvelle commande/, 'merchant_new_order'],
  [/^Nouveau message du site/, 'contact'],
  [/^🔧 Demande SAV/, 'sav_alert'],
  [/^Ta journée/, 'daily_summary'],
  [/est expédiée/, 'shipped'],
  [/prête à retirer|retirée/, 'pickup'],
  [/^Votre (facture|avoir)/, 'invoice'],
  [/tient ses promesses|Une question d[’']Édouard|comment ça se passe avec|Alors, ce téléphone|comment se passe votre|Votre avis sur votre commande/, 'review_request'],
  [/inscription|Confirmez votre adresse|Il manque un clic|Bienvenue|Ce que vous allez recevoir|Ce qu[’']on vérifie|85 %|batterie dure|revendre votre téléphone|Revendre son téléphone/, 'newsletter'],
];

export function classify(subject: string): MailKind {
  for (const [re, k] of RULES) if (re.test(subject || '')) return k;
  return 'other';
}

const FAIL = new Set(['bounced', 'complained', 'failed', 'suppressed']);

export interface ResendEmail { subject: string; created_at: string; last_event?: string | null }

export interface EmailHealth {
  window: { from: string | null; to: string | null; count: number };
  failuresLast24h: number;
  failuresInWindow: Partial<Record<MailKind, number>>;
  lastDelivered: Partial<Record<MailKind, string>>;
  alerts: string[];
}

/** Resend renvoie « 2026-12-20 17:00:01.123+00 » : on normalise en ISO. */
export function toIso(v: string): string {
  const d = new Date(String(v || '').replace(' ', 'T').replace(/\+00(:?00)?$/, 'Z'));
  return isNaN(d.getTime()) ? new Date(0).toISOString() : d.toISOString();
}

export function summarize(raw: ResendEmail[], now = new Date()): EmailHealth {
  const emails = raw.map((e) => ({ ...e, created_at: toIso(e.created_at) }));
  const lastDelivered: Partial<Record<MailKind, string>> = {};
  const failuresInWindow: Partial<Record<MailKind, number>> = {};
  let failuresLast24h = 0;
  let confirm24 = 0, merchant24 = 0;
  for (const e of emails) {
    const k = classify(e.subject);
    const ev = String(e.last_event || '');
    const age = now.getTime() - new Date(e.created_at).getTime();
    if (FAIL.has(ev)) {
      failuresInWindow[k] = (failuresInWindow[k] || 0) + 1;
      if (age < 86400_000) failuresLast24h++;
    } else if (ev === 'delivered' || ev === 'opened' || ev === 'clicked') {
      if (!lastDelivered[k] || lastDelivered[k]! < e.created_at) lastDelivered[k] = e.created_at;
    }
    if (age < 86400_000 && !FAIL.has(ev)) {
      if (k === 'order_confirmation') confirm24++;
      if (k === 'merchant_new_order') merchant24++;
    }
  }
  const alerts: string[] = [];
  const ds = lastDelivered.daily_summary;
  if (!ds || now.getTime() - new Date(ds).getTime() > 26 * 3600_000) alerts.push('ROUGE : aucun résumé « Ta journée » livré depuis plus de 26 h (envoi des e-mails possiblement en panne).');
  if (failuresLast24h > 0) alerts.push(`ORANGE : ${failuresLast24h} e-mail(s) en échec (rebond/plainte) sur 24 h.`);
  if (confirm24 !== merchant24) alerts.push(`ORANGE : ${confirm24} confirmation(s) client pour ${merchant24} alerte(s) « Nouvelle commande » sur 24 h.`);
  const dates = emails.map((e) => e.created_at).sort();
  return {
    window: { from: dates[0] || null, to: dates[dates.length - 1] || null, count: emails.length },
    failuresLast24h, failuresInWindow, lastDelivered, alerts,
  };
}
