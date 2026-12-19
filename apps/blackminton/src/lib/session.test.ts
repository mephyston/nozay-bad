// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { signPending, signPlayerSession, verifyPlayerSession } from './session';

describe('session du joueur', () => {
  it('relit une adresse signée, et refuse une autre clé', async () => {
    const token = await signPlayerSession('a@example.org', 'secret');
    expect(await verifyPlayerSession(token, 'secret')).toEqual({ email: 'a@example.org' });
    expect(await verifyPlayerSession(token, 'autre')).toBeNull();
  });

  it('un cookie de code ne passe pas pour une session', async () => {
    expect(await verifyPlayerSession(await signPending('a@example.org', 'secret'), 'secret')).toBeNull();
  });
});
