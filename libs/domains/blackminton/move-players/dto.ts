/** Déplacer d'un coup un joueur ou tout un groupe d'inscription (RF-BLK-005). */
export interface MovePlayersInput {
  playerIds: number[];
  /** L'équipe visée ; `null` pour les remettre en recherche d'équipe. Ignoré avec `newTeam`. */
  teamId: number | null;
  /** Former une équipe nouvelle, au nom tiré au sort, avec ces joueurs. */
  newTeam?: boolean;
}

export interface MovePlayersOutput {
  teamId: number | null;
  teamName: string | null;
  moved: number;
}

export interface NewTeamDraft {
  name: string;
  nameKey: string;
  code: string;
}
