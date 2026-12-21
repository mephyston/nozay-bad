import type { PlayerView } from '../shared/player-view';
import type { RegistrationState } from '../shared/evening';
import type { TeamView } from '../shared/team-view';
import type { TeamWish } from '../shared/schema';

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
  /** Mon équipe, une fois formée par l'organisateur ; `null` avant. */
  team: TeamView | null;
  /**
   * Mon groupe pour le tournoi (RF-BLK-005) : son vœu, et s'il peut jouer seul (3 joueurs du
   * tournoi au moins). Seul qui l'a ouvert (`isLead`) change le vœu.
   */
  group: { wish: TeamWish; isLead: boolean; tournamentPlayers: number };
  /** Le nom de l'équipe de chaque joueur que j'ai inscrit, par identifiant d'équipe. */
  teamNames: Record<number, string>;
  /** À payer sur place pour moi et les joueurs que j'ai inscrits, en centimes. */
  totalCents: number;
}
