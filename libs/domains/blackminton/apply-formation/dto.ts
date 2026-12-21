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
}
