import { describe, expect, it } from 'vitest';
import { normalizeReplyBody, replySubject, REPLY_MAX_LENGTH } from './contactReply';

describe('réponse à un message client', () => {
  it('refuse une réponse vide ou absente', () => {
    expect(normalizeReplyBody('').ok).toBe(false);
    expect(normalizeReplyBody('   \n  ').ok).toBe(false);
    expect(normalizeReplyBody(undefined).ok).toBe(false);
    expect(normalizeReplyBody(42).ok).toBe(false);
  });
  it('garde les paragraphes mais retire les espaces et lignes vides en trop', () => {
    const r = normalizeReplyBody('  Bonjour,\r\n\r\n\r\n\r\nVotre colis part demain.   \n');
    expect(r).toEqual({ ok: true, body: 'Bonjour,\n\nVotre colis part demain.' });
  });
  it('refuse une réponse trop longue', () => {
    expect(normalizeReplyBody('a'.repeat(REPLY_MAX_LENGTH + 1)).ok).toBe(false);
    expect(normalizeReplyBody('a'.repeat(REPLY_MAX_LENGTH)).ok).toBe(true);
  });
  it('objet avec ou sans numéro de commande, toujours sur une ligne', () => {
    expect(replySubject(null)).toBe('Re: votre message à TEL & CASH');
    expect(replySubject('TC-1234')).toBe('Re: votre message à TEL & CASH (commande TC-1234)');
    expect(replySubject('TC-1\r\nBcc: x@y.z')).not.toMatch(/[\r\n]/);
  });
});
