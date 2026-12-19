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

  let nom = $state('');
  let completable = $state(true);
  let code = $state('');
  let renommage = $state<string | null>(null);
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
        {#if renommage === null}
          <h2 class="truncate text-xl font-bold">{team.name}</h2>
        {:else}
          <form class="mt-1 flex gap-2" onsubmit={(e) => { e.preventDefault(); faire('update-team', { teamId: team.id, name: renommage }); }}>
            <Input aria-label="Nouveau nom" maxlength={30} bind:value={renommage} />
            <Button type="submit" disabled={busy}>OK</Button>
          </form>
        {/if}
      </div>
      {#if renommage === null}
        <Button variant="ghost" size="sm" onclick={() => (renommage = team.name)}>Renommer</Button>
      {/if}
    </div>

    <div class="bg-background flex items-center justify-between gap-3 rounded-lg border p-3">
      <div>
        <p class="text-muted-foreground text-xs">Code à partager pour rejoindre l'équipe</p>
        <p class="font-mono text-2xl font-bold tracking-[0.3em]">{team.code}</p>
      </div>
      <Button variant="outline" size="sm" onclick={copier}>{copie ? 'Copié' : 'Copier'}</Button>
    </div>

    <ul class="divide-y">
      {#each team.members as m (m.id)}
        <li class="flex items-center justify-between gap-2 py-2">
          <span>{m.name}{m.id === me.id ? ' (vous)' : ''}{m.isMinor ? ' · mineur' : ''}</span>
          {#if m.isCaptain}<Badge>Capitaine</Badge>{/if}
        </li>
      {/each}
    </ul>
    <p class="text-muted-foreground text-sm">
      {team.members.length} joueur{team.members.length > 1 ? 's' : ''} sur 6.
      {team.incomplete ? 'Il en faut au moins 3 au début du tournoi.' : ''}
      {team.full ? "L'équipe est complète." : ''}
    </p>

    <label class="flex items-start gap-3 text-sm">
      <Checkbox class="mt-0.5" checked={team.completable} disabled={busy} onCheckedChange={(v) => faire('update-team', { teamId: team.id, completable: v === true })} aria-label="Équipe complétable" />
      <span>Les organisateurs peuvent compléter l'équipe avec des joueurs en recherche d'équipe.</span>
    </label>

    <div class="flex flex-wrap gap-2">
      {#if jeSuisCapitaine}
        <Button variant="outline" disabled={busy} onclick={() => faire('update-team', { teamId: team.id, captain: 'drop' })}>Ne plus être capitaine</Button>
      {:else if !capitaineAilleurs}
        <Button variant="outline" disabled={busy} onclick={() => faire('update-team', { teamId: team.id, captain: 'take' })}>Être capitaine</Button>
      {/if}
      <Button variant="ghost" disabled={busy} onclick={() => confirm(`Quitter l'équipe « ${team.name} » ?`) && faire('leave', { playerId: me.id })}>Quitter l'équipe</Button>
    </div>
    {#if !team.members.some((m) => m.isCaptain)}
      <p class="text-muted-foreground text-xs">Le capitaine est facultatif : sans volontaire, l'organisateur en désignera un.</p>
    {/if}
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

    <form class="space-y-2 border-t pt-4" onsubmit={(e) => { e.preventDefault(); faire('create', { name: nom, completable }); }}>
      <label class="block space-y-1">
        <span class="text-sm">Ou créer une équipe</span>
        <Input maxlength={30} placeholder="Nom de l'équipe" bind:value={nom} />
      </label>
      <label class="flex items-start gap-3 text-sm">
        <Checkbox bind:checked={completable} class="mt-0.5" aria-label="Équipe complétable" />
        <span>Les organisateurs peuvent la compléter avec des joueurs en recherche d'équipe.</span>
      </label>
      <Button type="submit" disabled={busy || !nom.trim()}>Créer l'équipe</Button>
    </form>
  {/if}
  {#if error}<ErrorAlert message={error} />{/if}
</section>
