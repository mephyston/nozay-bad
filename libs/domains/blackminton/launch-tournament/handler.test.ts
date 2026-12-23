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

  const lancer = () => launchTournament(db, EVENT, { launchedBy: 'orga@example.org' }, new Date('2027-01-16T17:00:00Z'));

  it("se lance le soir même, pas avant : un lancement d'essai figerait les équipes", async () => {
    await presentTeams(d1, eveningId, 4);
    await expect(launchTournament(db, EVENT, { launchedBy: 'o' }, NOW)).rejects.toThrow('Le tournoi se lance le soir même.');
    expect(await lancer()).toEqual({ teams: 4 });
  });

  it('engage les équipes présentes dans une poule unique et apparie les premiers matchs sur les terrains', async () => {
    await presentTeams(d1, eveningId, 8);
    // Une équipe sans aucun présent n'entre pas.
    await addTeam(d1, eveningId, 'Les Absents', 'ABSENT', [await addPlayer(d1, eveningId, { first: 'Zoé', formula: 'tournament' })]);
    expect(await lancer()).toEqual({ teams: 8 });
    const pools = await d1.prepare('SELECT pool, COUNT(*) AS n FROM blackminton_entries GROUP BY pool').all<{ pool: string; n: number }>();
    expect(pools.results).toEqual([{ pool: 'A', n: 8 }]);
    const matchs = await d1.prepare('SELECT court FROM blackminton_matches WHERE round = 1 ORDER BY position').all<{ court: number }>();
    expect(matchs.results.map((m) => m.court)).toEqual([1, 2, 3, 4]);
  });

  it("désigne d'office un capitaine présent aux équipes qui n'en ont pas", async () => {
    const [premiere, seconde] = await presentTeams(d1, eveningId, 2);
    const absent = await addPlayer(d1, eveningId, { first: 'Abel', formula: 'tournament' });
    await d1.prepare('UPDATE blackminton_players SET team_id = ? WHERE id = ?').bind(premiere, absent).run();
    const choisi = (await d1.prepare('SELECT id FROM blackminton_players WHERE team_id = ? ORDER BY id LIMIT 1 OFFSET 1').bind(seconde).first<{ id: number }>())!.id;
    await d1.prepare('UPDATE blackminton_teams SET captain_player_id = ? WHERE id = ?').bind(choisi, seconde).run();
    await lancer();
    const caps = await d1.prepare('SELECT id, captain_player_id AS c FROM blackminton_teams ORDER BY id').all<{ id: number; c: number }>();
    const presents = await d1.prepare('SELECT id FROM blackminton_players WHERE team_id = ? AND id <> ? ORDER BY id').bind(premiere, absent).all<{ id: number }>();
    expect(caps.results[0].c).toBe(presents.results[0].id);
    expect(caps.results[1].c).toBe(choisi);
  });

  it('refuse un second lancement et moins de deux équipes', async () => {
    await presentTeams(d1, eveningId, 1);
    await expect(lancer()).rejects.toMatchObject({ status: 409 });
    await presentTeams(d1, eveningId, 0);
    await addTeam(d1, eveningId, 'Les Seconds', 'SECOND', []);
    const [x] = await Promise.all([addPlayer(d1, eveningId, { first: 'Hugo', formula: 'tournament' })]);
    await d1.prepare("INSERT INTO blackminton_payments (evening_id, player_id, amount_cents, method, formula, recorded_by, created_at) VALUES (?, ?, 500, 'cash', 'tournament', 't', 0)").bind(eveningId, x).run();
    await d1.prepare("UPDATE blackminton_players SET team_id = (SELECT id FROM blackminton_teams WHERE code = 'SECOND') WHERE id = ?").bind(x).run();
    await lancer();
    await expect(lancer()).rejects.toThrow(/déjà lancé/);
  });

  it('engage plus de 25 équipes sans dépasser la limite de variables de D1', async () => {
    await presentTeams(d1, eveningId, 26);
    expect(await lancer()).toEqual({ teams: 26 });
  });
});
