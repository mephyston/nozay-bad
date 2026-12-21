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

/**
 * Les présents en recherche d'équipe, par groupe d'inscription : un groupe veut jouer ensemble
 * et ne se sépare jamais. Au-delà de 6, il est coupé en parts de 6. Les plus gros d'abord,
 * puis les plus forts : les groupes trouvent leur place avant que les équipes ne se remplissent.
 */
function unitsOf(players: LineupPlayer[], essai: number): LineupPlayer[][] {
  const groups = new Map<number, LineupPlayer[]>();
  for (const p of players) groups.set(p.groupId, [...(groups.get(p.groupId) ?? []), p]);
  const units = [...groups.values()].flatMap((g) => Array.from({ length: Math.ceil(g.length / TEAM_MAX) }, (_, i) => g.slice(i * TEAM_MAX, (i + 1) * TEAM_MAX)));
  const mean = (u: LineupPlayer[]) => u.reduce((s, p) => s + levelValue(p), 0) / u.length;
  return shuffled(units, essai + 1).sort((a, b) => b.length - a.length || mean(b) - mean(a));
}

export function proposeFormation(lineup: Lineup, essai = 0): Formation {
  // Un groupe qui veut jouer seul forme sa propre équipe, dès 3 présents ; en deçà, il sera complété.
  const units = unitsOf(lineup.seeking.filter((p) => p.present), essai);
  const own = units.filter((u) => u[0].ownTeam && u.length >= TEAM_MIN);
  let free = units.filter((u) => !own.includes(u));
  const present = new Map(lineup.teams.map((t) => [t.id, t.players.filter((p) => p.present)]));
  const completions = new Map<number, number[]>();
  const sizeOf = (teamId: number) => lineup.teams.find((t) => t.id === teamId)!.players.length + (completions.get(teamId)?.length ?? 0);
  const add = (teamId: number, unit: LineupPlayer[]) => {
    completions.set(teamId, [...(completions.get(teamId) ?? []), ...unit.map((p) => p.id)]);
    present.set(teamId, [...present.get(teamId)!, ...unit]);
    free = free.filter((u) => u !== unit);
  };

  // 1. Compléter les équipes complétables de moins de 3 présents, la plus faible d'abord.
  const small = lineup.teams
    .filter((t) => t.completable && t.present < TEAM_MIN && t.players.length < TEAM_MAX)
    .sort((a, b) => (a.strength ?? 0) - (b.strength ?? 0));
  for (const team of small) {
    let unit: LineupPlayer[] | undefined;
    while (present.get(team.id)!.length < TEAM_MIN && (unit = free.find((u) => sizeOf(team.id) + u.length <= TEAM_MAX))) add(team.id, unit);
  }

  // 2. Former des équipes avec les autres : chaque groupe va dans l'équipe qui a le plus de
  // place, à place égale la plus faible. Les joueurs seuls, rangés par niveau, équilibrent.
  const engaged = lineup.teams.filter((t) => present.get(t.id)!.length > 0).length + own.length;
  const count = free.reduce((n, u) => n + u.length, 0);
  const t = formedCount(count, engaged);
  const formed: LineupPlayer[][] = Array.from({ length: t }, () => []);
  const sizes = formed.map((_, i) => Math.floor(count / Math.max(t, 1)) + (i < count % Math.max(t, 1) ? 1 : 0));
  const left: LineupPlayer[][] = [];
  for (const unit of t > 0 ? free : []) {
    const room = (i: number, cap: number) => cap - formed[i].length;
    const pick = (cap: (i: number) => number) =>
      formed.map((_, i) => i).filter((i) => room(i, cap(i)) >= unit.length)
        .sort((a, b) => room(b, cap(b)) - room(a, cap(a)) || (strengthOf(formed[a]) ?? 0) - (strengthOf(formed[b]) ?? 0))[0];
    // D'abord dans la taille visée ; sinon jusqu'à 5, puis 6, plutôt que de couper un groupe.
    const i = pick((k) => sizes[k]) ?? pick(() => 5) ?? pick(() => TEAM_MAX);
    if (i === undefined) left.push(unit);
    else formed[i].push(...unit);
  }
  if (t > 0) free = left;

  // 3. Les restants complètent les équipes complétables les plus petites, jusqu'à 5.
  for (const unit of [...free]) {
    const target = lineup.teams
      .filter((team) => team.completable && present.get(team.id)!.length >= 1 && sizeOf(team.id) + unit.length <= 5)
      .sort((a, b) => present.get(a.id)!.length - present.get(b.id)!.length || (strengthOf(present.get(a.id)!) ?? 0) - (strengthOf(present.get(b.id)!) ?? 0))[0];
    if (target) add(target.id, unit);
  }

  return {
    completions: [...completions].map(([teamId, playerIds]) => ({ teamId, playerIds })),
    newTeams: [...own, ...formed.filter((team) => team.length > 0)].map((team) => ({ playerIds: team.map((p) => p.id) })),
    incomplete: lineup.teams.filter((team) => present.get(team.id)!.length < TEAM_MIN).map((team) => team.id),
    unplaced: free.flat().map((p) => p.id)
  };
}
