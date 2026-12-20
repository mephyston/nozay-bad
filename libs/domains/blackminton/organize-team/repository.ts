import { eq } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonTeamsTable } from '../shared/schema';

export class OrganizeTeamRepository {
  async update(db: Db, teamId: number, set: Partial<typeof blackmintonTeamsTable.$inferInsert>) {
    await db.update(blackmintonTeamsTable).set(set).where(eq(blackmintonTeamsTable.id, teamId));
  }
}
