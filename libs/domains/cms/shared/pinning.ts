/**
 * L'actualité « à la une » de l'espace adhérent (RF-CMS, accueil) : un seul article épinglé,
 * qui quitte la une de lui-même au bout de 30 jours. Un épinglage oublié ne reste pas en tête.
 */
export const PIN_DAYS = 30;

const DAY_MS = 86_400_000;

/** Le premier instant d'épinglage encore valable : épinglé avant, l'article n'est plus à la une. */
export const pinnedSince = (now: Date): Date => new Date(now.getTime() - PIN_DAYS * DAY_MS);

/** Le dernier jour à la une d'un article épinglé à `pinnedAt`. */
export const pinnedUntil = (pinnedAt: Date): Date => new Date(pinnedAt.getTime() + PIN_DAYS * DAY_MS);

/** L'épingle vaut-elle encore ? */
export const isPinned = (pinnedAt: Date | null, now: Date): boolean => pinnedAt !== null && pinnedAt >= pinnedSince(now);
