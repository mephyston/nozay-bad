export interface UpdateEveningSettingsInput {
  freePlayPriceCents?: number;
  tournamentPriceCents?: number;
  bothPriceCents?: number;
  freePlayStartsAt?: string;
  freePlayEndsAt?: string;
  tournamentStartsAt?: string;
  tournamentEndsAt?: string;
  registrationOpensAt?: string | null;
  registrationClosesAt?: string | null;
  onsiteLimitAt?: string;
  courts?: number;
  matchMinutes?: number;
  revenueCategoryId?: number | null;
  rulesHtml?: string | null;
}
