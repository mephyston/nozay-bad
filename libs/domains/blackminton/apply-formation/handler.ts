import { AppError, type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { organizerEvening } from '../shared/organizer';
import { loadLineup } from '../shared/lineup.repository';
import { captainFor } from '../shared/lineup';
import { TeamRepository } from '../shared/team.repository';
import { TournamentRepository } from '../shared/tournament.repository';
import { drawTeamName } from '../shared/team-names';
import { generateTeamCode, teamNameKey, TEAM_MAX, TEAM_MIN } from '../shared/teams';
import type { ApplyFormationInput, Completion, NewTeam } from './dto';
import { ApplyFormationRepository } from './repository';

/**
 * L'organisateur applique la formation, éventuellement revue à la main (RF-BLK-005). Seuls des
 * joueurs du tournoi encore sans équipe sont placés ; une équipe ne dépasse pas 6 joueurs.
 * Les équipes nouvelles reçoivent un nom tiré au sort (RF-BLK-003) et sont complétables. Toute
 * équipe touchée qui n'a pas de capitaine en reçoit un, désigné d'office.
 */
export async function applyFormation(db: Db, event: EventInfo | null | undefined, input: ApplyFormationInput, now: Date = new Date()) {
  const evening = await organizerEvening(db, event, now);
  if (await new TournamentRepository().find(db, evening.id)) throw new AppError('Le tournoi est lancé : placez les joueurs un à un.', 409);
  const lineup = await loadLineup(db, evening.id);
  const seeking = new Map(lineup.seeking.map((p) => [p.id, p]));
  const teams = new Map(lineup.teams.map((t) => [t.id, t]));

  const all = [...input.completions.flatMap((c) => c.playerIds), ...input.newTeams.flatMap((t) => t.playerIds)];
  if (new Set(all).size !== all.length) throw new AppError('Un même joueur est placé deux fois.', 400);
  for (const id of all) {
    if (!seeking.has(id)) throw new AppError("Un joueur a déjà une équipe ou n'est plus inscrit au tournoi : relancez la proposition.", 409);
  }
  for (const c of input.completions) {
    const team = teams.get(c.teamId);
    if (!team) throw new AppError('Équipe introuvable : relancez la proposition.', 404);
    if (team.players.length + c.playerIds.length > TEAM_MAX) throw new AppError(`« ${team.name} » dépasserait ${TEAM_MAX} joueurs.`, 409);
  }
  const formed = input.newTeams.filter((t) => t.playerIds.length > 0);
  if (formed.some((t) => t.playerIds.length > TEAM_MAX)) throw new AppError(`Une équipe formée dépasserait ${TEAM_MAX} joueurs.`, 409);

  // L'équipe faite d'un seul groupe qui veut jouer seul n'est pas complétable.
  const ownGroup = (ids: number[]) => {
    const players = ids.map((id) => seeking.get(id)!);
    return players.length >= TEAM_MIN && players.every((p) => p.ownTeam && p.groupId === players[0].groupId);
  };
  const of = (ids: number[]) => ids.map((id) => seeking.get(id)!);
  const completions: Completion[] = input.completions.filter((c) => c.playerIds.length > 0).map((c) => {
    const team = teams.get(c.teamId)!;
    return { ...c, captainId: team.captainPlayerId ? null : captainFor([...team.players, ...of(c.playerIds)]) };
  });
  const repo = new ApplyFormationRepository();
  // Un nom pris entre la lecture et l'écriture fait échouer le lot entier : on retire une fois.
  for (let attempt = 0; ; attempt++) {
    const taken = await new TeamRepository().nameKeys(db, evening.id);
    const created: NewTeam[] = formed.map((t) => {
      const name = drawTeamName(taken);
      taken.add(teamNameKey(name));
      return { name, nameKey: teamNameKey(name), code: generateTeamCode(), playerIds: t.playerIds, completable: !ownGroup(t.playerIds), captainId: captainFor(of(t.playerIds)) };
    });
    try {
      const placed = await repo.apply(db, evening.id, completions, created, now);
      return { placed, teams: created.map((t) => t.name) };
    } catch (e) {
      if (attempt > 0 || !/UNIQUE/i.test(String((e as Error)?.message ?? e) + String((e as { cause?: unknown })?.cause ?? ''))) throw e;
    }
  }
}
