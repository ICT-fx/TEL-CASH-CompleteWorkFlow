// Réponse de la boutique à un message du formulaire /contact, écrite depuis
// /admin/messages et envoyée au client par e-mail (plus de lien mailto: qui
// dépend du logiciel de messagerie de l'ordinateur).

export const REPLY_MIN_LENGTH = 2;
export const REPLY_MAX_LENGTH = 10000;

export type ReplyCheck = { ok: true; body: string } | { ok: false; error: string };

/** Nettoie le texte saisi : retours à la ligne normalisés, espaces en trop retirés. */
export function normalizeReplyBody(raw: unknown): ReplyCheck {
  if (typeof raw !== 'string') return { ok: false, error: 'Écrivez votre réponse avant de l’envoyer.' };
  const body = raw
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (body.length < REPLY_MIN_LENGTH) return { ok: false, error: 'Écrivez votre réponse avant de l’envoyer.' };
  if (body.length > REPLY_MAX_LENGTH) return { ok: false, error: `Réponse trop longue (${REPLY_MAX_LENGTH} caractères maximum).` };
  return { ok: true, body };
}

/** Objet de l'e-mail de réponse, sur une seule ligne. */
export function replySubject(orderRef?: string | null): string {
  const ref = (orderRef || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 60);
  return `Re: votre message à TEL & CASH${ref ? ` (commande ${ref})` : ''}`;
}
