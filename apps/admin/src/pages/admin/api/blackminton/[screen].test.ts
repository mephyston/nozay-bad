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
        : url.includes('/accounting/payment-methods')
          ? [
            { id: 3, label: 'Espèces', kind: 'cash', active: true },
            { id: 12, label: 'CB SumUp', kind: 'card', active: true },
            { id: 4, label: 'Ancienne CB', kind: 'card', active: false },
            { id: 1, label: 'Virement', kind: 'transfer', active: true }
          ]
        : url.endsWith('/events/next')
          ? { eventId: 15 }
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

const ecrire = (body: unknown, permissions = ORGA, screen = 'evening') =>
  POST({
    params: { screen },
    locals: locals(permissions),
    request: new Request(`https://admin.nozaybad.fr/admin/api/blackminton/${screen}`, {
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
    const data = ((await res.json()) as any).data;
    expect(data.categories).toEqual([{ id: 3, name: 'Blackminton' }]);
    // La clôture ne propose que les espèces et les cartes encore actives.
    expect(data.paymentMethods).toEqual([{ id: 3, name: 'Espèces', kind: 'cash' }, { id: 12, name: 'CB SumUp', kind: 'card' }]);
  });

  it('clôture la soirée par son rendez-vous, avec le seul droit de clôture', async () => {
    // Organiser ne suffit pas : clôturer est un acte de trésorerie.
    expect((await ecrire({ action: 'close', eventId: 12 })).status).toBe(403);
    expect((await ecrire({ action: 'close', eventId: 12 }, [...ORGA, 'blackminton:evenings:close'])).status).toBe(200);
    expect(appels.at(-1)?.url).toBe('http://localhost/blackminton/events/12/close');
    expect(appels.at(-1)?.init?.method).toBe('POST');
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

  it("ouvre la prochaine soirée quand l'adresse n'en désigne aucune (entrée du menu)", async () => {
    const res = await lire('');
    expect(res.status).toBe(200);
    expect(appels.map((a) => a.url)).toEqual(['http://localhost/blackminton/events/next', 'http://localhost/blackminton/events/15/evening']);
  });

  describe('rôle Caissier·ère', () => {
    const CAISSIER = ['blackminton:evenings:read', 'blackminton:payments:write'];

    it("encaisse en espèces, quel que soit le mode envoyé : l'admin ne passe jamais par SumUp", async () => {
      const res = await ecrire({ action: 'pay', eventId: 12, playerIds: [4, 5], method: 'sumup' }, CAISSIER, 'registrations');
      expect(res.status).toBe(200);
      expect(appels[0].url).toBe('http://localhost/blackminton/events/12/payments');
      expect(JSON.parse(String(appels[0].init?.body))).toEqual({ playerIds: [4, 5], method: 'cash' });
    });

    it("n'offre pas et ne corrige aucun joueur", async () => {
      expect((await ecrire({ action: 'offer', eventId: 12, playerIds: [4] }, CAISSIER, 'registrations')).status).toBe(403);
      expect((await ecrire({ action: 'editPlayer', eventId: 12, playerId: 4, firstName: 'X' }, CAISSIER, 'registrations')).status).toBe(403);
      expect(appels).toEqual([]);
    });
  });
});
