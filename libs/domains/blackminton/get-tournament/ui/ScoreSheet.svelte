<script lang="ts">
  import { untrack } from 'svelte';
  import { FormField, FormSheet, Input } from '@nba/ui';
  import type { MatchView } from '../dto';
  import type { Scheduled } from '../../shared/tournament-advance';
  import { relayWrite } from '../../shared/relay-api';

  /** La saisie du score final d'un match (RF-BLK-007) : un vainqueur à 21, un perdant de 0 à 20. */
  let {
    open = $bindable(false),
    eventId,
    match,
    endpoint,
    onSaved
  }: { open?: boolean; eventId: number; match: MatchView; endpoint: string; onSaved: (scheduled: Scheduled | null) => void } = $props();

  let a = $state('');
  let b = $state('');
  let busy = $state(false);
  let error = $state('');

  let etaitOuvert = false;
  $effect(() => {
    if (open && !etaitOuvert) {
      untrack(() => {
        a = match.scoreA === null ? '' : String(match.scoreA);
        b = match.scoreB === null ? '' : String(match.scoreB);
        error = '';
      });
    }
    etaitOuvert = open;
  });

  async function enregistrer(event: Event) {
    event.preventDefault();
    busy = true;
    error = '';
    try {
      const out = await relayWrite<{ scheduled: Scheduled | null }>(endpoint, { action: 'score', eventId, matchId: match.id, scoreA: Number(a), scoreB: Number(b) });
      open = false;
      onSaved(out.scheduled);
    } catch (e) {
      error = e instanceof Error ? e.message : "L'enregistrement a échoué.";
    } finally {
      busy = false;
    }
  }
</script>

<FormSheet bind:open title="Score du match" description={match.court ? `Terrain ${match.court}` : undefined} {error} isSubmitting={busy} onSubmit={enregistrer}>
  <FormField id="bm-score-a" label={match.teamA.name}><Input id="bm-score-a" inputmode="numeric" pattern="[0-9]*" maxlength={2} required bind:value={a} /></FormField>
  <FormField id="bm-score-b" label={match.teamB.name}><Input id="bm-score-b" inputmode="numeric" pattern="[0-9]*" maxlength={2} required bind:value={b} /></FormField>
  <p class="text-muted-foreground text-sm">Le premier à 21 gagne. Le score se corrige tant que le tour suivant n'est pas tiré.</p>
</FormSheet>
