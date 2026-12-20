import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { applyFormation } from './handler';
import { eventIdParam, refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

const ids = Type.Array(Type.Integer({ minimum: 1 }), { maxItems: 6 });
const body = Type.Object({
  completions: Type.Array(Type.Object({ teamId: Type.Integer({ minimum: 1 }), playerIds: ids }), { maxItems: 40 }),
  newTeams: Type.Array(Type.Object({ playerIds: ids }), { maxItems: 30 })
});

/** Appliquer la formation des équipes (organisateurs). */
export const createApplyFormationRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().post(
    '/events/:eventId/team-formation',
    tbValidator('param', eventIdParam, refuseInvalid),
    tbValidator('json', body, refuseInvalid),
    async (c) => {
      const db = createDb(c.env.DB);
      const event = await findEvent(db, Number(c.req.valid('param').eventId));
      return c.json({ success: true, data: await applyFormation(db, event, c.req.valid('json')) });
    }
  );
