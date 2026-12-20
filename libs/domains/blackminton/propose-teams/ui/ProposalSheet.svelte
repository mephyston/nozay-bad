<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, FormSheet, Select } from '@nba/ui';
  import { RefreshCw } from '@lucide/svelte';
  import type { TeamFormation } from '../dto';
  import { levelValue, type LineupPlayer } from '../../shared/lineup';
  import { LEVEL_LABELS } from '../../shared/labels';
  import { relayWrite } from '../../shared/relay-api';

  /**
   * La proposition de formation (RF-BLK-005) : l'organisateur la revoit, déplace un joueur d'un
   * groupe à l'autre, la relance ou l'applique. Rien n'est écrit avant « Appliquer ».
   */
  let {
    open = $bindable(false),
    eventId,
    formation,
    endpoint,
    onRelaunch,
    onApplied
  }: {
    open?: boolean;
    eventId: number;
    formation: TeamFormation;
    endpoint: string;
    onRelaunch: () => void;
    onApplied: (message: string) => void;
  } = $props();

  /** La cible de chaque joueur : `t<id>` une équipe existante, `n<i>` une équipe nouvelle, `''` personne. */
  let cible = $state<Record<number, string>>({});
  let busy = $state(false);
  let error = $state('');

  $effect(() => {
    const p = formation.proposal;
    untrack(() => {
      const next: Record<number, string> = {};
      for (const c of p.completions) for (const id of c.playerIds) next[id] = `t${c.teamId}`;
      p.newTeams.forEach((t, i) => t.playerIds.forEach((id) => (next[id] = `n${i}`)));
      for (const id of p.unplaced) next[id] = '';
      cible = next;
      error = '';
    });
  });

  const joueurs = $derived(new Map(formation.lineup.seeking.map((p) => [p.id, p])));
  const equipes = $derived(new Map(formation.lineup.teams.map((t) => [t.id, t])));
  const nouvelles = $derived(Math.max(formation.proposal.newTeams.length, ...Object.values(cible).filter((c) => c.startsWith('n')).map((c) => Number(c.slice(1)) + 1)));
  const groupes = $derived.by(() => {
    const out = new Map<string, LineupPlayer[]>();
    for (const [id, c] of Object.entries(cible)) {
      const p = joueurs.get(Number(id));
      if (p) out.set(c, [...(out.get(c) ?? []), p]);
    }
    return [...out].sort(([a], [b]) => a.localeCompare(b));
  });
  const titre = (c: string) => (c === '' ? 'Sans place' : c.startsWith('t') ? `${equipes.get(Number(c.slice(1)))?.name ?? 'Équipe'} : à compléter` : `Nouvelle équipe ${Number(c.slice(1)) + 1}`);
  const force = (ps: LineupPlayer[]) => (ps.reduce((s, p) => s + levelValue(p), 0) / ps.length).toFixed(1).replace('.', ',');
  const options = $derived([
    ...formation.proposal.completions.map((c) => ({ value: `t${c.teamId}`, label: equipes.get(c.teamId)?.name ?? 'Équipe' })),
    ...formation.lineup.teams.filter((t) => t.completable && !formation.proposal.completions.some((c) => c.teamId === t.id)).map((t) => ({ value: `t${t.id}`, label: t.name })),
    ...Array.from({ length: nouvelles + 1 }, (_, i) => ({ value: `n${i}`, label: `Nouvelle équipe ${i + 1}` })),
    { value: '', label: 'Sans place' }
  ]);

  async function appliquer(event: Event) {
    event.preventDefault();
    busy = true;
    error = '';
    const par = (prefixe: string) => groupes.filter(([c]) => c.startsWith(prefixe));
    try {
      const out = await relayWrite<{ placed: number; teams: string[] }>(endpoint, {
        action: 'applyFormation',
        eventId,
        completions: par('t').map(([c, ps]) => ({ teamId: Number(c.slice(1)), playerIds: ps.map((p) => p.id) })),
        newTeams: par('n').map(([, ps]) => ({ playerIds: ps.map((p) => p.id) }))
      });
      open = false;
      onApplied(`${out.placed} joueur${out.placed > 1 ? 's' : ''} placé${out.placed > 1 ? 's' : ''}${out.teams.length ? `, ${out.teams.length} équipe${out.teams.length > 1 ? 's' : ''} formée${out.teams.length > 1 ? 's' : ''} : ${out.teams.join(', ')}` : ''}.`);
    } catch (e) {
      error = e instanceof Error ? e.message : "L'application a échoué.";
    } finally {
      busy = false;
    }
  }
</script>

<FormSheet bind:open title="Proposition de formation" description="Les présents en recherche d'équipe. Déplacez un joueur si besoin, puis appliquez." {error} isSubmitting={busy} submitLabel="Appliquer" namedActions onSubmit={appliquer}>
  <Button variant="outline" size="sm" disabled={busy} onclick={onRelaunch}><RefreshCw class="size-4" />Relancer la proposition</Button>
  {#if groupes.length === 0}<p class="text-muted-foreground text-sm">Aucun joueur présent n'attend d'équipe.</p>{/if}
  {#each groupes as [c, ps] (c)}
    <section class="space-y-2">
      <h3 class="text-sm font-semibold">{titre(c)} <span class="text-muted-foreground font-normal">· {ps.length} · force {force(ps)}</span></h3>
      {#each ps as p (p.id)}
        <label class="flex items-center gap-2 text-sm">
          <span class="min-w-0 grow truncate">{p.firstName} {p.lastName} <span class="text-muted-foreground text-xs">{p.level ? LEVEL_LABELS[p.level] : ''}</span></span>
          <div class="w-44 shrink-0"><Select value={c} onchange={(e: Event) => (cible = { ...cible, [p.id]: (e.currentTarget as HTMLSelectElement).value })}>
            {#each options as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
          </Select></div>
        </label>
      {/each}
    </section>
  {/each}
  {#if formation.proposal.incomplete.length > 0}
    <p class="text-warning text-sm">
      À régler à la main (moins de 3 présents) : {formation.proposal.incomplete.map((id) => equipes.get(id)?.name).join(', ')}.
    </p>
  {/if}
</FormSheet>
