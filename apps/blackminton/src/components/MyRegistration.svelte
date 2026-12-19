<script lang="ts">
  import { Button, ErrorAlert } from '@nba/ui';
  import PlayerEditor from './PlayerEditor.svelte';
  import { act, messageOf } from '../lib/portal-actions';
  import type { Prices } from '../lib/registration-model';
  import { FORMULES, NIVEAUX, euros } from '../lib/registration-model';
  import type { MyRegistration, PlayerView } from '@nba/blackminton-api';

  interface Props {
    mine: MyRegistration;
    prices: Prices;
  }

  let { mine, prices }: Props = $props();
  let edition = $state<number | null>(null);

  /** Où joue un joueur du tournoi : mon équipe, une autre (son nom seul), ou en recherche. */
  function equipe(p: PlayerView): string {
    if (p.formula === 'free_play') return '';
    if (!p.teamId) return " · en recherche d'équipe";
    if (p.teamId === mine.team?.id) return ` · équipe ${mine.team.name}`;
    return ` · équipe ${mine.teamNames[p.teamId] ?? ''}`;
  }

  async function placer(p: PlayerView, dansMonEquipe: boolean) {
    error = '';
    busy = p.id;
    try {
      await act(mine.eventId, dansMonEquipe ? 'join' : 'leave', { playerId: p.id, code: mine.team?.code });
      location.reload();
    } catch (e) {
      error = messageOf(e);
      busy = null;
    }
  }
  let error = $state('');
  let busy = $state<number | null>(null);

  const open = $derived(mine.registrationState === 'open');
  const formule = (p: PlayerView) => FORMULES.find((f) => f.value === p.formula)!.label;
  const niveau = (p: PlayerView) => NIVEAUX.find((n) => n.value === p.level)?.label;

  async function annuler(p: PlayerView) {
    const qui = p.id === mine.me?.id ? 'votre inscription' : `l'inscription de ${p.firstName}`;
    if (!confirm(`Annuler ${qui} ?`)) return;
    error = '';
    busy = p.id;
    try {
      const res = await fetch('/api/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId: mine.eventId, playerId: p.id })
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload?.ok) throw new Error(payload?.error || 'Le serveur ne répond pas.');
      location.reload();
    } catch (e) {
      error = e instanceof Error ? e.message : 'Une erreur est survenue.';
      busy = null;
    }
  }
</script>

{#snippet ligne(p: PlayerView, label: string)}
  <li class="flex items-center justify-between gap-3 py-3">
    <div class="min-w-0">
      <p class="font-medium">{p.firstName} {p.lastName} <span class="text-muted-foreground text-xs">· {label}</span></p>
      <p class="text-muted-foreground text-sm">
        {formule(p)}{niveau(p) ? ` · ${niveau(p)}` : ''}{equipe(p)} · {euros(p.priceCents)}
      </p>
    </div>
    {#if open && edition !== p.id}
      <span class="flex shrink-0 gap-1">
        <Button variant="ghost" size="sm" disabled={busy !== null} onclick={() => (edition = p.id)}>Modifier</Button>
        <Button variant="ghost" size="sm" disabled={busy !== null} onclick={() => annuler(p)}>{busy === p.id ? '…' : 'Annuler'}</Button>
      </span>
    {/if}
  </li>
  {#if edition === p.id}
    <PlayerEditor eventId={mine.eventId} player={p} {prices} onclose={() => (edition = null)} />
  {/if}
  {#if open && p.id !== mine.me?.id && p.formula !== 'free_play' && edition !== p.id}
    {#if mine.team && p.isMinor && !p.teamId}
      <Button variant="outline" size="sm" class="mb-3" disabled={busy !== null} onclick={() => placer(p, true)}>Mettre {p.firstName} dans mon équipe</Button>
    {:else if p.teamId}
      <Button variant="outline" size="sm" class="mb-3" disabled={busy !== null} onclick={() => placer(p, false)}>Retirer {p.firstName} de l'équipe</Button>
    {/if}
  {/if}
{/snippet}

<section class="bg-card rounded-xl border px-4">
  <ul class="divide-y">
    {#if mine.me}{@render ligne(mine.me, 'vous')}{/if}
    {#each mine.added as p (p.id)}{@render ligne(p, p.isMinor ? 'mineur' : 'adulte')}{/each}
  </ul>
  <p class="border-t py-3">À payer sur place : <strong>{euros(mine.totalCents)}</strong>, en espèces ou par carte.</p>
</section>
{#if mine.registeredBy}
  <p class="text-muted-foreground text-sm">Inscrit par {mine.registeredBy.firstName} {mine.registeredBy.lastName}.</p>
{/if}
{#if error}<ErrorAlert message={error} />{/if}
