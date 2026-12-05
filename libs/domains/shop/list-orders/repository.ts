import { eq, and, inArray } from 'drizzle-orm';
import { type DbOrTx } from '@nba/db';
import { ordersTable, productCategoriesTable, productsTable } from '../shared/schema';
import type { OrderStatus } from '../shared/order';
import { getMembersByIds } from '@nba/members-api';
import { listPaymentMethods } from '@nba/accounting-api';

export class ListOrdersRepository {
  async getPaymentMethods(db: DbOrTx) {
    return listPaymentMethods(db);
  }
  async list(db: DbOrTx, filters: { seasonId?: number; status?: string; memberId?: number }): Promise<(typeof ordersTable.$inferSelect)[]> {
    const conditions = [];
    if (filters.seasonId) conditions.push(eq(ordersTable.seasonId, filters.seasonId));
    if (filters.status) conditions.push(eq(ordersTable.status, filters.status as OrderStatus));
    if (filters.memberId) conditions.push(eq(ordersTable.memberId, filters.memberId));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    return db.select().from(ordersTable).where(whereClause).all();
  }

  async getMembersByIds(
    db: DbOrTx,
    ids: number[]
  ): Promise<{ id: number; lastName: string; firstName: string; licence: string; gender: 'M' | 'F'; email: string | null }[]> {
    if (ids.length === 0) return [];
    const members = await getMembersByIds(db, ids);
    return members.map((m) => ({
      id: m.id,
      lastName: m.lastName,
      firstName: m.firstName,
      licence: m.licence,
      // Pour repérer d'un coup d'œil un maillot femme pris par un homme, et l'inverse.
      gender: m.gender,
      // Pour l'export des commandes : prévenir les acheteurs d'une opération.
      email: m.email
    }));
  }

  /** Avec le libellé de leur catégorie : l'écran filtre les commandes par famille (Cordages…). */
  async getProductsByIds(
    db: DbOrTx,
    ids: number[]
  ): Promise<(typeof productsTable.$inferSelect & { categoryLabel: string | null })[]> {
    if (ids.length === 0) return [];
    const rows = await db
      .select({ product: productsTable, categoryLabel: productCategoriesTable.label })
      .from(productsTable)
      .leftJoin(productCategoriesTable, eq(productCategoriesTable.id, productsTable.productCategoryId))
      .where(inArray(productsTable.id, ids))
      .all();
    return rows.map((r) => ({ ...r.product, categoryLabel: r.categoryLabel ?? null }));
  }
}
