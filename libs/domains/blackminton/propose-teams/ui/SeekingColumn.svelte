<script lang="ts">
  import PlayerUnits from './PlayerUnits.svelte';
  import type { LineupPlayer } from '../../shared/lineup';

  /**
   * Les joueurs du tournoi sans équipe (RF-BLK-005). Les présents d'abord, ceux qu'on forme ce
   * soir ; un groupe dont personne n'est encore là se replie sous « absents ».
   */
  let { players, onDrag, onDragEnd, onPick }: { players: LineupPlayer[]; onDrag?: (ids: number[], e: DragEvent) => void; onDragEnd?: () => void; onPick?: (ids: number[]) => void } = $props();

  const arrives = $derived(new Set(players.filter((p) => p.present).map((p) => p.groupId)));
  const presents = $derived(players.filter((p) => arrives.has(p.groupId)));
  const absents = $derived(players.filter((p) => !arrives.has(p.groupId)));
  const ici = $derived(players.filter((p) => p.present).length);
</script>

<h2 class="font-semibold">Sans équipe <span class="text-muted-foreground text-sm font-normal">· {ici} présent{ici > 1 ? 's' : ''}</span></h2>
{#if presents.length > 0}
  <PlayerUnits players={presents} {onDrag} {onDragEnd} {onPick} />
{:else}
  <p class="text-muted-foreground text-sm">Aucun présent n'attend d'équipe.</p>
{/if}
{#if absents.length > 0}
  <details class="text-sm">
    <summary class="text-muted-foreground min-h-11 cursor-pointer py-2">{absents.length} absent{absents.length > 1 ? 's' : ''} sans équipe</summary>
    <PlayerUnits players={absents} {onDrag} {onDragEnd} {onPick} />
  </details>
{/if}
