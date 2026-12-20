import { AppError, type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { eveningPlayer, organizerEvening } from '../shared/organizer';
import { PaymentRepository } from '../shared/payment.repository';
import { PlayerRepository } from '../shared/player.repository';

/**
 * Un organisateur retire un inscrit, un absent par exemple (RF-BLK-002), jusqu'à la clôture
 * de la soirée. Comme sur le portail, un mineur ne reste pas sans son inscripteur, et les
 * adultes ajoutés deviennent autonomes. Un joueur payé reste inscrit tant que son paiement
 * n'est pas annulé : l'argent encaissé doit rester expliqué.
 */
export async function removePlayer(db: Db, event: EventInfo | null | undefined, playerId: number, now: Date = new Date()): Promise<{ removed: number }> {
  const evening = await organizerEvening(db, event, now);
  const target = await eveningPlayer(db, evening, playerId);

  const players = new PlayerRepository();
  const minors = (await players.addedBy(db, target.id)).filter((p) => p.isMinor);
  if (minors.length > 0) {
    throw new AppError(`Retirez d'abord ${minors.map((m) => m.firstName).join(', ')} : un mineur ne reste pas inscrit sans l'adulte qui l'a inscrit.`, 409);
  }

  const paid = new AppError(`${target.firstName} a un paiement en cours : annulez-le avant de le retirer.`, 409);
  if ((await new PaymentRepository().activeByPlayer(db, evening.id, [target.id])).size > 0) throw paid;
  if (!(await players.remove(db, target, now))) throw paid;
  return { removed: target.id };
}
