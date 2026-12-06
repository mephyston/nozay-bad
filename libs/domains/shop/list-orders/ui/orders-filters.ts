import type { OrderItem } from './orders-manager-types';
import { estPointableFournisseur, montantCents } from './orders-row-model';

/**
 * Les critères de contrôle de l'écran des commandes : la catégorie et le mois.
 *
 * Ils servent d'abord à pointer le relevé d'un prestataire — le cordeur envoie chaque
 * mois la liste des raquettes cordées. Le mois est celui de la **commande**, la seule
 * date que toutes portent : une raquette cordée peut attendre au club que l'adhérent
 * paie, ou que le bureau la passe en « Livrée », et le cordeur la facture quand même.
 * S'en tenir aux livrées en faisait disparaître du contrôle.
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

/**
 * Le règlement au fournisseur : « à régler » ne garde que les commandes validées pas
 * encore pointées — une demande en attente, refusée ou annulée ne lui a rien coûté.
 */
export type FiltreFournisseur = '' | 'a-regler' | 'regle';

export function correspondAuFournisseur(item: OrderItem, filtre: FiltreFournisseur): boolean {
  if (filtre === 'regle') return Boolean(item.order.supplierSettledAt);
  if (filtre === 'a-regler') return estPointableFournisseur(item) && !item.order.supplierSettledAt;
  return true;
}

export const OPTIONS_FOURNISSEUR: Option[] = [
  { value: '', label: 'Toutes' },
  { value: 'a-regler', label: 'À régler au fournisseur' },
  { value: 'regle', label: 'Réglées au fournisseur' }
];

/** « 2026-11 » : le mois de la commande, à l'heure du navigateur — celle du bureau. */
export function moisDeCommande(item: OrderItem): string | null {
  const d = new Date(item.order.createdAt);
  if (isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** « novembre 2026 ». */
export function libelleDeMois(mois: string): string {
  const [annee, m] = mois.split('-').map(Number);
  const nom = new Date(Date.UTC(annee, m - 1, 1)).toLocaleDateString('fr-FR', { month: 'long', timeZone: 'UTC' });
  return `${nom} ${annee}`;
}

/** Les mois où une commande a été passée, du plus récent au plus ancien. */
export function moisDeCommandeConnus(items: OrderItem[]): Option[] {
  const vus = new Set<string>();
  for (const item of items) {
    const m = moisDeCommande(item);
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
