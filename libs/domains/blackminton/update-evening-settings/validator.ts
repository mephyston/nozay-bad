import { Type } from '@sinclair/typebox';

const TIME = '^([01][0-9]|2[0-3]):[0-5][0-9]$';
const DATETIME = '^\\d{4}-\\d{2}-\\d{2}T([01][0-9]|2[0-3]):[0-5][0-9]$';
const PRICE = Type.Integer({ minimum: 0, maximum: 100000 });

export const updateEveningSettingsSchema = Type.Object({
  freePlayPriceCents: Type.Optional(PRICE),
  tournamentPriceCents: Type.Optional(PRICE),
  bothPriceCents: Type.Optional(PRICE),
  freePlayStartsAt: Type.Optional(Type.String({ pattern: TIME })),
  freePlayEndsAt: Type.Optional(Type.String({ pattern: TIME })),
  tournamentStartsAt: Type.Optional(Type.String({ pattern: TIME })),
  tournamentEndsAt: Type.Optional(Type.String({ pattern: TIME })),
  finalsAt: Type.Optional(Type.Union([Type.String({ pattern: TIME }), Type.Null()])),
  registrationOpensAt: Type.Optional(Type.Union([Type.String({ pattern: DATETIME }), Type.Null()])),
  registrationClosesAt: Type.Optional(Type.Union([Type.String({ pattern: DATETIME }), Type.Null()])),
  onsiteLimitAt: Type.Optional(Type.String({ pattern: TIME })),
  courts: Type.Optional(Type.Integer({ minimum: 1, maximum: 30 })),
  matchMinutes: Type.Optional(Type.Integer({ minimum: 5, maximum: 60 })),
  revenueCategoryId: Type.Optional(Type.Union([Type.Integer({ minimum: 1 }), Type.Null()])),
  cashPaymentMethodId: Type.Optional(Type.Union([Type.Integer({ minimum: 1 }), Type.Null()])),
  cardPaymentMethodId: Type.Optional(Type.Union([Type.Integer({ minimum: 1 }), Type.Null()])),
  rulesHtml: Type.Optional(Type.Union([Type.String({ maxLength: 20000 }), Type.Null()])),
  contactEmail: Type.Optional(Type.Union([Type.String({ maxLength: 254, pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$' }), Type.Null()]))
}, { additionalProperties: false });
