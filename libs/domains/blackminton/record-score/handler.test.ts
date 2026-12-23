import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { recordScore } from './handler';
import { EVENT, NOW, openRegistrations, presentTeams } from '../shared/test-fixtures';
import { launchTournament } from '../launch-tournament/handler';
import { getTournament } from '../get-tournament/handler';
import { withdrawTeam } from '../withdraw-team/handler';

/** 22 h 05 à Paris le soir du tournoi : plus aucun match de poule ne commence après 21 h 58. */
const TARD = new Date('2027-01-16T21:05:00Z');

type Ligne = { id: number; a: number; b: number; court: number | null; rank: number | null };

// Le parcours complet se teste ici : lancer, saisir, laisser l'outil apparier, finir.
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

  /** Les matchs sans score, dans l'ordre de la file : ceux sur un terrain, puis ceux qui attendent. */
  const ouverts = async () =>
    (await d1.prepare('SELECT id, team_a_id AS a, team_b_id AS b, court, final_rank AS rank FROM blackminton_matches WHERE score_a IS NULL ORDER BY round, position').all<Ligne>()).results;
  const tous = async () =>
    (await d1.prepare('SELECT id, team_a_id AS a, team_b_id AS b, court, final_rank AS rank FROM blackminton_matches ORDER BY round, position').all<Ligne>()).results;
  const saisir = (matchId: number, scoreA = 21, scoreB = 15, quand = NOW) => recordScore(db, EVENT, { matchId, scoreA, scoreB, scoredBy: 'orga@example.org' }, quand);
  const lancer = () => launchTournament(db, EVENT, { launchedBy: 'o' }, new Date('2027-01-16T17:00:00Z'));

  it('apparie les équipes libérées au fil des scores, puis les finales à l’heure, puis le classement final', async () => {
    await presentTeams(d1, eveningId, 4);
    await lancer();
    const [m1, m2] = await ouverts();
    // Les deux équipes libérées se sont déjà rencontrées, et d'autres restent à rencontrer : elles attendent.
    expect((await saisir(m1.id)).scheduled).toBeNull();
    // Le second score libère des adversaires inédits : deux matchs, aussitôt sur les terrains.
    expect((await saisir(m2.id)).scheduled).toEqual({ matches: 2, finals: false });
    const second = await ouverts();
    expect(second.map((m) => m.court)).toEqual([1, 2]);
    for (const m of second) expect([m1, m2].some((x) => x.a === m.a && x.b === m.b)).toBe(false);
    // Passé l'heure du dernier match de poule : plus rien n'est apparié, les finales attendent le dernier score.
    expect((await saisir(second[0].id, 21, 15, TARD)).scheduled).toBeNull();
    expect((await saisir(second[1].id, 21, 15, TARD)).scheduled).toEqual({ matches: 2, finals: true });
    const finales = await ouverts();
    expect(finales.map((m) => m.rank)).toEqual([1, 2]);
    await saisir(finales[0].id, 21, 15, TARD);
    await saisir(finales[1].id, 10, 21, TARD);
    const view = await getTournament(db, EVENT, TARD);
    expect(view.launched && view.stage).toBe('done');
    expect(view.launched && view.ranking?.map((r) => r.id)).toEqual([finales[0].a, finales[0].b, finales[1].b, finales[1].a]);
  });

  it('un match apparié attend un terrain ; passé l’heure, le terrain libéré ne lui revient plus et il est annulé', async () => {
    await d1.prepare('UPDATE blackminton_evenings SET courts = 2').run();
    await presentTeams(d1, eveningId, 8);
    await lancer();
    const premiers = await ouverts();
    expect(premiers.map((m) => m.court)).toEqual([1, 2, null, null]);
    await expect(saisir(premiers[0].id, 21, 21)).rejects.toThrow('Un match se gagne à 21, le perdant a moins de 21.');
    await saisir(premiers[1].id);
    // Le terrain 2 passe au match qui attend depuis le plus longtemps.
    expect((await ouverts()).find((m) => m.id === premiers[2].id)?.court).toBe(2);
    const view = await getTournament(db, EVENT, NOW);
    expect(view.launched && view.onCourt.map((m) => m.court)).toEqual([1, 2]);
    expect(view.launched && view.upcoming.map((m) => m.id)).toEqual([premiers[3].id]);
    expect(view.launched && view.results.map((m) => m.id)).toEqual([premiers[1].id]);
    // Le chronomètre de l'admin : un match sur un terrain sait depuis quand, celui qui attend non.
    expect(view.launched && view.onCourt.every((m) => m.courtAt !== null)).toBe(true);
    expect(view.launched && view.upcoming.map((m) => m.courtAt)).toEqual([null]);
    expect(view.launched && view.matchMinutes).toBe(12);
    await saisir(premiers[0].id, 21, 15, TARD);
    expect((await ouverts()).map((m) => [m.id, m.court])).toEqual([[premiers[2].id, 2]]);
  });

  it('un score se corrige à tout moment, même après de nouveaux appariements', async () => {
    await presentTeams(d1, eveningId, 4);
    await lancer();
    const [m1, m2] = await ouverts();
    await saisir(m1.id);
    await saisir(m2.id);
    await saisir(m1.id, 12, 21);
    const score = await d1.prepare('SELECT score_a AS a, score_b AS b FROM blackminton_matches WHERE id = ?').bind(m1.id).first<{ a: number; b: number }>();
    expect(score).toEqual({ a: 12, b: 21 });
  });

  it("une équipe retirée perd ses matchs 21-0 et n'est plus appariée", async () => {
    const [premiere] = await presentTeams(d1, eveningId, 4);
    await lancer();
    await withdrawTeam(db, EVENT, premiere, NOW);
    const restants = await ouverts();
    expect(restants).toHaveLength(1);
    await saisir(restants[0].id);
    expect((await tous()).filter((m) => m.a === premiere || m.b === premiere)).toHaveLength(1);
    // Son match, perdu par forfait, ne prend pas de score.
    const forfait = await d1.prepare('SELECT id FROM blackminton_matches WHERE forfeit = 1').first<{ id: number }>();
    await expect(saisir(forfait!.id)).rejects.toMatchObject({ status: 409 });
  });
});
