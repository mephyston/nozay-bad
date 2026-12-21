import type { Level } from './schema';
import type { PlayerRow } from './player-view';
import type { PaymentLine } from './payments';
import { includesTournament } from './evening';

/** Les équipes telles que l'organisateur les forme (RF-BLK-005) : qui est là, et leur force. */

export const LEVEL_VALUE: Record<Level, number> = { beginner: 1, intermediate: 2, confirmed: 3 };

export interface LineupPlayer {
  id: number;
  firstName: string;
  lastName: string;
  level: Level | null;
  isMinor: boolean;
  /** Payé ou offert : présent (RF-BLK-004). */
  present: boolean;
  teamId: number | null;
  /** Le groupe d'inscription (qui l'a ouvert) : un groupe veut jouer dans la même équipe (RF-BLK-005). */
  groupId: number;
  /** Le groupe veut jouer seul, sans être complété. */
  ownTeam: boolean;
}

export interface LineupTeam {
  id: number;
  name: string;
  completable: boolean;
  captainPlayerId: number | null;
  formedByOrganizer: boolean;
  players: LineupPlayer[];
  /** Les joueurs présents. */
  present: number;
  /** La moyenne des niveaux des joueurs présents ; `null` sans présent. */
  strength: number | null;
}

export interface Lineup {
  teams: LineupTeam[];
  /** Les joueurs du tournoi sans équipe, présents ou non. */
  seeking: LineupPlayer[];
}

export const levelValue = (p: { level: Level | null }) => (p.level ? LEVEL_VALUE[p.level] : 1);

export function strengthOf(players: { level: Level | null }[]): number | null {
  return players.length ? players.reduce((s, p) => s + levelValue(p), 0) / players.length : null;
}

interface TeamRowLike {
  id: number;
  name: string;
  completable: boolean;
  captainPlayerId: number | null;
  formedByOrganizer: boolean;
}

export function buildLineup(players: PlayerRow[], teams: TeamRowLike[], paid: Map<number, PaymentLine[]>): Lineup {
  // Un adulte inscrit par un autre peut inscrire à son tour : le groupe remonte au premier.
  const byId = new Map(players.map((p) => [p.id, p]));
  const rootOf = (p: PlayerRow): PlayerRow => {
    let r = p;
    for (let i = 0; i < 10 && r.registrantId !== null && byId.has(r.registrantId); i++) r = byId.get(r.registrantId)!;
    return r;
  };
  const view = (p: PlayerRow): LineupPlayer => ({
    id: p.id,
    firstName: p.firstName,
    lastName: p.lastName,
    level: p.level,
    isMinor: p.isMinor,
    present: (paid.get(p.id) ?? []).length > 0,
    teamId: p.teamId,
    groupId: rootOf(p).id,
    ownTeam: rootOf(p).teamWish === 'own'
  });
  const tournament = players.filter((p) => includesTournament(p.formula)).map(view);
  return {
    teams: teams.map((t) => {
      const members = tournament.filter((p) => p.teamId === t.id);
      const here = members.filter((p) => p.present);
      return { ...t, players: members, present: here.length, strength: strengthOf(here) };
    }),
    seeking: tournament.filter((p) => p.teamId === null)
  };
}

/**
 * Le capitaine que l'outil désigne quand l'organisateur ne l'a pas fait (RF-BLK-003) : l'adulte
 * qui a inscrit le groupe le plus nombreux de l'équipe, à défaut le premier adulte ; un présent
 * passe avant un absent. `null` sans adulte.
 */
export function captainFor(players: LineupPlayer[]): number | null {
  const size = (p: LineupPlayer) => players.filter((x) => x.groupId === p.groupId).length;
  const rank = (p: LineupPlayer) => (p.present ? 4 : 0) + (p.id === p.groupId ? 2 : 0);
  const adults = players.filter((p) => !p.isMinor);
  adults.sort((a, b) => rank(b) - rank(a) || size(b) - size(a) || a.id - b.id);
  return adults[0]?.id ?? null;
}

/** Les équipes qui entrent au tournoi : au moins un joueur présent, de la plus forte à la plus faible. */
export function tournamentTeams(lineup: Lineup): LineupTeam[] {
  return lineup.teams
    .filter((t) => t.present > 0)
    .sort((a, b) => (b.strength ?? 0) - (a.strength ?? 0) || b.present - a.present || a.id - b.id);
}
