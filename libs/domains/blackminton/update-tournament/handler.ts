import { AppError, type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { parisNow } from '../shared/evening';
import { organizerEvening } from '../shared/organizer';
import { TournamentRepository } from '../shared/tournament.repository';
import { schedule } from '../shared/tournament-advance';
import { UpdateTournamentRepository } from './repository';

/**
 * L'organisateur lance les finales maintenant (RF-BLK-006), en avance ou en retard sur l'heure
 * prévue : l'heure des finales devient celle du clic, datée, pour valoir même un autre jour. Plus aucun match de poule ne commence, la
 * file d'attente est annulée, et les finales sont tirées dès que les matchs en cours ont leur score.
 */
export async function updateTournament(db: Db, event: EventInfo | null | undefined, input: { startFinals: true }, now: Date = new Date()) {
  const evening = await organizerEvening(db, event, now);
  const tournament = await new TournamentRepository().find(db, evening.id);
  if (!tournament) throw new AppError("Le tournoi n'est pas lancé.", 404);
  const finalsAt = parisNow(now);
  if (!input.startFinals || !(await new UpdateTournamentRepository().setFinalsAt(db, evening.id, finalsAt))) {
    throw new AppError('Les finales sont déjà tirées.', 409);
  }
  const scheduled = await schedule(db, { ...evening, finalsAt }, now);
  return { finalsAt, scheduled };
}
