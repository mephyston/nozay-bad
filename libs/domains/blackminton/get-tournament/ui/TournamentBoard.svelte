<script lang="ts">
  import { Button, CollapsibleSection, uiConfirm } from '@nba/ui';
  import type { MatchView, StandingView, TournamentView } from '../dto';
  import { RefreshCw } from '@lucide/svelte';
  import { relayWrite } from '../../shared/relay-api';
  import LaunchPanel from './LaunchPanel.svelte';
  import MatchList from './MatchList.svelte';
  import ScoreSheet from './ScoreSheet.svelte';
  import StandingsTable from './StandingsTable.svelte';

  /**
   * L'onglet « Tournoi » de l'admin (RF-BLK-006, RF-BLK-007) : le lancement, puis les matchs
   * terrain par terrain avec la saisie des scores, la file des matchs à suivre, les poules, les
   * finales. Chaque score apparie aussitôt les équipes qui se libèrent.
   */
  let { eventId, tournament, canWrite = false, endpoint, onReload }: { eventId: number; tournament: TournamentView; canWrite?: boolean; endpoint: string; onReload: () => Promise<void> } = $props();

  let saisie = $state(false);
  let match = $state<MatchView | null>(null);
  let message = $state('');
  let error = $state('');
  let actualise = $state(false);

  // Les matchs déjà annoncés au micro : un état de ce navigateur seulement, gardé au rechargement.
  const cle = `blackminton-appeles-${eventId}`;
  let appeles = $state<number[]>(JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(cle)) || '[]'));
  const aAppeler = $derived(live ? live.onCourt.filter((m) => !appeles.includes(m.id)) : []);
  function appele(id: number) {
    appeles = [...appeles, id];
    localStorage.setItem(cle, JSON.stringify(appeles));
  }

  /** Relire le tournoi : un autre organisateur a pu saisir un score et faire avancer le planning. */
  async function actualiser() {
    actualise = true;
    try {
      await onReload();
    } finally {
      actualise = false;
    }
  }

  const ecrire = $derived(canWrite && !tournament.closed);
  const live = $derived(tournament.launched ? tournament : null);
  const titre = $derived(!live ? '' : live.stage === 'pool' ? 'Matchs de poule' : live.stage === 'finals' ? 'Finales de classement' : 'Tournoi terminé');

  function ouvrir(m: MatchView) {
    if (!ecrire || m.forfeit) return;
    match = m;
    saisie = true;
  }

  async function agir(body: Record<string, unknown>, succes: string) {
    error = '';
    try {
      await relayWrite(endpoint, { eventId, ...body });
      message = succes;
      await onReload();
    } catch (e) {
      error = e instanceof Error ? e.message : "L'opération a échoué.";
    }
  }

  const heure = (hhmm: string) => hhmm.replace(':', ' h ');

  async function lancerFinales() {
    const ok = await uiConfirm({ title: 'Lancer les finales maintenant ?', description: 'Plus aucun match de poule ne commence, les matchs qui attendaient un terrain sont annulés. Les finales sont tirées dès que les matchs en cours ont leur score.', confirmLabel: 'Lancer les finales' });
    if (ok) await agir({ action: 'startFinals' }, 'Les finales partiront dès que les matchs en cours seront terminés.');
  }

  async function retirer(team: StandingView) {
    const ok = await uiConfirm({ title: `Retirer « ${team.name} » ?`, description: "Ses matchs restants sont perdus 21-0 et elle n'est plus appariée. C'est sans retour.", confirmLabel: 'Retirer', destructive: true });
    if (ok) await agir({ action: 'withdraw', teamId: team.id }, `« ${team.name} » est retirée du tournoi.`);
  }
</script>

