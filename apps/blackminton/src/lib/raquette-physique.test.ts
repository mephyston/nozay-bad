import { describe, it, expect } from 'vitest';
import { avancer, nouveauVolant, REGLAGES, type Volant } from './raquette-physique';

const BORDS = { x: 2000, y: 2000 };
const IMMOBILE = { x: 0, y: 0 };
const jouer = (v: Volant, raquette: { x: number; y: number }, images: number) => {
  for (let i = 0; i < images; i++) v = avancer(v, raquette, IMMOBILE, 1, BORDS);
  return v;
};

describe('le volant de l’affiche', () => {
  it('suit la raquette sans jamais dépasser sa vitesse plafond', () => {
    const v = avancer(nouveauVolant({ x: 0, y: 1000 }), { x: 1000, y: 1000 }, IMMOBILE, 1, BORDS);
    expect(v.mode).toBe('suit');
    expect(v.pos.x).toBeCloseTo(REGLAGES.vitesseSuivi);
  });

  it('est projeté loin de la raquette au contact', () => {
    const v = avancer(nouveauVolant({ x: 990, y: 1000 }), { x: 1000, y: 1000 }, IMMOBILE, 1, BORDS);
    expect(v.mode).toBe('elastique');
    expect(v.vit.x).toBeLessThan(-REGLAGES.elanFrappe + 0.01);
  });

  it('frappe plus fort quand la raquette bouge vite', () => {
    const lent = avancer(nouveauVolant({ x: 990, y: 1000 }), { x: 1000, y: 1000 }, IMMOBILE, 1, BORDS);
    const vif = avancer(nouveauVolant({ x: 990, y: 1000 }), { x: 1000, y: 1000 }, { x: -10, y: 0 }, 1, BORDS);
    expect(Math.abs(vif.vit.x)).toBeGreaterThan(Math.abs(lent.vit.x));
  });

  it('revient sur la raquette par l’élastique, puis la suit de nouveau', () => {
    const raquette = { x: 1000, y: 1000 };
    let v = avancer(nouveauVolant({ x: 990, y: 1000 }), raquette, IMMOBILE, 1, BORDS);
    const loin = jouer(v, raquette, 15);
    expect(Math.abs(loin.pos.x - 1000)).toBeGreaterThan(100);
    v = loin;
    let revenu = false;
    for (let i = 0; i < 400 && !revenu; i++) {
      v = avancer(v, raquette, IMMOBILE, 1, BORDS);
      revenu = v.mode === 'suit';
    }
    expect(revenu).toBe(true);
  });

  it('rebondit sur les bords de l’affiche au lieu d’en sortir', () => {
    const v = avancer({ ...nouveauVolant({ x: 5, y: 500 }), mode: 'elastique', depuis: 0, vit: { x: -20, y: 0 } },
      { x: 5, y: 500 }, IMMOBILE, 1, BORDS);
    expect(v.pos.x).toBe(0);
    expect(v.vit.x).toBeGreaterThan(0);
  });
});
