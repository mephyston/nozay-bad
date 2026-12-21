import { and, eq, isNull } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonPlayersTable, type TeamWish } from '../shared/schema';

const players = blackmintonPlayersTable;

export class SetTeamWishRepository {
  /** Le vœu se porte sur qui a ouvert le groupe, et sur lui seul. */
  async set(db: Db, playerId: number, wish: TeamWish, now: Date): Promise<boolean> {
    const rows = await db.update(players).set({ teamWish: wish, updatedAt: now })
      .where(and(eq(players.id, playerId), isNull(players.registrantId)))
      .returning({ id: players.id });
    return rows.length === 1;
  }
}
