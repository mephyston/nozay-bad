import { describe, it, expect } from 'vitest';
import type { OrderItem } from './orders-manager-types';
import {
  categorieDeCommande,
  categoriesCommandees,
  libelleDeMois,
  moisDeRemise,
  moisDeRemiseConnus,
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
  it('range une commande dans le mois de sa remise, pas de sa création', () => {
    expect(moisDeRemise(commande())).toBe('2026-11');
    expect(moisDeRemise(commande({ deliveredAt: null, status: 'paid' }))).toBeNull();
  });

  it('propose les mois de remise du plus récent au plus ancien, en toutes lettres', () => {
    const mois = moisDeRemiseConnus([
      commande({ deliveredAt: '2026-10-02' }),
      commande({ deliveredAt: '2026-11-20' }),
      commande({ deliveredAt: '2026-11-13' }),
      commande({ deliveredAt: null })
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
