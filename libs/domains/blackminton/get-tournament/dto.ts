/** Le tournoi tel que le voient l'admin et le suivi public (RF-BLK-006, RF-BLK-007) : des noms d'équipe, aucun joueur. */

export interface TeamRef {
  id: number;
  name: string;
}

export interface MatchView {
  id: number;
  round: number;
  finalRank: number | null;
  teamA: TeamRef;
  teamB: TeamRef;
  court: number | null;
  scoreA: number | null;
  scoreB: number | null;
  forfeit: boolean;
}

export interface StandingView extends TeamRef {
  rank: number;
  played: number;
  wins: number;
  pointsFor: number;
  pointsAgainst: number;
  withdrawn: boolean;
}

export interface RoundView {
  round: number;
  final: boolean;
  matches: MatchView[];
  resting: TeamRef[];
}

/** Avant le lancement : les équipes qui entreraient, et le nombre de tours proposé. */
export interface TournamentDraft {
  launched: false;
  candidates: (TeamRef & { present: number; strength: number | null })[];
  proposedRounds: number;
  maxRounds: number;
  capacity: number;
  courts: number;
  closed: boolean;
}

export interface TournamentLive {
  launched: true;
  rounds: number;
  currentRound: number;
  /** `rounds` : les tours ; `finals` : les finales de classement ; `done` : classement final établi. */
  stage: 'rounds' | 'finals' | 'done';
  maxRounds: number;
  courts: number;
  pools: { A: StandingView[]; B: StandingView[] };
  /** Du dernier tiré au premier. */
  history: RoundView[];
  ranking: (TeamRef & { rank: number })[] | null;
  closed: boolean;
}

export type TournamentView = TournamentDraft | TournamentLive;
