const DATE = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** « 2027-01-16T17:30 » → « samedi 16 janvier 2027 » (chaîne locale, lue telle quelle). */
export function dateLongue(local: string): string {
  const [y, m, d] = local.slice(0, 10).split('-').map(Number);
  return DATE.format(new Date(Date.UTC(y, m - 1, d)));
}

/** « 17:30 » → « 17h30 » */
export const heure = (hhmm: string) => hhmm.replace(':', 'h');

/** Centimes → « 5 € », « 7,50 € » */
export function euros(cents: number): string {
  const value = cents / 100;
  return `${Number.isInteger(value) ? value : value.toFixed(2).replace('.', ',')} €`;
}

/** « 2027-01-15T23:59 » → « vendredi 15 janvier 2027 à 23h59 » */
export const dateHeure = (local: string) => `${dateLongue(local)} à ${heure(local.slice(11, 16))}`;
