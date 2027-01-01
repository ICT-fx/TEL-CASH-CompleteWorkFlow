import { describe, expect, it } from 'vitest';
import { campaignSelection, campaignSkip, type CampaignRow } from './reviewCampaign';
import { reviewRequestEmail } from './templates';

const now = new Date('2026-12-22T10:00:00Z');
const row = (o: Partial<CampaignRow> = {}): CampaignRow => ({
  orderId: 'a', status: 'delivered', deliveryMethod: 'pickup', shippedAt: null, pickedUpAt: null, refundedAt: null,
  hasReturn: false, hasDispute: false, email: 'a@exemple.fr', optedOut: false, suppressed: false, alreadyQueued: false,
  orderedAt: new Date('2026-11-01T10:00:00Z'), handedAt: null, ...o,
});

describe('campagne avis (commandes passées)', () => {
  it('garde une commande remise, écarte les cas objectifs', () => {
    expect(campaignSkip(row(), now)).toBeNull();
    expect(campaignSkip(row({ status: 'shipped' }), now)).toBe('not_handed_over');
    expect(campaignSkip(row({ status: 'shipped', deliveryMethod: 'home' }), now)).toBeNull();
    expect(campaignSkip(row({ status: 'paid' }), now)).toBe('not_handed_over');
    expect(campaignSkip(row({ orderedAt: new Date('2026-12-15T10:00:00Z') }), now)).toBe('too_recent');
    // commandé il y a 10 jours, retiré il y a 4 jours : trop tôt
    expect(campaignSkip(row({ orderedAt: new Date('2026-12-12T10:00:00Z'), handedAt: new Date('2026-12-18T10:00:00Z') }), now)).toBe('too_recent');
    // vieille commande dont le retrait a été validé en bloc récemment : gardée
    expect(campaignSkip(row({ handedAt: new Date('2026-12-17T10:00:00Z') }), now)).toBeNull();
    expect(campaignSkip(row({ refundedAt: now }), now)).toBe('cancelled_or_refunded');
    expect(campaignSkip(row({ suppressed: true }), now)).toBe('opted_out');
    expect(campaignSkip(row({ alreadyQueued: true }), now)).toBe('already_handled');
  });
  it('un seul e-mail par adresse, sur la commande la plus récente', () => {
    const r = campaignSelection([row({ orderId: 'vieux' }), row({ orderId: 'neuf', email: 'A@exemple.fr', orderedAt: new Date('2026-12-01T10:00:00Z') })], now);
    expect(r.send.map((x) => x.orderId)).toEqual(['neuf']);
    expect(r.skipped.same_customer).toBe(1);
  });
  it("une société n'est jamais saluée comme un prénom", () => {
    const m = reviewRequestEmail({ customerName: 'SARL Dupont', productName: 'Galaxy S22 5G', orderNumber: 'n°1', reviewUrl: 'https://x', unsubscribeUrl: 'https://x', past: true });
    expect(m.subjects[0]).toBe('Bonne année ! Comment se passe votre Galaxy S22 5G ?');
    expect(m.text.startsWith('Bonjour,')).toBe(true);
  });
  it("le texte ne prétend pas « il y a 10 jours »", () => {
    const m = reviewRequestEmail({ customerName: null, productName: 'iPhone 15', orderNumber: 'n°1', reviewUrl: 'https://fr.trustpilot.com/evaluate/telandcash.fr', unsubscribeUrl: 'https://x', pickup: true, past: true });
    expect(m.html + m.text).not.toContain('Il y a 10 jours');
    expect(m.text).toContain('Il y a quelque temps, vous avez choisi votre iPhone 15 chez nous');
  });
});
