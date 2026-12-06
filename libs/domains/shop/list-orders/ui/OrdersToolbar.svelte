<script lang="ts">
  import { Download, Plus } from '@lucide/svelte';
  import {
    Button,
    DataTableToolbar,
    FilterSheet,
    dockDePage,
    formatAmount,
    toSeasonOptions,
    type SwipeAction
  } from '@nba/ui';
  import type { OrdersTab, Season } from './orders-manager-types';
  import { libelleDeMois, OPTIONS_FOURNISSEUR } from './orders-filters';
  import OrdersCriteres from './OrdersCriteres.svelte';

  /**
   * La barre d'outils de l'écran des commandes, et ses critères.
   *
   * Les deux tables la partageaient déjà par snippets interposés, chacune
   * réinstallant sa propre `DataTableToolbar` ; elle vit désormais ici, une fois.
   *
   * **Tout ce qui réduit la liste est derrière la loupe, et nulle part ailleurs** :
   * la saison, qui fixe le périmètre, la vue, qui choisit l'étape, la catégorie et
   * l'article, qui isolent une famille (les cordages) ou une opération (les maillots),
   * et le mois de commande, qui sert à pointer un relevé de prestataire. Ce qui reste
   * au-dessus de la liste ne règle rien — ce sont les jetons, qui disent ce qui est
   * appliqué et permettent de le défaire d'un appui.
   */
  let {
    searchTerm = $bindable(''),
    selectedSeason = $bindable(''),
    activeTab = $bindable('open'),
    articleChoisi = $bindable(''),
    categorieChoisie = $bindable(''),
    moisChoisi = $bindable(''),
    fournisseurChoisi = $bindable(''),
    articles = [],
    categories = [],
    mois = [],
    total,
    seasons = [],
    counts,
    resultCount = 0,
    canCreate = false,
    onCreate,
    onExport
  }: {
    searchTerm?: string;
    selectedSeason?: string;
    activeTab?: OrdersTab;
    /** Le produit parent retenu ; vide pour tous. Les tailles d'un maillot s'y rangent. */
    articleChoisi?: string;
    categorieChoisie?: string;
    /** « 2026-11 » : le mois de commande retenu ; vide pour tous. */
    moisChoisi?: string;
    fournisseurChoisi?: string;
    articles?: { value: string; label: string }[];
    categories?: { value: string; label: string }[];
    mois?: { value: string; label: string }[];
    /** Ce que pèse la vue affichée, pour pointer un relevé d'un coup d'œil. */
    total?: { commandes: number; articles: number; cents: number };
    seasons?: Season[];
    /** Le compte de chaque vue, affiché dans le choix comme dans les jetons. */
    counts: Record<OrdersTab, number>;
    /** Ce que la vue en cours affiche, pour le bouton de la feuille de filtres. */
    resultCount?: number;
    canCreate?: boolean;
    onCreate?: () => void;
    /** Télécharger la vue courante en CSV ; absent quand elle est vide. */
    onExport?: () => void;
  } = $props();

  let filtresOuverts = $state(false);

  const seasonItems = $derived(
    seasons.length > 0
      ? toSeasonOptions(seasons, { markClosed: true })
      : [{ label: 'Saison 2025-2026', value: '25-26' }]
  );

  /*
    La vue réunie est le défaut : elle montre d'un coup ce qui attend une décision,
    un règlement ou une remise. Les autres suivent les états du workflow, dans
    l'ordre du parcours, plus les issues sans suite ; ce sont des restrictions, et c'est à ce
    titre qu'elles se signalent par un jeton.
  */
  const VUES: { value: OrdersTab; label: string }[] = [
    { value: 'open', label: 'En cours' },
    { value: 'all', label: 'Toutes les commandes' },
    { value: 'created', label: 'Nouvelles' },
    { value: 'awaiting_payment', label: 'Validées, en attente de paiement' },
    { value: 'paid', label: 'Payées' },
    { value: 'delivered', label: 'Livrées' },
    { value: 'closed', label: 'Refusées ou annulées' }
  ];

  const vueItems = $derived(
    VUES.map((v) => ({ value: v.value, label: `${v.label} (${counts[v.value]})` }))
  );

  const libelleDeVue = (vue: OrdersTab) => VUES.find((v) => v.value === vue)?.label ?? vue;

  const libelleDArticle = $derived(articles.find((a) => a.value === articleChoisi)?.label ?? 'Article');

  const isFilterActive = $derived(
    activeTab !== 'open' || articleChoisi !== '' || categorieChoisie !== '' || moisChoisi !== '' || fournisseurChoisi !== ''
  );
  /** Le total ne se montre que sur une liste réduite : c'est un outil de contrôle. */
  const afficherTotal = $derived(
    total !== undefined && (articleChoisi !== '' || categorieChoisie !== '' || moisChoisi !== '' || fournisseurChoisi !== '' || searchTerm.trim() !== '')
  );
  const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;

  const criteres = $derived([
    ...(activeTab !== 'open'
      ? [{ id: 'vue', label: libelleDeVue(activeTab), onRemove: () => (activeTab = 'open') }]
      : []),
    ...(categorieChoisie
      ? [{ id: 'categorie', label: categorieChoisie, onRemove: () => (categorieChoisie = '') }]
      : []),
    ...(articleChoisi
      ? [{ id: 'article', label: libelleDArticle, onRemove: () => (articleChoisi = '') }]
      : []),
    ...(moisChoisi
      ? [{ id: 'mois', label: `Commandes de ${libelleDeMois(moisChoisi)}`, onRemove: () => (moisChoisi = '') }]
      : []),
    ...(fournisseurChoisi
      ? [{
          id: 'fournisseur',
          label: OPTIONS_FOURNISSEUR.find((o) => o.value === fournisseurChoisi)?.label ?? fournisseurChoisi,
          onRemove: () => (fournisseurChoisi = '')
        }]
      : [])
  ]);

  /*
    Créer une commande descend dans la barre du bas : c'est la seule action de cet
    écran, et elle vivait en haut d'une barre d'outils qui défile hors de l'écran dès
    qu'on parcourt la liste.
  */
  $effect(() => {
    const actions: SwipeAction[] = [];
    if (canCreate && onCreate) {
      actions.push({ id: 'creer-commande', label: 'Créer une commande', icon: Plus, run: onCreate });
    }
    if (onExport) {
      actions.push({ id: 'exporter-commandes', label: 'Exporter en CSV', icon: Download, run: onExport });
    }
    if (actions.length === 0) return;
    return dockDePage.declarerActions(actions);
  });
