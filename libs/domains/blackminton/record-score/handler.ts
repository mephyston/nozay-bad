import { AppError, type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { organizerEvening } from '../shared/organizer';
import { validScore } from '../shared/tournament';
import { TournamentRepository } from '../shared/tournament.repository';
import { advanceIfComplete } from '../shared/tournament-advance';
import { RecordScoreRepository } from './repository';

export interface RecordScoreInput {
  matchId: number;
  scoreA: number;
  scoreB: number;
  scoredBy: string;
}

const CORRECTION_CLOSED = 'Le tour suivant est déjà tiré : ce score ne se corrige plus.';

/**
 * Un organisateur saisit, ou corrige, le score final d'un match (RF-BLK-007). La saisie
 * libère le terrain ; le dernier score d'un tour tire le tour suivant, ou les finales.
 */
export async function recordScore(db: Db, event: EventInfo | null | undefined, input: RecordScoreInput, now: Date = new Date()) {
  const evening = await organizerEvening(db, event, now);
  const repo = new TournamentRepository();
  const [tournament, match] = await Promise.all([repo.find(db, evening.id), repo.match(db, input.matchId)]);
  if (!tournament || !match || match.eveningId !== evening.id) throw new AppError('Match introuvable pour cette soirée.', 404);
  if (match.forfeit) throw new AppError("Ce match est perdu par forfait : son score est posé d'office.", 409);
  if (!validScore(input.scoreA, input.scoreB)) throw new AppError('Un match se gagne à 21, le perdant a moins de 21.', 400);
  if (match.round !== tournament.currentRound) throw new AppError(CORRECTION_CLOSED, 409);

  if (!(await new RecordScoreRepository().score(db, evening.id, match, input.scoreA, input.scoreB, input.scoredBy, now))) {
    throw new AppError("Ce match a changé entre-temps (tour suivant tiré ou forfait) : rechargez l'écran.", 409);
  }
  const drawn = await advanceIfComplete(db, evening.id, evening.courts);
  return { matchId: match.id, drawn };
}
