import { and, eq, sql } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonPlayersTable } from '../shared/schema';

export class EditPlayerRepository {
  /**
   * La modification, précédée dans le même lot des instructions de sortie d'équipe s'il y en
   * a. Gardée : une soirée clôturée entre-temps n'accepte plus rien. Rend `false` si la
   * garde a refusé.
   */
  async update(db: Db, playerId: number, changes: Partial<typeof blackmintonPlayersTable.$inferInsert>, before: readonly unknown[] = []): Promise<boolean> {
    const t = blackmintonPlayersTable;
    const open = sql`NOT EXISTS (SELECT 1 FROM blackminton_evenings WHERE id = ${t.eveningId} AND closed_at IS NOT NULL)`;
    const write = db.update(t).set(changes).where(and(eq(t.id, playerId), open)).returning({ id: t.id });
    const results = await db.batch([...before, write] as unknown as Parameters<Db['batch']>[0]);
    return ((results as unknown as unknown[][]).at(-1) ?? []).length === 1;
  }
}
