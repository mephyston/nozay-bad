import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonEveningsTable, blackmintonPaymentsTable, blackmintonPlayersTable } from '../shared/schema';
import type { Formula, PaymentMethod } from '../shared/schema';

export interface PaymentToRecord {
  playerId: number;
  amountCents: number;
  method: PaymentMethod;
  formula: Formula;
  /** Ce que le joueur avait payé quand l'écran a calculé le dû. */
  paidSoFar: number;
}

export class RecordPaymentsRepository {
  async players(db: Db, eveningId: number, ids: number[]) {
    const t = blackmintonPlayersTable;
    return db.select().from(t).where(and(eq(t.eveningId, eveningId), inArray(t.id, ids)));
  }

  async eveningClosed(db: Db, eveningId: number): Promise<boolean> {
    const [row] = await db.all<{ closed: number | null }>(sql`SELECT closed_at AS closed FROM blackminton_evenings WHERE id = ${eveningId}`);
    return row?.closed != null;
  }

  /**
   * Les paiements d'un seul lot, chacun gardé : il n'entre que si le joueur n'a ni
   * paiement offert ni autre paiement depuis le calcul du dû, et si la soirée n'est pas
   * clôturée. Deux écrans qui encaissent le même joueur au même instant n'en passent qu'un.
   * Rend les joueurs dont le paiement est réellement entré.
   */
  async record(db: Db, eveningId: number, payments: PaymentToRecord[], recordedBy: string, now: Date): Promise<Set<number>> {
    const e = blackmintonEveningsTable;
    const statements = payments.map((p) =>
      db.insert(blackmintonPaymentsTable).select(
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
              sql`(SELECT COALESCE(SUM(amount_cents), 0) FROM blackminton_payments WHERE player_id = ${p.playerId} AND cancelled_at IS NULL) = ${p.paidSoFar}`
            )
          )
      ).returning({ playerId: blackmintonPaymentsTable.playerId })
    );
    const results = (await db.batch(statements as unknown as Parameters<Db['batch']>[0])) as unknown as { playerId: number }[][];
    return new Set(results.flat().map((r) => r.playerId));
  }
}
