import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * Les passes de l'espace adhérent vers le portail (RF-BLK-002) : une adresse déjà vérifiée par
 * l'espace adhérent ouvre une session sur le portail sans second code. Seule l'empreinte du
 * passe est gardée ; il ne sert qu'une fois et quelques instants.
 *
 * Fichier séparé de `schema.ts` et ré-exporté par lui : le glob de drizzle-kit ne descend
 * qu'au `shared/schema.ts` de chaque domaine.
 */
export const blackmintonMemberPassesTable = sqliteTable(
  'blackminton_member_passes',
  {
    /** SHA-256 du passe, en hexadécimal. */
    codeHash: text('code_hash').primaryKey(),
    email: text('email').notNull(),
    expiresAt: integer('expires_at', { mode: 'timestamp' }).notNull(),
    usedAt: integer('used_at', { mode: 'timestamp' }),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
  },
  (table) => [index('blackminton_member_passes_expires_idx').on(table.expiresAt)]
);
