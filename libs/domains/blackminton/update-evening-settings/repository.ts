import { eq } from 'drizzle-orm';
import { type DbOrTx } from '@nba/db';
import { blackmintonEveningsTable } from '../shared/schema';

export class UpdateEveningSettingsRepository {
  update(db: DbOrTx, id: number, values: Partial<typeof blackmintonEveningsTable.$inferInsert>) {
    return db.update(blackmintonEveningsTable).set(values).where(eq(blackmintonEveningsTable.id, id)).returning().get();
  }
}
