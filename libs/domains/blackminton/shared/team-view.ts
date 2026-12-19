import { shortName, TEAM_MAX, TEAM_MIN } from './teams';
import type { PlayerRow } from './player-view';
import type { TeamRow } from './team.repository';

/** Une équipe vue par ses membres (RF-BLK-003) : prénom et initiale, capitaine signalé. */
export interface TeamView {
  id: number;
  name: string;
  /** À partager pour que d'autres rejoignent ; il ne change jamais. */
  code: string;
  completable: boolean;
  members: { id: number; name: string; isMinor: boolean; isCaptain: boolean }[];
  /** Moins de 3 joueurs : l'équipe devra être complétée avant le tournoi. */
  incomplete: boolean;
  full: boolean;
}

export function toTeamView(team: TeamRow, members: PlayerRow[]): TeamView {
  return {
    id: team.id,
    name: team.name,
    code: team.code,
    completable: team.completable,
    members: members.map((m) => ({ id: m.id, name: shortName(m.firstName, m.lastName), isMinor: m.isMinor, isCaptain: team.captainPlayerId === m.id })),
    incomplete: members.length < TEAM_MIN,
    full: members.length >= TEAM_MAX
  };
}
