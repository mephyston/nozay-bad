import { describe, it, expect, vi, afterEach } from 'vitest';
import { canReloadNow, installSilentUpdate, pageIsCurrent } from './sw-update';

/** Une fenêtre factice : visibilité, chemin, horloge et rechargement observables. */
function fenetre(path = '/boutique', sinceLoadMs = 60_000) {
  let visibility: DocumentVisibilityState = 'visible';
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
  const reload = vi.fn();
  const win = { document, location: { pathname: path, reload }, performance: { now: () => sinceLoadMs } } as unknown as Window;
  const montrer = (v: DocumentVisibilityState) => {
    visibility = v;
    document.dispatchEvent(new Event('visibilitychange'));
  };
  return { win, reload, montrer };
}

describe('mise à jour silencieuse de l’espace adhérent', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('une page qui vient de se charger est déjà à jour', () => {
    expect(pageIsCurrent({ waitingAtLoad: true, sinceLoadMs: 600_000 })).toBe(true);
    expect(pageIsCurrent({ waitingAtLoad: false, sinceLoadMs: 2_000 })).toBe(true);
    expect(pageIsCurrent({ waitingAtLoad: false, sinceLoadMs: 600_000 })).toBe(false);
  });

  it('active sans recharger la version qui attendait à l’ouverture', async () => {
    const { win, reload } = fenetre();
    const activate = vi.fn();
    const u = installSilentUpdate(win, Promise.resolve(true), activate);
    await u.onNeedRefresh();
    u.onControlling();
    expect(activate).toHaveBeenCalledOnce();
    expect(reload).not.toHaveBeenCalled();
  });

  it('pour une page ancienne, attend que l’adhérent quitte l’application, puis recharge', async () => {
    const { win, reload, montrer } = fenetre();
    const activate = vi.fn();
    const u = installSilentUpdate(win, Promise.resolve(false), activate);
    await u.onNeedRefresh();
    expect(activate).not.toHaveBeenCalled();
    montrer('hidden');
    expect(activate).toHaveBeenCalledOnce();
    u.onControlling();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('ne recharge ni pendant une saisie ni sur la page de connexion', () => {
    document.body.innerHTML = '<input id="x" />';
    (document.getElementById('x') as HTMLInputElement).focus();
    expect(canReloadNow(document, '/boutique')).toBe(false);
    document.body.innerHTML = '';
    expect(canReloadNow(document, '/login')).toBe(false);
    expect(canReloadNow(document, '/boutique')).toBe(true);
  });

  it('sur la page de connexion, garde la version en attente sans rien activer', async () => {
    const { win, montrer } = fenetre('/login');
    const activate = vi.fn();
    await installSilentUpdate(win, Promise.resolve(false), activate).onNeedRefresh();
    montrer('hidden');
    expect(activate).not.toHaveBeenCalled();
  });
});
