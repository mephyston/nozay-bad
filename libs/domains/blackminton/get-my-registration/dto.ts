import type { PlayerView } from '../shared/player-view';
import type { RegistrationState } from '../shared/evening';
import type { TeamView } from '../shared/team-view';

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
  /** Mon équipe, composition comprise ; `null` si je suis en recherche d'équipe. */
  team: TeamView | null;
  /** Le nom de l'équipe de chaque joueur que j'ai inscrit, par identifiant d'équipe. */
  teamNames: Record<number, string>;
  /** À payer sur place pour moi et les joueurs que j'ai inscrits, en centimes. */
  totalCents: number;
}
