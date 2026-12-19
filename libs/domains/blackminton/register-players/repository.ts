import { and, eq, inArray, or, sql } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonPlayersTable } from '../shared/schema';
import type { PlayerRow } from '../shared/player-view';

export type NewPlayer = Omit<typeof blackmintonPlayersTable.$inferInsert, 'registrantId'>;

export class RegisterPlayersRepository {
  async findByEmail(db: Db, eveningId: number, email: string): Promise<PlayerRow | undefined> {
    const [row] = await db
      .select()
      .from(blackmintonPlayersTable)
      .where(and(eq(blackmintonPlayersTable.eveningId, eveningId), eq(blackmintonPlayersTable.email, email)))
      .limit(1);
    return row;
  }

  async takenEmails(db: Db, eveningId: number, emails: string[]): Promise<string[]> {
    if (emails.length === 0) return [];
    const rows = await db
      .select({ email: blackmintonPlayersTable.email })
      .from(blackmintonPlayersTable)
      .where(and(eq(blackmintonPlayersTable.eveningId, eveningId), inArray(blackmintonPlayersTable.email, emails)));
    return rows.map((r) => r.email!).filter(Boolean);
  }

  /**
   * Inscrit l'inscripteur (s'il ne l'est pas déjà) puis ses joueurs, d'un seul lot. Les
   * ajoutés désignent l'inscripteur par sa clé naturelle (soirée, adresse) : dans un lot,
   * `last_insert_rowid()` ne désigne que la dernière ligne insérée.
   */
  async insertAll(db: Db, eveningId: number, registrantEmail: string, self: NewPlayer | null, others: NewPlayer[]): Promise<void> {
    const registrantId = sql`(SELECT id FROM blackminton_players WHERE evening_id = ${eveningId} AND email = ${registrantEmail})`;
    const statements = [
      ...(self ? [db.insert(blackmintonPlayersTable).values(self)] : []),
      ...others.map((o) => db.insert(blackmintonPlayersTable).values({ ...o, registrantId: registrantId as any }))
    ];
    await db.batch(statements as [any, ...any[]]);
  }

  /** L'inscripteur et tous les joueurs qu'il a inscrits, dans l'ordre de saisie. */
  async household(db: Db, eveningId: number, registrantId: number): Promise<PlayerRow[]> {
    return db
      .select()
      .from(blackmintonPlayersTable)
      .where(
        and(
          eq(blackmintonPlayersTable.eveningId, eveningId),
          or(eq(blackmintonPlayersTable.id, registrantId), eq(blackmintonPlayersTable.registrantId, registrantId))
        )
      )
      .orderBy(blackmintonPlayersTable.id);
  }
}
