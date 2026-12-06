<script lang="ts">
  import GenreAdherent from './GenreAdherent.svelte';
  import { Ban, HandCoins, PackageCheck, X } from '@lucide/svelte';
  import type { SvelteSet } from 'svelte/reactivity';
  import {
    Amount,
    Badge,
    Checkbox,
    DataTable,
    DataTableColumnHeader,
    DataTableRowActions,
    DropdownMenu,
    RowActionItems,
    Table
  } from '@nba/ui';
  import type { Snippet } from 'svelte';
  import type { OrderItem, OrdersTab } from './orders-manager-types';
  import OrdersList from './OrdersList.svelte';
  import { basculerTri, sensDe, trierCommandes, type ColonneTri, type Tri } from './orders-sort';
  import {
    actionsDeCommande,
    AUCUN_DROIT,
    dateFr,
    estOuverte,
    etapeOuverte,
    ETAPE_LABELS,
    ETAPE_VARIANTS,
    montantCents,
    type DroitsCommande
  } from './orders-row-model';

  /**
   * Une seule action ici, et sur les seules commandes livrées : annuler la remise.
   * Refusées et annulées sont des issues fermées, elles n'ont plus de menu. Une
   * commande payée n'est pas encore de l'histoire : elle attend d'être remise, et vit
   * dans les commandes en cours, où se défait aussi son encaissement.
   *
   * Sous 768 px, {@link OrdersList} prend le relais : même projection de ligne et même
   * fiche de détail que les commandes ouvertes, seul le jeu d'actions change.
   */
  let {
    historyOrders = [],
    vue = 'delivered',
    isClosed = false,
    toolbar: barreDOutils,
    onUndeliver,
    onPointer,
    selection,
    onOuvrir,
    droits = AUCUN_DROIT,
    tri = $bindable(null)
  }: {
    historyOrders?: OrderItem[];
    /** `delivered` ou `closed` : la vue d'issues que la table montre ; `all` : toutes, pour contrôler. */
    vue?: OrdersTab;
    isClosed?: boolean;
    /** La barre d'outils, commune aux deux tables et rendue par l'écran. */
    toolbar?: Snippet;
    onUndeliver?: (id: number) => void;
    /** Pointer une ligne réglée au fournisseur, ou retirer le pointage ; absent sans le droit. */
    onPointer?: (item: OrderItem, settled: boolean) => void;
    /**
     * Les commandes cochées pour pointer un relevé fournisseur, tenues par l'écran ;
     * absent sans le droit d'encaisser, et la colonne des cases disparaît.
     */
    selection?: SvelteSet<number>;
    onOuvrir: (item: OrderItem) => void;
    /** Annuler une remise relève de `decider` ; sans lui, l'historique se lit seulement. */
    droits?: DroitsCommande;
    /** Le tri des colonnes, tenu par l'écran pour survivre au rechargement. */
    tri?: Tri;
  } = $props();

  /*
    Seule la clôture retire les actions. Une transition en vol ne les fait pas
    disparaître de toutes les lignes le temps d'un aller-retour réseau — la
    ré-entrance est déjà gardée par `runTransition`, qui refuse un second appel.
  */
  const verrouille = $derived(isClosed);

  // Le tri ne vaut que pour la table : la liste au doigt garde l'ordre servi.
  const lignes = $derived(trierCommandes(historyOrders, tri));
  const trier = (colonne: ColonneTri) => (tri = basculerTri(tri, colonne));

  const toutCoche = $derived(selection !== undefined && lignes.length > 0 && lignes.every((l) => selection.has(l.order.id)));
  function toutCocher(coche: boolean) {
    for (const l of lignes) (coche ? selection?.add(l.order.id) : selection?.delete(l.order.id));
  }

  const copy = $derived(
    vue === 'closed'
      ? { emptyTitle: 'Aucune commande refusée ou annulée', emptyDescription: 'Aucune demande refusée ni commande annulée sur la saison.' }
      : vue === 'all'
        ? { emptyTitle: 'Aucune commande', emptyDescription: 'Aucune commande ne correspond à ces critères.' }
        : { emptyTitle: 'Aucune commande livrée', emptyDescription: "Aucun article n'a encore été remis sur la saison." }
  );
</script>

<DataTable
  data={lignes}
  mobileSpacing="list"
  emptyTitle={copy.emptyTitle}
  emptyDescription={copy.emptyDescription}
