<script lang="ts">
  import { DeskSheet, RegistrationsRoster, type Roster } from '@nba/blackminton-ui';

  /**
   * Les inscrits et l'accueil de la soirée (RF-BLK-004) : la liste, et au doigt le groupe
   * à encaisser. Après chaque écriture, la liste est relue : la caisse a pu encaisser aussi.
   */
  let { eventId, roster: initial, canWrite = false }: { eventId: number; roster: Roster; canWrite?: boolean } = $props();

  const endpoint = '/admin/api/blackminton/registrations';
  let roster = $state<Roster>(initial);
  let leadId = $state<number | null>(null);
  let ouvert = $state(false);

  const groupe = $derived(roster.groups.find((g) => g.leadId === leadId));

  async function relire() {
    const res = await fetch(`${endpoint}?event=${eventId}`);
    const payload = (await res.json().catch(() => null)) as { success?: boolean; data?: { roster: Roster } } | null;
    if (payload?.success && payload.data) roster = payload.data.roster;
  }
</script>

<RegistrationsRoster
  {roster}
  onOpenGroup={canWrite ? (id) => { leadId = id; ouvert = true; } : undefined}
/>

{#if groupe}
  <DeskSheet
    bind:open={ouvert}
    {eventId}
    title={`Accueil · ${groupe.players[0].firstName} ${groupe.players[0].lastName}`}
    players={groupe.players}
    {endpoint}
    canCancel={canWrite}
    closed={roster.closed}
    onchanged={relire}
  />
{/if}
