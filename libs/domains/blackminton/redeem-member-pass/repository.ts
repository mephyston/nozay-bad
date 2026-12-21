import { and, eq, gt, isNull } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonMemberPassesTable } from '../shared/schema';

const passes = blackmintonMemberPassesTable;

export class RedeemMemberPassRepository {
  /** Consomme le passe, d'une seule écriture gardée : deux échanges simultanés n'en valident qu'un. */
  async redeem(db: Db, codeHash: string, now: Date): Promise<string | null> {
    const [row] = await db.update(passes).set({ usedAt: now })
      .where(and(eq(passes.codeHash, codeHash), isNull(passes.usedAt), gt(passes.expiresAt, now)))
      .returning({ email: passes.email });
    return row?.email ?? null;
  }
}
