import { describe, expect, it } from 'vitest';
import { metaDescription } from './metaDescription';

describe('metaDescription', () => {
  it('laisse un texte court inchangé', () => {
    expect(metaDescription('  Câble USB-C, 1 m. ')).toBe('Câble USB-C, 1 m.');
    expect(metaDescription('')).toBe('');
  });
  it('garde les phrases entières qui tiennent', () => {
    expect(metaDescription('Une phrase. Une deuxième phrase plus longue.', 20)).toBe('Une phrase.');
  });
  it('coupe au mot quand la première phrase est trop longue', () => {
    expect(metaDescription('Protection écran, très longue phrase sans point', 22)).toBe('Protection écran…');
  });
});
