import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { listRegistrations } from './handler';
import { addPlayer, addTeam, EVENT, NOW, openRegistrations } from '../shared/test-fixtures';

describe('liste des inscrits pour les organisateurs', () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
  });

  it("regroupe chacun sous l'inscripteur qui a ouvert le groupe, jusqu'aux mineurs d'un adulte ajouté", async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    const bea = await addPlayer(d1, eveningId, { first: 'Béa', registrant: alice, formula: 'free_play' });
    const leo = await addPlayer(d1, eveningId, { first: 'Léo', minor: true, registrant: bea });
    const dan = await addPlayer(d1, eveningId, { first: 'Dan' });
    await addTeam(d1, eveningId, 'Éclairs', 'K7MQ2P', [alice, leo], alice);

    const roster = await listRegistrations(db, EVENT, NOW);
    expect(roster.groups.map((g) => [g.leadId, g.players.map((p) => p.id)])).toEqual([[alice, [alice, bea, leo]], [dan, [dan]]]);
    expect(roster.groups[0].players[0]).toMatchObject({ teamName: 'Éclairs', isCaptain: true });
    expect(roster.counts).toMatchObject({ players: 4, minors: 1, freePlay: 1, seeking: 1, teams: 1, incompleteTeams: 1 });
    expect(roster.teams[0]).toMatchObject({ name: 'Éclairs', size: 2, hasCaptain: true });
    expect(roster.totalCents).toBe(roster.groups.reduce((s, g) => s + g.totalCents, 0));
  });

  it('signale un mineur inscrit deux fois par le même inscripteur', async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    const a = await addPlayer(d1, eveningId, { first: 'Léo', minor: true, registrant: alice });
    const b = await addPlayer(d1, eveningId, { first: 'leo', minor: true, registrant: alice });
    expect((await listRegistrations(db, EVENT, NOW)).minorDuplicates).toEqual([{ firstName: 'Léo', lastName: 'Test', ids: [a, b] }]);
  });
});
