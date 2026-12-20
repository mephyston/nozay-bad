import { AppError, type Db } from '@nba/db';
import { includesTournament, type EventInfo } from '../shared/evening';
import { portalActor } from '../shared/portal-actor';
import { TeamRepository } from '../shared/team.repository';
import { toTeamView, type TeamView } from '../shared/team-view';
import { generateTeamCode, teamNameKey } from '../shared/teams';
import { drawTeamName } from '../shared/team-names';
import { CreateTeamRepository } from './repository';

export interface CreateTeamInput {
  eventId: number;
  email: string;
  completable: boolean;
}

/**
 * Un adulte inscrit au tournoi crée son équipe et y entre (RF-BLK-003). Le nom est tiré dans
 * la liste de la soirée, jamais saisi. Il reçoit le code à partager, fixé une fois pour toutes.
 */
export async function createTeam(db: Db, event: EventInfo | null | undefined, input: CreateTeamInput, now: Date = new Date()): Promise<TeamView> {
  const { evening, actor } = await portalActor(db, event, input.email, now);
  if (!includesTournament(actor.formula)) throw new AppError("Votre formule ne comprend pas le tournoi : passez à « Tournoi » ou « Les deux » pour créer une équipe.", 409);
  if (actor.teamId) throw new AppError("Vous êtes déjà dans une équipe : quittez-la d'abord.", 409);

  const teams = new TeamRepository();
  const taken = await teams.nameKeys(db, evening.id);

  // Le code est unique sur toutes les soirées, le nom dans la soirée : on retire l'un ou
  // l'autre en cas de collision, rare (deux équipes créées au même instant).
  for (let attempt = 0; attempt < 5; attempt++) {
    const name = drawTeamName(taken);
    const code = generateTeamCode();
    try {
      const created = await new CreateTeamRepository().create(db, { eveningId: evening.id, name, nameKey: teamNameKey(name), code, completable: input.completable, createdAt: now }, actor.id, now);
      if (!created) throw new AppError("Vous êtes déjà dans une équipe : quittez-la d'abord.", 409);
      const team = (await teams.findByCode(db, evening.id, code))!;
      return toTeamView(team, await teams.members(db, team.id));
    } catch (error) {
      const message = String((error as Error)?.message);
      if (/name_idx|name_key/i.test(message)) {
        taken.add(teamNameKey(name));
        continue;
      }
      if (!/UNIQUE/i.test(message)) throw error;
    }
  }
  throw new AppError("Impossible d'attribuer un code d'équipe. Réessayez.", 500);
}
