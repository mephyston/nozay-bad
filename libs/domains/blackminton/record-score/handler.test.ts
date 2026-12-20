import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { recordScore } from './handler';
import { EVENT, NOW, openRegistrations, presentTeams } from '../shared/test-fixtures';
import { launchTournament } from '../launch-tournament/handler';
import { getTournament } from '../get-tournament/handler';
import { withdrawTeam } from '../withdraw-team/handler';

// Le parcours complet se teste ici : lancer, saisir, laisser l'outil tirer, finir.
describe('saisie des scores et déroulé du tournoi (RF-BLK-006, RF-BLK-007)', () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
  });

  const enCours = async (round: number) =>
    (await d1.prepare('SELECT id, team_a_id AS a, team_b_id AS b, court FROM blackminton_matches WHERE round = ? AND score_a IS NULL ORDER BY position').bind(round).all<{ id: number; a: number; b: number; court: number | null }>()).results;
  const saisir = (matchId: number, scoreA = 21, scoreB = 15) => recordScore(db, EVENT, { matchId, scoreA, scoreB, scoredBy: 'orga@example.org' }, NOW);

  it('le dernier score tire le tour suivant, puis les finales, puis le classement final', async () => {
    await presentTeams(d1, eveningId, 4);
    await launchTournament(db, EVENT, { rounds: 2, launchedBy: 'o' }, NOW);
    const tour1 = await enCours(1);
    expect((await saisir(tour1[0].id)).drawn).toBeNull();
    expect((await saisir(tour1[1].id)).drawn).toBe(2);
    // Personne ne rejoue un adversaire du tour 1.
    const tour2 = await enCours(2);
    for (const m of tour2) expect(tour1.some((x) => x.a === m.a && x.b === m.b)).toBe(false);
    await saisir(tour2[0].id);
    expect((await saisir(tour2[1].id)).drawn).toBe(3);
    const finales = await enCours(3);
    await saisir(finales[0].id);
    await saisir(finales[1].id, 10, 21);
    const view = await getTournament(db, EVENT, NOW);
    expect(view.launched && view.stage).toBe('done');
    expect(view.launched && view.ranking?.map((r) => r.id)).toEqual([finales[0].a, finales[0].b, finales[1].b, finales[1].a]);
  });

  it('libère le terrain pour le match suivant ; refuse un score faux et la correction après le tirage', async () => {
    await d1.prepare('UPDATE blackminton_evenings SET courts = 2').run();
    await presentTeams(d1, eveningId, 6);
    await launchTournament(db, EVENT, { rounds: 2, launchedBy: 'o' }, NOW);
    const tour1 = await enCours(1);
    expect(tour1.map((m) => m.court)).toEqual([1, 2, null]);
    await expect(saisir(tour1[0].id, 21, 21)).rejects.toThrow('Un match se gagne à 21, le perdant a moins de 21.');
    await saisir(tour1[1].id);
    expect((await enCours(1)).map((m) => m.court)).toEqual([1, 2]);
    // Correction possible tant que le tour suivant n'est pas tiré.
    await saisir(tour1[1].id, 12, 21);
    await saisir(tour1[0].id);
    await saisir(tour1[2].id);
    await expect(saisir(tour1[1].id, 21, 3)).rejects.toThrow(/ne se corrige plus/);
  });

  it("une équipe retirée perd ses matchs 21-0 et n'est plus tirée", async () => {
    const [premiere] = await presentTeams(d1, eveningId, 4);
    await launchTournament(db, EVENT, { rounds: 2, launchedBy: 'o' }, NOW);
    await withdrawTeam(db, EVENT, premiere, NOW);
    const tour1 = await enCours(1);
    expect(tour1).toHaveLength(1);
    await saisir(tour1[0].id);
    const tour2 = await enCours(2);
    expect(tour2.some((m) => m.a === premiere || m.b === premiere)).toBe(false);
    // Son match du tour 1, perdu par forfait, ne prend pas de score.
    const forfait = await d1.prepare('SELECT id FROM blackminton_matches WHERE forfeit = 1').first<{ id: number }>();
    await expect(saisir(forfait!.id)).rejects.toMatchObject({ status: 409 });
  });
});
