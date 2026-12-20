import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { organizeTeam } from './handler';
import { refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

const body = Type.Object({
  captainPlayerId: Type.Optional(Type.Union([Type.Integer({ minimum: 1 }), Type.Null()])),
  redrawName: Type.Optional(Type.Boolean()),
  completable: Type.Optional(Type.Boolean())
});
const param = Type.Object({ eventId: Type.String({ pattern: '^[0-9]+$' }), teamId: Type.String({ pattern: '^[0-9]+$' }) });

/** Régler une équipe : capitaine, nom, complétable (organisateurs). */
export const createOrganizeTeamRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().put(
    '/events/:eventId/teams/:teamId',
    tbValidator('param', param, refuseInvalid),
    tbValidator('json', body, refuseInvalid),
    async (c) => {
      const db = createDb(c.env.DB);
      const { eventId, teamId } = c.req.valid('param');
      const data = await organizeTeam(db, await findEvent(db, Number(eventId)), { ...c.req.valid('json'), teamId: Number(teamId) });
      return c.json({ success: true, data });
    }
  );
