<script lang="ts">
  import { Badge, Button, Checkbox, ErrorAlert, Input } from '@nba/ui';
  import type { MyRegistration } from '@nba/blackminton-api';
  import { act, messageOf } from '../lib/portal-actions';

  interface Props {
    mine: MyRegistration;
  }

  let { mine }: Props = $props();
  const team = $derived(mine.team);
  const me = $derived(mine.me!);
  const jeSuisCapitaine = $derived(!!team?.members.find((m) => m.id === me.id)?.isCaptain);
  const capitaineAilleurs = $derived(!!team?.members.some((m) => m.isCaptain && m.id !== me.id));

  let completable = $state(true);
  let code = $state('');
  let error = $state('');
  let busy = $state(false);
  let copie = $state(false);

  async function faire(action: string, payload: Record<string, unknown>) {
    error = '';
    busy = true;
    try {
      await act(mine.eventId, action, payload);
      location.reload();
    } catch (e) {
      error = messageOf(e);
      busy = false;
    }
  }

  async function copier() {
    await navigator.clipboard?.writeText(team!.code);
    copie = true;
    setTimeout(() => (copie = false), 2000);
  }
</script>

<section class="bg-card space-y-4 rounded-xl border p-4">
  {#if team}
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="text-muted-foreground text-xs font-semibold tracking-wider uppercase">Mon équipe</p>
        <h2 class="truncate text-xl font-bold">{team.name}</h2>
      </div>
      <!-- Le nom se tire dans la liste de la soirée, jamais à la main (RF-BLK-003). -->
      <Button variant="ghost" size="sm" disabled={busy} onclick={() => faire('update-team', { teamId: team.id, redrawName: true })}>Tirer un autre nom</Button>
    </div>
  {:else}
    <div>
      <p class="text-muted-foreground text-xs font-semibold tracking-wider uppercase">Mon équipe</p>
      <h2 class="text-xl font-bold">En recherche d'équipe</h2>
      <p class="text-muted-foreground text-sm">Créez une équipe, rejoignez-en une avec son code, ou laissez l'organisateur vous en proposer une.</p>
    </div>

    <form class="space-y-2" onsubmit={(e) => { e.preventDefault(); faire('join', { playerId: me.id, code }); }}>
      <label class="block space-y-1">
        <span class="text-sm">Rejoindre avec un code</span>
        <span class="flex gap-2">
          <Input autocomplete="off" autocapitalize="characters" maxlength={8} placeholder="K7MQ2P" bind:value={code} />
          <Button type="submit" disabled={busy || code.trim().length < 4}>Rejoindre</Button>
        </span>
      </label>
    </form>

    <form class="space-y-2 border-t pt-4" onsubmit={(e) => { e.preventDefault(); faire('create', { completable }); }}>
      <p class="text-sm">Ou créer une équipe : son nom est tiré au sort, vous pourrez en tirer un autre.</p>
      <label class="flex items-start gap-3 text-sm">
        <Checkbox bind:checked={completable} class="mt-0.5" aria-label="Équipe complétable" />
        <span>Les organisateurs peuvent la compléter avec des joueurs en recherche d'équipe.</span>
      </label>
      <Button type="submit" disabled={busy}>Créer l'équipe</Button>
    </form>
  {/if}
  {#if error}<ErrorAlert message={error} />{/if}
</section>
