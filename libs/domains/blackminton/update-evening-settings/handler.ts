import { AppError, type Db } from '@nba/db';
import { sanitizeRichText, CMS_PROFILE } from '@nba/html';
import type { EventInfo } from '../shared/evening';
import { EveningNotFoundError } from '../shared/errors';
import { openEvening, toView, type EveningView } from '../shared/open-evening';
import { UpdateEveningSettingsRepository } from './repository';
import type { UpdateEveningSettingsInput } from './dto';

/**
 * Modifie les réglages d'une soirée (RF-BLK-001). Un champ absent garde sa valeur ;
 * `null` remet l'ouverture, la clôture, l'heure des finales, la catégorie ou le règlement à vide.
 * Un changement de prix ne touche pas les paiements déjà enregistrés : ils gardent
 * leur montant (RF-BLK-004).
 */
export async function updateEveningSettings(
  db: Db, event: EventInfo | null | undefined, input: UpdateEveningSettingsInput, now: Date = new Date()
): Promise<EveningView> {
  const current = await openEvening(db, event, now);
  const next = { ...current, ...input };

  if (next.freePlayStartsAt >= next.freePlayEndsAt) throw new AppError('Le jeu libre doit finir après avoir commencé.', 400);
  if (next.tournamentStartsAt >= next.tournamentEndsAt) throw new AppError('Le tournoi doit finir après avoir commencé.', 400);
  // Seule une heure saisie ici est contrôlée : « Lancer les finales maintenant » peut poser une heure hors horaires.
  if (input.finalsAt && (input.finalsAt <= next.tournamentStartsAt || input.finalsAt >= next.tournamentEndsAt)) {
    throw new AppError('Les finales doivent commencer pendant le tournoi.', 400);
  }
  if (next.registrationOpensAt && next.registrationClosesAt && next.registrationOpensAt >= next.registrationClosesAt) {
    throw new AppError("La clôture des inscriptions doit suivre leur ouverture.", 400);
  }

  const values = {
    ...input,
    ...(input.rulesHtml !== undefined
      ? { rulesHtml: input.rulesHtml === null ? null : sanitizeRichText(input.rulesHtml, CMS_PROFILE) }
      : {}),
    updatedAt: now
  };
  const saved = await new UpdateEveningSettingsRepository().update(db, current.id, values);
  if (!saved) throw new EveningNotFoundError();
  return toView(saved, current.event, now);
}
