import { SignJWT, jwtVerify } from 'jose';
import { httpOnlyCookie, pendingCookie as pendingCookieNamed } from '@nba/otp';

export { readCookie, signPending, verifyPending } from '@nba/otp';

/**
 * La session du joueur : une adresse vérifiée par code, rien d'autre. 30 jours couvrent
 * l'ouverture des inscriptions jusqu'à la soirée. C'est l'API qui dit ce que cette
 * adresse peut voir ou changer : le cookie ne porte ni inscription ni équipe.
 */
export const PLAYER_COOKIE = 'nba_blackminton';
const PLAYER_TTL_SECONDS = 30 * 24 * 3600;
export const PENDING_COOKIE = 'nba_blackminton_code';

const key = (secret: string) => new TextEncoder().encode(secret);

export async function signPlayerSession(email: string, secret: string): Promise<string> {
  return new SignJWT({ e: email, k: 'player' })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime(`${PLAYER_TTL_SECONDS}s`)
    .sign(key(secret));
}

export async function verifyPlayerSession(token: string, secret: string): Promise<{ email: string } | null> {
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ['HS256'] });
    return payload.k === 'player' && typeof payload.e === 'string' ? { email: payload.e } : null;
  } catch {
    return null;
  }
}

/**
 * Un passe arrivé de l'espace adhérent sans jeton d'état (RF-BLK-002) : l'adresse attend que la
 * personne confirme que c'est bien la sienne. Sans ce geste, un lien de passe forgé connecterait
 * quelqu'un sous l'adresse d'un autre.
 */
export const CONFIRM_COOKIE = 'nba_blackminton_confirm';
const CONFIRM_TTL_SECONDS = 300;

export async function signConfirm(email: string, secret: string): Promise<string> {
  return new SignJWT({ e: email, k: 'member-confirm' }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime(`${CONFIRM_TTL_SECONDS}s`).sign(key(secret));
}

export async function verifyConfirm(token: string, secret: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ['HS256'] });
    return payload.k === 'member-confirm' && typeof payload.e === 'string' ? payload.e : null;
  } catch {
    return null;
  }
}

export const confirmCookie = (token: string, secure: boolean) => httpOnlyCookie(CONFIRM_COOKIE, token, CONFIRM_TTL_SECONDS, secure);
export const clearConfirmCookie = (secure: boolean) => httpOnlyCookie(CONFIRM_COOKIE, '', 0, secure);

export const playerCookie = (token: string, secure: boolean) => httpOnlyCookie(PLAYER_COOKIE, token, PLAYER_TTL_SECONDS, secure);
export const clearPlayerCookie = (secure: boolean) => httpOnlyCookie(PLAYER_COOKIE, '', 0, secure);
export const pendingCookie = (token: string, secure: boolean) => pendingCookieNamed(PENDING_COOKIE, token, secure);
export const clearPendingCookie = (secure: boolean) => httpOnlyCookie(PENDING_COOKIE, '', 0, secure);
