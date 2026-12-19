/** Ce que le formulaire du portail saisit pour un joueur, et ce qu'il en envoie. */
export type Formula = 'free_play' | 'tournament' | 'both';
export type Level = 'beginner' | 'intermediate' | 'confirmed';
export type Kind = 'self' | 'adult' | 'minor';

export interface Prices {
  freePlay: number;
  tournament: number;
  both: number;
}

export interface PlayerDraft {
  kind: Kind;
  firstName: string;
  lastName: string;
  email: string;
  formula: Formula;
  level: Level | '';
  photoConsent: boolean;
}

export const FORMULES: { value: Formula; label: string; price: (p: Prices) => number }[] = [
  { value: 'free_play', label: 'Jeu libre', price: (p) => p.freePlay },
  { value: 'tournament', label: 'Tournoi', price: (p) => p.tournament },
  { value: 'both', label: 'Les deux', price: (p) => p.both }
];

export const NIVEAUX: { value: Level; label: string; hint: string }[] = [
  { value: 'beginner', label: 'Débutant', hint: 'Je joue pour le plaisir, sans technique particulière' },
  { value: 'intermediate', label: 'Intermédiaire', hint: 'Je joue régulièrement, en loisir ou en club' },
  { value: 'confirmed', label: 'Confirmé', hint: 'Je joue en compétition ou à bon niveau' }
];

export const emptyPlayer = (kind: Kind, lastName = ''): PlayerDraft => ({
  kind,
  firstName: '',
  lastName,
  email: '',
  formula: 'both',
  level: '',
  photoConsent: false
});

export const withTournament = (f: Formula) => f !== 'free_play';
export const priceOf = (f: Formula, p: Prices) => FORMULES.find((x) => x.value === f)!.price(p);

/** Ce qui manque avant d'envoyer, pour un message clair sans aller-retour avec le serveur. */
export function missing(p: PlayerDraft): string | null {
  const who = p.kind === 'self' ? 'Vous' : p.firstName.trim() || 'Un joueur ajouté';
  if (!p.firstName.trim() || !p.lastName.trim()) return `${who} : prénom et nom sont obligatoires.`;
  if (p.kind === 'adult' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email.trim())) return `${who} : une adresse e-mail valide est obligatoire pour un adulte.`;
  if (withTournament(p.formula) && !p.level) return `${who} : indiquez le niveau, la formule comprend le tournoi.`;
  return null;
}

/** La forme attendue par l'API : niveau absent pour le jeu libre, adresse seulement pour un adulte. */
export function toPayload(p: PlayerDraft) {
  const base = {
    firstName: p.firstName.trim(),
    lastName: p.lastName.trim(),
    formula: p.formula,
    level: withTournament(p.formula) ? (p.level as Level) : null,
    photoConsent: p.photoConsent
  };
  if (p.kind === 'self') return base;
  return { ...base, isMinor: p.kind === 'minor', email: p.kind === 'adult' ? p.email.trim() : null };
}

export const euros = (cents: number) => `${(cents / 100).toFixed(2).replace('.', ',').replace(',00', '')} €`;
