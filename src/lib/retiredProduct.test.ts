import { describe, expect, it } from 'vitest';
import { modelKeyFromSlug } from './productUrl';
import { pickReplacementPath } from './retiredProduct';

const paths = [
  '/products/iphone-13-512go-comme-neuf-00f88d',
  '/products/iphone-13-pro-128go-etat-correct-03aaaa',
  '/products/galaxy-s24-5g-256go-comme-neuf-0dbdcb',
  '/products/iphone-15-pro-1to-tres-bon-etat-049abc',
];

describe('modelKeyFromSlug', () => {
  it('ne garde que le modèle', () => {
    expect(modelKeyFromSlug('iphone-15-pro-1to-tres-bon-etat-049abc')).toBe('iphone-15-pro');
    expect(modelKeyFromSlug('galaxy-s24-5g-0dbdcb')).toBe('galaxy-s24-5g');
    expect(modelKeyFromSlug('00f88d')).toBeNull();
    expect(modelKeyFromSlug('iphone-13')).toBeNull();
  });
});

describe('pickReplacementPath', () => {
  it('renvoie le même modèle, quels que soient le stockage et le grade', () => {
    expect(pickReplacementPath('iphone-13-128go-etat-correct-ffff01', paths)).toBe(paths[0]);
  });
  it('ne confond pas un modèle avec ses déclinaisons', () => {
    expect(pickReplacementPath('iphone-13-pro-max-128go-etat-correct-ffff01', paths)).toBeNull();
    expect(pickReplacementPath('iphone-15-128go-etat-correct-ffff01', paths)).toBeNull();
  });
  it('ne redirige jamais une URL vers elle-même', () => {
    expect(pickReplacementPath('iphone-13-512go-comme-neuf-00f88d', paths)).toBeNull();
  });
});
