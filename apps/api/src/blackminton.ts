import { createBlackmintonRouter, type EventInfo } from '@nba/blackminton-api';
import { getEventById, listEvents } from '@nba/events-api';
import { createSumUpClient, type SumUpBindings } from '@nba/buvette-api';
import type { Db } from '@nba/db';

/**
 * La soirée blackminton, composée avec l'agenda.
 *
 * Une soirée est un rendez-vous de l'agenda (RF-BLK-001) : son titre, sa date et sa
 * publication viennent de là. Le domaine `blackminton` ne lit pas l'agenda lui-même,
 * c'est l'API qui lui passe le rendez-vous, comme `content-version.ts` compose le CMS
 * et les créneaux.
 */
async function findEvent(db: Parameters<typeof getEventById>[0], eventId: number): Promise<EventInfo | null> {
  const event = await getEventById(db, eventId);
  if (!event) return null;
  return { id: event.id, title: event.title, startsAt: event.startsAt, category: event.category, status: event.status, venue: event.venueLabel };
}

/** La prochaine soirée publiée et pas encore passée : le portail n'en montre qu'une. */
async function findNextEvent(db: Db): Promise<EventInfo | null> {
  const upcoming = await listEvents(db, { limit: 200 });
  const next = upcoming
    .filter((e) => e.category === 'blackminton')
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
  return next ? { id: next.id, title: next.title, startsAt: next.startsAt, category: next.category, status: next.status, venue: next.venueLabel } : null;
}

/**
 * La relecture SumUp est celle de la buvette : un même compte marchand, une même clé, qui ne
 * sort jamais de l'API. Le domaine blackminton n'importe pas la buvette, l'API compose.
 */
const cardLookup = (env: unknown) => createSumUpClient(env as SumUpBindings);

export const blackmintonRouter = createBlackmintonRouter({ findEvent, findNextEvent, cardLookup });
