import type { PlayerView } from '../shared/player-view';
import type { PaymentState } from '../shared/payments';
import type { EveningPrices } from '../shared/evening';

/** Un inscrit vu par les organisateurs : son adresse, son équipe, la date de son inscription. */
export interface RosterPlayer extends PlayerView {
  registrantId: number | null;
  teamName: string | null;
  isCaptain: boolean;
  registeredAt: string;
  payment: PaymentState;
}

/** Un groupe : un inscripteur et ceux qu'il a inscrits, ce que l'accueil encaissera ensemble. */
export interface RosterGroup {
  /** Le joueur qui a ouvert le groupe. */
  leadId: number;
  players: RosterPlayer[];
  totalCents: number;
  /** Ce que le groupe doit encore, à l'accueil. */
  dueCents: number;
}

export interface RosterTeam {
  id: number;
  name: string;
  code: string;
  completable: boolean;
  size: number;
  hasCaptain: boolean;
}

export interface Roster {
  groups: RosterGroup[];
  teams: RosterTeam[];
  counts: {
    players: number;
    minors: number;
    freePlay: number;
    tournament: number;
    both: number;
    /** Joueurs du tournoi sans équipe : l'organisateur les placera (RF-BLK-005). */
    seeking: number;
    teams: number;
    /** Équipes de moins de 3 joueurs. */
    incompleteTeams: number;
  };
  /** Mineurs inscrits deux fois par le même inscripteur (même prénom, même nom) : à trancher. */
  minorDuplicates: { firstName: string; lastName: string; ids: number[] }[];
  totalCents: number;
  /** L'accueil : présents (payés ou offerts), encaissé par mode, et ce qui reste à encaisser. */
  desk: { present: number; offered: number; cashCents: number; sumupCents: number; dueCents: number };
  /** Soirée clôturée : plus aucun paiement (RF-BLK-004). */
  closed: boolean;
  /** Les tarifs du moment, pour les formulaires de l'organisateur. */
  prices: EveningPrices;
  /** Passé la limite sur place, un arrivant au tournoi rejoint une équipe existante (RF-BLK-002). */
  teamsFormed: boolean;
  /** « 19:45 » */
  onsiteLimitAt: string;
}
