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

/** Hors de la période d'inscription en ligne : seuls les organisateurs inscrivent ou modifient. */
export class RegistrationClosedError extends AppError {
  constructor(state: 'not_open' | 'closed') {
    super(state === 'not_open' ? 'Les inscriptions ne sont pas encore ouvertes.' : 'Les inscriptions en ligne sont closes.', 409);
  }
}

/** Une adresse ne sert qu'à un joueur par soirée ; on ne dit pas par qui elle est prise. */
export class EmailTakenError extends AppError {
  constructor(email: string) {
    super(`L'adresse ${email} est déjà inscrite à cette soirée.`, 409);
  }
}

/** Seul un adulte de l'équipe la gère ; même réponse qu'une équipe inexistante. */
export class TeamNotFoundError extends AppError {
  constructor() {
    super('Équipe introuvable.', 404);
  }
}

export class TeamNameTakenError extends AppError {
  constructor(name: string) {
    super(`Le nom « ${name} » est déjà pris par une autre équipe.`, 409);
  }
}

export class EveningClosedError extends AppError {
  constructor() {
    super('La soirée est clôturée : plus aucun paiement ne peut être saisi ni annulé.', 409);
  }
}
