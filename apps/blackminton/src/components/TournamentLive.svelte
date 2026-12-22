<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { MatchList, StandingsTable, type TournamentView } from '@nba/blackminton-ui';

  /**
   * Le suivi public du tournoi (RF-BLK-007), sans aucun nom de joueur : les matchs sur les terrains,
   * ceux à suivre (sans terrain tant qu'aucun ne s'est libéré), les derniers résultats, le temps
   * restant avant les finales. Relu toutes les 15 s. En mode `ecran`, la vue du direct alterne
   * toutes les 20 s avec le classement, puis les finales, en gros caractères pour être lue de loin.
   * `highlight` : l'équipe du joueur connecté, mise en évidence, avec son prochain match.
   * Sur l'écran, chaque match qui reçoit un terrain est appelé par un bandeau pendant 20 s ; la
   * relecture passe alors à 5 s pour que l'appel suive de près la saisie du score.
   */
  let { initial, highlight = null, ecran = false }: { initial: TournamentView | null; highlight?: number | null; ecran?: boolean } = $props();

  let tournament = $state<TournamentView | null>(initial);
  let vue = $state(0);
  let maintenant = $state(Date.now());
  type Appel = { id: number; court: number; a: string; b: string; jusqua: number };
  let appels = $state<Appel[]>([]);
  /** Les matchs déjà vus sur un terrain : seuls les nouveaux sont appelés, pas ceux du chargement. */
  const vus = new Set<number>(initial?.launched ? initial.onCourt.map((m) => m.id) : []);

  const live = $derived(tournament?.launched ? tournament : null);
  const vues = $derived(!live ? [] : live.ranking ? (ecran ? ['classement final'] : ['classement final', 'classement']) : live.finals.length > 0 ? ['direct', 'finales', 'classement'] : ['direct', 'classement']);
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

  // Sur l'écran, les derniers résultats seulement, et pas plus haut que la colonne des terrains.
  const AVENIR = 3;
  const MEDAILLES = [{ emoji: '🥇', nom: 'Médaille d\'or' }, { emoji: '🥈', nom: 'Médaille d\'argent' }, { emoji: '🥉', nom: 'Médaille de bronze' }];
  const derniers = $derived(live ? live.results.slice(0, Math.max(4, live.onCourt.length + Math.min(live.upcoming.length, AVENIR))) : []);
  const moitie = $derived(live ? Math.ceil(live.standings.length / 2) : 0);

  /**
   * Sur l'écran, l'agrandissement le plus grand (1,6 au plus) qui fait tenir la vue dans la hauteur.
   * Par `transform` et non par `zoom` : Chrome n'applique pas toujours un `zoom` changé aux colonnes d'une grille.
   */
  let cadre = $state<HTMLElement | null>(null);
  let zoom = $state(1.6);
  /** Le classement final, sur l'écran : à taille fixe, il défile seul s'il dépasse la hauteur. */
  let defilant = $state<HTMLElement | null>(null);
  let hauteurDefilant = $state<number | null>(null);
  async function ajuster() {
    if (!ecran || !cadre) return;
    if (live?.ranking) {
      zoom = 1.6;
      await tick();
      if (defilant) hauteurDefilant = Math.max(200, (window.innerHeight - 32 - defilant.getBoundingClientRect().top) / zoom);
      return;
    }
    hauteurDefilant = null;
    // L'agrandissement change la mise en page (retours à la ligne) : on mesure à l'écran et on corrige en quelques passes.
    for (let passe = 0; passe < 4; passe++) {
      await tick();
      const r = cadre.getBoundingClientRect();
      const ratio = (window.innerHeight - 32 - r.top) / r.height;
      const voulu = Math.min(1.6, zoom * ratio);
      if (r.height === 0 || Math.abs(voulu - zoom) < 0.01) return;
      zoom = voulu * (ratio < 1 ? 0.99 : 1);
    }
  }
  $effect(() => {
    void [tournament, vue, appels.length];
    void ajuster();
  });

  async function relire() {
    const res = await fetch('/api/tournoi').catch(() => null);
    const payload = (await res?.json().catch(() => null)) as { tournament?: TournamentView | null } | null;
    if (payload && 'tournament' in payload) {
      tournament = payload.tournament ?? null;
      appeler();
    }
  }

  function appeler() {
    if (!ecran || !tournament?.launched) return;
    const nouveaux = tournament.onCourt.filter((m) => m.court !== null && !vus.has(m.id));
    for (const m of nouveaux) vus.add(m.id);
    const jusqua = Date.now() + 20_000;
    appels = [...appels.filter((x) => x.jusqua > Date.now()), ...nouveaux.map((m) => ({ id: m.id, court: m.court!, a: m.teamA.name, b: m.teamB.name, jusqua }))];
  }

  onMount(() => {
    const horloge = setInterval(() => {
      maintenant = Date.now();
      if (appels.some((x) => x.jusqua <= maintenant)) appels = appels.filter((x) => x.jusqua > maintenant);
    }, 1000);
    const lecture = setInterval(() => void relire(), ecran ? 5_000 : 15_000);
    const defile = ecran ? setInterval(() => (vue += 1), 20_000) : undefined;
    // Le défilement du classement final : descendre lentement, marquer une pause en bas, repartir du haut.
    let pause = 60;
    const defile2 = ecran ? setInterval(() => {
      const d = defilant;
      if (!d || d.scrollHeight <= d.clientHeight) return;
      if (pause > 0) return void (pause -= 1);
      if (d.scrollTop + d.clientHeight >= d.scrollHeight - 1) {
        d.scrollTop = 0;
        pause = 60;
      } else {
        d.scrollTop += 1;
        if (d.scrollTop + d.clientHeight >= d.scrollHeight - 1) pause = 60;
      }
    }, 40) : undefined;
    const redimensionner = () => void ajuster();
    window.addEventListener('resize', redimensionner);
    return () => {
      [horloge, lecture, defile, defile2].forEach((id) => clearInterval(id));
      window.removeEventListener('resize', redimensionner);
    };
  });
