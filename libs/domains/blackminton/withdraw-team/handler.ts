import { AppError, type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { organizerEvening } from '../shared/organizer';
import { TournamentRepository } from '../shared/tournament.repository';
import { advanceIfComplete } from '../shared/tournament-advance';
import { WithdrawTeamRepository } from './repository';

/**
 * L'organisateur retire une équipe du tournoi (RF-BLK-006) : ses matchs déjà joués comptent,
 * elle n'est plus tirée, et ses matchs restants — tour en cours, finale — sont perdus 21-0.
 */
export async function withdrawTeam(db: Db, event: EventInfo | null | undefined, teamId: number, now: Date = new Date()) {
  const evening = await organizerEvening(db, event, now);
  const repo = new TournamentRepository();
  const tournament = await repo.find(db, evening.id);
  const entry = (await repo.entries(db, evening.id)).find((e) => e.teamId === teamId);
  if (!tournament || !entry) throw new AppError("Cette équipe n'est pas engagée au tournoi.", 404);
  if (entry.withdrawnAt) return { teamId, drawn: null };
  await new WithdrawTeamRepository().withdraw(db, teamId, now);
  // Le tirage met en forfait ses matchs non joués du tour en cours, puis tire la suite s'il le faut.
  return { teamId, drawn: await advanceIfComplete(db, evening.id, evening.courts) };
}
