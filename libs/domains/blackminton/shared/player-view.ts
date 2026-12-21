import { priceOf, type EveningPrices } from './evening';
import type { blackmintonPlayersTable, Formula, Level } from './schema';

export type PlayerRow = typeof blackmintonPlayersTable.$inferSelect;

/** Un joueur tel que le voit celui qui gère son inscription : rien d'un autre joueur. */
export interface PlayerView {
  id: number;
  firstName: string;
  lastName: string;
  email: string | null;
  isMinor: boolean;
  formula: Formula;
  level: Level | null;
  teamId: number | null;
  photoConsent: boolean;
  /** À payer sur place, en centimes. */
  priceCents: number;
}

export function toPlayerView(p: PlayerRow, prices: EveningPrices): PlayerView {
  return {
    id: p.id,
    firstName: p.firstName,
    lastName: p.lastName,
    email: p.email,
    isMinor: p.isMinor,
    formula: p.formula,
    level: p.level,
    teamId: p.teamId,
    photoConsent: p.photoConsent,
    priceCents: priceOf(p.formula, prices)
  };
}

/** Prénom et nom tels qu'on les montre et qu'on les compare (espaces resserrés). */
export const cleanName = (s: string) => s.trim().replace(/\s+/g, ' ');

/** Une adresse comparable : sans espaces autour, en minuscules. */
export const cleanEmail = (s: string) => s.trim().toLowerCase();
