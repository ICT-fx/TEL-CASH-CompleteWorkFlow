// Modèles « vitrine » (une carte = un modèle, prix « dès ») — logique PURE,
// partagée entre le serveur (rendu initial de l'accueil et des pages locales,
// liens présents dans le HTML) et le client (BestOffers, PetitsPrix, Hero).
//
// Déplacé tel quel depuis components/home/BestOffers.tsx (07/12/2026) : un
// module 'use client' ne peut pas être appelé côté serveur.

import { resolveProductImage } from '@/lib/productImage';
import { priceValue } from '@/lib/price';
import { productUrl } from '@/lib/productUrl';

export interface ApiProduct {
  id: string;
  brand: string;
  model: string;
  storage_capacity?: string | null;
  grade?: string | null;
  color?: string | null;
  price: string | number;
  stock?: number | null;
  images?: string[] | null;
  category?: string | null;
  greyed_by_supplier?: boolean | null;
}

/** Un modèle affichable (une carte = un modèle). */
export interface HomeModel {
  key: string;
  brand: string;
  model: string;
  /** Prix « dès » = SKU vendable le moins cher du modèle (prix stocké brut). */
  minPrice: number;
  /** Fiche du SKU le moins cher → même prix que celui affiché sur la carte. */
  href: string;
  /** Vraie photo (jamais de placeholder) : variante la moins chère dont la couleur a un packshot. */
  image: string;
  /** Stock cumulé du modèle (proxy « plus demandés », comme avant). */
  stock: number;
}

// Affichage seulement : noms fournisseur peu lisibles → nom courant.
// (Les URL et la base ne changent pas.)
export function prettyModelName(model: string): string {
  return model
    .replace(/\s*\(2nd generation\)/i, ' (2020)')
    .replace(/\s*\(3rd generation\)/i, ' (2022)');
}

// « Les plus demandés » : modèles les plus recherchés en reconditionné, dans cet
// ordre ; complétés si besoin par les plus gros stocks (ancien critère).
export const MOST_WANTED = [
  'iPhone 13', 'iPhone 14', 'iPhone 12', 'iPhone 15',
  'iPhone 11', 'Galaxy S23 FE 5G', 'iPhone 13 Pro', 'Galaxy A55 5G',
];

export function buildModels(all: ApiProduct[]): HomeModel[] {
  const realPhoto = (p: ApiProduct): string | null => {
    const src = resolveProductImage(
      { brand: p.brand, model: p.model, images: p.images ?? [] },
      p.color,
      { strict: true },
    );
    return src.startsWith('data:') ? null : src;
  };

  type Acc = { cheapest: ApiProduct; cheapestPrice: number; photo: string | null; photoPrice: number; stock: number };
  const byModel = new Map<string, Acc>();

  for (const p of all) {
    if (p.category === 'accessoires') continue;
    const model = (p.model || '').trim();
    if (!model) continue;
    const price = priceValue(p.price);
    if (price === null) continue; // jamais de « 0 € »
    // Un SKU grisé chez le fournisseur n'est pas vendable : il ne fixe pas le « dès ».
    if (p.greyed_by_supplier === true) continue;

    const key = `${(p.brand || '').trim()}|${model}`;
    const photo = realPhoto(p);
    const acc = byModel.get(key);
    if (!acc) {
      byModel.set(key, {
        cheapest: p,
        cheapestPrice: price,
        photo,
        photoPrice: photo ? price : Infinity,
        stock: Number(p.stock) || 0,
      });
      continue;
    }
    acc.stock += Number(p.stock) || 0;
    if (price < acc.cheapestPrice) {
      acc.cheapest = p;
      acc.cheapestPrice = price;
    }
    if (photo && price < acc.photoPrice) {
      acc.photo = photo;
      acc.photoPrice = price;
    }
  }

  const out: HomeModel[] = [];
  for (const [key, acc] of byModel) {
    // VITRINE : uniquement les modèles avec une VRAIE photo.
    if (!acc.photo) continue;
    out.push({
      key,
      brand: (acc.cheapest.brand || '').trim(),
      model: prettyModelName((acc.cheapest.model || '').trim()),
      minPrice: acc.cheapestPrice,
      href: productUrl(acc.cheapest),
      image: acc.photo,
      stock: acc.stock,
    });
  }
  return out;
}

/** Les 8 cartes « Les plus demandés » (ordre MOST_WANTED puis stock/prix). */
export function pickMostWanted(models: HomeModel[], n = 8): HomeModel[] {
  const wanted = MOST_WANTED
    .map((name) => models.find((m) => m.model.toLowerCase() === name.toLowerCase()))
    .filter((m): m is HomeModel => Boolean(m));
  const rest = [...models]
    .filter((m) => !wanted.includes(m))
    .sort((a, b) => b.stock - a.stock || a.minPrice - b.minPrice);
  return [...wanted, ...rest].slice(0, n);
}

/** Tri naturel par nom de modèle (iPhone 11 < iPhone 12 < … < iPhone 17). */
export function sortByModelName(models: HomeModel[]): HomeModel[] {
  return [...models].sort((a, b) => a.model.localeCompare(b.model, 'fr', { numeric: true }));
}
