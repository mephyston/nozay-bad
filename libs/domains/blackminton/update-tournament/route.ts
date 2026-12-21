import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { updateTournament } from './handler';
import { eventIdParam, refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

const body = Type.Object({ rounds: Type.Integer({ minimum: 1, maximum: 30 }) });

/** Changer le nombre de tours (organisateurs). */
export const createUpdateTournamentRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().put(
    '/events/:eventId/tournament',
    tbValidator('param', eventIdParam, refuseInvalid),
    tbValidator('json', body, refuseInvalid),
    async (c) => {
      const db = createDb(c.env.DB);
      const event = await findEvent(db, Number(c.req.valid('param').eventId));
      return c.json({ success: true, data: await updateTournament(db, event, c.req.valid('json')) });
    }
  );
