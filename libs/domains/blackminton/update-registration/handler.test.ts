import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { updateRegistration } from './handler';
import { addPlayer, addTeam, EVENT, NOW, openRegistrations, teamOf } from '../shared/test-fixtures';

describe("modification d'une inscription", () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
  });

  const modifier = (email: string, playerId: number, changes: Record<string, unknown>) =>
    updateRegistration(db, EVENT, { eventId: EVENT.id, email, playerId, ...changes }, NOW);

  it("passer au jeu libre retire de l'équipe et efface le niveau", async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    const bruno = await addPlayer(d1, eveningId, { first: 'Bruno' });
    await addTeam(d1, eveningId, 'Éclairs', 'K7MQ2P', [alice, bruno]);
    const view = await modifier('alice@example.org', alice, { formula: 'free_play' });
    expect(view).toMatchObject({ formula: 'free_play', level: null, priceCents: 500 });
    expect(await teamOf(d1, alice)).toBeNull();
  });

  it("l'inscripteur modifie un joueur qu'il a inscrit ; passer au tournoi exige un niveau", async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    const leo = await addPlayer(d1, eveningId, { first: 'Léo', minor: true, registrant: alice, formula: 'free_play' });
    await expect(modifier('alice@example.org', leo, { formula: 'tournament' })).rejects.toMatchObject({ status: 400 });
    expect((await modifier('alice@example.org', leo, { formula: 'tournament', level: 'confirmed' })).level).toBe('confirmed');
    await addPlayer(d1, eveningId, { first: 'Dan' });
    await expect(modifier('dan@example.org', leo, { photoConsent: true })).rejects.toMatchObject({ status: 404 });
  });
});
