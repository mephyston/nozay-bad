import type { CardAttemptStatus } from '../shared/schema';

export type { CardLookup, CardTransaction } from '../shared/card-lookup';

/** Un joueur réglé par la tentative, et son dû figé à l'envoi. */
export interface CardItem {
  playerId: number;
  firstName: string;
  amountCents: number;
  formula: 'free_play' | 'tournament' | 'both';
  paidSoFar: number;
}

export interface NewCardAttempt {
  foreignTxId: string;
  amountCents: number;
  /** Les joueurs déjà réglés, laissés de côté : « Léa a déjà payé en espèces. » */
  skipped: string[];
}

export interface CardAttemptState {
  foreignTxId: string;
  amountCents: number;
  status: CardAttemptStatus;
  anomaly: 'amount' | 'late' | null;
  /** Les prénoms des joueurs réglés par la tentative. */
  players: string[];
  /** Ce qu'il faut dire à l'accueil, en clair. */
  message: string;
}

export const FOREIGN_TX_ID_PATTERN = '^blk-[0-9a-f]{32}$';
