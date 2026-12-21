import { Type } from '@sinclair/typebox';
import { FORMULAS, LEVELS, TEAM_WISHES } from '../shared/schema';

const name = Type.String({ minLength: 1, maxLength: 60 });
const formula = Type.Union(FORMULAS.map((f) => Type.Literal(f)));
const level = Type.Union([...LEVELS.map((l) => Type.Literal(l)), Type.Null()]);
const email = Type.String({ maxLength: 254, pattern: '^\\s*[^@\\s]+@[^@\\s]+\\.[^@\\s]+\\s*$' });

const player = {
  firstName: name,
  lastName: name,
  formula,
  level: Type.Optional(level),
  photoConsent: Type.Optional(Type.Boolean())
};

export const registerPlayersSchema = Type.Object({
  eventId: Type.Integer({ minimum: 1 }),
  email,
  self: Type.Optional(Type.Union([Type.Object(player), Type.Null()])),
  // Une famille, une bande d'amis : dix ajouts suffisent, et bornent la démarche.
  others: Type.Array(
    Type.Object({ ...player, isMinor: Type.Boolean(), email: Type.Optional(Type.Union([email, Type.Null()])) }),
    { maxItems: 10 }
  ),
  teamWish: Type.Optional(Type.Union(TEAM_WISHES.map((w) => Type.Literal(w)))),
  acceptTerms: Type.Literal(true)
});
