/**
 * Les écrans de l'organisateur écrivent par le relais de leur application, qui reçoit
 * `{ action, eventId, ... }` et choisit la route de l'API.
 */
export async function relayWrite<T = unknown>(endpoint: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const payload = (await response.json().catch(() => null)) as { success?: boolean; error?: string; data?: unknown } | null;
  if (!response.ok || !payload?.success) throw new Error(payload?.error ?? "L'opération a échoué.");
  return payload.data as T;
}
