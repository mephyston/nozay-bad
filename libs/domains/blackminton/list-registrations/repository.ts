import { eq } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonPlayersTable, blackmintonTeamsTable } from '../shared/schema';

export class ListRegistrationsRepository {
  async players(db: Db, eveningId: number) {
    return db.select().from(blackmintonPlayersTable).where(eq(blackmintonPlayersTable.eveningId, eveningId)).orderBy(blackmintonPlayersTable.id);
  }

  async teams(db: Db, eveningId: number) {
    return db.select().from(blackmintonTeamsTable).where(eq(blackmintonTeamsTable.eveningId, eveningId)).orderBy(blackmintonTeamsTable.name);
  }
}
