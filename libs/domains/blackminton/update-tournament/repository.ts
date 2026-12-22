import { and, eq, sql } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonEveningsTable } from '../shared/schema';

const e = blackmintonEveningsTable;

export class UpdateTournamentRepository {
  /** L'heure des finales, gardée : elles ne sont pas encore tirées. */
  async setFinalsAt(db: Db, eveningId: number, finalsAt: string): Promise<boolean> {
    const rows = await db.update(e).set({ finalsAt })
      .where(and(eq(e.id, eveningId), sql`NOT EXISTS (SELECT 1 FROM blackminton_matches WHERE evening_id = ${eveningId} AND final_rank IS NOT NULL)`))
      .returning({ id: e.id });
    return rows.length === 1;
  }
}
