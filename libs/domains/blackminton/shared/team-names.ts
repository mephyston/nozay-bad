import { teamNameKey } from './teams';

/**
 * Les noms d'équipe de la soirée (RF-BLK-003). Les joueurs ne les écrivent pas : un nom est
 * tiré à la création, et l'équipe peut en tirer un autre tant que les inscriptions sont
 * ouvertes. Une liste fixe, festive, sur le badminton et la lumière noire. Un nom tient en
 * `TEAM_NAME_MAX` caractères.
 */
export const TEAM_NAMES = [
  'Les Fous du volant',
  'Plumes en folie',
  'Bad Guys',
  'Les Smasheurs fous',
  'Volants fluo',
  'Raquettes de nuit',
  'Les Lucioles',
  'Néons en folie',
  'Les Phosphos',
  'Les Ultraviolets',
  'Fluo Fighters',
  'Les Vers luisants',
  'Lumière noire',
  'Les Feux follets',
  'Les Étoiles filantes',
  'Les Comètes',
  'Les Météores',
  'Les Supernovas',
  'Les Ninjas du filet',
  'Les Rois du revers',
  'Les Amortis',
  'Les Lifteurs',
  'Les Drives de nuit',
  'Les Kangourous',
  'Les Coucous',
  'Les Hiboux',
  'Les Chauves-souris',
  'Les Panthères roses',
  'Les Pingouins fluo',
  'Les Flamants roses',
  'Les Volants identifiés',
  'Les Plumeaux',
  'Les Zèbres',
  'Les Tornades',
  'Les Éclairs',
  'Les Boomerangs',
  'Les Moustiques',
  'Les Écureuils',
  'Les Ratons laveurs',
  'Les Dragons fluo'
] as const;

/**
 * Un nom pas encore pris dans la soirée, au hasard. `current` : le nom actuel de l'équipe,
 * écarté pour qu'un nouveau tirage change vraiment de nom. Liste épuisée : un numéro départage.
 */
export function drawTeamName(takenKeys: Set<string>, current?: string, random: () => number = Math.random): string {
  const free = TEAM_NAMES.filter((n) => !takenKeys.has(teamNameKey(n)) && n !== current);
  if (free.length > 0) return free[Math.floor(random() * free.length)];
  for (let i = 2; ; i++) {
    const base = TEAM_NAMES[Math.floor(random() * TEAM_NAMES.length)];
    const name = `${base} ${i}`;
    if (!takenKeys.has(teamNameKey(name)) && name !== current) return name;
  }
}
