// Prix d'achat réel saisi par Édouard sur chaque vente (déc. 2026).
//
// Pourquoi : la marge était calculée avec le prix du produit annoncé (grade A
// du flux fournisseur, ou prix de vente recopié au checkout). En vrai, Édouard
// achète souvent un autre appareil (un grade B qu'il remet en état, par ex.) et
// gagne ~150 € de plus. Les marges affichées étaient donc fausses, souvent
// négatives.
//
// Règle : la marge d'une vente = prix de vente − prix d'achat RÉEL saisi.
// Une vente sans prix saisi n'a pas de marge et n'entre dans aucune statistique
// de marge (accueil, Ventes et marge, Marges, e-mail du soir). Le prix
// fournisseur actuel n'est plus qu'une indication affichée à côté du champ.
//
// Colonnes : order_items.purchase_price_real / purchase_price_set_at /
// purchase_price_set_by (migration 044). Tant que la migration n'est pas
// appliquée, tout le code tourne comme avant sans planter : `available: false`.

import type { VariantKeys } from './orderMargin';

export interface RealMarginLine {
  quantity: number;
  /** Prix de vente unitaire (price_at_purchase). */
  price: number;
  /** Prix d'achat réel unitaire saisi, ou null. */
  realCost: number | null;
  /** Prix fournisseur actuel de la variante, pour l'indication. */
  indicativeCost?: number | null;
}

export interface RealMargin {
  /** Marge en euros, seulement si TOUTES les lignes ont un prix d'achat saisi. */
  amount: number | null;
  /** Marge / CA de la commande (remise déduite), en %. */
  pct: number | null;
  /** 'ok' = complète, 'missing' = au moins un prix à saisir, 'unavailable' = migration absente. */
  status: 'ok' | 'missing' | 'unavailable';
  /** Nombre de lignes sans prix d'achat. */
  missing: number;
  /** Somme des prix d'achat saisis (toutes lignes, quantité comprise). */
  cost: number | null;
  /** Coût indicatif (prix fournisseur actuel) des lignes, si connu pour toutes. */
  indicativeCost: number | null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Marge réelle d'une commande. `discount` (parrainage…) est déduite du CA et
 * donc de la marge. `available` = la colonne existe en base.
 */
export function realOrderMargin(lines: RealMarginLine[], discount = 0, available = true): RealMargin {
  let revenue = 0, cost = 0, missing = 0, indicative = 0, indicativeKnown = true;
  for (const l of lines) {
    const qty = l.quantity || 1;
    revenue += l.price * qty;
    if (l.realCost == null || !Number.isFinite(l.realCost)) missing += 1;
    else cost += l.realCost * qty;
    if (l.indicativeCost == null) indicativeKnown = false;
    else indicative += l.indicativeCost * qty;
  }
  const indicativeCost = lines.length && indicativeKnown ? round2(indicative) : null;
  if (!available) return { amount: null, pct: null, status: 'unavailable', missing: lines.length, cost: null, indicativeCost };
  if (lines.length === 0 || missing > 0) {
    return { amount: null, pct: null, status: 'missing', missing, cost: missing < lines.length ? round2(cost) : null, indicativeCost };
  }
  const net = revenue - Math.max(0, discount);
  const amount = net - cost;
  return {
    amount: round2(amount),
    pct: net > 0 ? Math.round((amount / net) * 1000) / 10 : null,
    status: 'ok',
    missing: 0,
    cost: round2(cost),
    indicativeCost,
  };
}

/** Valide un prix saisi (euros, virgule acceptée). null = effacer. */
export function parsePurchasePrice(raw: unknown): { ok: true; value: number | null } | { ok: false; error: string } {
  if (raw === null || raw === undefined || raw === '') return { ok: true, value: null };
  const n = typeof raw === 'number' ? raw : Number(String(raw).replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(n)) return { ok: false, error: 'Prix d’achat invalide.' };
  if (n < 0) return { ok: false, error: 'Le prix d’achat ne peut pas être négatif.' };
  if (n > 20000) return { ok: false, error: 'Prix d’achat trop élevé (plus de 20 000 €).' };
  return { ok: true, value: round2(n) };
}

export interface RealCostRow { id: string; order_id: string; purchase_price_real: number | string | null; purchase_price_set_at?: string | null }

/**
 * Charge les prix d'achat réels des lignes des commandes données.
 * Ne plante jamais : si la colonne n'existe pas encore → available = false.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function loadRealCosts(db: any, orderIds: string[]): Promise<{ available: boolean; byItem: Map<string, number | null>; setAtByItem: Map<string, string | null> }> {
  const byItem = new Map<string, number | null>();
  const setAtByItem = new Map<string, string | null>();
  const ids = Array.from(new Set(orderIds.filter(Boolean)));
  for (let i = 0; i < ids.length; i += 150) {
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db
        .from('order_items')
        .select('id, order_id, purchase_price_real, purchase_price_set_at')
        .in('order_id', ids.slice(i, i + 150))
        .order('id')
        .range(from, from + 999);
      if (error) return { available: false, byItem: new Map(), setAtByItem: new Map() };
      for (const r of (data ?? []) as RealCostRow[]) {
        byItem.set(r.id, r.purchase_price_real == null ? null : Number(r.purchase_price_real));
        setAtByItem.set(r.id, r.purchase_price_set_at ?? null);
      }
      if (!data || data.length < 1000) break;
    }
  }
  return { available: true, byItem, setAtByItem };
}

/** Vrai si la colonne existe (migration 044 appliquée). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function purchasePriceColumnReady(db: any): Promise<boolean> {
  const { error } = await db.from('order_items').select('purchase_price_real').limit(1);
  return !error;
}

export type { VariantKeys };
