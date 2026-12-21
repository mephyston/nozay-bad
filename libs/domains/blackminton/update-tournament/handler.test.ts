import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { updateTournament } from './handler';
import { EVENT, NOW, openRegistrations, presentTeams } from '../shared/test-fixtures';
import { launchTournament } from '../launch-tournament/handler';

describe('nombre de tours (RF-BLK-006)', () => {
  let db: Db;
  let d1: D1Database;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    const eveningId = await openRegistrations(d1);
    await presentTeams(d1, eveningId, 6);
  });

  it("se change dans la limite des adversaires possibles, jamais sous le tour en cours", async () => {
    await expect(updateTournament(db, EVENT, { rounds: 2 }, NOW)).rejects.toMatchObject({ status: 404 });
    await launchTournament(db, EVENT, { rounds: 2, launchedBy: 'o' }, NOW);
    expect(await updateTournament(db, EVENT, { rounds: 3 }, NOW)).toEqual({ rounds: 3 });
    await expect(updateTournament(db, EVENT, { rounds: 4 }, NOW)).rejects.toMatchObject({ status: 409 });
    expect(await updateTournament(db, EVENT, { rounds: 1 }, NOW)).toEqual({ rounds: 1 });
  });
});
