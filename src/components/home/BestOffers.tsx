'use client';

// « Les plus demandés » — refonte v4 (maquettes Main.dc.html / Accueil-ordi.dc.html).
//
// Source de données INCHANGÉE : GET /api/products?limit=all&fields=card (même
// requête qu'avant). Seul le rendu change : cartes propres « marque, modèle,
// dès X € », sans prix barré, sans étoiles, sans compteur d'avis.
//
// Le chargement est mutualisé (une seule requête par page) via useHomeModels(),
// réutilisé par PetitsPrix (« Moins de 300 € ») et par le héros (prix « dès »
// de l'iPhone 13).

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { onImageErrorToPlaceholder } from '@/lib/productImage';
import { formatEur } from '@/lib/price';
import { buildModels, pickMostWanted, type ApiProduct, type HomeModel } from '@/lib/homeModels';

// Types et logique de construction déplacés dans lib/homeModels.ts (partagés
// avec le rendu serveur). Ré-exportés ici pour les imports existants.
export { prettyModelName } from '@/lib/homeModels';
export type { HomeModel } from '@/lib/homeModels';

// ── Chargement mutualisé ───────────────────────────────────────────────────
let modelsPromise: Promise<HomeModel[]> | null = null;

export function loadHomeModels(): Promise<HomeModel[]> {
  if (!modelsPromise) {
    modelsPromise = fetch('/api/products?limit=all&fields=card')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data) => buildModels((data?.products || []) as ApiProduct[]))
      .catch((err) => {
        console.error('Error fetching home products:', err);
        modelsPromise = null; // nouvel essai possible au prochain montage
        return [] as HomeModel[];
      });
  }
  return modelsPromise;
}

// `initial` = modèles calculés CÔTÉ SERVEUR (page.tsx → getStorefrontModels) :
// les cartes et leurs liens sont dans le HTML initial et le navigateur ne
// télécharge plus le catalogue complet. Sans données serveur (DB injoignable
// au rendu → initial undefined), on retombe sur le chargement client d'avant.
export function useHomeModels(initial?: HomeModel[]): { models: HomeModel[]; loading: boolean } {
  const seeded = initial !== undefined;
  const [state, setState] = useState<{ models: HomeModel[]; loading: boolean }>(
    seeded ? { models: initial as HomeModel[], loading: false } : { models: [], loading: true },
  );
  useEffect(() => {
    if (seeded) return;
    let alive = true;
    loadHomeModels().then((models) => {
      if (alive) setState({ models, loading: false });
    });
    return () => {
      alive = false;
    };
  }, [seeded]);
  return state;
}

/** « 289 € » (entier) ou « 289,90 € » — jamais d'arrondi vers le haut d'un prix « dès ». */
export function formatFromPrice(n: number): string {
  return (Number.isInteger(n) ? formatEur(n) : formatEur(n, { decimals: 2 })) ?? '';
}

// ── Carte produit partagée (accueil) ───────────────────────────────────────
export function HomeProductCard({ m, compact = false, className = '' }: { m: HomeModel; compact?: boolean; className?: string }) {
  return (
    <Link
      href={m.href}
      data-umami-event="accueil-produit"
      data-umami-event-section={compact ? 'moins-300' : 'plus-demandes'}
      data-umami-event-modele={m.model}
      className={`group flex flex-col bg-white border border-[#E7E9EF] rounded-[18px] md:rounded-[20px] overflow-hidden text-[#0A0F1E] shadow-[0_10px_24px_-18px_rgba(11,20,55,.45)] md:shadow-[0_14px_30px_-22px_rgba(11,20,55,.5)] transition-shadow hover:shadow-[0_18px_36px_-20px_rgba(11,20,55,.5)] ${className}`}
    >
      <div
        className={`flex items-center justify-center ${compact ? 'h-[132px] p-3.5' : 'h-[150px] p-3.5 md:h-[220px] md:p-5'}`}
        style={{ background: 'radial-gradient(90% 80% at 50% 30%,#FFFFFF 0%,#EEF2F9 60%,#E3E9F4 100%)' }}
      >
        <img
          src={m.image}
          alt={`${m.model} reconditionné`}
          onError={onImageErrorToPlaceholder(`${m.brand} ${m.model}`)}
          loading="lazy"
          decoding="async"
          className={`max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.04] ${compact ? 'max-h-[108px]' : 'max-h-[122px] md:max-h-[180px]'}`}
          style={{ filter: 'drop-shadow(0 10px 12px rgba(11,20,55,.18))' }}
        />
      </div>
      <div className={`flex flex-col gap-0.5 ${compact ? 'px-3 pt-3 pb-3.5' : 'px-3 pt-3 pb-3.5 md:px-[18px] md:pt-4 md:pb-[18px]'}`}>
        <span className="text-[13px] md:text-xs font-bold tracking-[.08em] uppercase text-[#5B6478]">{m.brand}</span>
        <span className="text-[15px] md:text-[17px] font-bold leading-snug">{m.model}</span>
        <span className="mt-1.5 md:mt-2 text-[15px] md:text-base font-semibold">
          dès <b className="text-lg md:text-xl font-extrabold">{formatFromPrice(m.minPrice)}</b>
        </span>
      </div>
    </Link>
  );
}

