import { type Db } from '@nba/db';
import type { blackmintonEveningsTable } from './schema';
import { defaultClosesAt, parisNow, registrationState, type EventInfo, type RegistrationState } from './evening';
import { EveningNotFoundError, NotABlackmintonEventError } from './errors';
import { EveningRepository } from './evening.repository';

export type EveningRow = typeof blackmintonEveningsTable.$inferSelect;

export interface EveningView extends EveningRow {
  event: EventInfo;
  /** La clôture effective : celle réglée, ou la veille à 23h59. */
  effectiveClosesAt: string;
  registrationState: RegistrationState;
}

/**
 * La soirée d'un rendez-vous de l'agenda, créée avec ses réglages par défaut à la
 * première ouverture (RF-BLK-001). L'agenda n'a ainsi pas à connaître ce domaine :
 * c'est l'appelant qui lui fournit le rendez-vous.
 */
export async function openEvening(db: Db, event: EventInfo | null | undefined, now: Date = new Date()): Promise<EveningView> {
  if (!event) throw new EveningNotFoundError();
  if (event.category !== 'blackminton') throw new NotABlackmintonEventError();
  const repo = new EveningRepository();
  const evening = (await repo.findByEvent(db, event.id)) ?? (await repo.create(db, event.id, now));
  if (!evening) throw new EveningNotFoundError();
  return toView(evening, event, now);
}

export function toView(evening: EveningRow, event: EventInfo, now: Date = new Date()): EveningView {
  return {
    ...evening,
    event,
    effectiveClosesAt: evening.registrationClosesAt ?? defaultClosesAt(event.startsAt),
    registrationState: registrationState(evening, event, parisNow(now))
  };
}
