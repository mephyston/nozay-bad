import { AppError, type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { portalActor } from '../shared/portal-actor';
import { TeamNameTakenError, TeamNotFoundError } from '../shared/errors';
import { cleanName } from '../shared/player-view';
import { TeamRepository } from '../shared/team.repository';
import { toTeamView, type TeamView } from '../shared/team-view';
import { TEAM_NAME_MAX, teamNameKey } from '../shared/teams';
import { UpdateTeamRepository } from './repository';

export interface UpdateTeamInput {
  eventId: number;
  email: string;
  teamId: number;
  name?: string;
  completable?: boolean;
  /** Se déclarer capitaine, ou abandonner le rôle (RF-BLK-003). */
  captain?: 'take' | 'drop';
}

/**
 * Un adulte de l'équipe la renomme, change son caractère complétable, prend ou laisse le
 * rôle de capitaine. L'équipe a au plus un capitaine : on ne le prend pas à un autre.
 */
export async function updateTeam(db: Db, event: EventInfo | null | undefined, input: UpdateTeamInput, now: Date = new Date()): Promise<TeamView> {
  const { evening, actor } = await portalActor(db, event, input.email, now);
  const teams = new TeamRepository();
  const team = await teams.findById(db, input.teamId);
  // Seul un membre adulte gère l'équipe ; l'adresse vérifiée est toujours celle d'un adulte.
  if (!team || team.eveningId !== evening.id || actor.teamId !== team.id) throw new TeamNotFoundError();

  const changes: Parameters<UpdateTeamRepository['update']>[2] = {};
  if (input.name !== undefined) {
    const name = cleanName(input.name);
    if (!name || name.length > TEAM_NAME_MAX) throw new AppError(`Le nom d'équipe compte de 1 à ${TEAM_NAME_MAX} caractères.`, 400);
    const nameKey = teamNameKey(name);
    if (await teams.nameTaken(db, evening.id, nameKey, team.id)) throw new TeamNameTakenError(name);
    Object.assign(changes, { name, nameKey });
  }
  if (input.completable !== undefined) changes.completable = input.completable;
  if (input.captain === 'drop' && team.captainPlayerId === actor.id) changes.captainPlayerId = null;

  const repo = new UpdateTeamRepository();
  if (input.captain === 'take' && !(await repo.takeCaptaincy(db, team.id, actor.id))) throw new AppError("L'équipe a déjà un capitaine.", 409);
  if (Object.keys(changes).length > 0) await repo.update(db, team.id, changes);
  return toTeamView((await teams.findById(db, team.id))!, await teams.members(db, team.id));
}
