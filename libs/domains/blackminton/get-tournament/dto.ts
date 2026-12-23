/** Le tournoi tel que le voient l'admin et le suivi public (RF-BLK-006, RF-BLK-007) : des noms d'équipe, aucun joueur. */

export interface TeamRef {
  id: number;
  name: string;
}

export interface MatchView {
  id: number;
  finalRank: number | null;
  teamA: TeamRef;
  teamB: TeamRef;
  court: number | null;
  scoreA: number | null;
  scoreB: number | null;
  forfeit: boolean;
  /** Quand il a reçu son terrain (ISO) : le chronomètre de l'admin. Vide s'il attend, ou joué avant la 0061. */
  courtAt: string | null;
}

export interface StandingView extends TeamRef {
  rank: number;
  played: number;
  wins: number;
  /** Le taux de victoires, de 0 à 1 : premier critère du classement. */
  winRate: number;
  /** Le point-average, points marqués moins encaissés : il départage les égalités. */
  pointAverage: number;
  pointsFor: number;
  pointsAgainst: number;
  withdrawn: boolean;
}

/** L'horaire du tournoi : les finales, et le dernier moment où un match de poule commence (« HH:MM »). */
export interface TournamentSchedule {
  finalsAt: string;
  lastPoolStart: string;
  /** L'heure des finales, ce jour-là (« 2027-01-16T22:10 ») : l'écran en tire le compte à rebours. */
  finalsAtLocal: string;
}

/** Avant le lancement : les équipes qui entreraient, et à peu près combien de matchs chacune jouera. */
export interface TournamentDraft extends TournamentSchedule {
  launched: false;
  candidates: (TeamRef & { present: number; strength: number | null })[];
  estimatedMatchesPerTeam: number;
  courts: number;
  closed: boolean;
}

export interface TournamentLive extends TournamentSchedule {
  launched: true;
  /** Plus aucun match de poule ne commence : l'heure des finales approche, ou elles sont lancées. */
  poolClosed: boolean;
  /** `pool` : les matchs de poule ; `finals` : les finales de classement ; `done` : classement final établi. */
  stage: 'pool' | 'finals' | 'done';
  courts: number;
  /** La durée d'un match réglée : au-delà, le chronomètre de l'admin passe à l'alerte. */
  matchMinutes: number;
  /** La poule unique, classée. */
  standings: StandingView[];
  /** Les matchs en cours, terrain par terrain. */
  onCourt: MatchView[];
  /** Les matchs appariés qui attendent un terrain, dans l'ordre où ils le prendront. */
  upcoming: MatchView[];
  /** Les matchs joués, le dernier saisi en tête. */
  results: MatchView[];
  /** Les équipes libres qui attendent un adversaire. */
  waiting: TeamRef[];
  /** Les finales de classement, du rang 1 au dernier. */
  finals: MatchView[];
  ranking: (TeamRef & { rank: number })[] | null;
  closed: boolean;
}

export type TournamentView = TournamentDraft | TournamentLive;
