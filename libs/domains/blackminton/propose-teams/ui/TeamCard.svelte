<script lang="ts">
  import { Badge, Button, Select } from '@nba/ui';
  import { Shuffle } from '@lucide/svelte';
  import PlayerUnits from './PlayerUnits.svelte';
  import type { LineupTeam } from '../../shared/lineup';
  import { TEAM_MAX, TEAM_MIN } from '../../shared/teams';

  /**
   * Une équipe dans l'onglet « Équipes » (RF-BLK-005) : ses joueurs, qui est là, sa force.
   * L'organisateur y désigne le capitaine et lui tire un autre nom. Seuls les signaux qui
   * appellent une action s'affichent ; sans capitaine désigné, l'outil en choisit un au lancement.
   */
  let {
    team,
    canWrite = false,
    busy = false,
    onCaptain,
    onRedraw,
    onDrag,
    onDragEnd,
    onPick,
    proposed
  }: {
    team: LineupTeam;
    canWrite?: boolean;
    busy?: boolean;
    onCaptain: (playerId: number | null) => void;
    onRedraw: () => void;
    /** Le glisser-déposer : absent une fois le tournoi lancé. */
    onDrag?: (ids: number[], e: DragEvent) => void;
    onDragEnd?: () => void;
    onPick?: (ids: number[]) => void;
    /** Les joueurs que l'aperçu de la formation y place. */
    proposed?: Set<number>;
  } = $props();

  const adultes = $derived(team.players.filter((p) => !p.isMinor));
  const force = $derived(team.strength === null ? '—' : team.strength.toFixed(1).replace('.', ','));
  const tropPetite = $derived(team.present < TEAM_MIN);
</script>

<article class="bg-card h-full space-y-3 rounded-xl border p-4">
  <header class="space-y-1.5">
    <h3 class="font-semibold">{team.name}</h3>
    <p class="text-muted-foreground text-xs">
      {team.present} présent{team.present > 1 ? 's' : ''} sur {team.players.length} · force {force}
    </p>
    {#if team.present === 0}<Badge variant="destructive">Aucun présent</Badge>{:else if tropPetite}<Badge variant="destructive">Moins de {TEAM_MIN} présents</Badge>{/if}
  </header>

  <PlayerUnits players={team.players} captainId={team.captainPlayerId} {onDrag} {onDragEnd} {onPick} {proposed} />

  {#if canWrite}
    <div class="flex items-center gap-2 border-t pt-3">
      <Select
        class="min-w-0 grow"
        aria-label="Capitaine de {team.name}"
        value={team.captainPlayerId ? String(team.captainPlayerId) : ''}
        disabled={busy}
        onchange={(e: Event) => {
          const v = (e.currentTarget as HTMLSelectElement).value;
          onCaptain(v ? Number(v) : null);
        }}
      >
        <option value="">Sans capitaine</option>
        {#each adultes as p (p.id)}<option value={String(p.id)}>{p.firstName} {p.lastName}</option>{/each}
      </Select>
      <Button variant="ghost" size="sm" disabled={busy} onclick={onRedraw} title="Tirer un autre nom"><Shuffle class="size-4" />Nom</Button>
    </div>
  {/if}
  {#if team.players.length >= TEAM_MAX}<p class="text-muted-foreground text-xs">Complète : {TEAM_MAX} joueurs.</p>{/if}
</article>
