import { describe, expect, it } from 'vitest';
import { merchantAvailability, sellToOrderAvailabilityDate, PICKUP_STORE_HOURS, STORE_HOURS_SENTENCE } from './shipping';
import { optimizedImageSrc } from './productImage';
import { pickMostWanted, sortByModelName, type HomeModel } from './homeModels';
import { googleRatingLabel, googleRatingShort, GOOGLE_RATING } from './store';

const m = (model: string, minPrice: number, stock = 0, brand = 'Apple'): HomeModel => ({
  key: `${brand}|${model}`, brand, model, minPrice, href: `/products/${model}`, image: '/x.png', stock,
});

describe('Merchant availability (vente sur commande)', () => {
  it('stock > 0 → in_stock, sinon backorder', () => {
    expect(merchantAvailability(3)).toBe('in_stock');
    expect(merchantAvailability(0)).toBe('backorder');
    expect(merchantAvailability(null)).toBe('backorder');
  });
  it('availability_date ISO 8601 à J+7', () => {
    expect(sellToOrderAvailabilityDate(new Date('2026-12-07T08:00:00Z'))).toBe('2026-12-14T11:00+0000');
  });
});

describe('horaires : source unique', () => {
  it('textes dérivés identiques à l’existant', () => {
    expect(PICKUP_STORE_HOURS).toBe('Lundi-Samedi, 10h - 19h (fermé le dimanche)');
    expect(STORE_HOURS_SENTENCE).toBe('du lundi au samedi de 10h à 19h');
  });
});

describe('images accessoires WebP', () => {
  it('remplace seulement les PNG connus', () => {
    expect(optimizedImageSrc('/accessoires/cable-usb-c-1-m.png')).toBe('/accessoires/cable-usb-c-1-m.webp');
    expect(optimizedImageSrc('/accessoires/protection-premium.svg')).toBe('/accessoires/protection-premium.svg');
    expect(optimizedImageSrc('/accessoires/inconnu.png')).toBe('/accessoires/inconnu.png');
    expect(optimizedImageSrc('/images/apple-iphone-13-black.png')).toBe('/images/apple-iphone-13-black.png');
  });
});

describe('modèles vitrine', () => {
  it('« Les plus demandés » suit MOST_WANTED puis le stock', () => {
    const top = pickMostWanted([m('iPhone 16', 600, 9), m('iPhone 14', 300), m('iPhone 13', 250)], 3);
    expect(top.map((x) => x.model)).toEqual(['iPhone 13', 'iPhone 14', 'iPhone 16']);
  });
  it('tri naturel des modèles', () => {
    expect(sortByModelName([m('iPhone 13', 1), m('iPhone 11', 1), m('iPhone 12', 1)]).map((x) => x.model))
      .toEqual(['iPhone 11', 'iPhone 12', 'iPhone 13']);
  });
});

describe('note Google', () => {
  it('libellé vérifié ou repli sans chiffre', () => {
    if (GOOGLE_RATING) {
      expect(googleRatingShort()).toBe('4,9/5');
      expect(googleRatingLabel()).toBe('4,9/5 sur Google (615 avis)');
    } else {
      expect(googleRatingLabel()).toBe('Avis Google');
    }
  });
});
