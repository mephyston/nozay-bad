/**
 * Le duel de l'affiche : le visiteur à gauche du filet, la machine à droite, en 5 points.
 *
 * La machine anticipe où le volant retombe et s'y déplace, vitesse plafonnée, avec une erreur
 * de placement tirée à chaque volant. Plus l'échange dure, plus elle ralentit et se trompe :
 * c'est ce qui la rend battable. Le gagnant du point sert. Fonctions pures, hasard injecté.
 */
import { filet, frapper, prevoir, REGLAGES, voler, type Point, type Terrain } from './raquette-physique';

export const DUEL = {
  pointsGagnants: 5,
  vitesseMachine: 9, // pixels par image, frais
  fatigue: 0.05, // vitesse perdue par échange
  vitesseMin: 0.45, // part de la vitesse qu'elle garde, épuisée
  erreurMachine: 18, // pixels d'erreur de placement, fraîche
  pausePoint: 70, // images entre deux points
  pauseFin: 180, // images d'affichage de « Gagné ! » ou « Perdu »
} as const;

export type Camp = 'joueur' | 'machine';
export interface Duel {
  pos: Point;
  vit: Point;
  machine: Point;
  score: Record<Camp, number>;
  /** Passages du filet dans l'échange en cours. */
  echanges: number;
  dernier: Camp | null;
  depuisFrappe: number;
  /** Décalage de la machine pour ce volant-ci. */
  erreur: number;
  /** Images depuis la fin de l'échange ; null pendant le jeu. */
  arret: number | null;
  /** Qui a gagné le dernier point (et sert le suivant). */
  point: Camp | null;
  fin: Camp | null;
  evenement: 'frappe' | 'passage' | 'filet' | 'point' | null;
}

const maison = (t: Terrain): Point => ({ x: t.largeur * 0.78, y: t.hauteur * 0.72 });

/** La raquette du joueur ne passe pas le filet. */
export const borner = (raquette: Point, t: Terrain): Point => ({ x: Math.min(raquette.x, filet(t).x - 12), y: raquette.y });

export function nouveauDuel(t: Terrain, serveur: Camp = 'joueur', score = { joueur: 0, machine: 0 }): Duel {
  return {
    pos: { x: t.largeur * (serveur === 'joueur' ? 0.25 : 0.75), y: 0 }, vit: { x: 0, y: 1 },
    machine: maison(t), score, echanges: 0, dernier: null, depuisFrappe: Infinity, erreur: 0,
    arret: null, point: null, fin: null, evenement: null,
  };
}

export function avancer(d: Duel, raquette: Point, elan: Point, dt: number, t: Terrain, alea: () => number): Duel {
  if (d.arret !== null) {
    const arret = d.arret + dt;
    if (d.fin) return arret > DUEL.pauseFin ? nouveauDuel(t) : { ...d, arret, evenement: null };
    return arret > DUEL.pausePoint ? nouveauDuel(t, d.point ?? 'joueur', d.score) : { ...d, arret, evenement: null };
  }
  const f = filet(t);
  const joueur = borner(raquette, t);
  let { vit, dernier, erreur, echanges } = d;
  let depuisFrappe = d.depuisFrappe + dt;
  let evenement: Duel['evenement'] = null;
  const peut = (camp: Camp) => dernier !== camp || depuisFrappe > REGLAGES.attente;
  const touche = (r: Point) => Math.hypot(r.x - d.pos.x, r.y - d.pos.y) < REGLAGES.rayonContact;

  // La machine se place, plus lentement à mesure que l'échange s'étire.
  const vitesse = DUEL.vitesseMachine * Math.max(DUEL.vitesseMin, 1 - DUEL.fatigue * echanges) * dt;
  const cible = d.vit.x > 0 || d.pos.x > f.x
    ? (() => { const p = prevoir(d.pos, d.vit, maison(t).y, t); return { x: Math.max(f.x + 30, p.x + erreur), y: maison(t).y }; })()
    : maison(t);
  const ecart = { x: cible.x - d.machine.x, y: cible.y - d.machine.y };
  const longueur = Math.hypot(ecart.x, ecart.y);
  const pas = Math.min(1, vitesse / (longueur || 1));
  const machine = { x: d.machine.x + ecart.x * pas, y: d.machine.y + ecart.y * pas };

  if (d.pos.x < f.x && touche(joueur) && peut('joueur')) {
    vit = frapper(true, f.x - d.pos.x + REGLAGES.depasseFilet, elan);
    dernier = 'joueur'; depuisFrappe = 0; evenement = 'frappe';
  } else if (d.pos.x > f.x && touche(machine) && peut('machine')) {
    // Elle vise un point au hasard dans le camp du joueur.
    vit = frapper(false, d.pos.x - f.x + 60 + alea() * f.x * 0.6, { x: 0, y: 0 });
    dernier = 'machine'; depuisFrappe = 0; evenement = 'frappe';
  }

  const vol = voler(d.pos, vit, dt, t);
  if (vol.evenement === 'passage') {
    echanges += 1;
    evenement = 'passage';
    // Un nouveau volant pour la machine : une nouvelle erreur, plus grande quand elle fatigue.
    if (vol.vit.x > 0) erreur = (alea() * 2 - 1) * DUEL.erreurMachine * (1 + echanges * 0.15);
  } else if (vol.evenement === 'filet') evenement = 'filet';

  if (vol.evenement === 'sol') {
    const point: Camp = vol.pos.x < f.x ? 'machine' : 'joueur';
    const score = { ...d.score, [point]: d.score[point] + 1 };
    const fin = score[point] >= DUEL.pointsGagnants ? point : null;
    return { ...d, pos: vol.pos, vit: vol.vit, machine, score, echanges, dernier, depuisFrappe, erreur, arret: 0, point, fin, evenement: 'point' };
  }
  return { ...d, pos: vol.pos, vit: vol.vit, machine, echanges, dernier, depuisFrappe, erreur, evenement };
}
