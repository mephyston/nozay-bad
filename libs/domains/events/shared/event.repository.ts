import { eq } from 'drizzle-orm';
import { type DbOrTx } from '@nba/db';
import { clubEventsTable, type ClubEventRow } from './schema';

/** Un rendez-vous par son identifiant : ce que lisent les domaines composés par l'API. */
export function getEventById(db: DbOrTx, id: number): Promise<ClubEventRow | undefined> {
  return db.select().from(clubEventsTable).where(eq(clubEventsTable.id, id)).get();
}
