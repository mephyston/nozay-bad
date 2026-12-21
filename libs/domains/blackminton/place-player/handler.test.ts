import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { placePlayer } from './handler';
import { addPlayer, addTeam, EVENT, NOW, openRegistrations, teamOf } from '../shared/test-fixtures';

describe("l'organisateur place les joueurs dans les équipes", () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
  });

  const placer = (playerId: number, teamId: number | null) => placePlayer(db, EVENT, { playerId, teamId }, NOW);
  const equipes = async () => (await d1.prepare('SELECT id, captain_player_id AS c FROM blackminton_teams ORDER BY id').all<{ id: number; c: number | null }>()).results;

  it("affecte un joueur en recherche d'équipe, puis le change d'équipe", async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    const bruno = await addPlayer(d1, eveningId, { first: 'Bruno' });
    const lea = await addPlayer(d1, eveningId, { first: 'Léa' });
    const eclairs = await addTeam(d1, eveningId, 'Les Éclairs', 'AAAAAA', [alice]);
    const cometes = await addTeam(d1, eveningId, 'Les Comètes', 'BBBBBB', [bruno]);
    await placer(lea, eclairs);
    expect(await teamOf(d1, lea)).toBe(eclairs);
    await placer(lea, cometes);
    expect(await teamOf(d1, lea)).toBe(cometes);
    await placer(lea, null);
    expect(await teamOf(d1, lea)).toBeNull();
  });

  it("le capitaine déplacé perd le capitanat ; l'équipe sans adulte se dissout", async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    const jade = await addPlayer(d1, eveningId, { first: 'Jade', minor: true, registrant: alice });
    const bruno = await addPlayer(d1, eveningId, { first: 'Bruno' });
    const eclairs = await addTeam(d1, eveningId, 'Les Éclairs', 'AAAAAA', [alice, jade], alice);
    const cometes = await addTeam(d1, eveningId, 'Les Comètes', 'BBBBBB', [bruno]);
    await placer(alice, cometes);
    // Plus aucun adulte aux Éclairs : l'équipe disparaît, Jade repasse en recherche d'équipe.
    expect((await equipes()).map((t) => t.id)).toEqual([cometes]);
    expect(await teamOf(d1, jade)).toBeNull();
  });

  it('refuse une équipe complète, le jeu libre seul et une équipe d’une autre soirée', async () => {
    const membres = [];
    for (const n of ['A', 'B', 'C', 'D', 'E', 'F']) membres.push(await addPlayer(d1, eveningId, { first: n }));
    const pleine = await addTeam(d1, eveningId, 'Les Pleins', 'AAAAAA', membres);
    const lea = await addPlayer(d1, eveningId, { first: 'Léa' });
    await expect(placer(lea, pleine)).rejects.toMatchObject({ status: 409 });
    expect(await teamOf(d1, lea)).toBeNull();
    const libre = await addPlayer(d1, eveningId, { first: 'Libre', formula: 'free_play' });
    await expect(placer(libre, pleine)).rejects.toMatchObject({ status: 409 });
    await expect(placer(lea, 999)).rejects.toMatchObject({ status: 404 });
  });

  it('deux placements simultanés dans une équipe à 5 n’en font passer qu’un', async () => {
    const membres = [];
    for (const n of ['A', 'B', 'C', 'D', 'E']) membres.push(await addPlayer(d1, eveningId, { first: n }));
    const team = await addTeam(d1, eveningId, 'Les Cinq', 'AAAAAA', membres);
    const x = await addPlayer(d1, eveningId, { first: 'X' });
    const y = await addPlayer(d1, eveningId, { first: 'Y' });
    const results = await Promise.allSettled([placer(x, team), placer(y, team)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  });
});
