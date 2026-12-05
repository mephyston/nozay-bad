import { parMoyenneElo } from '../../shared/elo';

/**
 * La page d'équipe de l'espace adhérent, en fonctions pures : l'effectif et ses
 * capitaines, puis le calendrier séparé entre ce qui vient et ce qui est passé.
 */

type Identite = { licence: string; firstName: string; lastName: string };
type Joueur = Identite & { eloAverage: number | null };

export type Role = 'Capitaine' | 'Vice-capitaine';

export interface MembreDEffectif<J> {
  /** Le joueur de l'effectif, ou l'identité seule d'un capitaine qui n'y figure pas. */
  joueur: J | Identite;
  role: Role | null;
  /** Capitaine sans place dans l'effectif (un coach qui ne joue pas) : ni classement ni lien. */
  horsEffectif: boolean;
}

/** Licences comparées sur huit chiffres : Poona les sert parfois sans les zéros de tête. */
const licence8 = (l: string) => String(l).replace(/\D/g, '').padStart(8, '0');
const memeLicence = (a: string, b: string) => licence8(a) === licence8(b);

/**
 * L'effectif, capitaine puis vice-capitaine en tête, le reste du plus fort au plus
 * faible.
 *
 * Le bloc « Staff » a disparu : la mention vit en face du nom. Un capitaine absent de
 * l'effectif y est quand même placé, avec son badge — sinon la page ne dirait plus à
 * qui s'adresser.
 */
export function effectifAvecRoles<J extends Joueur>(
  roster: J[],
  captain: Identite | null | undefined,
  viceCaptain: Identite | null | undefined
): MembreDEffectif<J>[] {
  const staff: MembreDEffectif<J>[] = [];
  const pris = new Set<J>();
  for (const [personne, role] of [[captain, 'Capitaine'], [viceCaptain, 'Vice-capitaine']] as const) {
    if (!personne) continue;
    const joueur = roster.find((p) => memeLicence(p.licence, personne.licence));
    if (joueur && pris.has(joueur)) continue;
    if (joueur) pris.add(joueur);
    staff.push({ joueur: joueur ?? personne, role, horsEffectif: !joueur });
  }
  const autres = roster
    .filter((p) => !pris.has(p))
    .sort(parMoyenneElo)
    .map((joueur) => ({ joueur, role: null, horsEffectif: false }));
  return [...staff, ...autres];
}

type Journee = { weekEnd: string; playedAt: string | null };

/**
 * Le jour où une journée cesse d'être à venir : celui de la rencontre, sinon le
 * dernier jour de sa semaine théorique tant qu'aucune date n'est saisie.
 */
export const dernierJour = (j: Journee): string => (j.playedAt ? j.playedAt.slice(0, 10) : j.weekEnd);

/**
 * Le calendrier en deux : les journées à venir dans l'ordre, la prochaine en tête, et
 * les passées, la plus récente d'abord — c'est la compo de la semaine dernière qu'on
 * vient rechercher. Une journée reste « à venir » tout le jour où elle se joue.
 *
 * @param aujourdhui le jour civil du club, `AAAA-MM-JJ`.
 */
export function journeesParEpoque<D extends Journee>(days: D[], aujourdhui: string): { aVenir: D[]; passees: D[] } {
  const aVenir: D[] = [];
  const passees: D[] = [];
  for (const d of days) (dernierJour(d) < aujourdhui ? passees : aVenir).push(d);
  return { aVenir, passees: passees.reverse() };
}
