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

  async addedBy(db: Db, registrantId: number): Promise<PlayerRow[]> {
    return db.select().from(blackmintonPlayersTable).where(eq(blackmintonPlayersTable.registrantId, registrantId));
  }

  /** Retire le joueur ; les adultes qu'il avait inscrits deviennent autonomes, d'un seul lot. */
  async remove(db: Db, playerId: number): Promise<void> {
    await db.batch([
      db
        .update(blackmintonPlayersTable)
        .set({ registrantId: null })
        .where(and(eq(blackmintonPlayersTable.registrantId, playerId), eq(blackmintonPlayersTable.isMinor, false))),
      db.delete(blackmintonPlayersTable).where(eq(blackmintonPlayersTable.id, playerId))
    ]);
  }
}
