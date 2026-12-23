import { Hono } from 'hono';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { closeEvening } from './handler';
import { eventIdParam, refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

/** Clôture de la soirée, réservée aux organisateurs (admin). */
export const createCloseEveningRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().post('/events/:eventId/close', tbValidator('param', eventIdParam, refuseInvalid), async (c) => {
    const db = createDb(c.env.DB);
    const event = await findEvent(db, Number(c.req.valid('param').eventId));
    return c.json({ success: true, data: await closeEvening(db, event) });
  });
