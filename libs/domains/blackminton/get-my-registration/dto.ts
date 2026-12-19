import type { PlayerView } from '../shared/player-view';
import type { RegistrationState } from '../shared/evening';

/** Ce que voit sur le portail l'adresse connectée (RF-BLK-002). */
export interface MyRegistration {
  eventId: number;
  registrationState: RegistrationState;
  registrationClosesAt: string;
  /** Mon inscription, ou `null` si l'adresse n'est pas inscrite. */
  me: PlayerView | null;
  /** Qui m'a inscrit, si ce n'est pas moi. */
  registeredBy: { firstName: string; lastName: string } | null;
  /** Les joueurs que j'ai inscrits, mineurs compris. */
  added: PlayerView[];
  /** À payer sur place pour moi et les joueurs que j'ai inscrits, en centimes. */
  totalCents: number;
}
