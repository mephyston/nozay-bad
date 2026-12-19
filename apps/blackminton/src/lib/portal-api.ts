import { createApiClient } from '@nba/api-client';
import type { PublicEvening } from '@nba/blackminton-api';

/** La prochaine soirée, ou `null` : aucune n'est annoncée, ou l'API ne répond pas. */
export async function nextEvening(env: Record<string, any>): Promise<PublicEvening | null> {
  const api = createApiClient(env as any, { caller: 'blackminton' });
  const res = await api.fetch('http://localhost/blackminton/portal/evening');
  if (!res.ok) return null;
  const { data } = (await res.json()) as { data: PublicEvening | null };
  return data;
}
