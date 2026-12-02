export interface RemindFixtureDatesInput {
  seasonCode: string;
  /** Jour civil du club, AAAA-MM-JJ. */
  today: string;
}

export interface RemindFixtureDatesOutput {
  /** Relances réellement mises en file (une rencontre déjà relancée ne l'est plus). */
  reminded: Array<{ teamId: number; dayNumber: number }>;
}
