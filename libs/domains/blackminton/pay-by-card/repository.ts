import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonCardAttemptsTable, blackmintonPlayersTable } from '../shared/schema';
import { PaymentRepository } from '../shared/payment.repository';
import type { CardItem } from './dto';

export type CardAttemptRow = typeof blackmintonCardAttemptsTable.$inferSelect;
const t = blackmintonCardAttemptsTable;

export class PayByCardRepository {
  players(db: Db, eveningId: number, ids: number[]) {
    const p = blackmintonPlayersTable;
    return db.select().from(p).where(and(eq(p.eveningId, eveningId), inArray(p.id, ids)));
  }

  create(db: Db, values: { eveningId: number; foreignTxId: string; items: CardItem[]; amountCents: number; createdBy: string; now: Date }) {
    const { items, now, ...rest } = values;
    return db.insert(t).values({ ...rest, items: JSON.stringify(items), createdAt: now }).returning().get();
  }

  find(db: Db, foreignTxId: string) {
    return db.select().from(t).where(eq(t.foreignTxId, foreignTxId)).get();
  }

  /** Les tentatives d'une soirée qui demandent encore l'attention de l'accueil. */
  open(db: Db, eveningId: number) {
    return db.select().from(t)
      .where(and(eq(t.eveningId, eveningId), sql`(${t.status} IN ('pending', 'expired') OR ${t.anomaly} IS NOT NULL)`))
      .orderBy(asc(t.id)).all();
  }

  /**
   * Bornée : relues par le cron, quelques-unes à la fois, sur 24 h. Les tentatives en attente
   * d'abord : de vieilles expirées ne doivent pas leur prendre la place.
   */
  pending(db: Db, olderThan: Date, since: Date, limit: number) {
    const sec = (d: Date) => Math.floor(d.getTime() / 1000);
    return db.select().from(t)
      .where(sql`${t.status} IN ('pending', 'expired') AND ${t.createdAt} <= ${sec(olderThan)} AND ${t.createdAt} >= ${sec(since)}`)
      .orderBy(sql`${t.status} = 'pending' DESC`, asc(t.id)).limit(limit).all();
  }

  /**
   * Tranche une tentative encore en attente. Gardée : une relecture partie avant qu'une autre
   * règle le paiement ne doit pas le faire repasser en échec ou en expiré.
   */
  decide(db: Db, id: number, values: Partial<CardAttemptRow>, now: Date) {
    return db.update(t).set({ ...values, checkedAt: now }).where(and(eq(t.id, id), inArray(t.status, ['pending', 'expired'])));
  }

  /** Le trop-perçu d'une tentative que ce même passage vient de régler. */
  flagLate(db: Db, id: number, now: Date) {
    return db.update(t).set({ anomaly: 'late', checkedAt: now }).where(and(eq(t.id, id), eq(t.status, 'successful'), sql`${t.anomaly} IS NULL`));
  }

  /**
   * Le paiement est acquis : les paiements des joueurs entrent, chacun gardé, puis la tentative
   * passe réussie, dans le même lot. Tout exige que la tentative attende encore : rend `null` si
   * une autre relecture l'a déjà tranchée, sinon les joueurs dont le paiement est entré.
   */
  async settle(db: Db, attempt: CardAttemptRow, items: CardItem[], transactionCode: string | null, now: Date): Promise<Set<number> | null> {
    const payments = new PaymentRepository();
    const waiting = sql`EXISTS (SELECT 1 FROM blackminton_card_attempts WHERE id = ${attempt.id} AND status IN ('pending', 'expired'))`;
    const statements = [
      ...items.map((i) => payments.guardedInsert(db, attempt.eveningId, { ...i, method: 'sumup' }, attempt.createdBy, now, waiting)),
      db.update(t).set({ status: 'successful', transactionCode, checkedAt: now })
        .where(and(eq(t.id, attempt.id), inArray(t.status, ['pending', 'expired']))).returning({ id: t.id })
    ];
    const results = (await db.batch(statements as unknown as Parameters<Db['batch']>[0])) as unknown as { playerId?: number }[][];
    if (results[results.length - 1].length === 0) return null;
    return new Set(results.slice(0, -1).flat().map((r) => r.playerId!));
  }
}
