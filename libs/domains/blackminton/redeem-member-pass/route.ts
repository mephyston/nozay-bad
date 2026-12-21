import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { redeemMemberPass } from './handler';
import { refuseInvalid } from '../shared/validation';

const body = Type.Object({ pass: Type.String({ minLength: 40, maxLength: 64, pattern: '^[A-Za-z0-9_-]+$' }) });

/** L'échange du passe, depuis le portail (appelant `blackminton`). */
export const createRedeemMemberPassRoute = () =>
  new Hono<{ Bindings: { DB: D1Database } }>().post('/portal/member-pass/redeem', tbValidator('json', body, refuseInvalid), async (c) =>
    c.json({ success: true, data: await redeemMemberPass(createDb(c.env.DB), c.req.valid('json')) })
  );
