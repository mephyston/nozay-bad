import { and, eq, inArray, isNull } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonPaymentsTable } from './schema';
import type { PaymentLine } from './payments';

/** Les paiements en vigueur (non annulés), rangés par joueur. */
export class PaymentRepository {
  async activeByPlayer(db: Db, eveningId: number, playerIds?: number[]): Promise<Map<number, PaymentLine[]>> {
    const t = blackmintonPaymentsTable;
    const rows = await db
      .select()
      .from(t)
      .where(and(eq(t.eveningId, eveningId), isNull(t.cancelledAt), playerIds ? inArray(t.playerId, playerIds) : undefined))
      .orderBy(t.id);
    const map = new Map<number, PaymentLine[]>();
    for (const r of rows) {
      const line: PaymentLine = { id: r.id, amountCents: r.amountCents, method: r.method, recordedBy: r.recordedBy, createdAt: r.createdAt.toISOString() };
      map.set(r.playerId, [...(map.get(r.playerId) ?? []), line]);
    }
    return map;
  }
}
