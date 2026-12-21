<script lang="ts">
  import { Checkbox, Input } from '@nba/ui';
  import { FORMULES, NIVEAUX, euros, withTournament, type PlayerDraft, type Prices } from '../lib/registration-model';

  interface Props {
    player: PlayerDraft;
    prices: Prices;
    index: number;
    onremove?: () => void;
  }

  let { player = $bindable(), prices, index, onremove }: Props = $props();

  const titre = $derived(player.kind === 'self' ? 'Vous' : player.kind === 'adult' ? 'Adulte ajouté' : 'Mineur ajouté');
  const id = (champ: string) => `p${index}-${champ}`;
</script>

<fieldset class="bg-card space-y-4 rounded-xl border p-4">
  <legend class="sr-only">{titre}</legend>
  <div class="flex items-center justify-between gap-2">
    <p class="font-semibold">{titre}</p>
    {#if onremove}
      <button type="button" class="text-muted-foreground hover:text-foreground min-h-11 px-2 text-sm" onclick={onremove}>Retirer</button>
    {/if}
  </div>

  <div class="grid gap-3 sm:grid-cols-2">
    <label class="block space-y-1">
      <span class="text-sm">Prénom</span>
      <Input id={id('prenom')} autocomplete={player.kind === 'self' ? 'given-name' : 'off'} required bind:value={player.firstName} />
    </label>
    <label class="block space-y-1">
      <span class="text-sm">Nom</span>
      <Input id={id('nom')} autocomplete={player.kind === 'self' ? 'family-name' : 'off'} required bind:value={player.lastName} />
    </label>
  </div>

  {#if player.kind === 'adult'}
    <label class="block space-y-1">
      <span class="text-sm">Son adresse e-mail</span>
      <Input id={id('email')} type="email" autocomplete="off" required bind:value={player.email} />
      <span class="text-muted-foreground block text-xs">Il sera prévenu et pourra gérer lui-même son inscription.</span>
    </label>
  {/if}

  <div role="radiogroup" aria-label="Formule" class="grid grid-cols-3 gap-2">
    {#each FORMULES as f (f.value)}
      <button
        type="button"
        role="radio"
        aria-checked={player.formula === f.value}
        class="min-h-11 rounded-lg border p-2 text-center text-sm {player.formula === f.value ? 'border-primary bg-primary/10 font-semibold' : ''}"
        onclick={() => (player.formula = f.value)}
      >
        <span class="block">{f.label}</span>
        <span class="text-muted-foreground block text-xs">{euros(f.price(prices))}</span>
      </button>
    {/each}
  </div>

  {#if withTournament(player.formula)}
    <div role="radiogroup" aria-label="Niveau de jeu" class="space-y-2">
      <p class="text-sm">Niveau de jeu <span class="text-muted-foreground">(pour équilibrer les équipes)</span></p>
      {#each NIVEAUX as n (n.value)}
        <button
          type="button"
          role="radio"
          aria-checked={player.level === n.value}
          class="block min-h-11 w-full rounded-lg border p-2 text-left text-sm {player.level === n.value ? 'border-primary bg-primary/10' : ''}"
          onclick={() => (player.level = n.value)}
        >
          <span class="block font-medium">{n.label}</span>
          <span class="text-muted-foreground block text-xs">{n.hint}</span>
        </button>
      {/each}
    </div>
  {/if}

  <label class="flex items-start gap-3 text-sm">
    <Checkbox bind:checked={player.photoConsent} class="mt-0.5" aria-label="Consentement photo" />
    <span>
      {player.kind === 'self' ? "J'accepte" : player.kind === 'minor' ? "J'autorise ce mineur" : 'Il accepte'}
      d'apparaître sur les photos publiées par le club <span class="text-muted-foreground">(facultatif)</span>.
    </span>
  </label>
</fieldset>
