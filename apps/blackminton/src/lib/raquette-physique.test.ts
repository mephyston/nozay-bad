import { describe, it, expect } from 'vitest';
import { avancer, filet, servir, REGLAGES, type Jeu, type Point } from './raquette-physique';

const T = { largeur: 1200, hauteur: 540 };
const IMMOBILE = { x: 0, y: 0 };
const LOIN = { x: -1000, y: -1000 }; // raquette hors d'atteinte
const jouer = (j: Jeu, raquette: Point, images: number, jusqua?: Jeu['evenement']) => {
  for (let i = 0; i < images; i++) {
    j = avancer(j, raquette, IMMOBILE, 1, T);
    if (jusqua && j.evenement === jusqua) break;
  }
  return j;
};
const enJeu = (pos: Point, vit: Point = { x: 0, y: 0 }): Jeu =>
  ({ pos, vit, echanges: 0, depuisFrappe: Infinity, auSol: null, evenement: null });

describe('le mini-jeu de l’affiche', () => {
  it('sert du côté de la raquette, depuis le haut', () => {
    expect(servir({ x: 100, y: 300 }, T).pos).toEqual({ x: 300, y: 0 });
    expect(servir({ x: 1000, y: 300 }, T).pos).toEqual({ x: 900, y: 0 });
  });

  it('renvoie le volant vers l’autre côté du filet, en cloche', () => {
    const gauche = avancer(enJeu({ x: 300, y: 400 }), { x: 300, y: 410 }, IMMOBILE, 1, T);
    expect(gauche.evenement).toBe('frappe');
    expect(gauche.vit.x).toBeGreaterThan(0);
    expect(gauche.vit.y).toBeLessThan(0);
    const droite = avancer(enJeu({ x: 900, y: 400 }), { x: 900, y: 410 }, IMMOBILE, 1, T);
    expect(droite.vit.x).toBeLessThan(0);
  });

  it('compte un échange quand une frappe ordinaire passe au-dessus du filet', () => {
    let j = avancer(enJeu({ x: 300, y: 450 }), { x: 300, y: 460 }, IMMOBILE, 1, T);
    j = jouer(j, LOIN, 200, 'passage');
    expect(j.evenement).toBe('passage');
    expect(j.echanges).toBe(1);
  });

  it('arrête le volant dans le filet quand il passe trop bas', () => {
    const f = filet(T);
    const j = jouer(enJeu({ x: f.x - 10, y: f.haut + 50 }, { x: 15, y: 0 }), LOIN, 5, 'filet');
    expect(j.evenement).toBe('filet');
    expect(j.pos.x).toBeLessThan(f.x);
    expect(j.echanges).toBe(0);
  });

  it('marque la faute au sol, puis ressert après une pause', () => {
    let j = jouer(enJeu({ x: 300, y: 500 }), LOIN, 100, 'faute');
    expect(j.evenement).toBe('faute');
    expect(j.auSol).toBe(0);
    j = jouer(j, { x: 1000, y: 300 }, REGLAGES.pauseFaute + 1);
    expect(j.auSol).toBeNull();
    expect(j.pos).toEqual({ x: 900, y: 0 });
  });

  it('ne frappe pas deux fois d’affilée sur le même contact', () => {
    const raquette = { x: 300, y: 410 };
    let j = avancer(enJeu({ x: 300, y: 400 }), raquette, IMMOBILE, 1, T);
    j = avancer(j, raquette, IMMOBILE, 1, T);
    expect(j.evenement).not.toBe('frappe');
  });
});
