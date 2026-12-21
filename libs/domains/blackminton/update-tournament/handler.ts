import { AppError, type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { organizerEvening } from '../shared/organizer';
import { TournamentRepository } from '../shared/tournament.repository';
import { advanceIfComplete } from '../shared/tournament-advance';
import { UpdateTournamentRepository } from './repository';

/**
 * L'organisateur change le nombre de tours (RF-BLK-006) : pas moins que le tour en cours,
 * pas plus que d'adversaires possibles, et plus du tout une fois les finales tirées.
 */
export async function updateTournament(db: Db, event: EventInfo | null | undefined, input: { rounds: number }, now: Date = new Date()) {
  const evening = await organizerEvening(db, event, now);
  const repo = new TournamentRepository();
  const tournament = await repo.find(db, evening.id);
  if (!tournament) throw new AppError("Le tournoi n'est pas lancé.", 404);
  if (tournament.currentRound > tournament.rounds) throw new AppError('Les finales sont tirées : le nombre de tours ne change plus.', 409);
  if (input.rounds < tournament.currentRound) throw new AppError(`Le tour ${tournament.currentRound} est déjà tiré : ${tournament.currentRound} tours au moins.`, 409);
  const max = Math.floor((await repo.entries(db, evening.id)).length / 2);
  if (input.rounds > max) throw new AppError(`${max} tours au plus : au-delà, une équipe rejouerait un adversaire.`, 409);
  if (!(await new UpdateTournamentRepository().setRounds(db, evening.id, input.rounds))) {
    throw new AppError('Le tournoi a avancé entre-temps : rechargez la page.', 409);
  }
  await advanceIfComplete(db, evening.id, evening.courts);
  return { rounds: input.rounds };
}