</script>

{#if !live}
  <p class="text-muted-foreground {ecran ? 'text-3xl' : ''}">Le tournoi n'a pas encore commencé. Les matchs s'afficheront ici dès son lancement.</p>
{:else}
  {#if appels.length > 0}
    <div class="bg-background/90 fixed inset-0 z-10 grid content-center justify-items-center {appels.length > 2 ? 'grid-cols-2 gap-4' : 'gap-10'} p-8" role="status">
      {#each appels as x (x.id)}
        {@const petit = appels.length > 2}
        <div class="border-primary bg-card w-full max-w-5xl rounded-3xl border-4 text-center {petit ? 'p-4' : 'p-8'}">
          <p class="text-primary font-extrabold {petit ? 'text-4xl' : 'text-6xl'}">Terrain {x.court}</p>
          <p class="mt-2 font-bold {petit ? 'text-2xl' : 'text-5xl'}">{x.a} <span class="text-muted-foreground">contre</span> {x.b}</p>
        </div>
      {/each}
    </div>
  {/if}
  <div class="space-y-6" bind:this={cadre} style={ecran ? `width: ${100 / zoom}%; transform: scale(${zoom}); transform-origin: top left` : undefined}>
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
      <div bind:this={defilant} class="bg-card rounded-xl border" class:overflow-hidden={ecran} style={hauteurDefilant ? `max-height: ${hauteurDefilant}px` : undefined}>
        <ol class="divide-y">
          {#each live.ranking as r (r.id)}
            <li class="flex items-center gap-3 px-4 py-2 {r.rank <= 3 ? 'text-lg font-bold' : ''}" class:text-primary={highlight === r.id}>
              <span class="w-8 text-center font-bold tabular-nums">{r.rank}</span>
              <span class="w-8 text-center text-2xl">{#if r.rank <= 3}<span role="img" aria-label={MEDAILLES[r.rank - 1].nom}>{MEDAILLES[r.rank - 1].emoji}</span>{/if}</span>
              {r.name}
            </li>
          {/each}
        </ol>
      </div>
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
              <MatchList matches={ecran ? live.upcoming.slice(0, AVENIR) : live.upcoming} {highlight} />
            </section>
          {/if}
        </div>
        {#if live.results.length > 0}
          <section class="space-y-2">
            <h3 class="font-semibold">Résultats</h3>
            <MatchList matches={ecran ? derniers : live.results} {highlight} />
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
      {#if ecran && live.standings.length > 8}
        <div class="grid grid-cols-2 gap-6">
          <StandingsTable title="Classement de la poule" standings={live.standings.slice(0, moitie)} {highlight} />
          <StandingsTable title="Suite du classement" standings={live.standings.slice(moitie)} {highlight} />
        </div>
      {:else}
        <StandingsTable title="Classement de la poule" standings={live.standings} {highlight} />
      {/if}
    {/if}
  </div>
{/if}
