import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { removePlayer } from './handler';
import { PlayerRepository } from '../shared/player.repository';
import type { PlayerRow } from '../shared/player-view';
import { addPlayer, addTeam, EVENT, NOW, openRegistrations } from '../shared/test-fixtures';

describe("retrait d'un inscrit par l'organisateur", () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
  });

  const count = async (table: string) => (await d1.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first<{ n: number }>())!.n;
  const pay = async (playerId: number, cancelled: boolean) =>
    d1.prepare("INSERT INTO blackminton_payments (evening_id, player_id, amount_cents, method, formula, recorded_by, cancelled_at, created_at) VALUES (?, ?, 800, 'cash', 'both', 'orga@example.org', ?, 0)")
      .bind(eveningId, playerId, cancelled ? 1 : null).run();

  it("retire un absent après la clôture des inscriptions, avec son paiement annulé, et dissout l'équipe restée sans adulte", async () => {
    const lea = await addPlayer(d1, eveningId, { first: 'Léa' });
    await addTeam(d1, eveningId, 'Volants', 'ABCDEF', [lea], lea);
    await pay(lea, true);
    await removePlayer(db, EVENT, lea, new Date('2027-01-16T16:00:00Z'));
    expect(await count('blackminton_players')).toBe(0);
    expect(await count('blackminton_payments')).toBe(0);
    expect(await count('blackminton_teams')).toBe(0);
  });

  it('garde un joueur payé, et un adulte tant que son mineur est inscrit', async () => {
    const marc = await addPlayer(d1, eveningId, { first: 'Marc' });
    await addPlayer(d1, eveningId, { first: 'Jade', minor: true, registrant: marc });
    const lea = await addPlayer(d1, eveningId, { first: 'Léa' });
    await pay(lea, false);
    await expect(removePlayer(db, EVENT, lea, NOW)).rejects.toMatchObject({ status: 409 });
    await expect(removePlayer(db, EVENT, marc, NOW)).rejects.toMatchObject({ status: 409 });
    expect(await count('blackminton_players')).toBe(3);
  });

  it("les adultes qu'il avait inscrits restent, autonomes", async () => {
    const marc = await addPlayer(d1, eveningId, { first: 'Marc' });
    const bruno = await addPlayer(d1, eveningId, { first: 'Bruno', registrant: marc });
    await removePlayer(db, EVENT, marc, NOW);
    const row = await d1.prepare('SELECT registrant_id AS r FROM blackminton_players WHERE id = ?').bind(bruno).first<{ r: number | null }>();
    expect(row).toEqual({ r: null });
  });

  it('refuse après la clôture de la soirée', async () => {
    const lea = await addPlayer(d1, eveningId, { first: 'Léa' });
    await d1.prepare('UPDATE blackminton_evenings SET closed_at = 1 WHERE id = ?').bind(eveningId).run();
    await expect(removePlayer(db, EVENT, lea, NOW)).rejects.toMatchObject({ status: 409 });
  });

  it("un paiement arrivé pendant le retrait laisse le joueur inscrit et dans son équipe", async () => {
    const lea = await addPlayer(d1, eveningId, { first: 'Léa' });
    const team = await addTeam(d1, eveningId, 'Volants', 'ABCDEF', [lea], lea);
    await pay(lea, false);
    // Le joueur tel que le handler l'a lu, avant que l'accueil n'encaisse.
    const player = { id: lea, teamId: team } as PlayerRow;
    expect(await new PlayerRepository().remove(db, player, NOW)).toBe(false);
    const after = await d1.prepare('SELECT team_id AS t FROM blackminton_players WHERE id = ?').bind(lea).first<{ t: number }>();
    expect(after?.t).toBe(team);
    expect(await count('blackminton_teams')).toBe(1);
  });
});
