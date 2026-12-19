import { Hono } from 'hono';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { registerPlayers } from './handler';
import { registerPlayersSchema } from './validator';
import { refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

/** L'inscription depuis le portail (appelant `blackminton`, qui a vérifié l'adresse). */
export const createRegisterPlayersRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().post(
    '/portal/registrations',
    tbValidator('json', registerPlayersSchema, refuseInvalid),
    async (c) => {
      const db = createDb(c.env.DB);
      const input = c.req.valid('json');
      const data = await registerPlayers(db, await findEvent(db, input.eventId), input as any);
      return c.json({ success: true, data }, 201);
    }
  );
