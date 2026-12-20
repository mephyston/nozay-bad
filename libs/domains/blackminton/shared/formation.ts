import { levelValue, strengthOf, type Lineup, type LineupPlayer } from './lineup';
import { TEAM_MAX, TEAM_MIN } from './teams';

/** La proposition de formation des équipes (RF-BLK-005). Pure : rien n'est écrit. */

export interface Formation {
  /** Des joueurs en recherche d'équipe ajoutés à une équipe existante. */
  completions: { teamId: number; playerIds: number[] }[];
  /** Des équipes nouvelles, formées de joueurs en recherche d'équipe. */
  newTeams: { playerIds: number[] }[];
  /** Des équipes de moins de 3 présents que l'outil ne complète pas : à régler à la main. */
  incomplete: number[];
  /** Des présents restés sans place : à placer à la main. */
  unplaced: number[];
}

/** Un mélange reproductible : « Relancer » change d'essai, et donc d'ordre entre joueurs de même niveau. */
function shuffled<T>(items: T[], seed: number): T[] {
  let state = (seed * 2654435761) >>> 0 || 1;
  const next = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Combien d'équipes former avec `count` joueurs : des équipes de 3 à 5, au plus près de 4,
 * et, si possible, un total d'équipes pair (`others` : les équipes déjà engagées). Pour la
 * parité, l'outil accepte des équipes de 3 à 6.
 */
export function formedCount(count: number, others: number): number {
  if (count < TEAM_MIN) return 0;
  const range = (min: number, max: number) => {
    const out: number[] = [];
    for (let t = Math.ceil(count / max); t <= Math.floor(count / min); t++) out.push(t);
    return out;
  };
  const closest = (ts: number[]) => [...ts].sort((a, b) => Math.abs(a - count / 4) - Math.abs(b - count / 4) || b - a)[0];
  const usual = range(TEAM_MIN, 5);
  const even = (t: number) => (others + t) % 2 === 0;
  return closest(usual.filter(even)) ?? closest(range(TEAM_MIN, TEAM_MAX).filter(even)) ?? closest(usual) ?? 1;
}

export function proposeFormation(lineup: Lineup, essai = 0): Formation {
  const order = (players: LineupPlayer[]) => shuffled(players, essai + 1).sort((a, b) => levelValue(b) - levelValue(a));
  let free = order(lineup.seeking.filter((p) => p.present));
  const present = new Map(lineup.teams.map((t) => [t.id, t.players.filter((p) => p.present)]));
  const completions = new Map<number, number[]>();
  const add = (teamId: number, p: LineupPlayer) => {
    completions.set(teamId, [...(completions.get(teamId) ?? []), p.id]);
    present.set(teamId, [...(present.get(teamId) ?? []), p]);
  };

  // 1. Compléter les équipes complétables de moins de 3 présents, la plus faible d'abord.
  const small = lineup.teams
    .filter((t) => t.completable && t.present < TEAM_MIN && t.players.length < TEAM_MAX)
    .sort((a, b) => (a.strength ?? 0) - (b.strength ?? 0));
  for (const team of small) {
    while (free.length > 0 && present.get(team.id)!.length < TEAM_MIN && team.players.length + (completions.get(team.id)?.length ?? 0) < TEAM_MAX) {
      add(team.id, free.shift()!);
    }
  }

  // 2. Former des équipes avec les autres, en serpentin par niveau : un confirmé par équipe tant que possible.
  const engaged = lineup.teams.filter((t) => present.get(t.id)!.length > 0).length;
  const t = formedCount(free.length, engaged);
  const newTeams: LineupPlayer[][] = Array.from({ length: t }, () => []);
  const sizes = newTeams.map((_, i) => Math.floor(free.length / t) + (i < free.length % t ? 1 : 0));
  let i = 0;
  let step = 1;
  for (const p of t > 0 ? free : []) {
    while (newTeams[i].length >= sizes[i]) [i, step] = advance(i, step, t);
    newTeams[i].push(p);
    [i, step] = advance(i, step, t);
  }
  if (t > 0) free = [];

  // Un ou deux restants : ils complètent les équipes complétables les plus petites, jusqu'à 5.
  for (const p of [...free]) {
    const target = lineup.teams
      .filter((team) => team.completable && present.get(team.id)!.length >= 1 && team.players.length + (completions.get(team.id)?.length ?? 0) < 5)
      .sort((a, b) => present.get(a.id)!.length - present.get(b.id)!.length || (strengthOf(present.get(a.id)!) ?? 0) - (strengthOf(present.get(b.id)!) ?? 0))[0];
    if (!target) break;
    add(target.id, p);
    free = free.filter((x) => x.id !== p.id);
  }

  return {
    completions: [...completions].map(([teamId, playerIds]) => ({ teamId, playerIds })),
    newTeams: newTeams.map((team) => ({ playerIds: team.map((p) => p.id) })),
    incomplete: lineup.teams.filter((team) => present.get(team.id)!.length < TEAM_MIN).map((team) => team.id),
    unplaced: free.map((p) => p.id)
  };
}

/** Le serpentin : 0, 1, … t−1, t−1, … 1, 0, 0, 1… */
function advance(i: number, step: number, t: number): [number, number] {
  if (t === 1) return [0, 1];
  const next = i + step;
  if (next >= t) return [t - 1, -1];
  if (next < 0) return [0, 1];
  return [next, step];
}
