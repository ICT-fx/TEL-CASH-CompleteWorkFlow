import { describe, expect, it } from 'vitest';
import { parsePurchasePrice, realOrderMargin } from './purchasePrice';

describe('marge avec prix d’achat réel', () => {
  it('grade B acheté à la place du A : la vraie marge apparaît', () => {
    // Vendu 489 €, le A du flux coûtait 470 € (marge ~4 %), Édouard a payé un B 320 €.
    const m = realOrderMargin([{ quantity: 1, price: 489, realCost: 320, indicativeCost: 470 }]);
    expect(m.status).toBe('ok');
    expect(m.amount).toBe(169);
    expect(m.pct).toBeCloseTo(34.6, 1);
  });
  it('sans prix saisi : pas de marge (exclue des stats)', () => {
    const m = realOrderMargin([{ quantity: 1, price: 489, realCost: null, indicativeCost: 470 }]);
    expect(m.status).toBe('missing');
    expect(m.amount).toBeNull();
    expect(m.indicativeCost).toBe(470);
  });
  it('une ligne manquante suffit à exclure la commande', () => {
    const m = realOrderMargin([
      { quantity: 1, price: 300, realCost: 200 },
      { quantity: 1, price: 20, realCost: null },
    ]);
    expect(m.amount).toBeNull();
    expect(m.missing).toBe(1);
  });
  it('remise et quantités', () => {
    const m = realOrderMargin([{ quantity: 2, price: 100, realCost: 60 }], 10);
    expect(m.amount).toBe(70);
    expect(m.pct).toBeCloseTo(36.8, 1);
  });
  it('migration absente : rien n’est calculé', () => {
    expect(realOrderMargin([{ quantity: 1, price: 100, realCost: 50 }], 0, false).status).toBe('unavailable');
  });
  it('lecture du prix saisi', () => {
    expect(parsePurchasePrice('289,50')).toEqual({ ok: true, value: 289.5 });
    expect(parsePurchasePrice('')).toEqual({ ok: true, value: null });
    expect(parsePurchasePrice('-3').ok).toBe(false);
    expect(parsePurchasePrice('abc').ok).toBe(false);
  });
});
