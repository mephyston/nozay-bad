<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ListRow, ListSearchField, ListView, TONE_CLASS, type SwipeAction } from '@nba/ui';
  import { Pencil, Trash2, Users } from '@lucide/svelte';
  import type { Roster } from '../dto';
  import { filterGroups, groupLabel, groupTotal, lines, summary } from './roster-model';

  /**
   * Les inscrits d'une soirée blackminton (RF-BLK-002) : chaque groupe sous celui qui l'a
   * ouvert, comme l'accueil les encaissera. Les équipes ont leur propre onglet.
   */
  let {
    roster,
    onOpenGroup,
    onEditPlayer,
    onRemovePlayer,
    actions
  }: {
    roster: Roster;
    /** Appui sur un joueur : l'accueil de son groupe. */
    onOpenGroup?: (leadId: number) => void;
    /** Modifier un joueur sans passer par son groupe : balayage au doigt, crayon à la souris. */
    onEditPlayer?: (playerId: number) => void;
    onRemovePlayer?: (playerId: number) => void;
    /** Les boutons de l'écran, au bout de la recherche et du filtre sur grand écran. */
    actions?: Snippet;
  } = $props();

  let terme = $state('');
  // Modifier d'abord : c'est l'action qu'un balayage long exécute et que la souris voit.
  const gestes = $derived<SwipeAction<{ id: number }>[]>([
    ...(onEditPlayer ? [{ id: 'modifier', label: 'Modifier', icon: Pencil, tone: 'primary' as const, run: (l: { id: number }) => onEditPlayer(l.id) }] : []),
    ...(onRemovePlayer ? [{ id: 'retirer', label: 'Retirer', icon: Trash2, tone: 'destructive' as const, run: (l: { id: number }) => onRemovePlayer(l.id) }] : [])
  ]);
  const groupes = $derived(filterGroups(roster.groups, terme));
  const toutes = $derived(lines(groupes));
  /** Le filtre par paiement : réglés (payé ou offert) ou à régler (rien payé, un reste, un trop-perçu). */
  let statut = $state('tous');
  const regle = (l: { valueTone?: string }) => l.valueTone === 'success';
  const lignes = $derived(statut === 'regles' ? toutes.filter(regle) : statut === 'a-encaisser' ? toutes.filter((l) => !regle(l)) : toutes);
  const filtres = $derived([
    { value: 'tous', label: 'Tous', count: toutes.length, point: '' },
    { value: 'a-encaisser', label: 'À régler', count: toutes.filter((l) => !regle(l)).length, point: 'bg-destructive' },
    { value: 'regles', label: 'Réglés', count: toutes.filter(regle).length, point: 'bg-success' }
  ]);
  const chiffres = $derived(summary(roster));
  /** Une couleur par ligne, pour voir d'un coup d'œil qui a payé : vert réglé ou offert, orange un reste, rouge rien payé. */
  // Classes écrites en entier (Tailwind ne lit pas une classe construite). La teinte va sur la couche qui glisse,
  // opaque : transparente, elle laissait voir les actions de balayage cachées dessous.
  const COULEUR = {
    success: 'border-l-4 border-l-success [&_[data-swipe-layer]]:bg-[color-mix(in_oklab,var(--color-success)_10%,var(--color-card))]',
    warning: 'border-l-4 border-l-warning [&_[data-swipe-layer]]:bg-[color-mix(in_oklab,var(--color-warning)_10%,var(--color-card))]',
    foreground: 'border-l-4 border-l-destructive [&_[data-swipe-layer]]:bg-[color-mix(in_oklab,var(--color-destructive)_10%,var(--color-card))]',
    muted: ''
  } as const;
</script>

<div class="space-y-6">
  <dl class="grid grid-cols-2 gap-3 md:grid-cols-4">
    {#each chiffres as c (c.label)}
      <div class="bg-card rounded-lg border p-3">
        <dt class="text-muted-foreground text-xs">{c.label}</dt>
        <dd class="text-lg font-semibold {c.tone ? TONE_CLASS[c.tone] : ''}">{c.value}</dd>
      </div>
    {/each}
  </dl>

  {#if roster.minorDuplicates.length > 0}
    <div role="status" class="border-warning/40 bg-warning/10 text-warning rounded-md border p-3 text-sm">
      Mineur peut-être inscrit deux fois par le même adulte :
      {roster.minorDuplicates.map((d) => `${d.firstName} ${d.lastName}`).join(', ')}. Vérifiez avec la famille.
    </div>
  {/if}

  <section class="space-y-3">
    <div class="flex flex-col gap-3 md:flex-row md:items-center">
    <div class="md:flex-1"><ListSearchField placeholder="Chercher un nom, une adresse, une équipe" bind:value={terme} /></div>
    <!-- Des pastilles plutôt que des segments : chacune porte la couleur des lignes qu'elle garde. -->
    <div class="grid grid-cols-3 gap-2 md:flex" role="group" aria-label="Filtrer par paiement">
      {#each filtres as f (f.value)}
        <button
          type="button"
          aria-pressed={statut === f.value}
          class="flex min-h-10 items-center justify-center gap-1.5 rounded-full border px-2 text-sm md:h-9 md:min-h-0 md:px-4 font-medium whitespace-nowrap transition-colors {statut === f.value ? 'bg-foreground text-background border-foreground' : 'bg-card hover:bg-muted'}"
          onclick={() => (statut = f.value)}
        >
          {#if f.point}<span class="size-2.5 rounded-full {f.point}" aria-hidden="true"></span>{/if}
          {f.label}
          <span class="tabular-nums {statut === f.value ? 'opacity-70' : 'text-muted-foreground'}">{f.count}</span>
        </button>
      {/each}
    </div>
    {@render actions?.()}
    </div>
    <ListView
      items={lignes}
      sections={(l) => l.groupKey}
      sectionLabel={(cle) => groupLabel(groupes, cle)}
      sectionValue={(cle) => groupTotal(groupes, cle)}
      emptyIcon={Users}
      emptyTitle={terme || statut !== 'tous' ? 'Aucun inscrit ne correspond' : 'Aucun inscrit pour le moment'}
      emptyDescription={terme || statut !== 'tous' ? undefined : 'Les inscriptions se prennent sur le portail de la soirée.'}
    >
      {#snippet listRow(ligne)}
        <ListRow
          item={ligne}
          title={ligne.title}
          subtitle={ligne.subtitle}
          value={ligne.value}
          valueTone={ligne.valueTone}
          valueCaption={ligne.valueCaption}
          class={ligne.valueTone ? COULEUR[ligne.valueTone as keyof typeof COULEUR] : undefined}
          onclick={onOpenGroup ? () => onOpenGroup(ligne.leadId) : undefined}
          actions={gestes}
          firstActionVisible
          chevron={onOpenGroup ? undefined : 'none'}
        />
      {/snippet}
    </ListView>
  </section>
</div>
