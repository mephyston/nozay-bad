<script lang="ts">
  import { PageHeader, Tabs } from '@nba/ui';
  import { EveningSettings } from '@nba/blackminton-ui';
  import BlackmintonDesk from './BlackmintonDesk.svelte';
  import EcranDistant from './EcranDistant.svelte';

  /*
    La page est figée : l'identifiant du rendez-vous se lit dans l'URL du navigateur,
    et descend au relais en paramètre.
  */
  const eventId = typeof window === 'undefined' ? '' : (new URLSearchParams(window.location.search).get('event') ?? '');

  let onglet = $state('inscrits');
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

<Tabs.Root bind:value={onglet} class="mt-6 space-y-6">
  <Tabs.List>
    <Tabs.Trigger value="inscrits">Inscrits</Tabs.Trigger>
    <Tabs.Trigger value="reglages">Réglages</Tabs.Trigger>
  </Tabs.List>
  <Tabs.Content value="inscrits">
    <EcranDistant domaine="blackminton" ecran="registrations" parametres={{ event: eventId }}>
      {#snippet pret(d)}
        <BlackmintonDesk eventId={d.eventId} roster={d.roster} canWrite={d.canWrite} canCollect={d.canCollect} />
      {/snippet}
    </EcranDistant>
  </Tabs.Content>
</Tabs.Root>

<!-- Les réglages se chargent même onglet fermé : ils donnent le titre et la date de l'en-tête. -->
<div class="mt-6" class:hidden={onglet !== 'reglages'}>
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
