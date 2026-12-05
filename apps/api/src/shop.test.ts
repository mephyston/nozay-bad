import { ledgerEntriesTable } from '@nba/accounting/schema';
import { describe, it, expect } from 'vitest';
import { Hono } from 'hono';
import { shopRouter } from '@nba/shop-api';
import { setupMockDb } from '@nba/db/test-utils';
import { productsTable } from '../../../libs/domains/shop/shared/schema';

import { eq, sql } from 'drizzle-orm';
import { AppError } from '@nba/db';
import { insertMemberFixture } from '@nba/members/test-fixtures';

const app = new Hono<{ Bindings: { DB: any } }>();
app.onError((err, c) => {
  if (err instanceof AppError) {
    return c.json({ success: false, error: err.message }, err.status as any);
  }
  return c.json({ success: false, error: err.message }, 500);
});
app.route('/shop', shopRouter);

describe('Products API Endpoints', () => {
  it('supports product CRUD operations', async () => {
    const { mockD1, db } = await setupMockDb();

    const boutiqueCat = await db.get(sql`
      INSERT INTO categories (admin_label, adherent_label, created_at)
      VALUES ('Boutique', 'Boutique', strftime('%s', 'now'))
      RETURNING id
    `) as { id: number };

    const productCat = await db.get(sql`
      INSERT INTO product_categories (label, accounting_category_id, created_at)
      VALUES ('Cordages (test)', ${boutiqueCat.id}, strftime('%s', 'now'))
      RETURNING id
    `) as { id: number };

    // 1. Create a product (POST /shop/products)
    const createRes = await app.request('http://localhost/shop/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Yonex BG65', productCategoryId: productCat.id, priceCents: 1200, stock: 5 })
    }, { DB: mockD1 as any });

    expect(createRes.status).toBe(200);
    const createJson = await createRes.json() as any;
    expect(createJson.success).toBe(true);
    expect(createJson.data.name).toBe('Yonex BG65');
    expect(createJson.data.priceCents).toBe(1200);
    expect(createJson.data.stock).toBe(5);
    expect(createJson.data.active).toBe(true);
    expect(createJson.data.id).toBeDefined();

    const productId = createJson.data.id;

    // 2. Read products (GET /shop/products)
    const listRes = await app.request('http://localhost/shop/products', undefined, { DB: mockD1 as any });
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json() as any;
    expect(listJson.success).toBe(true);
    expect(listJson.data).toHaveLength(1);
    expect(listJson.data[0].name).toBe('Yonex BG65');

    // 3. Update a product (PUT /shop/products/:id)
    const updateRes = await app.request(`http://localhost/shop/products/${productId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Yonex BG65 Updated', priceCents: 1500, stock: 10, active: false })
    }, { DB: mockD1 as any });

    expect(updateRes.status).toBe(200);
    const updateJson = await updateRes.json() as any;
    expect(updateJson.success).toBe(true);
    expect(updateJson.data.name).toBe('Yonex BG65 Updated');
    expect(updateJson.data.priceCents).toBe(1500);
    expect(updateJson.data.stock).toBe(10);
    expect(updateJson.data.active).toBe(false);

    // Verify it is updated in DB listing
    const verifyRes = await app.request('http://localhost/shop/products?active=false', undefined, { DB: mockD1 as any });
    const verifyJson = await verifyRes.json() as any;
    expect(verifyJson.data).toHaveLength(1);
    expect(verifyJson.data[0].name).toBe('Yonex BG65 Updated');
  });

  it('validates invalid inputs for product creation and updates', async () => {
    const { mockD1 } = await setupMockDb();

    // POST with missing name and invalid category
    const createRes = await app.request('http://localhost/shop/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category: 'invalid-cat', price: -5, stock: -1 })
    }, { DB: mockD1 as any });
    expect(createRes.status).toBe(400);
    const json = await createRes.json() as any;
    expect(json.success).toBe(false);
    expect(json.error).toContain('Validation failed');

    // PUT with invalid fields
    const updateRes = await app.request('http://localhost/shop/products/1', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ priceCents: -10 })
    }, { DB: mockD1 as any });
    expect(updateRes.status).toBe(400);
    const updateJson = await updateRes.json() as any;
    expect(updateJson.success).toBe(false);
    expect(updateJson.error).toContain('Validation failed');
  });
});

describe('Orders API Endpoints', () => {
  it('walks an order from creation to payment and books the revenue', async () => {
    const { mockD1, db } = await setupMockDb();

    // Insert a season
    await db.run(sql`
      INSERT OR IGNORE INTO seasons (id, code, name, start_date, end_date, active, created_at)
      VALUES (1, '25-26', 'Saison 2025-2026', '2025-09-01', '2026-08-31', 1, strftime('%s', 'now'))
    `);

    // Insert a Boutique category
    const boutiqueCat = await db.get(sql`
      INSERT INTO categories (admin_label, adherent_label, created_at)
      VALUES ('Boutique', 'Boutique', strftime('%s', 'now'))
      RETURNING id
    `) as { id: number };

    // Insert a member
    await insertMemberFixture(db, {
      id: 1, licence: '123456', seasonId: 1,
      lastName: 'Dupont', firstName: 'Jean', gender: 'M', birthDate: '1990-01-01',
      status: 'valide', type: 'senior',
      amountDueCents: 0, amountReceivedCents: 0, amountRemainingCents: 0
    });

    // Insert a product category
    const productCat = await db.get(sql`
      INSERT INTO product_categories (label, accounting_category_id, created_at)
      VALUES ('Volants (test)', ${boutiqueCat.id}, strftime('%s', 'now'))
      RETURNING id
    `) as { id: number };

    // Insert product (trackStock activé : la validation doit décrémenter le stock)
    await db.insert(productsTable).values({ id: 1, name: 'Yonex BG65', productCategoryId: productCat.id, priceCents: 1200, stock: 5, trackStock: true, active: true, createdAt: new Date() }).run();

    const pmRes = await mockD1.prepare('SELECT code FROM payment_methods').all();
    const paymentMethodCode = pmRes.results[0].code as string;

    // 1. Create order
    const createRes = await app.request('http://localhost/shop/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seasonId: 1, memberId: 1, productId: 1, quantity: 2, paymentMethod: paymentMethodCode })
    }, { DB: mockD1 as any });

    expect(createRes.status).toBe(200);
    const orderJson = await createRes.json() as any;
    expect(orderJson.success).toBe(true);

    expect(orderJson.data.status).toBe('created');

    // 2. Validate order : réserve le stock, sans toucher à la comptabilité
    const validateRes = await app.request(`http://localhost/shop/orders/${orderJson.data.id}/validate`, {
      method: 'POST'
    }, { DB: mockD1 as any });

    expect(validateRes.status).toBe(200);
    const validateJson = await validateRes.json() as any;
    expect(validateJson.data.status).toBe('awaiting_payment');
    expect(validateJson.data.awaitingPaymentSince).toBeTruthy();

    const afterValidation = await db.select().from(productsTable).where(eq(productsTable.id, 1)).get();
    expect(afterValidation!.stock).toBe(3);
    expect(await db.select().from(ledgerEntriesTable).all()).toHaveLength(0);

    // 3. Pay order : c'est ici que la recette entre en comptabilité
    const payRes = await app.request(`http://localhost/shop/orders/${orderJson.data.id}/pay`, {
      method: 'POST'
    }, { DB: mockD1 as any });

    expect(payRes.status).toBe(200);
    const payJson = await payRes.json() as any;
    expect(payJson.success).toBe(true);
    expect(payJson.data.status).toBe('paid');

    // L'encaissement ne retouche pas au stock, déjà décrémenté à la validation.
    const prod = await db.select().from(productsTable).where(eq(productsTable.id, 1)).get();
    expect(prod!.stock).toBe(3);

    // Verify ledger entry created
    const ledgerEntries = await db.select().from(ledgerEntriesTable).all();
    expect(ledgerEntries.length).toBeGreaterThan(0);

    // 4. Read orders (GET /shop/orders)
    const getRes = await app.request('http://localhost/shop/orders', undefined, { DB: mockD1 as any });
    expect(getRes.status).toBe(200);
    const getJson = await getRes.json() as any;
    expect(getJson.success).toBe(true);
    expect(getJson.data).toHaveLength(1);
    expect(getJson.data[0].order.id).toBe(orderJson.data.id);
    expect(getJson.data[0].member.lastName).toBe('Dupont');
    expect(getJson.data[0].product.name).toBe('Yonex BG65');
    // La famille de l'article : l'écran des commandes filtre par catégorie.
    expect(getJson.data[0].product.categoryLabel).toBe('Volants (test)');
  });

  it('supports rejecting an order', async () => {
    const { mockD1, db } = await setupMockDb();

    // Insert season, member, product
    await db.run(sql`
      INSERT OR IGNORE INTO seasons (id, code, name, start_date, end_date, active, created_at)
      VALUES (1, '25-26', 'Saison 2025-2026', '2025-09-01', '2026-08-31', 1, strftime('%s', 'now'))
    `);
    await insertMemberFixture(db, {
      id: 1, licence: '1234567', seasonId: 1,
      lastName: 'Dupont', firstName: 'Jean', gender: 'M', birthDate: '1990-01-01',
      status: 'valide', type: 'Competiteur',
      amountDueCents: 25000, amountReceivedCents: 0, amountRemainingCents: 25000
    });
    const boutiqueCat = await db.get(sql`
      INSERT INTO categories (admin_label, adherent_label, created_at)
      VALUES ('Boutique', 'Boutique', strftime('%s', 'now'))
      RETURNING id
    `) as { id: number };
    const productCat = await db.get(sql`
      INSERT INTO product_categories (label, accounting_category_id, created_at)
      VALUES ('Cordages (test)', ${boutiqueCat.id}, strftime('%s', 'now'))
      RETURNING id
    `) as { id: number };
    await db.insert(productsTable).values({ id: 1, name: 'Yonex BG65', productCategoryId: productCat.id, priceCents: 1200, stock: 5, active: true, createdAt: new Date() }).run();

    const pmRes = await mockD1.prepare('SELECT code FROM payment_methods').all();
    const paymentMethodCode = pmRes.results[0].code as string;

    // 1. Create order
    const res = await app.request('http://localhost/shop/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seasonId: 1, memberId: 1, productId: 1, quantity: 2, paymentMethod: paymentMethodCode })
    }, { DB: mockD1 as any });
    const order = (await res.json() as any).data;

    // 2. Reject order
    const rejectRes = await app.request(`http://localhost/shop/orders/${order.id}/reject`, {
      method: 'POST'
    }, { DB: mockD1 as any });
    expect(rejectRes.status).toBe(200);
    const rejectJson = await rejectRes.json() as any;
    expect(rejectJson.data.status).toBe('rejected');

    // 3. Verify stock is unchanged
    const prod = await db.select().from(productsTable).where(eq(productsTable.id, 1)).get();
    expect(prod!.stock).toBe(5);

    // 4. Trying to validate or pay a rejected order should fail
    const validateRes = await app.request(`http://localhost/shop/orders/${order.id}/validate`, {
      method: 'POST'
    }, { DB: mockD1 as any });
    expect(validateRes.status).toBe(400);

    const payRes = await app.request(`http://localhost/shop/orders/${order.id}/pay`, {
      method: 'POST'
    }, { DB: mockD1 as any });
    expect(payRes.status).toBe(400);

    // 5. Trying to reject already rejected order should fail
    const rejectRes2 = await app.request(`http://localhost/shop/orders/${order.id}/reject`, {
      method: 'POST'
    }, { DB: mockD1 as any });
    expect(rejectRes2.status).toBe(400);
  });

  it('creates order even if quantity is greater than stock', async () => {
    const { mockD1, db } = await setupMockDb();

    // Insert season, member, product
    await db.run(sql`
      INSERT OR IGNORE INTO seasons (id, code, name, start_date, end_date, active, created_at)
      VALUES (1, '25-26', 'Saison 2025-2026', '2025-09-01', '2026-08-31', 1, strftime('%s', 'now'))
    `);
    await insertMemberFixture(db, {
      id: 1, licence: '1234567', seasonId: 1,
      lastName: 'Dupont', firstName: 'Jean', gender: 'M', birthDate: '1990-01-01',
      status: 'valide', type: 'Competiteur',
      amountDueCents: 25000, amountReceivedCents: 0, amountRemainingCents: 25000
    });
    const boutiqueCat = await db.get(sql`
      INSERT INTO categories (admin_label, adherent_label, created_at)
      VALUES ('Boutique', 'Boutique', strftime('%s', 'now'))
      RETURNING id
    `) as { id: number };
    const productCat = await db.get(sql`
      INSERT INTO product_categories (label, accounting_category_id, created_at)
      VALUES ('Cordages (test)', ${boutiqueCat.id}, strftime('%s', 'now'))
      RETURNING id
    `) as { id: number };
    await db.insert(productsTable).values({ id: 1, name: 'Yonex BG65', productCategoryId: productCat.id, priceCents: 1200, stock: 1, active: true, createdAt: new Date() }).run();

    const pmRes = await mockD1.prepare('SELECT code FROM payment_methods').all();
    const paymentMethodCode = pmRes.results[0].code as string;

    const res = await app.request('http://localhost/shop/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seasonId: 1, memberId: 1, productId: 1, quantity: 2, paymentMethod: paymentMethodCode })
    }, { DB: mockD1 as any });
    expect(res.status).toBe(200);
    const json = await res.json() as any;
    expect(json.success).toBe(true);
  });

  it('blocks order CRUD / mutations if the season is closed', async () => {
    const { mockD1, db } = await setupMockDb();

    // 1. Insert a closed season
    await db.run(sql`
      INSERT OR REPLACE INTO seasons (id, code, name, start_date, end_date, active, closed_at, created_at)
      VALUES (1, '25-26', 'Saison 2025-2026', '2025-09-01', '2026-08-31', 1, strftime('%s', 'now'), strftime('%s', 'now'))
    `);

    // Insert member, product
    await insertMemberFixture(db, {
      id: 1, licence: '1234567', seasonId: 1,
      lastName: 'Dupont', firstName: 'Jean', gender: 'M', birthDate: '1990-01-01',
      status: 'valide', type: 'Competiteur',
      amountDueCents: 25000, amountReceivedCents: 0, amountRemainingCents: 25000
    });
    const boutiqueCat = await db.get(sql`
      INSERT INTO categories (admin_label, adherent_label, created_at)
      VALUES ('Boutique', 'Boutique', strftime('%s', 'now'))
      RETURNING id
    `) as { id: number };
    const productCat = await db.get(sql`
      INSERT INTO product_categories (label, accounting_category_id, created_at)
      VALUES ('Cordages (test)', ${boutiqueCat.id}, strftime('%s', 'now'))
      RETURNING id
    `) as { id: number };
    await db.insert(productsTable).values({ id: 1, name: 'Yonex BG65', productCategoryId: productCat.id, priceCents: 1200, stock: 5, active: true, createdAt: new Date() }).run();

    const pmRes = await mockD1.prepare('SELECT code FROM payment_methods').all();
    const paymentMethodCode = pmRes.results[0].code as string;

    // Try creating an order on a closed season -> expect 400
    const createRes = await app.request('http://localhost/shop/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seasonId: 1, memberId: 1, productId: 1, quantity: 2, paymentMethod: paymentMethodCode })
    }, { DB: mockD1 as any });
    expect(createRes.status).toBe(400);
    const createJson = await createRes.json() as any;
    expect(createJson.success).toBe(false);
    expect(createJson.error).toBe('La saison est clôturée. Impossible de soumettre une commande.');

    // Pour tester les transitions, on insère une commande directement, sans passer par la route.
    await db.run(sql`
      INSERT INTO orders (id, season_id, member_id, product_id, quantity, total_amount_cents, payment_method_id, status, created_at)
      VALUES (10, 1, 1, 1, 2, 2400, 1, 'created', strftime('%s', 'now'))
    `);

    // Try validating the order on closed season -> expect 400
    const validateRes = await app.request('http://localhost/shop/orders/10/validate', {
      method: 'POST'
    }, { DB: mockD1 as any });
    expect(validateRes.status).toBe(400);
    const validateJson = await validateRes.json() as any;
    expect(validateJson.success).toBe(false);
    expect(validateJson.error).toBe('La saison est clôturée');

    // Try rejecting the order on closed season -> expect 400
    const rejectRes = await app.request('http://localhost/shop/orders/10/reject', {
      method: 'POST'
    }, { DB: mockD1 as any });
    expect(rejectRes.status).toBe(400);
    const rejectJson = await rejectRes.json() as any;
    expect(rejectJson.success).toBe(false);
    expect(rejectJson.error).toBe('La saison est clôturée');
  });

  it('validates invalid inputs for order creation', async () => {
    const { mockD1 } = await setupMockDb();

    const res = await app.request('http://localhost/shop/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seasonId: '', memberId: 0, productId: -1, quantity: 0, paymentMethod: 'invalid-method' })
    }, { DB: mockD1 as any });
    expect(res.status).toBe(400);
    const json = await res.json() as any;
    expect(json.success).toBe(false);
    expect(json.error).toContain('Validation failed');
  });

  it('should return 404 AppError when order is not found for payment', async () => {
    const { mockD1 } = await setupMockDb();
    const res = await app.request('http://localhost/shop/orders/9999/pay', {
      method: 'POST'
    }, { DB: mockD1 as any });
    expect(res.status).toBe(404);
    const json = await res.json() as any;
    expect(json.success).toBe(false);
    expect(json.error).toBe('Commande introuvable');
  });
});
