import { eq } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonPlayersTable } from '../shared/schema';

export class UpdateRegistrationRepository {
  /** La modification, précédée dans le même lot des instructions de sortie d'équipe s'il y en a. */
  async update(db: Db, playerId: number, changes: Partial<typeof blackmintonPlayersTable.$inferInsert>, before: readonly unknown[] = []): Promise<void> {
    const write = db.update(blackmintonPlayersTable).set(changes).where(eq(blackmintonPlayersTable.id, playerId));
    await db.batch([...before, write] as unknown as Parameters<Db['batch']>[0]);
  }
}
