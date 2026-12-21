import { createApiClient } from '@nba/api-client';
import type { MyRegistration, PublicEvening, RegisterPlayersInput, RegisterPlayersOutput, TournamentView } from '@nba/blackminton-api';

const client = (env: Record<string, any>) => createApiClient(env as any, { caller: 'blackminton' });

/** La prochaine soirée, ou `null` : aucune n'est annoncée, ou l'API ne répond pas. */
export async function nextEvening(env: Record<string, any>): Promise<PublicEvening | null> {
  const res = await client(env).fetch('http://localhost/blackminton/portal/evening');
  if (!res.ok) return null;
  const { data } = (await res.json()) as { data: PublicEvening | null };
  return data;
}

/** Le tournoi de la soirée, en lecture seule : des noms d'équipe, aucun joueur (RF-BLK-007). */
export async function tournament(env: Record<string, any>, eventId: number): Promise<TournamentView | null> {
  const res = await client(env).fetch(`http://localhost/blackminton/events/${eventId}/tournament`);
  if (!res.ok) return null;
  const { data } = (await res.json()) as { data: TournamentView };
  return data;
}

/** L'inscription de l'adresse vérifiée ; `null` si l'API ne répond pas. */
export async function myRegistration(env: Record<string, any>, eventId: number, email: string): Promise<MyRegistration | null> {
  const res = await post(env, '/blackminton/portal/registrations/mine', { eventId, email });
  return res.ok ? (res.data as MyRegistration) : null;
}

export const register = (env: Record<string, any>, input: RegisterPlayersInput) =>
  post(env, '/blackminton/portal/registrations', input) as Promise<ApiResult<RegisterPlayersOutput>>;

export const cancel = (env: Record<string, any>, eventId: number, email: string, playerId: number) =>
  post(env, `/blackminton/portal/registrations/${playerId}/cancel`, { eventId, email });

/** Les écritures du portail sur les équipes et les inscriptions, toujours au nom de l'adresse vérifiée. */
export const portalWrite = (env: Record<string, any>, method: 'POST' | 'PUT', path: string, body: Record<string, unknown>) =>
  send(env, method, path, body);

/** L'adresse d'un adhérent, contre le passe de son espace ; `null` si le passe ne vaut rien. */
export async function redeemPass(env: Record<string, any>, pass: string): Promise<string | null> {
  const res = await post(env, '/blackminton/portal/member-pass/redeem', { pass });
  return res.ok ? (res.data as { email: string }).email : null;
}

export type ApiResult<T = unknown> = { ok: true; data: T } | { ok: false; status: number; error: string };

const post = (env: Record<string, any>, path: string, body: unknown) => send(env, 'POST', path, body);

async function send(env: Record<string, any>, method: 'POST' | 'PUT', path: string, body: unknown): Promise<ApiResult> {
  const res = await client(env).fetch(`http://localhost${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const payload = (await res.json().catch(() => null)) as { data?: unknown; error?: string } | null;
  if (res.ok) return { ok: true, data: payload?.data };
  // Un refus métier (409, 400) a un message lisible ; une validation TypeBox, non.
  const lisible = payload?.error && !payload.error.startsWith('Validation failed') ? payload.error : 'Inscription refusée : vérifiez les informations saisies.';
  return { ok: false, status: res.status, error: res.status >= 500 ? 'Le serveur ne répond pas. Réessayez.' : lisible };
}
