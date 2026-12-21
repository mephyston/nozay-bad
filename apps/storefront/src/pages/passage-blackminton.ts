import type { APIRoute } from 'astro';
import { createApiClient } from '@nba/api-client';
import { resolveEnv } from '../lib/request-context';

const BLACKMINTON_URL = import.meta.env.PUBLIC_BLACKMINTON_URL;
const STATE = /^[A-Za-z0-9_-]{32,64}$/;
/** Le portail revérifie ce chemin ; ici, on refuse seulement de relayer n'importe quoi. */
const NEXT = /^\/(?!\/)[A-Za-z0-9/_?=&%.-]{0,200}$/;

function redirect(location: string): Response {
  return new Response(null, { status: 302, headers: { Location: location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
}

/**
 * Le passage d'un adhérent vers le portail blackminton (RF-BLK-002), comme une connexion
 * unique : l'adresse de la session ouvre le portail sans second code.
 *
 * - Avec `state`, le portail a démarré l'échange : on revient avec un passe, ou, sans session
 *   et en mode `silent`, les mains vides : le portail demandera son code.
 * - Sans `state`, l'adhérent part de son espace (bouton de l'agenda). C'est l'entrée de
 *   l'iPhone, où l'application installée ne partage pas ses cookies avec Safari : le portail
 *   fera confirmer l'adresse d'un geste.
 *
 * On ne renvoie jamais ailleurs qu'au portail, dont l'adresse est fixée au build.
 */
export const GET: APIRoute = async ({ url, locals }) => {
  const state = url.searchParams.get('state');
  const next = url.searchParams.get('next') ?? '/inscription';
  if ((state !== null && !STATE.test(state)) || !NEXT.test(next)) return new Response('Lien invalide.', { status: 400 });

  const back = new URL('/connexion/adherent', BLACKMINTON_URL);
  if (state) back.searchParams.set('state', state);
  back.searchParams.set('next', next);

  const session = (locals as any).session as { email: string } | undefined;
  if (!locals.club?.features.blackminton) return redirect(back.toString());
  if (!session) {
    if (state && url.searchParams.get('silent') === '1') return redirect(back.toString());
    return redirect(`/login?redirect=${encodeURIComponent(url.pathname + url.search)}`);
  }

  const res = await createApiClient(resolveEnv(locals) as never, { caller: 'storefront' }).fetch('http://localhost/blackminton/member-pass', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: session.email })
  });
  if (res.ok) back.searchParams.set('pass', ((await res.json()) as { data: { pass: string } }).data.pass);
  return redirect(back.toString());
};
