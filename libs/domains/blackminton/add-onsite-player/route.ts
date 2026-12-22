import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { addOnsitePlayer } from './handler';
import { eventIdParam, refuseInvalid } from '../shared/validation';
import { FORMULAS, LEVELS } from '../shared/schema';
import type { BlackmintonDeps } from '../shared/routes';

const name = Type.String({ minLength: 1, maxLength: 60 });
const id = Type.Union([Type.Integer({ minimum: 1 }), Type.Null()]);
const body = Type.Object({
  firstName: name,
  lastName: name,
  formula: Type.Union(FORMULAS.map((f) => Type.Literal(f))),
  level: Type.Optional(Type.Union([...LEVELS.map((l) => Type.Literal(l)), Type.Null()])),
  photoConsent: Type.Optional(Type.Boolean()),
  isMinor: Type.Boolean(),
  email: Type.Optional(Type.Union([Type.String({ maxLength: 254, pattern: '^\\s*[^@\\s]+@[^@\\s]+\\.[^@\\s]+\\s*$' }), Type.Null()])),
  registrantId: Type.Optional(id),
  teamId: Type.Optional(id)
});

/** Inscription d'un arrivant par un organisateur (admin) ou l'accueil (caisse). */
export const createAddOnsitePlayerRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().post(
    '/events/:eventId/players',
    tbValidator('param', eventIdParam, refuseInvalid),
    tbValidator('json', body, refuseInvalid),
    async (c) => {
      const db = createDb(c.env.DB);
      const eventId = Number(c.req.valid('param').eventId);
      return c.json({ success: true, data: await addOnsitePlayer(db, await findEvent(db, eventId), c.req.valid('json')) }, 201);
    }
  );
