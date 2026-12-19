import { Type } from '@sinclair/typebox';

/** Le refus commun des validateurs TypeBox du domaine : 400 et la liste des champs fautifs. */
export function refuseInvalid(result: { success: boolean; errors?: unknown }, c: any) {
  if (result.success) return undefined;
  const errors = [...((result.errors as Iterable<any>) ?? [])];
  const detail = errors
    .map((e) => `${e.path || e.instancePath?.replace(/^\//, '') || 'champ'}: ${e.message}`)
    .join(', ');
  return c.json({ success: false, error: `Validation failed: ${detail}` }, 400);
}

export const eventIdParam = Type.Object({ eventId: Type.String({ pattern: '^[0-9]+$' }) });
