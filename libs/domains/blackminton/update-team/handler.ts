import { AppError, type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { portalActor } from '../shared/portal-actor';
import { TeamNotFoundError } from '../shared/errors';
import { TeamRepository } from '../shared/team.repository';
import { toTeamView, type TeamView } from '../shared/team-view';
import { teamNameKey } from '../shared/teams';
import { drawTeamName } from '../shared/team-names';
import { UpdateTeamRepository } from './repository';

export interface UpdateTeamInput {
  eventId: number;
  email: string;
  teamId: number;
  /** Tirer un autre nom dans la liste : on ne l'écrit jamais soi-même. */
  redrawName?: boolean;
  completable?: boolean;
  /** Se déclarer capitaine, ou abandonner le rôle (RF-BLK-003). */
  captain?: 'take' | 'drop';
}

/**
 * Un adulte de l'équipe lui tire un autre nom, change son caractère complétable, prend ou laisse le
 * rôle de capitaine. L'équipe a au plus un capitaine : on ne le prend pas à un autre.
 */
export async function updateTeam(db: Db, event: EventInfo | null | undefined, input: UpdateTeamInput, now: Date = new Date()): Promise<TeamView> {
  const { evening, actor } = await portalActor(db, event, input.email, now);
  const teams = new TeamRepository();
  const team = await teams.findById(db, input.teamId);
  // Seul un membre adulte gère l'équipe ; l'adresse vérifiée est toujours celle d'un adulte.
  if (!team || team.eveningId !== evening.id || actor.teamId !== team.id) throw new TeamNotFoundError();

  const changes: Parameters<UpdateTeamRepository['update']>[2] = {};
  if (input.redrawName) {
    // Une collision au même instant échoue sur l'index unique : l'équipe retente, rare.
    const name = drawTeamName(await teams.nameKeys(db, evening.id), team.name);
    Object.assign(changes, { name, nameKey: teamNameKey(name) });
  }
  if (input.completable !== undefined) changes.completable = input.completable;
  if (input.captain === 'drop' && team.captainPlayerId === actor.id) changes.captainPlayerId = null;

  const repo = new UpdateTeamRepository();
  if (input.captain === 'take' && !(await repo.takeCaptaincy(db, team.id, actor.id))) throw new AppError("L'équipe a déjà un capitaine.", 409);
  if (Object.keys(changes).length > 0) await repo.update(db, team.id, changes);
  return toTeamView((await teams.findById(db, team.id))!, await teams.members(db, team.id));
}
