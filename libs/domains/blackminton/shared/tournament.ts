import type { Pool } from './tournament-schema';


/** Règles pures du tournoi (RF-BLK-006) : poule unique, horaire, classement, score. */

export const WINNING_SCORE = 21;

export interface Entry {
  teamId: number;
  pool: Pool;
  seed: number;
  withdrawn: boolean;
}

export interface PlayedMatch {
  round: number;
  finalRank: number | null;
  teamAId: number;
  teamBId: number;
  scoreA: number | null;
  scoreB: number | null;
}

export interface Standing {
  teamId: number;
  pool: Pool;
  seed: number;
  withdrawn: boolean;
  played: number;
  wins: number;
  pointsFor: number;
  pointsAgainst: number;
}

/** Une poule unique : les équipes y entrent de la plus forte à la plus faible, leur rang de force est le départage ultime. */
export function seedEntries(teamIdsByForce: number[]): Entry[] {
  return teamIdsByForce.map((teamId, i) => ({ teamId, pool: 'A', seed: i + 1, withdrawn: false }));
}

/** Sans réglage, les finales commencent 20 minutes avant la fin du tournoi. */
export const FINALS_MARGIN_MINUTES = 20;

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const hhmm = (m: number) => `${String(Math.floor(Math.max(0, m) / 60)).padStart(2, '0')}:${String(Math.max(0, m) % 60).padStart(2, '0')}`;

export interface TournamentTimes {
  tournamentStartsAt: string;
  tournamentEndsAt: string;
  /** « HH:MM » réglé, ou « AAAA-MM-JJTHH:MM » posé par « Lancer les finales maintenant ». */
  finalsAt: string | null;
  matchMinutes: number;
}

/** « 2027-01-16T22:10 » décalé de `delta` minutes, sans fuseau : la date suit si l'on passe minuit. */
const decaler = (local: string, delta: number) => new Date(Date.parse(`${local}:00Z`) + delta * 60_000).toISOString().slice(0, 16);

/**
 * L'horaire du tournoi (RF-BLK-006) : les finales commencent à l'heure réglée, ou 20 minutes
 * avant la fin ; aucun match de poule ne commence moins d'une durée de match avant elles, pour
 * qu'elles partent à l'heure. `day` : le jour de la soirée, « AAAA-MM-JJ ». Rend les heures
 * « HH:MM » et les mêmes moments datés, en heure locale. Une heure des finales posée par le bouton
 * porte sa date : elle vaut même un autre jour (essai, soirée qui déborde après minuit).
 */
export function finalsSchedule(t: TournamentTimes, day = '2000-01-01') {
  const finalsAtLocal = t.finalsAt?.includes('T') ? t.finalsAt : `${day}T${t.finalsAt ?? hhmm(minutes(t.tournamentEndsAt) - FINALS_MARGIN_MINUTES)}`;
  const poolDeadline = decaler(finalsAtLocal, -t.matchMinutes);
  return { finalsAt: finalsAtLocal.slice(11), lastPoolStart: poolDeadline.slice(11), finalsAtLocal, poolDeadline };
}

/** La part des terrains réellement occupée : les matchs s'enchaînent, mais jamais sans trou. */
const COURT_USAGE = 0.9;

/** Combien de matchs de poule chaque équipe jouera à peu près, pour l'annoncer au lancement. */
export function estimatedMatchesPerTeam(teams: number, courts: number, t: TournamentTimes): number {
  if (teams < 2) return 0;
  const { lastPoolStart } = finalsSchedule(t);
  const rotations = Math.max(0, Math.floor((minutes(lastPoolStart) - minutes(t.tournamentStartsAt)) / Math.max(1, t.matchMinutes)) + 1);
  return Math.floor((rotations * Math.min(courts, Math.floor(teams / 2)) * 2 * COURT_USAGE) / teams);
}

/** Un score valide : un vainqueur à 21, un perdant entre 0 et 20. */
export function validScore(a: number, b: number): boolean {
  const ok = (w: number, l: number) => w === WINNING_SCORE && Number.isInteger(l) && l >= 0 && l < WINNING_SCORE;
  return ok(a, b) || ok(b, a);
}

/** Les bilans des matchs de poule (les finales n'y comptent pas). */
export function standingsOf(entries: Entry[], matches: PlayedMatch[]): Standing[] {
  const map = new Map(entries.map((e) => [e.teamId, { ...e, played: 0, wins: 0, pointsFor: 0, pointsAgainst: 0 } as Standing]));
  for (const m of matches) {
    if (m.finalRank !== null || m.scoreA === null || m.scoreB === null) continue;
    const a = map.get(m.teamAId);
    const b = map.get(m.teamBId);
    for (const [s, mine, theirs] of [[a, m.scoreA, m.scoreB], [b, m.scoreB, m.scoreA]] as const) {
      if (!s) continue;
      s.played += 1;
      s.pointsFor += mine;
      s.pointsAgainst += theirs;
      if (mine > theirs) s.wins += 1;
    }
  }
  return [...map.values()];
}

/** Le taux de victoires, de 0 à 1. */
export const winRate = (s: Pick<Standing, 'played' | 'wins'>) => (s.played ? s.wins / s.played : 0);
/** Le point-average : les points marqués moins les points encaissés. */
export const pointAverage = (s: Pick<Standing, 'pointsFor' | 'pointsAgainst'>) => s.pointsFor - s.pointsAgainst;

/**
 * Le classement de la poule : taux de victoires, puis point-average, puis le rang de force au
 * lancement. Le taux de victoires est une moyenne : un match de moins ne pénalise ni n'avantage.
 * Une équipe retirée passe en dernier. Avant tout match, le classement est celui de la force.
 */
export function rankStandings(standings: Standing[]): Standing[] {
  return [...standings]
    .sort((x, y) => Number(x.withdrawn) - Number(y.withdrawn) || winRate(y) - winRate(x) || pointAverage(y) - pointAverage(x) || x.seed - y.seed);
}

/**
 * Le classement final, une fois les finales jouées : le gagnant de la finale du rang r est
 * classé 2r − 1, le perdant 2r ; ensuite `rest`, les équipes sans finale, dans l'ordre de la poule.
 */
export function finalRanking(finals: PlayedMatch[], rest: number[]): number[] | null {
  if (finals.some((m) => m.scoreA === null || m.scoreB === null)) return null;
  const ranked = [...finals]
    .sort((x, y) => (x.finalRank ?? 0) - (y.finalRank ?? 0))
    .flatMap((m) => ((m.scoreA ?? 0) > (m.scoreB ?? 0) ? [m.teamAId, m.teamBId] : [m.teamBId, m.teamAId]));
  return [...ranked, ...rest];
}
