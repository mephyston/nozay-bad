import { and, inArray, isNull, isNotNull } from 'drizzle-orm';
import { type DbOrTx } from '@nba/db';
import { ordersTable } from '../shared/schema';

/** Sous la limite de 100 variables liées de D1, la date comprise. */
const LOT = 90;

export class SettleOrderSupplierRepository {
  async getStatuses(db: DbOrTx, ids: number[]): Promise<{ id: number; status: string }[]> {
    const lignes: { id: number; status: string }[] = [];
    for (let i = 0; i < ids.length; i += LOT) {
      lignes.push(
        ...(await db
          .select({ id: ordersTable.id, status: ordersTable.status })
          .from(ordersTable)
          .where(inArray(ordersTable.id, ids.slice(i, i + LOT)))
          .all())
      );
    }
    return lignes;
  }

  /**
   * Ne touche que les lignes qui changent d'état : repointer une commande déjà pointée
   * garderait sinon la date du second clic, et non celle du règlement.
   */
  buildStatements(db: DbOrTx, ids: number[], supplierSettledAt: string | null): any[] {
    const statements: any[] = [];
    for (let i = 0; i < ids.length; i += LOT) {
      const lot = ids.slice(i, i + LOT);
      statements.push(
        db.update(ordersTable)
          .set({ supplierSettledAt })
          .where(and(
            inArray(ordersTable.id, lot),
            supplierSettledAt ? isNull(ordersTable.supplierSettledAt) : isNotNull(ordersTable.supplierSettledAt)
          ))
      );
    }
    return statements;
  }
}
