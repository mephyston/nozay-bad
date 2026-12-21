import type { Standing } from './tournament';

/** Le tirage d'un tour et des finales (RF-BLK-006). Pur : il ne lit ni n'écrit rien. */

export interface Pairing {
  teamAId: number;
  teamBId: number;
  finalRank: number | null;
}

export interface Draw {
  pairs: Pairing[];
  resting: number[];
}

const key = (a: number, b: number) => `${a}-${b}`;

/** Les rencontres déjà jouées, dans les tours : `A-B`. */
export const playedKeys = (matches: { teamAId: number; teamBId: number; finalRank: number | null }[]) =>
  new Set(matches.filter((m) => m.finalRank === null).map((m) => key(m.teamAId, m.teamBId)));

/**
 * Un tour : chaque équipe de A, dans l'ordre de son classement, rencontre l'équipe de B la
 * mieux classée encore libre qu'elle n'a pas déjà jouée. Le tirage revient en arrière s'il
 * s'enferme ; sans issue, il accepte une revanche plutôt que de laisser une équipe sans match.
 *
 * Avec des poules inégales, les équipes en trop se reposent : les moins bien classées de
 * celles qui ont eu le moins de repos. `rests` : le nombre de repos de chaque équipe.
 */
export function drawRound(poolA: Standing[], poolB: Standing[], played: Set<string>, rests: Map<number, number>): Draw {
  let a = poolA.filter((s) => !s.withdrawn);
  let b = poolB.filter((s) => !s.withdrawn);
  const resting: number[] = [];
  const shed = (side: Standing[], count: number) => {
    const out = [...side]
      .map((s, rank) => ({ s, rank }))
      .sort((x, y) => (rests.get(x.s.teamId) ?? 0) - (rests.get(y.s.teamId) ?? 0) || y.rank - x.rank)
      .slice(0, count)
      .map((x) => x.s.teamId);
    resting.push(...out);
    return side.filter((s) => !out.includes(s.teamId));
  };
  if (a.length > b.length) a = shed(a, a.length - b.length);
  if (b.length > a.length) b = shed(b, b.length - a.length);

  const pairs = match(a, b, played, true) ?? match(a, b, played, false) ?? [];
  return { pairs: pairs.map(([x, y]) => ({ teamAId: x, teamBId: y, finalRank: null })), resting };
}

/** Recherche en profondeur, bornée : avec quinze équipes par poule au plus, elle reste instantanée. */
function match(a: Standing[], b: Standing[], played: Set<string>, noRematch: boolean): [number, number][] | null {
  const used = new Set<number>();
  const pairs: [number, number][] = [];
  let budget = 200_000;
  const walk = (i: number): boolean => {
    if (i === a.length) return true;
    for (const candidate of b) {
      if (--budget < 0) return false;
      if (used.has(candidate.teamId)) continue;
      if (noRematch && played.has(key(a[i].teamId, candidate.teamId))) continue;
      used.add(candidate.teamId);
      pairs.push([a[i].teamId, candidate.teamId]);
      if (walk(i + 1)) return true;
      pairs.pop();
      used.delete(candidate.teamId);
    }
    return false;
  };
  return walk(0) ? pairs : null;
}

/**
 * Les finales de classement : le 1ᵉʳ de A contre le 1ᵉʳ de B, le 2ᵉ contre le 2ᵉ… L'équipe
 * en trop de la poule la plus garnie n'a pas de finale : elle est classée dernière.
 */
export function drawFinals(poolA: Standing[], poolB: Standing[]): { pairs: Pairing[]; leftover: number | null } {
  const n = Math.min(poolA.length, poolB.length);
  const pairs = Array.from({ length: n }, (_, i) => ({ teamAId: poolA[i].teamId, teamBId: poolB[i].teamId, finalRank: i + 1 }));
  const longer = poolA.length > n ? poolA : poolB;
  return { pairs, leftover: longer.length > n ? longer[n].teamId : null };
}
