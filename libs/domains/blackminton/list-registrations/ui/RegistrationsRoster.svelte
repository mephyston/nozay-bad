<script lang="ts">
  import { ListRow, ListSearchField, ListView, TONE_CLASS } from '@nba/ui';
  import { Users } from '@lucide/svelte';
  import type { Roster } from '../dto';
  import { filterGroups, groupLabel, groupTotal, lines, summary } from './roster-model';

  /**
   * Les inscrits d'une soirée blackminton (RF-BLK-002) : chaque groupe sous celui qui l'a
   * ouvert, comme l'accueil les encaissera. Les équipes ont leur propre onglet.
   */
  let { roster, onOpenGroup }: { roster: Roster; /** Appui sur un joueur : l'accueil de son groupe. */ onOpenGroup?: (leadId: number) => void } = $props();

  let terme = $state('');
  const groupes = $derived(filterGroups(roster.groups, terme));
  const lignes = $derived(lines(groupes));
  const chiffres = $derived(summary(roster));
  /** Une couleur par ligne, pour voir d'un coup d'œil qui a payé : vert réglé ou offert, orange un reste, rouge rien payé. */
  const COULEUR = { success: 'border-l-4 border-l-success bg-success/10', warning: 'border-l-4 border-l-warning bg-warning/10', foreground: 'border-l-4 border-l-destructive bg-destructive/10', muted: '' } as const;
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
    <ListSearchField placeholder="Chercher un nom, une adresse, une équipe" bind:value={terme} />
    <ListView
      items={lignes}
      sections={(l) => l.groupKey}
      sectionLabel={(cle) => groupLabel(groupes, cle)}
      sectionValue={(cle) => groupTotal(groupes, cle)}
      emptyIcon={Users}
      emptyTitle={terme ? 'Aucun inscrit ne correspond' : 'Aucun inscrit pour le moment'}
      emptyDescription={terme ? undefined : 'Les inscriptions se prennent sur le portail de la soirée.'}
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
          chevron={onOpenGroup ? undefined : 'none'}
        />
      {/snippet}
    </ListView>
  </section>
</div>
