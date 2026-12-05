<script lang="ts">
  import { onMount } from 'svelte';
  import { EVENEMENT_ANNONCE, dureeAnnonce, reprendreAnnonceDifferee, type Annonce, type TonAnnonce } from '@nba/ui';
  import { CircleCheck, CircleX, Info, TriangleAlert } from '@lucide/svelte';

  /**
   * La bannière du résultat d'une action, émise par `annoncer()` depuis n'importe quelle île.
   *
   * Elle descend du haut de l'écran, comme la cloche et la recherche de l'en-tête, et non
   * du bas comme les messages (`MessageBanner`) : collée au bas, elle devait réserver la
   * hauteur de la barre d'onglets sous une ligne de texte, et recouvrait les boutons de bas
   * de page — ceux de la composition, justement pressés. Sa hauteur suit son contenu ; elle
   * se ferme à la croix ou d'un glissé vers le haut.
   *
   * Sa couleur est celle du ton : les messages gardent l'orange du club, une annonce prend
   * le rouge, l'ambre, le bleu ou le vert de référence du design system.
   *
   * Un succès ou une information s'efface seul ; une erreur ou un avertissement reste
   * jusqu'à la croix. Une nouvelle annonce remplace la précédente. Une annonce faite
   * juste avant un rechargement (`annoncerEtRecharger`) s'affiche au chargement suivant.
   *
   * Fonds pleins et contraste : le blanc sur l'ambre de référence tombe à 2,1:1, et sur le
   * vert à 2,5:1. L'avertissement garde donc son ambre avec un texte sombre ; les autres
   * tons sont assombris de 20 à 30 % sous un texte blanc (≥ 4,5:1). L'ambre assombri, lui,
   * virait au brun de l'orange du club : on l'aurait pris pour un message.
   */
  const TONS: Record<TonAnnonce, { fond: string; icone: typeof Info }> = {
    erreur: { fond: 'bg-[color-mix(in_srgb,var(--color-destructive)_80%,black)] text-white', icone: CircleX },
    avertissement: { fond: 'bg-warning text-black/85', icone: TriangleAlert },
    info: { fond: 'bg-[color-mix(in_srgb,var(--color-info)_75%,black)] text-white', icone: Info },
    succes: { fond: 'bg-[color-mix(in_srgb,var(--color-success)_70%,black)] text-white', icone: CircleCheck }
  };

  let courante = $state<(Annonce & { cle: number }) | null>(null);
  let visible = $state(false);
  /**
   * Masquée aux lecteurs d'écran une fois fermée seulement : pendant la montée, une région
   * `alert` encore `aria-hidden` risquait de n'être jamais lue.
   */
  let fermee = $state(false);
  /** Début d'un glissé sur la bannière : vers le haut, il la ferme. */
  let departY: number | null = null;
  let minuteur: ReturnType<typeof setTimeout> | undefined;
  let compteur = 0;

  function fermer() {
    clearTimeout(minuteur);
    visible = false;
    fermee = true;
  }

  function afficher(annonce: Annonce) {
    clearTimeout(minuteur);
    courante = { ...annonce, cle: ++compteur };
    fermee = false;
    // Le nœud vient d'être créé : on laisse une image passer, sinon la montée ne se joue pas.
    visible = false;
    requestAnimationFrame(() => requestAnimationFrame(() => (visible = true)));
    const duree = dureeAnnonce(courante.ton);
    if (duree) minuteur = setTimeout(fermer, duree);
  }

  onMount(() => {
    // Celle d'une action qui a rechargé la page (inscription, commande…).
    const differee = reprendreAnnonceDifferee();
    if (differee) afficher(differee);

    const recevoir = (evenement: Event) => {
      // Annulée = prise en charge : l'émetteur n'affiche pas son propre retour.
      evenement.preventDefault();
      afficher((evenement as CustomEvent<Annonce>).detail);
    };
    const echap = (e: KeyboardEvent) => e.key === 'Escape' && visible && fermer();
    window.addEventListener(EVENEMENT_ANNONCE, recevoir);
    window.addEventListener('keydown', echap);
    return () => {
      clearTimeout(minuteur);
      window.removeEventListener(EVENEMENT_ANNONCE, recevoir);
      window.removeEventListener('keydown', echap);
    };
  });

  const ton = $derived(courante ? TONS[courante.ton] : null);
</script>

{#if courante && ton}
  {@const Icone = ton.icone}
  <div
    class="annonce fixed inset-x-0 top-0 z-50"
    class:visible
    role={courante.ton === 'erreur' ? 'alert' : 'status'}
    aria-live={courante.ton === 'erreur' ? 'assertive' : 'polite'}
    aria-hidden={fermee}
    data-testid="annonce"
    data-ton={courante.ton}
    onpointerdown={(e) => (departY = e.clientY)}
    onpointerup={(e) => {
      if (departY !== null && e.clientY - departY < -30) fermer();
      departY = null;
    }}
  >
    <div class="annonce-corps shadow-[0_8px_24px_rgba(0,0,0,0.25)] {ton.fond}">
      <div class="mx-auto flex max-w-3xl items-center gap-3 px-4 sm:gap-4 sm:px-6">
        <span class="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-black/10">
          <Icone class="size-[22px]" aria-hidden="true" />
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-base font-bold leading-tight">{courante.titre}</p>
          {#if courante.texte}
            <p class="mt-0.5 text-sm leading-snug">{courante.texte}</p>
          {/if}
        </div>
        <button
          type="button"
          onclick={fermer}
          class="-mr-2 inline-flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-black/10"
          aria-label="Fermer ce message"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .annonce {
    transform: translateY(-100%);
    touch-action: pan-x;
    pointer-events: none;
    transition: transform 0.4s cubic-bezier(0.2, 0.9, 0.25, 1.05);
  }
  .annonce.visible {
    transform: translateY(0);
    pointer-events: auto;
  }
  /*
    Le haut sous l'encoche (zone sûre), les angles du bas arrondis au téléphone. À
    l'ordinateur, une bande à angles droits, d'un bord à l'autre.
  */
  .annonce-corps {
    border-radius: 0 0 1.25rem 1.25rem;
    padding-top: calc(env(safe-area-inset-top, 0px) + 0.75rem);
    padding-bottom: 0.75rem;
  }
  @media (min-width: 768px) {
    .annonce-corps {
      border-radius: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .annonce {
      transition: opacity 0.2s ease;
      transform: none;
      opacity: 0;
    }
    .annonce.visible {
      opacity: 1;
    }
  }
</style>
