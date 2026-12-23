import { describe, it, expect, beforeEach } from 'vitest';
import { eq } from 'drizzle-orm';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { categoriesTable, ledgerEntriesTable, paymentMethodsTable, seasonsTable } from '@nba/accounting/schema';
import { closeEvening } from './handler';
import { CloseEveningRepository } from './repository';
import { addPlayer, EVENT, NOW, openRegistrations } from '../shared/test-fixtures';

describe('clôture de la soirée (RF-BLK-004)', () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;
  let categoryId: number;
  let cashId: number;
  let sumupId: number;

  const pay = async (amount: number, method: 'cash' | 'sumup' | 'offered', cancelled = false) => {
    const player = await addPlayer(d1, eveningId, { first: `J${Math.random()}` });
    await d1
      .prepare('INSERT INTO blackminton_payments (evening_id, player_id, amount_cents, method, formula, recorded_by, cancelled_at, created_at) VALUES (?, ?, ?, ?, \'both\', \'orga@example.org\', ?, 0)')
      .bind(eveningId, player, amount, method, cancelled ? 1 : null)
      .run();
  };
  const regler = (sql: string) => d1.prepare(`UPDATE blackminton_evenings SET ${sql} WHERE id = ?`).bind(eveningId).run();

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    await db.insert(seasonsTable).values({ code: '26-27', name: 'Saison 2026-2027', startDate: '2026-09-01', endDate: '2027-08-31', active: false, closedAt: null, createdAt: new Date() });
    categoryId = (await db.select().from(categoriesTable).get())!.id;
    const methods = await db.select().from(paymentMethodsTable).all();
    cashId = methods.find((m: any) => m.kind === 'cash')!.id;
    sumupId = methods.find((m: any) => m.kind === 'transfer')!.id;
    eveningId = await openRegistrations(d1);
    await regler(`revenue_category_id = ${categoryId}, cash_payment_method_id = ${cashId}, card_payment_method_id = ${sumupId}`);
  });

  it('pose une recette par moyen de paiement, à la date de la soirée, sans rien pour les offerts', async () => {
    await pay(8000, 'cash');
    await pay(4000, 'cash');
    await pay(8000, 'sumup');
    await pay(0, 'offered');
    await pay(500, 'cash', true);

    const result = await closeEvening(db, EVENT, NOW);
    expect(result).toMatchObject({ cashCents: 12000, sumupCents: 8000, offeredCount: 1 });

    const entries = await db.select().from(ledgerEntriesTable).where(eq(ledgerEntriesTable.reference, `BLK-${eveningId}`)).all();
    expect(entries.map((e: any) => [e.paymentMethodId, e.amountCents, e.type]).sort()).toEqual([[cashId, 12000, 'recette'], [sumupId, 8000, 'recette']].sort());
    expect(entries.every((e: any) => e.categoryId === categoryId && e.date === '2027-01-16')).toBe(true);
    const closed = await d1.prepare('SELECT closed_at AS c FROM blackminton_evenings WHERE id = ?').bind(eveningId).first<{ c: number | null }>();
    expect(closed?.c).not.toBeNull();
  });

  it('refuse une seconde clôture, sans doubler les écritures', async () => {
    await pay(800, 'cash');
    await closeEvening(db, EVENT, NOW);
    await expect(closeEvening(db, EVENT, NOW)).rejects.toMatchObject({ status: 409 });
    expect(await db.select().from(ledgerEntriesTable).all()).toHaveLength(1);
  });

  it('refuse sans catégorie comptable', async () => {
    await regler('revenue_category_id = NULL');
    await expect(closeEvening(db, EVENT, NOW)).rejects.toThrow('Choisissez la catégorie comptable de la soirée.');
  });

  it("refuse sans moyen de paiement SumUp quand il y a de quoi y poser, et clôt sans s'il n'y a rien", async () => {
    await regler('card_payment_method_id = NULL');
    await pay(800, 'sumup');
    await expect(closeEvening(db, EVENT, NOW)).rejects.toThrow('Choisissez le moyen de paiement SumUp de la soirée.');
    await d1.prepare("UPDATE blackminton_payments SET method = 'cash'").run();
    await expect(closeEvening(db, EVENT, NOW)).resolves.toMatchObject({ cashCents: 800, sumupCents: 0 });
  });

  it("ne clôt pas si un paiement est entré depuis la lecture des totaux, même sans écriture à poser", async () => {
    const repo = new CloseEveningRepository();
    const seen = await repo.totals(db, eveningId);
    await pay(800, 'cash');
    expect(await repo.buildCloseStatement(db, eveningId, seen, NOW)).toEqual([]);
    expect(await repo.buildCloseStatement(db, eveningId, await repo.totals(db, eveningId), NOW)).toHaveLength(1);
  });

  it('une soirée sans aucun paiement se clôt sans écriture', async () => {
    await expect(closeEvening(db, EVENT, NOW)).resolves.toMatchObject({ cashCents: 0, sumupCents: 0 });
    expect(await db.select().from(ledgerEntriesTable).all()).toHaveLength(0);
  });
});
