import { type Db } from '@nba/db';
import { SettleOrderSupplierRepository } from './repository';
import { OrderNotFoundError, OrderInvalidOrProcessedError } from '../shared/errors';
import { SUPPLIER_SETTLEABLE_STATUSES, type OrderStatus } from '../shared/order';
import type { SettleOrderSupplierInput, SettleOrderSupplierOutput } from './dto';

/**
 * Pointage du règlement au fournisseur : le cordeur envoie chaque mois la liste des
 * raquettes cordées, le bureau la règle et pointe les lignes, pour ne pas les payer deux fois.
 *
 * Indépendant du parcours de la commande : une raquette cordée se règle au cordeur même
 * si l'adhérent ne l'a pas encore payée ni reprise. Aucune écriture comptable n'est
 * produite — la facture du fournisseur passe par la comptabilité — et donc pas de garde
 * sur la clôture d'exercice.
 *
 * Tout ou rien : une seule commande introuvable ou jamais validée refuse le lot, pour
 * qu'un relevé ne soit jamais pointé à moitié.
 */
export async function settleOrderSupplier(db: Db, input: SettleOrderSupplierInput): Promise<SettleOrderSupplierOutput> {
  const repo = new SettleOrderSupplierRepository();
  const ids = [...new Set(input.orderIds)];

  const lignes = await repo.getStatuses(db, ids);
  if (lignes.length !== ids.length) {
    throw new OrderNotFoundError('Une des commandes est introuvable : rechargez la page.');
  }
  if (input.settled && lignes.some((l) => !SUPPLIER_SETTLEABLE_STATUSES.includes(l.status as OrderStatus))) {
    throw new OrderInvalidOrProcessedError(
      "Seule une commande validée se pointe réglée au fournisseur : une demande en attente, refusée ou annulée ne lui a rien coûté."
    );
  }

  const supplierSettledAt = input.settled ? new Date().toISOString().split('T')[0] : null;
  const resultats: any[] = await db.batch(repo.buildStatements(db, ids, supplierSettledAt) as any);
  const updated = resultats.reduce((n, r) => n + (r?.meta?.changes ?? 0), 0);

  return { updated, supplierSettledAt };
}
