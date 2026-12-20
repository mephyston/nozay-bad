import { eq } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonPlayersTable, blackmintonTeamsTable } from './schema';
import { PaymentRepository } from './payment.repository';
import { buildLineup, type Lineup } from './lineup';

/** Les équipes d'une soirée, leurs joueurs et qui est là : de quoi former et engager les équipes. */
export async function loadLineup(db: Db, eveningId: number): Promise<Lineup> {
  const [players, teams, paid] = await Promise.all([
    db.select().from(blackmintonPlayersTable).where(eq(blackmintonPlayersTable.eveningId, eveningId)).orderBy(blackmintonPlayersTable.id).all(),
    db.select().from(blackmintonTeamsTable).where(eq(blackmintonTeamsTable.eveningId, eveningId)).orderBy(blackmintonTeamsTable.name).all(),
    new PaymentRepository().activeByPlayer(db, eveningId)
  ]);
  return buildLineup(players, teams, paid);
}
