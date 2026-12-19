import { SignJWT, jwtVerify } from 'jose';

/**
 * Entre l'envoi du code et sa saisie, un cookie signé lie la saisie à l'adresse : le
 * navigateur ne choisit pas l'adresse au moment de vérifier le code.
 */
const PENDING_TTL_SECONDS = 600;

const key = (secret: string) => new TextEncoder().encode(secret);

export async function signPending(email: string, secret: string): Promise<string> {
  return new SignJWT({ e: email, k: 'pending' })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime(`${PENDING_TTL_SECONDS}s`)
    .sign(key(secret));
}

export async function verifyPending(token: string, secret: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ['HS256'] });
    return payload.k === 'pending' && typeof payload.e === 'string' ? payload.e : null;
  } catch {
    return null;
  }
}

/** Cookie de session : `HttpOnly`, `SameSite=Lax`, `Secure` hors développement. */
export function httpOnlyCookie(name: string, value: string, maxAge: number, secure: boolean): string {
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

export const pendingCookie = (name: string, token: string, secure: boolean) =>
  httpOnlyCookie(name, token, PENDING_TTL_SECONDS, secure);

export function readCookie(header: string | null, name: string): string | null {
  const match = header?.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? match[1] : null;
}
