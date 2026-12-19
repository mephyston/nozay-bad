import { Hono } from 'hono';
import { createDb } from '@nba/db';
import { getPublicEvening } from './handler';
import type { BlackmintonDeps } from '../shared/routes';

/** La prochaine soirée, pour le portail (appelant `blackminton`). */
export const createGetPublicEveningRoute = ({ findNextEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().get('/portal/evening', async (c) => {
    const db = createDb(c.env.DB);
    return c.json({ success: true, data: await getPublicEvening(db, await findNextEvent(db)) });
  });
