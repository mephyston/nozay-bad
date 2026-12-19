/** Règles pures des équipes (RF-BLK-003). */

export const TEAM_MIN = 3;
export const TEAM_MAX = 6;
export const TEAM_NAME_MAX = 30;

/** Le nom comparé : sans casse, sans accents, espaces resserrés. « Les Fous » = « les  fous ». */
export function teamNameKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

/** Sans 0/O ni 1/I/L : un code se dicte et se recopie sans erreur. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateTeamCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join('');
}

/** Un code saisi : majuscules, sans espaces ni tirets. */
export const cleanTeamCode = (code: string) => code.toUpperCase().replace(/[\s-]/g, '');

/** Ce qu'un membre voit d'un coéquipier : le prénom et l'initiale du nom. */
export const shortName = (firstName: string, lastName: string) => `${firstName} ${lastName.trim().charAt(0).toUpperCase()}.`;
