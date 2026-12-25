export interface UpdateEveningSettingsInput {
  freePlayPriceCents?: number;
  tournamentPriceCents?: number;
  bothPriceCents?: number;
  freePlayStartsAt?: string;
  freePlayEndsAt?: string;
  tournamentStartsAt?: string;
  tournamentEndsAt?: string;
  /** Vide : la fin du tournoi moins 20 minutes. */
  finalsAt?: string | null;
  registrationOpensAt?: string | null;
  registrationClosesAt?: string | null;
  onsiteLimitAt?: string;
  courts?: number;
  matchMinutes?: number;
  revenueCategoryId?: number | null;
  cashPaymentMethodId?: number | null;
  cardPaymentMethodId?: number | null;
  rulesHtml?: string | null;
  /** Adresse de l'organisateur, pour les annulations après paiement ; vide, celle du club. */
  contactEmail?: string | null;
}
