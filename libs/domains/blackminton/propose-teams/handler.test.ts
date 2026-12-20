import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { proposeTeams } from './handler';
import { addPlayer, addTeam, EVENT, markPresent, NOW, openRegistrations } from '../shared/test-fixtures';

describe('les équipes et la proposition (RF-BLK-005)', () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
  });

  it('compte les présents de chaque équipe et propose de placer les présents en recherche', async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice', formula: 'tournament' });
    const bruno = await addPlayer(d1, eveningId, { first: 'Bruno', formula: 'tournament' });
    await addTeam(d1, eveningId, 'Les Comètes', 'AAAAAA', [alice, bruno]);
    await markPresent(d1, eveningId, alice);
    await d1.prepare('UPDATE blackminton_teams SET completable = 1').run();
    const libres = [];
    for (const n of ['C', 'D', 'E', 'F', 'G']) {
      const id = await addPlayer(d1, eveningId, { first: n, formula: 'tournament' });
      await markPresent(d1, eveningId, id);
      libres.push(id);
    }
    const absent = await addPlayer(d1, eveningId, { first: 'Absent', formula: 'tournament' });
    await addPlayer(d1, eveningId, { first: 'Libre', formula: 'free_play' });

    const out = await proposeTeams(db, EVENT, 0, NOW);
    expect(out.lineup.teams[0]).toMatchObject({ name: 'Les Comètes', present: 1 });
    expect(out.lineup.seeking.map((p) => p.id)).toEqual([...libres, absent]);
    // 2 pour compléter les Comètes à 3 présents, puis une équipe de 3.
    expect(out.proposal.completions[0].playerIds).toHaveLength(2);
    expect(out.proposal.newTeams).toEqual([{ playerIds: expect.any(Array) }]);
    expect(out.proposal.newTeams[0].playerIds).toHaveLength(3);
    expect(out.launched).toBe(false);
  });
});
