import { type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { openEvening, type EveningView } from '../shared/open-evening';
import { SOCIAL_PROOF_MIN, type PublicEvening } from './dto';
import { countPlayers } from './repository';

/**
 * La prochaine soirée publiée, telle que le portail l'affiche (RF-BLK-001). Aucune
 * soirée à venir : `null`, et le portail annonce « Prochaine soirée bientôt annoncée ».
 */
export async function getPublicEvening(db: Db, event: EventInfo | null | undefined, now: Date = new Date()): Promise<PublicEvening | null> {
  if (!event || event.status !== 'published') return null;
  const evening = await openEvening(db, event, now);
  const players = await countPlayers(db, evening.id);
  return toPublic(evening, players >= SOCIAL_PROOF_MIN ? players : null);
}

export function toPublic(e: EveningView, playersCount: number | null = null): PublicEvening {
  return {
    eventId: e.event.id,
    title: e.event.title,
    startsAt: e.event.startsAt,
    prices: { freePlay: e.freePlayPriceCents, tournament: e.tournamentPriceCents, both: e.bothPriceCents },
    freePlay: { startsAt: e.freePlayStartsAt, endsAt: e.freePlayEndsAt },
    tournament: { startsAt: e.tournamentStartsAt, endsAt: e.tournamentEndsAt },
    registrationOpensAt: e.registrationOpensAt,
    registrationClosesAt: e.effectiveClosesAt,
    registrationState: e.registrationState,
    rulesHtml: e.rulesHtml,
    venue: e.event.venue ?? null,
    contactEmail: e.contactEmail ?? null,
    playersCount
  };
}
