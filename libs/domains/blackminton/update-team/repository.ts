import { and, eq, isNull, or } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonTeamsTable } from '../shared/schema';

export class UpdateTeamRepository {
  async update(db: Db, teamId: number, changes: Partial<typeof blackmintonTeamsTable.$inferInsert>): Promise<void> {
    await db.update(blackmintonTeamsTable).set(changes).where(eq(blackmintonTeamsTable.id, teamId));
  }

  /** Prendre le rôle seulement s'il est libre : deux volontaires simultanés, un seul capitaine. */
  async takeCaptaincy(db: Db, teamId: number, playerId: number): Promise<boolean> {
    const rows = await db
      .update(blackmintonTeamsTable)
      .set({ captainPlayerId: playerId })
      .where(and(eq(blackmintonTeamsTable.id, teamId), or(isNull(blackmintonTeamsTable.captainPlayerId), eq(blackmintonTeamsTable.captainPlayerId, playerId))))
      .returning({ id: blackmintonTeamsTable.id });
    return rows.length === 1;
  }
}
