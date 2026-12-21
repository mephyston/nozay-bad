import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { recordPayments } from './handler';
import { addPlayer, EVENT, NOW, openRegistrations } from '../shared/test-fixtures';

describe("encaissement à l'accueil", () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
  });

  const encaisser = (playerIds: number[], method: 'cash' | 'sumup' | 'offered', recordedBy = 'orga@example.org') =>
    recordPayments(db, EVENT, { playerIds, method, recordedBy }, NOW);
  const lignes = async (playerId: number) =>
    (await d1.prepare('SELECT amount_cents AS a, method AS m FROM blackminton_payments WHERE player_id = ? AND cancelled_at IS NULL').bind(playerId).all<{ a: number; m: string }>()).results;

  it('encaisse un groupe en espèces : chacun payé de sa formule', async () => {
    const marc = await addPlayer(d1, eveningId, { first: 'Marc', formula: 'both' });
    const jade = await addPlayer(d1, eveningId, { first: 'Jade', minor: true, registrant: marc, formula: 'tournament' });
    const out = await encaisser([marc, jade], 'cash');
    expect(out.collectedCents).toBe(1300);
    expect(out.players.map((p) => [p.firstName, p.status, p.paidCents])).toEqual([['Marc', 'paid', 800], ['Jade', 'paid', 500]]);
  });

  it("un joueur déjà payé ne l'est pas une deuxième fois, quel que soit l'écran", async () => {
    const lea = await addPlayer(d1, eveningId, { first: 'Léa' });
    await encaisser([lea], 'sumup', 'benevole@example.org');
    await expect(encaisser([lea], 'cash')).rejects.toMatchObject({ status: 409, message: 'Léa a déjà payé par SumUp.' });
  });

  it('deux écrans au même instant : un seul paiement entre, et l\'autre le dit', async () => {
    const lea = await addPlayer(d1, eveningId, { first: 'Léa' });
    const results = await Promise.allSettled([encaisser([lea], 'cash', 'a@example.org'), encaisser([lea], 'sumup', 'b@example.org')]);
    expect(await lignes(lea)).toHaveLength(1);
    const ok = results.filter((r) => r.status === 'fulfilled').map((r) => (r as PromiseFulfilledResult<Awaited<ReturnType<typeof encaisser>>>).value);
    expect(ok.reduce((s, o) => s + o.collectedCents, 0)).toBe(800);
  });

  it('dans un groupe, encaisse ceux qui doivent et dit qui était déjà réglé', async () => {
    const a = await addPlayer(d1, eveningId, { first: 'Ana', formula: 'tournament' });
    const b = await addPlayer(d1, eveningId, { first: 'Bob', registrant: a });
    await encaisser([b], 'offered');
    const out = await encaisser([a, b], 'cash');
    expect(out.skipped).toEqual(['Bob est déjà offert.']);
    expect(out.collectedCents).toBe(500);
  });

  it('passer de « Tournoi » à « Les deux » laisse 3 € dus, que l\'on peut aussi offrir', async () => {
    const lea = await addPlayer(d1, eveningId, { first: 'Léa', formula: 'tournament' });
    await encaisser([lea], 'cash');
    await d1.prepare("UPDATE blackminton_players SET formula = 'both' WHERE id = ?").bind(lea).run();
    expect((await encaisser([lea], 'offered')).players[0]).toMatchObject({ status: 'offered', dueCents: 0, paidCents: 500 });
  });

  it('après la clôture, plus rien ne s\'encaisse', async () => {
    const lea = await addPlayer(d1, eveningId, { first: 'Léa' });
    await d1.prepare('UPDATE blackminton_evenings SET closed_at = 1 WHERE id = ?').bind(eveningId).run();
    await expect(encaisser([lea], 'cash')).rejects.toMatchObject({ status: 409 });
    expect(await lignes(lea)).toHaveLength(0);
  });

  it("refuse un joueur d'une autre soirée", async () => {
    await expect(encaisser([999], 'cash')).rejects.toMatchObject({ status: 404 });
  });
});
