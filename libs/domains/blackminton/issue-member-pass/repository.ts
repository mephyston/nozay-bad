import { lt } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonMemberPassesTable } from '../shared/schema';

const passes = blackmintonMemberPassesTable;

export class IssueMemberPassRepository {
  /** Pose le passe, et efface au passage ceux qui ont expiré. */
  async issue(db: Db, codeHash: string, email: string, expiresAt: Date, now: Date): Promise<void> {
    await db.batch([
      db.delete(passes).where(lt(passes.expiresAt, now)),
      db.insert(passes).values({ codeHash, email, expiresAt, createdAt: now })
    ]);
  }
}
