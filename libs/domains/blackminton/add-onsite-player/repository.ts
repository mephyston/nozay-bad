import { sql } from 'drizzle-orm';
import { type Db } from '@nba/db';
import type { blackmintonPlayersTable } from '../shared/schema';
import { TEAM_MAX } from '../shared/teams';

export type OnsitePlayer = Omit<typeof blackmintonPlayersTable.$inferInsert, 'id' | 'teamId'>;

export class AddOnsitePlayerRepository {
  /**
   * L'inscription d'une seule instruction gardée : la soirée n'est pas clôturée et, si le
   * joueur entre directement dans une équipe, elle compte moins de 6 joueurs. Rend `null`
   * si la garde a refusé.
   */
  async insert(db: Db, p: OnsitePlayer & { teamId: number | null }): Promise<number | null> {
    const at = (d: Date) => Math.floor(d.getTime() / 1000);
    const rows = await db.all<{ id: number }>(sql`
      INSERT INTO blackminton_players (evening_id, registrant_id, first_name, last_name, email, is_minor, formula, level, team_id,
        photo_consent, terms_accepted_at, added_on_site, created_at, updated_at)
      SELECT ${p.eveningId}, ${p.registrantId ?? null}, ${p.firstName}, ${p.lastName}, ${p.email ?? null}, ${p.isMinor ? 1 : 0},
        ${p.formula}, ${p.level ?? null}, ${p.teamId}, ${p.photoConsent ? 1 : 0}, ${p.termsAcceptedAt ? at(p.termsAcceptedAt) : null}, 1,
        ${at(p.createdAt)}, ${at(p.updatedAt)}
      WHERE NOT EXISTS (SELECT 1 FROM blackminton_evenings WHERE id = ${p.eveningId} AND closed_at IS NOT NULL)
        AND (${p.teamId} IS NULL OR (SELECT COUNT(*) FROM blackminton_players WHERE team_id = ${p.teamId}) < ${TEAM_MAX})
      RETURNING id`);
    return rows[0]?.id ?? null;
  }
}
