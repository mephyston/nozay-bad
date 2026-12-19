import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Le relais de la soirée blackminton : lecture des réglages d'une soirée désignée par
 * son rendez-vous, écriture réservée au droit d'organiser, catégories comptables
 * seulement pour qui peut les lire.
 */

let appels: { url: string; init?: RequestInit }[] = [];

vi.mock('../../../../lib/api', () => ({
  createAdminApiClient: () => ({
    fetch: (url: string, init?: RequestInit) => {
      appels.push({ url, init });
      const data = url.includes('/accounting/categories')
        // Forme réelle de GET /accounting/categories : pas de type, un compte de recette ou non.
        ? [
            { id: 3, adminLabel: 'Blackminton', receiptAccountClassId: 1, expenseAccountClassId: null, active: true },
            { id: 4, adminLabel: 'Volants', receiptAccountClassId: null, expenseAccountClassId: 6, active: true },
            { id: 5, adminLabel: 'Ancienne soirée', receiptAccountClassId: 1, expenseAccountClassId: null, active: false }
          ]
        : { id: 1, eventId: 12 };
      return Promise.resolve(new Response(JSON.stringify({ success: true, data }), { status: 200 }));
    }
  })
}));

const { GET, POST } = await import('./[screen]');

const ORGA = ['blackminton:evenings:read', 'blackminton:evenings:write'];
const locals = (permissions: string[]) => ({ user: { email: 'x@nozaybad.fr', permissions } });

const lire = (query: string, permissions = ORGA) =>
  GET({
    params: { screen: 'evening' },
    locals: locals(permissions),
    request: new Request(`https://admin.nozaybad.fr/admin/api/blackminton/evening${query}`)
  } as never);

const ecrire = (body: unknown, permissions = ORGA) =>
  POST({
    params: { screen: 'evening' },
    locals: locals(permissions),
    request: new Request('https://admin.nozaybad.fr/admin/api/blackminton/evening', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    })
  } as never);

describe('relais de la soirée blackminton', () => {
  beforeEach(() => {
    appels = [];
  });

  it('lit la soirée du rendez-vous désigné', async () => {
    const res = await lire('?event=12');
    expect(res.status).toBe(200);
    expect(appels.map((a) => a.url)).toEqual(['http://localhost/blackminton/events/12/evening']);
    const body = (await res.json()) as any;
    expect(body.data.canWrite).toBe(true);
    expect(body.data.categories).toEqual([]);
  });

  it('ne fournit que les catégories de recette, à qui peut les lire', async () => {
    const res = await lire('?event=12', [...ORGA, 'accounting:config:read']);
    expect(((await res.json()) as any).data.categories).toEqual([{ id: 3, name: 'Blackminton' }]);
  });

  it('refuse un identifiant de rendez-vous mal formé', async () => {
    expect((await lire('?event=abc')).status).toBe(400);
    expect(appels).toEqual([]);
  });

  it('refuse la lecture sans le droit', async () => {
    expect((await lire('?event=12', [])).status).toBe(403);
  });

  it("ne transmet que les réglages connus à l'API", async () => {
    const res = await ecrire({ action: 'settings', eventId: 12, bothPriceCents: 900, closedAt: 1 });
    expect(res.status).toBe(200);
    expect(appels[0].url).toBe('http://localhost/blackminton/events/12/evening');
    expect(appels[0].init?.method).toBe('PUT');
    expect(JSON.parse(String(appels[0].init?.body))).toEqual({ bothPriceCents: 900 });
  });

  it("refuse l'écriture à qui ne fait que consulter", async () => {
    expect((await ecrire({ action: 'settings', eventId: 12, bothPriceCents: 900 }, ['blackminton:evenings:read'])).status).toBe(403);
  });
});
