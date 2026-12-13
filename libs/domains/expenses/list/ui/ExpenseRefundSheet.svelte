<script lang="ts">
  import { Check } from '@lucide/svelte';
  import { ChoiceField, FormField, FormSheet, formatAmount } from '@nba/ui';
  import type { Expense } from './expenses-types';

  /**
   * Rembourser une note : par virement, ou en espèces sorties de la caisse.
   *
   * L'écriture partait toujours du compte courant, en virement. Un remboursement en
   * liquide obligeait à la corriger au grand livre, puis à compléter la caisse à la
   * main — au risque de compter la dépense deux fois.
   */
  let {
    note = $bindable(null),
    isSubmitting = false,
    error = '',
    onConfirm
  }: {
    /** La note à rembourser ; `null` ferme la feuille. */
    note?: Expense | null;
    isSubmitting?: boolean;
    error?: string;
    onConfirm: (note: Expense, paidWith: 'transfer' | 'cash') => void;
  } = $props();

  let paidWith = $state<'transfer' | 'cash'>('transfer');
  let open = $state(false);

  // Chaque ouverture repart du virement, le cas courant.
  $effect(() => {
    open = note !== null;
    if (note) paidWith = 'transfer';
  });

  const MODES = [
    { value: 'transfer', label: 'Par virement', hint: 'Depuis le compte bancaire' },
    { value: 'cash', label: 'En espèces', hint: 'Sorties de la caisse' }
  ];

  function soumettre(event: Event) {
    event.preventDefault();
    if (note) onConfirm(note, paidWith);
  }
</script>

<FormSheet
  bind:open
  onOpenChange={(ouverte) => { if (!ouverte) note = null; }}
  title="Rembourser la note"
  description={note ? `${note.emitterName} · ${formatAmount(note.amount)}` : ''}
  icon={Check}
  {error}
  {isSubmitting}
  submitLabel="Rembourser"
  submittingLabel="Remboursement…"
  onSubmit={soumettre}
>
  <FormField id="expense-paid-with" label="Mode de remboursement" hint="L'écriture de dépense part du compte correspondant : banque ou caisse.">
    <ChoiceField
      id="expense-paid-with"
      label="Mode de remboursement"
      options={MODES}
      value={paidWith}
      onChange={(v) => (paidWith = v as 'transfer' | 'cash')}
    />
  </FormField>
</FormSheet>
