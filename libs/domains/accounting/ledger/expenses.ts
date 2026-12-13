import { AppError, type DbOrTx } from '@nba/db';
import { getAccountById, getPaymentMethodByKind } from '../config/queries';
import { eq, and, ne } from 'drizzle-orm';
import { ledgerEntriesTable, bankStatementLinesTable } from '../shared/schema';

export function buildDeleteLedgerEntryStatement(db: DbOrTx, txId: number): any {
  return db.delete(ledgerEntriesTable).where(eq(ledgerEntriesTable.id, txId));
}

export function buildResetBankStatementLineStatement(db: DbOrTx, bankTxId: number): any {
  return db.update(bankStatementLinesTable)
    .set({ status: 'pending' })
    .where(eq(bankStatementLinesTable.id, bankTxId));
}

export async function getTransactionDetails(db: DbOrTx, txId: number): Promise<{ id: number; bankStatementLineId: number | null; amountCents: number } | undefined> {
  return db.select({
    id: ledgerEntriesTable.id,
    bankStatementLineId: ledgerEntriesTable.bankStatementLineId,
    amountCents: ledgerEntriesTable.amountCents
  }).from(ledgerEntriesTable).where(eq(ledgerEntriesTable.id, txId)).get() as any;
}

export async function getBankTransactionDetails(db: DbOrTx, bankTxId: number): Promise<{ id: number; amountCents: number } | undefined> {
  return db.select({
    id: bankStatementLinesTable.id,
    amountCents: bankStatementLinesTable.amountCents
  }).from(bankStatementLinesTable).where(eq(bankStatementLinesTable.id, bankTxId)).get() as any;
}

export async function getRemainingTransactionsForBankTx(db: DbOrTx, bankTxId: number, excludeTxId: number): Promise<{ id: number; amountCents: number }[]> {
  return db.select({
    id: ledgerEntriesTable.id,
    amountCents: ledgerEntriesTable.amountCents
  }).from(ledgerEntriesTable).where(and(eq(ledgerEntriesTable.bankStatementLineId, bankTxId), ne(ledgerEntriesTable.id, excludeTxId))).all() as any;
}

/** Comment le bureau rembourse une note de frais : par virement, ou en espèces sorties de la caisse. */
export type ExpensePaidWith = 'transfer' | 'cash';

/**
 * Le moyen de paiement et le compte d'un remboursement, déduits de la nature choisie.
 *
 * Le compte est celui du moyen de paiement (`default_account_id`) : « espèces » sort de la
 * Caisse, « virement » du compte bancaire. Codés en dur, compte courant et virement
 * obligeaient à corriger l'écriture à la main pour un remboursement en liquide.
 */
export async function resolveExpensePayment(db: DbOrTx, paidWith: ExpensePaidWith = 'transfer') {
  const method = await getPaymentMethodByKind(db, paidWith);
  if (!method) {
    throw new AppError(paidWith === 'cash'
      ? 'Aucun moyen de paiement « espèces » actif : impossible de rembourser depuis la caisse.'
      : 'Aucun moyen de paiement « virement » actif : impossible de rembourser par virement.', 400);
  }
  const account = await getAccountById(db, method.defaultAccountId);
  if (!account || account.active === false) {
    throw new AppError(`Le compte de « ${method.label} » est inactif : il ne reçoit plus d'écriture.`, 400);
  }
  return { accountId: account.id, paymentMethodId: method.id, status: method.defaultEntryStatus };
}

export function buildInsertExpenseTransactionStatement(db: DbOrTx, values: {
  seasonId: number;
  accountId: number;
  paymentMethodId: number;
  status: 'pending_debit' | 'in_vault' | 'cleared';
  categoryId: number;
  amountCents: number;
  emitterName: string;
  description: string;
  memberId: number | null;
}): any {
  const today = new Date().toISOString().split('T')[0];
  return db.insert(ledgerEntriesTable).values({
    seasonId: values.seasonId,
    type: 'depense',
    accountId: values.accountId,
    categoryId: values.categoryId,
    amountCents: values.amountCents,
    date: today,
    paymentMethodId: values.paymentMethodId,
    status: values.status,
    description: `Remboursement frais - ${values.emitterName} - ${values.description}`,
    memberId: values.memberId,
    createdAt: new Date()
  });
}

export async function resetBankTransactionStatus(db: DbOrTx, bankTxId: number): Promise<void> {
  await db.update(bankStatementLinesTable).set({ status: 'pending' }).where(eq(bankStatementLinesTable.id, bankTxId)).run();
}

export async function deleteLedgerEntry(db: DbOrTx, txId: number): Promise<void> {
  await db.delete(ledgerEntriesTable).where(eq(ledgerEntriesTable.id, txId)).run();
}
