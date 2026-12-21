/**
 * Sur l'affiche, la souris devient une raquette et un volant la poursuit (cf. raquette-physique.ts).
 * Seulement avec une souris (`pointer: fine`) et si le visiteur n'a pas demandé moins
 * d'animations : au doigt, il n'y a rien à suivre. L'animation s'arrête quand la souris quitte l'affiche.
 */
import { avancer, nouveauVolant, type Point, type Volant } from './raquette-physique';

const ROSE = '#ff2bd6';
const CYAN = '#00e5ff';
const TRAINEE = 350; // ms

export function lancerRaquette(canvas: HTMLCanvasElement): void {
  const hero = canvas.parentElement;
  const ctx = canvas.getContext('2d');
  const fine = matchMedia('(pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!fine || !hero || !ctx) return;

  let raquette: Point | null = null;
  let precedente: Point | null = null;
  let volant: Volant | null = null;
  let trainee: { x: number; y: number; t: number }[] = [];
  let anime = false;
  let avant = 0;
  let largeur = 0;
  let hauteur = 0;

  const taille = () => {
    const r = hero.getBoundingClientRect();
    largeur = r.width;
    hauteur = r.height;
    canvas.width = r.width * devicePixelRatio;
    canvas.height = r.height * devicePixelRatio;
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  };

  const dessinerRaquette = (p: Point, penche: number) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-0.5 + penche); // le manche part en bas à droite, comme tenu de la main droite
    ctx.shadowColor = CYAN;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, 0, 17, 22, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 0.7;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    for (let i = -12; i <= 12; i += 6) { ctx.moveTo(i, -Math.sqrt(1 - (i / 17) ** 2) * 22); ctx.lineTo(i, Math.sqrt(1 - (i / 17) ** 2) * 22); }
    for (let j = -16; j <= 16; j += 6) { ctx.moveTo(-Math.sqrt(1 - (j / 22) ** 2) * 17, j); ctx.lineTo(Math.sqrt(1 - (j / 22) ** 2) * 17, j); }
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 22); ctx.lineTo(0, 44); ctx.stroke();
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = ROSE;
    ctx.beginPath(); ctx.moveTo(0, 44); ctx.lineTo(0, 62); ctx.stroke();
    ctx.restore();
  };

  const dessinerVolant = (p: Point, angle: number) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    // Le bouchon devant, les plumes derrière : le volant vole dans le sens de sa course.
    ctx.rotate(angle + Math.PI / 2);
    ctx.shadowColor = ROSE;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = '#f5f5f5';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-4, 4); ctx.lineTo(-11, 26); ctx.lineTo(11, 26); ctx.lineTo(4, 4);
    ctx.moveTo(-5, 26); ctx.lineTo(-2, 5); ctx.moveTo(0, 26); ctx.lineTo(0, 5); ctx.moveTo(5, 26); ctx.lineTo(2, 5);
    ctx.stroke();
    ctx.fillStyle = ROSE;
    ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };

  const image = (now: number) => {
    const dt = Math.min(3, (now - avant) / (1000 / 60));
    avant = now;
    ctx.clearRect(0, 0, largeur, hauteur);
    if (!raquette || !volant) { anime = false; return; }

    const elan = precedente ? { x: raquette.x - precedente.x, y: raquette.y - precedente.y } : { x: 0, y: 0 };
    precedente = raquette;
    volant = avancer(volant, raquette, elan, dt, { x: largeur, y: hauteur });
    trainee.push({ ...volant.pos, t: now });
    trainee = trainee.filter((p) => now - p.t < TRAINEE);

    // L'élastique : plus il est tendu, plus il est visible.
    if (volant.mode === 'elastique') {
      const tension = Math.min(1, Math.hypot(volant.pos.x - raquette.x, volant.pos.y - raquette.y) / 250);
      ctx.strokeStyle = `rgb(255 43 214 / ${0.25 + 0.5 * tension})`;
      ctx.lineWidth = 1.5 - tension * 0.8;
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(raquette.x, raquette.y); ctx.lineTo(volant.pos.x, volant.pos.y); ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.lineCap = 'round';
    ctx.shadowColor = CYAN;
    ctx.shadowBlur = 14;
    for (let i = 1; i < trainee.length; i++) {
      const vie = 1 - (now - trainee[i].t) / TRAINEE;
      ctx.strokeStyle = `rgb(0 229 255 / ${vie})`;
      ctx.lineWidth = 1 + 4 * vie;
      ctx.beginPath(); ctx.moveTo(trainee[i - 1].x, trainee[i - 1].y); ctx.lineTo(trainee[i].x, trainee[i].y); ctx.stroke();
    }
    ctx.shadowBlur = 0;

    const v = volant.vit;
    dessinerVolant(volant.pos, Math.hypot(v.x, v.y) > 0.3 ? Math.atan2(v.y, v.x) : Math.atan2(raquette.y - volant.pos.y, raquette.x - volant.pos.x));
    dessinerRaquette(raquette, Math.max(-0.6, Math.min(0.6, elan.x * 0.04)));
    requestAnimationFrame(image);
  };

  taille();
  addEventListener('resize', taille);
  hero.classList.add('avec-raquette');
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    raquette = { x: e.clientX - r.left, y: e.clientY - r.top };
    // Le volant entre par le haut de l'affiche, au-dessus de la raquette.
    volant ??= nouveauVolant({ x: raquette.x, y: 0 });
    if (!anime) { anime = true; avant = performance.now(); requestAnimationFrame(image); }
  });
  hero.addEventListener('pointerleave', () => {
    raquette = precedente = volant = null;
    trainee = [];
  });
}
