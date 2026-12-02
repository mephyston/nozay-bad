<script lang="ts">
  import { onMount } from 'svelte';
  import { ICONES, chargerMessages, fermerMessage, inscrireAuRendezVous, messagesDuJour, oublierCache, retirerMessage } from '../lib/message-store.svelte';
  import { fly } from 'svelte/transition';
  import { burstConfetti } from '../lib/confetti';

  /**
   * Le bandeau de messages : une bannière pleine largeur qui monte du bas de l'écran, un
   * message à la fois — une date de rencontre à saisir, une sélection, une commande à régler,
   * les anniversaires du jour. Les messages viennent de `/api/bandeau` (`lib/banner-messages.ts`).
   *
   * Sa forme est celle des bannières d'alerte des sites d'information sportive : collée au bas
   * de l'écran, sur toute sa largeur, la barre d'onglets du téléphone flottant par-dessus. Une
   * icône, un titre en gras, le détail, un bouton, et une croix.
   *
   * - Lus une fois par quart d'heure et par profil (`lib/message-store.svelte.ts`, partagé
   *   avec la cloche de l'en-tête) : changer de page ne relance pas l'API, donc pas D1.
   * - Fermé, un message ne revient pas sur cet appareil. Son identifiant change avec ce qu'il
   *   dit : une autre date, un autre montant le font revenir. La cloche le garde pour la journée.
   * - Suivre son action ne le ferme pas — s'il reste à faire, il reste là —, mais la page
   *   suivante relit l'état à jour.
   * - Plusieurs messages : des flèches passent de l'un à l'autre.
   * - Restée ouverte, elle suit l'adhérent de page en page sans réapparaître : déjà en place
   *   sur la page suivante, sans délai ni glissement.
   * - Un anniversaire fait exploser des confettis sur tout l'écran, une fois par jour et par
   *   appareil ; « Fêter » les relance.
   */
  let { profil }: { profil: number } = $props();

  const FETE = 'nba:confettis';
  /** Le message à l'écran quand on a quitté la page : il reprend sa place sur la suivante. */
  const AFFICHE = 'nba:bandeau-affiche';

  let visible = $state(false);
  /** Le temps d'une image : posée d'emblée, sans glisser depuis le bas. */
  let instant = $state(false);

  function memoriserAffiche(id: string | null) {
    try {
      if (id) sessionStorage.setItem(AFFICHE, id);
      else sessionStorage.removeItem(AFFICHE);
    } catch {}
  }
  function dejaAffiche(): string | null {
    try {
      return sessionStorage.getItem(AFFICHE);
    } catch {
      return null;
    }
  }

  const restants = $derived(messagesDuJour.messages.filter((m) => !messagesDuJour.fermes.includes(m.id)));
  /** Le message montré parmi ceux qui restent ; les flèches le font tourner. */
  let rang = $state(0);
  /** Le sens du dernier passage, pour faire glisser le message suivant du bon côté. */
  let sens = $state(1);
  const courant = $derived(restants.length > 0 ? restants[Math.min(rang, restants.length - 1)] : null);

  function passer(pas: number) {
    if (restants.length < 2) return;
    sens = pas;
    rang = (Math.min(rang, restants.length - 1) + pas + restants.length) % restants.length;
    memoriserAffiche(courant?.id ?? null);
    feterSiNouveau();
  }

  /** Les confettis d'un anniversaire, une fois par jour sur cet appareil. */
  function feterSiNouveau() {
    if (courant?.kind !== 'birthday') return;
    try {
      if (localStorage.getItem(FETE) === courant.id) return;
      localStorage.setItem(FETE, courant.id);
    } catch {}
    setTimeout(() => burstConfetti(), 350);
  }

  function montrer() {
    visible = true;
    memoriserAffiche(courant?.id ?? null);
    feterSiNouveau();
  }

  onMount(() => {
    let minuteur: ReturnType<typeof setTimeout> | undefined;
    chargerMessages(profil).then(() => {
      const affiche = dejaAffiche();
      const retrouve = restants.findIndex((m) => m.id === affiche);
      if (retrouve >= 0) {
        rang = retrouve;
        // Restée ouverte sur la page précédente : elle est déjà là, elle ne réapparaît pas.
        instant = true;
        visible = true;
        requestAnimationFrame(() => requestAnimationFrame(() => (instant = false)));
        return;
      }
      // Un temps pour que la page se pose : la bannière arrive, elle ne s'impose pas au chargement.
      minuteur = setTimeout(montrer, 1200);
    });
    return () => clearTimeout(minuteur);
  });

  function fermer() {
    if (!courant) return;
    const id = courant.id;
    visible = false;
    memoriserAffiche(null);
    setTimeout(() => {
      fermerMessage(id);
      rang = Math.min(rang, Math.max(0, restants.length - 1));
      if (restants.length > 0) setTimeout(montrer, 250);
    }, 400);
  }

  /** Le retour d'une inscription faite depuis la bannière, à la place du texte. */
  let retour = $state<{ id: string; texte: string } | null>(null);
  let occupe = $state(false);

  /**
   * L'action suivie ne ferme pas le message : s'il reste à faire, il reste là. La page
   * suivante relit seulement l'état à jour — une date saisie entre-temps le fait disparaître.
   * Deux actions ne quittent pas la page : les confettis, et l'inscription à un rendez-vous,
   * faite sur place — c'est alors fait, le message remercie puis se retire.
   */
  async function agir(event: MouseEvent) {
    const href = courant?.action?.href ?? '';
    if (href === '#confettis') {
      event.preventDefault();
      burstConfetti();
      return;
    }
    if (href.startsWith('#inscription:') && courant) {
      event.preventDefault();
      if (occupe) return;
      occupe = true;
      const message = courant;
      const erreur = await inscrireAuRendezVous(Number(href.slice('#inscription:'.length)));
      occupe = false;
      oublierCache();
      if (erreur) {
        retour = { id: message.id, texte: erreur };
        return;
      }
      retour = { id: message.id, texte: 'Merci ! Vous êtes inscrit au tournoi.' };
      setTimeout(() => {
        visible = false;
        memoriserAffiche(null);
        setTimeout(() => {
          retirerMessage(message.id);
          retour = null;
          rang = Math.min(rang, Math.max(0, restants.length - 1));
          if (restants.length > 0) setTimeout(montrer, 250);
        }, 400);
      }, 3000);
      return;
    }
    oublierCache();
  }
