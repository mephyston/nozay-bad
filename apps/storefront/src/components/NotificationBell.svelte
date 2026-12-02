<script lang="ts">
  import { onMount } from 'svelte';
  import { ICONES, actionSuivie, chargerMessages, marquerTousLus, messagesDuJour } from '../lib/message-store.svelte';
  import { burstConfetti } from '../lib/confetti';

  /**
   * La cloche de l'en-tête : les messages du jour, à relire.
   *
   * Le bandeau en montre un à la fois et on le ferme ; la cloche les garde tous pour la
   * journée, fermés compris — on ne perd pas une date à saisir parce qu'on a fermé la bannière
   * trop vite. Le point rouge dit qu'il en reste qu'on n'a ni ouverts ni fermés.
   */
  let { profil }: { profil: number } = $props();

  let ouvert = $state(false);
  let racine: HTMLDivElement | undefined = $state();

  const nonLus = $derived(messagesDuJour.messages.filter((m) => !messagesDuJour.lus.includes(m.id)).length);

  onMount(() => {
    chargerMessages(profil);
    const dehors = (event: MouseEvent) => {
      if (ouvert && racine && !racine.contains(event.target as Node)) ouvert = false;
    };
    const echap = (event: KeyboardEvent) => {
      if (event.key === 'Escape') ouvert = false;
    };
    document.addEventListener('click', dehors);
    document.addEventListener('keydown', echap);
    return () => {
      document.removeEventListener('click', dehors);
      document.removeEventListener('keydown', echap);
    };
  });

  function agir(event: MouseEvent, id: string, href: string) {
    if (href === '#confettis') {
      event.preventDefault();
      burstConfetti();
      return;
    }
    actionSuivie(id);
  }

  function basculer() {
    ouvert = !ouvert;
    if (ouvert) marquerTousLus();
  }
</script>

<div class="relative" bind:this={racine}>
  <button
    type="button"
    onclick={basculer}
    class="relative inline-flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
    aria-label={nonLus > 0 ? `Messages du jour, ${nonLus} non lu${nonLus > 1 ? 's' : ''}` : 'Messages du jour'}
    aria-expanded={ouvert}
    aria-haspopup="true"
  >
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
    {#if nonLus > 0}
      <span class="absolute right-2 top-2 size-2.5 rounded-full bg-red-600 ring-2 ring-background" aria-hidden="true"></span>
    {/if}
  </button>

  {#if ouvert}
    <div
      class="fixed inset-x-3 top-[calc(3.75rem+env(safe-area-inset-top,0px))] z-50 overflow-hidden rounded-xl border border-border bg-card shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96"
      role="dialog"
      aria-label="Messages du jour"
    >
      <p class="border-b border-border px-4 py-2.5 text-sm font-semibold text-foreground">Messages du jour</p>
      {#if messagesDuJour.messages.length === 0}
        <p class="px-4 py-6 text-center text-sm text-muted-foreground">
          {messagesDuJour.charge ? 'Rien de nouveau aujourd’hui.' : 'Chargement…'}
        </p>
      {:else}
        <ul class="max-h-[60vh] divide-y divide-border overflow-y-auto">
          {#each messagesDuJour.messages as message (message.id)}
            <li class="flex items-start gap-3 px-4 py-3">
              <span class="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={ICONES[message.kind]} /></svg>
              </span>
              <span class="min-w-0 flex-1">
                <span class="block text-sm font-semibold text-foreground">{message.title}</span>
                <span class="block text-sm text-muted-foreground">{message.text}</span>
                {#if message.action}
                  <a href={message.action.href} onclick={(event) => agir(event, message.id, message.action!.href)} class="mt-1 inline-flex min-h-[32px] items-center text-sm font-semibold text-primary hover:underline">
                    {message.action.label} &rarr;
                  </a>
                {/if}
              </span>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
</div>
