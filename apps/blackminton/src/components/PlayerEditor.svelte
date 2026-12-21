<script lang="ts">
  import { Button, Checkbox, ErrorAlert } from '@nba/ui';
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
  let photo = $state(player.photoConsent);
  let error = $state('');
  let busy = $state(false);

  const quitteEquipe = $derived(player.teamId !== null && !withTournament(formula));

  async function enregistrer() {
    if (withTournament(formula) && !level) return void (error = 'Indiquez le niveau : la formule comprend le tournoi.');
    error = '';
    busy = true;
    try {
      await act(eventId, 'update-player', { playerId: player.id, formula, level: withTournament(formula) ? level : null, photoConsent: photo });
      location.reload();
    } catch (e) {
      error = messageOf(e);
      busy = false;
    }
  }
</script>

<div class="space-y-3 pb-3">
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
  <label class="flex items-start gap-3 text-sm">
    <Checkbox bind:checked={photo} class="mt-0.5" aria-label="Consentement photo" />
    <span>Apparaître sur les photos publiées par le club</span>
  </label>
  {#if error}<ErrorAlert message={error} />{/if}
  <div class="flex gap-2">
    <Button disabled={busy} onclick={enregistrer}>{busy ? 'Enregistrement…' : 'Enregistrer'}</Button>
    <Button variant="ghost" onclick={onclose}>Fermer</Button>
  </div>
</div>