</script>

{#if courant}
  <div class="banniere fixed inset-x-0 bottom-0 z-40" class:visible class:instant role="status" aria-live="polite" aria-hidden={!visible}>
    <div class="banniere-corps bg-primary text-primary-foreground shadow-[0_-8px_24px_rgba(0,0,0,0.25)]">
      <!--
        Icône, texte, bouton, croix — sur une seule ligne, chacun à sa place, rien en
        superposition : le texte passe à la ligne plutôt que le bouton.
      -->
      <div class="mx-auto flex max-w-3xl items-center gap-3 px-4 pt-4 sm:gap-4 sm:px-6">
        {#key courant.id}
          <div class="flex min-w-0 flex-1 items-center gap-3 sm:gap-4" in:fly={{ x: 40 * sens, duration: 250 }}>
          <span class="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-foreground/15">
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={ICONES[courant.kind]} /></svg>
          </span>
          <div class="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
            <div class="min-w-0 flex-1">
              <p class="text-base font-bold leading-tight">{courant.title}</p>
              <p class="mt-0.5 text-sm font-normal leading-snug opacity-95">{retour?.id === courant.id ? retour.texte : courant.text}</p>
            </div>
            {#if courant.action && retour?.id !== courant.id}
              <a
                href={courant.action.href}
                onclick={agir}
                aria-busy={occupe}
                class="inline-flex min-h-[44px] shrink-0 items-center rounded-full bg-primary-foreground px-4 text-sm font-bold text-primary shadow-sm sm:px-5"
              >
                {courant.action.label}
              </a>
            {/if}
          </div>
          </div>
        {/key}
        <!-- La croix, et les flèches quand plusieurs messages attendent. -->
        <div class="-mr-2 flex shrink-0 flex-col items-center gap-0.5 self-stretch justify-center">
          <button
            type="button"
            onclick={fermer}
            class="inline-flex size-9 items-center justify-center rounded-full hover:bg-black/10"
            aria-label="Fermer ce message"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
          {#if restants.length > 1}
            <div class="flex items-center">
              <button type="button" onclick={() => passer(-1)} class="inline-flex size-8 items-center justify-center rounded-full hover:bg-black/10" aria-label="Message précédent">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
              </button>
              <button type="button" onclick={() => passer(1)} class="inline-flex size-8 items-center justify-center rounded-full hover:bg-black/10" aria-label="Message suivant">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
              </button>
            </div>
          {/if}
        </div>
      </div>
    </div>
  </div>
{/if}

<style>
  .banniere {
    transform: translateY(100%);
    pointer-events: none;
    transition: transform 0.5s cubic-bezier(0.2, 0.9, 0.25, 1.05);
  }
  .banniere.visible {
    transform: translateY(0);
    pointer-events: auto;
  }
  .banniere.instant {
    transition: none;
  }
  /*
    Les angles du haut arrondis, le bas collé au bord. Au téléphone, la barre d'onglets
    flotte par-dessus le bas de la bannière : le contenu se tient au-dessus d'elle.
  */
  .banniere-corps {
    border-radius: 1.25rem 1.25rem 0 0;
    padding-bottom: calc(4.25rem + env(safe-area-inset-bottom, 0px) + 1.25rem);
  }
  /* À l'ordinateur, pas de barre d'onglets : une bande à angles droits, d'un bord à l'autre. */
  @media (min-width: 768px) {
    .banniere-corps {
      border-radius: 0;
      padding-bottom: calc(1rem + env(safe-area-inset-bottom, 0px));
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .banniere {
      transition: opacity 0.2s ease;
      transform: none;
      opacity: 0;
    }
    .banniere.visible {
      opacity: 1;
    }
  }
</style>
