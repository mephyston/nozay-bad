<script lang="ts">
  import { Button, EmptyState } from '@nba/ui';
  import { Wand2 } from '@lucide/svelte';
  import type { TeamFormation } from '../dto';
  import { LEVEL_LABELS } from '../../shared/labels';
  import { relayWrite } from '../../shared/relay-api';
  import TeamCard from './TeamCard.svelte';
  import ProposalSheet from './ProposalSheet.svelte';

  /**
   * L'onglet « Équipes » (RF-BLK-005) : les équipes et leurs présents, les joueurs sans équipe,
   * et vers 19h45 la proposition de formation. Après chaque écriture, l'écran relit tout.
   */
  let {
    eventId,
    formation,
    canWrite = false,
    endpoint,
    onReload
  }: {
    eventId: number;
    formation: TeamFormation;
    canWrite?: boolean;
    endpoint: string;
    /** Relire, avec `essai` pour relancer la proposition. */
    onReload: (essai?: number) => Promise<void>;
  } = $props();

  let proposition = $state(false);
  let essai = $state(0);
  let busy = $state(false);
  let message = $state('');
  let error = $state('');

  const ecrire = $derived(canWrite && !formation.closed);
  const presentsLibres = $derived(formation.lineup.seeking.filter((p) => p.present));
  const absentsLibres = $derived(formation.lineup.seeking.filter((p) => !p.present));
  const engagees = $derived(formation.lineup.teams.filter((t) => t.present > 0).length);

  async function agir(body: Record<string, unknown>, succes = '') {
    busy = true;
    error = '';
    try {
      await relayWrite(endpoint, { eventId, ...body });
      message = succes;
      await onReload(essai);
    } catch (e) {
      error = e instanceof Error ? e.message : "L'opération a échoué.";
    } finally {
      busy = false;
    }
  }
</script>

<div class="space-y-6">
  <dl class="grid grid-cols-2 gap-3 md:grid-cols-4">
    <div class="bg-card rounded-lg border p-3"><dt class="text-muted-foreground text-xs">Équipes avec un présent</dt><dd class="text-lg font-semibold">{engagees}</dd></div>
    <div class="bg-card rounded-lg border p-3"><dt class="text-muted-foreground text-xs">Présents sans équipe</dt><dd class="text-lg font-semibold">{presentsLibres.length}</dd></div>
    <div class="bg-card rounded-lg border p-3"><dt class="text-muted-foreground text-xs">Absents sans équipe</dt><dd class="text-lg font-semibold">{absentsLibres.length}</dd></div>
    <div class="bg-card rounded-lg border p-3"><dt class="text-muted-foreground text-xs">Parité</dt><dd class="text-lg font-semibold">{engagees % 2 === 0 ? 'Pair' : 'Impair'}</dd></div>
  </dl>

  {#if message}<p role="status" class="text-success text-sm">{message}</p>{/if}
  {#if error}<p role="alert" class="text-destructive text-sm">{error}</p>{/if}

  {#if ecrire && !formation.launched && presentsLibres.length > 0}
    <Button onclick={() => (proposition = true)}><Wand2 class="size-4" />Proposer la formation</Button>
  {:else if formation.launched}
    <p class="text-muted-foreground text-sm">Le tournoi est lancé : un arrivant se place dans une équipe depuis sa fiche, dans l'onglet Inscrits.</p>
  {/if}

  {#if formation.lineup.teams.length === 0}
    <EmptyState title="Aucune équipe" description="Les joueurs créent leur équipe depuis le portail ; l'outil formera les autres." />
  {:else}
    <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {#each formation.lineup.teams as team (team.id)}
        <TeamCard
          {team}
          canWrite={ecrire}
          {busy}
          onCaptain={(playerId) => agir({ action: 'organizeTeam', teamId: team.id, captainPlayerId: playerId }, `Capitaine de « ${team.name} » enregistré.`)}
          onRedraw={() => agir({ action: 'organizeTeam', teamId: team.id, redrawName: true }, `« ${team.name} » a un nouveau nom.`)}
        />
      {/each}
    </div>
  {/if}

  {#if formation.lineup.seeking.length > 0}
    <section class="space-y-2">
      <h2 class="font-semibold">Sans équipe</h2>
      <ul class="bg-card divide-y rounded-xl border text-sm">
        {#each formation.lineup.seeking as p (p.id)}
          <li class="flex items-center gap-2 px-4 py-2" class:text-muted-foreground={!p.present}>
            <span class="truncate">{p.firstName} {p.lastName}</span>
            <span class="text-muted-foreground ml-auto text-xs">{p.level ? LEVEL_LABELS[p.level] : ''}{p.present ? '' : ' · absent'}</span>
          </li>
        {/each}
      </ul>
    </section>
  {/if}
</div>

{#if ecrire}
  <ProposalSheet
    bind:open={proposition}
    {eventId}
    {formation}
    {endpoint}
    onRelaunch={() => onReload(++essai)}
    onApplied={async (m) => {
      message = m;
      await onReload(essai);
    }}
  />
{/if}
