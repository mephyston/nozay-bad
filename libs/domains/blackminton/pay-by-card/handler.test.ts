import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { listOpenCardPayments, startCardPayment, verifyCardPayment, verifyPendingCardPayments } from './handler';
import { recordPayments } from '../record-payments/handler';
import { addPlayer, EVENT, NOW } from '../shared/test-fixtures';
import { openRegistrations } from '../shared/test-fixtures';
import type { CardTransaction } from './dto';
import { PayByCardRepository } from './repository';

describe("SumUp à l'accueil de la caisse", () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;
  let sumup: Map<string, CardTransaction>;
  const lookup = async (id: string): Promise<CardTransaction> => sumup.get(id) ?? { status: 'unknown' };
  const plus = (ms: number) => new Date(NOW.getTime() + ms);

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
    sumup = new Map();
  });

  const demarrer = (playerIds: number[]) => startCardPayment(db, EVENT, { playerIds, createdBy: 'caisse@example.org' }, NOW);
  const paiements = async () =>
    (await d1.prepare('SELECT player_id AS p, amount_cents AS a, method AS m, recorded_by AS by FROM blackminton_payments WHERE cancelled_at IS NULL ORDER BY player_id').all<{ p: number; a: number; m: string; by: string }>()).results;

  it("encaisse un groupe : le total part vers SumUp, et rien n'est payé avant la relecture", async () => {
    const marc = await addPlayer(d1, eveningId, { first: 'Marc', formula: 'both' });
    const jade = await addPlayer(d1, eveningId, { first: 'Jade', minor: true, registrant: marc, formula: 'tournament' });
    const envoi = await demarrer([marc, jade]);
    expect(envoi.amountCents).toBe(1300);
    expect(envoi.foreignTxId).toMatch(/^blk-[0-9a-f]{32}$/);
    expect(await paiements()).toEqual([]);

    sumup.set(envoi.foreignTxId, { status: 'successful', amountCents: 1300, currency: 'EUR', transactionCode: 'TX1' });
    const etat = await verifyCardPayment(db, lookup, envoi.foreignTxId, plus(5000));
    expect(etat).toMatchObject({ status: 'successful', anomaly: null, players: ['Marc', 'Jade'] });
    expect(await paiements()).toEqual([
      { p: marc, a: 800, m: 'sumup', by: 'caisse@example.org' },
      { p: jade, a: 500, m: 'sumup', by: 'caisse@example.org' }
    ]);
  });

  it('deux relectures du même retour (caisse et page de retour) ne paient qu’une fois', async () => {
    const lea = await addPlayer(d1, eveningId, { first: 'Léa', formula: 'tournament' });
    const envoi = await demarrer([lea]);
    sumup.set(envoi.foreignTxId, { status: 'successful', amountCents: 500, currency: 'EUR' });
    const [a, b] = await Promise.all([verifyCardPayment(db, lookup, envoi.foreignTxId, NOW), verifyCardPayment(db, lookup, envoi.foreignTxId, NOW)]);
    expect([a.anomaly, b.anomaly]).toEqual([null, null]);
    expect(await paiements()).toHaveLength(1);
  });

  it("laisse de côté un joueur déjà réglé, et refuse s'il n'y a plus rien à encaisser", async () => {
    const lea = await addPlayer(d1, eveningId, { first: 'Léa', formula: 'tournament' });
    const tom = await addPlayer(d1, eveningId, { first: 'Tom', formula: 'tournament' });
    await recordPayments(db, EVENT, { playerIds: [lea], method: 'cash', recordedBy: 'a@example.org' }, NOW);
    const envoi = await demarrer([lea, tom]);
    expect(envoi).toMatchObject({ amountCents: 500, skipped: ['Léa a déjà payé en espèces.'] });
    await expect(demarrer([lea])).rejects.toMatchObject({ status: 409 });
  });

  it('un joueur réglé en espèces pendant le paiement SumUp : trop-perçu signalé, rien en double', async () => {
    const lea = await addPlayer(d1, eveningId, { first: 'Léa', formula: 'tournament' });
    const envoi = await demarrer([lea]);
    await recordPayments(db, EVENT, { playerIds: [lea], method: 'cash', recordedBy: 'admin@example.org' }, NOW);
    sumup.set(envoi.foreignTxId, { status: 'successful', amountCents: 500, currency: 'EUR' });
    const etat = await verifyCardPayment(db, lookup, envoi.foreignTxId, NOW);
    expect(etat).toMatchObject({ status: 'successful', anomaly: 'late' });
    expect(etat.message).toContain('remboursez');
    expect((await paiements()).map((p) => p.m)).toEqual(['cash']);
  });

  it("un autre montant chez SumUp n'enregistre rien et se signale", async () => {
    const lea = await addPlayer(d1, eveningId, { first: 'Léa', formula: 'tournament' });
    const envoi = await demarrer([lea]);
    sumup.set(envoi.foreignTxId, { status: 'successful', amountCents: 50, currency: 'EUR' });
    expect(await verifyCardPayment(db, lookup, envoi.foreignTxId, NOW)).toMatchObject({ anomaly: 'amount' });
    expect(await paiements()).toEqual([]);
  });

  it("un échec n'encaisse rien ; inconnu de SumUp, il expire après 2 minutes", async () => {
    const lea = await addPlayer(d1, eveningId, { first: 'Léa', formula: 'tournament' });
    const echec = await demarrer([lea]);
    sumup.set(echec.foreignTxId, { status: 'failed' });
    expect((await verifyCardPayment(db, lookup, echec.foreignTxId, NOW)).status).toBe('failed');

    const perdu = await demarrer([lea]);
    expect((await verifyCardPayment(db, lookup, perdu.foreignTxId, plus(30_000))).status).toBe('pending');
    expect((await verifyCardPayment(db, lookup, perdu.foreignTxId, plus(130_000))).status).toBe('expired');
    expect(await paiements()).toEqual([]);
  });

  it('un paiement tardif sur une tentative expirée est encore rattaché, par le cron', async () => {
    const lea = await addPlayer(d1, eveningId, { first: 'Léa', formula: 'tournament' });
    const envoi = await demarrer([lea]);
    await verifyCardPayment(db, lookup, envoi.foreignTxId, plus(130_000));
    sumup.set(envoi.foreignTxId, { status: 'successful', amountCents: 500, currency: 'EUR' });
    expect(await verifyPendingCardPayments(db, lookup, plus(200_000))).toBe(1);
    expect(await paiements()).toHaveLength(1);
  });

  it("l'accueil revoit ce qui attend encore et ce qui est à rembourser", async () => {
    const lea = await addPlayer(d1, eveningId, { first: 'Léa', formula: 'tournament' });
    const tom = await addPlayer(d1, eveningId, { first: 'Tom', formula: 'tournament' });
    const enCours = await demarrer([lea]);
    const fausse = await demarrer([tom]);
    sumup.set(fausse.foreignTxId, { status: 'successful', amountCents: 1, currency: 'EUR' });
    const ouverts = await listOpenCardPayments(db, lookup, EVENT, plus(10_000));
    expect(ouverts.map((o) => [o.foreignTxId, o.status, o.anomaly])).toEqual([
      [enCours.foreignTxId, 'pending', null],
      [fausse.foreignTxId, 'successful', 'amount']
    ]);
  });

  it('une relecture partie avant le règlement ne le fait pas repasser en échec ni en expiré', async () => {
    const lea = await addPlayer(d1, eveningId, { first: 'Léa', formula: 'tournament' });
    const envoi = await demarrer([lea]);
    sumup.set(envoi.foreignTxId, { status: 'successful', amountCents: 500, currency: 'EUR' });
    await verifyCardPayment(db, lookup, envoi.foreignTxId, NOW);
    const repo = new PayByCardRepository();
    const tentative = (await repo.find(db, envoi.foreignTxId))!;
    await repo.decide(db, tentative.id, { status: 'expired' }, NOW);
    await repo.decide(db, tentative.id, { status: 'failed' }, NOW);
    expect(await verifyCardPayment(db, lookup, envoi.foreignTxId, NOW)).toMatchObject({ status: 'successful', anomaly: null });
  });
});
