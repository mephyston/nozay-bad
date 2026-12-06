<script lang="ts">
  import { CircleSlash, HandCoins, X } from '@lucide/svelte';
  import { Button, formatAmount, uiConfirm } from '@nba/ui';
  import type { OrderItem } from './orders-manager-types';
  import { totalDe } from './orders-filters';
  import { estPointableFournisseur } from './orders-row-model';

  /**
   * Le pointage d'un relevé fournisseur, sur les lignes cochées dans la table.
   *
   * Le cordeur envoie chaque mois la liste des raquettes cordées : on filtre Cordages et
   * le mois, on coche les lignes du relevé, et le nombre et le total affichés ici se
   * comparent à sa facture avant de pointer. Une ligne pointée ne se paie pas deux fois.
   */
  let {
    commandes,
    onPointer,
    onVider
  }: {
    /** Les commandes cochées, toutes affichées. */
    commandes: OrderItem[];
    onPointer: (settled: boolean) => Promise<void> | void;
    onVider: () => void;
  } = $props();

  const total = $derived(totalDe(commandes));
  const aPointer = $derived(commandes.filter((c) => estPointableFournisseur(c) && !c.order.supplierSettledAt));
  const pointees = $derived(commandes.filter((c) => c.order.supplierSettledAt));
  const nonValidees = $derived(commandes.filter((c) => !estPointableFournisseur(c) && !c.order.supplierSettledAt));
  const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;

  let enCours = $state(false);

  async function lancer(settled: boolean) {
    const n = commandes.length;
    const ok = await uiConfirm({
      title: settled ? 'Pointer réglées au fournisseur' : 'Retirer le pointage',
      description: settled
        ? `${pluriel(n, 'commande')} pour ${formatAmount(total.cents)} : le relevé du fournisseur doit porter les mêmes lignes. Elles seront datées d'aujourd'hui ; celles déjà pointées gardent leur date.`
        : `${pluriel(n, 'commande')} redeviendront à régler au fournisseur.`,
      confirmLabel: settled ? 'Pointer' : 'Retirer le pointage'
    });
    if (!ok) return;
    enCours = true;
    try {
      await onPointer(settled);
    } finally {
      enCours = false;
    }
  }
</script>

<div
  class="flex flex-wrap items-center gap-3 rounded-lg border border-info/40 bg-info/10 px-4 py-2.5 text-sm"
  data-testid="orders-pointage"
>
  <p class="mr-auto">
    <span class="font-semibold text-foreground">{pluriel(commandes.length, 'commande')} cochée{commandes.length > 1 ? 's' : ''}</span>
    · {formatAmount(total.cents)}
    {#if pointees.length > 0}
      <span class="text-muted-foreground">· {pluriel(pointees.length, 'déjà pointée')}</span>
    {/if}
  </p>

  {#if nonValidees.length > 0}
    <!-- Une demande jamais validée n'a rien coûté au fournisseur : l'API refuserait tout le lot. -->
    <p class="w-full text-xs text-muted-foreground sm:order-last">
      {pluriel(nonValidees.length, 'commande')} non validée{nonValidees.length > 1 ? 's' : ''} : à décocher pour pointer.
    </p>
  {/if}

  {#if aPointer.length > 0}
    <Button variant="info" onclick={() => lancer(true)} disabled={enCours || nonValidees.length > 0}>
      <HandCoins data-icon="inline-start" />
      Pointer réglées au fournisseur
    </Button>
  {/if}
  {#if pointees.length > 0 && aPointer.length === 0 && nonValidees.length === 0}
    <Button variant="outline" onclick={() => lancer(false)} disabled={enCours}>
      <CircleSlash data-icon="inline-start" />
      Retirer le pointage
    </Button>
  {/if}
  <Button variant="ghost" size="icon" onclick={onVider} aria-label="Tout décocher" disabled={enCours}>
    <X />
  </Button>
</div>
