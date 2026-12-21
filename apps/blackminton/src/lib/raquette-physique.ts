/**
 * Le mini-jeu de l'affiche, en fonctions pures (testables sans navigateur).
 *
 * Un filet au milieu, un volant soumis à la pesanteur et freiné par l'air. Chaque coup de
 * raquette le renvoie en cloche de l'autre côté du filet ; le joueur passe la raquette
 * par-dessus le filet pour le reprendre. L'échange s'arrête quand le volant touche le sol,
 * d'un côté ou de l'autre. Vitesses en pixels par image à 60 i/s ; `dt` compte en images.
 */

export interface Point { x: number; y: number }
export interface Terrain { largeur: number; hauteur: number }
export interface Jeu {
  pos: Point;
  vit: Point;
  /** Passages réussis au-dessus du filet depuis le service. */
  echanges: number;
  /** Images écoulées depuis la dernière frappe (on ne frappe pas deux fois d'un coup). */
  depuisFrappe: number;
  /** Images écoulées depuis que le volant est tombé ; null pendant l'échange. */
  auSol: number | null;
  evenement: 'frappe' | 'passage' | 'filet' | 'faute' | null;
}

export const REGLAGES = {
  gravite: 0.32,
  freinAir: 0.99, // le volant ralentit vite : il retombe presque à la verticale
  rayonContact: 26, // tête de raquette
  attente: 6, // images entre deux frappes
  depasseFilet: 150, // la frappe vise ce nombre de pixels au-delà du filet
  elanY: 11,
  elanXMax: 18,
  elanYMax: 17,
  hauteurFilet: 0.32, // part de la hauteur de l'affiche
  pauseFaute: 70, // images avant le service suivant
  rebondBord: 0.6,
} as const;

export const filet = (t: Terrain) => ({ x: t.largeur / 2, haut: t.hauteur * (1 - REGLAGES.hauteurFilet) });

/** Le service : le volant tombe du haut, du côté où se trouve la raquette. */
export function servir(raquette: Point, t: Terrain): Jeu {
  const cote = raquette.x < t.largeur / 2 ? 0.25 : 0.75;
  return { pos: { x: t.largeur * cote, y: 0 }, vit: { x: 0, y: 1 }, echanges: 0, depuisFrappe: Infinity, auSol: null, evenement: null };
}

/** Élan horizontal qui, freiné par l'air, parcourt `distance` pendant un vol d'environ 70 images. */
const portee = (distance: number) => (distance * (1 - REGLAGES.freinAir)) / (1 - REGLAGES.freinAir ** 70);

export function avancer(j: Jeu, raquette: Point, elanRaquette: Point, dt: number, t: Terrain): Jeu {
  const R = REGLAGES;
  if (j.auSol !== null) {
    const auSol = j.auSol + dt;
    return auSol > R.pauseFaute ? servir(raquette, t) : { ...j, auSol, evenement: null };
  }
  const f = filet(t);
  let { echanges } = j;
  let evenement: Jeu['evenement'] = null;
  let depuisFrappe = j.depuisFrappe + dt;
  let vit = j.vit;

  const distance = Math.hypot(raquette.x - j.pos.x, raquette.y - j.pos.y);
  if (distance < R.rayonContact && depuisFrappe > R.attente) {
    // Toujours vers l'autre côté du filet, en cloche ; un geste vif frappe plus fort.
    const sens = j.pos.x < f.x ? 1 : -1;
    vit = {
      x: sens * Math.min(R.elanXMax, portee(Math.abs(f.x - j.pos.x) + R.depasseFilet) + Math.abs(elanRaquette.x) * 0.3),
      y: -Math.min(R.elanYMax, R.elanY + Math.max(0, -elanRaquette.y) * 0.4),
    };
    depuisFrappe = 0;
    evenement = 'frappe';
  }

  const frein = R.freinAir ** dt;
  vit = { x: vit.x * frein, y: (vit.y + R.gravite * dt) * frein };
  const pos = { x: j.pos.x + vit.x * dt, y: j.pos.y + vit.y * dt };

  // Le filet : franchi par-dessus, c'est un échange ; dedans, le volant y rebondit mollement.
  if ((j.pos.x - f.x) * (pos.x - f.x) < 0) {
    if (pos.y < f.haut) { echanges += 1; evenement = 'passage'; }
    else { pos.x = f.x - Math.sign(vit.x) * 2; vit = { x: -vit.x * 0.2, y: vit.y }; evenement = 'filet'; }
  }
  if (pos.x < 0 || pos.x > t.largeur) {
    pos.x = Math.max(0, Math.min(t.largeur, pos.x));
    vit = { ...vit, x: -vit.x * R.rebondBord };
  }
  if (pos.y < 0) { pos.y = 0; vit = { ...vit, y: 0 }; }
  if (pos.y >= t.hauteur) {
    return { pos: { x: pos.x, y: t.hauteur }, vit: { x: 0, y: 0 }, echanges, depuisFrappe, auSol: 0, evenement: 'faute' };
  }
  return { pos, vit, echanges, depuisFrappe, auSol: null, evenement };
}
