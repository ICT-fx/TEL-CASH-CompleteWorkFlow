import { describe, it, expect } from 'vitest';
import { createHmac } from 'crypto';
import { verifySvix, suppressionFor } from './webhook';
import { classify, summarize, toIso } from './emailHealth';
import { signEmailToken, verifyEmailToken, normalizeEmail, listUnsubscribeHeaders } from './newsletter';
import { reviewRequestEmail, newsletter1Email, utm } from './templates';

const SECRET = 'whsec_' + Buffer.from('cle-de-test-32-octets-0123456789').toString('base64');
function sign(id: string, ts: number, body: string) {
  const key = Buffer.from(SECRET.slice(6), 'base64');
  return 'v1,' + createHmac('sha256', key).update(`${id}.${ts}.${body}`).digest('base64');
}

describe('webhook Resend (Svix)', () => {
  const now = 1_800_000_000_000;
  const ts = now / 1000;
  const body = '{"type":"email.bounced"}';
  it('accepte une signature valide', () => {
    expect(verifySvix(SECRET, { id: 'msg_1', timestamp: String(ts), signature: sign('msg_1', ts, body) }, body, now)).toBe(true);
  });
  it('refuse un corps modifié', () => {
    expect(verifySvix(SECRET, { id: 'msg_1', timestamp: String(ts), signature: sign('msg_1', ts, body) }, body + ' ', now)).toBe(false);
  });
  it('refuse un rejeu de plus de 5 minutes', () => {
    expect(verifySvix(SECRET, { id: 'msg_1', timestamp: String(ts), signature: sign('msg_1', ts, body) }, body, now + 6 * 60_000)).toBe(false);
  });
  it('refuse sans secret ou sans en-têtes', () => {
    expect(verifySvix('', { id: 'a', timestamp: String(ts), signature: 'v1,x' }, body, now)).toBe(false);
    expect(verifySvix(SECRET, { id: null, timestamp: null, signature: null }, body, now)).toBe(false);
  });
  it('accepte une des signatures quand il y en a plusieurs (rotation de clé)', () => {
    const sig = `v1,AAAA ${sign('m', ts, body)}`;
    expect(verifySvix(SECRET, { id: 'm', timestamp: String(ts), signature: sig }, body, now)).toBe(true);
  });
  it('exclut sur rebond définitif et plainte, pas sur rebond temporaire', () => {
    expect(suppressionFor('email.bounced', { bounce: { type: 'Permanent' } })).toEqual({ scope: 'all', reason: 'hard_bounce' });
    expect(suppressionFor('email.bounced', { bounce: { type: 'Transient' } })).toBeNull();
    expect(suppressionFor('email.complained', {})).toEqual({ scope: 'all', reason: 'complaint' });
    expect(suppressionFor('email.delivered', {})).toBeNull();
  });
});

