import { describe, expect, it } from 'vitest';
import { allowed, homeFor, requirementFor, sanitizePermissions, type Access } from './permissions';

const owner: Access = { isOwner: true, permissions: [] };
const comptoir: Access = { isOwner: false, permissions: ['pickup'] };
const vendeur: Access = { isOwner: false, permissions: ['orders', 'pickup'] };

describe('accès employés', () => {
  it("l'administrateur ouvre tout, Équipe comprise", () => {
    expect(allowed(owner, '/admin/equipe')).toBe(true);
    expect(allowed(owner, '/api/admin/team', 'POST')).toBe(true);
  });
  it('un employé ne gère jamais l’équipe', () => {
    expect(allowed(vendeur, '/admin/equipe')).toBe(false);
    expect(allowed(vendeur, '/api/admin/team')).toBe(false);
  });
  it('comptoir : vérifier un code et marquer retirée, rien d’autre', () => {
    expect(allowed(comptoir, '/admin/verification-retrait')).toBe(true);
    expect(allowed(comptoir, '/api/admin/orders/verify-pickup-code', 'POST')).toBe(true);
    expect(allowed(comptoir, '/api/admin/orders/abc-123', 'PUT')).toBe(true);
    expect(allowed(comptoir, '/api/admin/orders/abc-123', 'GET')).toBe(false);
    expect(allowed(comptoir, '/admin/orders')).toBe(false);
    expect(allowed(comptoir, '/api/admin/orders')).toBe(false);
    expect(allowed(comptoir, '/admin')).toBe(false);
  });
  it('prix d’achat, ventes et export réservés à « finances »', () => {
    expect(allowed(vendeur, '/api/admin/orders/abc/purchase-price', 'PUT')).toBe(false);
    expect(allowed(vendeur, '/api/admin/orders/export')).toBe(false);
    expect(allowed(vendeur, '/admin/ventes')).toBe(false);
    const compta: Access = { isOwner: false, permissions: ['finances'] };
    expect(allowed(compta, '/api/admin/orders/abc/purchase-price', 'PUT')).toBe(true);
    expect(allowed(compta, '/api/admin/sales')).toBe(true);
  });
  it('les sous-routes de commande suivent « Commandes »', () => {
    expect(allowed(vendeur, '/api/admin/orders/abc/ship', 'POST')).toBe(true);
    expect(requirementFor('/api/admin/orders/export')).toEqual({ anyOf: ['finances'] });
  });
  it('chemin inconnu = administrateurs seulement', () => {
    expect(requirementFor('/admin/nouvelle-page')).toBe('owner');
    expect(requirementFor('/api/admin/truc')).toBe('owner');
  });
  it('page d’arrivée selon les accès', () => {
    expect(homeFor(comptoir)).toBe('/admin/verification-retrait');
    expect(homeFor(owner)).toBe('/admin');
    expect(homeFor({ isOwner: false, permissions: [] })).toBeNull();
  });
  it('ignore les accès inconnus', () => {
    expect(sanitizePermissions(['orders', 'hack', 'orders', 3])).toEqual(['orders']);
    expect(sanitizePermissions(null)).toEqual([]);
  });
});
