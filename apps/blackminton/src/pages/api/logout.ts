import type { APIRoute } from 'astro';
import { COOKIE_SECURE } from '../../lib/http';
import { clearPlayerCookie } from '../../lib/session';

export const POST: APIRoute = async () =>
  new Response(null, { status: 303, headers: { Location: '/', 'Set-Cookie': clearPlayerCookie(COOKIE_SECURE) } });
