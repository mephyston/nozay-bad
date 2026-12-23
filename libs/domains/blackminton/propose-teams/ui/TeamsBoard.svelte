<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, EmptyState } from '@nba/ui';
  import { Plus, RefreshCw, Wand2 } from '@lucide/svelte';
  import type { TeamFormation } from '../dto';
  import { relayWrite } from '../../shared/relay-api';
  import TeamCard from './TeamCard.svelte';
  import SeekingColumn from './SeekingColumn.svelte';
  import PlaceSheet from './PlaceSheet.svelte';
  import { draftFrom, keyOf, nextNew, roomFor, toInput, viewOf, type Draft } from './draft';

  /**
   * L'onglet « Équipes » (RF-BLK-005). Jusqu'au lancement du tournoi, un joueur ou un groupe se
   * glisse d'une équipe à l'autre, vers « Sans équipe » ou vers une équipe nouvelle, et c'est
   * écrit aussitôt. « Proposer la formation » pose un aperçu sur le tableau : les joueurs proposés
   * se glissent sans rien écrire, jusqu'à « Valider ». Après chaque écriture, l'écran relit tout.
   */
  let { eventId, formation, canWrite = false, endpoint, onReload }: {
    eventId: number;
    formation: TeamFormation;
    canWrite?: boolean;
    endpoint: string;
    /** Relire, avec `essai` pour relancer la proposition. */
    onReload: (essai?: number) => Promise<void>;
  } = $props();

  let draft = $state<Draft | null>(null);
  let essai = $state(0);
  let busy = $state(false);
  let message = $state('');
  let error = $state('');

  // Une proposition relancée remplace l'aperçu en cours.
  $effect(() => {
    const p = formation.proposal;
    untrack(() => { if (draft) draft = draftFrom(p); });
  });

  const reglages = $derived(canWrite && !formation.closed);
  const ecrire = $derived(reglages && !formation.launched);
  // Tournoi lancé : les équipes sont figées, mais un arrivant sans équipe se glisse encore dans une équipe existante.
  const tardif = $derived(reglages && formation.launched);
  const engagees = $derived(formation.lineup.teams.filter((t) => t.present > 0).length);
  const vue = $derived(viewOf(formation.lineup, draft));
  const proposes = $derived(new Set(Object.entries(draft ?? {}).filter(([, k]) => k).map(([id]) => Number(id))));
  const libres = $derived(new Set(formation.lineup.seeking.map((p) => p.id)));
  const presentsLibres = $derived(formation.lineup.seeking.filter((p) => p.present).length);
  const equipes = $derived([...vue.teams, ...vue.created]);

  /** Les joueurs en cours de glissement, et la cible survolée. Dans l'aperçu, seuls les joueurs sans équipe bougent. */
  let dragged = $state<number[] | null>(null);
  let survol = $state<string | null>(null);
  const mobilesDe = (ids: number[]) => (draft || tardif ? ids.filter((id) => libres.has(id)) : ids);
  const onDrag = $derived((ecrire || tardif) && !busy ? (ids: number[], e: DragEvent) => {
    const mobiles = mobilesDe(ids);
    if (mobiles.length === 0) return e.preventDefault();
    dragged = mobiles;
    e.dataTransfer?.setData('text/plain', mobiles.join(','));
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  } : undefined);
  const finGlisser = () => { dragged = null; survol = null; };
  const accepteIds = (cible: string, ids: number[] | null) => {
    if (!ids) return false;
    if (cible === 'libres' || cible === 'nouvelle') return !tardif;
    const team = equipes.find((t) => keyOf(t.id) === cible);
    return !!team && roomFor(team, ids);
  };
  const accepte = (cible: string) => accepteIds(cible, dragged);

  // Au doigt : un appui ouvre le tiroir des destinations possibles.
  let aPlacer = $state<number[]>([]);
  let tiroir = $state(false);
  const onPick = $derived((ecrire || tardif) && !busy ? (ids: number[]) => { aPlacer = mobilesDe(ids); tiroir = aPlacer.length > 0; } : undefined);
  const tous = $derived(new Map([...vue.seeking, ...equipes.flatMap((t) => t.players)].map((p) => [p.id, p])));
  const titrePlacer = $derived(aPlacer.length === 1 ? `Placer ${tous.get(aPlacer[0])?.firstName ?? ''} ${tous.get(aPlacer[0])?.lastName ?? ''}` : `Placer ${aPlacer.length} joueurs`);
  const destinations = $derived([
    ...equipes.filter((t) => !aPlacer.every((id) => t.players.some((p) => p.id === id))).map((t) => ({ key: keyOf(t.id), label: t.name, detail: `${t.players.length} joueur${t.players.length > 1 ? 's' : ''}`, full: !accepteIds(keyOf(t.id), aPlacer) })),
    ...(accepteIds('nouvelle', aPlacer) ? [{ key: 'nouvelle', label: 'Nouvelle équipe' }] : []),
    ...(accepteIds('libres', aPlacer) && aPlacer.some((id) => !libres.has(id)) ? [{ key: 'libres', label: 'Sans équipe' }] : [])
  ]);

  function deposer(key: string, ids: number[]) {
    if (draft) {
      const cible = key === 'libres' ? '' : key === 'nouvelle' ? nextNew(draft) : key;
      draft = { ...draft, ...Object.fromEntries(ids.map((id) => [id, cible])) };
      return;
    }
    const n = ids.length > 1 ? `${ids.length} joueurs` : '1 joueur';
    const teamId = key.startsWith('t') ? Number(key.slice(1)) : null;
    if (tardif) {
      // Le placement joueur par joueur, le seul que le serveur admet après le lancement.
      void agir(async () => { for (const playerId of ids) await relayWrite(endpoint, { eventId, action: 'placePlayer', playerId, teamId }); }, `${n} placé${ids.length > 1 ? 's' : ''}.`);
      return;
    }
    void agir(() => relayWrite(endpoint, { eventId, action: 'movePlayers', playerIds: ids, teamId, newTeam: key === 'nouvelle' }), key === 'nouvelle' ? `${n} dans une nouvelle équipe.` : teamId === null ? `${n} remis sans équipe.` : `${n} déplacé${ids.length > 1 ? 's' : ''}.`);
  }

  /** Les gestionnaires d'une cible : `t<id>`, `n<i>`, `libres` ou `nouvelle`. */
  const cible = (key: string) => ({
    ondragover: (e: DragEvent) => { if (accepte(key)) { e.preventDefault(); survol = key; } },
    ondragleave: (e: DragEvent) => { if (!(e.currentTarget as Node).contains(e.relatedTarget as Node)) survol = null; },
    ondrop: (e: DragEvent) => {
      e.preventDefault();
      const ids = dragged;
      const ok = accepte(key);
      finGlisser();
      if (ids && ok) deposer(key, ids);
    }
  });
  const etat = (key: string) => (!dragged ? '' : survol === key ? 'ring-primary ring-2' : accepte(key) ? 'ring-primary/30 ring-1' : 'opacity-40');

  async function agir(ecriture: () => Promise<unknown>, succes: string) {
    busy = true;
    error = '';
    try {
      await ecriture();
      if (succes) message = succes;
      await onReload(essai);
    } catch (e) {
      error = e instanceof Error ? e.message : "L'opération a échoué.";
    } finally {
      busy = false;
    }
  }

  function valider() {
    const input = toInput(draft!);
    void agir(async () => {
      const out = await relayWrite<{ placed: number; teams: string[] }>(endpoint, { eventId, action: 'applyFormation', ...input });
      draft = null;
      message = `${out.placed} joueur${out.placed > 1 ? 's' : ''} placé${out.placed > 1 ? 's' : ''}${out.teams.length ? ` ; nouvelles équipes : ${out.teams.join(', ')}` : ''}.`;
    }, '');
  }
  const incompletes = $derived(formation.proposal.incomplete.map((id) => formation.lineup.teams.find((t) => t.id === id)?.name).filter(Boolean));
