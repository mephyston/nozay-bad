<script lang="ts">
  import { CollapsibleSection, Select, uiConfirm } from '@nba/ui';
  import type { MatchView, StandingView, TournamentView } from '../dto';
  import { relayWrite } from '../../shared/relay-api';
  import LaunchPanel from './LaunchPanel.svelte';
  import MatchList from './MatchList.svelte';
  import ScoreSheet from './ScoreSheet.svelte';
  import StandingsTable from './StandingsTable.svelte';

  /**
   * L'onglet « Tournoi » de l'admin (RF-BLK-006, RF-BLK-007) : le lancement, puis le tour en
   * cours terrain par terrain avec la saisie des scores, les deux poules, les finales.
   */
  let { eventId, tournament, canWrite = false, endpoint, onReload }: { eventId: number; tournament: TournamentView; canWrite?: boolean; endpoint: string; onReload: () => Promise<void> } = $props();

  let saisie = $state(false);
  let match = $state<MatchView | null>(null);
  let message = $state('');
  let error = $state('');

  const ecrire = $derived(canWrite && !tournament.closed);
  const live = $derived(tournament.launched ? tournament : null);
  const courant = $derived(live?.history.find((r) => r.round === live.currentRound) ?? null);
  const passes = $derived(live?.history.filter((r) => r.round !== live.currentRound) ?? []);
  const titre = $derived(!live ? '' : live.stage === 'rounds' ? `Tour ${live.currentRound} sur ${live.rounds}` : live.stage === 'finals' ? 'Finales de classement' : 'Tournoi terminé');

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

  async function retirer(team: StandingView) {
    const ok = await uiConfirm({ title: `Retirer « ${team.name} » ?`, description: "Ses matchs restants sont perdus 21-0 et elle n'est plus tirée. C'est sans retour.", confirmLabel: 'Retirer', destructive: true });
    if (ok) await agir({ action: 'withdraw', teamId: team.id }, `« ${team.name} » est retirée du tournoi.`);
  }
</script>

{#if !tournament.launched}
  <LaunchPanel {eventId} draft={tournament} {canWrite} {endpoint} onLaunched={onReload} />
{:else if live}
  <div class="space-y-6">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <h2 class="text-lg font-semibold">{titre}</h2>
      {#if ecrire && live.stage === 'rounds'}
        <label class="flex items-center gap-2 text-sm">
          Tours avant les finales
          <div class="w-20 shrink-0"><Select value={String(live.rounds)} onchange={(e: Event) => agir({ action: 'setRounds', rounds: Number((e.currentTarget as HTMLSelectElement).value) }, 'Nombre de tours enregistré.')}>
            {#each Array.from({ length: live.maxRounds - live.currentRound + 1 }, (_, i) => live.currentRound + i) as n (n)}<option value={String(n)}>{n}</option>{/each}
          </Select></div>
        </label>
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

    {#if courant}
      <section class="space-y-2">
        <h3 class="font-semibold">{courant.final ? 'Finales' : `Tour ${courant.round}`}</h3>
        <MatchList matches={courant.matches} onPick={ecrire ? ouvrir : undefined} />
        {#if courant.resting.length > 0}<p class="text-muted-foreground text-sm">Au repos : {courant.resting.map((t) => t.name).join(', ')}.</p>{/if}
      </section>
    {/if}

    <div class="grid gap-4 md:grid-cols-2">
      <StandingsTable title="Poule A" standings={live.pools.A} onWithdraw={ecrire ? retirer : undefined} />
      <StandingsTable title="Poule B" standings={live.pools.B} onWithdraw={ecrire ? retirer : undefined} />
    </div>

    {#each passes as r (r.round)}
      <CollapsibleSection title={r.final ? 'Finales' : `Tour ${r.round}`} badge={r.matches.length}>
        <MatchList matches={r.matches} />
      </CollapsibleSection>
    {/each}
  </div>
  {#if match}
    <ScoreSheet bind:open={saisie} {eventId} {match} {endpoint} onSaved={async (drawn) => {
      message = drawn ? (drawn > live.rounds ? 'Dernier score du tour : les finales sont tirées.' : `Dernier score du tour : le tour ${drawn} est tiré.`) : 'Score enregistré.';
      await onReload();
    }} />
  {/if}
{/if}
