import type { OrderItem } from './orders-manager-types';
import { montantCents } from './orders-row-model';

/**
 * Les critères de contrôle de l'écran des commandes : la catégorie et le mois de remise.
 *
 * Ils servent d'abord à pointer le relevé d'un prestataire — le cordeur envoie chaque
 * mois la liste des raquettes cordées. Sa date est celle de la pose ; la nôtre qui s'en
 * approche le plus est la **remise** (`deliveredAt`), et non la commande : une raquette
 * commandée le 30 octobre et cordée le 3 novembre est facturée en novembre.
 */

type Option = { value: string; label: string };

/** La famille de l'article commandé (« Cordages »), telle que l'API la sert. */
export const categorieDeCommande = (item: OrderItem): string | null =>
  item.product?.categoryLabel?.trim() || null;

/** Les catégories effectivement commandées, dans l'ordre alphabétique. */
export function categoriesCommandees(items: OrderItem[]): Option[] {
  const vues = new Set<string>();
  for (const item of items) {
    const c = categorieDeCommande(item);
    if (c) vues.add(c);
  }
  return [...vues].sort((a, b) => a.localeCompare(b, 'fr')).map((c) => ({ value: c, label: c }));
}

/** « 2026-11 » : le mois où l'article a été remis ; `null` tant qu'il ne l'est pas. */
export function moisDeRemise(item: OrderItem): string | null {
  const d = item.order.deliveredAt;
  return d && /^\d{4}-\d{2}/.test(d) ? d.slice(0, 7) : null;
}

/** « novembre 2026 ». */
export function libelleDeMois(mois: string): string {
  const [annee, m] = mois.split('-').map(Number);
  const nom = new Date(Date.UTC(annee, m - 1, 1)).toLocaleDateString('fr-FR', { month: 'long', timeZone: 'UTC' });
  return `${nom} ${annee}`;
}

/** Les mois où une remise a eu lieu, du plus récent au plus ancien. */
export function moisDeRemiseConnus(items: OrderItem[]): Option[] {
  const vus = new Set<string>();
  for (const item of items) {
    const m = moisDeRemise(item);
    if (m) vus.add(m);
  }
  return [...vus].sort().reverse().map((m) => ({ value: m, label: libelleDeMois(m) }));
}

/** Ce que pèse une liste : le nombre d'articles (quantités comprises) et le montant. */
export function totalDe(items: OrderItem[]): { commandes: number; articles: number; cents: number } {
  let articles = 0;
  let cents = 0;
  for (const item of items) {
    articles += item.order.quantity ?? 1;
    cents += montantCents(item);
  }
  return { commandes: items.length, articles, cents };
}
