import type { HomeModel } from '@/lib/homeModels';

// Données publiques Apple du guide /quel-iphone-reconditionne-choisir, relevées
// le 22/12/2026. À revérifier à chaque nouvelle version majeure d'iOS :
//  - année de sortie : support.apple.com/fr-fr/108044
//  - compatibilité iOS 27 (iPhone 11 et ultérieurs, SE 2e gén. et ultérieurs) : apple.com/fr/os/ios
//  - Apple Intelligence (iPhone 15 Pro, 15 Pro Max, 16 et ultérieurs) : support.apple.com/fr-fr/121115
// Un modèle absent de cette table n'est pas affiché dans le guide (jamais de valeur devinée).
export interface IphoneFacts {
  model: string; // = HomeModel.model (nom affiché)
  year: number;
  appleIntelligence: boolean;
}

const facts = (year: number, appleIntelligence: boolean, ...models: string[]): IphoneFacts[] =>
  models.map((model) => ({ model, year, appleIntelligence }));

export const IPHONE_FACTS: IphoneFacts[] = [
  ...facts(2026, true, 'iPhone 17e'),
  ...facts(2025, true, 'iPhone 17 Pro Max', 'iPhone 17 Pro', 'iPhone Air', 'iPhone 17', 'iPhone 16e'),
  ...facts(2024, true, 'iPhone 16 Pro Max', 'iPhone 16 Pro', 'iPhone 16 Plus', 'iPhone 16'),
  ...facts(2023, true, 'iPhone 15 Pro Max', 'iPhone 15 Pro'),
  ...facts(2023, false, 'iPhone 15 Plus', 'iPhone 15'),
  ...facts(2022, false, 'iPhone 14 Pro Max', 'iPhone 14 Pro', 'iPhone 14 Plus', 'iPhone 14', 'iPhone SE (2022)'),
  ...facts(2021, false, 'iPhone 13 Pro Max', 'iPhone 13 Pro', 'iPhone 13', 'iPhone 13 mini'),
  ...facts(2020, false, 'iPhone 12 Pro Max', 'iPhone 12 Pro', 'iPhone 12', 'iPhone 12 mini', 'iPhone SE (2020)'),
  ...facts(2019, false, 'iPhone 11 Pro Max', 'iPhone 11 Pro', 'iPhone 11'),
];

export type GuideRow = IphoneFacts & { minPrice: number; href: string };

/** Modèles réellement en catalogue ET documentés, du plus récent au plus ancien, puis par prix. */
export function buildGuideRows(models: HomeModel[]): GuideRow[] {
  return IPHONE_FACTS.flatMap((f) => {
    const m = models.find(
      (x) => x.brand.toLowerCase() === 'apple' && x.model.toLowerCase() === f.model.toLowerCase(),
    );
    return m ? [{ ...f, minPrice: m.minPrice, href: m.href }] : [];
  }).sort((a, b) => b.year - a.year || a.minPrice - b.minPrice);
}

/** Le moins cher d'une liste (null si vide). */
export function cheapestRow(rows: GuideRow[]): GuideRow | null {
  return rows.reduce<GuideRow | null>((min, r) => (!min || r.minPrice < min.minPrice ? r : min), null);
}

/** Le modèle le plus récent sous un budget ; à année égale, le plus haut de gamme (= le plus cher). */
export function newestUnder(rows: GuideRow[], budget: number): GuideRow | null {
  return rows
    .filter((r) => r.minPrice <= budget)
    .reduce<GuideRow | null>(
      (best, r) =>
        !best || r.year > best.year || (r.year === best.year && r.minPrice > best.minPrice) ? r : best,
      null,
    );
}
