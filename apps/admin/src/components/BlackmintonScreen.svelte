<script lang="ts">
  import { PageHeader, Tabs } from '@nba/ui';
  import { CloseEvening, EveningSettings } from '@nba/blackminton-ui';
  import BlackmintonDesk from './BlackmintonDesk.svelte';
  import BlackmintonTeams from './BlackmintonTeams.svelte';
  import BlackmintonTournament from './BlackmintonTournament.svelte';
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
    <Tabs.Trigger value="equipes">Équipes</Tabs.Trigger>
    <Tabs.Trigger value="tournoi">Tournoi</Tabs.Trigger>
    <Tabs.Trigger value="reglages">Réglages</Tabs.Trigger>
  </Tabs.List>
  <Tabs.Content value="inscrits">
    <EcranDistant domaine="blackminton" ecran="registrations" parametres={{ event: eventId }}>
      {#snippet pret(d)}
        <BlackmintonDesk eventId={d.eventId} roster={d.roster} canWrite={d.canWrite} canCollect={d.canCollect} />
      {/snippet}
    </EcranDistant>
  </Tabs.Content>
  <!-- Chaque onglet se charge à son ouverture, et se relit à chaque retour : un autre écran a pu écrire. -->
  <Tabs.Content value="equipes">
    {#if onglet === 'equipes'}
      <EcranDistant domaine="blackminton" ecran="teams" parametres={{ event: eventId }}>
        {#snippet pret(d)}
          <BlackmintonTeams eventId={d.eventId} formation={d.formation} canWrite={d.canWrite} />
        {/snippet}
      </EcranDistant>
    {/if}
  </Tabs.Content>
  <Tabs.Content value="tournoi">
    {#if onglet === 'tournoi'}
      <EcranDistant domaine="blackminton" ecran="tournament" parametres={{ event: eventId }}>
        {#snippet pret(d)}
          <BlackmintonTournament eventId={d.eventId} tournament={d.tournament} canWrite={d.canWrite} />
        {/snippet}
      </EcranDistant>
    {/if}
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
        paymentMethods={d.paymentMethods}
        canWrite={d.canWrite}
        canReadAccounting={d.canReadAccounting}
      />
      <CloseEvening eventId={d.eventId} closedAt={d.evening.closedAt} canWrite={d.canWrite} />
    {/snippet}
  </EcranDistant>
</div>
