<script lang="ts">
  import { Button, dockDePage, uiAlert, uiConfirm } from '@nba/ui';
  import { UserPlus } from '@lucide/svelte';
  import { DeskSheet, OnsiteSheet, PlayerSheet, RegistrationsRoster, removePlayer, type Roster } from '@nba/blackminton-ui';

  /**
   * Les inscrits et l'accueil de la soirée (RF-BLK-002, RF-BLK-004) : la liste, au doigt le
   * groupe à encaisser, et depuis le groupe la correction d'un joueur ou l'ajout d'un
   * arrivant. Après chaque écriture, la liste est relue : un autre écran a pu écrire aussi.
   * Le rôle Caissier·ère (`canCollect` sans `canWrite`) ouvre les groupes et encaisse en
   * espèces, sans rien corriger, ajouter ni offrir.
   */
  let {
    eventId,
    roster: initial,
    canWrite = false,
    canCollect = false
  }: { eventId: number; roster: Roster; canWrite?: boolean; canCollect?: boolean } = $props();

  const endpoint = '/admin/api/blackminton/registrations';
  let roster = $state<Roster>(initial);
  let leadId = $state<number | null>(null);
  let accueil = $state(false);
  let playerId = $state<number | null>(null);
  let modif = $state(false);
  let arrivant = $state(false);
  let groupeArrivant = $state<number | null>(null);
  let message = $state('');

  const groupe = $derived(roster.groups.find((g) => g.leadId === leadId));
  const joueurs = $derived(roster.groups.flatMap((g) => g.players));
  const joueur = $derived(joueurs.find((p) => p.id === playerId));
  const adultes = $derived(joueurs.filter((p) => !p.isMinor).map((p) => ({ id: p.id, name: `${p.firstName} ${p.lastName}` })));

  async function relire() {
    const res = await fetch(`${endpoint}?event=${eventId}`);
    const payload = (await res.json().catch(() => null)) as { success?: boolean; data?: { roster: Roster } } | null;
    if (payload?.success && payload.data) roster = payload.data.roster;
  }

  function inscrire(groupId: number | null) {
    groupeArrivant = groupId;
    arrivant = true;
  }

  // Sur téléphone, l'inscription d'un arrivant est le bouton rond de la barre du bas.
  $effect(() => dockDePage.declarerActions(canWrite && !roster.closed ? [{ id: 'arrivant', label: 'Inscrire un arrivant', icon: UserPlus, run: () => inscrire(null) }] : []));

  function modifier(id: number) {
    playerId = id;
    modif = true;
  }

  async function retirer() {
    const p = joueur;
    if (!p) return;
    const ok = await uiConfirm({
      title: `Retirer ${p.firstName} ?`,
      description: "Son inscription est supprimée. Un joueur payé ne se retire qu'après l'annulation de son paiement.",
      confirmLabel: 'Retirer',
      destructive: true
    });
    if (!ok) return;
    try {
      await removePlayer(endpoint, eventId, p.id);
      message = `${p.firstName} ${p.lastName} est retiré de la soirée.`;
      modif = false;
    } catch (e) {
      // Le refus s'acquitte : un joueur payé reste inscrit, l'organisateur doit le lire.
      await uiAlert({ title: 'Retrait impossible', description: e instanceof Error ? e.message : 'Réessayez dans un instant.' });
    }
    await relire();
  }
</script>

{#if message}<p role="status" class="text-muted-foreground mb-4 text-sm">{message}</p>{/if}

<RegistrationsRoster
  {roster}
  onOpenGroup={canWrite || canCollect ? (id) => { leadId = id; accueil = true; } : undefined}
  onEditPlayer={canWrite && !roster.closed ? modifier : undefined}
  onRemovePlayer={canWrite && !roster.closed ? (id) => { playerId = id; retirer(); } : undefined}
>
  {#snippet actions()}
    <!-- Sur téléphone, l'action vit dans le bouton rond de la barre du bas. -->
    {#if canWrite && !roster.closed}<Button class="hidden rounded-full md:inline-flex md:h-9" onclick={() => inscrire(null)}><UserPlus />Inscrire un arrivant</Button>{/if}
  {/snippet}
</RegistrationsRoster>

{#if groupe}
  <DeskSheet
    bind:open={accueil}
    {eventId}
    title={`Accueil · ${groupe.players[0].firstName} ${groupe.players[0].lastName}`}
    players={groupe.players}
    {endpoint}
    canCancel={canWrite}
    {canCollect}
    canOffer={canWrite}
    closed={roster.closed}
    onchanged={relire}
    onEditPlayer={canWrite ? modifier : undefined}
    onAddToGroup={canWrite ? () => inscrire(groupe.leadId) : undefined}
  />
{/if}

{#if joueur}
  <PlayerSheet bind:open={modif} {eventId} player={joueur} prices={roster.prices} teams={roster.teams} {endpoint} onchanged={relire} onremove={retirer} />
{/if}

<OnsiteSheet
  bind:open={arrivant}
  {eventId}
  prices={roster.prices}
  {endpoint}
  adults={adultes}
  teams={roster.teams}
  teamsFormed={roster.teamsFormed}
  onsiteLimitAt={roster.onsiteLimitAt}
  groupId={groupeArrivant}
  onchanged={(prenom) => { message = `${prenom} est inscrit.`; relire(); }}
/>
