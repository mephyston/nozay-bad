import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { editPlayer } from './handler';
import { addPlayer, addTeam, EVENT, NOW, openRegistrations, teamOf } from '../shared/test-fixtures';

describe("modification d'un inscrit par l'organisateur", () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
  });

  const pay = (playerId: number, cents: number) =>
    d1.prepare("INSERT INTO blackminton_payments (evening_id, player_id, amount_cents, method, formula, recorded_by, created_at) VALUES (?, ?, ?, 'cash', 'tournament', 'orga@example.org', 0)")
      .bind(eveningId, playerId, cents).run();

  it('Léa payée 5 € pour « Tournoi » passe à « Les deux » : son prix devient 8 €', async () => {
    const lea = await addPlayer(d1, eveningId, { first: 'Léa', formula: 'tournament' });
    await pay(lea, 500);
    const out = await editPlayer(db, EVENT, { playerId: lea, formula: 'both' }, NOW);
    expect(out).toMatchObject({ formula: 'both', priceCents: 800, level: 'beginner' });
  });

  it('passe après la clôture des inscriptions en ligne, et corrige le nom', async () => {
    const lea = await addPlayer(d1, eveningId, { first: 'Léa' });
    const apres = new Date('2027-01-16T18:00:00Z');
    const out = await editPlayer(db, EVENT, { playerId: lea, firstName: '  Léa  Marie ', lastName: 'Durand' }, apres);
    expect(out).toMatchObject({ firstName: 'Léa Marie', lastName: 'Durand' });
  });

  it("passer au jeu libre fait quitter l'équipe ; le tournoi exige un niveau", async () => {
    const lea = await addPlayer(d1, eveningId, { first: 'Léa' });
    await addTeam(d1, eveningId, 'Volants', 'ABCDEF', [lea]);
    await editPlayer(db, EVENT, { playerId: lea, formula: 'free_play' }, NOW);
    expect(await teamOf(d1, lea)).toBeNull();
    await expect(editPlayer(db, EVENT, { playerId: lea, formula: 'tournament' }, NOW)).rejects.toMatchObject({ status: 400 });
  });

  it("refuse après la clôture de la soirée, et un joueur d'une autre soirée", async () => {
    const lea = await addPlayer(d1, eveningId, { first: 'Léa' });
    await expect(editPlayer(db, EVENT, { playerId: 999, formula: 'both' }, NOW)).rejects.toMatchObject({ status: 404 });
    await d1.prepare('UPDATE blackminton_evenings SET closed_at = 1 WHERE id = ?').bind(eveningId).run();
    await expect(editPlayer(db, EVENT, { playerId: lea, formula: 'free_play' }, NOW)).rejects.toMatchObject({ status: 409 });
  });
});
