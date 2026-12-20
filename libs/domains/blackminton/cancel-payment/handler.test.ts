import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { cancelPayment } from './handler';
import { addPlayer, EVENT, NOW, openRegistrations } from '../shared/test-fixtures';

describe("annulation d'un paiement", () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;
  let paymentId: number;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
    const lea = await addPlayer(d1, eveningId, { first: 'Léa' });
    const res = await d1
      .prepare("INSERT INTO blackminton_payments (evening_id, player_id, amount_cents, method, formula, recorded_by, created_at) VALUES (?, ?, 800, 'cash', 'both', 'orga@example.org', 0)")
      .bind(eveningId, lea)
      .run();
    paymentId = Number(res.meta.last_row_id);
  });

  const annule = async () => (await d1.prepare('SELECT cancelled_at AS c FROM blackminton_payments WHERE id = ?').bind(paymentId).first<{ c: number | null }>())?.c != null;

  it("annule un paiement saisi par erreur, et une deuxième annulation ne change rien", async () => {
    await cancelPayment(db, EVENT, paymentId, NOW);
    expect(await annule()).toBe(true);
    await expect(cancelPayment(db, EVENT, paymentId, NOW)).resolves.toEqual({ cancelled: paymentId });
  });

  it('refuse après la clôture', async () => {
    await d1.prepare('UPDATE blackminton_evenings SET closed_at = 1 WHERE id = ?').bind(eveningId).run();
    await expect(cancelPayment(db, EVENT, paymentId, NOW)).rejects.toMatchObject({ status: 409 });
    expect(await annule()).toBe(false);
  });

  it('refuse un paiement inconnu', async () => {
    await expect(cancelPayment(db, EVENT, 999, NOW)).rejects.toMatchObject({ status: 404 });
  });
});
