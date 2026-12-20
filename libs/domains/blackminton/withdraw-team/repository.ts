import { and, eq, isNull } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonEntriesTable } from '../shared/tournament-schema';

const entries = blackmintonEntriesTable;

export class WithdrawTeamRepository {
  /** L'équipe est retirée. Ses matchs restants passent en forfait au tirage (tournament-advance). */
  async withdraw(db: Db, teamId: number, now: Date): Promise<boolean> {
    const rows = await db.update(entries).set({ withdrawnAt: now }).where(and(eq(entries.teamId, teamId), isNull(entries.withdrawnAt))).returning({ id: entries.id });
    return rows.length === 1;
  }
}
