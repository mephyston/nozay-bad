import type { Formula } from './schema';

/**
 * Règles pures de la soirée (RF-BLK-001).
 *
 * Dates et heures sont locales, en texte, comme dans l'agenda : tout se passe à
 * l'heure de Paris, et « 23:59 » se compare tel quel.
 */

/** Ce que le domaine a besoin de savoir du rendez-vous de l'agenda. */
export interface EventInfo {
  id: number;
  title: string;
  /** « 2027-01-16T17:30 » */
  startsAt: string;
  category: string;
  status: 'draft' | 'published' | 'cancelled';
  /** Le lieu, tel que l'agenda l'écrit (« Gymnase … ») ; absent, le portail n'en dit rien. */
  venue?: string | null;
}

export interface EveningPrices {
  freePlayPriceCents: number;
  tournamentPriceCents: number;
  bothPriceCents: number;
}

export function priceOf(formula: Formula, prices: EveningPrices): number {
  if (formula === 'free_play') return prices.freePlayPriceCents;
  if (formula === 'tournament') return prices.tournamentPriceCents;
  return prices.bothPriceCents;
}

export const includesTournament = (formula: Formula): boolean => formula !== 'free_play';

/** La veille de la soirée à 23h59, quand aucune clôture n'est réglée. */
export function defaultClosesAt(eventStartsAt: string): string {
  const day = new Date(`${eventStartsAt.slice(0, 10)}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() - 1);
  return `${day.toISOString().slice(0, 10)}T23:59`;
}

/** Le refus du portail, tournoi lancé : la formule avec tournoi se prend sur place. */
export const TOURNAMENT_STARTED = 'Le tournoi a commencé : inscrivez-vous sur place.';

export type RegistrationState = 'not_open' | 'open' | 'closed';

/**
 * L'état des inscriptions en ligne, à un instant local donné (« 2027-01-05T14:00 »).
 * Un rendez-vous qui n'est pas publié n'accepte rien.
 */
export function registrationState(
  evening: { registrationOpensAt: string | null; registrationClosesAt: string | null },
  event: Pick<EventInfo, 'startsAt' | 'status'>,
  nowLocal: string
): RegistrationState {
  if (event.status !== 'published' || !evening.registrationOpensAt) return 'not_open';
  if (nowLocal < evening.registrationOpensAt) return 'not_open';
  const closesAt = evening.registrationClosesAt ?? defaultClosesAt(event.startsAt);
  return nowLocal <= closesAt ? 'open' : 'closed';
}

/** L'instant présent en heure de Paris, au format de l'agenda. */
export function parisNow(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false
  }).format(now);
  return parts.replace(' ', 'T');
}
