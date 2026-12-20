import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { launchTournament } from './handler';
import { addPlayer, addTeam, EVENT, NOW, openRegistrations, presentTeams } from '../shared/test-fixtures';

describe('lancement du tournoi (RF-BLK-006)', () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
  });

  const lancer = (rounds?: number) => launchTournament(db, EVENT, { rounds, launchedBy: 'orga@example.org' }, NOW);

  it('engage les équipes présentes en deux poules et tire le premier tour sur les terrains', async () => {
    await presentTeams(d1, eveningId, 8);
    // Une équipe sans aucun présent n'entre pas.
    await addTeam(d1, eveningId, 'Les Absents', 'ABSENT', [await addPlayer(d1, eveningId, { first: 'Zoé', formula: 'tournament' })]);
    expect(await lancer()).toEqual({ rounds: 4, teams: 8 });
    const pools = await d1.prepare('SELECT pool, COUNT(*) AS n FROM blackminton_entries GROUP BY pool').all<{ pool: string; n: number }>();
    expect(pools.results).toEqual([{ pool: 'A', n: 4 }, { pool: 'B', n: 4 }]);
    const matchs = await d1.prepare('SELECT court FROM blackminton_matches WHERE round = 1 ORDER BY position').all<{ court: number }>();
    expect(matchs.results.map((m) => m.court)).toEqual([1, 2, 3, 4]);
  });

  it('refuse un second lancement, moins de deux équipes et trop de tours', async () => {
    await presentTeams(d1, eveningId, 1);
    await expect(lancer()).rejects.toMatchObject({ status: 409 });
    await presentTeams(d1, eveningId, 0);
    await addTeam(d1, eveningId, 'Les Seconds', 'SECOND', []);
    const [x] = await Promise.all([addPlayer(d1, eveningId, { first: 'Hugo', formula: 'tournament' })]);
    await d1.prepare("INSERT INTO blackminton_payments (evening_id, player_id, amount_cents, method, formula, recorded_by, created_at) VALUES (?, ?, 500, 'cash', 'tournament', 't', 0)").bind(eveningId, x).run();
    await d1.prepare("UPDATE blackminton_players SET team_id = (SELECT id FROM blackminton_teams WHERE code = 'SECOND') WHERE id = ?").bind(x).run();
    await expect(lancer(3)).rejects.toMatchObject({ status: 400 });
    await lancer();
    await expect(lancer()).rejects.toThrow(/déjà lancé/);
  });

  it('engage plus de 25 équipes sans dépasser la limite de variables de D1', async () => {
    await presentTeams(d1, eveningId, 26);
    expect(await lancer(1)).toEqual({ rounds: 1, teams: 26 });
  });
});
