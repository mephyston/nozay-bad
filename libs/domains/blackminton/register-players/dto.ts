import type { Formula, Level, TeamWish } from '../shared/schema';
import type { PlayerView } from '../shared/player-view';

export interface PlayerInput {
  firstName: string;
  lastName: string;
  formula: Formula;
  /** Demandé seulement si la formule comprend le tournoi ; ignoré sinon. */
  level?: Level | null;
  photoConsent?: boolean;
}

export interface AddedPlayerInput extends PlayerInput {
  /** Un mineur n'a pas d'adresse ; un adulte ajouté en a toujours une. */
  isMinor: boolean;
  email?: string | null;
}

/**
 * Une démarche d'inscription sur le portail (RF-BLK-002). `email` est l'adresse que le
 * portail a vérifiée par code : c'est elle qui inscrit. `self` manque quand l'inscripteur,
 * déjà inscrit, revient ajouter d'autres joueurs.
 */
export interface RegisterPlayersInput {
  eventId: number;
  email: string;
  self?: PlayerInput | null;
  others: AddedPlayerInput[];
  /** Le groupe joue seul ou accepte d'être complété (RF-BLK-005) ; retenu à la première démarche. */
  teamWish?: TeamWish;
  acceptTerms: true;
}

/** Qui prévenir par courriel : chaque adresse inscrite reçoit un message (RF-BLK-002). */
export interface RegistrationNotice {
  email: string;
  firstName: string;
  /** Vrai pour l'inscripteur ; faux pour un adulte qu'il a inscrit. */
  isRegistrant: boolean;
}

export interface RegisterPlayersOutput {
  /** Le titre du rendez-vous, pour les courriels. */
  eveningTitle: string;
  registrant: { firstName: string; lastName: string };
  /** Les joueurs créés par cette démarche. */
  /** À payer sur place pour tout le foyer de l'inscripteur, ajouts compris. */
  totalCents: number;
  created: PlayerView[];
  notices: RegistrationNotice[];
}
