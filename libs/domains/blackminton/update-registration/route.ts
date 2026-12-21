import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { updateRegistration } from './handler';
import { refuseInvalid } from '../shared/validation';
import { FORMULAS, LEVELS } from '../shared/schema';
import type { BlackmintonDeps } from '../shared/routes';

const body = Type.Object({
  eventId: Type.Integer({ minimum: 1 }),
  email: Type.String({ minLength: 3, maxLength: 254 }),
  formula: Type.Optional(Type.Union(FORMULAS.map((f) => Type.Literal(f)))),
  level: Type.Optional(Type.Union([...LEVELS.map((l) => Type.Literal(l)), Type.Null()])),
  photoConsent: Type.Optional(Type.Boolean())
});
const param = Type.Object({ playerId: Type.String({ pattern: '^[0-9]+$' }) });

/** Modification d'une inscription depuis le portail (appelant `blackminton`). */
export const createUpdateRegistrationRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().put(
    '/portal/players/:playerId',
    tbValidator('param', param, refuseInvalid),
    tbValidator('json', body, refuseInvalid),
    async (c) => {
      const db = createDb(c.env.DB);
      const input = c.req.valid('json');
      const playerId = Number(c.req.valid('param').playerId);
      return c.json({ success: true, data: await updateRegistration(db, await findEvent(db, input.eventId), { ...input, playerId }) });
    }
  );
