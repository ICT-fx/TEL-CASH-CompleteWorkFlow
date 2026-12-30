import { colorLabelFr } from '@/lib/colors';
import { prettyModelName } from '@/lib/homeModels';
import { displayGradeLabelFr } from '@/lib/products';
import { normalizeStorage, type RawProduct } from '@/lib/productVariants';

// Regroupement des variantes dans le flux Google Shopping.
// Google (support.google.com/merchants/answer/6324507 et 17085214, relus le
// 30/12/2026) : item_group_id est obligatoire pour les variantes vendues en France,
// et chaque variante d'un groupe doit porter une combinaison d'options unique.

type Sku = Pick<RawProduct, 'id' | 'brand' | 'model' | 'storage_capacity' | 'color' | 'grade' | 'price' | 'stock'>;

/** Identifiant de groupe STABLE (marque + modèle bruts, 50 caractères maximum). */
export function itemGroupId(p: Pick<Sku, 'brand' | 'model'>): string {
  return `${p.brand || ''} ${p.model || ''}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
}

/** Nom du groupe, identique pour toutes les variantes d'un modèle. */
export function itemGroupTitle(p: Pick<Sku, 'brand' | 'model'>): string {
  return `${p.brand || ''} ${prettyModelName(p.model || '')} reconditionné`.trim();
}

/** Options qui distinguent la variante (noms repris de l'exemple « téléphone » de Google). */
export function variantOptions(p: Sku): { name: string; value: string }[] {
  const grade = displayGradeLabelFr(p.grade);
  return [
    { name: 'color', value: p.color ? colorLabelFr(p.color) : '' },
    { name: 'memory', value: normalizeStorage(p.storage_capacity) || '' },
    { name: 'grade', value: grade !== 'Inconnu' ? grade : '' },
  ].filter((o) => o.value);
}

/**
 * Une seule ligne par combinaison modèle + couleur + stockage + état. Comme sur la
 * fiche, le prix le plus bas l'emporte ; à prix égal, la ligne en stock, sinon la première.
 */
export function dedupeVariants<T extends Sku>(rows: T[]): T[] {
  const best = new Map<string, T>();
  for (const p of rows) {
    const key = JSON.stringify([itemGroupId(p), variantOptions(p)]);
    const kept = best.get(key);
    const diff = kept ? Number(p.price) - Number(kept.price) : -1;
    if (!kept || diff < 0 || (diff === 0 && Number(p.stock) > 0 && !(Number(kept.stock) > 0))) {
      best.set(key, p);
    }
  }
  return Array.from(best.values());
}