{#if !tournament.launched}
  <LaunchPanel {eventId} draft={tournament} {canWrite} {endpoint} onLaunched={onReload} />
{:else if live}
  <div class="space-y-6">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <h2 class="text-lg font-semibold">{titre}</h2>
        <Button variant="ghost" size="sm" disabled={actualise} onclick={actualiser}><RefreshCw class="size-4 {actualise ? 'animate-spin' : ''}" />Actualiser</Button>
      </div>
      {#if live.stage === 'pool'}
        <div class="flex flex-wrap items-center gap-3 text-sm">
          <span class="text-muted-foreground">{live.poolClosed ? 'Plus de nouveau match de poule' : `Matchs de poule jusqu'à ${heure(live.lastPoolStart)}`} · finales à {heure(live.finalsAt)}</span>
          {#if ecrire && !live.poolClosed}<Button variant="outline" size="sm" onclick={lancerFinales}>Lancer les finales maintenant</Button>{/if}
        </div>
      {/if}
    </header>
    {#if message}<p role="status" class="text-success text-sm">{message}</p>{/if}
    {#if error}<p role="alert" class="text-destructive text-sm">{error}</p>{/if}

    {#if live.ranking}
      <section class="space-y-2">
        <h3 class="font-semibold">Classement final</h3>
        <ol class="bg-card divide-y rounded-xl border text-sm">
          {#each live.ranking as r (r.id)}<li class="flex gap-3 px-4 py-2"><span class="w-6 font-semibold tabular-nums">{r.rank}</span>{r.name}</li>{/each}
        </ol>
      </section>
    {/if}

    {#if aAppeler.length > 0}
      <section class="border-primary bg-primary/5 space-y-2 rounded-xl border p-4">
        <h3 class="font-semibold">À appeler</h3>
        <ul class="divide-y text-sm">
          {#each aAppeler as m (m.id)}
            <li class="flex items-center gap-3 py-2">
              <span class="w-20 shrink-0 font-semibold">{m.finalRank !== null ? 'Finale · ' : ''}Terrain {m.court}</span>
              <span class="grow">{m.teamA.name} contre {m.teamB.name}</span>
              <Button variant="outline" size="sm" onclick={() => appele(m.id)}>Appelé</Button>
            </li>
          {/each}
        </ul>
      </section>
    {/if}

    {#if live.onCourt.length > 0}
      <section class="space-y-2">
        <h3 class="font-semibold">Sur les terrains</h3>
        <!-- Le chronomètre part de l'attribution du terrain : passé la durée d'un match, aller chercher le score. -->
        <MatchList matches={live.onCourt} onPick={ecrire ? ouvrir : undefined} matchMinutes={live.matchMinutes} />
      </section>
    {/if}

    {#if live.upcoming.length > 0 || live.waiting.length > 0}
      <section class="space-y-2">
        <h3 class="font-semibold">À suivre</h3>
        {#if live.upcoming.length > 0}<MatchList matches={live.upcoming} onPick={ecrire ? ouvrir : undefined} />{/if}
        {#if live.waiting.length > 0}<p class="text-muted-foreground text-sm">En attente d'un adversaire : {live.waiting.map((t) => t.name).join(', ')}.</p>{/if}
      </section>
    {/if}

    {#if live.finals.length > 0 && !live.ranking}
      <section class="space-y-2">
        <h3 class="font-semibold">Finales</h3>
        <MatchList matches={live.finals} onPick={ecrire ? ouvrir : undefined} matchMinutes={live.matchMinutes} />
      </section>
    {/if}

    <StandingsTable title="Classement" standings={live.standings} onWithdraw={ecrire ? retirer : undefined} />

    {#if live.results.length > 0}
      <CollapsibleSection title="Résultats" badge={live.results.length}>
        <!-- Un score saisi se corrige ici à tout moment : le classement se recalcule. -->
        <MatchList matches={live.results} onPick={ecrire ? ouvrir : undefined} />
      </CollapsibleSection>
    {/if}
  </div>
  {#if match}
    <ScoreSheet bind:open={saisie} {eventId} {match} {endpoint} onSaved={async (planning) => {
      message = !planning ? 'Score enregistré.' : planning.finals ? 'Plus aucun match de poule possible : les finales sont tirées.' : `Score enregistré : ${planning.matches} nouveau${planning.matches > 1 ? 'x' : ''} match${planning.matches > 1 ? 's' : ''} au planning.`;
      await onReload();
    }} />
  {/if}
{/if}
