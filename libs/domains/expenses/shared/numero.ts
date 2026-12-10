/**
 * Le numéro d'une note de frais, à reporter dans le libellé du virement : `NDF-0021`.
 *
 * Tiré de l'identifiant, qui ne change jamais et n'est jamais réattribué, même après une
 * suppression. Sans saison à dessein : une note peut changer d'exercice, pas de numéro.
 */
export const numeroDeNote = (id: number): string => `NDF-${String(id).padStart(4, '0')}`;
