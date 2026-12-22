<script lang="ts">
  import { FormSheet } from '@nba/ui';
  import type { PlayerView } from '@nba/blackminton-api';
  import { FORMULES, NIVEAUX, euros, withTournament, type Formula, type Level, type Prices } from '../lib/registration-model';
  import { act, messageOf } from '../lib/portal-actions';

  interface Props {
    eventId: number;
    player: PlayerView;
    prices: Prices;
    onclose: () => void;
  }

  let { eventId, player, prices, onclose }: Props = $props();
  let formula = $state<Formula>(player.formula);
  let level = $state<Level | ''>(player.level ?? '');
  let error = $state('');
  let busy = $state(false);

  const quitteEquipe = $derived(player.teamId !== null && !withTournament(formula));

  async function enregistrer(event: Event) {
    event.preventDefault();
    if (withTournament(formula) && !level) return void (error = 'Indiquez le niveau : la formule comprend le tournoi.');
    error = '';
    busy = true;
    try {
      await act(eventId, 'update-player', { playerId: player.id, formula, level: withTournament(formula) ? level : null });
      location.reload();
    } catch (e) {
      error = messageOf(e);
      busy = false;
    }
  }
</script>

<!-- Un tiroir qui monte du bas sur téléphone, comme partout ailleurs. -->
<FormSheet open title="Modifier {player.firstName}" {error} isSubmitting={busy} submitLabel="Enregistrer" submittingLabel="Enregistrement…" onSubmit={enregistrer} onOpenChange={(o) => { if (!o) onclose(); }}>
  <div role="radiogroup" aria-label="Formule" class="grid grid-cols-3 gap-2">
    {#each FORMULES as f (f.value)}
      <button
        type="button"
        role="radio"
        aria-checked={formula === f.value}
        class="min-h-11 rounded-lg border p-2 text-center text-sm {formula === f.value ? 'border-primary bg-primary/10 font-semibold' : ''}"
        onclick={() => (formula = f.value)}
      >
        <span class="block">{f.label}</span>
        <span class="text-muted-foreground block text-xs">{euros(f.price(prices))}</span>
      </button>
    {/each}
  </div>
  {#if withTournament(formula)}
    <div role="radiogroup" aria-label="Niveau de jeu" class="grid grid-cols-3 gap-2">
      {#each NIVEAUX as n (n.value)}
        <button
          type="button"
          role="radio"
          aria-checked={level === n.value}
          class="min-h-11 rounded-lg border p-2 text-sm {level === n.value ? 'border-primary bg-primary/10 font-semibold' : ''}"
          onclick={() => (level = n.value)}
        >
          {n.label}
        </button>
      {/each}
    </div>
  {/if}
  {#if quitteEquipe}
    <p class="text-warning text-sm">Sans le tournoi, {player.firstName} quittera son équipe.</p>
  {/if}
</FormSheet>
