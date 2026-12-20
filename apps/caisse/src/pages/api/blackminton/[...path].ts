import type { APIRoute } from 'astro';
import { createApiClient } from '@nba/api-client';
import { json, resolveEnv } from '../../../lib/http';

/**
 * L'accueil de la soirée blackminton : relaie vers `/blackminton/…` sous l'identité du
 * bénévole connecté. Seules les routes qui nomment l'appelant `caisse` répondent
 * (route-permissions.ts) : les inscrits, l'encaissement en espèces et SumUp.
 */
const handler: APIRoute = async ({ params, request, locals, url }) => {
  const path = params.path ?? '';
  if (!/^[a-z0-9/-]+$/.test(path)) return json({ success: false, error: 'Chemin invalide.' }, 400);
  const body = request.method === 'GET' ? undefined : await request.text();
  const api = createApiClient(resolveEnv<any>(locals), { caller: 'caisse', userEmail: locals.email });
  const res = await api.fetch(`http://localhost/blackminton/${path}${url.search}`, {
    method: request.method,
    headers: { 'Content-Type': 'application/json' },
    body
  });
  return new Response(await res.text(), { status: res.status, headers: { 'Content-Type': 'application/json' } });
};

export const GET = handler;
export const POST = handler;
