import { and, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonEveningsTable, blackmintonPaymentsTable } from './schema';
import type { Formula, PaymentMethod } from './schema';
import type { PaymentLine } from './payments';

export interface PaymentToRecord {
  playerId: number;
  amountCents: number;
  method: PaymentMethod;
  formula: Formula;
  /** Ce que le joueur avait payé quand l'écran a calculé le dû. */
  paidSoFar: number;
}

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

  /**
   * Un paiement gardé, à placer dans un lot : il n'entre que si le joueur n'a ni paiement
   * offert ni autre paiement depuis le calcul du dû, et si la soirée n'est pas clôturée. Deux
   * écrans qui encaissent le même joueur au même instant n'en passent qu'un. Rend, par
   * `returning`, le joueur dont le paiement est réellement entré. `also` ajoute une garde.
   */
  guardedInsert(db: Db, eveningId: number, p: PaymentToRecord, recordedBy: string, now: Date, also?: SQL) {
    const e = blackmintonEveningsTable;
    return db.insert(blackmintonPaymentsTable).select(
      db
        .select({
          // Toutes les colonnes, dans l'ordre de la table : l'identifiant laissé à SQLite.
          id: sql<number>`NULL`.as('id'),
          eveningId: e.id,
          playerId: sql<number>`${p.playerId}`.as('player_id'),
          amountCents: sql<number>`${p.amountCents}`.as('amount_cents'),
          method: sql<PaymentMethod>`${p.method}`.as('method'),
          formula: sql<Formula>`${p.formula}`.as('formula'),
          recordedBy: sql<string>`${recordedBy}`.as('recorded_by'),
          cancelledAt: sql<null>`NULL`.as('cancelled_at'),
          createdAt: sql<Date>`${Math.floor(now.getTime() / 1000)}`.as('created_at')
        })
        .from(e)
        .where(
          and(
            eq(e.id, eveningId),
            isNull(e.closedAt),
            sql`NOT EXISTS (SELECT 1 FROM blackminton_payments WHERE player_id = ${p.playerId} AND cancelled_at IS NULL AND method = 'offered')`,
            sql`(SELECT COALESCE(SUM(amount_cents), 0) FROM blackminton_payments WHERE player_id = ${p.playerId} AND cancelled_at IS NULL) = ${p.paidSoFar}`,
            also
          )
        )
    ).returning({ playerId: blackmintonPaymentsTable.playerId });
  }
}
