import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { editPlayer } from './handler';
import { refuseInvalid } from '../shared/validation';
import { FORMULAS, LEVELS } from '../shared/schema';
import type { BlackmintonDeps } from '../shared/routes';

const name = Type.String({ minLength: 1, maxLength: 60 });
const body = Type.Object({
  firstName: Type.Optional(name),
  lastName: Type.Optional(name),
  formula: Type.Optional(Type.Union(FORMULAS.map((f) => Type.Literal(f)))),
  level: Type.Optional(Type.Union([...LEVELS.map((l) => Type.Literal(l)), Type.Null()])),
  photoConsent: Type.Optional(Type.Boolean())
});
const param = Type.Object({ eventId: Type.String({ pattern: '^[0-9]+$' }), playerId: Type.String({ pattern: '^[0-9]+$' }) });

/** Modification d'un inscrit par un organisateur (admin). */
export const createEditPlayerRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().put(
    '/events/:eventId/players/:playerId',
    tbValidator('param', param, refuseInvalid),
    tbValidator('json', body, refuseInvalid),
    async (c) => {
      const db = createDb(c.env.DB);
      const { eventId, playerId } = c.req.valid('param');
      const data = await editPlayer(db, await findEvent(db, Number(eventId)), { ...c.req.valid('json'), playerId: Number(playerId) });
      return c.json({ success: true, data });
    }
  );
