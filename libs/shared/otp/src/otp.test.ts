// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { checkCode, generateCode, isLimited, readCookie, signPending, storeCode, verifyPending } from './index';

function memoryKv() {
  const data = new Map<string, string>();
  return {
    get: async (k: string) => data.get(k) ?? null,
    put: async (k: string, v: string) => void data.set(k, v),
    delete: async (k: string) => void data.delete(k)
  };
}

describe('code de vérification', () => {
  it('génère 6 chiffres', () => {
    expect(generateCode()).toMatch(/^\d{6}$/);
  });

  it('accepte le bon code une seule fois', async () => {
    const kv = memoryKv();
    await storeCode(kv, 'buvette', 'a@example.org', '123456');
    expect(await checkCode(kv, 'buvette', 'a@example.org', '123456')).toBe('ok');
    expect(await checkCode(kv, 'buvette', 'a@example.org', '123456')).toBe('expired');
  });

  it('se verrouille après 5 essais', async () => {
    const kv = memoryKv();
    await storeCode(kv, 'buvette', 'a@example.org', '123456');
    for (let i = 0; i < 4; i++) expect(await checkCode(kv, 'buvette', 'a@example.org', '000000')).toBe('invalid');
    expect(await checkCode(kv, 'buvette', 'a@example.org', '000000')).toBe('locked');
    expect(await checkCode(kv, 'buvette', 'a@example.org', '123456')).toBe('expired');
  });

  it('borne les envois', async () => {
    const kv = memoryKv();
    expect(await isLimited(kv, 'k', 2, 600)).toBe(false);
    expect(await isLimited(kv, 'k', 2, 600)).toBe(false);
    expect(await isLimited(kv, 'k', 2, 600)).toBe(true);
  });

  it("ne mélange pas les codes de deux apps", async () => {
    const kv = memoryKv();
    await storeCode(kv, 'buvette', 'a@example.org', '123456');
    expect(await checkCode(kv, 'blackminton', 'a@example.org', '123456')).toBe('expired');
    expect(await checkCode(kv, 'buvette', 'a@example.org', '123456')).toBe('ok');
  });
});

describe('cookie de saisie du code', () => {
  it("lie la saisie à l'adresse", async () => {
    const pending = await signPending('a@example.org', 'secret');
    expect(await verifyPending(pending, 'secret')).toBe('a@example.org');
    expect(await verifyPending(pending, 'autre')).toBeNull();
  });

  it("lit un cookie parmi d'autres", () => {
    expect(readCookie('a=1; nba_carte=xyz; b=2', 'nba_carte')).toBe('xyz');
    expect(readCookie('a=1', 'nba_carte')).toBeNull();
  });
});
