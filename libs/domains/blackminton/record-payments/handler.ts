import { AppError, type Db } from '@nba/db';
import { priceOf, type EventInfo } from '../shared/evening';
import { openEvening } from '../shared/open-evening';
import { EveningClosedError } from '../shared/errors';
import { PaymentRepository } from '../shared/payment.repository';
import { methodLabel, paymentState, type PaymentState } from '../shared/payments';
import type { PaymentMethod } from '../shared/schema';
import { RecordPaymentsRepository, type PaymentToRecord } from './repository';

export interface RecordPaymentsInput {
  playerIds: number[];
  method: PaymentMethod;
  /** Qui encaisse : l'adresse de l'organisateur ou du bénévole de la caisse. */
  recordedBy: string;
}

export interface RecordPaymentsOutput {
  /** L'état de chaque joueur demandé, après l'encaissement. */
  players: ({ id: number; firstName: string } & PaymentState)[];
  /** Ce qui a été encaissé, en centimes, hors offerts. */
  collectedCents: number;
  /** Les joueurs déjà réglés, laissés tels quels : « Léa a déjà payé par SumUp. » */
  skipped: string[];
}

/**
 * Encaisser un groupe ou un joueur (RF-BLK-004) : chacun paie ce qu'il doit encore, ou est
 * offert. Un joueur déjà réglé n'est pas encaissé une deuxième fois, quel que soit l'écran.
 */
export async function recordPayments(db: Db, event: EventInfo | null | undefined, input: RecordPaymentsInput, now: Date = new Date()): Promise<RecordPaymentsOutput> {
  const evening = await openEvening(db, event, now);
  const repo = new RecordPaymentsRepository();
  if (evening.closedAt) throw new EveningClosedError();

  const ids = [...new Set(input.playerIds)];
  const players = await repo.players(db, evening.id, ids);
  if (players.length !== ids.length) throw new AppError('Joueur introuvable pour cette soirée.', 404);

  const payments = new PaymentRepository();
  const before = await payments.activeByPlayer(db, evening.id, ids);
  const toRecord: PaymentToRecord[] = [];
  const skipped: string[] = [];
  for (const p of players) {
    const state = paymentState(priceOf(p.formula, evening), before.get(p.id) ?? []);
    if (state.status === 'paid' || state.status === 'offered') {
      const last = state.payments[state.payments.length - 1];
      skipped.push(state.status === 'offered' ? `${p.firstName} est déjà offert.` : `${p.firstName} a déjà payé ${methodLabel(last.method)}.`);
      continue;
    }
    const amountCents = input.method === 'offered' ? 0 : state.dueCents;
    toRecord.push({ playerId: p.id, amountCents, method: input.method, formula: p.formula, paidSoFar: state.paidCents });
  }
  if (toRecord.length === 0) throw new AppError(skipped.join(' '), 409);

  const inserted = await repo.record(db, evening.id, toRecord, input.recordedBy, now);
  // Rien n'est passé et la soirée vient d'être clôturée : c'est la clôture qui a refusé.
  if (inserted.size === 0 && (await repo.eveningClosed(db, evening.id))) throw new EveningClosedError();

  // Un écran voisin a pu encaisser entre-temps : on relit, et on dit ce qui n'est pas passé.
  const after = await payments.activeByPlayer(db, evening.id, ids);
  let collectedCents = 0;
  const states = players.map((p) => {
    const state = paymentState(priceOf(p.formula, evening), after.get(p.id) ?? []);
    const mine = toRecord.find((r) => r.playerId === p.id);
    if (mine && inserted.has(p.id)) collectedCents += mine.amountCents;
    else if (mine) skipped.push(`${p.firstName} vient d'être encaissé depuis un autre écran.`);
    return { id: p.id, firstName: p.firstName, ...state };
  });
  return { players: states, collectedCents, skipped };
}
