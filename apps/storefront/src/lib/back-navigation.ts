/**
 * Le bouton « retour » revient d'où l'on vient.
 *
 * Chaque page désigne en dur son parent (« Retour à l'équipe ») : c'est le bon chemin pour
 * qui arrive par une notification ou un lien partagé, mais pas pour qui vient du calendrier
 * ou de l'accueil — il se retrouvait sur la liste des équipes, loin de là où il était.
 *
 * Quand la page précédente est une page de l'espace adhérent, le lien recule donc dans
 * l'historique, et son libellé devient « Retour ». Sinon, il garde sa destination.
 */
export function cameFromInsideApp(referrer: string, here: Location): boolean {
  if (!referrer) return false;
  try {
    const previous = new URL(referrer);
    return previous.origin === here.origin && previous.pathname + previous.search !== here.pathname + here.search;
  } catch {
    return false;
  }
}

function enhance() {
  if (!cameFromInsideApp(document.referrer, window.location) || window.history.length < 2) return;
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[data-back-link]')) {
    if (link.dataset.backReady) continue;
    link.dataset.backReady = '1';
    if (link.hasAttribute('aria-label')) link.setAttribute('aria-label', 'Retour');
    const label = link.querySelector('[data-back-label]');
    if (label) label.textContent = 'Retour';
    link.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
      event.preventDefault();
      window.history.back();
    });
  }
}

enhance();
document.addEventListener('astro:page-load', enhance);
