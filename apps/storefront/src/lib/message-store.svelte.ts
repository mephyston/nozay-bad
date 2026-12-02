import type { BannerMessage } from './banner-messages';

/**
 * Les messages du jour, partagés par le bandeau (`MessageBanner`) et la cloche de l'en-tête
 * (`NotificationBell`) : deux îlots de la même page, un seul état — le module n'est chargé
 * qu'une fois.
 *
 * - `messages` : lus une fois par quart d'heure et par profil, gardés en `sessionStorage`.
 * - `fermes` : fermés dans le bandeau, ils n'y reviennent plus (tant qu'ils disent la même chose).
 * - `lus` : vus dans la cloche ou fermés dans le bandeau ; le point rouge compte les autres.
 *
 * La cloche montre tous les messages du jour, fermés compris : fermer la bannière ne fait pas
 * perdre l'information.
 */

const CACHE = 'nba:bandeau';
const FERMES = 'nba:bandeau-fermes';
const LUS = 'nba:bandeau-lus';
const DUREE = 15 * 60 * 1000;
/** Les cent derniers suffisent : un identifiant plus ancien ne reviendra pas. */
const MEMOIRE = 100;

function lire<T>(stockage: () => Storage, cle: string): T | null {
  try {
    const brut = stockage().getItem(cle);
    return brut ? (JSON.parse(brut) as T) : null;
  } catch {
    return null;
  }
}

function ecrire(stockage: () => Storage, cle: string, valeur: unknown) {
  try {
    stockage().setItem(cle, JSON.stringify(valeur));
  } catch {}
}

const session = () => sessionStorage;
const local = () => localStorage;

export const messagesDuJour = $state({
  messages: [] as BannerMessage[],
  fermes: [] as string[],
  lus: [] as string[],
  charge: false
});

let enCours: Promise<void> | null = null;

let surveillance = false;

/**
 * Toute écriture faite depuis l'espace adhérent périme les messages : s'inscrire à un
 * rendez-vous, s'en désinscrire, saisir une date, régler une commande… La liste gardée pour
 * le quart d'heure est donc oubliée dès qu'une requête autre qu'une lecture part vers le
 * site, et la page suivante relit l'état à jour.
 */
function surveillerLesEcritures() {
  if (surveillance || typeof window === 'undefined') return;
  surveillance = true;
  const original = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      const url = new URL(input instanceof Request ? input.url : String(input), window.location.href);
      if (url.origin === window.location.origin) oublierCache();
    }
    return original(input, init);
  };
}

/** Charge une fois par page, quel que soit le nombre d'îlots qui le demandent. */
export function chargerMessages(profil: number): Promise<void> {
  surveillerLesEcritures();
  if (enCours) return enCours;
  messagesDuJour.fermes = lire<string[]>(local, FERMES) ?? [];
  messagesDuJour.lus = lire<string[]>(local, LUS) ?? [];
  enCours = (async () => {
    const memo = lire<{ profil: number; at: number; data: BannerMessage[] }>(session, CACHE);
    if (memo && memo.profil === profil && Date.now() - memo.at < DUREE) {
      messagesDuJour.messages = memo.data;
    } else {
      try {
        const res = await fetch('/api/bandeau', { headers: { Accept: 'application/json' } });
        const data = res.ok ? (((await res.json()) as { data?: BannerMessage[] }).data ?? []) : [];
        ecrire(session, CACHE, { profil, at: Date.now(), data });
        messagesDuJour.messages = data;
      } catch {
        messagesDuJour.messages = [];
      }
    }
    messagesDuJour.charge = true;
  })();
  return enCours;
}

const ajouter = (liste: string[], ids: string[]) => [...liste.filter((id) => !ids.includes(id)), ...ids].slice(-MEMOIRE);

/** Fermé dans le bandeau : il n'y revient plus, et compte comme lu. */
export function fermerMessage(id: string) {
  messagesDuJour.fermes = ajouter(messagesDuJour.fermes, [id]);
  messagesDuJour.lus = ajouter(messagesDuJour.lus, [id]);
  ecrire(local, FERMES, messagesDuJour.fermes);
  ecrire(local, LUS, messagesDuJour.lus);
}

/** Ce dont le message parlait est fait (une inscription) : il quitte la bannière et la cloche. */
export function retirerMessage(id: string) {
  messagesDuJour.messages = messagesDuJour.messages.filter((m) => m.id !== id);
  oublierCache();
}

/** Ce que la bannière peut montrer : ni fermé, ni réservé à la cloche. */
export function messagesDeLaBanniere() {
  return messagesDuJour.messages.filter((m) => m.inBanner !== false && !messagesDuJour.fermes.includes(m.id));
}

/** Ce qui allume le point rouge : jamais vu, ou persistant (le tournoi, tant qu'on ne s'y est pas inscrit). */
export function nombreNonLus() {
  return messagesDuJour.messages.filter((m) => m.persistent || !messagesDuJour.lus.includes(m.id)).length;
}

/** La cloche ouverte : tout ce qu'elle montre est lu. */
export function marquerTousLus() {
  messagesDuJour.lus = ajouter(
    messagesDuJour.lus,
    messagesDuJour.messages.map((m) => m.id)
  );
  ecrire(local, LUS, messagesDuJour.lus);
}

/** Après une action suivie : la page suivante relira l'état à jour. */
export function oublierCache() {
  try {
    sessionStorage.removeItem(CACHE);
  } catch {}
}

/**
 * Inscrit le profil actif à un rendez-vous, par la page du calendrier qui le fait déjà pour
 * le bouton « Je m'inscris » : l'identité vient de la session, jamais du navigateur.
 * Rend le message d'erreur, ou `null` si c'est fait.
 */
export async function inscrireAuRendezVous(eventId: number): Promise<string | null> {
  try {
    const res = await fetch('/agenda', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'register', eventId, guests: 0 })
    });
    if (res.ok) return null;
    const payload = (await res.json().catch(() => ({}))) as { error?: string };
    return payload.error ?? "L'inscription a échoué.";
  } catch {
    return "L'inscription a échoué.";
  }
}

/** Le tracé d'icône de chaque nature de message (24 × 24, trait). */
export const ICONES: Record<BannerMessage['kind'], string> = {
  captain: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  player: 'M20 6 9 17l-5-5',
  volunteer: 'M11 14h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 16M7 20l1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9M2 15l6 6',
  payment: 'M2 7h20v12H2zM2 11h20',
  birthday: 'M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1M2 21h20M7 8v3M12 8v3M17 8v3M7 4h.01M12 4h.01M17 4h.01',
  club: 'M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M18 2H6v7a6 6 0 0 0 12 0V2Z'
};
