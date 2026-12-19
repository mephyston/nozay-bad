import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { updateTeam } from './handler';
import { refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

const body = Type.Object({
  eventId: Type.Integer({ minimum: 1 }),
  email: Type.String({ minLength: 3, maxLength: 254 }),
  name: Type.Optional(Type.String({ minLength: 1, maxLength: 60 })),
  completable: Type.Optional(Type.Boolean()),
  captain: Type.Optional(Type.Union([Type.Literal('take'), Type.Literal('drop')]))
});
const param = Type.Object({ teamId: Type.String({ pattern: '^[0-9]+$' }) });

/** Gestion d'une équipe par un de ses adultes, depuis le portail (appelant `blackminton`). */
export const createUpdateTeamRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().put(
    '/portal/teams/:teamId',
    tbValidator('param', param, refuseInvalid),
    tbValidator('json', body, refuseInvalid),
    async (c) => {
      const db = createDb(c.env.DB);
      const input = c.req.valid('json');
      const teamId = Number(c.req.valid('param').teamId);
      return c.json({ success: true, data: await updateTeam(db, await findEvent(db, input.eventId), { ...input, teamId }) });
    }
  );
