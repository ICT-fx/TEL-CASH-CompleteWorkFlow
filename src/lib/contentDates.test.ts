import { describe, expect, it } from 'vitest';
import { CONTENT_UPDATED, frenchDate } from './contentDates';

describe('contentDates', () => {
  it('garde le format de date affiché sur les pages', () => {
    expect(frenchDate('2026-12-07')).toBe('7 décembre 2026');
    expect(frenchDate('2026-10-15')).toBe('15 octobre 2026');
  });

  it('ne contient que des dates valides', () => {
    for (const iso of Object.values(CONTENT_UPDATED)) {
      expect(new Date(iso).toISOString().slice(0, 10)).toBe(iso);
    }
  });
});
