import { describe, it, expect } from 'vitest';
import type { OrderItem } from './orders-manager-types';
import {
  categorieDeCommande,
  categoriesCommandees,
  correspondAuFournisseur,
  libelleDeMois,
  moisDeCommande,
  moisDeCommandeConnus,
  totalDe
} from './orders-filters';

function commande(order: Partial<OrderItem['order']> = {}, categoryLabel: string | null = 'Cordages'): OrderItem {
  return {
    order: {
      id: 1,
      seasonId: '26-27',
      memberId: 10,
      productId: 100,
      quantity: 1,
      totalAmount: 1500,
      paymentMethod: 'virement',
      status: 'delivered',
      awaitingPaymentSince: null,
      deliveredAt: '2026-11-13',
      ledgerEntryId: null,
      createdAt: '2026-10-30',
      ...order
    },
    product: { id: 100, name: 'Pose BG65', price: 1500, stock: 0, active: true, category: '', categoryLabel }
  };
}

describe('critères de contrôle des commandes', () => {
  it('range une commande dans le mois où elle a été passée, quel que soit son statut', () => {
    expect(moisDeCommande(commande({ createdAt: '2026-11-13T10:00:00' }))).toBe('2026-11');
    expect(moisDeCommande(commande({ createdAt: '2026-11-20T10:00:00', deliveredAt: null, status: 'paid' }))).toBe('2026-11');
    expect(moisDeCommande(commande({ createdAt: 'pas une date' }))).toBeNull();
  });

  it('propose les mois de commande du plus récent au plus ancien, en toutes lettres', () => {
    const mois = moisDeCommandeConnus([
      commande({ createdAt: '2026-10-02T10:00:00' }),
      commande({ createdAt: '2026-11-20T10:00:00', status: 'awaiting_payment' }),
      commande({ createdAt: '2026-11-13T10:00:00' })
    ]);
    expect(mois).toEqual([
      { value: '2026-11', label: 'novembre 2026' },
      { value: '2026-10', label: 'octobre 2026' }
    ]);
    expect(libelleDeMois('2027-01')).toBe('janvier 2027');
  });

  it('liste les catégories commandées, sans doublon ni article sans catégorie', () => {
    const items = [commande(), commande({}, 'Volants'), commande(), commande({}, null)];
    expect(categoriesCommandees(items)).toEqual([
      { value: 'Cordages', label: 'Cordages' },
      { value: 'Volants', label: 'Volants' }
    ]);
    expect(categorieDeCommande(commande({}, null))).toBeNull();
  });

  it('additionne les commandes, les articles et le montant', () => {
    expect(totalDe([commande(), commande({ quantity: 2, totalAmount: 3000 })])).toEqual({
      commandes: 2,
      articles: 3,
      cents: 4500
    });
    expect(totalDe([])).toEqual({ commandes: 0, articles: 0, cents: 0 });
  });
});

describe('correspondAuFournisseur', () => {
  it("« à régler » garde les commandes validées pas encore pointées, et elles seules", () => {
    expect(correspondAuFournisseur(commande({ status: 'delivered' }), 'a-regler')).toBe(true);
    expect(correspondAuFournisseur(commande({ status: 'awaiting_payment' }), 'a-regler')).toBe(true);
    expect(correspondAuFournisseur(commande({ status: 'delivered', supplierSettledAt: '2026-11-30' }), 'a-regler')).toBe(false);
    // Une demande refusée n'a rien coûté au fournisseur : elle n'est pas « à régler ».
    expect(correspondAuFournisseur(commande({ status: 'rejected' }), 'a-regler')).toBe(false);
  });

  it('« réglées » garde les lignes pointées ; sans filtre, tout passe', () => {
    expect(correspondAuFournisseur(commande({ status: 'delivered', supplierSettledAt: '2026-11-30' }), 'regle')).toBe(true);
    expect(correspondAuFournisseur(commande({ status: 'delivered' }), 'regle')).toBe(false);
    expect(correspondAuFournisseur(commande({ status: 'created' }), '')).toBe(true);
  });
});
