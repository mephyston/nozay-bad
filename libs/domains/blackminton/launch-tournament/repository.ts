import { type Db } from '@nba/db';
import { blackmintonEntriesTable, blackmintonTournamentsTable } from '../shared/tournament-schema';
import type { Entry } from '../shared/tournament';

export class LaunchTournamentRepository {
  /** Le tournoi et ses engagés, à placer en tête du lot du premier tour. Un second lancement bute sur l'unicité. */
  launch(db: Db, eveningId: number, rounds: number, token: string, launchedBy: string, entries: Entry[], now: Date) {
    return [
      db.insert(blackmintonTournamentsTable).values({ eveningId, rounds, currentRound: 1, drawToken: token, launchedBy, launchedAt: now }),
      // Par tranches de 20 équipes : 4 variables chacune, sous la limite de 100 de D1.
      ...Array.from({ length: Math.ceil(entries.length / 20) }, (_, i) =>
        db.insert(blackmintonEntriesTable).values(entries.slice(i * 20, i * 20 + 20).map((e) => ({ eveningId, teamId: e.teamId, pool: e.pool, seed: e.seed })))
      )
    ];
  }
}
