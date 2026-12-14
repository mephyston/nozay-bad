/**
 * Ce que les autres équipes du club font de la même journée, et ce que cela interdit.
 *
 * Trois règles des départementaux mixte et masculin, qu'aucune composition ne révèle seule :
 *
 * - `W10` — **équipe incomplète au-dessus d'une équipe complète** (art. 7.4.3) : « une équipe
 *   doit se présenter au complet si une des équipes inférieures du club se présente
 *   complète ». Sinon, toutes les équipes inférieures à l'équipe incomplète perdent.
 * - `W11` — **équipe forfait** (art. 7.3.3) : aucun joueur de sa composition de la journée
 *   précédente ne joue pour une autre équipe du club cette journée, quel que soit le
 *   championnat ; et toutes les équipes inférieures du même championnat perdent.
 * - `W12` — **équipe au repos** (art. 6.3.10) : aucun membre ne descend, un seul monte. La
 *   composition de référence est celle de la journée précédente.
 *
 * Masculin : la D4 « Promotion » forme un monde à part pour les deux cascades. Un forfait en
 * D1-D3 entraîne les équipes inférieures hors D4, une équipe incomplète en D1-D3 celles de
 * D2-D3 ; en D4, l'une et l'autre n'entraînent que la D4.
 */

import { fullName, type PlayerRanking } from './player';
import { getDivision, type ChampionshipRules } from './championship';
import type { ClubTeamRow, LineupSlotRow, TeamFixtureRow } from './schema';
import type { LineupIssue } from './lineup-rules';
import type { PlayerHistoryEntry } from './titularisation';

/** Une autre équipe du club, sur la même semaine. */
export interface TeamOnDay {
  teamId: number;
  number: number;
  division: string;
  championship: string;
  name: string;
  status: 'scheduled' | 'bye' | 'forfeit';
  filledLines: number;
  expectedLines: number;
  licences: string[];
}

export interface ClubDayContext {
  rules: ChampionshipRules;
  /** L'équipe composée ; `status` est celui de sa rencontre (`scheduled` faute de rencontre). */
  team: { id: number; number: number; division: string; name: string; status: TeamOnDay['status'] };
  players: Map<string, PlayerRanking>;
  filledLines: number;
  expectedLines: number;
  others: TeamOnDay[];
  /** Historique de la saison avant cette semaine : donne la composition de la veille. */
  history: Map<string, PlayerHistoryEntry[]>;
}

const fault = (code: string, message: string, article: string, licence?: string): LineupIssue =>
  ({ code, severity: 'warning', message, article, ...(licence ? { licence } : {}) });

/** La composition de la dernière journée jouée par chaque équipe, avant cette semaine. */
export function previousCompositions(history: Map<string, PlayerHistoryEntry[]>): Map<number, Set<string>> {
  const latest = new Map<number, { week: string; licences: Set<string> }>();
  for (const [licence, entries] of history) {
    for (const e of entries) {
      const seen = latest.get(e.teamId);
      if (!seen || e.weekStart > seen.week) latest.set(e.teamId, { week: e.weekStart, licences: new Set([licence]) });
      else if (e.weekStart === seen.week) seen.licences.add(licence);
    }
  }
  return new Map([...latest].map(([id, v]) => [id, v.licences]));
}

