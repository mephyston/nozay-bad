import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { setPlayerTeam } from './handler';
import { refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

const body = Type.Object({
  eventId: Type.Integer({ minimum: 1 }),
  email: Type.String({ minLength: 3, maxLength: 254 }),
  code: Type.Union([Type.String({ minLength: 4, maxLength: 12 }), Type.Null()])
});
const param = Type.Object({ playerId: Type.String({ pattern: '^[0-9]+$' }) });

/** Rejoindre ou quitter une équipe depuis le portail (appelant `blackminton`). */
export const createSetPlayerTeamRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().post(
    '/portal/players/:playerId/team',
    tbValidator('param', param, refuseInvalid),
    tbValidator('json', body, refuseInvalid),
    async (c) => {
      const db = createDb(c.env.DB);
      const { eventId, email, code } = c.req.valid('json');
      const playerId = Number(c.req.valid('param').playerId);
      return c.json({ success: true, data: await setPlayerTeam(db, await findEvent(db, eventId), { eventId, email, playerId, code }) });
    }
  );
