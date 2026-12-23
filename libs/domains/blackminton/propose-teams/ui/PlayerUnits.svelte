<script lang="ts">
  import { Crown, GripVertical } from '@lucide/svelte';
  import type { LineupPlayer } from '../../shared/lineup';
  import { LEVEL_LABELS } from '../../shared/labels';
  import { unitsOf } from './units';

  /**
   * Des joueurs, chaque groupe d'inscription en un bloc (RF-BLK-005). Avec `onDrag`, le bloc se
   * glisse par son en-tête (tout le groupe) et chaque joueur par son nom (lui seul). Les joueurs
   * de `proposed` sont ceux que l'aperçu de la formation place : ils ressortent.
   */
  let {
    players,
    captainId = null,
    onDrag,
    onDragEnd,
    onPick,
    proposed
  }: { players: LineupPlayer[]; captainId?: number | null; onDrag?: (ids: number[], e: DragEvent) => void; onDragEnd?: () => void; onPick?: (ids: number[]) => void; proposed?: Set<number> } = $props();

  const units = $derived(unitsOf(players));

  function start(ids: number[], e: DragEvent) {
    e.stopPropagation();
    onDrag?.(ids, e);
  }
</script>

{#snippet ligne(p: LineupPlayer)}
  <div
    role="listitem"
    class="relative flex min-h-9 items-center gap-2 rounded px-1 py-0.5 text-sm md:min-h-0 {onDrag ? 'hover:bg-muted cursor-grab active:cursor-grabbing' : ''}"
    class:text-muted-foreground={!p.present}
    class:text-primary={proposed?.has(p.id)}
    draggable={!!onDrag}
    ondragstart={(e) => start([p.id], e)}
    ondragend={onDragEnd}
  >
    {#if onPick}
      <!-- Au doigt : un appui ouvre le tiroir de placement (le glisser ne descend pas la page). -->
      <button type="button" class="absolute inset-0 md:hidden" aria-label={`Placer ${p.firstName} ${p.lastName}`} onclick={() => onPick([p.id])}></button>
    {/if}
    {#if onDrag}<GripVertical class="text-muted-foreground size-3.5 shrink-0" aria-hidden="true" />{/if}
    {#if captainId === p.id}<Crown class="text-primary size-3.5 shrink-0" aria-label="Capitaine" />{/if}
    <span class="truncate">{p.firstName} {p.lastName}{#if proposed?.has(p.id)}<span class="sr-only"> (proposé)</span>{/if}</span>
    <span class="text-muted-foreground ml-auto shrink-0 text-xs">{p.level ? LEVEL_LABELS[p.level] : ''}{p.present ? '' : ' · absent'}</span>
  </div>
{/snippet}

<div role="list" class="space-y-1">
  {#each units as u (u.key)}
    {#if u.label}
      <div role="listitem" class="border-primary/40 bg-primary/5 rounded-lg border border-dashed p-1">
        <div
          role="presentation"
          class="text-primary flex items-center gap-1 px-1 text-xs font-semibold {onDrag ? 'cursor-grab active:cursor-grabbing' : ''}"
          draggable={!!onDrag}
          ondragstart={(e) => start(u.players.map((p) => p.id), e)}
          ondragend={onDragEnd}
          title={onDrag ? 'Glisser tout le groupe' : undefined}
        >
          {#if onDrag}<GripVertical class="size-3.5" aria-hidden="true" />{/if}{u.label}
          {#if onPick}<button type="button" class="ml-auto min-h-9 px-2 font-semibold underline md:hidden" onclick={() => onPick(u.players.map((p) => p.id))}>Tout le groupe</button>{/if}
        </div>
        <div role="list">{#each u.players as p (p.id)}{@render ligne(p)}{/each}</div>
      </div>
    {:else}
      {@render ligne(u.players[0])}
    {/if}
  {/each}
</div>
