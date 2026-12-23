import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { updateTournament } from './handler';
import { EVENT, NOW, openRegistrations, presentTeams } from '../shared/test-fixtures';
import { launchTournament } from '../launch-tournament/handler';
import { recordScore } from '../record-score/handler';
import { getTournament } from '../get-tournament/handler';

/** 20 h 30 à Paris, le soir du tournoi. */
const SOIR = new Date('2027-01-16T19:30:00Z');

describe('lancer les finales maintenant (RF-BLK-006)', () => {
  let db: Db;
  let d1: D1Database;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    const eveningId = await openRegistrations(d1);
    await presentTeams(d1, eveningId, 4);
  });

  it('arrête les matchs de poule et tire les finales quand les matchs en cours ont leur score', async () => {
    await expect(updateTournament(db, EVENT, { startFinals: true }, SOIR)).rejects.toMatchObject({ status: 404 });
    await launchTournament(db, EVENT, { launchedBy: 'o' }, new Date('2027-01-16T17:00:00Z'));
    expect(await updateTournament(db, EVENT, { startFinals: true }, SOIR)).toEqual({ finalsAt: '2027-01-16T20:30', scheduled: null });
    const vue = await getTournament(db, EVENT, SOIR);
    expect(vue.launched && vue.poolClosed).toBe(true);
    const enCours = (await d1.prepare('SELECT id FROM blackminton_matches WHERE score_a IS NULL').all<{ id: number }>()).results;
    const saisir = (id: number) => recordScore(db, EVENT, { matchId: id, scoreA: 21, scoreB: 15, scoredBy: 'o' }, SOIR);
    // Plus de revanche : le premier score n'apparie rien.
    expect((await saisir(enCours[0].id)).scheduled).toBeNull();
    expect((await saisir(enCours[1].id)).scheduled).toEqual({ matches: 2, finals: true });
    await expect(updateTournament(db, EVENT, { startFinals: true }, SOIR)).rejects.toMatchObject({ status: 409 });
  });
});
