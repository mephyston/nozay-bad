// Les mises à jour de l'espace adhérent s'installent sans rien demander.
//
// Il y avait un bandeau « Une nouvelle version est disponible. Recharger ». Il revenait
// à chaque ouverture tant que la version en attente ne s'activait pas (« Plus tard »,
// application jamais vraiment fermée), et l'adhérent le prenait pour une fausse alerte :
// il n'a pas à savoir qu'une version change, encore moins à cliquer pour la prendre.
//
// Deux cas :
// - la page vient d'être chargée : son HTML vient du réseau (le service worker ne sert
//   aucune navigation), elle est donc déjà à jour. Activer le nouveau service worker ne
//   change rien à l'écran : on le fait tout de suite, sans recharger ;
// - la page était ouverte avant la mise à jour : ses scripts datent de l'ancienne
//   version, que seul l'ancien service worker garde en cache. On attend que l'adhérent
//   quitte l'application, hors saisie et hors connexion, pour activer et recharger.

import { isUserBusy } from './resume-reload';

/** Une version trouvée dans ce délai après le chargement sert déjà à la page affichée. */
export const FRESH_PAGE_MS = 10_000;

/** La page affichée est-elle déjà celle de la nouvelle version ? */
export function pageIsCurrent(params: { waitingAtLoad: boolean; sinceLoadMs: number }): boolean {
  return params.waitingAtLoad || params.sinceLoadMs < FRESH_PAGE_MS;
}

/**
 * Peut-on recharger sans rien faire perdre ? Jamais pendant une saisie, jamais sur la page
 * de connexion : l'adhérent la quitte justement pour aller lire son code dans ses courriels.
 */
export function canReloadNow(doc: Document, path: string): boolean {
  return !path.startsWith('/login') && !isUserBusy(doc);
}

/**
 * Branche la mise à jour silencieuse. `activate` envoie au service worker en attente
 * l'ordre de prendre la main ; `onControlling` est appelé quand c'est fait.
 */
export function installSilentUpdate(win: Window, waitingAtLoad: Promise<boolean>, activate: () => void) {
  let reloadWanted = false;
  let armed = false;

  const reloadIfSafe = () => {
    if (reloadWanted && canReloadNow(win.document, win.location.pathname)) win.location.reload();
  };

  return {
    /** Une version attend. */
    async onNeedRefresh() {
      if (pageIsCurrent({ waitingAtLoad: await waitingAtLoad, sinceLoadMs: win.performance.now() })) {
        activate();
        return;
      }
      if (armed) return;
      armed = true;
      // Au départ de l'application, on active ; le rechargement suit dès que possible.
      const onHide = () => {
        if (win.document.visibilityState !== 'hidden' || !canReloadNow(win.document, win.location.pathname)) return;
        win.document.removeEventListener('visibilitychange', onHide);
        reloadWanted = true;
        activate();
      };
      win.document.addEventListener('visibilitychange', onHide);
    },
    /** Le nouveau service worker contrôle la page. */
    onControlling() {
      if (!reloadWanted) return;
      reloadIfSafe();
      // Activé en arrière-plan mais rechargement impossible tout de suite : au retour.
      win.document.addEventListener('visibilitychange', reloadIfSafe);
    }
  };
}
