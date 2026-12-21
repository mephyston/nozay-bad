import { describe, it, expect } from 'vitest';
import { capacityOf, finalRanking, rankPool, roundsFor, seedPools, standingsOf, validScore, type PlayedMatch } from './tournament';
import { drawFinals, drawRound, playedKeys } from './tournament-draw';

const m = (round: number, a: number, b: number, sa: number | null, sb: number | null, finalRank: number | null = null): PlayedMatch =>
  ({ round, teamAId: a, teamBId: b, scoreA: sa, scoreB: sb, finalRank });

describe('format du tournoi (RF-BLK-006)', () => {
  it('répartit en serpentin : A reçoit 1, 4, 5 et 8', () => {
    const e = seedPools([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(e.filter((x) => x.pool === 'A').map((x) => x.teamId)).toEqual([1, 4, 5, 8]);
    expect(e.filter((x) => x.pool === 'B').map((x) => x.teamId)).toEqual([2, 3, 6, 7]);
  });

  it('avec un nombre impair, la poule A compte une équipe de plus', () => {
    const e = seedPools([1, 2, 3, 4, 5, 6, 7]);
    expect(e.filter((x) => x.pool === 'A')).toHaveLength(4);
  });

  it('propose le nombre de tours qui tient : 16 équipes → 5, 12 → 6, 8 → 4 au plus', () => {
    expect(capacityOf('20:00', '22:30', 12)).toBe(12);
    expect(roundsFor(16, 7, 12)).toMatchObject({ proposed: 5, rotationsPerRound: 2 });
    expect(roundsFor(12, 7, 12)).toMatchObject({ proposed: 6, max: 6 });
    expect(roundsFor(8, 7, 12)).toMatchObject({ proposed: 4, max: 4 });
  });

  it('un score se gagne à 21, le perdant entre 0 et 20', () => {
    expect(validScore(21, 17)).toBe(true);
    expect(validScore(3, 21)).toBe(true);
    expect(validScore(21, 21)).toBe(false);
    expect(validScore(22, 20)).toBe(false);
    expect(validScore(20, 18)).toBe(false);
  });

  it('classe à la moyenne : 2 sur 2 devant 2 sur 3, puis la différence de points par match', () => {
    const entries = [1, 3, 5].map((teamId, i) => ({ teamId, pool: 'A' as const, seed: i + 1, withdrawn: false }));
    const s = standingsOf(entries, [
      m(1, 1, 2, 21, 10), m(2, 1, 4, 21, 19), m(3, 1, 6, 10, 21),
      m(2, 3, 2, 21, 0), m(3, 3, 4, 21, 0),
      m(1, 5, 4, 21, 5), m(2, 5, 6, 21, 3), m(3, 5, 8, 5, 21)
    ]);
    // 3 : 2 sur 2 ; 5 : 2 sur 3, +33 ; 1 : 2 sur 3, +2.
    expect(rankPool(s, 'A').map((x) => x.teamId)).toEqual([3, 5, 1]);
  });

  it('premier tour : la plus forte de A contre la plus forte de B, et ainsi de suite', () => {
    const entries = seedPools([1, 2, 3, 4, 5, 6, 7, 8]);
    const s = standingsOf(entries, []);
    const d = drawRound(rankPool(s, 'A'), rankPool(s, 'B'), new Set(), new Map());
    expect(d.pairs.map((p) => [p.teamAId, p.teamBId])).toEqual([[1, 2], [4, 3], [5, 6], [8, 7]]);
  });

  it('ne fait jamais rejouer deux équipes, en revenant en arrière si besoin', () => {
    const entries = seedPools([1, 2, 3, 4]);
    const tour1 = [m(1, 1, 2, 21, 10), m(1, 4, 3, 21, 10)];
    const s = standingsOf(entries, tour1);
    const d = drawRound(rankPool(s, 'A'), rankPool(s, 'B'), playedKeys(tour1), new Map());
    expect(d.pairs.map((p) => [p.teamAId, p.teamBId])).toEqual([[1, 3], [4, 2]]);
  });

  it('avec un nombre impair, le repos tourne : jamais deux fois la même avant les autres', () => {
    const entries = seedPools([1, 2, 3, 4, 5]);
    const s = standingsOf(entries, []);
    const a = rankPool(s, 'A');
    const premier = drawRound(a, rankPool(s, 'B'), new Set(), new Map());
    expect(premier.resting).toHaveLength(1);
    const rests = new Map([[premier.resting[0], 1]]);
    const second = drawRound(a, rankPool(s, 'B'), new Set(), rests);
    expect(second.resting[0]).not.toBe(premier.resting[0]);
  });

  it('finales : 1ᵉʳ contre 1ᵉʳ, 2ᵉ contre 2ᵉ ; le gagnant de la finale des 2ᵉˢ est 3ᵉ', () => {
    const entries = seedPools([1, 2, 3, 4, 5]);
    const s = standingsOf(entries, []);
    const f = drawFinals(rankPool(s, 'A'), rankPool(s, 'B'));
    expect(f.pairs.map((p) => p.finalRank)).toEqual([1, 2]);
    expect(f.leftover).not.toBeNull();
    const joue = f.pairs.map((p) => m(9, p.teamAId, p.teamBId, p.finalRank === 2 ? 10 : 21, p.finalRank === 2 ? 21 : 10, p.finalRank));
    const classement = finalRanking(joue, f.leftover)!;
    expect(classement[2]).toBe(f.pairs[1].teamBId);
    expect(classement).toHaveLength(5);
    expect(finalRanking([m(9, 1, 2, null, null, 1)], null)).toBeNull();
  });
});