</script>

{#snippet criteresDeListe()}
  <OrdersCriteres
    bind:selectedSeason
    bind:activeTab
    bind:articleChoisi
    bind:categorieChoisie
    bind:moisChoisi
    bind:fournisseurChoisi
    saisons={seasonItems.map((s) => ({ value: String(s.value), label: s.label }))}
    vues={vueItems}
    {articles}
    {categories}
    {mois}
  />
{/snippet}

<DataTableToolbar
  bind:searchValue={searchTerm}
  searchPlaceholder="Rechercher une commande (adhérent, article…)"
  dockSearch
  hasFilters={true}
  filtersActive={isFilterActive}
  activeFilters={criteres}
  onOpenFilters={() => (filtresOuverts = true)}
>
  {#snippet filters()}
    <h4 class="border-b border-border pb-2 text-sm font-semibold">Options de filtrage</h4>
    <div class="space-y-4 pt-2">
      {@render criteresDeListe()}
    </div>
  {/snippet}

  {#snippet actions()}
    <!-- Sur téléphone, ces actions vivent dans la barre du bas. -->
    {#if onExport}
      <Button variant="outline" onclick={onExport} class="hidden h-9 gap-2 md:inline-flex">
        <Download class="h-4 w-4" />
        Exporter
      </Button>
    {/if}
    {#if canCreate && onCreate}
      <Button onclick={onCreate} class="hidden h-9 gap-2 md:inline-flex">
        <Plus class="h-4 w-4" />
        Créer une commande
      </Button>
    {/if}
  {/snippet}
</DataTableToolbar>

{#if afficherTotal && total}
  <p class="text-sm text-muted-foreground" data-testid="orders-total">
    {pluriel(total.commandes, 'commande')}{#if total.articles !== total.commandes}
      · {pluriel(total.articles, 'article')}{/if} · <span class="font-medium text-foreground">{formatAmount(total.cents)}</span>
  </p>
{/if}

<FilterSheet
  bind:open={filtresOuverts}
  description="Ces critères s'ajoutent à la recherche."
  {resultCount}
  itemName="commande"
  hasActiveFilters={isFilterActive}
  onReset={() => {
    activeTab = 'open';
    articleChoisi = '';
    categorieChoisie = '';
    moisChoisi = '';
    fournisseurChoisi = '';
    filtresOuverts = false;
  }}
>
  {@render criteresDeListe()}
</FilterSheet>
