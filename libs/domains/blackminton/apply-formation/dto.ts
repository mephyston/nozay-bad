/** La formation que l'organisateur applique, telle qu'il l'a revue (RF-BLK-005). */
export interface ApplyFormationInput {
  completions: { teamId: number; playerIds: number[] }[];
  newTeams: { playerIds: number[] }[];
}

/** Une équipe à créer : son nom tiré, son code, ses joueurs. */
export interface NewTeam {
  name: string;
  nameKey: string;
  code: string;
  playerIds: number[];
  /** Faux pour l'équipe d'un groupe qui veut jouer seul (RF-BLK-005). */
  completable: boolean;
  /** Le capitaine désigné d'office (RF-BLK-003). */
  captainId: number | null;
}

/** Des joueurs pour une équipe existante, et son capitaine si elle n'en a pas. */
export interface Completion {
  teamId: number;
  playerIds: number[];
  captainId: number | null;
}
