import { createBlackmintonRouter, type EventInfo } from '@nba/blackminton-api';
import { getEventById } from '@nba/events-api';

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
  return { id: event.id, title: event.title, startsAt: event.startsAt, category: event.category, status: event.status };
}

export const blackmintonRouter = createBlackmintonRouter({ findEvent });
