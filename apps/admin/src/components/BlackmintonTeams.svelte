<script lang="ts">
  import { TeamsBoard, type TeamFormation } from '@nba/blackminton-ui';

  /** L'onglet « Équipes » de la soirée blackminton (RF-BLK-005) : relu après chaque écriture. */
  let { eventId, formation: initial, canWrite = false }: { eventId: number; formation: TeamFormation; canWrite?: boolean } = $props();

  const endpoint = '/admin/api/blackminton/teams';
  let formation = $state<TeamFormation>(initial);

  async function relire(essai = 0) {
    const res = await fetch(`${endpoint}?event=${eventId}&essai=${essai}`);
    const payload = (await res.json().catch(() => null)) as { success?: boolean; data?: { formation: TeamFormation } } | null;
    if (payload?.success && payload.data) formation = payload.data.formation;
  }
</script>

<TeamsBoard {eventId} {formation} {canWrite} {endpoint} onReload={relire} />
