import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import OrdersManager from './OrdersManager.svelte';

vi.mock('@nba/ui', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    uiConfirm: vi.fn().mockResolvedValue(true)
  };
});

/**
 * Les deux voies d'accès aux actions d'une commande, désignées chacune sans ambiguïté.
 *
 * Elles partent de la même déclaration (`actionsDeCommande`) mais se rendent
 * différemment : le tableau de bureau en fait un menu, la liste au doigt les révèle
 * sous la ligne. Les sonder séparément est ce qui garantit qu'aucune des deux ne
 * perde une action en route — c'est exactement ce qui était arrivé aux cartes
 * mobiles, qui ignoraient l'annulation d'encaissement que le menu offrait.
 */

/**
 * Ouvre le menu d'actions de la première ligne du tableau. À n'appeler qu'une fois par
 * montage : le déclencheur est une bascule, un second clic refermerait le menu.
 *
 * Le `aria-haspopup` vaut « menu » et non « true » : il vient de bits-ui depuis que le
 * déclencheur est celui du design system, et non plus un bouton écrit à la main.
 */
function openActions(target: HTMLElement): void {
  const trigger = target.querySelector('tbody button[aria-haspopup="menu"]') as HTMLButtonElement;
  expect(trigger, 'aucun menu de ligne dans le tableau').not.toBeNull();
  trigger.click();
  flushSync();
}

/** Un item du menu de ligne ouvert, ou tout autre bouton nommé du rendu. */
function actionButton(target: HTMLElement, label: string): HTMLButtonElement {
  const button = Array.from(target.querySelectorAll('button')).find(
    (b) => b.textContent?.includes(label)
  ) as HTMLButtonElement;
  expect(button, `bouton « ${label} » absent`).not.toBeUndefined();
  return button;
}

/** L'action révélée par un balayage, sur la ligne de rang `rang` de la liste au doigt. */
function actionDeBalayage(target: HTMLElement, label: string, rang = 0): HTMLButtonElement {
  const pistes = Array.from(target.querySelectorAll('[data-swipe-track]'));
  expect(pistes.length, 'aucune piste de balayage dans la liste').toBeGreaterThan(rang);
  const button = Array.from(pistes[rang].querySelectorAll('button')).find(
    (b) => b.textContent?.includes(label)
  ) as HTMLButtonElement;
  expect(button, `action de balayage « ${label} » absente`).not.toBeUndefined();
  return button;
}

/** Les libellés révélés par un balayage, dans l'ordre du DOM — donc de la déclaration. */
function libellesDeBalayage(target: HTMLElement, rang = 0): string[] {
  const pistes = Array.from(target.querySelectorAll('[data-swipe-track]'));
  if (pistes.length <= rang) return [];
  return Array.from(pistes[rang].querySelectorAll('button')).map((b) => (b.textContent || '').trim());
}

