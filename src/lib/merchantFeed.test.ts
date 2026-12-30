import { describe, expect, it } from 'vitest';
import { dedupeVariants, itemGroupId, itemGroupTitle, variantOptions } from './merchantFeed';

const sku = (id: string, over = {}) => ({
  id, brand: 'Apple', model: 'iPhone 17', storage_capacity: '256 Go', color: 'Black', grade: 'A',
  price: 819, stock: 0, ...over,
});

describe('flux Merchant : groupes de variantes', () => {
  it('donne le même groupe à toutes les variantes, un autre à un modèle voisin', () => {
    expect(itemGroupId(sku('a'))).toBe('apple-iphone-17');
    expect(itemGroupId(sku('b', { color: 'White', grade: 'C' }))).toBe('apple-iphone-17');
    expect(itemGroupId(sku('c', { model: 'iPhone 17 Pro' }))).toBe('apple-iphone-17-pro');
    expect(itemGroupTitle(sku('d', { model: 'iPhone SE (2nd generation)' }))).toBe('Apple iPhone SE (2020) reconditionné');
  });
  it('décrit couleur, stockage et état', () => {
    expect(variantOptions(sku('a'))).toEqual([
      { name: 'color', value: 'Noir' },
      { name: 'memory', value: '256 Go' },
      { name: 'grade', value: 'Parfait état' },
    ]);
  });
  it('retire les doublons : prix le plus bas, puis stock, puis première ligne', () => {
    const ids = (rows: ReturnType<typeof sku>[]) => dedupeVariants(rows).map((r) => r.id);
    expect(ids([sku('a'), sku('b')])).toEqual(['a']);
    expect(ids([sku('a'), sku('b', { price: 799 })])).toEqual(['b']);
    expect(ids([sku('a'), sku('b', { stock: 2 })])).toEqual(['b']);
    expect(ids([sku('a'), sku('b', { color: 'White' })])).toEqual(['a', 'b']);
  });
});
