import { AppError, type Db } from '@nba/db';
import { includesTournament, type EventInfo } from '../shared/evening';
import { eveningPlayer, organizerEvening } from '../shared/organizer';
import { TeamRepository } from '../shared/team.repository';
import { TEAM_MAX } from '../shared/teams';
import { PlacePlayerRepository } from './repository';

export interface PlacePlayerInput {
  playerId: number;
  /** L'équipe où placer le joueur ; `null` pour le remettre en recherche d'équipe. */
  teamId: number | null;
}

/**
 * L'organisateur, depuis l'admin ou la caisse, place un joueur dans une équipe ou l'en sort
 * (RF-BLK-003, RF-BLK-005). Joueur par joueur : ses mineurs ne le suivent pas. Toute équipe
 * de la soirée, complétable ou non, dans la limite de 6 joueurs.
 */
export async function placePlayer(db: Db, event: EventInfo | null | undefined, input: PlacePlayerInput, now: Date = new Date()) {
  const evening = await organizerEvening(db, event, now);
  const target = await eveningPlayer(db, evening, input.playerId);
  if (target.teamId === input.teamId) return { teamId: input.teamId };

  if (input.teamId !== null) {
    if (!includesTournament(target.formula)) throw new AppError(`La formule de ${target.firstName} ne comprend pas le tournoi.`, 409);
    const team = await new TeamRepository().findById(db, input.teamId);
    if (!team || team.eveningId !== evening.id) throw new AppError('Équipe introuvable pour cette soirée.', 404);
    if (!(await new PlacePlayerRepository().move(db, target, team.id, now))) {
      throw new AppError(`L'équipe « ${team.name} » est complète : ${TEAM_MAX} joueurs au plus.`, 409);
    }
    return { teamId: team.id };
  }
  await new PlacePlayerRepository().move(db, target, null, now);
  return { teamId: null };
}
