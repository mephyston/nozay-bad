<script lang="ts">
  import { onMount } from 'svelte';
  import { TournamentBoard, type TournamentView } from '@nba/blackminton-ui';

  /**
   * L'onglet « Tournoi » de la soirée blackminton (RF-BLK-006, RF-BLK-007). Plusieurs
   * organisateurs saisissent en même temps : l'écran se relit toutes les 20 s quand il est visible.
   */
  let { eventId, tournament: initial, canWrite = false }: { eventId: number; tournament: TournamentView; canWrite?: boolean } = $props();

  const endpoint = '/admin/api/blackminton/tournament';
  let tournament = $state<TournamentView>(initial);

  async function relire() {
    const res = await fetch(`${endpoint}?event=${eventId}`);
    const payload = (await res.json().catch(() => null)) as { success?: boolean; data?: { tournament: TournamentView } } | null;
    if (payload?.success && payload.data) tournament = payload.data.tournament;
  }

  onMount(() => {
    const id = setInterval(() => {
      if (document.visibilityState === 'visible' && tournament.launched) void relire();
    }, 20_000);
    return () => clearInterval(id);
  });
</script>

<TournamentBoard {eventId} {tournament} {canWrite} {endpoint} onReload={relire} />
