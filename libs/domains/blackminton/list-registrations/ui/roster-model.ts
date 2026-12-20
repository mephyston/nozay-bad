import { correspondA, type ListRowModel, type Tone } from '@nba/ui';
import { TEAM_MAX } from '../../shared/teams';
import { paymentDisplay } from '../../shared/payments';
import type { Roster, RosterGroup, RosterPlayer } from '../dto';

/** Une ligne de la liste des inscrits : un joueur, rangé sous le groupe de son inscripteur. */
export interface RosterLine extends ListRowModel {
  id: number;
  groupKey: string;
}

const FORMULES: Record<RosterPlayer['formula'], string> = { free_play: 'Jeu libre', tournament: 'Tournoi', both: 'Les deux' };
const NIVEAUX: Record<string, string> = { beginner: 'débutant', intermediate: 'intermédiaire', confirmed: 'confirmé' };

export { TEAM_MAX };

export const euros = (cents: number) => `${(cents / 100).toFixed(2).replace('.', ',').replace(',00', '')} €`;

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
  const niveau = p.level ? ` ${NIVEAUX[p.level]}` : '';
  // Le consentement photo est facultatif : l'organisateur doit voir qui l'a refusé (RF-BLK-008).
  const photo = p.photoConsent ? '' : ' · pas de photo';
  return {
    id: p.id,
    groupKey: String(group.leadId),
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

export function lines(groups: RosterGroup[]): RosterLine[] {
  return groups.flatMap((g) => g.players.map((p) => toLine(p, g)));
}

/** L'intitulé d'un groupe : celui qui l'a ouvert, le nombre de joueurs et ce qu'ils doivent. */
export function groupLabel(groups: RosterGroup[], key: string): string {
  const g = groups.find((x) => String(x.leadId) === key);
  if (!g) return '';
  const lead = g.players[0];
  return g.players.length > 1 ? `${lead.firstName} ${lead.lastName} · ${g.players.length} joueurs` : `${lead.firstName} ${lead.lastName}`;
}

/** À droite de l'intitulé : ce que le groupe doit encore, ou « réglé ». */
export const groupTotal = (groups: RosterGroup[], key: string) => {
  const g = groups.find((x) => String(x.leadId) === key);
  if (!g) return undefined;
  return g.dueCents > 0 ? `${euros(g.dueCents)} à encaisser` : 'réglé';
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
