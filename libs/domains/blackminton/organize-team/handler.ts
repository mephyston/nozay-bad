import { AppError, type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { organizerEvening } from '../shared/organizer';
import { TeamRepository } from '../shared/team.repository';
import { drawTeamName } from '../shared/team-names';
import { teamNameKey } from '../shared/teams';
import { OrganizeTeamRepository } from './repository';

export interface OrganizeTeamInput {
  teamId: number;
  /** Un adulte de l'équipe, ou `null` pour n'en désigner aucun. */
  captainPlayerId?: number | null;
  redrawName?: boolean;
  completable?: boolean;
}

/**
 * L'organisateur règle une équipe (RF-BLK-003, RF-BLK-005) : il désigne le capitaine, lui tire
 * un autre nom dans la liste, la rend complétable ou non. Jusqu'à la clôture de la soirée.
 */
export async function organizeTeam(db: Db, event: EventInfo | null | undefined, input: OrganizeTeamInput, now: Date = new Date()) {
  const evening = await organizerEvening(db, event, now);
  const teams = new TeamRepository();
  const team = await teams.findById(db, input.teamId);
  if (!team || team.eveningId !== evening.id) throw new AppError('Équipe introuvable pour cette soirée.', 404);

  const set: { captainPlayerId?: number | null; completable?: boolean; name?: string; nameKey?: string } = {};
  if (input.captainPlayerId !== undefined) {
    if (input.captainPlayerId !== null) {
      const member = (await teams.members(db, team.id)).find((p) => p.id === input.captainPlayerId);
      if (!member) throw new AppError("Le capitaine doit être un joueur de l'équipe.", 409);
      if (member.isMinor) throw new AppError('Le capitaine est un adulte.', 409);
    }
    set.captainPlayerId = input.captainPlayerId;
  }
  if (input.completable !== undefined) set.completable = input.completable;

  const repo = new OrganizeTeamRepository();
  for (let attempt = 0; ; attempt++) {
    if (input.redrawName) {
      set.name = drawTeamName(await teams.nameKeys(db, evening.id), team.name);
      set.nameKey = teamNameKey(set.name);
    }
    try {
      if (Object.keys(set).length > 0) await repo.update(db, team.id, set);
      return { teamId: team.id, name: set.name ?? team.name };
    } catch (e) {
      // Un nom pris entre le tirage et l'écriture : on tire de nouveau, une fois.
      if (!input.redrawName || attempt > 0) throw e;
    }
  }
}
