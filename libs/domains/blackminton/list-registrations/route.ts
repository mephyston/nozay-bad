import { Hono } from 'hono';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { listRegistrations } from './handler';
import { eventIdParam, refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

/** Les inscrits d'une soirée (écran des organisateurs). */
export const createListRegistrationsRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().get(
    '/events/:eventId/registrations',
    tbValidator('param', eventIdParam, refuseInvalid),
    async (c) => {
      const db = createDb(c.env.DB);
      const eventId = Number(c.req.valid('param').eventId);
      return c.json({ success: true, data: await listRegistrations(db, await findEvent(db, eventId)) });
    }
  );
