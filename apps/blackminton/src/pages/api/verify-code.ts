import type { APIRoute } from 'astro';
import { checkCode, CODE_REFUSALS, isLimited } from '@nba/otp';
import { COOKIE_SECURE, IS_DEV, json, resolveEnv, sessionSecret } from '../../lib/http';
import { clearPendingCookie, PENDING_COOKIE, playerCookie, readCookie, signPlayerSession, verifyPending } from '../../lib/session';

export const POST: APIRoute = async ({ request, locals }) => {
  const env = resolveEnv<any>(locals);
  const secret = sessionSecret(env);
  if (!secret) return json({ ok: false, error: 'Erreur de configuration serveur.' }, 500);

  const ip = request.headers.get('CF-Connecting-IP') || '127.0.0.1';
  const devBypass = IS_DEV && env.AUTH_RATE_LIMIT_DISABLED === 'true';
  if (!devBypass && (await isLimited(env.RATE_LIMIT_KV, `blackminton-verify:${ip}`, 20, 900))) {
    return json({ ok: false, error: 'Trop de tentatives. Réessayez dans quelques minutes.' }, 429);
  }

  const body = (await request.json().catch(() => null)) as { code?: string } | null;
  const code = (body?.code || '').trim();
  if (!/^\d{6}$/.test(code)) return json({ ok: false, error: 'Code à 6 chiffres attendu.' }, 400);

  const pending = readCookie(request.headers.get('cookie'), PENDING_COOKIE);
  const email = pending ? await verifyPending(pending, secret) : null;
  if (!email) return json({ ok: false, error: 'Demande expirée. Recommencez.' }, 400);

  const result = await checkCode(env.RATE_LIMIT_KV, 'blackminton', email, code);
  if (result !== 'ok') return json({ ok: false, error: CODE_REFUSALS[result] }, result === 'locked' ? 429 : 400);

  const headers = new Headers({ 'Content-Type': 'application/json' });
  headers.append('Set-Cookie', playerCookie(await signPlayerSession(email, secret), COOKIE_SECURE));
  headers.append('Set-Cookie', clearPendingCookie(COOKIE_SECURE));
  return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
};
