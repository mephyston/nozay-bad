<script lang="ts">
  import { Input } from "../input";
  import type { HTMLInputAttributes } from "svelte/elements";
  import type { WithElementRef } from "../../../lib/utils.js";
  import { cn } from "../../../lib/utils.js";
  import { getContext } from "svelte";
  import { CLE_CHAMP, type ContexteChamp } from "../../patterns/FormField.svelte";
  import { FIELD_ROW_BARE } from "../../../lib/field.js";
  import { creerIsMobile } from "../../../lib/hooks/is-mobile.svelte.js";

  type Props = Omit<WithElementRef<HTMLInputAttributes>, "value" | "type"> & {
    value?: number;
  };

  let { value = $bindable(0), class: className, ...restProps }: Props = $props();

  /*
    Sur téléphone, le libellé entre dans le champ, à gauche, et le montant se range à
    droite : la rangée iOS, celle des horaires. Pas comme texte d'invite : un montant est
    toujours pré-rempli (« 5,00 »), l'invite ne s'afficherait jamais et les tarifs d'une
    soirée s'aligneraient sans dire lequel est lequel. `keepLabel` garde le libellé au-dessus.
  */
  const champ = getContext<ContexteChamp | undefined>(CLE_CHAMP);
  const requete = creerIsMobile();
  const enRangee = $derived(!!champ && champ.absorbable && requete.current);

  $effect(() => {
    if (enRangee) champ!.absorberLabel();
  });

  function parseValue(val: string | number): number {
    if (val === null || val === undefined || val === '') return 0;
    if (typeof val === 'number') return val;
    const clean = val.toString().replace(/\s/g, '').replace(/\u202F/g, '').replace(/\u00A0/g, '').replace(',', '.');
    const parsed = parseFloat(clean);
    return isNaN(parsed) ? 0 : parsed;
  }

  function formatValue(val: number): string {
    return new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(val);
  }

  // Le texte affiché, lié au champ. Le nombre n'en est tiré qu'à la sortie du champ.
  let displayValue = $state(formatValue(value));

  /*
   * Se resynchroniser quand la valeur change de l'extérieur — et seulement alors.
   *
   * L'effet précédent lisait aussi le texte affiché : à chaque frappe, il comparait le texte
   * au nombre encore inchangé, les trouvait différents, et remettait le texte à l'ancien
   * nombre. Toute saisie d'un montant différent était effacée sous les doigts, sauf quand le
   * texte tapé revenait par hasard au même nombre. Le seul écran qui utilisait ce champ ne
   * sauvegardait rien, personne ne l'a vu.
   */
  let lastValue = value;
  $effect(() => {
    if (value !== lastValue) {
      lastValue = value;
      displayValue = formatValue(value);
    }
  });

  function handleBlur() {
    value = parseValue(displayValue);
    lastValue = value;
    displayValue = formatValue(value);
  }
</script>

{#if enRangee}
  <div class="border-input dark:bg-input/30 overflow-hidden rounded-lg border bg-transparent">
    <div data-field-row class={cn(FIELD_ROW_BARE, "justify-between")}>
      <label for={restProps.id} class="min-w-0 flex-1 truncate text-base">{champ!.label}</label>
      <span class="flex shrink-0 items-baseline gap-1">
        <input
          type="text"
          inputmode="decimal"
          class={cn("w-24 bg-transparent text-right text-base font-semibold font-outfit tabular-nums text-foreground outline-none", className)}
          bind:value={displayValue}
          onblur={handleBlur}
          {...restProps}
        />
        <span class="text-muted-foreground text-sm font-medium">€</span>
      </span>
    </div>
  </div>
{:else}
<div class="relative">
  <Input
    type="text"
    class={cn("pl-3 pr-6 text-foreground font-semibold font-outfit tabular-nums", className)}
    bind:value={displayValue}
    onblur={handleBlur}
    {...restProps}
  />
  <span class="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-medium">€</span>
</div>
{/if}
