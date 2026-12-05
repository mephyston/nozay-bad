/**
 * Annonce du résultat d'une action : « Composition publiée », « Enregistrement impossible ».
 *
 * L'espace adhérent n'a ni `Toaster` ni `GlobalConfirm` : chaque écran affichait son
 * retour dans un encadré à lui, souvent loin du bouton pressé. L'app qui veut une bannière
 * commune l'écoute ; le composant métier, lui, ne sait pas où il est monté.
 *
 * Le canal est un événement de fenêtre, pas un store : chaque île Astro peut embarquer sa
 * propre copie de ce module, et un store partagé ne le serait alors plus.
 *
 * `annoncer()` rend `true` si une bannière l'a pris en charge (elle annule l'événement).
 * Sans elle — un écran monté ailleurs —, l'appelant garde son retour dans la page.
 */

export const EVENEMENT_ANNONCE = 'nba:annonce';

/**
 * Le ton suit les couleurs de référence du design system : `erreur` = destructive,
 * `avertissement` = warning, `info` = info, `succes` = success.
 */
export type TonAnnonce = 'succes' | 'erreur' | 'avertissement' | 'info';

export interface Annonce {
	ton: TonAnnonce;
	titre: string;
	texte?: string;
}

export function annoncer(annonce: Annonce): boolean {
	if (typeof window === 'undefined') return false;
	const evenement = new CustomEvent<Annonce>(EVENEMENT_ANNONCE, { detail: annonce, cancelable: true });
	return !window.dispatchEvent(evenement);
}

/** Une erreur reste jusqu'à la croix : un refus qui s'efface seul est un refus qu'on manque. */
export function dureeAnnonce(ton: TonAnnonce): number | null {
	return ton === 'succes' ? 4000 : ton === 'info' ? 6000 : null;
}

/*
 * Annonce différée : pour un écran qui recharge la page après l'action (les compteurs
 * ont bougé pour tout le monde). Une annonce émise juste avant le rechargement mourrait
 * avec lui ; elle attend donc en `sessionStorage`, et la bannière la reprend au montage.
 */
const CLE_DIFFEREE = 'nba:annonce';
/** Au-delà, une annonce restée en attente parle d'autre chose : on la jette. */
const AGE_MAX_MS = 30_000;

/** Met l'annonce en attente puis recharge la page. */
export function annoncerEtRecharger(annonce: Annonce): void {
	try {
		sessionStorage.setItem(CLE_DIFFEREE, JSON.stringify({ ...annonce, le: Date.now() }));
	} catch {
		/* stockage refusé (navigation privée) : on recharge quand même, sans annonce */
	}
	window.location.reload();
}

/** L'annonce en attente, une seule fois : la lire la retire. */
export function reprendreAnnonceDifferee(): Annonce | null {
	try {
		const brut = sessionStorage.getItem(CLE_DIFFEREE);
		if (!brut) return null;
		sessionStorage.removeItem(CLE_DIFFEREE);
		const { le, ...annonce } = JSON.parse(brut) as Annonce & { le: number };
		return Date.now() - le <= AGE_MAX_MS ? annonce : null;
	} catch {
		return null;
	}
}
