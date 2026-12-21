import { shortName } from './teams';
import type { PlayerRow } from './player-view';
import type { TeamRow } from './team.repository';

/**
 * L'équipe d'un joueur vue du portail, une fois formée par l'organisateur (RF-BLK-003) :
 * son nom et ses coéquipiers, prénom et initiale. Ni code, ni réglage : le portail ne
 * gère pas les équipes.
 */
export interface TeamView {
  id: number;
  name: string;
  members: { id: number; name: string; isCaptain: boolean }[];
}

export function toTeamView(team: TeamRow, members: PlayerRow[]): TeamView {
  return {
    id: team.id,
    name: team.name,
    members: members.map((m) => ({ id: m.id, name: shortName(m.firstName, m.lastName), isCaptain: team.captainPlayerId === m.id }))
  };
}
