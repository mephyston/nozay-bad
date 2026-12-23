import { and, eq, isNull, sql } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonEveningsTable, blackmintonPaymentsTable } from '../shared/schema';

export interface PaymentTotals {
  cashCents: number;
  sumupCents: number;
  offeredCount: number;
  /** Nombre de paiements en vigueur : la garde du lot s'y compare. */
  count: number;
}

/** Les paiements en vigueur sont ceux lus : même nombre, même total espèces et SumUp. */
const unchanged = (eveningId: number, seen: PaymentTotals) => sql`(
  (SELECT COUNT(*) FROM blackminton_payments WHERE evening_id = ${eveningId} AND cancelled_at IS NULL) = ${seen.count}
  AND (SELECT COALESCE(SUM(amount_cents), 0) FROM blackminton_payments WHERE evening_id = ${eveningId} AND cancelled_at IS NULL AND method IN ('cash', 'sumup')) = ${seen.cashCents + seen.sumupCents})`;

export class CloseEveningRepository {
  async totals(db: Db, eveningId: number): Promise<PaymentTotals> {
    const t = blackmintonPaymentsTable;
    const row = await db
      .select({
        cash: sql<number>`COALESCE(SUM(CASE WHEN ${t.method} = 'cash' THEN ${t.amountCents} END), 0)`,
        sumup: sql<number>`COALESCE(SUM(CASE WHEN ${t.method} = 'sumup' THEN ${t.amountCents} END), 0)`,
        offered: sql<number>`COUNT(CASE WHEN ${t.method} = 'offered' THEN 1 END)`,
        count: sql<number>`COUNT(*)`
      })
      .from(t)
      .where(and(eq(t.eveningId, eveningId), isNull(t.cancelledAt)))
      .get();
    return { cashCents: Number(row?.cash ?? 0), sumupCents: Number(row?.sumup ?? 0), offeredCount: Number(row?.offered ?? 0), count: Number(row?.count ?? 0) };
  }

  /**
   * Le montant d'une écriture, gardé : NULL (et le lot échoue sur le NOT NULL) si la soirée a
   * été clôturée ou si un paiement est entré ou a été annulé depuis la lecture des totaux.
   */
  guardedAmount(eveningId: number, seen: PaymentTotals, amountCents: number): any {
    return sql`CASE WHEN (SELECT closed_at FROM blackminton_evenings WHERE id = ${eveningId}) IS NULL AND ${unchanged(eveningId, seen)} THEN ${amountCents} END`;
  }

  /**
   * Ne clôt qu'une fois, et seulement si les paiements n'ont pas bougé depuis la lecture :
   * sans écriture comptable dans le lot, c'est la seule garde. Ne rend aucune ligne sinon.
   */
  buildCloseStatement(db: Db, eveningId: number, seen: PaymentTotals, now: Date): any {
    const e = blackmintonEveningsTable;
    return db.update(e).set({ closedAt: now, updatedAt: now }).where(and(eq(e.id, eveningId), isNull(e.closedAt), unchanged(eveningId, seen))).returning({ id: e.id });
  }
}
