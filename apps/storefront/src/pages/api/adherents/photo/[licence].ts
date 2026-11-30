import type { APIRoute } from 'astro';
import { createApiClient } from '@nba/api-client';
import { resolveEnv, json } from '../../../../lib/request-context';

/**
 * Sert le portrait d'un adhérent, session obligatoire.
 *
 * **Sous `/api/` volontairement.** Le middleware laisse passer sans session toute URL
 * qui ressemble à un fichier statique (`.webp`, `.png`…) — sauf sous `/api/`. Une route
 * nommée `[licence].webp.ts` servirait donc les portraits du club à qui les demande, et
 * ruinerait la raison d'être du préfixe R2 privé.
 *
 * Deux régimes de cache, selon l'adresse :
 * - avec `?v=<photoUpdatedAt>` (fiche, équipes) : un an, `immutable`. Un portrait
 *   remplacé change d'URL, il n'y a rien à invalider ;
 * - sans version (l'avatar du menu de l'en-tête, la session ne connaissant pas la date
 *   du portrait) : `no-cache`, revalidé à chaque page par l'`ETag`, et 304 sans octets
 *   s'il n'a pas changé. Mis en cache un an lui aussi, cet avatar gardait l'ancienne
 *   photo après un changement fait depuis la fiche ou par le bureau, et ne ressemblait
 *   plus à celle de la fiche.
 */
export const GET: APIRoute = async ({ locals, params, url, request }) => {
  const session = (locals as any).session;
  if (!session?.activeMemberId) return json({ ok: false, error: 'Non authentifié.' }, 401);

  const licence = String(params.licence ?? '').replace(/\D/g, '');
  if (!licence) return json({ ok: false, error: 'Licence invalide.' }, 400);

  const size = url.searchParams.get('size') === '128' ? '128' : '512';
  const versioned = url.searchParams.has('v');
  const api = createApiClient(resolveEnv(locals));
  const res = await api.fetch(`http://localhost/members/${licence}/photo?size=${size}`);

  if (!res.ok) return json({ ok: false, error: 'Aucune photo.' }, res.status);

  const headers = new Headers({
    'Cache-Control': versioned ? 'private, max-age=31536000, immutable' : 'private, no-cache'
  });
  const etag = res.headers.get('ETag');
  if (etag) headers.set('ETag', etag);

  if (!versioned && etag && request.headers.get('If-None-Match') === etag) {
    await res.body?.cancel();
    return new Response(null, { status: 304, headers });
  }

  headers.set('Content-Type', res.headers.get('Content-Type') ?? 'image/webp');
  return new Response(res.body, { status: 200, headers });
};
