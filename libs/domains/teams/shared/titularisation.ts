/**
 * Titularisation : un joueur qui a trop joué au-dessus ne redescend plus.
 *
 * Texte des départementaux mixte et masculin, identique dans les deux (art. 6.3.2) :
 *
 * > Un joueur ayant disputé plus de 3 rencontres avec une équipe ne pourra plus être aligné
 * > dans une équipe inférieure du même club, qui dispute le même championnat.
 * > Les rencontres se cumulent. Si un joueur joue 3 rencontres pour l'équipe 1 de son club
 * > puis descend en équipe 2, dès son premier match en équipe 2 il ne pourra plus jouer
 * > pour l'équipe 3.
 *
 * L'exemple fixe la lecture : 3 rencontres en équipe 1 laissent jouer en équipe 2 (« plus
 * de 3 », pas « 3 »), et 3 + 1 ferment l'équipe 3. On additionne donc les rencontres de
 * **toutes** les équipes au-dessus de celle qu'on compose.
 *
 * Une **rencontre**, pas une ligne : un SH1 et un DH1 joués le même soir font une rencontre.
 *
 * Le compte ne franchit pas les championnats : « le même championnat », dit le texte. Le
 * mixte et le masculin se lient par d'autres règles (renforts `W6`, semaine exclusive `E4`).
 * Le régional, lui, ferme le départemental au-delà de deux rencontres (`W9`, art. 6.1.7).
 *
 * Le contrôle reste un avertissement : l'historique ne connaît que les compositions saisies
 * ici. Quand une équipe du dessus n'en a pas, on le dit (`W8`) au lieu de se taire — un
 * silence passerait pour un feu vert.
 */

import { fullName, type PlayerRanking } from './player';
import type { ChampionshipRules } from './championship';
import type { LineupIssue } from './lineup-rules';

/** Une rencontre déjà disputée par un joueur, plus tôt dans la saison. Une par rencontre. */
export interface PlayerHistoryEntry {
  championship: string;
  teamId: number;
  teamNumber: number;
  weekStart: string;
}

/** Une équipe du dessus dont des rencontres passées n'ont pas de composition saisie. */
export interface HistoryGap {
  teamNumber: number;
  teamName: string;
  /** Numéros des journées sans composition. */
  days: number[];
}

export interface TitularisationContext {
  rules: ChampionshipRules;
  teamNumber: number;
  players: Map<string, PlayerRanking>;
  history: Map<string, PlayerHistoryEntry[]>;
  gaps?: HistoryGap[];
}

export function checkTitularisation(ctx: TitularisationContext): LineupIssue[] {
  const { rule, article } = ctx.rules.titularisation;
  const issues: LineupIssue[] = [];

  for (const [licence, player] of ctx.players) {
    const above = (ctx.history.get(licence) ?? []).filter(
      (past) => past.championship === ctx.rules.code && past.teamNumber < ctx.teamNumber
    );

    const perTeam = new Map<number, number>();
    for (const past of above) perTeam.set(past.teamNumber, (perTeam.get(past.teamNumber) ?? 0) + 1);
    const detail = [...perTeam].sort(([a], [b]) => a - b).map(([n, c]) => `équipe ${n} : ${c}`).join(', ');

    if (rule.kind === 'cumulatedAbove' && above.length > rule.moreThan) {
      issues.push({
        code: 'W5',
        severity: 'warning',
        message: `${fullName(player)} a disputé ${above.length} rencontres dans les équipes du dessus (${detail}) : au-delà de ${rule.moreThan}, il ne peut plus être aligné dans cette équipe. Ses matchs seraient perdus par pénalité.`,
        article,
        licence
      });
    }

    if (rule.kind === 'perTeam') {
      const holding = [...perTeam].sort(([a], [b]) => a - b).find(([, count]) => count >= rule.atLeast);
      if (holding) {
        issues.push({
          code: 'W5',
          severity: 'warning',
          message: `${fullName(player)} est titulaire de l'équipe ${holding[0]} (${holding[1]} rencontres) : il ne peut plus être aligné dans une équipe inférieure.`,
          article,
          licence
        });
      }
    }
  }

  // W9 — art. 6.1.7 des départementaux : « plus de deux rencontres […] d'ICR ou d'ICN (les
  // rencontres se cumulent […]) ne peut plus participer au ICD ». Une journée de régional en
  // compte deux, puisqu'elle en a deux. L'ICN n'est pas suivi ici.
  const regional = ctx.rules.titularisation.regional;
  if (regional) {
    for (const [licence, player] of ctx.players) {
      const count = (ctx.history.get(licence) ?? []).filter((past) => past.championship === 'icr_seniors').length;
      if (count > regional.moreThan) {
        issues.push({
          code: 'W9',
          severity: 'warning',
          message: `${fullName(player)} a disputé ${count} rencontres de régional : au-delà de ${regional.moreThan}, il ne peut plus jouer en départemental. Ses matchs seraient perdus par pénalité.`,
          article: regional.article,
          licence
        });
      }
    }
  }

  // Sans règle de titularisation, l'historique des équipes du dessus ne sert à rien.
  const gaps = rule.kind === 'none' ? [] : (ctx.gaps ?? []).filter((g) => g.days.length > 0);
  if (gaps.length > 0) {
    const list = gaps.map((g) => `${g.teamName} (${g.days.map((d) => `J${d}`).join(', ')})`).join(', ');
    issues.push({
      code: 'W8',
      severity: 'warning',
      message: `Historique incomplet, composition non saisie pour ${list}. La titularisation ne peut pas être vérifiée sur ces rencontres : contrôlez sur Badnet les joueurs qui y ont joué.`,
      article
    });
  }

  return issues;
}

/** Le minimum d'une rencontre passée pour juger si sa composition est connue. */
export interface PastFixture {
  teamId: number;
  dayNumber: number;
  status: 'scheduled' | 'bye' | 'forfeit';
  hasLineup: boolean;
}

/**
 * Les journées passées sans composition, pour chaque équipe du dessus.
 *
 * Une journée est connue si l'équipe y était exempte ou forfait, ou si une de ses rencontres
 * a une composition. Sans aucune rencontre enregistrée, elle ne l'est pas.
 */
export function findHistoryGaps(
  upperTeams: Array<{ id: number; number: number; name: string }>,
  pastDayNumbers: number[],
  fixtures: PastFixture[]
): HistoryGap[] {
  return [...upperTeams]
    .sort((a, b) => a.number - b.number)
    .map((team) => {
      const own = fixtures.filter((f) => f.teamId === team.id);
      const days = pastDayNumbers
        .filter((day) => !own.some((f) => f.dayNumber === day && (f.status !== 'scheduled' || f.hasLineup)))
        .sort((a, b) => a - b);
      return { teamNumber: team.number, teamName: team.name, days };
    })
    .filter((gap) => gap.days.length > 0);
}
