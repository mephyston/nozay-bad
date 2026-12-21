import { and, eq } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonPlayersTable } from '../shared/schema';
import type { PlayerRow } from '../shared/player-view';

export class CancelRegistrationRepository {
  async findByEmail(db: Db, eveningId: number, email: string): Promise<PlayerRow | undefined> {
    const [row] = await db
      .select()
      .from(blackmintonPlayersTable)
      .where(and(eq(blackmintonPlayersTable.eveningId, eveningId), eq(blackmintonPlayersTable.email, email)))
      .limit(1);
    return row;
  }

  async findById(db: Db, id: number): Promise<PlayerRow | undefined> {
    const [row] = await db.select().from(blackmintonPlayersTable).where(eq(blackmintonPlayersTable.id, id)).limit(1);
    return row;
  }
}
