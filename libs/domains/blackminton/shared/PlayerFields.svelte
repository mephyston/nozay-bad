<script lang="ts">
  import { ChoiceField, FormField, Input, SwitchField } from '@nba/ui';
  import { includesTournament, priceOf, type EveningPrices } from './evening';
  import { euros, FORMULA_LABELS, LEVEL_LABELS } from './labels';
  import { FORMULAS, LEVELS, type Formula, type Level } from './schema';

  /** Les champs d'un joueur dans les formulaires de l'organisateur (RF-BLK-002). */
  let {
    prefix,
    prices,
    firstName = $bindable(''),
    lastName = $bindable(''),
    formula = $bindable<Formula>('both'),
    level = $bindable<Level | ''>(''),
    photoConsent = $bindable(false)
  }: {
    /** Préfixe des identifiants de champ : deux formulaires peuvent coexister. */
    prefix: string;
    prices: EveningPrices;
    firstName?: string;
    lastName?: string;
    formula?: Formula;
    level?: Level | '';
    photoConsent?: boolean;
  } = $props();

  const formules = $derived(FORMULAS.map((f) => ({ value: f, label: `${FORMULA_LABELS[f]} · ${euros(priceOf(f, prices))}` })));
  const niveaux = LEVELS.map((l) => ({ value: l, label: LEVEL_LABELS[l] }));
</script>

<FormField id="{prefix}-prenom" label="Prénom"><Input id="{prefix}-prenom" placeholder="Prénom" autocomplete="off" bind:value={firstName} /></FormField>
<FormField id="{prefix}-nom" label="Nom"><Input id="{prefix}-nom" placeholder="Nom" autocomplete="off" bind:value={lastName} /></FormField>
<FormField id="{prefix}-formule" label="Formule">
  <ChoiceField id="{prefix}-formule" label="Formule" options={formules} value={formula} onChange={(v) => (formula = v as Formula)} />
</FormField>
{#if includesTournament(formula)}
  <FormField id="{prefix}-niveau" label="Niveau">
    <ChoiceField id="{prefix}-niveau" label="Niveau" options={niveaux} value={level} onChange={(v) => (level = v as Level)} />
  </FormField>
{/if}
<SwitchField id="{prefix}-photo" label="Accepte d'apparaître sur les photos" bind:checked={photoConsent} />
