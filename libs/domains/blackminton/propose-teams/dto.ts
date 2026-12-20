import type { Lineup } from '../shared/lineup';
import type { Formation } from '../shared/formation';

/** L'onglet « Équipes » de l'admin (RF-BLK-005) : les équipes, qui est là, et la proposition. */
export interface TeamFormation {
  lineup: Lineup;
  proposal: Formation;
  /** Tournoi lancé : la formation n'est plus proposée, on place les joueurs un à un. */
  launched: boolean;
  closed: boolean;
}
