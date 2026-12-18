// Accès au back-office par employé (déc. 2026).
//
// Deux sortes de comptes :
//  - « Administrateur » (profiles.role = 'admin') : accès à tout, y compris
//    l'écran Équipe où il crée les comptes et choisit les accès. C'est Édouard
//    (et l'équipe Kota).
//  - « Employé » (profiles.role = 'staff') : ne voit que les rubriques cochées
//    pour lui (table staff_access, migration 044).
//
// Ce fichier est pur (pas d'import serveur) : il est lu par le middleware
// (Edge), par les routes API et par le menu du back-office.

export const PERMISSIONS = [
  { key: 'dashboard', label: "Aujourd'hui et Activité", help: "L'écran d'accueil du back-office et les visiteurs en direct." },
  { key: 'orders', label: 'Commandes', help: 'Voir et traiter les commandes, préparer les colis, paniers abandonnés.' },
  { key: 'pickup', label: 'Vérifier un retrait', help: 'Au comptoir : saisir le code du client et marquer la commande comme retirée.' },
  { key: 'finances', label: "Ventes, marges et prix d'achat", help: "Chiffre d'affaires, marges, export comptable, et saisie du prix d'achat réel." },
  { key: 'catalogue', label: 'Produits', help: 'Ajouter, modifier ou masquer des produits, photos, santé du flux.' },
  { key: 'prices', label: 'Prix et règles de marge', help: 'Changer les prix de vente et les règles de marge du catalogue.' },
  { key: 'clients', label: 'Clients', help: 'Fiches clients, notes, liste noire et litiges.' },
  { key: 'returns', label: 'Retours, SAV et messages', help: 'Demandes de retour et de réparation, messages envoyés depuis la page Contact.' },
  { key: 'stats', label: 'Trafic', help: 'Visites du site et parcours d’achat.' },
] as const;

export type Permission = (typeof PERMISSIONS)[number]['key'];
export const ALL_PERMISSIONS: Permission[] = PERMISSIONS.map((p) => p.key);

/** Préréglages proposés à Édouard dans l'écran Équipe. */
export const PRESETS: { key: string; label: string; perms: Permission[] }[] = [
  { key: 'comptoir', label: 'Vendeur au comptoir', perms: ['pickup', 'orders'] },
  { key: 'logistique', label: 'Préparation des commandes', perms: ['dashboard', 'orders', 'pickup', 'returns'] },
  { key: 'catalogue', label: 'Gestion du catalogue', perms: ['catalogue', 'prices'] },
];

export function sanitizePermissions(raw: unknown): Permission[] {
  if (!Array.isArray(raw)) return [];
  const set = new Set(raw.filter((x): x is Permission => typeof x === 'string' && (ALL_PERMISSIONS as string[]).includes(x)));
  return ALL_PERMISSIONS.filter((p) => set.has(p));
}

/** 'owner' = réservé aux administrateurs ; 'any' = tout compte du back-office. */
export type Requirement = { anyOf: Permission[] } | 'owner' | 'any';

interface Rule { test: (path: string, method: string) => boolean; need: Requirement }

const starts = (prefix: string) => (p: string) => p === prefix || p.startsWith(`${prefix}/`);
const ORDER_ID = /^\/api\/admin\/orders\/(?!export$|supplier-order$|test-order$|verify-pickup-code$)[^/]+$/;

