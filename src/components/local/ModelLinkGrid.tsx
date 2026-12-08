import Link from 'next/link';
import type { HomeModel } from '@/lib/homeModels';
import { formatEur } from '@/lib/price';

// Grille de liens modèles RENDUE CÔTÉ SERVEUR (pages locales) : chaque modèle
// réellement en catalogue, avec son prix « dès » réel et un lien vers sa fiche.
// Composant serveur : pas de JS client, liens présents dans le HTML initial.

export function fromPrice(n: number): string {
  return (Number.isInteger(n) ? formatEur(n) : formatEur(n, { decimals: 2 })) ?? '';
}

/** « iPhone 13 », « Samsung Galaxy S23 FE 5G », « Xiaomi 13 Lite 5G ». */
export function modelLabel(m: HomeModel): string {
  if (m.brand.toLowerCase() === 'apple') return m.model;
  return m.model.toLowerCase().startsWith(m.brand.toLowerCase()) ? m.model : `${m.brand} ${m.model}`;
}

export function ModelLinkGrid({ models, suffix = 'reconditionné' }: { models: HomeModel[]; suffix?: string }) {
  if (models.length === 0) return null;
  return (
    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5 mb-4 list-none p-0">
      {models.map((m) => (
        <li key={m.key}>
          <Link
            href={m.href}
            prefetch={false}
            className="flex items-center gap-3 min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 sm:p-2.5 sm:pr-4 hover:border-[#9FB0CF] transition-colors"
          >
            <img
              src={m.image}
              alt=""
              width={48}
              height={48}
              loading="lazy"
              decoding="async"
              className="hidden sm:block w-12 h-12 object-contain flex-none"
            />
            <span className="flex-1 min-w-0 text-[15px] sm:text-base font-semibold text-[#0A0F1E] leading-snug">
              {modelLabel(m)} {suffix}
            </span>
            <span className="text-sm text-slate-600 whitespace-nowrap">
              dès <b className="text-[#0A0F1E]">{fromPrice(m.minPrice)}</b>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** JSON-LD ItemList des modèles listés (mêmes liens que la grille visible). */
export function modelItemListLd(models: HomeModel[], baseUrl: string, name: string) {
  return {
    '@type': 'ItemList',
    name,
    numberOfItems: models.length,
    itemListElement: models.map((m, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: `${modelLabel(m)} reconditionné`,
      url: `${baseUrl}${m.href}`,
    })),
  };
}
