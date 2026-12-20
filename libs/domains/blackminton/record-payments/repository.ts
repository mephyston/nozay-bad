import { and, eq, inArray, sql } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonPlayersTable } from '../shared/schema';
import { PaymentRepository, type PaymentToRecord } from '../shared/payment.repository';

export type { PaymentToRecord } from '../shared/payment.repository';

export class RecordPaymentsRepository {
  async players(db: Db, eveningId: number, ids: number[]) {
    const t = blackmintonPlayersTable;
    return db.select().from(t).where(and(eq(t.eveningId, eveningId), inArray(t.id, ids)));
  }

  async eveningClosed(db: Db, eveningId: number): Promise<boolean> {
    const [row] = await db.all<{ closed: number | null }>(sql`SELECT closed_at AS closed FROM blackminton_evenings WHERE id = ${eveningId}`);
    return row?.closed != null;
  }

  /** Les paiements d'un seul lot, chacun gardé. Rend les joueurs dont le paiement est entré. */
  async record(db: Db, eveningId: number, payments: PaymentToRecord[], recordedBy: string, now: Date): Promise<Set<number>> {
    const repo = new PaymentRepository();
    const statements = payments.map((p) => repo.guardedInsert(db, eveningId, p, recordedBy, now));
    const results = (await db.batch(statements as unknown as Parameters<Db['batch']>[0])) as unknown as { playerId: number }[][];
    return new Set(results.flat().map((r) => r.playerId));
  }
}
