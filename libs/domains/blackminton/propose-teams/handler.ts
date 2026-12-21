import { type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { openEvening } from '../shared/open-evening';
import { loadLineup } from '../shared/lineup.repository';
import { proposeFormation } from '../shared/formation';
import { TournamentRepository } from '../shared/tournament.repository';
import type { TeamFormation } from './dto';

/**
 * Les équipes d'une soirée et la proposition de l'outil (RF-BLK-005). Rien n'est écrit :
 * la proposition n'existe que tant que l'organisateur ne l'applique pas. `essai` change
 * l'ordre entre joueurs de même niveau, pour « Relancer ».
 */
export async function proposeTeams(db: Db, event: EventInfo | null | undefined, essai = 0, now: Date = new Date()): Promise<TeamFormation> {
  const evening = await openEvening(db, event, now);
  const [lineup, tournament] = await Promise.all([loadLineup(db, evening.id), new TournamentRepository().find(db, evening.id)]);
  return { lineup, proposal: proposeFormation(lineup, essai), launched: !!tournament, closed: evening.closedAt != null };
}
