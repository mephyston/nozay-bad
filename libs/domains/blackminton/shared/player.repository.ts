import { and, eq, sql } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonPaymentsTable, blackmintonPlayersTable, blackmintonTeamsTable } from './schema';
import type { PlayerRow } from './player-view';

/** Lectures et retrait d'un joueur, partagés par le portail et l'admin. */
export class PlayerRepository {
  async addedBy(db: Db, registrantId: number): Promise<PlayerRow[]> {
    return db.select().from(blackmintonPlayersTable).where(eq(blackmintonPlayersTable.registrantId, registrantId));
  }

  /**
   * Retire un joueur d'un seul lot, gardé : un joueur qui a un paiement en vigueur reste
   * inscrit, et rien d'autre ne bouge. Sinon les adultes qu'il avait inscrits deviennent
   * autonomes, ses paiements annulés partent avec lui (ils n'ont rien écrit en compta,
   * qui ne reçoit que la synthèse de la clôture), et il sort de son équipe (RF-BLK-003) :
   * capitanat retiré, équipe restée sans adulte dissoute.
   *
   * La sortie d'équipe vient après la suppression et ne joue que si elle a eu lieu : un
   * paiement arrivé entre la lecture et le lot ne laisse pas un joueur inscrit hors de son
   * équipe. Rend `false` si la garde a refusé.
   */
  async remove(db: Db, player: PlayerRow, now: Date): Promise<boolean> {
    const id = player.id;
    const noActivePayment = sql`NOT EXISTS (SELECT 1 FROM blackminton_payments WHERE player_id = ${id} AND cancelled_at IS NULL)`;
    const gone = sql`NOT EXISTS (SELECT 1 FROM blackminton_players WHERE id = ${id})`;
    const players = blackmintonPlayersTable;
    const teams = blackmintonTeamsTable;
    const teamId = player.teamId;
    const adultsLeft = sql`(SELECT COUNT(*) FROM blackminton_players WHERE team_id = ${teamId} AND is_minor = 0)`;
    // Une équipe engagée au tournoi n'est jamais dissoute : ses matchs la nomment (RF-BLK-006).
    const notEntered = sql`NOT EXISTS (SELECT 1 FROM blackminton_entries WHERE team_id = ${teamId})`;
    const results = await db.batch([
      db.update(players).set({ registrantId: null }).where(and(eq(players.registrantId, id), eq(players.isMinor, false), noActivePayment)),
      db.delete(blackmintonPaymentsTable).where(and(eq(blackmintonPaymentsTable.playerId, id), noActivePayment)),
      db.delete(players).where(and(eq(players.id, id), noActivePayment)).returning({ id: players.id }),
      ...(teamId
        ? [
            db.update(teams).set({ captainPlayerId: null }).where(and(eq(teams.id, teamId), eq(teams.captainPlayerId, id), gone)),
            db.update(players).set({ teamId: null, updatedAt: now }).where(and(eq(players.teamId, teamId), sql`${adultsLeft} = 0`, gone, notEntered)),
            db.delete(teams).where(and(eq(teams.id, teamId), sql`${adultsLeft} = 0`, gone, notEntered))
          ]
        : [])
    ] as unknown as Parameters<Db['batch']>[0]);
    return ((results as unknown as unknown[][])[2] ?? []).length === 1;
  }
}
