import { Hono } from 'hono';
import { AppError, createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { getEvening } from './handler';
import { eventIdParam, refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

/** La soirée d'un rendez-vous de l'agenda (écran des organisateurs). */
export const createGetEveningRoute = ({ findEvent, findNextEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>()
    // La prochaine soirée : on y arrive par le menu, sans passer par l'agenda (rôle Caissier·ère).
    .get('/events/next', async (c) => {
      const event = await findNextEvent(createDb(c.env.DB));
      if (!event) throw new AppError("Aucune soirée blackminton n'est prévue dans l'agenda.", 404);
      return c.json({ success: true, data: { eventId: event.id } });
    })
    .get(
    '/events/:eventId/evening',
    tbValidator('param', eventIdParam, refuseInvalid),
    async (c) => {
      const db = createDb(c.env.DB);
      const eventId = Number(c.req.valid('param').eventId);
      return c.json({ success: true, data: await getEvening(db, await findEvent(db, eventId)) });
    }
  );
