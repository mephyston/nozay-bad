import type { Pool } from './tournament-schema';

/** Règles pures du tournoi (RF-BLK-006) : poules, nombre de tours, classement, score. */

export const WINNING_SCORE = 21;

export interface Entry {
  teamId: number;
  pool: Pool;
  seed: number;
  withdrawn: boolean;
}

export interface PlayedMatch {
  round: number;
  finalRank: number | null;
  teamAId: number;
  teamBId: number;
  scoreA: number | null;
  scoreB: number | null;
}

export interface Standing {
  teamId: number;
  pool: Pool;
  seed: number;
  withdrawn: boolean;
  played: number;
  wins: number;
  pointsFor: number;
  pointsAgainst: number;
}

/**
 * Le serpentin : les équipes, de la plus forte à la plus faible, vont en A, B, B, A, A, B…
 * Avec un nombre impair, la poule la plus garnie s'appelle A.
 */
export function seedPools(teamIdsByForce: number[]): Entry[] {
  const entries = teamIdsByForce.map((teamId, i): Entry => {
    const forward = Math.floor(i / 2) % 2 === 0;
    const first = i % 2 === 0;
    return { teamId, pool: first === forward ? 'A' : 'B', seed: i + 1, withdrawn: false };
  });
  const inA = entries.filter((e) => e.pool === 'A').length;
  if (inA * 2 >= entries.length) return entries;
  return entries.map((e) => ({ ...e, pool: e.pool === 'A' ? 'B' : 'A' }));
}

/**
 * Combien de tours tiennent dans la soirée : un tour de n équipes compte ⌊n/2⌋ matchs, soit
 * ⌈matchs / terrains⌉ rotations, et les finales autant. Jamais plus de tours que d'équipes
 * dans la poule B : au-delà, une équipe rejouerait un adversaire.
 */
export function roundsFor(teams: number, courts: number, capacity: number): { proposed: number; max: number; rotationsPerRound: number } {
  const max = Math.max(1, Math.floor(teams / 2));
  const rotationsPerRound = Math.max(1, Math.ceil(Math.floor(teams / 2) / Math.max(1, courts)));
  const fit = Math.floor((capacity - rotationsPerRound) / rotationsPerRound);
  return { proposed: Math.max(1, Math.min(max, fit)), max, rotationsPerRound };
}

/** Les rotations disponibles : la durée du tournoi divisée par celle d'un match. */
export function capacityOf(startsAt: string, endsAt: string, matchMinutes: number): number {
  const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
  return Math.max(0, Math.floor((minutes(endsAt) - minutes(startsAt)) / Math.max(1, matchMinutes)));
}

/** Un score valide : un vainqueur à 21, un perdant entre 0 et 20. */
export function validScore(a: number, b: number): boolean {
  const ok = (w: number, l: number) => w === WINNING_SCORE && Number.isInteger(l) && l >= 0 && l < WINNING_SCORE;
  return ok(a, b) || ok(b, a);
}

/** Les bilans des tours (les finales n'y comptent pas). */
export function standingsOf(entries: Entry[], matches: PlayedMatch[]): Standing[] {
  const map = new Map(entries.map((e) => [e.teamId, { ...e, played: 0, wins: 0, pointsFor: 0, pointsAgainst: 0 } as Standing]));
  for (const m of matches) {
    if (m.finalRank !== null || m.scoreA === null || m.scoreB === null) continue;
    const a = map.get(m.teamAId);
    const b = map.get(m.teamBId);
    for (const [s, mine, theirs] of [[a, m.scoreA, m.scoreB], [b, m.scoreB, m.scoreA]] as const) {
      if (!s) continue;
      s.played += 1;
      s.pointsFor += mine;
      s.pointsAgainst += theirs;
      if (mine > theirs) s.wins += 1;
    }
  }
  return [...map.values()];
}

/**
 * Le classement d'une poule : taux de victoires, puis différence de points par match joué,
 * puis le rang de force au lancement. À la moyenne : un repos ne pénalise ni n'avantage.
 * Une équipe retirée passe en dernier. Avant tout match, le classement est celui de la force.
 */
export function rankPool(standings: Standing[], pool: Pool): Standing[] {
  const rate = (s: Standing) => (s.played ? s.wins / s.played : 0);
  const diff = (s: Standing) => (s.played ? (s.pointsFor - s.pointsAgainst) / s.played : 0);
  return standings
    .filter((s) => s.pool === pool)
    .sort((x, y) => Number(x.withdrawn) - Number(y.withdrawn) || rate(y) - rate(x) || diff(y) - diff(x) || x.seed - y.seed);
}

/**
 * Le classement final, une fois les finales jouées : le gagnant de la finale du rang r est
 * classé 2r − 1, le perdant 2r ; une équipe sans adversaire de finale, dernière.
 */
export function finalRanking(finals: PlayedMatch[], leftover: number | null): number[] | null {
  if (finals.some((m) => m.scoreA === null || m.scoreB === null)) return null;
  const ranked = [...finals]
    .sort((x, y) => (x.finalRank ?? 0) - (y.finalRank ?? 0))
    .flatMap((m) => ((m.scoreA ?? 0) > (m.scoreB ?? 0) ? [m.teamAId, m.teamBId] : [m.teamBId, m.teamAId]));
  return leftover === null ? ranked : [...ranked, leftover];
}
