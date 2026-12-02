import { CHAMPIONSHIP_RULES, type Championship } from './championship';

/** Ce que le nom d'une équipe emprunte aux réglages du club. */
export interface TeamNaming {
  /** `club_settings.team_prefix`, numéro du département compris (« NBA91 »). */
  teamPrefix: string;
  /** `club_settings.department` (« 91 »). */
  department: string;
}

/**
 * Nom d'affichage d'une équipe : « NBA91-3 » en régional, « NBA-3 » en départemental.
 * Le numéro porte la hiérarchie.
 *
 * Le numéro du département ne sert qu'à distinguer les clubs de départements différents :
 * il n'apparaît qu'en régional et au-delà. Le retirer en départemental évite aussi que
 * deux équipes du club portent le même nom (la 1 du régional et la 1 des vétérans).
 *
 * Le préfixe vient des réglages du club, lus par les handlers ; le nom d'une équipe est
 * dérivé, jamais saisi. Un préfixe qui ne finit pas par le département reste intact.
 */
export function teamName(club: TeamNaming, team: { championship: Championship; number: number }): string {
  return `${teamPrefixFor(club, team.championship)}-${team.number}`;
}

function teamPrefixFor({ teamPrefix, department }: TeamNaming, championship: Championship): string {
  if (CHAMPIONSHIP_RULES[championship].level !== 'departmental') return teamPrefix;
  const dept = department.trim();
  if (!dept || !teamPrefix.endsWith(dept) || teamPrefix.length === dept.length) return teamPrefix;
  return teamPrefix.slice(0, -dept.length);
}
