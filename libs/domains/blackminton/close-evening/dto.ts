/** Ce que la clôture a posé en comptabilité (RF-BLK-004). */
export interface CloseEveningOutput {
  closedAt: string;
  cashCents: number;
  sumupCents: number;
  /** Joueurs offerts : aucune écriture. */
  offeredCount: number;
}
