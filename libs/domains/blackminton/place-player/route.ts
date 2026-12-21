import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { placePlayer } from './handler';
import { refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

const body = Type.Object({ teamId: Type.Union([Type.Integer({ minimum: 1 }), Type.Null()]) });
const param = Type.Object({ eventId: Type.String({ pattern: '^[0-9]+$' }), playerId: Type.String({ pattern: '^[0-9]+$' }) });

/** Placer un joueur dans une équipe, ou l'en sortir : organisateurs (admin) et caisse. */
export const createPlacePlayerRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().post(
    '/events/:eventId/players/:playerId/team',
    tbValidator('param', param, refuseInvalid),
    tbValidator('json', body, refuseInvalid),
    async (c) => {
      const db = createDb(c.env.DB);
      const { eventId, playerId } = c.req.valid('param');
      const data = await placePlayer(db, await findEvent(db, Number(eventId)), { playerId: Number(playerId), teamId: c.req.valid('json').teamId });
      return c.json({ success: true, data });
    }
  );