// Première règle qui correspond = règle appliquée. Du plus précis au plus général.
const RULES: Rule[] = [
  // ── Pages ──
  { test: starts('/admin/equipe'), need: 'owner' },
  { test: starts('/admin/verification-retrait'), need: { anyOf: ['pickup', 'orders'] } },
  { test: starts('/admin/orders'), need: { anyOf: ['orders'] } },
  { test: starts('/admin/carts'), need: { anyOf: ['orders'] } },
  { test: starts('/admin/ventes'), need: { anyOf: ['finances'] } },
  { test: starts('/admin/stats'), need: { anyOf: ['stats'] } },
  { test: starts('/admin/activite'), need: { anyOf: ['dashboard'] } },
  { test: starts('/admin/products'), need: { anyOf: ['catalogue'] } },
  { test: starts('/admin/prix'), need: { anyOf: ['prices'] } },
  { test: starts('/admin/margins'), need: { anyOf: ['prices'] } },
  { test: starts('/admin/clients'), need: { anyOf: ['clients'] } },
  { test: starts('/admin/blocklist'), need: { anyOf: ['clients'] } },
  { test: starts('/admin/disputes'), need: { anyOf: ['clients'] } },
  { test: starts('/admin/returns'), need: { anyOf: ['returns'] } },
  { test: starts('/admin/messages'), need: { anyOf: ['returns'] } },
  { test: (p) => p === '/admin', need: { anyOf: ['dashboard'] } },

  // ── API ──
  { test: starts('/api/admin/team'), need: 'owner' },
  { test: starts('/api/admin/me'), need: 'any' },
  { test: starts('/api/admin/notifications'), need: 'any' },
  { test: starts('/api/admin/search'), need: 'any' }, // résultats filtrés dans la route
  { test: (p) => p === '/api/admin/orders/verify-pickup-code' || /^\/api\/admin\/orders\/[^/]+\/verify-pickup-code$/.test(p), need: { anyOf: ['pickup', 'orders'] } },
  // PUT d'une commande : le vendeur au comptoir peut seulement la marquer retirée (vérifié dans la route).
  { test: (p, m) => m === 'PUT' && ORDER_ID.test(p), need: { anyOf: ['orders', 'pickup'] } },
  { test: (p) => /^\/api\/admin\/orders\/[^/]+\/purchase-price$/.test(p), need: { anyOf: ['finances'] } },
  { test: starts('/api/admin/orders/export'), need: { anyOf: ['finances'] } },
  { test: starts('/api/admin/orders'), need: { anyOf: ['orders'] } },
  { test: starts('/api/admin/carts'), need: { anyOf: ['orders'] } },
  { test: starts('/api/admin/sales'), need: { anyOf: ['finances'] } },
  { test: starts('/api/admin/margins/stats'), need: { anyOf: ['finances', 'prices'] } },
  { test: starts('/api/admin/margins'), need: { anyOf: ['prices'] } },
  { test: starts('/api/admin/prix'), need: { anyOf: ['prices'] } },
  { test: starts('/api/admin/today'), need: { anyOf: ['dashboard'] } },
  { test: starts('/api/admin/live'), need: { anyOf: ['dashboard'] } },
  { test: starts('/api/admin/stats'), need: { anyOf: ['stats'] } },
  { test: starts('/api/admin/umami'), need: { anyOf: ['stats'] } },
  { test: starts('/api/admin/products'), need: { anyOf: ['catalogue'] } },
  { test: starts('/api/admin/supplier-sync'), need: { anyOf: ['catalogue'] } },
  { test: starts('/api/admin/upload'), need: { anyOf: ['catalogue', 'orders'] } },
  { test: starts('/api/admin/clients'), need: { anyOf: ['clients'] } },
  { test: starts('/api/admin/blocklist'), need: { anyOf: ['clients'] } },
  { test: starts('/api/admin/disputes'), need: { anyOf: ['clients'] } },
  { test: starts('/api/admin/returns'), need: { anyOf: ['returns'] } },
  { test: starts('/api/admin/messages'), need: { anyOf: ['returns'] } },
];

/** Ce qu'il faut pour ouvrir ce chemin. Tout chemin inconnu est réservé aux administrateurs. */
export function requirementFor(path: string, method = 'GET'): Requirement {
  const p = path.length > 1 ? path.replace(/\/+$/, '') : path;
  for (const r of RULES) if (r.test(p, method.toUpperCase())) return r.need;
  return 'owner';
}

export interface Access { isOwner: boolean; permissions: Permission[] }

export function can(access: Access, perm: Permission): boolean {
  return access.isOwner || access.permissions.includes(perm);
}

export function allowed(access: Access, path: string, method = 'GET'): boolean {
  if (access.isOwner) return true;
  const need = requirementFor(path, method);
  if (need === 'any') return true;
  if (need === 'owner') return false;
  return need.anyOf.some((p) => access.permissions.includes(p));
}

/** Première page qu'un employé a le droit d'ouvrir (pour l'y envoyer). */
export function homeFor(access: Access): string | null {
  const order: [Permission, string][] = [
    ['dashboard', '/admin'], ['orders', '/admin/orders'], ['pickup', '/admin/verification-retrait'],
    ['finances', '/admin/ventes'], ['catalogue', '/admin/products'], ['prices', '/admin/prix'],
    ['clients', '/admin/clients'], ['returns', '/admin/returns'], ['stats', '/admin/stats'],
  ];
  if (access.isOwner) return '/admin';
  for (const [perm, href] of order) if (access.permissions.includes(perm)) return href;
  return null;
}
