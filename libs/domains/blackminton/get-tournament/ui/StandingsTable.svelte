<script lang="ts">
  import { Button } from '@nba/ui';
  import { UserMinus } from '@lucide/svelte';
  import type { StandingView } from '../dto';

  /** Le classement de la poule (RF-BLK-006) : taux de victoires, puis point-average (points marqués moins encaissés). */
  let {
    title,
    standings,
    highlight = null,
    onWithdraw
  }: {
    title: string;
    standings: StandingView[];
    /** Une équipe à mettre en évidence : celle du joueur connecté, sur le portail. */
    highlight?: number | null;
    /** Retirer une équipe : l'admin seulement. */
    onWithdraw?: (team: StandingView) => void;
  } = $props();

  const pct = (s: StandingView) => (s.played ? `${Math.round(s.winRate * 100)} %` : '—');
  const moyenne = (s: StandingView) => (!s.played ? '—' : s.pointAverage > 0 ? `+${s.pointAverage}` : String(s.pointAverage));
</script>

<section class="bg-card overflow-hidden rounded-xl border">
  <h3 class="border-b px-4 py-2 font-semibold">{title}</h3>
  <table class="w-full text-sm">
    <thead class="text-muted-foreground text-xs">
      <tr><th class="px-4 py-1 text-left">#</th><th class="py-1 text-left">Équipe</th><th class="px-2 py-1 text-right">V / J</th><th class="px-2 py-1 text-right" title="Taux de victoires">% V</th><th class="px-4 py-1 text-right" title="Point-average : points marqués moins encaissés">Point-av.</th>{#if onWithdraw}<th></th>{/if}</tr>
    </thead>
    <tbody>
      {#each standings as s (s.id)}
        <tr class="border-t" class:bg-primary={highlight === s.id} class:text-primary-foreground={highlight === s.id} class:opacity-50={s.withdrawn}>
          <td class="px-4 py-2 tabular-nums">{s.rank}</td>
          <td class="py-2">{s.name}{s.withdrawn ? ' (retirée)' : ''}</td>
          <td class="px-2 py-2 text-right tabular-nums">{s.wins} / {s.played}</td>
          <td class="px-2 py-2 text-right tabular-nums">{pct(s)}</td>
          <td class="px-4 py-2 text-right tabular-nums">{moyenne(s)}</td>
          {#if onWithdraw}
            <td class="pr-2 text-right">
              {#if !s.withdrawn}<Button variant="outline" size="sm" class="text-destructive" aria-label={`Retirer « ${s.name} » du tournoi`} onclick={() => onWithdraw(s)}><UserMinus />Retirer</Button>{/if}
            </td>
          {/if}
        </tr>
      {/each}
    </tbody>
  </table>
</section>
