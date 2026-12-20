import { type Db } from '@nba/db';
import { parisNow, type EventInfo } from '../shared/evening';
import { onsiteLimit } from '../shared/organizer';
import { openEvening } from '../shared/open-evening';
import { toPlayerView, type PlayerRow } from '../shared/player-view';
import { teamNameKey, TEAM_MIN } from '../shared/teams';
import type { Roster, RosterGroup, RosterPlayer } from './dto';
import { PaymentRepository } from '../shared/payment.repository';
import { isPresent, paymentState } from '../shared/payments';
import { ListRegistrationsRepository } from './repository';

/**
 * Les inscrits d'une soirée pour les organisateurs (RF-BLK-002, RF-BLK-004) : par groupe,
 * l'inscripteur d'abord puis ceux qu'il a inscrits, avec les équipes et les décomptes.
 */
export async function listRegistrations(db: Db, event: EventInfo | null | undefined, now: Date = new Date()): Promise<Roster> {
  const evening = await openEvening(db, event, now);
  const repo = new ListRegistrationsRepository();
  const [rows, teamRows, paid] = await Promise.all([repo.players(db, evening.id), repo.teams(db, evening.id), new PaymentRepository().activeByPlayer(db, evening.id)]);
  const teams = new Map(teamRows.map((t) => [t.id, t]));
  const byId = new Map(rows.map((p) => [p.id, p]));

  // Le groupe d'un joueur : on remonte les inscripteurs jusqu'à celui qui s'est inscrit seul.
  const lead = (p: PlayerRow): number => {
    let current = p;
    for (let depth = 0; current.registrantId && byId.has(current.registrantId) && depth < 10; depth++) current = byId.get(current.registrantId)!;
    return current.id;
  };

  const groups = new Map<number, RosterGroup>();
  for (const p of rows) {
    const team = p.teamId ? teams.get(p.teamId) : undefined;
    const view = toPlayerView(p, evening);
    const player: RosterPlayer = {
      ...view,
      payment: paymentState(view.priceCents, paid.get(p.id) ?? []),
      registrantId: p.registrantId,
      teamName: team?.name ?? null,
      isCaptain: !!team && team.captainPlayerId === p.id,
      registeredAt: p.createdAt.toISOString()
    };
    const id = lead(p);
    const group = groups.get(id) ?? { leadId: id, players: [], totalCents: 0, dueCents: 0 };
    group.players.push(player);
    group.totalCents += player.priceCents;
    group.dueCents += player.payment.dueCents;
    groups.set(id, group);
  }
  // Dans un groupe, celui qui l'a ouvert passe en tête.
  for (const g of groups.values()) g.players.sort((a, b) => Number(b.id === g.leadId) - Number(a.id === g.leadId));

  const sizes = new Map<number, number>();
  for (const p of rows) if (p.teamId) sizes.set(p.teamId, (sizes.get(p.teamId) ?? 0) + 1);
  const rosterTeams = teamRows.map((t) => ({
    id: t.id,
    name: t.name,
    code: t.code,
    completable: t.completable,
    size: sizes.get(t.id) ?? 0,
    hasCaptain: t.captainPlayerId !== null
  }));

  const duplicates = new Map<string, PlayerRow[]>();
  for (const p of rows.filter((r) => r.isMinor)) {
    const key = `${p.registrantId}|${teamNameKey(p.firstName)}|${teamNameKey(p.lastName)}`;
    duplicates.set(key, [...(duplicates.get(key) ?? []), p]);
  }

  const count = (f: (p: PlayerRow) => boolean) => rows.filter(f).length;
  const list = [...groups.values()];
  return {
    groups: list,
    teams: rosterTeams,
    counts: {
      players: rows.length,
      minors: count((p) => p.isMinor),
      freePlay: count((p) => p.formula === 'free_play'),
      tournament: count((p) => p.formula === 'tournament'),
      both: count((p) => p.formula === 'both'),
      seeking: count((p) => p.formula !== 'free_play' && !p.teamId),
      teams: rosterTeams.length,
      incompleteTeams: rosterTeams.filter((t) => t.size < TEAM_MIN).length
    },
    minorDuplicates: [...duplicates.values()]
      .filter((d) => d.length > 1)
      .map((d) => ({ firstName: d[0].firstName, lastName: d[0].lastName, ids: d.map((p) => p.id) })),
    totalCents: list.reduce((sum, g) => sum + g.totalCents, 0),
    desk: desk(list.flatMap((g) => g.players)),
    closed: evening.closedAt != null,
    prices: { freePlayPriceCents: evening.freePlayPriceCents, tournamentPriceCents: evening.tournamentPriceCents, bothPriceCents: evening.bothPriceCents },
    teamsFormed: parisNow(now) > onsiteLimit(evening),
    onsiteLimitAt: evening.onsiteLimitAt
  };
}

function desk(players: RosterPlayer[]): Roster['desk'] {
  const lines = players.flatMap((p) => p.payment.payments);
  const sum = (m: string) => lines.filter((l) => l.method === m).reduce((s, l) => s + l.amountCents, 0);
  return {
    present: players.filter((p) => isPresent(p.payment)).length,
    offered: players.filter((p) => p.payment.status === 'offered').length,
    cashCents: sum('cash'),
    sumupCents: sum('sumup'),
    dueCents: players.reduce((s, p) => s + p.payment.dueCents, 0)
  };
}