export function ProductCardSkeleton({ className = '' }: { className?: string }) {
  return (
    <div className={`rounded-[18px] md:rounded-[20px] border border-[#E7E9EF] bg-white overflow-hidden animate-pulse ${className}`} aria-hidden="true">
      <div className="h-[150px] md:h-[220px] bg-[#EEF2F9]" />
      <div className="p-3 md:p-4 flex flex-col gap-2">
        <div className="h-3 w-12 rounded bg-[#E7E9EF]" />
        <div className="h-4 w-24 rounded bg-[#E7E9EF]" />
        <div className="h-4 w-16 rounded bg-[#E7E9EF]" />
      </div>
    </div>
  );
}

const BRAND_CHIPS = [
  { label: 'iPhone', href: '/products?brand=apple' },
  { label: 'Samsung', href: '/products?brands=Samsung' },
  { label: 'Google Pixel', href: '/products?brands=Google' },
  { label: 'Xiaomi', href: '/products?brands=Xiaomi' },
];

const chipClass =
  'inline-flex items-center h-11 px-5 rounded-full border border-[#DCE2EC] text-[15px] font-semibold text-[#0A0F1E] whitespace-nowrap shadow-[inset_0_1px_0_#fff,0_2px_6px_-3px_rgba(11,20,55,.18)] hover:border-[#9FB0CF] transition-colors';
const chipStyle = { background: 'linear-gradient(180deg,#fff,#F6F7FA)' };

export function BestOffers({ initialModels }: { initialModels?: HomeModel[] } = {}) {
  const { models, loading } = useHomeModels(initialModels);
  const top = pickMostWanted(models, 8);

  return (
    <section className="bg-[#F9F8F5]">
      <div className="mx-auto max-w-[1232px] px-4 pt-8 pb-9 md:pt-12 md:pb-[88px] flex flex-col gap-3.5 md:gap-7">
        <div className="flex items-center md:items-end justify-between gap-6">
          <h2 className="m-0 text-2xl md:text-[38px] font-black tracking-[-.03em] md:tracking-[-.035em] text-[#0A0F1E]">
            Les plus demandés
          </h2>
          <Link
            href="/products"
            className="md:hidden inline-flex items-center min-h-[44px] text-sm font-bold text-[#2457E6] hover:text-[#163DAA]"
          >
            Tout voir
          </Link>
          <nav aria-label="Marques" className="hidden md:flex flex-wrap justify-end gap-2.5">
            {BRAND_CHIPS.map((c) => (
              <Link key={c.label} href={c.href} className={chipClass} style={chipStyle}>
                {c.label}
              </Link>
            ))}
            <Link href="/products" className={chipClass} style={chipStyle}>
              Tout voir
            </Link>
          </nav>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-[22px]">
          {loading
            ? Array.from({ length: 8 }, (_, i) => (
                <ProductCardSkeleton key={i} className={i >= 6 ? 'hidden md:block' : ''} />
              ))
            : top.map((m, i) => (
                // Mobile : 6 cartes (maquette) ; ordinateur : 8.
                <HomeProductCard key={m.key} m={m} className={i >= 6 ? 'hidden md:flex' : ''} />
              ))}
        </div>

        {!loading && top.length === 0 && (
          <p className="text-center text-[#5B6478] py-10">
            Le catalogue est momentanément indisponible.{' '}
            <Link href="/products" className="font-bold text-[#2457E6]">Voir tous les smartphones</Link>
          </p>
        )}
      </div>
    </section>
  );
}
