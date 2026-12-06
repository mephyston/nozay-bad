import { describe, it, expect, beforeEach } from 'vitest';
import { eq } from 'drizzle-orm';
import { setupMockDb } from '@nba/db/test-utils';
import { settleOrderSupplier } from './handler';
import { ordersTable, productsTable, productCategoriesTable } from '../shared/schema';
import { seasonsTable } from '@nba/accounting/schema';
import { OrderInvalidOrProcessedError, OrderNotFoundError } from '../shared/errors';
import type { OrderStatus } from '../shared/order';
import { insertMemberFixture } from '@nba/members/test-fixtures';

describe('settleOrderSupplier (pointage du relevé fournisseur)', () => {
  let db: any;
  let seasonId: number;
  let memberId: number;
  let paymentMethodId: number;
  let productId: number;
  const aujourdhui = () => new Date().toISOString().split('T')[0];

  async function seedOrder(status: OrderStatus, supplierSettledAt: string | null = null) {
    return db.insert(ordersTable).values({
      seasonId, memberId, productId, quantity: 1, totalAmountCents: 2100, paymentMethodId,
      status, supplierSettledAt, createdAt: new Date()
    }).returning().get();
  }
  const relire = (id: number) => db.select().from(ordersTable).where(eq(ordersTable.id, id)).get();

  beforeEach(async () => {
    const mock = await setupMockDb();
    db = mock.db;
    const season = await db.insert(seasonsTable).values({
      code: '25-26', name: 'Saison 2025-2026', startDate: '2025-09-01', endDate: '2026-08-31',
      active: true, closedAt: null, createdAt: new Date()
    }).returning().get();
    seasonId = season.id;
    const member = await insertMemberFixture(db, {
      licence: '12345678', seasonId, lastName: 'Dupont', firstName: 'Jean', gender: 'M',
      birthDate: '1990-05-15', email: 'jean.dupont@example.com', status: 'valide', type: 'senior',
      importedAt: new Date()
    });
    memberId = member.id;
    paymentMethodId = (await mock.mockD1.prepare('SELECT id FROM payment_methods').all()).results[0].id as number;
    const catId = (await mock.mockD1.prepare('SELECT id FROM categories').all()).results[0].id as number;
    const cat = await db.insert(productCategoriesTable).values({ label: 'Cordages (test)', accountingCategoryId: catId, createdAt: new Date() }).returning().get();
    const product = await db.insert(productsTable).values({
      name: 'Pose BG65', productCategoryId: cat.id, priceCents: 2100, active: true, createdAt: new Date()
    }).returning().get();
    productId = product.id;
  });

  it("pointe d'un coup les lignes du relevé, datées du jour, sans toucher à leur statut", async () => {
    const livree = await seedOrder('delivered');
    const payee = await seedOrder('paid');
    // Cordée mais pas encore réglée par l'adhérent : le cordeur la facture quand même.
    const enAttente = await seedOrder('awaiting_payment');

    const res = await settleOrderSupplier(db, { orderIds: [livree.id, payee.id, enAttente.id], settled: true });

    expect(res).toEqual({ updated: 3, supplierSettledAt: aujourdhui() });
    for (const o of [livree, payee, enAttente]) {
      const lu = await relire(o.id);
      expect(lu.supplierSettledAt).toBe(aujourdhui());
      expect(lu.status).toBe(o.status);
    }
  });

  it('garde la date d’une ligne déjà pointée : elle dit quand le fournisseur a été réglé', async () => {
    const dejaPointee = await seedOrder('delivered', '2026-10-31');
    const nouvelle = await seedOrder('delivered');

    const res = await settleOrderSupplier(db, { orderIds: [dejaPointee.id, nouvelle.id], settled: true });

    expect(res.updated).toBe(1);
    expect((await relire(dejaPointee.id)).supplierSettledAt).toBe('2026-10-31');
  });

  it('retire le pointage, quel que soit le statut', async () => {
    const pointee = await seedOrder('delivered', '2026-10-31');
    const res = await settleOrderSupplier(db, { orderIds: [pointee.id], settled: false });
    expect(res).toEqual({ updated: 1, supplierSettledAt: null });
    expect((await relire(pointee.id)).supplierSettledAt).toBeNull();
  });

  const nonPointables: OrderStatus[] = ['created', 'rejected', 'cancelled'];
  for (const status of nonPointables) {
    it(`refuse tout le lot dès qu'une commande est au statut ${status}`, async () => {
      const livree = await seedOrder('delivered');
      const intruse = await seedOrder(status);

      await expect(settleOrderSupplier(db, { orderIds: [livree.id, intruse.id], settled: true }))
        .rejects.toThrowError(OrderInvalidOrProcessedError);
      expect((await relire(livree.id)).supplierSettledAt).toBeNull();
    });
  }

  it('refuse un lot qui nomme une commande inconnue', async () => {
    const livree = await seedOrder('delivered');
    await expect(settleOrderSupplier(db, { orderIds: [livree.id, 9999], settled: true }))
      .rejects.toThrowError(OrderNotFoundError);
    expect((await relire(livree.id)).supplierSettledAt).toBeNull();
  });

  it('tient un relevé plus long que la limite de variables de D1', async () => {
    const ids: number[] = [];
    for (let i = 0; i < 120; i++) ids.push((await seedOrder('delivered')).id);
    const res = await settleOrderSupplier(db, { orderIds: ids, settled: true });
    expect(res.updated).toBe(120);
  });
});