export function checkClubDay(ctx: ClubDayContext): LineupIssue[] {
  const multi = ctx.rules.multiTeam;
  if (!multi) return [];

  const promotion = multi.promotionDivision;
  /** Même monde pour les cascades : en masculin, la D4 d'un côté, le reste de l'autre. */
  const sameTier = (a: string, b: string) => promotion === null || (a === promotion) === (b === promotion);
  /** Une équipe inférieure qu'atteint la cascade de l'équipe incomplète : masculin, pas la D1. */
  const reachable = (division: string) =>
    multi.incompleteDivisions === null || multi.incompleteDivisions.includes(division);

  const self: TeamOnDay = {
    teamId: ctx.team.id, number: ctx.team.number, division: ctx.team.division, championship: ctx.rules.code,
    name: ctx.team.name, status: ctx.team.status, filledLines: ctx.filledLines, expectedLines: ctx.expectedLines,
    licences: [...ctx.players.keys()]
  };
  const siblings = [self, ...ctx.others.filter((o) => o.championship === ctx.rules.code)];
  const below = (upper: TeamOnDay) =>
    siblings.filter((t) => t.number > upper.number && sameTier(t.division, upper.division));

  const issues: LineupIssue[] = [];
  const refs = previousCompositions(ctx.history);

  // ── W10 — incomplète au-dessus d'une complète (art. 7.4.3) ──
  const isIncomplete = (t: TeamOnDay) => t.status === 'scheduled' && t.filledLines > 0 && t.filledLines < t.expectedLines;
  const isComplete = (t: TeamOnDay) =>
    t.status === 'scheduled' && t.expectedLines > 0 && t.filledLines >= t.expectedLines;
  for (const upper of siblings.filter(isIncomplete)) {
    const lower = below(upper).filter((t) => reachable(t.division));
    const complete = lower.filter(isComplete);
    if (complete.length === 0) continue;

    if (upper === self) {
      issues.push(fault('W10', `Équipe incomplète alors que ${complete.map((t) => t.name).join(', ')}, en dessous, se présente complète : toutes les équipes du dessous perdraient leur rencontre par pénalité. Une seule dérogation par saison et par équipe.`, '7.4.3'));
    } else if (lower.includes(self)) {
      issues.push(fault('W10', `${upper.name} se présente incomplète alors qu'une équipe en dessous est complète : cette rencontre serait perdue par pénalité, sauf dérogation accordée à ${upper.name}.`, '7.4.3'));
    }
  }

  // ── W11 — équipe forfait (art. 7.3.3) ──
  for (const forfeit of ctx.others.filter((o) => o.status === 'forfeit')) {
    for (const [licence, player] of ctx.players) {
      if (refs.get(forfeit.teamId)?.has(licence)) {
        issues.push(fault('W11', `${fullName(player)} a joué la journée précédente pour ${forfeit.name}, déclarée forfait cette semaine : il ne peut jouer pour aucune autre équipe du club. La rencontre serait perdue par pénalité.`, '7.3.3', licence));
      }
    }
    if (forfeit.championship === ctx.rules.code && below(forfeit).includes(self)) {
      issues.push(fault('W11', `${forfeit.name} est déclarée forfait sur cette journée : toutes les équipes du dessous perdent leur rencontre par pénalité.`, '7.3.3'));
    }
  }

  // ── W12 — équipe au repos (art. 6.3.10) ──
  for (const rest of siblings.filter((t) => t.status === 'bye')) {
    const members = refs.get(rest.teamId);
    if (!members) continue;

    if (self.number > rest.number) {
      for (const [licence, player] of ctx.players) {
        if (members.has(licence)) {
          issues.push(fault('W12', `${fullName(player)} est membre de ${rest.name}, au repos sur cette journée : il ne peut pas descendre dans une équipe inférieure.`, '6.3.10', licence));
        }
      }
    } else {
      const climbing = new Set(
        siblings
          .filter((t) => t.number < rest.number && t.status === 'scheduled')
          .flatMap((t) => t.licences.filter((l) => members.has(l)))
      );
      if (climbing.size > 1 && self.licences.some((l) => members.has(l))) {
        issues.push(fault('W12', `${climbing.size} membres de ${rest.name}, au repos, montent sur cette journée : un seul est admis.`, '6.3.10'));
      }
    }
  }

  return issues;
}

/**
 * Les autres équipes de la semaine, telles que les règles les lisent. Une équipe régionale
 * dispute deux rencontres : elle joue si l'une d'elles se joue.
 */
export function teamsOnDay(
  weekFixtures: Array<{ fixture: TeamFixtureRow; team: ClubTeamRow }>,
  weekSlots: LineupSlotRow[],
  nameOf: (team: ClubTeamRow) => string
): TeamOnDay[] {
  const byTeam = new Map<number, { team: ClubTeamRow; fixtures: TeamFixtureRow[] }>();
  for (const { fixture, team } of weekFixtures) {
    const seen = byTeam.get(team.id) ?? { team, fixtures: [] };
    seen.fixtures.push(fixture);
    byTeam.set(team.id, seen);
  }

  return [...byTeam.values()].map(({ team, fixtures }) => {
    const ids = new Set(fixtures.map((f) => f.id));
    const slots = weekSlots.filter((sl) => ids.has(sl.fixtureId));
    const perFixture = fixtures.map((f) => slots.filter((sl) => sl.fixtureId === f.id).length);
    const statuses = fixtures.map((f) => f.status);
    return {
      teamId: team.id,
      number: team.number,
      division: team.division,
      championship: team.championship,
      name: nameOf(team),
      status: statuses.includes('scheduled') ? 'scheduled' : statuses.includes('forfeit') ? 'forfeit' : 'bye',
      filledLines: Math.max(0, ...perFixture),
      expectedLines: getDivision(team.championship, team.division)?.format.length ?? 0,
      licences: [...new Set(slots.flatMap((sl) => [sl.licence1, ...(sl.licence2 ? [sl.licence2] : [])]))]
    };
  });
}
