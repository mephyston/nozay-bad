import { httpOnlyCookie } from '@nba/otp';

/**
 * L'entrée des adhérents par leur espace (RF-BLK-002), comme une connexion unique : le portail
 * renvoie vers l'espace adhérent, qui revient avec un passe à usage unique si l'adhérent y est
 * connecté. Le portail démarre toujours l'échange et pose un jeton d'état dans un cookie : il
 * n'accepte au retour qu'un passe accompagné de ce jeton. Un lien de passe fabriqué ailleurs,
 * pour connecter quelqu'un sous l'adresse d'un autre, est donc refusé.
 */
export const STATE_COOKIE = 'nba_blackminton_sso';
const STATE_TTL_SECONDS = 600;
/** L'aller-retour transparent n'est tenté qu'une fois par heure : un externe n'y repasse pas sans cesse. */
export const TRIED_COOKIE = 'nba_blackminton_sso_tried';
const TRIED_TTL_SECONDS = 3600;

export const STATE_PATTERN = /^[A-Za-z0-9_-]{32,64}$/;

export function newState(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Un chemin du portail, jamais une autre origine : « /inscription », pas « //ailleurs.fr ». */
export function safeNext(next: string | null | undefined): string {
  return next && /^\/(?!\/)[A-Za-z0-9/_?=&%.-]*$/.test(next) && !next.startsWith('/connexion') ? next : '/inscription';
}

/** L'aller vers l'espace adhérent. `silent` : sans session là-bas, on revient sans rien demander. */
export function storefrontPassUrl(storefront: string, state: string, next: string, silent: boolean): string {
  const url = new URL('/passage-blackminton', storefront);
  url.searchParams.set('state', state);
  url.searchParams.set('next', next);
  if (silent) url.searchParams.set('silent', '1');
  return url.toString();
}

/** Deux jetons comparés sans fuite de durée. */
export function sameState(a: string | null, b: string | null): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const stateCookie = (state: string, secure: boolean) => httpOnlyCookie(STATE_COOKIE, state, STATE_TTL_SECONDS, secure);
export const clearStateCookie = (secure: boolean) => httpOnlyCookie(STATE_COOKIE, '', 0, secure);
export const triedCookie = (secure: boolean) => httpOnlyCookie(TRIED_COOKIE, '1', TRIED_TTL_SECONDS, secure);
