/**
 * Le vol du volant sur l'affiche, en fonctions pures (testables sans navigateur).
 *
 * Un filet au milieu, un volant soumis à la pesanteur et freiné par l'air. Une frappe le
 * renvoie en cloche vers l'autre côté du filet. Vitesses en pixels par image à 60 i/s ;
 * `dt` compte en images. Les règles du duel sont dans raquette-duel.ts.
 */

export interface Point { x: number; y: number }
export interface Terrain { largeur: number; hauteur: number }

export const REGLAGES = {
  gravite: 0.32,
  freinAir: 0.99, // le volant ralentit vite : il retombe presque à la verticale
  rayonContact: 26, // tête de raquette
  attente: 6, // images entre deux frappes d'une même raquette
  depasseFilet: 150, // la frappe du joueur vise ce nombre de pixels au-delà du filet
  elanY: 11,
  elanXMax: 18,
  elanYMax: 17,
  hauteurFilet: 0.32, // part de la hauteur de l'affiche
  rebondBord: 0.6,
} as const;

export const filet = (t: Terrain) => ({ x: t.largeur / 2, haut: t.hauteur * (1 - REGLAGES.hauteurFilet) });

/** Élan horizontal qui, freiné par l'air, parcourt `distance` pendant un vol d'environ 70 images. */
const portee = (distance: number) => (distance * (1 - REGLAGES.freinAir)) / (1 - REGLAGES.freinAir ** 70);

/**
 * Frappe vers l'autre côté du filet, en cloche, pour retomber `distance` pixels plus loin.
 * Un geste vif (`elan`, déplacement de la raquette sur une image) frappe plus fort et plus haut.
 */
export function frapper(versDroite: boolean, distance: number, elan: Point): Point {
  const R = REGLAGES;
  return {
    x: (versDroite ? 1 : -1) * Math.min(R.elanXMax, portee(distance) + Math.abs(elan.x) * 0.3),
    // Plus le volant doit aller loin, plus la cloche monte : il doit passer le filet.
    y: -Math.min(R.elanYMax, R.elanY + distance * 0.006 + Math.max(0, -elan.y) * 0.4),
  };
}

export type EvenementVol = 'passage' | 'filet' | 'sol' | null;

/** Une image de vol : pesanteur, air, filet, bords. `sol` = le volant vient de toucher terre. */
export function voler(pos: Point, vit: Point, dt: number, t: Terrain): { pos: Point; vit: Point; evenement: EvenementVol } {
  const R = REGLAGES;
  const f = filet(t);
  const frein = R.freinAir ** dt;
  vit = { x: vit.x * frein, y: (vit.y + R.gravite * dt) * frein };
  const suivante = { x: pos.x + vit.x * dt, y: pos.y + vit.y * dt };
  let evenement: EvenementVol = null;

  // Le filet : franchi par-dessus, c'est un passage ; dedans, le volant y rebondit mollement.
  if ((pos.x - f.x) * (suivante.x - f.x) < 0) {
    if (suivante.y < f.haut) evenement = 'passage';
    else { suivante.x = f.x - Math.sign(vit.x) * 2; vit = { x: -vit.x * 0.2, y: vit.y }; evenement = 'filet'; }
  }
  if (suivante.x < 0 || suivante.x > t.largeur) {
    suivante.x = Math.max(0, Math.min(t.largeur, suivante.x));
    vit = { ...vit, x: -vit.x * R.rebondBord };
  }
  if (suivante.y < 0) { suivante.y = 0; vit = { ...vit, y: 0 }; }
  if (suivante.y >= t.hauteur) return { pos: { x: suivante.x, y: t.hauteur }, vit: { x: 0, y: 0 }, evenement: 'sol' };
  return { pos: suivante, vit, evenement };
}

/** Où le volant passera à la hauteur `y` en descendant : ce que l'adversaire anticipe. */
export function prevoir(pos: Point, vit: Point, y: number, t: Terrain): Point {
  for (let i = 0; i < 300; i++) {
    const v = voler(pos, vit, 1, t);
    if (v.evenement === 'sol' || (v.vit.y > 0 && v.pos.y >= y)) return v.pos;
    ({ pos, vit } = v);
  }
  return pos;
}
