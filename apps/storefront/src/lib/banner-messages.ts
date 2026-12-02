import type { MyFixture } from './my-fixtures';

/**
 * Le bandeau de messages de l'espace adhérent : une bulle qui monte du bas de l'écran,
 * un message à la fois, pour ce qui demande l'attention de l'adhérent.
 *
 * Il double les notifications pour qui ne les a pas activées — et sert de rappel à qui
 * les a laissées passer. Les messages se calculent ici, au serveur, à partir de ce que
 * l'espace adhérent lit déjà ; le navigateur ne fait que les afficher et retenir ceux
 * qu'on a fermés.
 *
 * L'ordre est celui de l'urgence :
 *   1. le capitaine : une date de rencontre à saisir, une composition à valider ;
 *   2. le joueur : il est aligné ; l'adhérent : le tournoi du club cherche des bénévoles ;
 *   3. l'argent : une cotisation, une commande à régler ;
 *   4. le club : les anniversaires (seul endroit où ils paraissent à l'écran), les
 *      rencontres du jour.
 */

export type BannerKind = 'captain' | 'player' | 'volunteer' | 'payment' | 'birthday' | 'club';

export interface BannerMessage {
  /**
   * Stable tant que le message dit la même chose : fermé, il ne revient pas ; changé (une
   * autre date, un autre montant), il revient. Le navigateur retient les identifiants fermés.
   */
  id: string;
  kind: BannerKind;
  /** En gras, court : ce dont il s'agit. */
  title: string;
  /** Le détail, sans graisse. */
  text: string;
  /**
   * Le bouton d'action. Deux adresses ne quittent pas la page : `#confettis` relance la fête,
   * `#inscription:<id>` inscrit l'adhérent au rendez-vous sur place.
   */
  action?: { label: string; href: string };
  /** `false` : la cloche seulement, pas la bannière. */
  inBanner?: boolean;
  /**
   * Le point rouge de la cloche reste allumé tant que le message existe, même ouvert : un
   * appel qui compte pour le club (le tournoi), et qui ne s'éteint qu'une fois traité ou passé.
   */
  persistent?: boolean;
}

export interface BannerInput {
  /** Jour civil du club, AAAA-MM-JJ. */
  today: string;
  /** Les rencontres à venir de l'adhérent (joueur ou staff). */
  myFixtures: MyFixture[];
  /** Restant dû sur la cotisation, en centimes ; 0 si elle est réglée ou inconnue. */
  membershipRemainingCents: number;
  /** Les commandes de la boutique en attente de paiement. */
  ordersToPay: Array<{ id: number; totalAmountCents: number }>;
  /** Les adhérents dont c'est l'anniversaire, et l'âge qu'ils atteignent. */
  birthdays: Array<{ name: string; age: number }>;
  /** Nombre de rencontres datées des équipes du club aujourd'hui. */
  clubFixturesToday: number;
  /** Les tournois à venir, inscriptions ouvertes, auxquels l'adhérent n'est pas inscrit. */
  tournaments?: Array<{ id: number; title: string; startsAt: string }>;
}

/** Le capitaine est relancé une semaine avant la journée, comme par notification (RF-TEA-014). */
const DATE_REMINDER_DAYS = 7;
/** La composition est attendue à partir de la veille (RF-TEA-006) ; deux jours laissent le temps. */
const LINEUP_REMINDER_DAYS = 2;
/** Le joueur aligné l'apprend jusqu'à une semaine avant. */
const SELECTION_DAYS = 7;

const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

const dayIndex = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86_400_000;
const daysUntil = (iso: string, today: string) => dayIndex(iso) - dayIndex(today);
const euros = (cents: number) => `${(cents / 100).toLocaleString('fr-FR', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })} €`;

