<script lang="ts">
  import { PageHeader } from '@nba/ui';
  import { EveningSettings } from '@nba/blackminton-ui';
  import EcranDistant from './EcranDistant.svelte';

  /*
    La page est figée : l'identifiant du rendez-vous se lit dans l'URL du navigateur,
    et descend au relais en paramètre.
  */
  const eventId = typeof window === 'undefined' ? '' : (new URLSearchParams(window.location.search).get('event') ?? '');

  let titre = $state('Soirée blackminton');
  let date = $state('');
  const capter = (d: Record<string, any>) => {
    titre = d.evening?.event?.title ?? titre;
    const debut: string = d.evening?.event?.startsAt ?? '';
    date = debut
      ? new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
          .format(new Date(`${debut.slice(0, 10)}T12:00:00Z`))
      : '';
  };
</script>

<PageHeader title={titre} description={date ? `Soirée du ${date}. Le titre, la date et la publication se règlent dans l'agenda.` : undefined} />

<div class="mt-6">
  <EcranDistant domaine="blackminton" ecran="evening" variante="formulaire" parametres={{ event: eventId }} onDonnees={capter}>
    {#snippet pret(d)}
      <EveningSettings
        eventId={d.eventId}
        evening={d.evening}
        categories={d.categories}
        canWrite={d.canWrite}
        canReadAccounting={d.canReadAccounting}
      />
    {/snippet}
  </EcranDistant>
</div>
