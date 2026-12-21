import { type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { openEvening, type EveningView } from '../shared/open-evening';

/** Lecture de la soirée d'un rendez-vous, créée à la première ouverture (RF-BLK-001). */
export const getEvening = (db: Db, event: EventInfo | null | undefined, now: Date = new Date()): Promise<EveningView> =>
  openEvening(db, event, now);
