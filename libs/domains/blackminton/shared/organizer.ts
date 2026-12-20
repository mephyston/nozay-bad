import { AppError, type Db } from '@nba/db';
import type { EventInfo } from './evening';
import { openEvening, type EveningView } from './open-evening';
import { EveningClosedError } from './errors';
import { TeamRepository } from './team.repository';
import type { PlayerRow } from './player-view';

/**
 * La soirée qu'un organisateur modifie depuis l'admin : à toute heure, jusqu'à la clôture
 * de la soirée (RF-BLK-002). Les inscriptions en ligne peuvent être closes.
 */
export async function organizerEvening(db: Db, event: EventInfo | null | undefined, now: Date): Promise<EveningView> {
  const evening = await openEvening(db, event, now);
  if (evening.closedAt) throw new EveningClosedError();
  return evening;
}

/** Un joueur de cette soirée, ou 404. */
export async function eveningPlayer(db: Db, evening: EveningView, playerId: number): Promise<PlayerRow> {
  const player = await new TeamRepository().findPlayer(db, playerId);
  if (!player || player.eveningId !== evening.id) throw new AppError('Joueur introuvable pour cette soirée.', 404);
  return player;
}

/** L'heure limite des inscriptions sur place, le jour de la soirée (« 2027-01-16T19:45 »). */
export const onsiteLimit = (evening: EveningView): string => `${evening.event.startsAt.slice(0, 10)}T${evening.onsiteLimitAt}`;
