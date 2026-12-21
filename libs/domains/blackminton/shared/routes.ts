import type { Db } from '@nba/db';
import type { EventInfo } from './evening';
import type { CardLookup } from './card-lookup';

/**
 * Ce que l'API fournit au domaine : le rendez-vous de l'agenda, lu par le domaine
 * `events`. Injecté par fabrique, pour que ce domaine n'importe jamais l'agenda.
 */
export interface BlackmintonDeps {
  findEvent: (db: Db, eventId: number) => Promise<EventInfo | null | undefined>;
  /** La prochaine soirée publiée de l'agenda, dont la date n'est pas passée. */
  findNextEvent: (db: Db) => Promise<EventInfo | null | undefined>;
  /** La relecture d'un paiement chez SumUp : l'API seule tient la clé, venue des bindings. */
  cardLookup: (env: unknown) => CardLookup;
}
