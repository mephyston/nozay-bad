<script lang="ts">
  import { Button, EmptyState } from '@nba/ui';
  import { Plus, Wand2 } from '@lucide/svelte';
  import type { TeamFormation } from '../dto';
  import { relayWrite } from '../../shared/relay-api';
  import TeamCard from './TeamCard.svelte';
  import PlayerUnits from './PlayerUnits.svelte';
  import ProposalSheet from './ProposalSheet.svelte';
  import { fits } from './units';

  /**
   * L'onglet « Équipes » (RF-BLK-005) : les équipes et leurs présents, les joueurs sans équipe,
   * et vers 19h45 la proposition de formation. Jusqu'au lancement du tournoi, un joueur ou un
   * groupe d'inscription se glisse d'une équipe à l'autre, vers « Sans équipe » ou vers une
   * équipe nouvelle. Après chaque écriture, l'écran relit tout.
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

  /** Les joueurs en cours de glissement, et la cible survolée. */
  let dragged = $state<number[] | null>(null);
  let survol = $state<string | null>(null);
  const glisser = $derived(ecrire && !formation.launched && !busy);
  const onDrag = $derived(glisser ? (ids: number[], e: DragEvent) => { dragged = ids; e.dataTransfer?.setData('text/plain', ids.join(',')); if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'; } : undefined);
  const finGlisser = () => { dragged = null; survol = null; };
  const accepte = (cible: string) => {
    if (!dragged) return false;
    if (!cible.startsWith('t')) return true;
    const team = formation.lineup.teams.find((t) => `t${t.id}` === cible);
    return !!team && fits(team, dragged);
  };

  /** Les gestionnaires d'une cible : `t<id>`, `libres` ou `nouvelle`. */
  function cible(key: string, teamId: number | null, newTeam = false) {
    return {
      ondragover: (e: DragEvent) => { if (accepte(key)) { e.preventDefault(); survol = key; } },
      ondragleave: (e: DragEvent) => { if (!(e.currentTarget as Node).contains(e.relatedTarget as Node)) survol = null; },
      ondrop: (e: DragEvent) => {
        e.preventDefault();
        const ids = dragged;
        const ok = accepte(key);
        finGlisser();
        if (!ids || !ok) return;
        const n = ids.length > 1 ? `${ids.length} joueurs` : '1 joueur';
        void agir({ action: 'movePlayers', playerIds: ids, teamId, newTeam }, newTeam ? `${n} dans une nouvelle équipe.` : teamId === null ? `${n} remis sans équipe.` : `${n} déplacé${ids.length > 1 ? 's' : ''}.`);
      }
    };
  }
  const etat = (key: string) => (!dragged ? '' : survol === key ? 'ring-primary ring-2' : accepte(key) ? 'ring-primary/30 ring-1' : 'opacity-40');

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

  {#if glisser}<p class="text-muted-foreground text-sm">Glissez un joueur par son nom, ou un groupe par son en-tête, vers une autre équipe.</p>{/if}

  <div class="grid items-start gap-4 lg:grid-cols-[18rem_1fr]">
    <section role="group" aria-label="Sans équipe" class="bg-card space-y-2 rounded-xl border p-3 lg:sticky lg:top-20 {etat('libres')}" {...cible('libres', null)}>
      <h2 class="font-semibold">Sans équipe <span class="text-muted-foreground text-sm font-normal">· {formation.lineup.seeking.length}</span></h2>
      {#if formation.lineup.seeking.length > 0}
        <PlayerUnits players={formation.lineup.seeking} {onDrag} onDragEnd={finGlisser} />
      {:else}
        <p class="text-muted-foreground text-sm">Tous les joueurs du tournoi ont une équipe.</p>
      {/if}
    </section>

    <div class="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
      {#each formation.lineup.teams as team (team.id)}
        <div role="group" aria-label={team.name} class="rounded-xl transition {etat(`t${team.id}`)}" {...cible(`t${team.id}`, team.id)}>
          <TeamCard
            {team}
            canWrite={ecrire}
            {busy}
            {onDrag}
            onDragEnd={finGlisser}
            onCaptain={(playerId) => agir({ action: 'organizeTeam', teamId: team.id, captainPlayerId: playerId }, `Capitaine de « ${team.name} » enregistré.`)}
            onRedraw={() => agir({ action: 'organizeTeam', teamId: team.id, redrawName: true }, `« ${team.name} » a un nouveau nom.`)}
          />
        </div>
      {/each}
      {#if glisser}
        <div role="group" aria-label="Nouvelle équipe" class="text-muted-foreground flex min-h-32 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed p-4 text-center text-sm transition {etat('nouvelle')}" {...cible('nouvelle', null, true)}>
          <Plus class="size-5" />
          Déposez ici pour former une nouvelle équipe, au nom tiré au sort.
        </div>
      {:else if formation.lineup.teams.length === 0}
        <EmptyState title="Aucune équipe" description="Les joueurs créent leur équipe depuis le portail ; l'outil formera les autres." />
      {/if}
    </div>
  </div>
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
