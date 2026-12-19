import { AppError, type Db } from '@nba/db';
import { includesTournament, type EventInfo } from '../shared/evening';
import { managedPlayer, portalActor } from '../shared/portal-actor';
import { TeamNotFoundError } from '../shared/errors';
import { TeamRepository } from '../shared/team.repository';
import { cleanTeamCode, TEAM_MAX } from '../shared/teams';

export interface SetPlayerTeamInput {
  eventId: number;
  email: string;
  playerId: number;
  /** Le code de l'équipe à rejoindre ; `null` pour quitter l'équipe (recherche d'équipe). */
  code: string | null;
}

/**
 * Placer un joueur dans une équipe ou l'en sortir (RF-BLK-003). Un adulte rejoint toute
 * équipe dont il a le code, depuis son propre accès ; l'inscripteur ne place que ses
 * mineurs, et seulement dans sa propre équipe. Une équipe compte 6 joueurs au plus.
 */
export async function setPlayerTeam(db: Db, event: EventInfo | null | undefined, input: SetPlayerTeamInput, now: Date = new Date()) {
  const { evening, actor } = await portalActor(db, event, input.email, now);
  const target = await managedPlayer(db, evening.id, actor, input.playerId);
  const repo = new TeamRepository();

  if (input.code === null) {
    await repo.leave(db, target, now);
    return { teamId: null };
  }

  if (!includesTournament(target.formula)) throw new AppError(`La formule de ${target.firstName} ne comprend pas le tournoi.`, 409);
  const team = await repo.findByCode(db, evening.id, cleanTeamCode(input.code));
  if (!team) throw new AppError("Aucune équipe n'a ce code pour cette soirée.", 404);
  if (target.teamId === team.id) return { teamId: team.id };
  if (target.id !== actor.id) {
    // Un adulte ajouté rejoint lui-même, depuis son accès ; un mineur, l'équipe de son inscripteur.
    if (!target.isMinor) throw new AppError(`${target.firstName} rejoint une équipe depuis son propre accès, avec le code.`, 403);
    if (actor.teamId !== team.id) throw new TeamNotFoundError();
  }
  if (target.teamId) throw new AppError(`Quittez d'abord l'équipe actuelle${target.id === actor.id ? '' : ` de ${target.firstName}`}.`, 409);

  // Instruction gardée : deux entrées simultanées dans une équipe à 5 n'en font passer qu'une.
  if (!(await repo.join(db, target.id, team.id, now))) {
    throw new AppError(`L'équipe « ${team.name} » est complète : ${TEAM_MAX} joueurs au plus.`, 409);
  }
  return { teamId: team.id };
}
