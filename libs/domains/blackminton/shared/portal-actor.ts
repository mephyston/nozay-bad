import { AppError, type Db } from '@nba/db';
import type { EventInfo } from './evening';
import { openEvening, type EveningView } from './open-evening';
import { RegistrationClosedError } from './errors';
import { cleanEmail, type PlayerRow } from './player-view';
import { TeamRepository } from './team.repository';

/**
 * Le point de départ de toute écriture du portail : la soirée, ouverte aux inscriptions,
 * et le joueur de l'adresse vérifiée. Après la clôture, seul un organisateur modifie.
 */
export async function portalActor(db: Db, event: EventInfo | null | undefined, email: string, now: Date): Promise<{ evening: EveningView; actor: PlayerRow }> {
  const evening = await openEvening(db, event, now);
  if (evening.registrationState !== 'open') throw new RegistrationClosedError(evening.registrationState);
  const repo = new TeamRepository();
  const actor = await repo.findPlayerByEmail(db, evening.id, cleanEmail(email));
  if (!actor) throw new AppError("Cette adresse n'est pas inscrite à la soirée.", 403);
  return { evening, actor };
}

/**
 * Le joueur sur lequel l'adresse vérifiée agit : elle-même, ou un joueur qu'elle a inscrit.
 * Tout autre joueur, existant ou non, reçoit la même réponse.
 */
export async function managedPlayer(db: Db, eveningId: number, actor: PlayerRow, playerId: number): Promise<PlayerRow> {
  const target = playerId === actor.id ? actor : await new TeamRepository().findPlayer(db, playerId);
  if (!target || target.eveningId !== eveningId || (target.id !== actor.id && target.registrantId !== actor.id)) {
    throw new AppError('Inscription introuvable.', 404);
  }
  return target;
}
