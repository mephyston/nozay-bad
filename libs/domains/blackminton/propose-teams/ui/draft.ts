import { strengthOf, type Lineup, type LineupPlayer, type LineupTeam } from '../../shared/lineup';
import type { Formation } from '../../shared/formation';
import { TEAM_MAX } from '../../shared/teams';

/**
 * L'aperçu de la formation, posé sur le tableau des équipes (RF-BLK-005). Rien n'est écrit :
 * chaque joueur en recherche d'équipe a une cible, `t<id>` une équipe existante, `n<i>` une
 * équipe nouvelle, `''` aucune. L'organisateur glisse les joueurs proposés, puis valide.
 */
export type Draft = Record<number, string>;

export function draftFrom(p: Formation): Draft {
  const d: Draft = {};
  for (const c of p.completions) for (const id of c.playerIds) d[id] = `t${c.teamId}`;
  p.newTeams.forEach((t, i) => t.playerIds.forEach((id) => (d[id] = `n${i}`)));
  return d;
}

const withPlayers = (team: LineupTeam, players: LineupPlayer[]): LineupTeam => {
  const here = players.filter((p) => p.present);
  return { ...team, players, present: here.length, strength: strengthOf(here) };
};

export interface DraftView {
  /** Les équipes existantes, joueurs proposés compris. */
  teams: LineupTeam[];
  /** Les équipes nouvelles de l'aperçu, sous un identifiant négatif. */
  created: LineupTeam[];
  /** Les joueurs en recherche d'équipe que l'aperçu ne place pas. */
  seeking: LineupPlayer[];
}

/** Le tableau tel qu'il serait, aperçu appliqué ; sans aperçu, le tableau tel qu'il est. */
export function viewOf(lineup: Lineup, draft: Draft | null): DraftView {
  if (!draft) return { teams: lineup.teams, created: [], seeking: lineup.seeking };
  const at = (key: string) => lineup.seeking.filter((p) => draft[p.id] === key);
  const keys = [...new Set(Object.values(draft).filter((k) => k.startsWith('n')))].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  return {
    teams: lineup.teams.map((t) => withPlayers(t, [...t.players, ...at(`t${t.id}`)])),
    created: keys.map((k, i) => withPlayers({ id: -1 - Number(k.slice(1)), name: `Nouvelle équipe ${i + 1}`, completable: true, captainPlayerId: null, formedByOrganizer: true, players: [], present: 0, strength: null }, at(k))),
    seeking: lineup.seeking.filter((p) => !draft[p.id])
  };
}

/** La cible d'une équipe affichée : une équipe nouvelle porte un identifiant négatif. */
export const keyOf = (teamId: number) => (teamId < 0 ? `n${-1 - teamId}` : `t${teamId}`);

/** La cible d'une équipe nouvelle de plus. */
export const nextNew = (draft: Draft) => `n${Math.max(-1, ...Object.values(draft).filter((k) => k.startsWith('n')).map((k) => Number(k.slice(1)))) + 1}`;

/** Ces joueurs entrent-ils dans cette équipe sans dépasser 6 ? */
export const roomFor = (team: LineupTeam, ids: number[]) => team.players.filter((p) => !ids.includes(p.id)).length + ids.length <= TEAM_MAX;

/** Ce que l'aperçu écrit, à la validation. */
export function toInput(draft: Draft) {
  const by = (prefix: string) => {
    const out = new Map<string, number[]>();
    for (const [id, k] of Object.entries(draft)) if (k.startsWith(prefix)) out.set(k, [...(out.get(k) ?? []), Number(id)]);
    return [...out];
  };
  return {
    completions: by('t').map(([k, playerIds]) => ({ teamId: Number(k.slice(1)), playerIds })),
    newTeams: by('n').map(([, playerIds]) => ({ playerIds }))
  };
}
