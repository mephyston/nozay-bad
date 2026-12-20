import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { movePlayers } from './handler';
import { eventIdParam, refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

const body = Type.Object({
  playerIds: Type.Array(Type.Integer({ minimum: 1 }), { minItems: 1, maxItems: 6 }),
  teamId: Type.Union([Type.Integer({ minimum: 1 }), Type.Null()]),
  newTeam: Type.Optional(Type.Boolean())
});

/** Glisser un joueur ou un groupe d'une équipe à l'autre (organisateurs, onglet Équipes). */
export const createMovePlayersRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().post(
    '/events/:eventId/team-moves',
    tbValidator('param', eventIdParam, refuseInvalid),
    tbValidator('json', body, refuseInvalid),
    async (c) => {
      const db = createDb(c.env.DB);
      const event = await findEvent(db, Number(c.req.valid('param').eventId));
      return c.json({ success: true, data: await movePlayers(db, event, c.req.valid('json')) });
    }
  );
