<script lang="ts">
  /**
   * Le vœu du groupe pour le tournoi (RF-BLK-005) : jouer seul, ou accepter d'être complété.
   * Proposé dès 3 joueurs du tournoi : en deçà, l'équipe sera forcément complétée.
   */
  let { value = $bindable('open'), disabled = false, onchange }: { value?: 'own' | 'open'; disabled?: boolean; onchange?: (v: 'own' | 'open') => void } = $props();

  const CHOIX = [
    { value: 'open', label: 'On peut nous compléter', hint: "Les organisateurs peuvent ajouter d'autres joueurs à notre équipe." },
    { value: 'own', label: 'Rien que nous', hint: 'Nous formons une équipe à nous seuls.' }
  ] as const;
</script>

<div role="radiogroup" aria-label="Notre équipe au tournoi" class="grid gap-2 sm:grid-cols-2">
  {#each CHOIX as c (c.value)}
    <button
      type="button"
      role="radio"
      aria-checked={value === c.value}
      {disabled}
      class="min-h-11 rounded-lg border p-3 text-left text-sm disabled:opacity-50 {value === c.value ? 'border-primary bg-primary/10' : ''}"
      onclick={() => {
        value = c.value;
        onchange?.(c.value);
      }}
    >
      <span class="block font-semibold">{c.label}</span>
      <span class="text-muted-foreground block text-xs">{c.hint}</span>
    </button>
  {/each}
</div>
