import { AppError, type Db } from '@nba/db';
import { priceOf, type EventInfo } from '../shared/evening';
import { openEvening } from '../shared/open-evening';
import { EveningClosedError } from '../shared/errors';
import { PaymentRepository } from '../shared/payment.repository';
import { methodLabel, paymentState } from '../shared/payments';
import { euros } from '../shared/labels';
import { PayByCardRepository, type CardAttemptRow } from './repository';
import type { CardAttemptState, CardItem, CardLookup, NewCardAttempt } from './dto';

/** Passé ce délai, une tentative que SumUp ne connaît toujours pas n'a pas abouti. */
export const UNKNOWN_ATTEMPT_DELAY_MS = 2 * 60 * 1000;

const repo = new PayByCardRepository();

function newForeignTxId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return `blk-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

const itemsOf = (attempt: CardAttemptRow) => JSON.parse(attempt.items) as CardItem[];

function stateOf(attempt: CardAttemptRow): CardAttemptState {
  const players = itemsOf(attempt).map((i) => i.firstName);
  const amount = euros(attempt.amountCents);
  const message =
    attempt.anomaly === 'amount' ? `SumUp a encaissé un autre montant que ${amount} : rien n'est enregistré, remboursez dans l'application SumUp.`
    : attempt.anomaly === 'late' ? `SumUp a encaissé ${amount}, mais une partie était déjà réglée : remboursez le trop-perçu dans l'application SumUp.`
    : attempt.status === 'successful' ? `${amount} payés par SumUp : ${players.join(', ')}.`
    : attempt.status === 'failed' ? 'Le paiement SumUp a échoué ou a été annulé : rien n’est encaissé.'
    : attempt.status === 'expired' ? 'SumUp ne connaît pas ce paiement : il n’a pas abouti. Vous pouvez relancer.'
    : 'Paiement en cours de vérification chez SumUp…';
  return { foreignTxId: attempt.foreignTxId, amountCents: attempt.amountCents, status: attempt.status, anomaly: attempt.anomaly, players, message };
}

/**
 * Prépare un paiement SumUp à l'accueil (RF-BLK-004) : le dû de chaque joueur est figé, et la
 * caisse ouvre l'application SumUp avec le total. Rien n'est encaissé avant la relecture.
 */
export async function startCardPayment(db: Db, event: EventInfo | null | undefined, input: { playerIds: number[]; createdBy: string }, now = new Date()): Promise<NewCardAttempt> {
  const evening = await openEvening(db, event, now);
  if (evening.closedAt) throw new EveningClosedError();
  const ids = [...new Set(input.playerIds)];
  const players = await repo.players(db, evening.id, ids);
  if (players.length !== ids.length) throw new AppError('Joueur introuvable pour cette soirée.', 404);

  const before = await new PaymentRepository().activeByPlayer(db, evening.id, ids);
  const items: CardItem[] = [];
  const skipped: string[] = [];
  for (const p of players) {
    const state = paymentState(priceOf(p.formula, evening), before.get(p.id) ?? []);
    if (state.dueCents === 0) {
      const last = state.payments[state.payments.length - 1];
      skipped.push(state.status === 'offered' ? `${p.firstName} est déjà offert.` : `${p.firstName} a déjà payé ${methodLabel(last.method)}.`);
      continue;
    }
    items.push({ playerId: p.id, firstName: p.firstName, amountCents: state.dueCents, formula: p.formula, paidSoFar: state.paidCents });
  }
  if (items.length === 0) throw new AppError(skipped.join(' '), 409);

  const amountCents = items.reduce((s, i) => s + i.amountCents, 0);
  const attempt = await repo.create(db, { eveningId: evening.id, foreignTxId: newForeignTxId(), items, amountCents, createdBy: input.createdBy, now });
  return { foreignTxId: attempt.foreignTxId, amountCents, skipped };
}

async function verifyOne(db: Db, lookup: CardLookup, attempt: CardAttemptRow, now: Date): Promise<void> {
  const transaction = await lookup(attempt.foreignTxId);
  if (transaction.status === 'pending') return;
  if (transaction.status === 'unknown') {
    const lapsed = now.getTime() - attempt.createdAt.getTime() >= UNKNOWN_ATTEMPT_DELAY_MS;
    if (attempt.status === 'pending' && lapsed) await repo.decide(db, attempt.id, { status: 'expired' }, now);
    return;
  }
  if (transaction.status === 'failed') {
    await repo.decide(db, attempt.id, { status: 'failed' }, now);
    return;
  }
  const code = transaction.transactionCode ?? null;
  if (transaction.amountCents !== attempt.amountCents || transaction.currency !== 'EUR') {
    await repo.decide(db, attempt.id, { status: 'successful', anomaly: 'amount', transactionCode: code }, now);
    return;
  }
  const items = itemsOf(attempt);
  const inserted = await repo.settle(db, attempt, items, code, now);
  // Un joueur réglé entre l'envoi et le retour, ou la soirée clôturée : l'argent est pris en trop.
  // Hors du lot, car seul son résultat le dit : seul ce passage, qui vient de régler, le pose.
  if (inserted && inserted.size < items.length) await repo.flagLate(db, attempt.id, now);
}

/** Relit une tentative chez SumUp, seul à faire foi. Sans effet sur une tentative déjà tranchée. */
export async function verifyCardPayment(db: Db, lookup: CardLookup, foreignTxId: string, now = new Date()): Promise<CardAttemptState> {
  const attempt = await repo.find(db, foreignTxId);
  if (!attempt) throw new AppError('Paiement SumUp introuvable.', 404);
  if (attempt.status === 'pending' || attempt.status === 'expired') await verifyOne(db, lookup, attempt, now);
  return stateOf((await repo.find(db, foreignTxId))!);
}

/** Ce que l'accueil doit encore voir : les tentatives en attente, relues, et celles à rembourser. */
export async function listOpenCardPayments(db: Db, lookup: CardLookup, event: EventInfo | null | undefined, now = new Date()): Promise<CardAttemptState[]> {
  const evening = await openEvening(db, event, now);
  // Bornée : l'écran se relit souvent, et chaque relecture coûte un appel à SumUp. Les
  // tentatives expirées restent au cron ; ici, les cinq dernières en attente.
  const enAttente = (await repo.open(db, evening.id)).filter((a) => a.status === 'pending').slice(-5);
  for (const attempt of enAttente) {
    try {
      await verifyOne(db, lookup, attempt, now);
    } catch (error) {
      console.error(`[blackminton] relecture SumUp de la tentative ${attempt.id} en échec`, error);
    }
  }
  return (await repo.open(db, evening.id)).filter((a) => a.status === 'pending' || a.anomaly).map(stateOf);
}

/** Le filet du cron : quelques tentatives restées sans réponse depuis plus d'une minute. */
export async function verifyPendingCardPayments(db: Db, lookup: CardLookup, now = new Date()): Promise<number> {
  const pending = await repo.pending(db, new Date(now.getTime() - 60_000), new Date(now.getTime() - 24 * 3600 * 1000), 10);
  for (const attempt of pending) {
    try {
      await verifyOne(db, lookup, attempt, now);
    } catch (error) {
      console.error(`[blackminton] relecture SumUp de la tentative ${attempt.id} en échec`, error);
    }
  }
  return pending.length;
}
