/**
 * Le volant de l'affiche, en fonctions pures (testables sans navigateur).
 *
 * Trois temps, rejoués sans fin :
 *   - « suit »      : le volant rejoint la raquette, plus lentement que la souris (vitesse plafonnée) ;
 *   - la frappe     : au contact de la tête de raquette, il est projeté loin d'elle ;
 *   - « élastique » : un ressort amorti le ramène vers la raquette, comme s'il y était attaché.
 * Les vitesses sont en pixels par image à 60 i/s ; `dt` compte en images (1 = 16,7 ms).
 */

export interface Point { x: number; y: number }
export interface Volant {
  pos: Point;
  vit: Point;
  mode: 'suit' | 'elastique';
  /** Temps écoulé depuis la dernière frappe, en images. */
  depuis: number;
}

export const REGLAGES = {
  vitesseSuivi: 5, // la souris va bien plus vite : le volant traîne derrière
  rayonContact: 24, // rayon de la tête de raquette
  elanFrappe: 15,
  elanMax: 32,
  raideur: 0.006, // tension de l'élastique
  amorti: 0.975,
  dureeElastique: 55, // images avant de pouvoir être frappé à nouveau
  rebondBord: 0.7,
} as const;

const norme = (p: Point) => Math.hypot(p.x, p.y);

export function nouveauVolant(pos: Point): Volant {
  return { pos: { ...pos }, vit: { x: 0, y: 0 }, mode: 'suit', depuis: Infinity };
}

/** Avance le volant de `dt` images. `elanRaquette` = déplacement de la raquette sur la dernière image. */
export function avancer(v: Volant, raquette: Point, elanRaquette: Point, dt: number, bords: Point): Volant {
  const R = REGLAGES;
  const vers = { x: raquette.x - v.pos.x, y: raquette.y - v.pos.y };
  const distance = norme(vers);
  let { vit, mode } = v;
  let depuis = v.depuis + dt;

  if (mode === 'elastique' && depuis > R.dureeElastique && distance < R.rayonContact * 3) mode = 'suit';

  if (mode === 'suit' && distance < R.rayonContact) {
    // Frappe : loin de la raquette, plus fort si la raquette bouge vite.
    const d = distance > 0.5 ? { x: -vers.x / distance, y: -vers.y / distance } : { x: 0, y: -1 };
    const elan = Math.min(R.elanMax, R.elanFrappe + norme(elanRaquette) * 0.8);
    vit = { x: d.x * elan + elanRaquette.x * 0.5, y: d.y * elan + elanRaquette.y * 0.5 };
    mode = 'elastique';
    depuis = 0;
  } else if (mode === 'suit') {
    const pas = Math.min(R.vitesseSuivi, distance * 0.12);
    vit = { x: (vers.x / distance) * pas, y: (vers.y / distance) * pas };
  } else {
    const amorti = R.amorti ** dt;
    vit = { x: (vit.x + vers.x * R.raideur * dt) * amorti, y: (vit.y + vers.y * R.raideur * dt) * amorti };
  }

  const pos = { x: v.pos.x + vit.x * dt, y: v.pos.y + vit.y * dt };
  // Les bords de l'affiche renvoient le volant au lieu de le perdre.
  for (const axe of ['x', 'y'] as const) {
    if (pos[axe] < 0 || pos[axe] > bords[axe]) {
      pos[axe] = Math.max(0, Math.min(bords[axe], pos[axe]));
      vit = { ...vit, [axe]: -vit[axe] * R.rebondBord };
    }
  }
  return { pos, vit, mode, depuis };
}
