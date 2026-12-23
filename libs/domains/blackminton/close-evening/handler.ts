import { AppError, type Db } from '@nba/db';
import { buildCreateRevenueLedgerEntryStatement, getPaymentMethodById, getSeasonAtDate } from '@nba/accounting-api';
import type { EventInfo } from '../shared/evening';
import { organizerEvening } from '../shared/organizer';
import { CloseEveningRepository } from './repository';
import type { CloseEveningOutput } from './dto';

const STALE = 'Un paiement a changé ou la soirée a été clôturée pendant la clôture : rechargez la page.';

/**
 * Clôture de la soirée (RF-BLK-004) : plus aucun paiement, et la compta reçoit, dans le même
 * lot, une recette par moyen de paiement à la date de la soirée. Les offerts ne posent rien.
 */
export async function closeEvening(db: Db, event: EventInfo | null | undefined, now: Date = new Date()): Promise<CloseEveningOutput> {
  const evening = await organizerEvening(db, event, now);
  if (!evening.revenueCategoryId) throw new AppError('Choisissez la catégorie comptable de la soirée.', 400);

  const repo = new CloseEveningRepository();
  const totals = await repo.totals(db, evening.id);
  const methodOf = async (id: number | null, amountCents: number, label: string) => {
    if (amountCents === 0) return null;
    const method = id ? await getPaymentMethodById(db, id) : undefined;
    if (!method) throw new AppError(`Choisissez le moyen de paiement ${label} de la soirée.`, 400);
    return method;
  };
  const [cash, sumup] = [
    await methodOf(evening.cashPaymentMethodId, totals.cashCents, 'des espèces'),
    await methodOf(evening.cardPaymentMethodId, totals.sumupCents, 'SumUp')
  ];

  const date = evening.event.startsAt.slice(0, 10);
  const season = await getSeasonAtDate(db, date);
  if ((cash || sumup) && (!season || season.closedAt)) throw new AppError("L'exercice comptable de la date de la soirée est clôturé ou absent.", 400);

  const reference = `BLK-${evening.id}`;
  const label = `Soirée blackminton du ${date.split('-').reverse().join('/')}`;
  const entry = (methodId: number, amountCents: number, suffix: string) =>
    buildCreateRevenueLedgerEntryStatement(db, {
      seasonId: season!.id,
      paymentMethodId: methodId,
      categoryId: evening.revenueCategoryId,
      amountCents: repo.guardedAmount(evening.id, totals, amountCents),
      description: `${label} — ${suffix}`,
      date,
      reference
    });

  try {
    // Les écritures d'abord : leur garde exige une soirée encore ouverte.
    const results = await db.batch([
      ...(cash ? [entry(cash.id, totals.cashCents, 'espèces')] : []),
      ...(sumup ? [entry(sumup.id, totals.sumupCents, 'SumUp')] : []),
      repo.buildCloseStatement(db, evening.id, totals, now)
    ] as any);
    if ((results.at(-1) as unknown[]).length === 0) throw new AppError(STALE, 409);
  } catch (error) {
    if (/NOT NULL/i.test(String(error))) throw new AppError(STALE, 409);
    throw error;
  }
  return { closedAt: now.toISOString(), cashCents: totals.cashCents, sumupCents: totals.sumupCents, offeredCount: totals.offeredCount };
}
