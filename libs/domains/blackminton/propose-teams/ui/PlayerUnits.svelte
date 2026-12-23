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
  // Au doigt, pas de glisser : Chrome Android le lancerait au maintien, à la place de l'appui long.
  const tactile = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  const glisse = $derived(!!onDrag && !tactile);
  /** Au clavier (un clic sans pointeur, `detail` à 0) ; au doigt, un appui court ne fait rien. */
  const placer = (ids: number[]) => (e: MouseEvent) => { if (e.detail === 0) onPick?.(ids); };
  /** Le maintien du doigt, 500 ms sans bouger de plus de 10 px : le tiroir s'ouvre sous le doigt. */
  function maintien(node: HTMLElement, ids: number[]) {
    let minuteur: ReturnType<typeof setTimeout> | undefined;
    let x = 0, y = 0;
    const stop = () => clearTimeout(minuteur);
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || !onPick) return;
      x = e.clientX; y = e.clientY;
      minuteur = setTimeout(() => {
        // Le relâché qui suit tomberait sur le fond du tiroir ouvert, et le refermerait.
        const avaler = (c: Event) => { c.preventDefault(); c.stopPropagation(); };
        window.addEventListener('click', avaler, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', avaler, { capture: true }), 1500);
        onPick?.(ids);
      }, 500);
    };
    const move = (e: PointerEvent) => { if (Math.abs(e.clientX - x) > 10 || Math.abs(e.clientY - y) > 10) stop(); };
    node.addEventListener('pointerdown', down);
    node.addEventListener('pointermove', move);
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) node.addEventListener(t, stop);
    return { update: (n: number[]) => (ids = n), destroy: stop };
  }

  function start(ids: number[], e: DragEvent) {
    e.stopPropagation();
    onDrag?.(ids, e);
  }
</script>

{#snippet ligne(p: LineupPlayer)}
  <div
    role="listitem"
    class="relative flex min-h-9 items-center gap-2 rounded px-1 py-0.5 text-sm select-none [-webkit-touch-callout:none] md:min-h-0 md:select-auto {onDrag ? 'hover:bg-muted cursor-grab active:cursor-grabbing' : ''}"
    class:text-muted-foreground={!p.present}
    class:text-primary={proposed?.has(p.id)}
    draggable={glisse}
    ondragstart={(e) => start([p.id], e)}
    ondragend={onDragEnd}
  >
    {#if onPick}
      <!-- Au doigt : un appui long ouvre le tiroir de placement (le glisser ne descend pas la page). -->
      <button type="button" class="absolute inset-0 md:hidden" aria-label={`Placer ${p.firstName} ${p.lastName}`} onclick={placer([p.id])} use:maintien={[p.id]}></button>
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
          class="text-primary relative flex min-h-9 items-center gap-1 px-1 text-xs font-semibold select-none [-webkit-touch-callout:none] md:min-h-0 md:select-auto {onDrag ? 'cursor-grab active:cursor-grabbing' : ''}"
          draggable={glisse}
          ondragstart={(e) => start(u.players.map((p) => p.id), e)}
          ondragend={onDragEnd}
          title={onDrag ? 'Glisser tout le groupe' : undefined}
        >
          {#if onDrag}<GripVertical class="size-3.5" aria-hidden="true" />{/if}{u.label}
          {#if onPick}<button type="button" class="absolute inset-0 md:hidden" aria-label={`Placer tout le groupe : ${u.label}`} onclick={placer(u.players.map((p) => p.id))} use:maintien={u.players.map((p) => p.id)}></button>{/if}
        </div>
        <div role="list">{#each u.players as p (p.id)}{@render ligne(p)}{/each}</div>
      </div>
    {:else}
      {@render ligne(u.players[0])}
    {/if}
  {/each}
</div>
