/**
 * Le modèle de l'écran des réglages (RF-BLK-001) : une ligne par groupe de réglages,
 * résumée en une phrase, et la conversion du règlement entre texte et HTML.
 */

export interface EveningSettingsLike {
  freePlayPriceCents: number;
  tournamentPriceCents: number;
  bothPriceCents: number;
  freePlayStartsAt: string;
  freePlayEndsAt: string;
  tournamentStartsAt: string;
  tournamentEndsAt: string;
  finalsAt: string | null;
  registrationOpensAt: string | null;
  registrationClosesAt: string | null;
  effectiveClosesAt: string;
  registrationState: 'not_open' | 'open' | 'closed';
  onsiteLimitAt: string;
  courts: number;
  matchMinutes: number;
  revenueCategoryId: number | null;
  cashPaymentMethodId?: number | null;
  cardPaymentMethodId?: number | null;
  rulesHtml: string | null;
  contactEmail?: string | null;
}

export type SettingsGroup = 'prices' | 'schedule' | 'registrations' | 'tournament' | 'accounting' | 'rules';

const euros = (cents: number) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);

const heure = (hhmm: string) => hhmm.replace(':', ' h ').replace(/ h 00$/, ' h');

/** « 2027-01-15T23:59 » → « 15/01 à 23 h 59 » */
export function dateHeure(value: string): string {
  const [date, time] = value.split('T');
  const [, mois, jour] = date.split('-');
  return `${jour}/${mois} à ${heure(time)}`;
}

export const ETATS_INSCRIPTION: Record<EveningSettingsLike['registrationState'], { label: string; variant: 'secondary' | 'success' | 'outline' }> = {
  not_open: { label: 'Inscriptions fermées', variant: 'secondary' },
  open: { label: 'Inscriptions ouvertes', variant: 'success' },
  closed: { label: 'Inscriptions closes', variant: 'outline' }
};

export function resumes(
  s: EveningSettingsLike,
  categories: { id: number; name: string }[]
): { group: SettingsGroup; title: string; subtitle: string }[] {
  const categorie = categories.find((c) => c.id === s.revenueCategoryId)?.name;
  return [
    {
      group: 'prices',
      title: 'Tarifs',
      subtitle: `Jeu libre ${euros(s.freePlayPriceCents)} · Tournoi ${euros(s.tournamentPriceCents)} · Les deux ${euros(s.bothPriceCents)}`
    },
    {
      group: 'schedule',
      title: 'Horaires',
      subtitle: `Jeu libre ${heure(s.freePlayStartsAt)}–${heure(s.freePlayEndsAt)} · Tournoi ${heure(s.tournamentStartsAt)}–${heure(s.tournamentEndsAt)}${s.finalsAt ? ` · finales à ${heure(s.finalsAt.slice(-5))}` : ''}`
    },
    {
      group: 'registrations',
      title: 'Inscriptions en ligne',
      subtitle: s.registrationOpensAt
        ? `Du ${dateHeure(s.registrationOpensAt)} au ${dateHeure(s.effectiveClosesAt)}${s.contactEmail ? ` · ${s.contactEmail}` : ''}`
        : `Pas encore ouvertes · clôture le ${dateHeure(s.effectiveClosesAt)}${s.contactEmail ? ` · ${s.contactEmail}` : ''}`
    },
    {
      group: 'tournament',
      title: 'Sur place et tournoi',
      subtitle: `Inscriptions sur place jusqu'à ${heure(s.onsiteLimitAt)} · ${s.courts} terrains · matchs de ${s.matchMinutes} min`
    },
    {
      group: 'accounting',
      title: 'Comptabilité',
      subtitle: categorie ? `Recettes en « ${categorie} »` : 'Catégorie de recette à choisir avant la clôture'
    },
    {
      group: 'rules',
      title: "Conditions d'inscription et règlement",
      subtitle: s.rulesHtml ? htmlVersTexte(s.rulesHtml).slice(0, 90) : 'À rédiger : les joueurs les acceptent en s’inscrivant'
    }
  ];
}

const echapper = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Un paragraphe par bloc séparé d'une ligne vide, un saut de ligne simple gardé. */
export function texteVersHtml(texte: string): string | null {
  const blocs = texte.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  if (!blocs.length) return null;
  return blocs.map((b) => `<p>${echapper(b).replace(/\n/g, '<br>')}</p>`).join('');
}

export function htmlVersTexte(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>\s*<p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .trim();
}
