import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { organizeTeam } from './handler';
import { addPlayer, addTeam, EVENT, NOW, openRegistrations } from '../shared/test-fixtures';
import { TEAM_NAMES } from '../shared/team-names';

describe("l'organisateur règle une équipe", () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
  });

  const equipe = () => d1.prepare('SELECT name, captain_player_id AS c, completable FROM blackminton_teams').first<{ name: string; c: number | null; completable: number }>();

  it('désigne un capitaine adulte de l’équipe, tire un autre nom, la rend complétable', async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    const team = await addTeam(d1, eveningId, 'Bad Guys', 'AAAAAA', [alice]);
    const out = await organizeTeam(db, EVENT, { teamId: team, captainPlayerId: alice, redrawName: true, completable: true }, NOW);
    expect(TEAM_NAMES).toContain(out.name);
    expect(out.name).not.toBe('Bad Guys');
    expect(await equipe()).toMatchObject({ c: alice, completable: 1, name: out.name });
  });

  it('refuse un capitaine mineur ou hors de l’équipe', async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    const jade = await addPlayer(d1, eveningId, { first: 'Jade', minor: true, registrant: alice });
    const hugo = await addPlayer(d1, eveningId, { first: 'Hugo' });
    const team = await addTeam(d1, eveningId, 'Bad Guys', 'AAAAAA', [alice, jade]);
    await expect(organizeTeam(db, EVENT, { teamId: team, captainPlayerId: jade }, NOW)).rejects.toMatchObject({ status: 409 });
    await expect(organizeTeam(db, EVENT, { teamId: team, captainPlayerId: hugo }, NOW)).rejects.toMatchObject({ status: 409 });
    await expect(organizeTeam(db, EVENT, { teamId: 999, completable: true }, NOW)).rejects.toMatchObject({ status: 404 });
  });
});
