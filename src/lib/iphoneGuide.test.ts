import { describe, expect, it } from 'vitest';
import type { HomeModel } from './homeModels';
import { buildGuideRows, cheapestRow, IPHONE_FACTS, newestUnder } from './iphoneGuide';

const m = (model: string, minPrice: number, brand = 'Apple'): HomeModel => ({
  key: `${brand}|${model}`, brand, model, minPrice, href: `/products/${model}`, image: '/x.png', stock: 0,
});

describe('guide iPhone', () => {
  const rows = buildGuideRows([
    m('iPhone 11', 139), m('iPhone 14', 309), m('iPhone SE (2022)', 129), m('iPhone 16e', 419),
    m('iPhone 99', 10), m('Galaxy S24 5G', 50, 'Samsung'),
  ]);

  it('ignore les modèles non documentés et les autres marques, trie par année puis prix', () => {
    expect(rows.map((r) => r.model)).toEqual(['iPhone 16e', 'iPhone SE (2022)', 'iPhone 14', 'iPhone 11']);
  });
  it('moins cher et plus récent sous budget', () => {
    expect(cheapestRow(rows)?.model).toBe('iPhone SE (2022)');
    expect(newestUnder(rows, 500)?.model).toBe('iPhone 16e');
    expect(newestUnder(rows, 400)?.model).toBe('iPhone 14');
    expect(newestUnder(rows, 300)?.model).toBe('iPhone SE (2022)');
    expect(newestUnder(rows, 50)).toBeNull();
    expect(cheapestRow([])).toBeNull();
  });
  it('aucun modèle en double', () => {
    expect(new Set(IPHONE_FACTS.map((f) => f.model)).size).toBe(IPHONE_FACTS.length);
  });
});
