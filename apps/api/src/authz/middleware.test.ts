import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import type { Db } from '@nba/db';
import { app } from '../index';
import { clearActorCache } from './actor';
import { forgetIsolateFeatures } from '../club-features';
import { seedTestUser } from './test-identity';

const KEY = 'secret123';

describe("autorisation de l'API", () => {
  let db: Db;
  let env: Record<string, unknown>;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    env = { DB: setup.mockD1, INTERNAL_API_KEY: KEY };
    clearActorCache();
  });

  function callAs(
    identity: Record<string, string>,
    path: string,
    init: RequestInit = {},
    envOverride: Record<string, unknown> = {}
  ) {
    return app.request(
      `http://localhost${path}`,
      { ...init, headers: { 'x-api-key': KEY, ...identity, ...(init.headers as any) } },
      { ...env, ...envOverride }
    );
  }

  async function setupFeatureOn() {
    await (env.DB as D1Database).prepare("UPDATE club_features SET enabled = 1 WHERE feature = 'blackminton'").run();
    forgetIsolateFeatures();
  }

  const asAdmin = (email: string) => ({ 'x-caller': 'admin', 'x-user-email': email });
  const asStorefront = { 'x-caller': 'storefront' };

  describe('Workers dédiés de la buvette', () => {
    const asCaisse = { 'x-caller': 'caisse', 'x-user-email': 'benevole@example.org' };
    const asBuvette = { 'x-caller': 'buvette' };

    it('la caisse atteint ses routes, sans compte d\'administration', async () => {
      expect((await callAs(asCaisse, '/buvette/items')).status).toBe(200);
      expect((await callAs(asCaisse, '/buvette/sessions/current')).status).toBe(200);
    });

    it('la caisse n\'atteint ni les routes de l\'app des clients, ni le reste de l\'API', async () => {
      expect((await callAs(asCaisse, '/buvette/cards/open', { method: 'POST', body: '{}' })).status).toBe(403);
      expect((await callAs(asCaisse, '/buvette/items', { method: 'POST', body: '{}' })).status).toBe(403);
      expect((await callAs(asCaisse, '/members')).status).toBe(403);
    });

    it('la caisse ne peut ni ouvrir ni clôturer une session', async () => {
      expect((await callAs(asCaisse, '/buvette/sessions', { method: 'POST', body: '{}' })).status).toBe(403);
      expect((await callAs(asCaisse, '/buvette/sessions/1/close', { method: 'POST', body: '{}' })).status).toBe(403);
      expect((await callAs(asCaisse, '/buvette/sessions/current/sales')).status).toBe(200);
    });

    it('l\'app des clients n\'atteint aucune route de la caisse', async () => {
      expect((await callAs(asBuvette, '/buvette/sessions/current')).status).toBe(403);
      expect((await callAs(asBuvette, '/buvette/sales', { method: 'POST', body: '{}' })).status).toBe(403);
      expect((await callAs(asBuvette, '/members')).status).toBe(403);
    });

    it('le storefront et le site n\'atteignent aucune route de la buvette', async () => {
      expect((await callAs(asStorefront, '/buvette/items')).status).toBe(403);
      expect((await callAs({ 'x-caller': 'website' }, '/buvette/cards/open', { method: 'POST', body: '{}' })).status).toBe(403);
    });
  });

  describe('Worker du portail blackminton', () => {
    const asPortal = { 'x-caller': 'blackminton' };

    beforeEach(async () => {
      // Livrée éteinte par sa migration : on l'allume pour atteindre l'autorisation.
      await setupFeatureOn();
    });

    it('le portail lit la prochaine soirée, sans compte', async () => {
      expect((await callAs(asPortal, '/blackminton/portal/evening')).status).toBe(200);
    });

    it("le portail n'atteint ni les réglages de la soirée, ni le reste de l'API", async () => {
      expect((await callAs(asPortal, '/blackminton/events/1/evening')).status).toBe(403);
      expect((await callAs(asPortal, '/blackminton/events/1/registrations')).status).toBe(403);
      // La caisse tient l'accueil : elle lit les inscrits, mais ni les réglages ni l'offre.
      expect((await callAs({ 'x-caller': 'caisse', 'x-user-email': 'benevole@example.org' }, '/blackminton/events/1/registrations')).status).not.toBe(403);
      expect((await callAs({ 'x-caller': 'caisse', 'x-user-email': 'benevole@example.org' }, '/blackminton/events/1/evening')).status).toBe(403);
      expect((await callAs({ 'x-caller': 'caisse', 'x-user-email': 'benevole@example.org' }, '/blackminton/events/1/offers', { method: 'POST' })).status).toBe(403);
      expect((await callAs(asPortal, '/members')).status).toBe(403);
      expect((await callAs(asPortal, '/buvette/items')).status).toBe(403);
    });

    it("ni la caisse ni la buvette n'atteignent le portail", async () => {
      expect((await callAs({ 'x-caller': 'caisse', 'x-user-email': 'benevole@example.org' }, '/blackminton/portal/evening')).status).toBe(403);
      expect((await callAs({ 'x-caller': 'buvette' }, '/blackminton/portal/evening')).status).toBe(403);
    });

    it("l'espace adhérent lit la soirée publique pour son agenda, sans pouvoir y inscrire", async () => {
      expect((await callAs(asStorefront, '/blackminton/portal/evening')).status).not.toBe(403);
      expect((await callAs(asStorefront, '/blackminton/portal/registrations', { method: 'POST' })).status).toBe(403);
    });
  });

  describe('appelant storefront', () => {
    it('accède aux routes marquées « service »', async () => {
      expect((await callAs(asStorefront, '/accounting/seasons')).status).toBe(200);
      expect((await callAs(asStorefront, '/shop/products')).status).toBe(200);
    });

    it('est refusé sur les routes réservées à l’administration', async () => {
      const res = await callAs(asStorefront, '/accounting/transactions/1', { method: 'DELETE' });
      expect(res.status).toBe(403);
    });

    it("ne peut pas lister les comptes d'administration", async () => {
      expect((await callAs(asStorefront, '/iam/users')).status).toBe(403);
    });

    it("ne peut pas résoudre une identité d'administration", async () => {
      const res = await callAs(
        { ...asStorefront, 'x-user-email': 'boss@nozaybad.fr' },
        '/iam/me'
      );
      expect(res.status).toBe(403);
    });
  });

  describe('appelant admin', () => {
    it('refuse un compte inconnu', async () => {
      // 403 et non 401 : le transport est authentifié, c'est le compte qui manque.
      const res = await callAs(asAdmin('fantome@nozaybad.fr'), '/members');
      expect(res.status).toBe(403);
    });

    it("échoue bruyamment si aucune identité n'est affirmée", async () => {
      const res = await callAs({ 'x-caller': 'admin' }, '/members');
      expect(res.status).toBe(401);
    });

    it('refuse un appelant inconnu', async () => {
      const res = await callAs({ 'x-caller': 'autre' }, '/members');
      expect(res.status).toBe(403);
    });

    it("refuse quand l'en-tête d'appelant est absent", async () => {
      const res = await callAs({}, '/members');
      expect(res.status).toBe(403);
    });
  });

  describe('droits par rôle', () => {
    it('refuse tout à un membre sans droit métier', async () => {
      await seedTestUser(db, 'membre@nozaybad.fr', ['membre']);
      expect((await callAs(asAdmin('membre@nozaybad.fr'), '/members')).status).toBe(403);
      expect((await callAs(asAdmin('membre@nozaybad.fr'), '/accounting/ledger-entries')).status).toBe(403);
    });

    it('laisse un membre consulter son tableau de bord', async () => {
      await seedTestUser(db, 'membre@nozaybad.fr', ['membre']);
      // Le code métier exact dépend des données ; seul compte ici l'absence de refus.
      expect((await callAs(asAdmin('membre@nozaybad.fr'), '/dashboard/overview')).status).not.toBe(403);
    });

    it('ouvre les adhérents à la secrétaire, mais pas le grand livre en écriture', async () => {
      await seedTestUser(db, 'secretaire@nozaybad.fr', ['secretaire']);
      expect((await callAs(asAdmin('secretaire@nozaybad.fr'), '/members')).status).toBe(200);

      const write = await callAs(asAdmin('secretaire@nozaybad.fr'), '/accounting/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      expect(write.status).toBe(403);
    });

    it('ouvre le grand livre en écriture au trésorier', async () => {
      await seedTestUser(db, 'tresorier@nozaybad.fr', ['tresorier']);
      const write = await callAs(asAdmin('tresorier@nozaybad.fr'), '/accounting/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      // Refusé par la validation du corps, donc l'autorisation a bien laissé passer.
      expect(write.status).not.toBe(403);
    });

    it("refuse l'écriture comptable à la présidence (séparation des tâches)", async () => {
      await seedTestUser(db, 'president@nozaybad.fr', ['president']);
      expect((await callAs(asAdmin('president@nozaybad.fr'), '/accounting/ledger-entries')).status).not.toBe(403);

      const del = await callAs(asAdmin('president@nozaybad.fr'), '/accounting/ledger-entries/1', {
        method: 'DELETE'
      });
      expect(del.status).toBe(403);
    });

    it('réserve la gestion des comptes aux rôles qui la portent', async () => {
      await seedTestUser(db, 'tresorier@nozaybad.fr', ['tresorier']);
      await seedTestUser(db, 'president@nozaybad.fr', ['president']);
      expect((await callAs(asAdmin('tresorier@nozaybad.fr'), '/iam/users')).status).toBe(403);
      expect((await callAs(asAdmin('president@nozaybad.fr'), '/iam/users')).status).toBe(200);
    });
  });

  describe('/iam/me et les comptes inconnus', () => {
    // Le refus par défaut d'un acteur inconnu est juste partout ailleurs, mais il
    // rendait cette route inatteignable — donc le bootstrap du premier
    // administrateur impossible et l'application verrouillée sur une base vierge.
    it('crée le premier administrateur sur une base vierge', async () => {
      const res = await callAs(asAdmin('fondateur@nozaybad.fr'), '/iam/me');
      const body = (await res.json()) as any;

      expect(res.status).toBe(200);
      expect(body.data.roles).toEqual(['super_admin']);
    });

    it("répond « compte non configuré » plutôt qu'un refus brut", async () => {
      await seedTestUser(db, 'connu@nozaybad.fr', ['membre']);

      const res = await callAs(asAdmin('intrus@nozaybad.fr'), '/iam/me');
      const body = (await res.json()) as any;

      expect(res.status).toBe(200);
      expect(body.data).toBeNull();
    });

    it("n'exempte aucune autre route de l'existence du compte", async () => {
      await seedTestUser(db, 'connu@nozaybad.fr', ['membre']);
      expect((await callAs(asAdmin('intrus@nozaybad.fr'), '/members')).status).toBe(403);
      expect((await callAs(asAdmin('intrus@nozaybad.fr'), '/iam/users')).status).toBe(403);
      expect((await callAs(asAdmin('intrus@nozaybad.fr'), '/dashboard/overview')).status).toBe(403);
    });

    it("reste fermée au storefront malgré l'exemption", async () => {
      expect((await callAs(asStorefront, '/iam/me')).status).toBe(403);
    });
  });

  describe('routes non déclarées', () => {
    it('répond 403 et non 404, ce qui prouve l’ordre du refus par défaut', async () => {
      await seedTestUser(db, 'boss@nozaybad.fr', ['super_admin']);
      const res = await callAs(asAdmin('boss@nozaybad.fr'), '/accounting/route-inexistante');
      expect(res.status).toBe(403);
    });
  });

  describe('en-têtes forgés', () => {
    it("n'accorde rien via l'ancien en-tête x-user-permissions", async () => {
      await seedTestUser(db, 'membre@nozaybad.fr', ['membre']);
      const res = await callAs(asAdmin('membre@nozaybad.fr'), '/members', {
        headers: { 'x-user-permissions': '*,members:*,members:members:read' }
      });
      expect(res.status).toBe(403);
    });

    it("n'accorde rien via un rôle inconnu rangé en base", async () => {
      await seedTestUser(db, 'bizarre@nozaybad.fr', ['dieu']);
      expect((await callAs(asAdmin('bizarre@nozaybad.fr'), '/members')).status).toBe(403);
    });
  });

  describe('mode « log »', () => {
    it('journalise sans refuser', async () => {
      await seedTestUser(db, 'membre@nozaybad.fr', ['membre']);
      const res = await callAs(asAdmin('membre@nozaybad.fr'), '/members', {}, { RBAC_ENFORCE: 'log' });
      expect(res.status).toBe(200);
    });

    it("applique les refus dès que la variable n'est pas « log »", async () => {
      await seedTestUser(db, 'membre@nozaybad.fr', ['membre']);
      const res = await callAs(asAdmin('membre@nozaybad.fr'), '/members', {}, { RBAC_ENFORCE: '' });
      expect(res.status).toBe(403);
    });
  });

  describe('cache de résolution', () => {
    it("ne relit pas la base à chaque requête pour la même adresse", async () => {
      await seedTestUser(db, 'boss@nozaybad.fr', ['super_admin']);

      await callAs(asAdmin('boss@nozaybad.fr'), '/members');
      // Retrait des droits en base : le cache doit encore servir l'acteur précédent.
      await db.run('DELETE FROM admin_user_roles' as never);
      const cached = await callAs(asAdmin('boss@nozaybad.fr'), '/members');
      expect(cached.status).toBe(200);

      clearActorCache();
      const fresh = await callAs(asAdmin('boss@nozaybad.fr'), '/members');
      expect(fresh.status).toBe(403);
    });
  });

  describe('/health', () => {
    it("reste joignable sans identité (sonde de disponibilité)", async () => {
      const res = await app.request('http://localhost/health', {}, env);
      expect(res.status).toBe(200);
    });
  });
});
