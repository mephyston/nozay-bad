/** Un geste du portail (modification, vœu du groupe) : lève le message du serveur en cas de refus. */
export async function act(eventId: number, action: string, payload: Record<string, unknown> = {}): Promise<unknown> {
  const res = await fetch('/api/action', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eventId, action, ...payload })
  });
  const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; data?: unknown } | null;
  if (!res.ok || !body?.ok) throw new Error(body?.error || 'Le serveur ne répond pas.');
  return body.data;
}

export const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Une erreur est survenue.');
