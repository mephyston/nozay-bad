<script lang="ts">
  import { onMount } from 'svelte';
  import {
    ICONES,
    chargerMessages,
    inscrireAuRendezVous,
    marquerTousLus,
    messagesDuJour,
    oublierCache,
    retirerMessage
  } from '../lib/message-store.svelte';
  import { burstConfetti } from '../lib/confetti';

  /**
   * La cloche de l'en-tête : les messages du jour, à relire.
   *
   * La bannière du bas en montre un à la fois et on la ferme ; la cloche les garde tous pour
   * la journée, fermés compris — on ne perd pas une date à saisir parce qu'on a fermé la
   * bannière trop vite. Le point rouge dit qu'il en reste qu'on n'a ni ouverts ni fermés.
   *
   * Ouverte, elle reprend la bannière à l'envers : un panneau pleine largeur, de la couleur
   * du club, qui descend du haut de l'écran, chaque message avec son icône, son titre en gras,
   * son détail et son bouton. Un voile sombre derrière ; le toucher referme.
   */
  let { profil }: { profil: number } = $props();

  let ouvert = $state(false);
  /** Les inscriptions faites d'ici : le message affiche le retour à la place du bouton. */
  let retours = $state<Record<string, string>>({});

  const nonLus = $derived(messagesDuJour.messages.filter((m) => !messagesDuJour.lus.includes(m.id)).length);

  onMount(() => {
    chargerMessages(profil);
    const echap = (event: KeyboardEvent) => {
      if (event.key === 'Escape') ouvert = false;
    };
    document.addEventListener('keydown', echap);
    return () => document.removeEventListener('keydown', echap);
  });

  /**
   * L'en-tête est collant et fait son propre empilement : laissés dedans, le voile et le
   * panneau passeraient sous la barre d'onglets et sous la bannière. Ils sont donc déplacés
   * en fin de page.
   */
  function enFinDePage(node: HTMLElement) {
    document.body.appendChild(node);
    return { destroy: () => node.remove() };
  }

  function basculer() {
    ouvert = !ouvert;
    if (ouvert) marquerTousLus();
  }

  async function agir(event: MouseEvent, id: string, href: string) {
    if (href === '#confettis') {
      event.preventDefault();
      burstConfetti();
      return;
    }
    if (href.startsWith('#inscription:')) {
      event.preventDefault();
      const erreur = await inscrireAuRendezVous(Number(href.slice('#inscription:'.length)));
      retours = { ...retours, [id]: erreur ?? 'Merci ! Vous êtes inscrit au tournoi.' };
      oublierCache();
      if (!erreur) setTimeout(() => retirerMessage(id), 3000);
      return;
    }
    oublierCache();
  }
</script>

<button
  type="button"
  onclick={basculer}
  class="relative inline-flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
  aria-label={nonLus > 0 ? `Messages du jour, ${nonLus} non lu${nonLus > 1 ? 's' : ''}` : 'Messages du jour'}
  aria-expanded={ouvert}
  aria-haspopup="dialog"
>
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
  {#if nonLus > 0}
    <span class="absolute right-2 top-2 size-2.5 rounded-full bg-destructive ring-2 ring-background" aria-hidden="true"></span>
  {/if}
</button>

<!-- Le voile : un toucher n'importe où hors du panneau le referme. -->
<button
  use:enFinDePage
  type="button"
  class="voile fixed inset-0 z-[55] bg-black/40"
  class:ouvert
  onclick={() => (ouvert = false)}
  aria-label="Fermer les messages du jour"
  tabindex={ouvert ? 0 : -1}
></button>

<div use:enFinDePage class="panneau fixed inset-x-0 top-0 z-[60]" class:ouvert role="dialog" aria-modal="true" aria-label="Messages du jour" aria-hidden={!ouvert}>
  <div class="panneau-corps bg-primary text-primary-foreground shadow-[0_8px_24px_rgba(0,0,0,0.3)]">
    <div class="mx-auto max-w-3xl px-4 pb-4 sm:px-6">
      <div class="flex items-center justify-between py-2">
        <p class="text-base font-bold">Messages du jour</p>
        <button
          type="button"
          onclick={() => (ouvert = false)}
          class="-mr-2 inline-flex size-10 items-center justify-center rounded-full hover:bg-black/10"
          aria-label="Fermer"
          tabindex={ouvert ? 0 : -1}
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>

      {#if messagesDuJour.messages.length === 0}
        <p class="py-4 text-sm opacity-90">{messagesDuJour.charge ? 'Rien de nouveau aujourd’hui.' : 'Chargement…'}</p>
      {:else}
        <ul class="max-h-[65vh] divide-y divide-primary-foreground/20 overflow-y-auto">
          {#each messagesDuJour.messages as message (message.id)}
            <li class="flex items-center gap-3 py-3 sm:gap-4">
              <span class="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-foreground/15">
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={ICONES[message.kind]} /></svg>
              </span>
              <div class="min-w-0 flex-1">
                <p class="text-base font-bold leading-tight">{message.title}</p>
                <p class="mt-0.5 text-sm font-normal leading-snug opacity-95">{retours[message.id] ?? message.text}</p>
              </div>
              {#if message.action && !retours[message.id]}
                <a
                  href={message.action.href}
                  onclick={(event) => agir(event, message.id, message.action!.href)}
                  tabindex={ouvert ? 0 : -1}
                  class="inline-flex min-h-[44px] shrink-0 items-center rounded-full bg-primary-foreground px-4 text-sm font-bold text-primary shadow-sm sm:px-5"
                >
                  {message.action.label}
                </a>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  </div>
</div>

<style>
  .panneau {
    transform: translateY(-100%);
    pointer-events: none;
    transition: transform 0.45s cubic-bezier(0.2, 0.9, 0.25, 1.05);
  }
  .panneau.ouvert {
    transform: translateY(0);
    pointer-events: auto;
  }
  /* Les angles du bas arrondis, le haut collé au bord, sous la zone sûre de l'iPhone. */
  .panneau-corps {
    border-radius: 0 0 1.25rem 1.25rem;
    padding-top: env(safe-area-inset-top, 0px);
  }
  @media (min-width: 768px) {
    .panneau-corps {
      border-radius: 0;
    }
  }
  .voile {
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.3s ease;
  }
  .voile.ouvert {
    opacity: 1;
    pointer-events: auto;
  }
  @media (prefers-reduced-motion: reduce) {
    .panneau {
      transition: opacity 0.2s ease;
      transform: none;
      opacity: 0;
    }
    .panneau.ouvert {
      opacity: 1;
    }
  }
</style>
