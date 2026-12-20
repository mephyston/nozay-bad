<script lang="ts">
  import { Button, Select, uiConfirm } from '@nba/ui';
  import { Play } from '@lucide/svelte';
  import type { TournamentDraft } from '../dto';
  import { relayWrite } from '../../shared/relay-api';

  /**
   * Avant le lancement (RF-BLK-006) : les équipes qui entreront, de la plus forte à la plus
   * faible, et le nombre de tours que l'outil propose pour tenir dans la soirée.
   */
  let { eventId, draft, canWrite = false, endpoint, onLaunched }: { eventId: number; draft: TournamentDraft; canWrite?: boolean; endpoint: string; onLaunched: () => void } = $props();

  let tours = $state('');
  let busy = $state(false);
  let error = $state('');
  const choisi = $derived(Number(tours || draft.proposedRounds));
  const rotations = $derived(Math.ceil(Math.floor(draft.candidates.length / 2) / Math.max(1, draft.courts)) * (choisi + 1));
  const impair = $derived(draft.candidates.length % 2 === 1);

  async function lancer() {
    const ok = await uiConfirm({
      title: 'Lancer le tournoi ?',
      description: `${draft.candidates.length} équipes en deux poules, ${choisi} tours puis les finales. Les poules ne changeront plus.`,
      confirmLabel: 'Lancer'
    });
    if (!ok) return;
    busy = true;
    error = '';
    try {
      await relayWrite(endpoint, { action: 'launch', eventId, rounds: choisi });
      onLaunched();
    } catch (e) {
      error = e instanceof Error ? e.message : 'Le lancement a échoué.';
    } finally {
      busy = false;
    }
  }
</script>

<div class="space-y-4">
  <p class="text-sm">
    <strong>{draft.candidates.length} équipes</strong> ont au moins un joueur présent.
    {#if impair}<span class="text-warning">Nombre impair : une équipe se reposera à chaque tour.</span>{/if}
  </p>
  <ol class="bg-card divide-y rounded-xl border text-sm">
    {#each draft.candidates as t, i (t.id)}
      <li class="flex gap-3 px-4 py-2">
        <span class="text-muted-foreground w-6 tabular-nums">{i + 1}</span>
        <span class="grow truncate">{t.name}</span>
        <span class="text-muted-foreground text-xs">{t.present} présent{t.present > 1 ? 's' : ''} · force {t.strength?.toFixed(1).replace('.', ',') ?? '—'}</span>
      </li>
    {/each}
  </ol>
  {#if canWrite && !draft.closed && draft.candidates.length >= 2}
    <div class="flex flex-wrap items-center gap-3">
      <label class="flex items-center gap-2 text-sm">
        Tours avant les finales
        <div class="w-24 shrink-0"><Select value={String(choisi)} onchange={(e: Event) => (tours = (e.currentTarget as HTMLSelectElement).value)}>
          {#each Array.from({ length: draft.maxRounds }, (_, i) => i + 1) as n (n)}<option value={String(n)}>{n}{n === draft.proposedRounds ? ' (proposé)' : ''}</option>{/each}
        </Select></div>
      </label>
      <span class="text-muted-foreground text-sm">{rotations} rotations sur {draft.capacity} disponibles.</span>
      <Button disabled={busy} onclick={lancer}><Play class="size-4" />Lancer le tournoi</Button>
    </div>
  {:else if draft.candidates.length < 2}
    <p class="text-muted-foreground text-sm">Il faut au moins deux équipes avec un joueur présent : encaissez les arrivants et formez les équipes.</p>
  {/if}
  {#if error}<p role="alert" class="text-destructive text-sm">{error}</p>{/if}
</div>
