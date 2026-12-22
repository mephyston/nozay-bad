import type { Standing } from './tournament';

/** Les appariements au fil des matchs et les finales (RF-BLK-006). Pur : il ne lit ni n'écrit rien. */

export interface Pairing {
  teamAId: number;
  teamBId: number;
  finalRank: number | null;
}

/** Une rencontre, quel que soit le côté de chacun. */
const key = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

/** Les rencontres de poule déjà jouées ou prévues, et combien de fois : `x-y` → n. */
export const playedKeys = (matches: { teamAId: number; teamBId: number; finalRank: number | null }[]) => {
  const played = new Map<string, number>();
  for (const m of matches) if (m.finalRank === null) played.set(key(m.teamAId, m.teamBId), (played.get(key(m.teamAId, m.teamBId)) ?? 0) + 1);
  return played;
};

export interface Availability {
  /** Les équipes qui ont un match en cours ou à venir. */
  busy: Set<number>;
  /** Les matchs de poule de chaque équipe, joués ou prévus. */
  counts: Map<number, number>;
}

/**
 * Les matchs à ajouter maintenant, entre équipes libres : ni en jeu, ni attendues sur un terrain.
 *
 * Les équipes passent par ordre de priorité : celle qui a joué le moins de matchs d'abord (elle a
 * attendu), puis la mieux classée. Chacune prend, parmi les libres qu'elle n'a pas encore
 * rencontrées, celle dont le rang est le plus proche du sien (à égalité, la mieux classée) : les
 * gagnants retrouvent les gagnants. Une équipe qui a rencontré toute la poule — ou face à une
 * telle équipe — rejoue un adversaire de son niveau, le moins souvent rencontré, plutôt que
 * d'attendre. Au lancement, tout le monde est libre : 1ʳᵉ contre 2ᵉ, 3ᵉ contre 4ᵉ…
 * `ranked` : la poule classée (`rankStandings`).
 */
export function pairFree(ranked: Standing[], played: Map<string, number>, { busy, counts }: Availability): Pairing[] {
  const actives = ranked.filter((s) => !s.withdrawn);
  const rang = new Map(actives.map((s, i) => [s.teamId, i]));
  const fois = (x: number, y: number) => played.get(key(x, y)) ?? 0;
  const aToutVu = (x: number) => actives.every((y) => y.teamId === x || fois(x, y.teamId) > 0);
  const libres = actives
    .filter((s) => !busy.has(s.teamId))
    .sort((x, y) => (counts.get(x.teamId) ?? 0) - (counts.get(y.teamId) ?? 0) || rang.get(x.teamId)! - rang.get(y.teamId)!);
  const pris = new Set<number>();
  const pairs: Pairing[] = [];
  const apparier = (revanche: boolean) => {
    for (const x of libres) {
      if (pris.has(x.teamId)) continue;
      const rx = rang.get(x.teamId)!;
      const y = libres
        .filter((c) => c.teamId !== x.teamId && !pris.has(c.teamId) && (revanche ? aToutVu(x.teamId) || aToutVu(c.teamId) : fois(x.teamId, c.teamId) === 0))
        .sort((c, d) => Math.abs(rang.get(c.teamId)! - rx) - Math.abs(rang.get(d.teamId)! - rx) || fois(x.teamId, c.teamId) - fois(x.teamId, d.teamId) || rang.get(c.teamId)! - rang.get(d.teamId)!)[0];
      if (!y) continue;
      pris.add(x.teamId);
      pris.add(y.teamId);
      // La mieux classée des deux s'inscrit en premier.
      const [premier, second] = rang.get(x.teamId)! < rang.get(y.teamId)! ? [x, y] : [y, x];
      pairs.push({ teamAId: premier.teamId, teamBId: second.teamId, finalRank: null });
    }
  };
  apparier(false);
  apparier(true);
  return pairs;
}

/**
 * Les finales de classement, d'après la poule classée : 1ᵉʳ contre 2ᵉ pour la 1ʳᵉ place, 3ᵉ
 * contre 4ᵉ pour la 3ᵉ… Avec un nombre impair, la dernière garde son rang sans finale ; une
 * équipe retirée n'en joue pas.
 */
export function drawFinals(ranked: Standing[]): Pairing[] {
  const actives = ranked.filter((s) => !s.withdrawn);
  return Array.from({ length: Math.floor(actives.length / 2) }, (_, i) => ({ teamAId: actives[2 * i].teamId, teamBId: actives[2 * i + 1].teamId, finalRank: i + 1 }));
}
