import { count, eq } from 'drizzle-orm';
import type { Db } from '@nba/db';
import { blackmintonPlayersTable } from '../shared/schema';

/** Les joueurs inscrits à la soirée, mineurs compris : une annulation efface la ligne. */
export async function countPlayers(db: Db, eveningId: number): Promise<number> {
  const [row] = await db.select({ n: count() }).from(blackmintonPlayersTable).where(eq(blackmintonPlayersTable.eveningId, eveningId));
  return row?.n ?? 0;
}
