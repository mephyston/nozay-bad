import { Hono } from 'hono';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { updateEveningSettings } from './handler';
import { updateEveningSettingsSchema } from './validator';
import { eventIdParam, refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

/** Les réglages de la soirée d'un rendez-vous (écran des organisateurs). */
export const createUpdateEveningSettingsRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().put(
    '/events/:eventId/evening',
    tbValidator('param', eventIdParam, refuseInvalid),
    tbValidator('json', updateEveningSettingsSchema, refuseInvalid),
    async (c) => {
      const db = createDb(c.env.DB);
      const eventId = Number(c.req.valid('param').eventId);
      const data = await updateEveningSettings(db, await findEvent(db, eventId), c.req.valid('json'));
      return c.json({ success: true, data });
    }
  );
