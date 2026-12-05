import { afterEach, describe, expect, it, vi } from 'vitest';
import { EVENEMENT_ANNONCE, annoncer, annoncerEtRecharger, dureeAnnonce, reprendreAnnonceDifferee, type Annonce } from './annonce';

describe('annoncer', () => {
	let ecouteur: ((e: Event) => void) | null = null;
	afterEach(() => {
		if (ecouteur) window.removeEventListener(EVENEMENT_ANNONCE, ecouteur);
		ecouteur = null;
	});

	it("rend false quand aucune bannière n'écoute : l'appelant garde son retour dans la page", () => {
		expect(annoncer({ ton: 'succes', titre: 'Enregistré' })).toBe(false);
	});

	it('rend true quand une bannière la prend en charge, et lui transmet le message', () => {
		let recue: Annonce | null = null;
		ecouteur = (e) => {
			e.preventDefault();
			recue = (e as CustomEvent<Annonce>).detail;
		};
		window.addEventListener(EVENEMENT_ANNONCE, ecouteur);

		expect(annoncer({ ton: 'erreur', titre: 'Impossible', texte: 'Motif' })).toBe(true);
		expect(recue).toEqual({ ton: 'erreur', titre: 'Impossible', texte: 'Motif' });
	});

	it("ne fait disparaître seuls que les succès et les informations", () => {
		expect(dureeAnnonce('succes')).toBeGreaterThan(0);
		expect(dureeAnnonce('info')).toBeGreaterThan(0);
		expect(dureeAnnonce('erreur')).toBeNull();
		expect(dureeAnnonce('avertissement')).toBeNull();
	});
});

describe('annonce différée', () => {
	afterEach(() => {
		sessionStorage.clear();
		vi.unstubAllGlobals();
	});

	function stubReload() {
		const reload = vi.fn();
		vi.stubGlobal('location', { ...window.location, reload });
		return reload;
	}

	it('survit au rechargement et ne se lit qu\'une fois', () => {
		const reload = stubReload();
		annoncerEtRecharger({ ton: 'succes', titre: 'Inscription enregistrée' });

		expect(reload).toHaveBeenCalledOnce();
		expect(reprendreAnnonceDifferee()).toEqual({ ton: 'succes', titre: 'Inscription enregistrée' });
		expect(reprendreAnnonceDifferee()).toBeNull();
	});

	it('jette une annonce restée trop longtemps en attente', () => {
		stubReload();
		annoncerEtRecharger({ ton: 'succes', titre: 'Ancienne' });
		vi.setSystemTime(Date.now() + 60_000);

		expect(reprendreAnnonceDifferee()).toBeNull();
	});
});
