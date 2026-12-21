import { and, eq, sql } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonTournamentsTable } from '../shared/tournament-schema';

const t = blackmintonTournamentsTable;

export class UpdateTournamentRepository {
  /** Gardé : le tour en cours n'a pas dépassé le nouveau nombre, et les finales ne sont pas tirées. */
  async setRounds(db: Db, eveningId: number, rounds: number): Promise<boolean> {
    const rows = await db.update(t).set({ rounds })
      .where(and(eq(t.eveningId, eveningId), sql`${t.currentRound} <= ${rounds}`, sql`${t.currentRound} <= ${t.rounds}`))
      .returning({ id: t.id });
    return rows.length === 1;
  }
}
