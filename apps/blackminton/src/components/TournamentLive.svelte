<script lang="ts">
  import { onMount } from 'svelte';
  import { MatchList, StandingsTable, type TournamentView } from '@nba/blackminton-ui';

  /**
   * Le suivi public du tournoi (RF-BLK-007), sans aucun nom de joueur : les matchs sur les terrains,
   * ceux à suivre (sans terrain tant qu'aucun ne s'est libéré), les derniers résultats, le temps
   * restant avant les finales. Relu toutes les 15 s. En mode `ecran`, la vue du direct alterne
   * toutes les 20 s avec le classement, puis les finales, en gros caractères pour être lue de loin.
   * `highlight` : l'équipe du joueur connecté, mise en évidence, avec son prochain match.
   */
  let { initial, highlight = null, ecran = false }: { initial: TournamentView | null; highlight?: number | null; ecran?: boolean } = $props();

  let tournament = $state<TournamentView | null>(initial);
  let vue = $state(0);
  let maintenant = $state(Date.now());

  const live = $derived(tournament?.launched ? tournament : null);
  const vues = $derived(!live ? [] : live.ranking ? ['classement final', 'classement'] : live.finals.length > 0 ? ['direct', 'finales', 'classement'] : ['direct', 'classement']);
  const montre = (v: string) => !ecran || vues[vue % vues.length] === v;

  /** L'heure de Paris, lue comme si elle était UTC : comparable à `finalsAtLocal`. */
  const parisMs = (t: number) => Date.parse(new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(t).replace(' ', 'T') + 'Z');
  const reste = $derived(live ? Date.parse(`${live.finalsAtLocal}:00Z`) - parisMs(maintenant) : 0);
  const compte = $derived.by(() => {
    const s = Math.max(0, Math.floor(reste / 1000));
    const h = Math.floor(s / 3600);
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return h > 0 ? `${h} h ${mm} min` : `${mm}:${ss}`;
  });

  const avec = (id: number) => (m: { teamA: { id: number }; teamB: { id: number } }) => m.teamA.id === id || m.teamB.id === id;
  const monMatch = $derived(live && highlight ? [...live.onCourt, ...live.upcoming].find(avec(highlight)) ?? null : null);
  const monEquipe = $derived(live && highlight ? live.standings.find((s) => s.id === highlight) ?? null : null);
  const adversaire = $derived(monMatch ? (monMatch.teamA.id === highlight ? monMatch.teamB : monMatch.teamA).name : '');

  async function relire() {
    const res = await fetch('/api/tournoi').catch(() => null);
    const payload = (await res?.json().catch(() => null)) as { tournament?: TournamentView | null } | null;
    if (payload && 'tournament' in payload) tournament = payload.tournament ?? null;
  }

  onMount(() => {
    const horloge = setInterval(() => (maintenant = Date.now()), 1000);
    const lecture = setInterval(() => void relire(), 15_000);
    const defile = ecran ? setInterval(() => (vue += 1), 20_000) : undefined;
    return () => [horloge, lecture, defile].forEach((id) => clearInterval(id));
  });
</script>

{#if !live}
  <p class="text-muted-foreground {ecran ? 'text-3xl' : ''}">Le tournoi n'a pas encore commencé. Les matchs s'afficheront ici dès son lancement.</p>
{:else}
  <div class="space-y-6">
    <header class="flex flex-wrap items-baseline justify-between gap-3">
      <h2 class="font-bold {ecran ? 'text-5xl' : 'text-xl'}">{live.stage === 'pool' ? 'Matchs de poule' : live.stage === 'finals' ? 'Finales de classement' : 'Classement final'}</h2>
      {#if live.stage === 'pool'}
        <p class="font-semibold {ecran ? 'text-3xl' : ''}" aria-live="off">
          {#if reste > 0 && !live.poolClosed}Finales dans <span class="text-primary tabular-nums">{compte}</span>
          {:else}Finales dès la fin des matchs en cours{/if}
        </p>
      {/if}
    </header>

    {#if monEquipe && !ecran && !live.ranking}
      <section class="bg-primary/10 border-primary rounded-xl border p-4">
        <p class="font-semibold">Votre équipe : {monEquipe.name} · {monEquipe.rank}ᵉ</p>
        <p class="text-sm">
          {#if monMatch?.court}Contre {adversaire}, <strong>terrain {monMatch.court}</strong>, c'est maintenant.
          {:else if monMatch}Prochain match contre {adversaire} : le terrain s'affichera dès qu'il se libère.
          {:else if monEquipe.withdrawn}Équipe retirée du tournoi.
          {:else}En attente d'un adversaire.{/if}
        </p>
      </section>
    {/if}

    {#if live.ranking && montre('classement final')}
      <ol class="bg-card divide-y rounded-xl border">
        {#each live.ranking as r (r.id)}
          <li class="flex gap-3 px-4 py-2" class:text-primary={highlight === r.id}><span class="w-8 font-bold tabular-nums">{r.rank}</span>{r.name}</li>
        {/each}
      </ol>
    {/if}

    {#if !live.ranking && montre('direct')}
      <div class="grid gap-6 {ecran ? 'grid-cols-2' : 'lg:grid-cols-2'}">
        <div class="space-y-6">
          <section class="space-y-2">
            <h3 class="font-semibold">Sur les terrains</h3>
            {#if live.onCourt.length > 0}<MatchList matches={live.onCourt} {highlight} />
            {:else}<p class="text-muted-foreground text-sm">Aucun match en cours.</p>{/if}
          </section>
          {#if live.upcoming.length > 0}
            <section class="space-y-2">
              <h3 class="font-semibold">À suivre</h3>
              <MatchList matches={ecran ? live.upcoming.slice(0, 6) : live.upcoming} {highlight} />
            </section>
          {/if}
        </div>
        {#if live.results.length > 0}
          <section class="space-y-2">
            <h3 class="font-semibold">Résultats</h3>
            <MatchList matches={ecran ? live.results.slice(0, 8) : live.results} {highlight} />
          </section>
        {/if}
      </div>
    {/if}

    {#if ecran && live.finals.length > 0 && montre('finales')}
      <section class="space-y-2">
        <h3 class="font-semibold">Finales</h3>
        <MatchList matches={live.finals} {highlight} />
      </section>
    {/if}

    {#if montre('classement')}
      <StandingsTable title="Classement de la poule" standings={live.standings} {highlight} />
    {/if}
  </div>
{/if}
