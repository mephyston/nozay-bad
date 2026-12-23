import { AppError, type Db } from '@nba/db';
import { includesTournament, TOURNAMENT_STARTED, type EventInfo } from '../shared/evening';
import { openEvening } from '../shared/open-evening';
import { EmailTakenError, RegistrationClosedError } from '../shared/errors';
import { cleanEmail, cleanName, toPlayerView } from '../shared/player-view';
import { RegisterPlayersRepository, type NewPlayer } from './repository';
import type { AddedPlayerInput, PlayerInput, RegisterPlayersInput, RegisterPlayersOutput } from './dto';
import { TournamentRepository } from '../shared/tournament.repository';

/**
 * Une démarche d'inscription sur le portail (RF-BLK-002) : l'adresse vérifiée s'inscrit,
 * et peut inscrire d'autres joueurs dont elle devient l'inscripteur. Tout passe ou rien.
 *
 * Les équipes viennent ensuite (RF-BLK-003) : un joueur du tournoi est inscrit en
 * recherche d'équipe.
 */
export async function registerPlayers(
  db: Db,
  event: EventInfo | null | undefined,
  input: RegisterPlayersInput,
  now: Date = new Date()
): Promise<RegisterPlayersOutput> {
  const evening = await openEvening(db, event, now);
  if (evening.registrationState !== 'open') throw new RegistrationClosedError(evening.registrationState);

  const repo = new RegisterPlayersRepository();
  const email = cleanEmail(input.email);
  const existing = await repo.findByEmail(db, evening.id, email);
  if (input.self && existing) throw new EmailTakenError(email);
  // En v1, l'inscripteur joue toujours : on ne peut inscrire d'autres joueurs sans s'inscrire.
  if (!input.self && !existing) throw new AppError('Inscrivez-vous vous-même avant d\'inscrire d\'autres joueurs.', 400);
  if (!input.self && input.others.length === 0) throw new AppError('Aucun joueur à inscrire.', 400);

  const base = (p: PlayerInput) => ({
    eveningId: evening.id,
    firstName: cleanName(p.firstName),
    lastName: cleanName(p.lastName),
    formula: p.formula,
    level: includesTournament(p.formula) ? requireLevel(p) : null,
    photoConsent: p.photoConsent === true,
    termsAcceptedAt: now,
    createdAt: now,
    updatedAt: now
  });

  // Tournoi lancé : les équipes sont engagées, une inscription au tournoi se fait sur place.
  const auTournoi = [input.self, ...input.others].some((p) => p && includesTournament(p.formula));
  if (auTournoi && (await new TournamentRepository().find(db, evening.id))) throw new AppError(TOURNAMENT_STARTED, 409);

  const self: NewPlayer | null = input.self ? { ...base(input.self), email, isMinor: false, teamWish: input.teamWish ?? 'open' } : null;
  const others = input.others.map((o) => ({ ...base(o), ...addedIdentity(o, email) }));

  const adultEmails = others.map((o) => o.email).filter((e): e is string => !!e);
  const repeated = adultEmails.find((e, i) => adultEmails.indexOf(e) !== i);
  if (repeated) throw new AppError(`L'adresse ${repeated} est saisie deux fois.`, 400);
  const [taken] = await repo.takenEmails(db, evening.id, adultEmails);
  if (taken) throw new EmailTakenError(taken);

  // Le foyer déjà inscrit, pour ne rendre que les joueurs de cette démarche.
  const before = new Set(existing ? (await repo.household(db, evening.id, existing.id)).map((p) => p.id) : []);
  // Chaque adulte ajouté reçoit un courriel du club : le plafond borne ce qu'une seule
  // adresse peut faire envoyer, démarches successives comprises.
  if (before.size - 1 + others.length > MAX_ADDED) {
    throw new AppError(`Une même personne inscrit au plus ${MAX_ADDED} autres joueurs. Les autres adultes peuvent s'inscrire eux-mêmes.`, 409);
  }
  try {
    await repo.insertAll(db, evening.id, email, self, others);
  } catch (error) {
    // Une inscription concurrente a pris l'adresse entre la lecture et l'écriture.
    if (/UNIQUE/i.test(String((error as Error)?.message))) throw new AppError('Une de ces adresses vient d\'être inscrite. Rechargez la page.', 409);
    throw error;
  }

  const registrant = existing ?? (await repo.findByEmail(db, evening.id, email))!;
  const household = await repo.household(db, evening.id, registrant.id);
  const created = household.filter((p) => !before.has(p.id));

  return {
    eveningTitle: evening.event.title,
    registrant: { firstName: registrant.firstName, lastName: registrant.lastName },
    created: created.map((p) => toPlayerView(p, evening)),
    totalCents: household.reduce((sum, p) => sum + toPlayerView(p, evening).priceCents, 0),
    notices: [
      ...(self ? [{ email, firstName: self.firstName, isRegistrant: true }] : []),
      ...others.filter((o) => o.email).map((o) => ({ email: o.email!, firstName: o.firstName, isRegistrant: false }))
    ]
  };
}

/** Joueurs qu'un inscripteur peut ajouter, toutes démarches confondues. */
const MAX_ADDED = 10;

function requireLevel(p: PlayerInput) {
  if (!p.level) throw new AppError(`Indiquez le niveau de ${cleanName(p.firstName)} : sa formule comprend le tournoi.`, 400);
  return p.level;
}

function addedIdentity(o: AddedPlayerInput, registrantEmail: string) {
  if (o.isMinor) return { email: null, isMinor: true };
  const email = o.email ? cleanEmail(o.email) : '';
  if (!email) throw new AppError(`Indiquez l'adresse de ${cleanName(o.firstName)} : un adulte gère lui-même son inscription.`, 400);
  if (email === registrantEmail) throw new AppError('Votre adresse est déjà la vôtre : chaque adulte a la sienne.', 400);
  return { email, isMinor: false };
}