/** « mercredi 9 décembre à 20 h 30 », « aujourd'hui à 20 h », « demain ». */
function when(date: string, today: string): string {
  const day = date.slice(0, 10);
  const ahead = daysUntil(day, today);
  const label =
    ahead === 0 ? "aujourd'hui" : ahead === 1 ? 'demain' : `${DAYS[new Date(`${day}T12:00:00Z`).getUTCDay()]} ${Number(day.slice(8, 10))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;
  const t = /T(\d{2}):(\d{2})/.exec(date);
  return t ? `${label} à ${Number(t[1])} h${t[2] === '00' ? '' : ` ${t[2]}`}` : label;
}

const journee = (f: MyFixture) => f.dayLabel ?? `J${f.dayNumber}`;
const fixtureHref = (f: MyFixture) => `/equipes/${f.teamId}/journee/${f.dayNumber}${f.slot > 1 ? `?r=${f.slot}` : ''}`;
const fixtureKey = (f: MyFixture) => `${f.teamId}:${f.dayNumber}:${f.slot}`;

const ageLabel = (age: number) => `${age} an${age > 1 ? 's' : ''}`;

function names(list: string[]): string {
  if (list.length <= 2) return list.join(' et ');
  return `${list.slice(0, 2).join(', ')} et ${list.length - 2} autre${list.length > 3 ? 's' : ''}`;
}

export function buildBannerMessages(input: BannerInput): BannerMessage[] {
  const { today } = input;
  const messages: BannerMessage[] = [];

  // 1. Le capitaine et le vice-capitaine.
  for (const f of input.myFixtures.filter((f) => f.viewerIsStaff)) {
    if (f.dateSource !== 'captain' && daysUntil(f.weekStart, today) <= DATE_REMINDER_DAYS) {
      messages.push({
        id: `date:${fixtureKey(f)}`,
        kind: 'captain',
        title: 'Date de rencontre à saisir',
        text: `${f.teamName} · ${journee(f)} : la rencontre n'a pas encore de date dans l'application.`,
        action: { label: 'Saisir', href: fixtureHref(f) }
      });
      continue;
    }
    if (f.date && f.lineupStatus !== 'validated' && daysUntil(f.date.slice(0, 10), today) <= LINEUP_REMINDER_DAYS) {
      messages.push({
        id: `lineup:${fixtureKey(f)}:${f.date.slice(0, 10)}`,
        kind: 'captain',
        title: 'Composition à valider',
        text: `${f.teamName} · ${journee(f)} ${when(f.date, today)} : la composition n'est pas encore validée.`,
        action: { label: 'Composer', href: fixtureHref(f) }
      });
    }
  }

  // 2. Le joueur aligné, sur une composition publiée.
  for (const f of input.myFixtures) {
    if (!f.selected || f.lineupStatus !== 'validated') continue;
    const day = (f.date ?? f.weekStart).slice(0, 10);
    if (daysUntil(day, today) > SELECTION_DAYS) continue;
    const moment = f.date ? when(f.date, today) : `semaine du ${Number(f.weekStart.slice(8, 10))} ${MONTHS[Number(f.weekStart.slice(5, 7)) - 1]}`;
    messages.push({
      id: `selected:${fixtureKey(f)}:${f.slotLabel ?? ''}:${f.date ?? ''}`,
      kind: 'player',
      title: 'Vous êtes aligné',
      text: `${f.slotLabel ? `En ${f.slotLabel} a` : 'A'}vec ${f.teamName}${f.opponent ? ` contre ${f.opponent}` : ''}, ${moment}.`,
      action: { label: 'Voir', href: fixtureHref(f) }
    });
  }

  // 2 bis. Le tournoi du club a besoin de bras. Dans la bannière, deux appels, à deux
  // semaines puis à une semaine — chacun son identifiant, fermer le premier n'éteint pas le
  // second. Dans la cloche, l'appel reste, point rouge allumé, jusqu'au jour du tournoi.
  for (const t of input.tournaments ?? []) {
    const ahead = daysUntil(t.startsAt.slice(0, 10), today);
    if (ahead < 0 || ahead > 14) continue;
    const wave = ahead >= 8 ? 'J-14' : 'J-7';
    messages.push({
      id: `volunteer:${t.id}:${wave}`,
      inBanner: ahead >= 1,
      persistent: true,
      kind: 'volunteer',
      title: 'Le tournoi a besoin de vous',
      text: `${t.title}, ${when(t.startsAt, today)} : buvette, installation et rangement des terrains… Inscrivez-vous pour donner un coup de main.`,
      action: { label: "Je m'inscris", href: `#inscription:${t.id}` }
    });
  }

  // 3. L'argent.
  if (input.membershipRemainingCents > 0) {
    messages.push({
      id: `membership:${input.membershipRemainingCents}`,
      kind: 'payment',
      title: 'Cotisation à régler',
      text: `Il reste ${euros(input.membershipRemainingCents)} à régler sur votre cotisation.`,
      action: { label: 'Voir', href: '/mon-compte/cotisation' }
    });
  }
  if (input.ordersToPay.length > 0) {
    const total = input.ordersToPay.reduce((sum, o) => sum + o.totalAmountCents, 0);
    messages.push({
      id: `orders:${input.ordersToPay.map((o) => o.id).sort((a, b) => a - b).join(',')}`,
      kind: 'payment',
      title: input.ordersToPay.length === 1 ? 'Commande à régler' : 'Commandes à régler',
      text:
        input.ordersToPay.length === 1
          ? `Votre commande de ${euros(total)} est à régler.`
          : `${input.ordersToPay.length} commandes sont à régler (${euros(total)}).`,
      action: { label: 'Voir', href: '/mon-compte/commandes' }
    });
  }

  // 4. Le club.
  if (input.birthdays.length > 0) {
    messages.push({
      id: `birthdays:${today}`,
      kind: 'birthday',
      title: 'Joyeux anniversaire !',
      text:
        input.birthdays.length === 1
          ? `${input.birthdays[0].name} fête ses ${ageLabel(input.birthdays[0].age)} aujourd'hui.`
          : `${names(input.birthdays.map((b) => `${b.name} (${ageLabel(b.age)})`))} fêtent leur anniversaire aujourd'hui.`,
      action: { label: 'Fêter', href: '#confettis' }
    });
  }
  if (input.clubFixturesToday > 0) {
    messages.push({
      id: `match-day:${today}`,
      kind: 'club',
      title: 'Jour de match',
      text:
        input.clubFixturesToday === 1
          ? "Une équipe du club joue aujourd'hui : venez l'encourager !"
          : `${input.clubFixturesToday} équipes du club jouent aujourd'hui : venez les encourager !`,
      action: { label: 'Voir', href: '/agenda?vue=interclubs' }
    });
  }

  return messages;
}