describe('désinscription sans connexion', () => {
  it('jeton signé : aller-retour, falsification refusée', () => {
    const t = signEmailToken('Client@Example.fr');
    expect(verifyEmailToken(t)).toBe('client@example.fr');
    const [e] = t.split('.');
    expect(verifyEmailToken(`${Buffer.from('autre@example.fr').toString('base64url')}.${t.split('.')[1]}`)).toBeNull();
    expect(verifyEmailToken(`${e}.faux`)).toBeNull();
    expect(verifyEmailToken('')).toBeNull();
  });
  it('en-têtes List-Unsubscribe en un clic (RFC 8058)', () => {
    const h = listUnsubscribeHeaders(signEmailToken('a@b.fr'), 'review');
    expect(h['List-Unsubscribe']).toMatch(/^<https:\/\/.+\/api\/newsletter\/unsubscribe\?t=.+&l=review>, <mailto:/);
    expect(h['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click');
  });
  it('normalise et refuse les adresses invalides', () => {
    expect(normalizeEmail('  A@B.FR ')).toBe('a@b.fr');
    expect(normalizeEmail('pas-une-adresse')).toBeNull();
    expect(normalizeEmail('a@b')).toBeNull();
  });
});

describe('santé des e-mails', () => {
  it('classe les sujets réels', () => {
    expect(classify('Commande TC-1A2B confirmée ✦ TEL & CASH')).toBe('order_confirmation');
    expect(classify('🛒 Nouvelle commande TC-1 — 499,00 €')).toBe('merchant_new_order');
    expect(classify('🔧 Demande SAV RMA-1')).toBe('sav_alert');
    expect(classify('Ta journée : pas de vente aujourd’hui')).toBe('daily_summary');
  });
  it('normalise le format de date Resend', () => {
    expect(toIso('2026-12-20 16:00:01.12345+00')).toBe('2026-12-20T16:00:01.123Z');
  });
  const now = new Date('2026-12-21T09:00:00Z');
  it('rouge si pas de résumé quotidien depuis 26 h', () => {
    const h = summarize([{ subject: 'Ta journée : 1 vente', created_at: '2026-12-19 16:00:00+00', last_event: 'delivered' }], now);
    expect(h.alerts.some((a) => a.startsWith('ROUGE'))).toBe(true);
  });
  it('orange sur rebond et sur écart confirmations / alertes boutique', () => {
    const h = summarize([
      { subject: 'Ta journée : 1 vente', created_at: '2026-12-20 16:00:00+00', last_event: 'delivered' },
      { subject: 'Commande TC-1 confirmée ✦ TEL & CASH', created_at: '2026-12-20 10:00:00+00', last_event: 'delivered' },
      { subject: 'Votre facture — commande 156 ✦ TEL & CASH', created_at: '2026-12-20 11:00:00+00', last_event: 'bounced' },
    ], now);
    expect(h.failuresLast24h).toBe(1);
    expect(h.alerts.filter((a) => a.startsWith('ORANGE')).length).toBe(2);
    expect(JSON.stringify(h)).not.toMatch(/TC-1|156|@/); // aucune donnée de commande ni adresse
  });
  it('tout vert quand tout est livré', () => {
    const h = summarize([
      { subject: 'Ta journée : 1 vente', created_at: '2026-12-20 16:00:00+00', last_event: 'delivered' },
      { subject: 'Commande TC-1 confirmée ✦ TEL & CASH', created_at: '2026-12-20 10:00:00+00', last_event: 'delivered' },
      { subject: '🛒 Nouvelle commande TC-1 — 10 €', created_at: '2026-12-20 10:00:01+00', last_event: 'delivered' },
    ], now);
    expect(h.alerts).toEqual([]);
  });
});

describe('contenus', () => {
  const r = reviewRequestEmail({ customerName: 'Camille Dupont', productName: 'iPhone 13', orderNumber: 'TC-TEST', reviewUrl: 'https://fr.trustpilot.com/evaluate/telandcash.fr', unsubscribeUrl: 'https://www.telandcash.fr/newsletter/preferences?t=x' });
  it('J+10 : prénom et modèle, fallback sans nom ni produit', () => {
    expect(r.subjects[0]).toContain('Camille');
    expect(r.subjects[0]).toContain('iPhone 13');
    const f = reviewRequestEmail({ customerName: null, productName: null, orderNumber: 'TC-X', reviewUrl: 'https://x', unsubscribeUrl: 'https://y' });
    expect(f.subjects[0]).not.toMatch(/undefined|null|,\s*,/);
    expect(f.html).not.toMatch(/undefined|null/);
  });
  it('retrait en boutique : texte adapté, pas de colis', () => {
    const m = reviewRequestEmail({ customerName: 'Léa', productName: 'iPhone 12', orderNumber: 'n°1', reviewUrl: 'https://fr.trustpilot.com/evaluate/telandcash.fr', unsubscribeUrl: 'https://y', pickup: true });
    expect(m.html).toContain('Vous avez récupéré votre iPhone 12 dans notre boutique');
    expect(m.html + m.text + r.html + r.text).not.toMatch(/10 jours|il y a \d/);
    expect(m.html + m.text).not.toMatch(/est bien parti/);
  });
  it('aucun e-mail ne promet de réduction ni de code', () => {
    const all = [r, newsletter1Email({ siteUrl: 'https://www.telandcash.fr', unsubscribeUrl: 'https://y' })];
    for (const m of all) {
      expect(m.html + m.text).not.toMatch(/-\s?10\s?€|code promo|réduction/i);
      expect(m.subjects).toHaveLength(2);
      expect(m.preheader.length).toBeGreaterThan(10);
      expect(m.text.length).toBeGreaterThan(50);
    }
  });
  it('voix d’enseigne : signé par l’équipe, jamais à la première personne', () => {
    for (const m of [r, newsletter1Email({ siteUrl: 'https://www.telandcash.fr', unsubscribeUrl: 'https://y' })]) {
      expect(m.html + m.text).toContain("L'équipe Tel and Cash");
      expect(m.html + m.text).not.toMatch(/Édouard|\bje\b|\bj'|\bmoi\b/i);
    }
  });
  it('pas de filtrage des avis : le lien d’avis est donné à tous, avant l’offre d’aide', () => {
    expect(r.html.indexOf('trustpilot')).toBeGreaterThan(-1);
    expect(r.html.indexOf('trustpilot')).toBeLessThan(r.html.indexOf('répondez simplement'));
  });
  it('UTM sans donnée personnelle, seulement sur nos liens', () => {
    const u = utm('https://www.telandcash.fr/products?x=1', 'review_j10');
    expect(u).toContain('utm_source=email');
    expect(u).not.toMatch(/@|TC-/);
    expect(utm('https://fr.trustpilot.com/evaluate/telandcash.fr', 'review_j10')).not.toContain('utm_');
  });
});
