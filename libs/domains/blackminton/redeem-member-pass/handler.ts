import { AppError, type Db } from '@nba/db';
import { passHash } from '../shared/member-pass';
import { RedeemMemberPassRepository } from './repository';

/**
 * Le portail échange le passe contre l'adresse de l'adhérent (RF-BLK-002). Un passe inconnu,
 * déjà servi ou expiré est refusé : le portail retombe alors sur la demande de code.
 */
export async function redeemMemberPass(db: Db, input: { pass: string }, now: Date = new Date()): Promise<{ email: string }> {
  const email = await new RedeemMemberPassRepository().redeem(db, await passHash(input.pass), now);
  if (!email) throw new AppError('Passe invalide ou expiré.', 410);
  return { email };
}
