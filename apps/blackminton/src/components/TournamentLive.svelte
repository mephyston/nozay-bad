<script lang="ts">
  import { onMount } from 'svelte';
  import { MatchList, StandingsTable, type TournamentView } from '@nba/blackminton-ui';

  /**
   * Le suivi public du tournoi (RF-BLK-007) : terrains, poules, tours et finales, sans aucun nom
   * de joueur. Relu toutes les 15 s. En mode `ecran`, une seule vue à la fois, qui change seule,
   * en gros caractères pour être lue de loin.
   */
  let { initial, highlight = null, ecran = false }: { initial: TournamentView | null; highlight?: number | null; ecran?: boolean } = $props();

  let tournament = $state<TournamentView | null>(initial);
  let vue = $state(0);

  const live = $derived(tournament?.launched ? tournament : null);
  const courant = $derived(live?.history.find((r) => r.round === live.currentRound) ?? null);
  const surTerrain = $derived(courant?.matches.filter((m) => m.scoreA === null) ?? []);
  const passes = $derived(live?.history.filter((r) => r.round !== live?.currentRound) ?? []);
  const titre = $derived(!live ? '' : live.stage === 'rounds' ? `Tour ${live.currentRound} sur ${live.rounds}` : live.stage === 'finals' ? 'Finales de classement' : 'Classement final');
  const vues = $derived(live ? (live.ranking ? ['classement', 'poules', 'tours'] : ['terrains', 'poules', 'tours']) : []);

  async function relire() {
    const res = await fetch('/api/tournoi').catch(() => null);
    const payload = (await res?.json().catch(() => null)) as { tournament?: TournamentView | null } | null;
    if (payload && 'tournament' in payload) tournament = payload.tournament ?? null;
  }

  onMount(() => {
    const id = setInterval(() => {
      void relire();
      if (ecran && vues.length > 0) vue = (vue + 1) % vues.length;
    }, 15_000);
    return () => clearInterval(id);
  });

  const montre = (v: string) => !ecran || vues[vue] === v;
</script>

{#if !live}
  <p class="text-muted-foreground {ecran ? 'text-3xl' : ''}">Le tournoi n'a pas encore commencé. Les poules s'afficheront ici dès son lancement.</p>
{:else}
  <div class="space-y-6">
    <h2 class="font-bold {ecran ? 'text-5xl' : 'text-xl'}">{titre}</h2>

    {#if live.ranking && montre('classement')}
      <ol class="bg-card divide-y rounded-xl border">
        {#each live.ranking as r (r.id)}
          <li class="flex gap-3 px-4 py-2" class:text-primary={highlight === r.id}><span class="w-8 font-bold tabular-nums">{r.rank}</span>{r.name}</li>
        {/each}
      </ol>
    {/if}

    {#if courant && !live.ranking && montre('terrains')}
      <section class="space-y-2">
        <h3 class="font-semibold">{courant.final ? 'Finales en cours' : 'Sur les terrains'}</h3>
        {#if surTerrain.length > 0}
          <MatchList matches={surTerrain} {highlight} />
        {:else}
          <p class="text-muted-foreground text-sm">Tous les scores du tour sont saisis : le suivant arrive.</p>
        {/if}
        {#if courant.resting.length > 0}<p class="text-muted-foreground text-sm">Au repos : {courant.resting.map((t) => t.name).join(', ')}.</p>{/if}
      </section>
    {/if}

    {#if montre('poules')}
      <div class="grid gap-4 {ecran ? 'grid-cols-2' : 'sm:grid-cols-2'}">
        <StandingsTable title="Poule A" standings={live.pools.A} {highlight} />
        <StandingsTable title="Poule B" standings={live.pools.B} {highlight} />
      </div>
    {/if}

    {#if montre('tours')}
      {#each ecran ? live.history.slice(0, 2) : [...(courant ? [courant] : []), ...passes] as r (r.round)}
        <section class="space-y-2">
          <h3 class="font-semibold">{r.final ? 'Finales' : `Tour ${r.round}`}</h3>
          <MatchList matches={r.matches} {highlight} />
        </section>
      {/each}
    {/if}
  </div>
{/if}
