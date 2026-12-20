import type { Formula, Level } from './schema';

/** Les mots de l'interface pour les formules et les niveaux (RF-BLK-002). */
export const FORMULA_LABELS: Record<Formula, string> = { free_play: 'Jeu libre', tournament: 'Tournoi', both: 'Les deux' };
export const LEVEL_LABELS: Record<Level, string> = { beginner: 'Débutant', intermediate: 'Intermédiaire', confirmed: 'Confirmé' };

export const euros = (cents: number) => `${(cents / 100).toFixed(2).replace('.', ',').replace(',00', '')} €`;
