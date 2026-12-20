<script lang="ts">
  import { Badge, ListRow, ListSearchField, ListView, TONE_CLASS } from '@nba/ui';
  import { Users } from '@lucide/svelte';
  import type { Roster } from '../dto';
  import { filterGroups, groupLabel, groupTotal, lines, summary, TEAM_MAX } from './roster-model';

  /**
   * Les inscrits d'une soirée blackminton (RF-BLK-002) : chaque groupe sous celui qui l'a
   * ouvert, comme l'accueil les encaissera, puis les équipes. Lecture seule pour l'instant.
   */
  let { roster, onOpenGroup }: { roster: Roster; /** Appui sur un joueur : l'accueil de son groupe. */ onOpenGroup?: (leadId: number) => void } = $props();

  let terme = $state('');
  const groupes = $derived(filterGroups(roster.groups, terme));
  const lignes = $derived(lines(groupes));
  const chiffres = $derived(summary(roster));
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
          onclick={onOpenGroup ? () => onOpenGroup(Number(ligne.groupKey)) : undefined}
          chevron={onOpenGroup ? undefined : 'none'}
        />
      {/snippet}
    </ListView>
  </section>

  {#if roster.teams.length > 0}
    <section class="space-y-3">
      <h2 class="text-lg font-semibold">Équipes</h2>
      <ListView items={roster.teams}>
        {#snippet listRow(t)}
          <ListRow
            item={t}
            title={t.name}
            subtitle={`Code ${t.code}${t.completable ? ' · complétable' : ''}${t.hasCaptain ? '' : ' · sans capitaine'}`}
            value={`${t.size} / ${TEAM_MAX}`}
            valueTone={t.size < 3 ? 'warning' : 'foreground'}
            chevron="none"
          >
            {#snippet badge()}{#if t.size < 3}<Badge variant="outline">incomplète</Badge>{/if}{/snippet}
          </ListRow>
        {/snippet}
      </ListView>
    </section>
  {/if}
</div>
