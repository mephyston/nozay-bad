import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { removePlayer } from './handler';
import { refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

const param = Type.Object({ eventId: Type.String({ pattern: '^[0-9]+$' }), playerId: Type.String({ pattern: '^[0-9]+$' }) });

/** Retrait d'un inscrit par un organisateur (admin). */
export const createRemovePlayerRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().delete('/events/:eventId/players/:playerId', tbValidator('param', param, refuseInvalid), async (c) => {
    const db = createDb(c.env.DB);
    const { eventId, playerId } = c.req.valid('param');
    return c.json({ success: true, data: await removePlayer(db, await findEvent(db, Number(eventId)), Number(playerId)) });
  });
