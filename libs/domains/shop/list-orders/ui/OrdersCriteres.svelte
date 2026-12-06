<script lang="ts">
  import { ChoiceField, FormField } from '@nba/ui';
  import type { OrdersTab } from './orders-manager-types';
  import { OPTIONS_FOURNISSEUR } from './orders-filters';

  type Option = { value: string; label: string };

  /**
   * Les champs de critères de l'écran des commandes, rendus deux fois par la barre
   * d'outils : dans le panneau du bureau et dans la feuille du téléphone.
   */
  let {
    selectedSeason = $bindable(''),
    activeTab = $bindable('open'),
    articleChoisi = $bindable(''),
    categorieChoisie = $bindable(''),
    moisChoisi = $bindable(''),
    fournisseurChoisi = $bindable(''),
    saisons,
    vues,
    articles = [],
    categories = [],
    mois = []
  }: {
    selectedSeason?: string;
    activeTab?: OrdersTab;
    articleChoisi?: string;
    categorieChoisie?: string;
    /** « 2026-11 » : le mois de commande retenu ; vide pour tous. */
    moisChoisi?: string;
    /** `a-regler`, `regle` : le pointage du règlement au fournisseur ; vide pour toutes. */
    fournisseurChoisi?: string;
    saisons: Option[];
    /** Les vues, compte compris. */
    vues: Option[];
    articles?: Option[];
    categories?: Option[];
    mois?: Option[];
  } = $props();

  /*
    `ChoiceField` travaille sur des chaînes libres ; la vue, elle, est une union
    fermée. Le miroir évite de lier une union à un `string` — un aller-retour de
    liaison y ferait rentrer n'importe quelle chaîne, et rien dans la chaîne d'outils
    ne le dirait : `astro check` ne lit pas les .svelte des bibliothèques de domaine.
  */
  let vueChoisie = $state<string>(activeTab);
  $effect(() => {
    vueChoisie = activeTab;
  });

  /*
    Pointer un relevé, c'est voir **toutes** les commandes du mois : la raquette cordée
    attend parfois au club qu'on la paie ou qu'on la remette. Choisir un mois ou une
    catégorie depuis la vue par défaut (en cours) bascule donc sur « toutes » ; une vue
    choisie exprès reste. Laissée « en cours », la catégorie des volants, tous livrés,
    ne montrait rien.
  */
  function elargirVue(valeur: string) {
    if (valeur && activeTab === 'open') activeTab = 'all';
  }
</script>

<FormField id="filter-season" label="Saison">
  <ChoiceField id="filter-season" label="Saison" options={saisons} bind:value={selectedSeason} />
</FormField>

<FormField id="filter-view" label="Vue">
  <ChoiceField
    id="filter-view"
    label="Vue"
    options={vues}
    bind:value={vueChoisie}
    onChange={(v) => (activeTab = v as OrdersTab)}
  />
</FormField>

<FormField id="filter-category" label="Catégorie">
  <ChoiceField
    id="filter-category"
    label="Catégorie"
    options={[{ value: '', label: 'Toutes les catégories' }, ...categories]}
    bind:value={categorieChoisie}
    onChange={elargirVue}
  />
</FormField>

<FormField id="filter-article" label="Article">
  <ChoiceField
    id="filter-article"
    label="Article"
    options={[{ value: '', label: 'Tous les articles' }, ...articles]}
    bind:value={articleChoisi}
  />
</FormField>

<FormField id="filter-month" label="Mois de commande">
  <ChoiceField
    id="filter-month"
    label="Mois de commande"
    options={[{ value: '', label: 'Tous les mois' }, ...mois]}
    bind:value={moisChoisi}
    onChange={elargirVue}
  />
</FormField>

<FormField id="filter-supplier" label="Fournisseur">
  <ChoiceField
    id="filter-supplier"
    label="Fournisseur"
    options={OPTIONS_FOURNISSEUR}
    bind:value={fournisseurChoisi}
    onChange={elargirVue}
  />
</FormField>
