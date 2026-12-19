import { AppError, type Db } from '@nba/db';
import { includesTournament, type EventInfo } from '../shared/evening';
import { managedPlayer, portalActor } from '../shared/portal-actor';
import { toPlayerView, type PlayerView } from '../shared/player-view';
import { TeamRepository } from '../shared/team.repository';
import type { Formula, Level } from '../shared/schema';
import { UpdateRegistrationRepository } from './repository';

export interface UpdateRegistrationInput {
  eventId: number;
  email: string;
  playerId: number;
  formula?: Formula;
  level?: Level | null;
  photoConsent?: boolean;
}

/**
 * Changer de formule, de niveau ou de consentement photo jusqu'à la clôture (RF-BLK-002),
 * pour soi ou pour un joueur qu'on a inscrit. Passer au jeu libre retire de l'équipe.
 */
export async function updateRegistration(db: Db, event: EventInfo | null | undefined, input: UpdateRegistrationInput, now: Date = new Date()): Promise<PlayerView> {
  const { evening, actor } = await portalActor(db, event, input.email, now);
  const target = await managedPlayer(db, evening.id, actor, input.playerId);

  const formula = input.formula ?? target.formula;
  const level = includesTournament(formula) ? (input.level ?? target.level) : null;
  if (includesTournament(formula) && !level) throw new AppError(`Indiquez le niveau de ${target.firstName} : sa formule comprend le tournoi.`, 400);

  // Passer au jeu libre fait quitter l'équipe, dans le même lot que la modification.
  const leaving = includesTournament(formula) ? [] : new TeamRepository().leaveStatements(db, target, now);
  await new UpdateRegistrationRepository().update(db, target.id, {
    formula,
    level,
    ...(input.photoConsent !== undefined ? { photoConsent: input.photoConsent } : {}),
    updatedAt: now
  }, leaving);
  const updated = (await new TeamRepository().findPlayer(db, target.id))!;
  return toPlayerView(updated, evening);
}
