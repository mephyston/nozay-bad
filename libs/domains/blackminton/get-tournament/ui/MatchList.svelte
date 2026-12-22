<script lang="ts">
  import type { MatchView } from '../dto';

  /**
   * Des matchs de poule ou des finales (RF-BLK-007) : terrain, équipes, score. Un match sans
   * terrain attend qu'un terrain se libère. `onPick` : l'admin ouvre la saisie du score.
   */
  let {
    matches,
    highlight = null,
    onPick
  }: {
    matches: MatchView[];
    highlight?: number | null;
    onPick?: (match: MatchView) => void;
  } = $props();

  const vainqueur = (m: MatchView, cote: 'A' | 'B') => m.scoreA !== null && m.scoreB !== null && (cote === 'A' ? m.scoreA > m.scoreB : m.scoreB > m.scoreA);
  const lieu = (m: MatchView) => (m.finalRank !== null ? `Finale ${m.finalRank === 1 ? 'des 1ᵉʳˢ' : `des ${m.finalRank}ᵉˢ`}` : m.court && m.scoreA === null ? `Terrain ${m.court}` : m.scoreA === null ? 'À suivre' : 'Joué');
</script>

<ul class="bg-card divide-y rounded-xl border">
  {#each matches as m (m.id)}
    <li>
      <svelte:element
        this={onPick ? 'button' : 'div'}
        type={onPick ? 'button' : undefined}
        class="flex w-full items-center gap-3 px-4 py-3 text-left {onPick ? 'hover:bg-muted/50' : ''}"
        onclick={onPick ? () => onPick(m) : undefined}
      >
        <span class="text-muted-foreground w-24 shrink-0 text-xs">{lieu(m)}{m.finalRank !== null && m.court ? ` · T${m.court}` : ''}</span>
        <span class="min-w-0 grow space-y-0.5 text-sm">
          <span class="block truncate" class:font-semibold={vainqueur(m, 'A')} class:text-primary={highlight === m.teamA.id}>{m.teamA.name}</span>
          <span class="block truncate" class:font-semibold={vainqueur(m, 'B')} class:text-primary={highlight === m.teamB.id}>{m.teamB.name}</span>
        </span>
        <span class="shrink-0 space-y-0.5 text-right text-sm tabular-nums">
          {#if m.scoreA === null}
            <span class="text-muted-foreground text-xs">{onPick ? 'Saisir' : '—'}</span>
          {:else}
            <span class="block" class:font-semibold={vainqueur(m, 'A')}>{m.scoreA}</span>
            <span class="block" class:font-semibold={vainqueur(m, 'B')}>{m.scoreB}</span>
          {/if}
        </span>
      </svelte:element>
      {#if m.forfeit}<p class="text-muted-foreground px-4 pb-2 text-xs">Forfait : équipe retirée.</p>{/if}
    </li>
  {/each}
</ul>
