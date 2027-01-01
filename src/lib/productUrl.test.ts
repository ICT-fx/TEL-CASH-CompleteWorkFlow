import { describe, expect, it } from 'vitest';
import { modelCanonicalPath, productUrl } from './productUrl';

const v = (id: string, storage: string, grade: string) => ({
  id, brand: 'Apple', model: 'iPhone 13', storage_capacity: storage, grade,
});
const a = v('0700a200-0000-4000-8000-000000000000', '128 Go', 'C');
const b = v('00f88d00-0000-4000-8000-000000000000', '512 Go', 'A');
const c = v('ff860400-0000-4000-8000-000000000000', '128 Go', 'C');

describe('modelCanonicalPath', () => {
  it('renvoie la variante au plus petit id, quel que soit l’ordre reçu', () => {
    expect(modelCanonicalPath([a, b, c])).toBe(productUrl(b));
    expect(modelCanonicalPath([c, b, a])).toBe(productUrl(b));
  });
  it('renvoie la fiche elle-même si elle est seule', () => {
    expect(modelCanonicalPath([a])).toBe(productUrl(a));
  });
});