>
  {#snippet toolbar()}
    {@render barreDOutils?.()}
  {/snippet}

  {#snippet mobileView()}
    <OrdersList
      orders={historyOrders}
      {vue}
      {verrouille}
      {onUndeliver}
      {onPointer}
      {onOuvrir}
      {droits}
      emptyTitle={copy.emptyTitle}
      emptyDescription={copy.emptyDescription}
    />
  {/snippet}

  {#snippet header()}
    {#snippet entete(titre: string, colonne: ColonneTri, classe = '')}
      <DataTableColumnHeader
        title={titre}
        sortable
        sortDirection={sensDe(tri, colonne)}
        onSort={() => trier(colonne)}
        class={classe}
      />
    {/snippet}
    {#if selection}
      <Table.Head class="w-10">
        <Checkbox checked={toutCoche} onCheckedChange={(v) => toutCocher(!!v)} aria-label="Tout cocher" />
      </Table.Head>
    {/if}
    {@render entete('Date', 'date')}
    {@render entete('Adhérent', 'adherent')}
    {@render entete('Article', 'produit')}
    {@render entete('Quantité', 'quantite', 'text-center')}
    {@render entete('Paiement', 'reglement')}
    {@render entete('Total', 'montant', 'text-right')}
    {@render entete('Statut', 'statut', 'text-center')}
    <Table.Head class="w-12"><span class="sr-only">Actions</span></Table.Head>
  {/snippet}

  {#snippet row(item)}
    <Table.Row class="hover:bg-muted/50 transition-colors">
      {#if selection}
        <Table.Cell>
          <Checkbox
            checked={selection.has(item.order.id)}
            onCheckedChange={(v) => (v ? selection.add(item.order.id) : selection.delete(item.order.id))}
            aria-label={`Cocher la commande de ${item.member?.lastName ?? ''} ${item.member?.firstName ?? ''}`}
          />
        </Table.Cell>
      {/if}
      <Table.Cell class="text-muted-foreground whitespace-nowrap">
        {dateFr(item.order.createdAt)}
      </Table.Cell>
      <Table.Cell>
        {#if item.member}
          <div class="flex items-center gap-1.5 font-medium text-foreground">
            <span>{item.member.lastName} {item.member.firstName}</span>
            <GenreAdherent gender={item.member.gender} />
          </div>
          <div class="text-xs text-muted-foreground font-mono">
            Licence: {item.member.licence}
          </div>
        {:else}
          <span class="text-xs text-muted-foreground italic">Inconnu</span>
        {/if}
      </Table.Cell>
      <Table.Cell>
        {#if item.product}
          <span class="font-medium text-foreground">{item.product.name}</span>
        {:else}
          <span class="text-xs text-muted-foreground italic">Produit supprimé</span>
        {/if}
      </Table.Cell>
      <Table.Cell class="text-center font-semibold text-foreground">
        {item.order.quantity}
      </Table.Cell>
      <Table.Cell class="whitespace-nowrap">
        <Badge variant="outline">
          {item.order.paymentMethodLabel || item.order.paymentMethod}
        </Badge>
      </Table.Cell>
      <Table.Cell class="text-right font-bold text-foreground">
        <Amount cents={montantCents(item)} />
      </Table.Cell>
      <Table.Cell class="text-center">
        {#if estOuverte(item)}
          <!-- Vue « toutes » : une commande encore en cours dit à quelle étape elle en est. -->
          <Badge variant={ETAPE_VARIANTS[etapeOuverte(item)] as 'warning'}>
            {ETAPE_LABELS[etapeOuverte(item)]}
          </Badge>
        {:else if item.order.status === 'delivered'}
          <Badge variant="success">
            <PackageCheck class="w-3 h-3" />
            Livrée
          </Badge>
          {#if item.order.deliveredAt}
            <div class="text-[10px] text-muted-foreground mt-0.5">
              le {dateFr(item.order.deliveredAt)}
            </div>
          {/if}
          {#if item.order.ledgerEntryId}
            <div class="text-[10px] text-muted-foreground mt-0.5">
              Tx: #{item.order.ledgerEntryId}
            </div>
          {/if}
        {:else if item.order.status === 'rejected'}
          <Badge variant="destructive">
            <X class="w-3 h-3" />
            Refusée
          </Badge>
          {#if item.order.rejectionReason}
            <div
              class="mx-auto mt-0.5 max-w-48 truncate text-[10px] text-muted-foreground"
              title={item.order.rejectionReason}
            >
              {item.order.rejectionReason}
            </div>
          {/if}
        {:else if item.order.status === 'cancelled'}
          <Badge variant="outline">
            <Ban class="w-3 h-3" />
            Annulée
          </Badge>
        {/if}
        {#if item.order.supplierSettledAt}
          <!-- Le relevé du fournisseur se pointe à part du parcours de la commande. -->
          <div class="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-[color-mix(in_srgb,var(--color-info)_45%,var(--color-foreground))]">
            <HandCoins class="size-3" />
            Fournisseur réglé le {dateFr(item.order.supplierSettledAt)}
          </div>
        {/if}
      </Table.Cell>
      <Table.Cell class="text-right relative">
        {@const actions = actionsDeCommande(item, { verrouille, onUndeliver, onPointer, droits })}
        {#if actions.length > 0}
          <DataTableRowActions>
            <DropdownMenu.Label>Actions</DropdownMenu.Label>
            <RowActionItems {actions} {item} />
          </DataTableRowActions>
        {/if}
      </Table.Cell>
    </Table.Row>
  {/snippet}
</DataTable>
