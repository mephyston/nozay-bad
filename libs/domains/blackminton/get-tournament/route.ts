import { Hono } from 'hono';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { getTournament } from './handler';
import { eventIdParam, refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

/** Le tournoi : l'onglet de l'admin et le suivi public du portail, qui ne montre que des noms d'équipe. */
export const createGetTournamentRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().get('/events/:eventId/tournament', tbValidator('param', eventIdParam, refuseInvalid), async (c) => {
    const db = createDb(c.env.DB);
    const event = await findEvent(db, Number(c.req.valid('param').eventId));
    return c.json({ success: true, data: await getTournament(db, event) });
  });
