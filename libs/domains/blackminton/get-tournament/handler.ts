import { type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { openEvening } from '../shared/open-evening';
import { loadLineup } from '../shared/lineup.repository';
import { tournamentTeams } from '../shared/lineup';
import { capacityOf, finalRanking, rankPool, roundsFor, standingsOf, type Standing } from '../shared/tournament';
import { TournamentRepository, type MatchRow } from '../shared/tournament.repository';
import { toEntry } from '../shared/tournament-advance';
import type { MatchView, RoundView, StandingView, TournamentView } from './dto';

/** Le tournoi d'une soirée : avant le lancement, de quoi le lancer ; ensuite, poules, tours et finales. */
export async function getTournament(db: Db, event: EventInfo | null | undefined, now: Date = new Date()): Promise<TournamentView> {
  const evening = await openEvening(db, event, now);
  const repo = new TournamentRepository();
  const tournament = await repo.find(db, evening.id);
  const capacity = capacityOf(evening.tournamentStartsAt, evening.tournamentEndsAt, evening.matchMinutes);
  const closed = evening.closedAt != null;

  if (!tournament) {
    const teams = tournamentTeams(await loadLineup(db, evening.id));
    const plan = roundsFor(teams.length, evening.courts, capacity);
    return {
      launched: false,
      candidates: teams.map((t) => ({ id: t.id, name: t.name, present: t.present, strength: t.strength })),
      proposedRounds: plan.proposed,
      maxRounds: plan.max,
      capacity,
      courts: evening.courts,
      closed
    };
  }

  const [entryRows, matchRows] = await Promise.all([repo.entries(db, evening.id), repo.matches(db, evening.id)]);
  const names = new Map(entryRows.map((e) => [e.teamId, e.name]));
  const ref = (id: number) => ({ id, name: names.get(id) ?? '—' });
  const standings = standingsOf(entryRows.map(toEntry), matchRows);
  const pool = (p: 'A' | 'B') => rankPool(standings, p).map((s: Standing, i): StandingView => ({ ...ref(s.teamId), rank: i + 1, played: s.played, wins: s.wins, pointsFor: s.pointsFor, pointsAgainst: s.pointsAgainst, withdrawn: s.withdrawn }));
  const view = (m: MatchRow): MatchView => ({ id: m.id, round: m.round, finalRank: m.finalRank, teamA: ref(m.teamAId), teamB: ref(m.teamBId), court: m.court, scoreA: m.scoreA, scoreB: m.scoreB, forfeit: m.forfeit });

  const history: RoundView[] = [];
  for (const round of [...new Set(matchRows.map((m) => m.round))].sort((a, b) => b - a)) {
    const matches = matchRows.filter((m) => m.round === round);
    const final = matches.some((m) => m.finalRank !== null);
    const playing = new Set(matches.flatMap((m) => [m.teamAId, m.teamBId]));
    const resting = final ? [] : entryRows.filter((e) => !playing.has(e.teamId) && e.withdrawnAt === null).map((e) => ref(e.teamId));
    history.push({ round, final, matches: matches.map(view), resting });
  }

  const finals = matchRows.filter((m) => m.finalRank !== null);
  const pools = { A: pool('A'), B: pool('B') };
  const longer = pools.A.length > pools.B.length ? pools.A : pools.B.length > pools.A.length ? pools.B : null;
  const order = finals.length > 0 ? finalRanking(finals, longer ? longer[longer.length - 1].id : null) : null;
  const stage = tournament.currentRound <= tournament.rounds ? 'rounds' : order ? 'done' : 'finals';
  return {
    launched: true,
    rounds: tournament.rounds,
    currentRound: tournament.currentRound,
    stage,
    maxRounds: Math.floor(entryRows.length / 2),
    courts: evening.courts,
    pools,
    history,
    ranking: order ? order.map((id, i) => ({ ...ref(id), rank: i + 1 })) : null,
    closed
  };
}
