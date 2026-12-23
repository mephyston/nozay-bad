<script lang="ts">
  import { Button } from '@nba/ui';
  import { Megaphone } from '@lucide/svelte';
  import type { MatchView } from '../dto';

  /**
   * Des matchs de poule ou des finales (RF-BLK-007) : terrain, équipes, score. Un match sans
   * terrain attend qu'un terrain se libère. `onPick` : l'admin ouvre la saisie du score.
   */
  let {
    matches,
    highlight = null,
    onPick,
    matchMinutes,
    toCall = [],
    onCalled
  }: {
    matches: MatchView[];
    highlight?: number | null;
    onPick?: (match: MatchView) => void;
    /** Fourni (admin seulement) : un chronomètre depuis l'attribution du terrain, en alerte passé cette durée. */
    matchMinutes?: number;
    /** Les matchs que le micro n'a pas encore appelés (admin) : la ligne ressort, avec son bouton « Appelé ». */
    toCall?: number[];
    onCalled?: (matchId: number) => void;
  } = $props();

  let maintenant = $state(Date.now());
  $effect(() => {
    if (!matchMinutes) return;
    const t = setInterval(() => (maintenant = Date.now()), 1000);
    return () => clearInterval(t);
  });
  const ecoule = (m: MatchView) => (m.courtAt ? Math.max(0, Math.floor((maintenant - Date.parse(m.courtAt)) / 1000)) : null);
  const chrono = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  // Passé la durée réglée, l'équipe aurait dû venir donner son score ; 5 minutes de plus, il faut aller la chercher.
  const ton = (s: number) => (!matchMinutes || s < matchMinutes * 60 ? 'text-muted-foreground' : s < (matchMinutes + 5) * 60 ? 'text-warning font-semibold' : 'text-destructive font-semibold');

  const vainqueur = (m: MatchView, cote: 'A' | 'B') => m.scoreA !== null && m.scoreB !== null && (cote === 'A' ? m.scoreA > m.scoreB : m.scoreB > m.scoreA);
  const lieu = (m: MatchView) => (m.finalRank !== null ? `Finale ${m.finalRank === 1 ? 'des 1ᵉʳˢ' : `des ${m.finalRank}ᵉˢ`}` : m.court && m.scoreA === null ? `Terrain ${m.court}` : m.scoreA === null ? 'À suivre' : 'Joué');
</script>

<ul class="bg-card divide-y rounded-xl border">
  {#each matches as m (m.id)}
    {@const appeler = !!onCalled && toCall.includes(m.id)}
    <li class={appeler ? 'bg-primary/5 border-l-primary border-l-4' : ''}>
      <div class="flex items-center">
      <svelte:element
        this={onPick ? 'button' : 'div'}
        type={onPick ? 'button' : undefined}
        class="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left {onPick ? 'hover:bg-muted/50' : ''}"
        onclick={onPick ? () => onPick(m) : undefined}
      >
        <span class="text-muted-foreground w-24 shrink-0 text-xs">{lieu(m)}{m.finalRank !== null && m.court ? ` · T${m.court}` : ''}</span>
        <span class="min-w-0 grow space-y-0.5 text-sm">
          <span class="block truncate" class:font-semibold={vainqueur(m, 'A')} class:text-primary={highlight === m.teamA.id}>{m.teamA.name}</span>
          <span class="block truncate" class:font-semibold={vainqueur(m, 'B')} class:text-primary={highlight === m.teamB.id}>{m.teamB.name}</span>
        </span>
        <span class="shrink-0 space-y-0.5 text-right text-sm tabular-nums">
          {#if m.scoreA === null}
            <span class="text-muted-foreground block text-xs">{onPick ? 'Saisir' : '—'}</span>
            {#if matchMinutes && m.court && ecoule(m) !== null}
              {@const s = ecoule(m)!}
              <span class="block text-xs {ton(s)}" title="Temps depuis l'attribution du terrain">{chrono(s)}</span>
            {/if}
          {:else}
            <span class="block" class:font-semibold={vainqueur(m, 'A')}>{m.scoreA}</span>
            <span class="block" class:font-semibold={vainqueur(m, 'B')}>{m.scoreB}</span>
          {/if}
        </span>
      </svelte:element>
      {#if appeler}
        <!-- Hors du bouton de saisie : deux boutons ne s'imbriquent pas. -->
        <Button variant="outline" size="sm" class="mr-3 shrink-0" aria-label={`Appelé : terrain ${m.court}, ${m.teamA.name} contre ${m.teamB.name}`} onclick={() => onCalled?.(m.id)}>
          <Megaphone />Appelé
        </Button>
      {/if}
      </div>
      {#if m.forfeit}<p class="text-muted-foreground px-4 pb-2 text-xs">Forfait : équipe retirée.</p>{/if}
    </li>
  {/each}
</ul>
