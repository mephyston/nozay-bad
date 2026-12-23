import { type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { openEvening } from '../shared/open-evening';
import { loadLineup } from '../shared/lineup.repository';
import { tournamentTeams } from '../shared/lineup';
import { estimatedMatchesPerTeam, finalRanking, finalsSchedule, pointAverage, rankStandings, standingsOf, winRate, type Standing } from '../shared/tournament';
import { TournamentRepository, type MatchRow } from '../shared/tournament.repository';
import { availabilityOf, poolOpen, toEntry } from '../shared/tournament-advance';
import type { MatchView, StandingView, TournamentView } from './dto';

/** Le tournoi d'une soirée : avant le lancement, de quoi le lancer ; ensuite, terrains, file d'attente, résultats, poules et finales. */
export async function getTournament(db: Db, event: EventInfo | null | undefined, now: Date = new Date()): Promise<TournamentView> {
  const evening = await openEvening(db, event, now);
  const repo = new TournamentRepository();
  const tournament = await repo.find(db, evening.id);
  const closed = evening.closedAt != null;
  const { finalsAt, lastPoolStart, finalsAtLocal } = finalsSchedule(evening, evening.event.startsAt.slice(0, 10));
  const schedule = { finalsAt, lastPoolStart, finalsAtLocal };

  if (!tournament) {
    const teams = tournamentTeams(await loadLineup(db, evening.id));
    return {
      launched: false,
      ...schedule,
      candidates: teams.map((t) => ({ id: t.id, name: t.name, present: t.present, strength: t.strength })),
      estimatedMatchesPerTeam: estimatedMatchesPerTeam(teams.length, evening.courts, evening),
      courts: evening.courts,
      closed
    };
  }

  const [entryRows, matchRows] = await Promise.all([repo.entries(db, evening.id), repo.matches(db, evening.id)]);
  const names = new Map(entryRows.map((e) => [e.teamId, e.name]));
  const ref = (id: number) => ({ id, name: names.get(id) ?? '—' });
  const standings = standingsOf(entryRows.map(toEntry), matchRows);
  const ranked = rankStandings(standings);
  const classement = ranked.map((s: Standing, i): StandingView => ({ ...ref(s.teamId), rank: i + 1, played: s.played, wins: s.wins, winRate: winRate(s), pointAverage: pointAverage(s), pointsFor: s.pointsFor, pointsAgainst: s.pointsAgainst, withdrawn: s.withdrawn }));
  const view = (m: MatchRow): MatchView => ({ id: m.id, finalRank: m.finalRank, teamA: ref(m.teamAId), teamB: ref(m.teamBId), court: m.court, scoreA: m.scoreA, scoreB: m.scoreB, forfeit: m.forfeit, courtAt: m.courtAt?.toISOString() ?? null });

  const finals = matchRows.filter((m) => m.finalRank !== null);
  const enFinale = new Set(finals.flatMap((m) => [m.teamAId, m.teamBId]));
  const order = finals.length > 0 ? finalRanking(finals, ranked.map((s) => s.teamId).filter((id) => !enFinale.has(id))) : null;
  const stage = finals.length === 0 ? 'pool' : order ? 'done' : 'finals';

  const open = matchRows.filter((m) => m.scoreA === null);
  // Le dernier saisi en tête ; un forfait, sans heure, se range à son numéro de match.
  const joues = matchRows.filter((m) => m.scoreA !== null)
    .sort((x, y) => (y.scoredAt?.getTime() ?? 0) - (x.scoredAt?.getTime() ?? 0) || y.id - x.id);
  const poolClosed = !poolOpen(evening, now);
  const { busy } = availabilityOf(matchRows);
  const waiting = stage !== 'pool' || poolClosed ? [] : entryRows
    .filter((e) => e.withdrawnAt === null && !busy.has(e.teamId))
    .map((e) => ref(e.teamId));

  return {
    launched: true,
    ...schedule,
    poolClosed,
    stage,
    courts: evening.courts,
    matchMinutes: evening.matchMinutes,
    standings: classement,
    onCourt: open.filter((m) => m.court !== null).sort((x, y) => (x.court ?? 0) - (y.court ?? 0)).map(view),
    // Passé l'heure, la file ne commencera pas : elle sera annulée au prochain score.
    upcoming: poolClosed ? open.filter((m) => m.court === null && m.finalRank !== null).map(view) : open.filter((m) => m.court === null).map(view),
    results: joues.map(view),
    waiting,
    finals: [...finals].sort((x, y) => (x.finalRank ?? 0) - (y.finalRank ?? 0)).map(view),
    ranking: order ? order.map((id, i) => ({ ...ref(id), rank: i + 1 })) : null,
    closed
  };
}
