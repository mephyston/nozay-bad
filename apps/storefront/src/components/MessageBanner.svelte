<script lang="ts">
  import { onMount } from 'svelte';
  import type { BannerMessage } from '../lib/banner-messages';

  /**
   * Le bandeau de messages : une bulle de couleur vive qui monte du bas de l'écran, un message
   * à la fois — une date de rencontre à saisir, une sélection, une commande à régler, les
   * anniversaires du jour. Les messages viennent de `/api/bandeau` (`lib/banner-messages.ts`).
   *
   * - Lus une fois par quart d'heure et par profil, gardés en `sessionStorage` : changer de
   *   page ne relance pas l'API, donc pas D1.
   * - Fermé, un message ne revient pas sur cet appareil (`localStorage`). Son identifiant
   *   change avec ce qu'il dit : une autre date, un autre montant le font revenir.
   * - Suivre son action ne le ferme pas — s'il reste à faire, il reviendra —, mais vide la
   *   mémoire de la session : la page suivante relira l'état à jour.
   *
   * Au-dessus de la barre d'onglets au téléphone, en bas au centre à l'ordinateur ; sous le
   * bandeau de mise à jour, qui passe devant.
   */
  let { profil }: { profil: number } = $props();

  const CACHE = 'nba:bandeau';
  const FERMES = 'nba:bandeau-fermes';
  const DUREE = 15 * 60 * 1000;

  let messages = $state<BannerMessage[]>([]);
  let fermes = $state<string[]>([]);
  let visible = $state(false);

  const restants = $derived(messages.filter((m) => !fermes.includes(m.id)));
  const courant = $derived(restants[0] ?? null);

  function lire<T>(stockage: Storage, cle: string): T | null {
    try {
      const brut = stockage.getItem(cle);
      return brut ? (JSON.parse(brut) as T) : null;
    } catch {
      return null;
    }
  }
  function ecrire(stockage: Storage, cle: string, valeur: unknown) {
    try {
      stockage.setItem(cle, JSON.stringify(valeur));
    } catch {}
  }

  async function charger(): Promise<BannerMessage[]> {
    const memo = lire<{ profil: number; at: number; data: BannerMessage[] }>(sessionStorage, CACHE);
    if (memo && memo.profil === profil && Date.now() - memo.at < DUREE) return memo.data;
    try {
      const res = await fetch('/api/bandeau', { headers: { Accept: 'application/json' } });
      if (!res.ok) return [];
      const data = ((await res.json()) as { data?: BannerMessage[] }).data ?? [];
      ecrire(sessionStorage, CACHE, { profil, at: Date.now(), data });
      return data;
    } catch {
      return [];
    }
  }

  onMount(() => {
    fermes = lire<string[]>(localStorage, FERMES) ?? [];
    let minuteur: ReturnType<typeof setTimeout> | undefined;
    charger().then((data) => {
      messages = data;
      // Un temps pour que la page se pose : la bulle arrive, elle ne s'impose pas au chargement.
      minuteur = setTimeout(() => (visible = true), 1200);
    });
    return () => clearTimeout(minuteur);
  });

  function fermer() {
    if (!courant) return;
    const id = courant.id;
    visible = false;
    setTimeout(() => {
      // Les cent derniers suffisent : un identifiant plus ancien ne reviendra pas.
      fermes = [...fermes.filter((f) => f !== id), id].slice(-100);
      ecrire(localStorage, FERMES, fermes);
      if (restants.length > 0) setTimeout(() => (visible = true), 250);
    }, 300);
  }

  function suivre() {
    try {
      sessionStorage.removeItem(CACHE);
    } catch {}
  }

  const ICONES: Record<BannerMessage['kind'], string> = {
    captain: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
    player: 'M20 6 9 17l-5-5',
    payment: 'M2 7h20v12H2zM2 11h20',
    club: 'M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z'
  };
</script>

{#if courant}
  <div
    class="banniere fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] z-40 mx-auto max-w-md md:bottom-6"
    class:visible
    role="status"
    aria-live="polite"
    aria-hidden={!visible}
  >
    <div class="flex items-center gap-3 rounded-2xl bg-primary px-4 py-3 text-primary-foreground shadow-xl ring-1 ring-black/10">
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0" aria-hidden="true"><path d={ICONES[courant.kind]} /></svg>
      <p class="min-w-0 flex-1 text-sm font-medium leading-snug">
        {courant.text}
        {#if restants.length > 1}
          <span class="ml-1 whitespace-nowrap text-xs opacity-80">· {restants.length - 1} autre{restants.length > 2 ? 's' : ''}</span>
        {/if}
      </p>
      {#if courant.action}
        <a
          href={courant.action.href}
          onclick={suivre}
          class="inline-flex min-h-[40px] shrink-0 items-center rounded-full bg-primary-foreground px-3.5 text-sm font-semibold text-primary"
        >
          {courant.action.label}
        </a>
      {/if}
      <button
        type="button"
        onclick={fermer}
        class="-mr-1 inline-flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-black/10"
        aria-label="Fermer ce message"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
      </button>
    </div>
  </div>
{/if}

<style>
  .banniere {
    transform: translateY(calc(100% + 6rem));
    opacity: 0;
    pointer-events: none;
    transition:
      transform 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.2),
      opacity 0.3s ease;
  }
  .banniere.visible {
    transform: translateY(0);
    opacity: 1;
    pointer-events: auto;
  }
  @media (prefers-reduced-motion: reduce) {
    .banniere {
      transition: opacity 0.2s ease;
      transform: none;
    }
  }
</style>
