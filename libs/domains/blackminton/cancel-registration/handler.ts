import { AppError, type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { openEvening } from '../shared/open-evening';
import { RegistrationClosedError } from '../shared/errors';
import { cleanEmail } from '../shared/player-view';
import { PlayerRepository } from '../shared/player.repository';
import { PaymentRepository } from '../shared/payment.repository';
import { CancelRegistrationRepository } from './repository';

export interface CancelRegistrationInput {
  eventId: number;
  /** L'adresse vérifiée par le portail : c'est elle qui annule. */
  email: string;
  playerId: number;
}

/**
 * Annuler une inscription jusqu'à la clôture (RF-BLK-002) : la sienne, ou celle d'un
 * joueur qu'on a inscrit. Après la clôture, seul un organisateur retire un joueur.
 */
export async function cancelRegistration(db: Db, event: EventInfo | null | undefined, input: CancelRegistrationInput, now: Date = new Date()) {
  const evening = await openEvening(db, event, now);
  if (evening.registrationState !== 'open') throw new RegistrationClosedError(evening.registrationState);

  const repo = new CancelRegistrationRepository();
  const actor = await repo.findByEmail(db, evening.id, cleanEmail(input.email));
  const target = await repo.findById(db, input.playerId);
  const allowed = actor && target && target.eveningId === evening.id && (target.id === actor.id || target.registrantId === actor.id);
  // Même réponse pour un joueur d'un autre et un joueur inexistant : rien n'apprend qui est inscrit.
  if (!allowed) throw new AppError('Inscription introuvable.', 404);

  // Un mineur n'est jamais inscrit seul : son inscripteur ne part pas sans lui, qui que
  // soit celui qui annule (un adulte ajouté peut avoir inscrit son propre enfant).
  const players = new PlayerRepository();
  const minors = (await players.addedBy(db, target.id)).filter((p) => p.isMinor);
  if (minors.length > 0) {
    throw new AppError(`Annulez d'abord l'inscription de ${minors.map((m) => m.firstName).join(', ')} : un mineur ne reste pas inscrit seul.`, 409);
  }

  // La sortie d'équipe se fait dans le même lot : capitanat perdu, équipe sans adulte dissoute (RF-BLK-003).
  // Un joueur déjà encaissé sur place n'annule plus seul : l'organisateur rembourse et retire.
  const paid = new AppError('Cette inscription est déjà payée : adressez-vous à l\'organisateur.', 409);
  if ((await new PaymentRepository().activeByPlayer(db, evening.id, [target.id])).size > 0) throw paid;
  if (!(await players.remove(db, target, now))) throw paid;
  return { cancelled: target.id, self: target.id === actor.id };
}
