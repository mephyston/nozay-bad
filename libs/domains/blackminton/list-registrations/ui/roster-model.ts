import { correspondA, type ListRowModel, type Tone } from '@nba/ui';
import { TEAM_MAX } from '../../shared/teams';
import { paymentDisplay } from '../../shared/payments';
import { euros, FORMULA_LABELS as FORMULES, LEVEL_LABELS } from '../../shared/labels';
import type { Roster, RosterGroup, RosterPlayer } from '../dto';

/** Une ligne de la liste des inscrits : un joueur, rangé sous le groupe de son inscripteur. */
export interface RosterLine extends ListRowModel {
  id: number;
  groupKey: string;
  /** Le groupe que l'accueil ouvre : celui de l'inscripteur. */
  leadId: number;
}

/** La section qui réunit les inscriptions individuelles : une section chacune émiettait la liste. */
export const SOLO = 'individuelles';

const keyOf = (g: RosterGroup) => (g.players.length === 1 ? SOLO : String(g.leadId));

export { TEAM_MAX };

export { euros };

function equipe(p: RosterPlayer): string {
  if (p.formula === 'free_play') return '';
  if (!p.teamName) return " · en recherche d'équipe";
  return ` · ${p.teamName}${p.isCaptain ? ' (capitaine)' : ''}`;
}

function accueil(p: RosterPlayer): Pick<RosterLine, 'value' | 'valueTone' | 'valueCaption'> {
  const d = paymentDisplay(p.payment, p.priceCents);
  return { value: d.value, valueTone: d.tone, valueCaption: d.caption };
}

export function toLine(p: RosterPlayer, group: RosterGroup): RosterLine {
  const niveau = p.level ? ` ${LEVEL_LABELS[p.level].toLowerCase()}` : '';
  // Le consentement photo est facultatif : l'organisateur doit voir qui l'a refusé (RF-BLK-008).
  const photo = p.photoConsent ? '' : ' · pas de photo';
  return {
    id: p.id,
    groupKey: keyOf(group),
    leadId: group.leadId,
    title: `${p.firstName} ${p.lastName}`,
    ...accueil(p),
    // L'âge et l'adresse passent en sous-titre : à droite, l'état du paiement.
    subtitle: `${FORMULES[p.formula]}${niveau}${equipe(p)}${photo}${p.isMinor ? ' · mineur' : p.email ? ` · ${p.email}` : ''}`
  };
}

/** Les groupes dont un joueur correspond à la recherche (nom, prénom, adresse, équipe), entiers. */
export function filterGroups(groups: RosterGroup[], terme: string): RosterGroup[] {
  if (!terme.trim()) return groups;
  return groups.filter((g) => g.players.some((p) => correspondA(terme, p.firstName, p.lastName, `${p.firstName} ${p.lastName}`, p.email ?? '', p.teamName ?? '')));
}

/** Les groupes d'abord, puis les inscriptions individuelles réunies en une section. */
export function lines(groups: RosterGroup[]): RosterLine[] {
  const ordered = [...groups.filter((g) => g.players.length > 1), ...groups.filter((g) => g.players.length === 1)];
  return ordered.flatMap((g) => g.players.map((p) => toLine(p, g)));
}

/**
 * L'intitulé d'un groupe. Pas le nom complet de qui l'a ouvert : il est repris juste dessous,
 * sur sa propre ligne, et le titre passait pour un groupe de plus. Un joueur seul n'a pas de
 * groupe à annoncer.
 */
export function groupLabel(groups: RosterGroup[], key: string): string {
  if (key === SOLO) {
    const n = groups.filter((g) => g.players.length === 1).length;
    return n > 1 ? `Inscriptions individuelles · ${n} joueurs` : 'Inscription individuelle';
  }
  const g = groups.find((x) => String(x.leadId) === key);
  if (!g) return '';
  const lead = g.players[0];
  const de = /^[aeiouyhàâäéèêëîïôöûü]/i.test(lead.firstName) ? "d'" : 'de ';
  return `Groupe ${de}${lead.firstName} · ${g.players.length} joueurs`;
}

/** À droite de l'intitulé : ce que le groupe doit encore, ou « réglé ». */
export const groupTotal = (groups: RosterGroup[], key: string) => {
  const membres = key === SOLO ? groups.filter((g) => g.players.length === 1) : groups.filter((x) => String(x.leadId) === key);
  if (membres.length === 0) return undefined;
  const due = membres.reduce((s, g) => s + g.dueCents, 0);
  return due > 0 ? `${euros(due)} à encaisser` : 'réglé';
};

/** Les chiffres en tête d'écran. */
export function summary(r: Roster): { label: string; value: string; tone?: Tone }[] {
  const c = r.counts;
  return [
    { label: 'Inscrits', value: String(c.players) },
    { label: 'Jeu libre / Tournoi / Les deux', value: `${c.freePlay} / ${c.tournament} / ${c.both}` },
    { label: 'Équipes', value: c.incompleteTeams ? `${c.teams} (${c.incompleteTeams} incomplète${c.incompleteTeams > 1 ? 's' : ''})` : String(c.teams) },
    { label: "En recherche d'équipe", value: String(c.seeking), tone: c.seeking ? 'warning' : undefined },
    { label: 'Présents', value: `${r.desk.present} / ${c.players}` },
    { label: 'Espèces / SumUp', value: `${euros(r.desk.cashCents)} / ${euros(r.desk.sumupCents)}` },
    { label: 'Reste à encaisser', value: euros(r.desk.dueCents), tone: r.desk.dueCents ? 'warning' : undefined }
  ];
}
