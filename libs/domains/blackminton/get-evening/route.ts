import { Hono } from 'hono';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { getEvening } from './handler';
import { eventIdParam, refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

/** La soirée d'un rendez-vous de l'agenda (écran des organisateurs). */
export const createGetEveningRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().get(
    '/events/:eventId/evening',
    tbValidator('param', eventIdParam, refuseInvalid),
    async (c) => {
      const db = createDb(c.env.DB);
      const eventId = Number(c.req.valid('param').eventId);
      return c.json({ success: true, data: await getEvening(db, await findEvent(db, eventId)) });
    }
  );