describe('OrdersManager Component', () => {
  const seasons = [
    { id: '25-26', name: 'Saison 2025-2026', active: true },
    { id: '24-25', name: 'Saison 2024-2025', active: false }
  ];

  const orders = [
    {
      order: {
        id: 1,
        seasonId: '25-26',
        memberId: 10,
        productId: 100,
        quantity: 2,
        totalAmount: 5000, // 50.00 €
        paymentMethod: 'virement',
        paymentMethodLabel: 'Virement',
        status: 'created' as const,
        awaitingPaymentSince: null,
        ledgerEntryId: null,
        createdAt: '2026-07-13T10:00:00.000Z'
      },
      member: {
        id: 10,
        firstName: 'Jean',
        lastName: 'Dupont',
        licence: '123456',
        gender: 'M' as const
      },
      product: {
        id: 100,
        name: 'Yonex BG65 String',
        price: 2500,
        stock: 5,
        active: true,
        category: 'string'
      }
    },
    {
      order: {
        id: 2,
        seasonId: '25-26',
        memberId: 11,
        productId: 101,
        quantity: 1,
        totalAmount: 1550, // 15.50 €
        paymentMethod: 'cheque',
        paymentMethodLabel: 'Chèque',
        status: 'delivered' as const,
        awaitingPaymentSince: null,
        deliveredAt: '2026-07-14',
        ledgerEntryId: 55,
        createdAt: '2026-07-12T10:00:00.000Z'
      },
      member: {
        id: 11,
        firstName: 'Alice',
        lastName: 'Martin',
        licence: '654321'
      },
      product: {
        id: 101,
        name: 'Babolat Tour shuttlecock',
        price: 1550,
        stock: 10,
        active: true,
        category: 'shuttlecock'
      }
    },
    {
      order: {
        id: 3,
        seasonId: '25-26',
        memberId: 12,
        productId: 101,
        quantity: 3,
        totalAmount: 4650, // 46.50 €
        paymentMethod: 'especes',
        paymentMethodLabel: 'Espèces',
        status: 'rejected' as const,
        awaitingPaymentSince: null,
        ledgerEntryId: null,
        createdAt: '2025-07-12T10:00:00.000Z'
      },
      member: {
        id: 12,
        firstName: 'Bob',
        lastName: 'Lefebvre',
        licence: '987654'
      },
      product: {
        id: 101,
        name: 'Babolat Tour shuttlecock',
        price: 1550,
        stock: 0,
        active: true,
        category: 'shuttlecock'
      }
    },
    {
      order: {
        id: 4,
        seasonId: '25-26',
        memberId: 13,
        productId: 100,
        quantity: 1,
        totalAmount: 2500, // 25.00 €
        paymentMethod: 'especes',
        paymentMethodLabel: 'Espèces',
        status: 'awaiting_payment' as const,
        awaitingPaymentSince: '2026-07-01',
        ledgerEntryId: null,
        createdAt: '2026-07-01T10:00:00.000Z'
      },
      member: {
        id: 13,
        firstName: 'Chloé',
        lastName: 'Renard',
        licence: '246810'
      },
      product: {
        id: 100,
        name: 'Yonex BG65 String',
        price: 2500,
        stock: 5,
        active: true,
        category: 'string'
      }
    },
    {
      order: {
        id: 5,
        seasonId: '25-26',
        memberId: 14,
        productId: 101,
        quantity: 2,
        totalAmount: 3100, // 31.00 €
        paymentMethod: 'cheque',
        paymentMethodLabel: 'Chèque',
        status: 'cancelled' as const,
        awaitingPaymentSince: null,
        ledgerEntryId: null,
        createdAt: '2026-06-02T10:00:00.000Z'
      },
      member: {
        id: 14,
        firstName: 'Hugo',
        lastName: 'Noel',
        licence: '135790'
      },
      product: {
        id: 101,
        name: 'Babolat Tour shuttlecock',
        price: 1550,
        stock: 10,
        active: true,
        category: 'shuttlecock'
      }
    },
    {
      order: {
        id: 6,
        seasonId: '25-26',
        memberId: 15,
        productId: 101,
        quantity: 1,
        totalAmount: 1550,
        paymentMethod: 'especes',
        paymentMethodLabel: 'Espèces',
        status: 'paid' as const,
        awaitingPaymentSince: '2026-06-20',
        ledgerEntryId: 61,
        createdAt: '2026-06-20T10:00:00.000Z'
      },
      member: {
        id: 15,
        firstName: 'Léa',
        lastName: 'Garnier',
        licence: '112233'
      },
      product: {
        id: 101,
        name: 'Babolat Tour shuttlecock',
        price: 1550,
        stock: 10,
        active: true,
        category: 'shuttlecock'
      }
    }
  ];

  let originalFetch: typeof globalThis.fetch;

  beforeEach(() => {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as any;
    originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockImplementation(() =>
      Promise.resolve({
        ok: true,
        text: () => Promise.resolve(''),
        json: () => Promise.resolve({ success: true, data: { status: 'awaiting_payment' } })
      } as any)
    );
    // Mock window.location.reload
    vi.stubGlobal('location', {
      reload: vi.fn()
    });
    // Mock confirm
    vi.stubGlobal('confirm', vi.fn().mockReturnValue(true));
  });

  afterEach(() => {
    // Les critères s'écrivent dans l'URL : un test ne doit pas hériter de ceux du précédent.
    window.history.replaceState(null, '', '/');
    document.body.innerHTML = '';
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("filtre par article, et garde les critères dans l'URL pour survivre au rechargement", () => {
    // La vraie `location`, et non le double à `reload()` seul des autres tests.
    vi.unstubAllGlobals();
    const target = document.createElement('div');
    document.body.appendChild(target);
    window.history.replaceState(null, '', '/admin/shop/orders?season=25-26&vue=closed&article=101');

    const app = mount(OrdersManager, { target, props: { canApprove: true, canPay: true, seasons, orders, seasonId: '25-26' } });
    flushSync();

    // Lu depuis l'URL : refusées ou annulées, restreintes aux volants — la refusée et l'annulée.
    const texte = target.textContent ?? '';
    expect(texte).toContain('Noel');
    expect(texte).toContain('Lefebvre');
    expect(texte).not.toContain('Dupont');
    expect(texte).not.toContain('Martin');

    // Réécrit tel quel, la saison préservée : c'est cette URL que le rechargement relira.
    const params = new URLSearchParams(window.location.search);
    expect(params.get('season')).toBe('25-26');
    expect(params.get('vue')).toBe('closed');
    expect(params.get('article')).toBe('101');
    unmount(app);
  });

  it('pointe d’un coup les lignes cochées réglées au fournisseur, après en avoir montré le total', async () => {
    const livree = orders[1];
    const ligne = (id: number, nom: string, supplierSettledAt: string | null = null) => ({
      ...livree,
      order: { ...livree.order, id, status: 'delivered' as const, supplierSettledAt },
      member: { ...livree.member, id: 200 + id, lastName: nom }
    });
    const target = document.createElement('div');
    document.body.appendChild(target);
    mount(OrdersManager, {
      target,
      props: {
        canApprove: true,
        canPay: true,
        seasons,
        orders: [ligne(41, 'Cordee'), ligne(42, 'Recordee'), ligne(43, 'Payee', '2026-10-31')],
        seasonId: '25-26',
        activeTab: 'all'
      }
    });
    flushSync();

    // La ligne déjà pointée le dit, avec sa date.
    expect(target.textContent).toContain('Fournisseur réglé le 31/10/2026');
    expect(target.querySelector('[data-testid="orders-pointage"]')).toBeNull();

    const cases = [...target.querySelectorAll<HTMLButtonElement>('table [role="checkbox"]')];
    // La case d'en-tête, puis une par ligne.
    expect(cases).toHaveLength(4);
    cases[1].click();
    cases[2].click();
    flushSync();

    const barre = target.querySelector('[data-testid="orders-pointage"]');
    expect(barre?.textContent).toContain('2 commandes cochées');
    const pointer = [...barre!.querySelectorAll('button')].find((b) => b.textContent?.includes('Pointer réglées au fournisseur'));
    pointer!.click();
    await vi.waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());

    const [url, init] = vi.mocked(globalThis.fetch).mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/admin/api/shop/orders');
    expect(JSON.parse(String(init.body))).toEqual({ action: 'supplier-settlement', orderIds: expect.arrayContaining([41, 42]), settled: true });
  });

  it('n’offre ni cases ni pointage sans le droit d’encaisser', () => {
    const target = document.createElement('div');
    document.body.appendChild(target);
    mount(OrdersManager, {
      target,
      props: { canApprove: true, canPay: false, seasons, orders, seasonId: '25-26', activeTab: 'all' }
    });
    flushSync();
    expect(target.querySelectorAll('table [role="checkbox"]')).toHaveLength(0);
  });

  it('une catégorie choisie seule montre aussi ses commandes livrées : « en cours » les cachait toutes', () => {
    vi.unstubAllGlobals();
    const target = document.createElement('div');
    document.body.appendChild(target);
    window.history.replaceState(null, '', '/admin/shop/orders?season=25-26&categorie=Volants');

    const livree = orders[1];
    const commandes = [
      { ...livree, order: { ...livree.order, id: 30, status: 'delivered' as const }, member: { ...livree.member, id: 130, lastName: 'Livre' }, product: { ...livree.product, categoryLabel: 'Volants' } }
    ];
    const app = mount(OrdersManager, {
      target,
      props: { canApprove: true, canPay: true, seasons, orders: commandes, seasonId: '25-26' }
    });
    flushSync();

    expect(target.textContent).toContain('Livre');
    unmount(app);
  });

  it('pointe un relevé : toutes les commandes d’un mois dans une catégorie, quel que soit leur statut', () => {
    vi.unstubAllGlobals();
    const target = document.createElement('div');
    document.body.appendChild(target);
    window.history.replaceState(null, '', '/admin/shop/orders?season=25-26&categorie=Volants&mois=2026-07');

    const livree = orders[1];
    const avecCategorie = (o: typeof livree, id: number, nom: string, createdAt: string, categoryLabel: string, status: string = 'delivered') => ({
      ...o,
      order: { ...o.order, id, createdAt, status: status as 'delivered' },
      member: { ...o.member, id: 100 + id, lastName: nom },
      product: { ...o.product, categoryLabel }
    });
    const commandes = [
      avecCategorie(livree, 2, 'Martin', '2026-07-14T10:00:00', 'Volants'),
      // Payée mais pas encore remise : le prestataire la facture quand même.
      avecCategorie(livree, 22, 'Attente', '2026-07-18T10:00:00', 'Volants', 'awaiting_payment'),
      avecCategorie(livree, 20, 'Juin', '2026-06-30T10:00:00', 'Volants'),
      avecCategorie(livree, 21, 'Cordeur', '2026-07-20T10:00:00', 'Cordages')
    ];

    const app = mount(OrdersManager, {
      target,
      props: { canApprove: true, canPay: true, seasons, orders: commandes, seasonId: '25-26' }
    });
    flushSync();

    const texte = target.textContent ?? '';
    expect(texte).toContain('Martin');
    expect(texte).toContain('Attente');
    expect(texte).not.toContain('Juin');
    expect(texte).not.toContain('Cordeur');
    expect(texte).toContain('Commandes de juillet 2026');
    const total = target.querySelector('[data-testid="orders-total"]')?.textContent?.replace(/\s+/g, ' ');
    expect(total).toContain('2 commandes');
    expect(total).toContain('31,00');

    const params = new URLSearchParams(window.location.search);
    expect(params.get('categorie')).toBe('Volants');
    expect(params.get('mois')).toBe('2026-07');
    // Le mois ouvre toutes les commandes quand le lien ne nomme pas de vue.
    expect(params.get('vue')).toBe('all');
    unmount(app);
  });

  it("signale le sexe de l'adhérent à côté de son nom", () => {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const app = mount(OrdersManager, { target, props: { canApprove: true, canPay: true, seasons, orders, seasonId: '25-26' } });
    flushSync();

    const cellule = Array.from(target.querySelectorAll('tbody td')).find((td) =>
      td.textContent?.includes('Dupont')
    );
    expect(cellule?.querySelector('[title="Homme"]'), 'symbole ♂ absent').not.toBeNull();
    // Sexe inconnu : aucun symbole plutôt qu'un symbole au hasard.
    const sansSexe = Array.from(target.querySelectorAll('tbody td')).find((td) =>
      td.textContent?.includes('Renard')
    );
    expect(sansSexe?.querySelector('[title]')).toBeNull();
    unmount(app);
  });

  it('renders every open order by default: awaiting validation and awaiting payment alike', () => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    mount(OrdersManager, {
      target,
      props: {
        canApprove: true,
        canPay: true,
        seasons,
        orders,
        seasonId: '25-26'
      }
    });

    // La vue « en cours » est celle qu'on ouvre : la demande à valider et la commande
    // à encaisser y figurent ensemble, chacune avec son étape.
    expect(target.innerHTML).toContain('Dupont');
    expect(target.innerHTML).toContain('Jean');
    expect(target.innerHTML).toContain('Yonex BG65 String');
    expect(target.innerHTML).toContain('50,00');
    expect(target.innerHTML).toContain('Virement');
    expect(target.innerHTML).toContain('Nouvelle');
    expect(target.innerHTML).toContain('Renard');
    expect(target.innerHTML).toContain('En attente de paiement');
    expect(target.innerHTML).toContain('01/07/2026');
    // Payée mais pas encore remise : elle attend encore le bureau.
    expect(target.innerHTML).toContain('Garnier');
    expect(target.innerHTML).toContain('Payée');

    // La première ligne est la demande à valider : ses actions sont celles de son étape.
    openActions(target);
    expect(actionButton(target, 'Valider')).not.toBeUndefined();
    expect(actionButton(target, 'Refuser')).not.toBeUndefined();

    // L'historique ne déborde pas sur cette vue.
    expect(target.innerHTML).not.toContain('Martin');
    expect(target.innerHTML).not.toContain('Noel');
  });

  it('renders only orders awaiting validation on that view', () => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    mount(OrdersManager, {
      target,
      props: { canApprove: true, canPay: true, seasons, orders, seasonId: '25-26', activeTab: 'created' }
    });
    flushSync();

    expect(target.innerHTML).toContain('Dupont');
    expect(target.innerHTML).not.toContain('Martin');
    expect(target.innerHTML).not.toContain('Renard');
    expect(target.innerHTML).not.toContain('Garnier');
  });

  it("n'offre à l'entraîneur ni l'encaissement ni son annulation", () => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    mount(OrdersManager, {
      target,
      props: { canApprove: true, canPay: false, seasons, orders, seasonId: '25-26', activeTab: 'paid' }
    });
    flushSync();

    // La commande payée se livre, mais l'encaissement reste à la trésorerie.
    expect(libellesDeBalayage(target)).toEqual(['Livrer']);
  });

  it('livre une commande payée depuis la vue « Payées »', async () => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    mount(OrdersManager, {
      target,
      props: { canApprove: true, canPay: true, seasons, orders, seasonId: '25-26', activeTab: 'paid' }
    });
    flushSync();

    expect(target.innerHTML).toContain('Garnier');
    expect(target.innerHTML).not.toContain('Renard');
    expect(target.innerHTML).not.toContain('Martin');
    // Livrer en tête : la remise se défait, c'est elle que le balayage long exécute. Le
    // pointage fournisseur vient en dernier, offert à la trésorerie.
    expect(libellesDeBalayage(target)).toEqual(['Livrer', "Annuler l'encaissement", 'Réglée au fournisseur']);

    openActions(target);
    actionButton(target, 'Livrer').click();
    flushSync();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/admin/api/shop/orders',
      expect.objectContaining({ body: JSON.stringify({ action: 'deliver', id: 6 }) })
    );
  });

  it('encaisse une commande en attente de paiement depuis la vue réunie', async () => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    mount(OrdersManager, {
      target,
      props: { canApprove: true, canPay: true, seasons, orders: orders.filter((o) => o.order.status === 'awaiting_payment'), seasonId: '25-26' }
    });
    flushSync();

    openActions(target);
    actionButton(target, 'Encaisser').click();
    flushSync();

    expect(globalThis.fetch).toHaveBeenCalledWith('/admin/api/shop/orders', expect.objectContaining({
      body: JSON.stringify({ action: 'pay', id: 4 })
    }));
  });

  it('renders orders awaiting payment with how long they have been waiting', () => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    mount(OrdersManager, {
      target,
      props: {
        canApprove: true,
        canPay: true,
        seasons,
        orders,
        seasonId: '25-26',
        activeTab: 'awaiting_payment'
      }
    });
    flushSync();

    expect(target.innerHTML).toContain('Renard');
    expect(target.innerHTML).toContain('25,00');
    // Date de mise en attente, affichée pour repérer les commandes qui traînent.
    expect(target.innerHTML).toContain('01/07/2026');

    openActions(target);
    expect(actionButton(target, 'Encaisser')).not.toBeUndefined();
    expect(actionButton(target, 'Annuler')).not.toBeUndefined();

    expect(target.innerHTML).not.toContain('Dupont');
  });

  it('montre les commandes livrées dans leur vue, avec leur date de remise', () => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    // La bascule de vue se fait via un SearchableCombobox (dans le popover « Filtres »),
    // impraticable à piloter en jsdom : on monte directement sur la vue voulue.
    mount(OrdersManager, {
      target,
      props: { canApprove: true, canPay: true, seasons, orders, seasonId: '25-26', activeTab: 'delivered' }
    });
    flushSync();

    expect(target.innerHTML).toContain('Martin');
    expect(target.innerHTML).toContain('Livrée');
    expect(target.innerHTML).toContain('le 14/07/2026');
    expect(target.innerHTML).toContain('15,50');
    expect(target.innerHTML).toContain('Tx: #55');

    // Ni les issues sans suite, ni ce qui est encore en cours — payée comprise, tant
    // que l'article n'est pas remis.
    expect(target.innerHTML).not.toContain('Lefebvre');
    expect(target.innerHTML).not.toContain('Noel');
    expect(target.innerHTML).not.toContain('Renard');
    expect(target.innerHTML).not.toContain('Garnier');
  });

  it('réunit les commandes refusées et annulées dans une même vue', () => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    mount(OrdersManager, {
      target,
      props: { canApprove: true, canPay: true, seasons, orders, seasonId: '25-26', activeTab: 'closed' }
    });
    flushSync();

    expect(target.innerHTML).toContain('Lefebvre');
    expect(target.innerHTML).toContain('Refusée');
    expect(target.innerHTML).toContain('46,50');
    expect(target.innerHTML).toContain('Noel');
    expect(target.innerHTML).toContain('Annulée');
    expect(target.innerHTML).toContain('31,00');

    expect(target.innerHTML).not.toContain('Martin');
    expect(target.innerHTML).not.toContain('Garnier');
    // Des issues closes : aucune action, ni au menu ni au balayage.
    expect(target.querySelector('tbody button[aria-haspopup="menu"]')).toBeNull();
    expect(libellesDeBalayage(target)).toEqual([]);
  });

  it("annule la remise d'une commande livrée depuis l'historique", async () => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    mount(OrdersManager, {
      target,
      props: { canApprove: true, canPay: true, seasons, orders, seasonId: '25-26', activeTab: 'delivered' }
    });
    flushSync();

    openActions(target);
    actionButton(target, 'Annuler la remise').click();
    flushSync();
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(globalThis.fetch).toHaveBeenCalledWith('/admin/api/shop/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'undeliver', id: 2 })
    });
  });

  it("annule l'encaissement d'une commande payée pas encore livrée, après confirmation", async () => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    mount(OrdersManager, {
      target,
      props: { canApprove: true, canPay: true, seasons, orders, seasonId: '25-26', activeTab: 'paid' }
    });
    flushSync();

    openActions(target);
    actionButton(target, "Annuler l'encaissement").click();
    flushSync();

    const { uiConfirm } = await import('@nba/ui');
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(uiConfirm).toHaveBeenCalledWith(expect.stringContaining("retirée du grand livre"));
    expect(globalThis.fetch).toHaveBeenCalledWith('/admin/api/shop/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'unpay', id: 6 })
    });
  });

  it('triggers the validate transition when Valider is clicked', async () => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    mount(OrdersManager, {
      target,
      props: { canApprove: true, canPay: true, seasons, orders, seasonId: '25-26' }
    });

    openActions(target);
    actionButton(target, 'Valider').click();
    flushSync();

    expect(globalThis.fetch).toHaveBeenCalledWith('/admin/api/shop/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'validate', id: 1 })
    });
  });

  it('triggers the pay transition when Encaisser is clicked', async () => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    mount(OrdersManager, {
      target,
      props: { canApprove: true, canPay: true, seasons, orders, seasonId: '25-26', activeTab: 'awaiting_payment' }
    });
    flushSync();

    openActions(target);
    actionButton(target, 'Encaisser').click();
    flushSync();

    expect(globalThis.fetch).toHaveBeenCalledWith('/admin/api/shop/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'pay', id: 4 })
    });
  });

  it('confirms before cancelling an order awaiting payment', async () => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    mount(OrdersManager, {
      target,
      props: { canApprove: true, canPay: true, seasons, orders, seasonId: '25-26', activeTab: 'awaiting_payment' }
    });
    flushSync();

    openActions(target);
    actionButton(target, 'Annuler').click();
    flushSync();

    const { uiConfirm } = await import('@nba/ui');
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(uiConfirm).toHaveBeenCalledWith(
      "Annuler cette commande faute de règlement ? Le stock réservé sera rendu."
    );
    expect(globalThis.fetch).toHaveBeenCalledWith('/admin/api/shop/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'cancel', id: 4 })
    });
  });

  it('Refuser ouvre la feuille du motif, qui part avec le refus', async () => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    const app = mount(OrdersManager, {
      target,
      props: { canApprove: true, canPay: true, seasons, orders, seasonId: '25-26' }
    });
    const { uiConfirm } = await import('@nba/ui');
    vi.mocked(uiConfirm).mockClear();
    vi.mocked(globalThis.fetch).mockClear();

    openActions(target);
    actionButton(target, 'Refuser').click();
    flushSync();

    // La feuille tient lieu de confirmation : plus de « Êtes-vous sûr ? ».
    expect(uiConfirm).not.toHaveBeenCalled();
    expect(globalThis.fetch).not.toHaveBeenCalled();

    // La feuille est rendue dans un portail, hors de `target`.
    const motif = document.querySelector('textarea#reject-reason') as HTMLTextAreaElement;
    expect(motif, 'champ du motif absent').not.toBeNull();
    motif.value = 'Taille épuisée';
    motif.dispatchEvent(new Event('input', { bubbles: true }));
    flushSync();

    (motif.closest('form') as HTMLFormElement).dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true })
    );
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(globalThis.fetch).toHaveBeenCalledWith('/admin/api/shop/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reject', id: 1, reason: 'Taille épuisée' })
    });
    // La feuille vit dans un portail : la laisser ouverte fausserait les tests suivants.
    unmount(app);
  });

  it('disables validation actions when the season is closed', async () => {
    const seasonsClosed = [
      { id: '25-26', name: 'Saison 2025-2026', active: true, closed: true }
    ];
    const target = document.createElement('div');
    document.body.appendChild(target);

    mount(OrdersManager, {
      target,
      props: {
        canApprove: true,
        canPay: true,
        seasons: seasonsClosed,
        orders,
        seasonId: '25-26'
      }
    });

    // Une saison clôturée ne propose plus rien : ni menu dans le tableau, ni action
    // révélable au balayage. Un item grisé n'aurait dit ni ce qu'il fait, ni pourquoi
    // il ne le fait pas — le bandeau « Lecture seule » de l'en-tête s'en charge.
    expect(target.querySelector('tbody button[aria-haspopup="menu"]')).toBeNull();
    expect(libellesDeBalayage(target)).toEqual([]);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('révèle au balayage les mêmes actions que le menu, la réversible en tête', () => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    mount(OrdersManager, {
      target,
      props: { canApprove: true, canPay: true, seasons, orders, seasonId: '25-26', activeTab: 'created' }
    });
    flushSync();

    // L'ordre du DOM est celui de la déclaration : la première action est celle qu'un
    // balayage long exécute, et ce doit être la réversible.
    expect(libellesDeBalayage(target)).toEqual(['Valider', 'Refuser']);
  });

  it('exécute la transition depuis le balayage comme depuis le menu', async () => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    mount(OrdersManager, {
      target,
      props: {
        canApprove: true,
        canPay: true,
        seasons,
        orders: orders.filter((o) => o.order.status === 'awaiting_payment'),
        seasonId: '25-26'
      }
    });
    flushSync();

    actionDeBalayage(target, 'Encaisser').click();
    flushSync();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/admin/api/shop/orders',
      expect.objectContaining({ body: JSON.stringify({ action: 'pay', id: 4 }) })
    );
  });

  it("n'offre à une commande livrée que le retour en arrière, au balayage aussi", () => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    mount(OrdersManager, {
      target,
      props: { canApprove: true, canPay: true, seasons, orders, seasonId: '25-26', activeTab: 'delivered' }
    });
    flushSync();

    const garnies = Array.from(target.querySelectorAll('[data-swipe-track]')).filter(
      (piste) => piste.querySelectorAll('button').length > 0
    );
    expect(garnies.length).toBe(1);
    expect(garnies[0].textContent).toContain('Annuler la remise');
  });
  it("ouvre la fiche d'une commande au doigt, avec ce que la ligne ne porte plus", async () => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    mount(OrdersManager, {
      target,
      props: { canApprove: true, canPay: true, seasons, orders, seasonId: '25-26', activeTab: 'awaiting_payment' }
    });
    flushSync();

    // La zone cliquable de la ligne, et non les boutons de la piste de balayage qui
    // la précèdent dans le DOM.
    const ligne = target.querySelector('[data-list-row] [data-swipe-layer] > button') as HTMLButtonElement;
    expect(ligne, 'la ligne de liste doit être actionnable').not.toBeNull();
    ligne.click();
    flushSync();
    await new Promise((resolve) => setTimeout(resolve, 0));

    /*
      La feuille est portée hors du conteneur de montage : on la cherche dans le
      document. Elle porte ce que la ligne a laissé tomber — moyen de paiement,
      ancienneté, numéro — et nomme les deux décisions.
    */
    const dialogue = document.querySelector('[role="dialog"]');
    expect(dialogue, 'la fiche doit être ouverte').not.toBeNull();
    const feuille = dialogue!.textContent ?? '';
    expect(feuille).toContain('Renard Chloé');
    expect(feuille).toContain('Règlement');
    expect(feuille).toContain('En attente depuis');
    expect(feuille).toContain('Encaisser');
    expect(feuille).toContain('Annuler');
  });
  it('reconnaît une saison clôturée à son code, et non à sa clé primaire', () => {
    /*
      La forme réelle du relais : `id` est la clé primaire, `code` est ce qui circule
      dans `?season=` et dans `seasonId`. Les comparer sur `id` ne réussissait jamais,
      et une saison close continuait d'offrir de valider et d'encaisser.
    */
    const saisonsRelais = [
      { id: 2, code: '25-26', name: 'Saison 2025-2026', active: true, closed: true }
    ];
    const target = document.createElement('div');
    document.body.appendChild(target);

    mount(OrdersManager, {
      target,
      props: { canApprove: true, canPay: true, seasons: saisonsRelais, orders, seasonId: '25-26' }
    });
    flushSync();

    expect(target.querySelector('tbody button[aria-haspopup="menu"]')).toBeNull();
    expect(libellesDeBalayage(target)).toEqual([]);
  });
});
