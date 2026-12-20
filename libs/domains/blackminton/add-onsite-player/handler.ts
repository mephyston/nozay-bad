import { AppError, type Db } from '@nba/db';
import { includesTournament, parisNow, type EventInfo } from '../shared/evening';
import { EmailTakenError, EveningClosedError } from '../shared/errors';
import { openEvening } from '../shared/open-evening';
import { eveningPlayer, onsiteLimit, organizerEvening } from '../shared/organizer';
import { cleanEmail, cleanName, toPlayerView, type PlayerView } from '../shared/player-view';
import { TeamRepository } from '../shared/team.repository';
import { TEAM_MAX } from '../shared/teams';
import type { Formula, Level } from '../shared/schema';
import { AddOnsitePlayerRepository } from './repository';

export interface AddOnsitePlayerInput {
  firstName: string;
  lastName: string;
  formula: Formula;
  level?: Level | null;
  photoConsent?: boolean;
  isMinor: boolean;
  /** Obligatoire pour un adulte, absent pour un mineur. */
  email?: string | null;
  /** Le groupe où il arrive : obligatoire pour un mineur, qui n'est jamais inscrit seul. */
  registrantId?: number | null;
  /** Une équipe existante ; obligatoire pour le tournoi après la limite sur place. */
  teamId?: number | null;
}

/**
 * Un organisateur inscrit un arrivant (RF-BLK-002), avec les mêmes informations que le
 * portail, l'acceptation se faisant oralement. Jusqu'à la limite sur place, un joueur du
 * tournoi arrive en recherche d'équipe ; après, les équipes sont formées : il rejoint une
 * équipe existante ou s'inscrit au jeu libre.
 */
export async function addOnsitePlayer(db: Db, event: EventInfo | null | undefined, input: AddOnsitePlayerInput, now: Date = new Date()): Promise<PlayerView> {
  const evening = await organizerEvening(db, event, now);
  const firstName = cleanName(input.firstName);
  const lastName = cleanName(input.lastName);
  if (!firstName || !lastName) throw new AppError('Indiquez le prénom et le nom.', 400);
  const tournament = includesTournament(input.formula);
  if (tournament && !input.level) throw new AppError(`Indiquez le niveau de ${firstName} : sa formule comprend le tournoi.`, 400);

  const registrant = input.registrantId ? await eveningPlayer(db, evening, input.registrantId) : null;
  if (registrant?.isMinor) throw new AppError('Un mineur ne peut pas inscrire un autre joueur.', 400);
  if (input.isMinor && !registrant) throw new AppError(`Choisissez l'adulte qui accompagne ${firstName} : un mineur n'est jamais inscrit seul.`, 400);

  const teams = new TeamRepository();
  const email = input.isMinor ? null : cleanEmail(input.email ?? '');
  if (!input.isMinor && !email) throw new AppError(`Indiquez l'adresse de ${firstName}.`, 400);
  if (email && (await teams.findPlayerByEmail(db, evening.id, email))) throw new EmailTakenError(email);

  const teamId = tournament ? (input.teamId ?? null) : null;
  if (tournament && !teamId && parisNow(now) > onsiteLimit(evening)) {
    throw new AppError(`Les équipes sont déjà formées : inscrivez ${firstName} au jeu libre, ou dans une équipe qui a de la place.`, 409);
  }
  if (teamId) {
    const team = await teams.findById(db, teamId);
    if (!team || team.eveningId !== evening.id) throw new AppError('Équipe introuvable.', 404);
  }

  const row = {
    eveningId: evening.id,
    registrantId: registrant?.id ?? null,
    firstName,
    lastName,
    email,
    isMinor: input.isMinor,
    formula: input.formula,
    level: tournament ? input.level! : null,
    photoConsent: input.photoConsent === true,
    termsAcceptedAt: now,
    addedOnSite: true,
    createdAt: now,
    updatedAt: now
  };
  const repo = new AddOnsitePlayerRepository();
  let id: number | null;
  try {
    id = await repo.insert(db, { ...row, teamId });
  } catch (error) {
    if (email && /UNIQUE/i.test(String((error as Error)?.message))) throw new EmailTakenError(email);
    throw error;
  }
  if (id === null) {
    if ((await openEvening(db, event, now)).closedAt) throw new EveningClosedError();
    throw new AppError(`Cette équipe est complète (${TEAM_MAX} joueurs).`, 409);
  }
  return toPlayerView((await teams.findPlayer(db, id))!, evening);
}
