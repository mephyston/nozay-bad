import { and, eq, isNull, sql } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonPlayersTable, blackmintonTeamsTable } from '../shared/schema';

export class CreateTeamRepository {
  /**
   * L'équipe et son créateur dedans, d'un seul lot ; l'équipe désignée par son code. Le
   * créateur n'entre que s'il n'a pas d'équipe, et sinon l'équipe tout juste créée est
   * retirée dans le même lot : un double envoi ne laisse pas d'équipe orpheline.
   * Rend `false` si le créateur avait déjà une équipe.
   */
  async create(db: Db, team: typeof blackmintonTeamsTable.$inferInsert, creatorId: number, now: Date): Promise<boolean> {
    const teamId = sql`(SELECT id FROM blackminton_teams WHERE code = ${team.code})`;
    const results = await db.batch([
      db.insert(blackmintonTeamsTable).values(team),
      db
        .update(blackmintonPlayersTable)
        .set({ teamId, updatedAt: now })
        .where(and(eq(blackmintonPlayersTable.id, creatorId), isNull(blackmintonPlayersTable.teamId)))
        .returning({ id: blackmintonPlayersTable.id }),
      db
        .delete(blackmintonTeamsTable)
        .where(and(eq(blackmintonTeamsTable.code, team.code), sql`NOT EXISTS (SELECT 1 FROM blackminton_players WHERE team_id = ${teamId})`))
    ]);
    return (results[1] as unknown[]).length === 1;
  }
}
