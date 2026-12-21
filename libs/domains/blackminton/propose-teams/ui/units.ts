import type { LineupPlayer, LineupTeam } from '../../shared/lineup';
import { TEAM_MAX } from '../../shared/teams';

/**
 * Le glisser-déposer de l'onglet Équipes (RF-BLK-005). Un groupe d'inscription veut jouer
 * ensemble : il s'affiche en un bloc et se glisse en entier ; un joueur du bloc se glisse seul.
 */
export interface Unit {
  key: string;
  /** « Groupe de Léa · 3 » ; vide pour un joueur seul. */
  label: string;
  players: LineupPlayer[];
}

/** Les joueurs d'une équipe ou de la liste « Sans équipe », regroupés par groupe d'inscription. */
export function unitsOf(players: LineupPlayer[]): Unit[] {
  const groups = new Map<number, LineupPlayer[]>();
  for (const p of players) groups.set(p.groupId, [...(groups.get(p.groupId) ?? []), p]);
  return [...groups].map(([groupId, members]) => {
    const lead = members.find((p) => p.id === groupId) ?? members[0];
    const de = /^[aeiouyhàâäéèêëîïôöûü]/i.test(lead.firstName) ? "d'" : 'de ';
    return { key: `g${groupId}`, label: members.length > 1 ? `Groupe ${de}${lead.firstName} · ${members.length}${lead.ownTeam ? ' · veut jouer seul' : ''}` : '', players: members };
  });
}

/** L'équipe peut-elle recevoir ces joueurs sans dépasser 6 ? Ceux qui y sont déjà ne comptent pas deux fois. */
export const fits = (team: LineupTeam, ids: number[]) => team.players.filter((p) => !ids.includes(p.id)).length + ids.length <= TEAM_MAX;
