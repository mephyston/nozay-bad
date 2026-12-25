import type { RegistrationState } from '../shared/evening';

/**
 * Ce que le portail montre de la prochaine soirée, à n'importe quel visiteur : rien de
 * la compta ni de l'organisation interne.
 */
export interface PublicEvening {
  eventId: number;
  title: string;
  /** « 2027-01-16T17:30 » */
  startsAt: string;
  prices: { freePlay: number; tournament: number; both: number };
  freePlay: { startsAt: string; endsAt: string };
  tournament: { startsAt: string; endsAt: string };
  registrationOpensAt: string | null;
  registrationClosesAt: string;
  registrationState: RegistrationState;
  rulesHtml: string | null;
  venue: string | null;
  /** L'adresse de l'organisateur, pour annuler après paiement ; vide, le portail donne celle du club. */
  contactEmail: string | null;
  /**
   * Le nombre d'inscrits, pour donner envie — seulement passé {@link SOCIAL_PROOF_MIN} :
   * « 4 inscrits » découragerait plus qu'il n'entraîne.
   */
  playersCount: number | null;
}

/** En deçà, le portail tait le nombre d'inscrits (RF-BLK-001). */
export const SOCIAL_PROOF_MIN = 20;
