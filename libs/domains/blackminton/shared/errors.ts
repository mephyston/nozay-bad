import { AppError } from '@nba/db';

export class EveningNotFoundError extends AppError {
  constructor() {
    super('Soirée blackminton introuvable.', 404);
  }
}

/** Le rendez-vous existe, mais n'est pas de la catégorie « Soirée blackminton ». */
export class NotABlackmintonEventError extends AppError {
  constructor() {
    super("Ce rendez-vous de l'agenda n'est pas une soirée blackminton.", 400);
  }
}
