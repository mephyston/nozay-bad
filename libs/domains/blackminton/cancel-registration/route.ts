import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { cancelRegistration } from './handler';
import { refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

const body = Type.Object({ eventId: Type.Integer({ minimum: 1 }), email: Type.String({ minLength: 3, maxLength: 254 }) });
const param = Type.Object({ playerId: Type.String({ pattern: '^[0-9]+$' }) });

/** Annulation depuis le portail (appelant `blackminton`, qui a vérifié l'adresse). */
export const createCancelRegistrationRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().post(
    '/portal/registrations/:playerId/cancel',
    tbValidator('param', param, refuseInvalid),
    tbValidator('json', body, refuseInvalid),
    async (c) => {
      const db = createDb(c.env.DB);
      const { eventId, email } = c.req.valid('json');
      const playerId = Number(c.req.valid('param').playerId);
      return c.json({ success: true, data: await cancelRegistration(db, await findEvent(db, eventId), { eventId, email, playerId }) });
    }
  );
