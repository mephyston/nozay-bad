import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { recordScore } from './handler';
import { refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

const score = Type.Integer({ minimum: 0, maximum: 21 });
const body = Type.Object({ scoreA: score, scoreB: score });
const param = Type.Object({ eventId: Type.String({ pattern: '^[0-9]+$' }), matchId: Type.String({ pattern: '^[0-9]+$' }) });

/** Saisir le score d'un match (organisateurs). */
export const createRecordScoreRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().post(
    '/events/:eventId/matches/:matchId/score',
    tbValidator('param', param, refuseInvalid),
    tbValidator('json', body, refuseInvalid),
    async (c) => {
      const scoredBy = c.req.header('x-user-email');
      if (!scoredBy) return c.json({ success: false, error: 'Identité de qui saisit absente.' }, 400);
      const db = createDb(c.env.DB);
      const { eventId, matchId } = c.req.valid('param');
      const data = await recordScore(db, await findEvent(db, Number(eventId)), { ...c.req.valid('json'), matchId: Number(matchId), scoredBy });
      return c.json({ success: true, data });
    }
  );
