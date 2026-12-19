<script lang="ts">
  import FormField from '../../patterns/FormField.svelte';
  import AmountInput from './AmountInput.svelte';
</script>

<FormField id="prix" label="Jeu libre (€)">
  <AmountInput id="prix" value={5} />
</FormField>
