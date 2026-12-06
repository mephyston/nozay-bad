<script lang="ts">
  import GenreAdherent from './GenreAdherent.svelte';
  import { Badge, ListView, ListRow } from '@nba/ui';
  import type { OrderItem, OrdersTab } from './orders-manager-types';
  import type { DroitsCommande } from './orders-row-model';
  import {
    AUCUN_DROIT,
    ETAPES_OUVERTES,
    ETAPE_LABELS,
    ETAPE_VARIANTS,
    actionsDeCommande,
    enRetard,
    estOuverte,
    etapeOuverte,
    issueCommande,
    ligneCommande
  } from './orders-row-model';

  /**
   * Les commandes en liste, au doigt.
   *
   * Remplace deux jeux de cartes écrits à la main — un par table — qui empilaient
   * chacun huit informations et deux boutons de pleine largeur par commande. Une
   * ligne dit désormais qui, quoi, combien et quand ; le moyen de paiement, la date
   * de mise en attente et la référence de l'écriture vivent sur la fiche, à un appui.
   *
   * Les décisions passent par le balayage, et restent atteignables au clavier par le
   * bouton escamoté de chaque ligne : une seule déclaration, trois chemins.
   */
  let {
    orders = [],
    vue,
    verrouille = false,
    onPrimary,
    onSecondary,
    onUndeliver,
    onPointer,
    onOuvrir,
    droits = AUCUN_DROIT,
    emptyTitle,
    emptyDescription
  }: {
    orders?: OrderItem[];
    /** La vue affichée : `open` regroupe les trois étapes, les autres sont homogènes. */
    vue: OrdersTab;
    /** Saison clôturée, ou transition en cours : plus aucune action n'est offerte. */
    verrouille?: boolean;
    onPrimary?: (id: number) => void;
    onSecondary?: (id: number) => void;
    onUndeliver?: (id: number) => void;
    /** Pointer une ligne réglée au fournisseur, ou retirer le pointage ; absent sans le droit. */
    onPointer?: (item: OrderItem, settled: boolean) => void;
    onOuvrir: (item: OrderItem) => void;
    droits?: DroitsCommande;
    emptyTitle?: string;
    emptyDescription?: string;
  } = $props();

  /**
   * Dans la vue réunie, l'étape devient une section plutôt qu'un badge par ligne.
   *
   * L'ordre est celui du parcours — on valide, on encaisse, on remet — et non celui du
   * relais, pour que les blocs ne changent pas de place d'un chargement à
   * l'autre. Un en-tête porte son compte, ce qui remplace les compteurs que la
   * liste déroulante de statut affichait en libellé.
   */
  const rangees = $derived(
    vue === 'open'
      ? [...orders].sort(
          (a, b) => ETAPES_OUVERTES.indexOf(etapeOuverte(a)) - ETAPES_OUVERTES.indexOf(etapeOuverte(b))
        )
      : orders
  );

</script>

<ListView
  items={rangees}
  sections={vue === 'open' ? (item) => etapeOuverte(item) : undefined}
  sectionLabel={(cle) => ETAPE_LABELS[cle as keyof typeof ETAPE_LABELS] ?? cle}
  {emptyTitle}
  {emptyDescription}
>
  {#snippet listRow(item)}
    {@const l = ligneCommande(item)}
    {@const retard = enRetard(item)}
    {@const issue = issueCommande(item)}
    <ListRow
      {item}
      onclick={() => onOuvrir(item)}
      title={l.titre}
      subtitle={l.sousTitre}
      value={l.valeur}
      valueTone={l.ton}
      valueCaption={l.legende}
      actions={actionsDeCommande(item, { verrouille, onPrimary, onSecondary, onUndeliver, onPointer, droits })}
    >
      <!--
        Le snippet se déclare toujours : sous un `{#if}` il ne serait pas passé en
        propriété au composant. C'est son contenu qui est conditionnel.
      -->
      {#snippet badge()}
        <GenreAdherent gender={item.member?.gender} />
        {#if issue}
          <Badge variant={issue.variant as 'success'} size="xs">{issue.label}</Badge>
        {:else if vue === 'all' && estOuverte(item)}
          <!-- Toutes les commandes mêlées : l'étape se lit sur la ligne, faute de section. -->
          <Badge variant={ETAPE_VARIANTS[etapeOuverte(item)] as 'warning'} size="xs">{ETAPE_LABELS[etapeOuverte(item)]}</Badge>
        {:else if retard !== null}
          <!-- Au-delà d'une semaine, la commande est dans le périmètre de la relance. -->
          <Badge variant="warning" size="xs">{retard} j</Badge>
        {/if}
      {/snippet}
    </ListRow>
  {/snippet}
</ListView>