</script>

<div class="space-y-4">
  <p class="text-muted-foreground text-sm">{engagees} équipe{engagees > 1 ? 's' : ''} avec un présent · {engagees % 2 === 0 ? 'nombre pair' : 'nombre impair'}</p>
  {#if message}<p role="status" class="text-success text-sm">{message}</p>{/if}
  {#if error}<p role="alert" class="text-destructive text-sm">{error}</p>{/if}

  {#if formation.launched}
    <p class="text-muted-foreground text-sm">Le tournoi est lancé : les équipes sont figées. Un arrivant sans équipe se glisse encore dans une équipe, 6 joueurs au plus.</p>
  {:else if draft}
    <div class="border-primary/40 bg-primary/5 flex flex-wrap items-center gap-2 rounded-xl border p-3">
      <p class="grow text-sm">Aperçu : {proposes.size} joueur{proposes.size > 1 ? 's' : ''} proposé{proposes.size > 1 ? 's' : ''}, en orange. Glissez-les pour ajuster ; rien n'est écrit avant « Valider ».{#if incompletes.length} À régler à la main : {incompletes.join(', ')}.{/if}</p>
      <Button variant="ghost" disabled={busy} onclick={() => (draft = null)}>Annuler</Button>
      <Button variant="outline" disabled={busy} onclick={() => onReload(++essai)}><RefreshCw class="size-4" />Autre proposition</Button>
      <Button disabled={busy || proposes.size === 0} onclick={valider}>Valider la formation</Button>
    </div>
  {:else if ecrire}
    <div class="flex flex-wrap items-center gap-3">
      <Button disabled={busy || presentsLibres === 0} onclick={() => (draft = draftFrom(formation.proposal))}><Wand2 class="size-4" />Proposer la formation</Button>
      <p class="text-muted-foreground text-sm">
        {presentsLibres === 0 ? "Aucun présent n'attend d'équipe : encaissez les arrivants à l'accueil." : 'Glissez un joueur par son nom, ou un groupe par son en-tête, vers une autre équipe. Au téléphone, maintenez le doigt sur un joueur ou sur l\'en-tête d\'un groupe.'}
      </p>
    </div>
  {/if}

  <div class="grid items-start gap-4 lg:grid-cols-[18rem_1fr]">
    <section role="group" aria-label="Sans équipe" class="bg-card space-y-2 rounded-xl border p-3 lg:sticky lg:top-20 {etat('libres')}" {...cible('libres')}>
      <SeekingColumn players={vue.seeking} {onDrag} onDragEnd={finGlisser} {onPick} />
    </section>

    <div class="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
      {#each equipes as team (team.id)}
        <div role="group" aria-label={team.name} class="rounded-xl transition {etat(keyOf(team.id))}" {...cible(keyOf(team.id))}>
          <TeamCard
            {team}
            canWrite={reglages && !draft && team.id > 0}
            {busy}
            {onDrag}
            onDragEnd={finGlisser}
            onPick={tardif ? undefined : onPick}
            proposed={proposes}
            onCaptain={(playerId) => agir(() => relayWrite(endpoint, { eventId, action: 'organizeTeam', teamId: team.id, captainPlayerId: playerId }), `Capitaine de « ${team.name} » enregistré.`)}
            onRedraw={() => agir(() => relayWrite(endpoint, { eventId, action: 'organizeTeam', teamId: team.id, redrawName: true }), `« ${team.name} » a un nouveau nom.`)}
          />
        </div>
      {/each}
      {#if ecrire}
        <div role="group" aria-label="Nouvelle équipe" class="text-muted-foreground flex min-h-32 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed p-4 text-center text-sm transition {etat('nouvelle')}" {...cible('nouvelle')}>
          <Plus class="size-5" />
          Déposez ici pour former une nouvelle équipe{draft ? '' : ', au nom tiré au sort'}.
        </div>
      {:else if equipes.length === 0}
        <EmptyState title="Aucune équipe" description="Les équipes se forment ici, le soir même, avec les présents." />
      {/if}
    </div>
  </div>
</div>

<PlaceSheet bind:open={tiroir} title={titrePlacer} targets={destinations} onChoose={(key) => deposer(key, aPlacer)} />
