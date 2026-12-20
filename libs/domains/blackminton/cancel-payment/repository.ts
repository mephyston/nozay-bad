import { and, eq, isNull, sql } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonPaymentsTable } from '../shared/schema';

export class CancelPaymentRepository {
  async find(db: Db, id: number) {
    const [row] = await db.select().from(blackmintonPaymentsTable).where(eq(blackmintonPaymentsTable.id, id)).limit(1);
    return row;
  }

  /** Annulé une seule fois, et jamais une fois la soirée clôturée. Rend `false` si la garde a refusé. */
  async cancel(db: Db, id: number, now: Date): Promise<boolean> {
    const t = blackmintonPaymentsTable;
    const rows = await db
      .update(t)
      .set({ cancelledAt: now })
      .where(and(eq(t.id, id), isNull(t.cancelledAt), sql`NOT EXISTS (SELECT 1 FROM blackminton_evenings e WHERE e.id = ${t.eveningId} AND e.closed_at IS NOT NULL)`))
      .returning({ id: t.id });
    return rows.length === 1;
  }
}
