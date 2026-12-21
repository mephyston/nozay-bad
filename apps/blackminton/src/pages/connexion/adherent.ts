import type { APIRoute } from 'astro';
import { COOKIE_SECURE, resolveEnv, sessionSecret } from '../../lib/http';
import { clearConfirmCookie, CONFIRM_COOKIE, confirmCookie, playerCookie, readCookie, signConfirm, signPlayerSession, verifyConfirm } from '../../lib/session';
import { redeemPass } from '../../lib/portal-api';
import { clearStateCookie, newState, safeNext, sameState, STATE_COOKIE, STATE_PATTERN, stateCookie, storefrontPassUrl, triedCookie } from '../../lib/member-sso';

const STOREFRONT_URL = import.meta.env.PUBLIC_STOREFRONT_URL;

/** Une redirection qui ne laisse rien en cache, et ne transmet pas l'adresse au passe. */
function redirect(location: string, cookies: string[] = []): Response {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  for (const c of cookies) headers.append('Set-Cookie', c);
  return new Response(null, { status: 302, headers });
}

/**
 * L'entrée par l'espace adhérent (RF-BLK-002).
 * - Sans `state` ni passe : le départ, qui pose le jeton et part vers l'espace adhérent.
 * - Avec `state` : le retour, avec un passe à échanger ou un échec, et dans ce cas la demande
 *   de code habituelle.
 * - Un passe sans `state` vient d'un bouton de l'espace adhérent (l'iPhone, dont l'application
 *   ne partage pas ses cookies avec Safari) : l'adresse est à confirmer d'un geste.
 */
export const GET: APIRoute = async ({ url, request, locals }) => {
  const next = safeNext(url.searchParams.get('next'));
  const back = `/connexion?next=${encodeURIComponent(next)}&sso=0`;
  const state = url.searchParams.get('state');

  const env = resolveEnv<Record<string, any>>(locals);
  const secret = sessionSecret(env);
  const pass = url.searchParams.get('pass');

  if (state === null && pass) {
    const email = secret ? await redeemPass(env, pass) : null;
    if (!email) return redirect(back);
    return redirect(`/connexion/confirmer?next=${encodeURIComponent(next)}`, [confirmCookie(await signConfirm(email, secret), COOKIE_SECURE)]);
  }

  if (state === null) {
    const fresh = newState();
    const silent = url.searchParams.get('silent') === '1';
    return redirect(storefrontPassUrl(STOREFRONT_URL, fresh, next, silent), [stateCookie(fresh, COOKIE_SECURE), triedCookie(COOKIE_SECURE)]);
  }

  const expected = readCookie(request.headers.get('cookie'), STATE_COOKIE);
  const done = [clearStateCookie(COOKIE_SECURE)];
  if (!STATE_PATTERN.test(state) || !sameState(state, expected) || !pass) return redirect(back, done);

  const email = secret ? await redeemPass(env, pass) : null;
  if (!email) return redirect(back, done);
  return redirect(next, [...done, playerCookie(await signPlayerSession(email, secret), COOKIE_SECURE)]);
};

/** « C'est bien moi » : l'adresse confirmée ouvre la session. L'origine est vérifiée par le middleware. */
export const POST: APIRoute = async ({ url, request, locals }) => {
  const next = safeNext(url.searchParams.get('next'));
  const secret = sessionSecret(resolveEnv<Record<string, any>>(locals));
  const token = readCookie(request.headers.get('cookie'), CONFIRM_COOKIE);
  const email = secret && token ? await verifyConfirm(token, secret) : null;
  const done = [clearConfirmCookie(COOKIE_SECURE)];
  if (!email) return redirect(`/connexion?next=${encodeURIComponent(next)}`, done);
  return redirect(next, [...done, playerCookie(await signPlayerSession(email, secret), COOKIE_SECURE)]);
};
