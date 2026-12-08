// Frais de livraison — UNE option payante.
// Prix configurable via NEXT_PUBLIC_SHIPPING_FEE_EUR (dispo client + serveur).
// Défaut 9,90 € pour couvrir le coût réel du bordereau (~9,88 €).

export const SHIPPING_FEE_EUR: number =
  Number(process.env.NEXT_PUBLIC_SHIPPING_FEE_EUR) > 0
    ? Number(process.env.NEXT_PUBLIC_SHIPPING_FEE_EUR)
    : 9.9;

export const SHIPPING_LABEL = 'Livraison à domicile';
export const SHIPPING_SUBLABEL = 'Livraison sous 5 à 10 jours ouvrés, avec suivi';

// Retrait en boutique — gratuit, alternative à la livraison à domicile.
// Adresse identique à celle de l'expéditeur Boxtal / pied de facture (lib/boxtal.ts,
// api/checkout/route.ts) : source unique ici pour le checkout, l'admin et les emails.
export type DeliveryMethod = 'home' | 'pickup';

export const PICKUP_LABEL = 'Retrait en boutique — Angers';
export const PICKUP_SUBLABEL = 'Vous recevrez un email dès que votre commande est prête';
export const PICKUP_STORE_NAME = 'TEL & CASH — PC Angers';
export const PICKUP_STORE_ADDRESS_LINE1 = '10 rue Saint-Étienne';
export const PICKUP_STORE_ADDRESS_LINE2 = '49100 Angers';
export const PICKUP_STORE_PHONE = '02 85 35 95 32';
// ── Horaires de la boutique — SOURCE UNIQUE ─────────────────────────────────
// Toutes les mentions d'horaires du site (pied de page, accueil, FAQ, contact,
// pages locales, JSON-LD MobilePhoneStore) dérivent de ces constantes.
//
// ⚠️ À CONFIRMER AVEC ÉDOUARD (07/12/2026) : la fiche Google publique indique
// « lundi fermé » et une pause de 13h à 14h du mardi au vendredi, alors que le
// site affiche « lundi-samedi 10h-19h ». Valeurs NON modifiées tant que ce
// n'est pas confirmé : il suffira alors de changer les constantes ci-dessous.
export const STORE_OPENING_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
export const STORE_OPENS = '10:00';
export const STORE_CLOSES = '19:00';
/** « du lundi au samedi de 10h à 19h » (phrase). */
export const STORE_HOURS_SENTENCE = 'du lundi au samedi de 10h à 19h';
/** « 10h - 19h » (plage seule). */
export const STORE_HOURS_RANGE = '10h - 19h';
/** « Lundi-Samedi, 10h - 19h » (sans la mention du dimanche). */
export const STORE_HOURS_DAYS_RANGE = `Lundi-Samedi, ${STORE_HOURS_RANGE}`;
export const PICKUP_STORE_HOURS = `${STORE_HOURS_DAYS_RANGE} (fermé le dimanche)`;

// Texte de délai de livraison — SOURCE UNIQUE, à réutiliser partout (hero, fiches,
// checkout, emails, FAQ). On ne promet plus de délai express / 24h / lendemain.
export const SHIPPING_DELAY_LABEL = 'Livraison sous 5 à 10 jours ouvrés';
// Variante courte pour les puces/badges étroits.
export const SHIPPING_DELAY_SHORT = 'Livraison 5 à 10 j ouvrés';

// Montant formaté FR (ex. « 9,90 € »).
export function formatShippingFee(n: number = SHIPPING_FEE_EUR): string {
  return `${n.toFixed(2).replace('.', ',')} €`;
}

// ── Helpers d'affichage (refonte v4 — panier) ────────────────────────────────
// Purement textuels : ne changent ni les prix ni la logique de livraison.
// Horaires du magasin en version courte (radios du panier, badges).
export const PICKUP_STORE_HOURS_SHORT = 'lun.–sam. 10h–19h';
/** « du lundi au samedi, 10h–19h » (puces de l'accueil). */
export const STORE_HOURS_SENTENCE_SHORT = 'du lundi au samedi, 10h–19h';

// Fenêtre de livraison à domicile, sans le mot « Livraison » (à composer :
// « Reçu sous 5 à 10 jours ouvrés »). Même délai que SHIPPING_DELAY_LABEL.
export function deliveryWindowLabel(): string {
  return '5 à 10 jours ouvrés';
}

// ── Vente sur commande (stock boutique = 0) ─────────────────────────────────
// La majorité du catalogue est vendue sur commande : le téléphone n'est pas en
// magasin mais la commande est acceptée et expédiée dès réception (délai client
// affiché : SHIPPING_DELAY_LABEL). Pour Google Merchant Center, ces articles
// sont déclarés « backorder » avec une date de disponibilité (obligatoire) =
// aujourd'hui + SELL_TO_ORDER_AVAILABLE_DAYS jours calendaires.
// 7 jours ≈ 5 jours ouvrés (borne basse du délai affiché) — À CONFIRMER avec
// Édouard (délai réel fournisseur → boutique).
export const SELL_TO_ORDER_AVAILABLE_DAYS = 7;

/** Date ISO 8601 (Merchant Center) : aujourd'hui + n jours, 11:00 UTC (pas de décalage été/hiver à gérer). */
export function sellToOrderAvailabilityDate(now: Date = new Date(), days = SELL_TO_ORDER_AVAILABLE_DAYS): string {
  const d = new Date(now.getTime() + days * 86400000);
  return `${d.toISOString().slice(0, 10)}T11:00+0000`;
}

/** Disponibilité Merchant d'un SKU vendable : en stock boutique ou sur commande. */
export function merchantAvailability(stock: unknown): 'in_stock' | 'backorder' {
  return Number(stock) > 0 ? 'in_stock' : 'backorder';
}
