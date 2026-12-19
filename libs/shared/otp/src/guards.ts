import type { Kv } from './code';

/** Compteur à fenêtre fixe. KV n'est pas atomique : une borne de confort, pas une garantie. */
export async function isLimited(kv: Kv, key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const count = Number((await kv.get(key)) ?? 0);
  if (count >= limit) return true;
  await kv.put(key, String(count + 1), { expirationTtl: Math.max(60, windowSeconds) });
  return false;
}

/** Une page d'envoi ouverte à toute adresse se borne par Turnstile : sans secret, rien ne passe. */
export async function verifyTurnstile(secret: string | undefined, token: string, ip: string): Promise<boolean> {
  if (!secret || !token) return false;
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret, response: token, remoteip: ip })
  });
  const payload = (await res.json().catch(() => null)) as { success?: boolean } | null;
  return payload?.success === true;
}
