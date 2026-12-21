import { AppError, type Db } from '@nba/db';
import { newPass, passHash, PASS_TTL_SECONDS } from '../shared/member-pass';
import { IssueMemberPassRepository } from './repository';

/**
 * L'espace adhérent demande un passe pour l'adresse qu'il a vérifiée (RF-BLK-002). Le portail
 * l'échangera contre une session, sans demander de code. Rend le passe en clair, une fois.
 */
export async function issueMemberPass(db: Db, input: { email: string }, now: Date = new Date()): Promise<{ pass: string; expiresAt: string }> {
  const email = input.email.trim().toLowerCase();
  if (!email.includes('@')) throw new AppError('Adresse invalide.', 400);
  const pass = newPass();
  const expiresAt = new Date(now.getTime() + PASS_TTL_SECONDS * 1000);
  await new IssueMemberPassRepository().issue(db, await passHash(pass), email, expiresAt, now);
  return { pass, expiresAt: expiresAt.toISOString() };
}
