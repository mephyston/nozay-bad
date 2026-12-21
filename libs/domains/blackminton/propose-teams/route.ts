import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { proposeTeams } from './handler';
import { eventIdParam, refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

const query = Type.Object({ essai: Type.Optional(Type.String({ pattern: '^[0-9]{1,4}$' })) });

/** Les équipes et la proposition de formation (organisateurs). */
export const createProposeTeamsRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().get(
    '/events/:eventId/team-formation',
    tbValidator('param', eventIdParam, refuseInvalid),
    tbValidator('query', query, refuseInvalid),
    async (c) => {
      const db = createDb(c.env.DB);
      const event = await findEvent(db, Number(c.req.valid('param').eventId));
      return c.json({ success: true, data: await proposeTeams(db, event, Number(c.req.valid('query').essai ?? 0)) });
    }
  );
