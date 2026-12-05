<script lang="ts">
  import { ChoiceField, FormField } from '@nba/ui';
  import type { OrdersTab } from './orders-manager-types';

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
    /** « 2026-11 » : le mois de remise retenu ; vide pour tous. */
    moisChoisi?: string;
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
    Le mois est celui de la **remise** : seules les commandes livrées en ont un. Le
    choisir depuis les commandes en cours donnerait une liste vide ; on bascule donc
    sur la vue des livrées, qui est ce que l'on pointe face au relevé d'un prestataire.
  */
  function choisirMois(valeur: string) {
    if (valeur && activeTab !== 'delivered') activeTab = 'delivered';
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

<FormField id="filter-month" label="Mois de remise">
  <ChoiceField
    id="filter-month"
    label="Mois de remise"
    options={[{ value: '', label: 'Tous les mois' }, ...mois]}
    bind:value={moisChoisi}
    onChange={choisirMois}
  />
</FormField>
