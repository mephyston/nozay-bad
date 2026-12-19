import { eq } from 'drizzle-orm';
import { type DbOrTx } from '@nba/db';
import { blackmintonEveningsTable } from './schema';

export class EveningRepository {
  findByEvent(db: DbOrTx, eventId: number) {
    return db.select().from(blackmintonEveningsTable).where(eq(blackmintonEveningsTable.eventId, eventId)).get();
  }

  /** Deux ouvertures simultanées ne créent qu'une soirée : la seconde relit la première. */
  async create(db: DbOrTx, eventId: number, now: Date) {
    await db.insert(blackmintonEveningsTable)
      .values({ eventId, createdAt: now, updatedAt: now })
      .onConflictDoNothing({ target: blackmintonEveningsTable.eventId })
      .run();
    return this.findByEvent(db, eventId);
  }
}
