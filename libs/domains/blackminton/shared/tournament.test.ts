import { describe, it, expect } from 'vitest';
import { estimatedMatchesPerTeam, finalRanking, finalsSchedule, pointAverage, rankStandings, seedEntries, standingsOf, validScore, winRate, type PlayedMatch } from './tournament';
import { drawFinals, pairFree, playedKeys } from './tournament-draw';

const m = (round: number, a: number, b: number, sa: number | null, sb: number | null, finalRank: number | null = null): PlayedMatch =>
  ({ round, teamAId: a, teamBId: b, scoreA: sa, scoreB: sb, finalRank });

describe('format du tournoi (RF-BLK-006)', () => {
  it('engage toutes les équipes dans une poule unique, dans l’ordre de force', () => {
    expect(seedEntries([7, 3, 9]).map((e) => [e.teamId, e.pool, e.seed])).toEqual([[7, 'A', 1], [3, 'A', 2], [9, 'A', 3]]);
  });

  it('fixe les finales 20 min avant la fin, et le dernier match de poule une durée de match avant', () => {
    const soiree = { tournamentStartsAt: '20:00', tournamentEndsAt: '22:30', finalsAt: null, matchMinutes: 12 };
    expect(finalsSchedule(soiree, '2027-01-16')).toEqual({ finalsAt: '22:10', lastPoolStart: '21:58', finalsAtLocal: '2027-01-16T22:10', poolDeadline: '2027-01-16T21:58' });
    expect(finalsSchedule({ ...soiree, finalsAt: '21:30' })).toMatchObject({ finalsAt: '21:30', lastPoolStart: '21:18' });
    // Lancées par le bouton un autre jour, peu après minuit : la date du clic l'emporte.
    expect(finalsSchedule({ ...soiree, finalsAt: '2026-12-22T00:05' }, '2027-01-16')).toMatchObject({ finalsAtLocal: '2026-12-22T00:05', poolDeadline: '2026-12-21T23:53' });
    // 10 rotations sur 7 terrains : 16 équipes jouent environ 7 matchs, 8 équipes (4 terrains) environ 9.
    expect(estimatedMatchesPerTeam(16, 7, soiree)).toBe(7);
    expect(estimatedMatchesPerTeam(8, 7, soiree)).toBe(9);
  });

  it('un score se gagne à 21, le perdant entre 0 et 20', () => {
    expect(validScore(21, 17)).toBe(true);
    expect(validScore(3, 21)).toBe(true);
    expect(validScore(21, 21)).toBe(false);
    expect(validScore(22, 20)).toBe(false);
    expect(validScore(20, 18)).toBe(false);
  });

  it('classe au taux de victoires, puis au point-average : 2 sur 2 devant 2 sur 3, puis la différence de points', () => {
    const entries = seedEntries([1, 3, 5]);
    const s = standingsOf(entries, [
      m(1, 1, 2, 21, 10), m(2, 1, 4, 21, 19), m(3, 1, 6, 10, 21),
      m(2, 3, 2, 21, 0), m(3, 3, 4, 21, 0),
      m(1, 5, 4, 21, 5), m(2, 5, 6, 21, 3), m(3, 5, 8, 5, 21)
    ]);
    // 3 : 2 sur 2 ; 5 : 2 sur 3, +18 ; 1 : 2 sur 3, +2.
    const classe = rankStandings(s);
    expect(classe.map((x) => x.teamId)).toEqual([3, 5, 1]);
    expect(winRate(classe[1])).toBeCloseTo(2 / 3);
    expect(pointAverage(classe[1])).toBe(18);
  });

  const libre = (busy: number[] = [], counts: [number, number][] = []) => ({ busy: new Set(busy), counts: new Map(counts) });
  const paires = (p: { teamAId: number; teamBId: number }[]) => p.map((x) => [x.teamAId, x.teamBId]);
  const poule = (ids: number[], joues: PlayedMatch[]) => rankStandings(standingsOf(seedEntries(ids), joues));

  it('au lancement, tout le monde est libre : 1ʳᵉ contre 2ᵉ, 3ᵉ contre 4ᵉ…', () => {
    expect(paires(pairFree(poule([1, 2, 3, 4, 5, 6], []), new Map(), libre()))).toEqual([[1, 2], [3, 4], [5, 6]]);
  });

  it('apparie les libres avec l’adversaire inédit le plus proche au classement, sans attendre les autres', () => {
    const joues = [m(1, 1, 2, 21, 10), m(1, 3, 4, 21, 10), m(1, 5, 6, null, null)];
    // Classement : 1, 3 (gagnants), 2, 4 (perdants), puis 5 et 6 qui jouent encore.
    const p = pairFree(poule([1, 2, 3, 4, 5, 6], joues), playedKeys(joues), libre([5, 6], [[1, 1], [2, 1], [3, 1], [4, 1]]));
    expect(paires(p)).toEqual([[1, 3], [2, 4]]);
  });

  it('pas de revanche tant qu’une équipe n’a pas rencontré toute la poule : elle attend', () => {
    const joues = [m(1, 1, 2, 21, 10), m(1, 3, 4, null, null)];
    expect(pairFree(poule([1, 2, 3, 4], joues), playedKeys(joues), libre([3, 4], [[1, 1], [2, 1]]))).toEqual([]);
  });

  it('une équipe qui a rencontré toute la poule rejoue un adversaire de son niveau plutôt que d’attendre', () => {
    const joues = [m(1, 1, 2, 21, 10), m(2, 1, 3, 21, 10), m(1, 3, 4, 21, 15), m(2, 2, 4, 21, 15), m(3, 2, 3, null, null)];
    // 1 a rencontré 2 et 3, pas 4 : 4 est libre, inédite, elle passe avant toute revanche.
    expect(paires(pairFree(poule([1, 2, 3, 4], joues), playedKeys(joues), libre([2, 3])))).toEqual([[1, 4]]);
    const tous = [...joues.slice(0, 4), m(3, 1, 4, 21, 5), m(3, 2, 3, 21, 18)];
    // Tout le monde a tout vu : 1ᵉʳ contre 2ᵉ, 3ᵉ contre 4ᵉ, en revanche.
    expect(paires(pairFree(poule([1, 2, 3, 4], tous), playedKeys(tous), libre()))).toEqual([[1, 2], [3, 4]]);
  });

  it('avec une équipe de trop, celle qui a le moins joué passe d’abord', () => {
    const joues = [m(1, 1, 2, 21, 10), m(1, 3, 4, null, null)];
    const p = pairFree(poule([1, 2, 3, 4, 5], joues), playedKeys(joues), libre([3, 4], [[1, 1], [2, 1]]));
    expect(p).toHaveLength(1);
    expect([p[0].teamAId, p[0].teamBId]).toContain(5);
  });

  it('finales : 1ᵉʳ contre 2ᵉ, 3ᵉ contre 4ᵉ ; la 5ᵉ garde son rang ; une équipe retirée n’en joue pas', () => {
    const classe = poule([1, 2, 3, 4, 5, 6], []);
    classe[1] = { ...classe[1], withdrawn: true };
    const f = drawFinals(classe);
    expect(f.map((p) => [p.teamAId, p.teamBId, p.finalRank])).toEqual([[1, 3, 1], [4, 5, 2]]);
    const joue = [m(9, 1, 3, 10, 21, 1), m(9, 4, 5, 21, 10, 2)];
    expect(finalRanking(joue, [6, 2])).toEqual([3, 1, 4, 5, 6, 2]);
    expect(finalRanking([m(9, 1, 3, null, null, 1)], [])).toBeNull();
  });
});
