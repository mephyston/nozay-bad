import { AppError, type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { openEvening } from '../shared/open-evening';
import { EveningClosedError } from '../shared/errors';
import { CancelPaymentRepository } from './repository';

/**
 * Un organisateur annule un paiement saisi par erreur, tant que la soirée n'est pas
 * clôturée (RF-BLK-004). Le paiement reste en base, marqué annulé : le joueur redoit.
 */
export async function cancelPayment(db: Db, event: EventInfo | null | undefined, paymentId: number, now: Date = new Date()): Promise<{ cancelled: number }> {
  const evening = await openEvening(db, event, now);
  if (evening.closedAt) throw new EveningClosedError();
  const repo = new CancelPaymentRepository();
  const payment = await repo.find(db, paymentId);
  if (!payment || payment.eveningId !== evening.id) throw new AppError('Paiement introuvable.', 404);
  if (payment.cancelledAt) return { cancelled: payment.id };
  if (!(await repo.cancel(db, payment.id, now))) {
    // Refusé : annulé entre-temps par un autre écran, ou soirée clôturée à l'instant.
    if ((await repo.find(db, payment.id))?.cancelledAt) return { cancelled: payment.id };
    throw new EveningClosedError();
  }
  return { cancelled: payment.id };
}
