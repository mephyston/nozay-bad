<script lang="ts">
  import { Pencil, X } from '@lucide/svelte';
  import { AlertDialog, Button, ErrorAlert } from '@nba/ui';
  import PlayerEditor from './PlayerEditor.svelte';
  import type { Prices } from '../lib/registration-model';
  import { FORMULES, NIVEAUX, euros } from '../lib/registration-model';
  import type { MyRegistration, PlayerView } from '@nba/blackminton-api';

  interface Props {
    mine: MyRegistration;
    prices: Prices;
    /** L'adresse de contact du club : un joueur payé passe par l'organisateur pour annuler. */
    contact?: string;
  }

  let { mine, prices, contact = '' }: Props = $props();
  /** L'annulation est refusée (409) : déjà payée, ou un mineur resterait seul. L'organisateur tranche. */
  let dejaPaye = $state(false);
  let edition = $state<number | null>(null);

  /** L'équipe d'un joueur du tournoi, une fois formée par l'organisateur. */
  function equipe(p: PlayerView): string {
    if (p.formula === 'free_play' || !p.teamId) return '';
    return ` · équipe ${p.teamId === mine.team?.id ? mine.team.name : (mine.teamNames[p.teamId] ?? '')}`;
  }
  let error = $state('');
  let busy = $state<number | null>(null);

  const open = $derived(mine.registrationState === 'open');
  const formule = (p: PlayerView) => FORMULES.find((f) => f.value === p.formula)!.label;
  const niveau = (p: PlayerView) => NIVEAUX.find((n) => n.value === p.level)?.label;

  /** Le joueur dont on confirme l'annulation, dans un tiroir plutôt qu'une fenêtre du navigateur. */
  let aAnnuler = $state<PlayerView | null>(null);
  const enEdition = $derived([mine.me, ...mine.added].find((p) => p?.id === edition) ?? null);

  async function annuler() {
    const p = aAnnuler;
    if (!p) return;
    error = '';
    busy = p.id;
    try {
      const res = await fetch('/api/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId: mine.eventId, playerId: p.id })
      });
      const payload = await res.json().catch(() => null);
      dejaPaye = res.status === 409;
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
    {#if open}
      <!-- Au doigt : deux ronds de 44 px, le libellé revient sur grand écran. -->
      <span class="flex shrink-0 gap-2">
        <Button variant="outline" class="size-11 rounded-full p-0 sm:w-auto sm:px-4" aria-label="Modifier {p.firstName}" disabled={busy !== null} onclick={() => (edition = p.id)}>
          <Pencil /><span class="hidden sm:inline">Modifier</span>
        </Button>
        <Button variant="destructive-outline" class="size-11 rounded-full p-0 sm:w-auto sm:px-4" aria-label="Annuler l'inscription de {p.firstName}" disabled={busy !== null} onclick={() => { error = ''; dejaPaye = false; aAnnuler = p; }}>
          <X /><span class="hidden sm:inline">{busy === p.id ? '…' : 'Annuler'}</span>
        </Button>
      </span>
    {/if}
  </li>
{/snippet}

{#if enEdition}
  {#key enEdition.id}<PlayerEditor eventId={mine.eventId} player={enEdition} {prices} onclose={() => (edition = null)} />{/key}
{/if}

{#if aAnnuler}
  <!-- Une simple fenêtre de confirmation, au centre : pas de tiroir pour un oui ou non. -->
  <AlertDialog.Root open onOpenChange={(o) => { if (!o && busy === null) aAnnuler = null; }}>
    <AlertDialog.Content>
      <AlertDialog.Header>
        <AlertDialog.Title>Annuler l'inscription ?</AlertDialog.Title>
        <AlertDialog.Description>
          {aAnnuler.id === mine.me?.id ? 'Votre inscription à la soirée sera annulée.' : `L'inscription de ${aAnnuler.firstName} ${aAnnuler.lastName} sera annulée.`}
        </AlertDialog.Description>
      </AlertDialog.Header>
      {#if error}<ErrorAlert message={error} />{/if}
      {#if dejaPaye && contact}
        <p class="text-sm">Pour annuler, écrivez à l'organisateur : <a class="text-primary font-semibold underline" href="mailto:{contact}?subject={encodeURIComponent(`Annulation d'inscription : ${aAnnuler.firstName} ${aAnnuler.lastName}`)}">{contact}</a></p>
      {/if}
      <AlertDialog.Footer>
        <!-- Refusée : plus rien à confirmer ici, l'organisateur prend le relais. -->
        <AlertDialog.Cancel disabled={busy !== null}>{dejaPaye ? 'Fermer' : 'Garder'}</AlertDialog.Cancel>
        {#if !dejaPaye}
          <Button variant="destructive" class="bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={busy !== null} onclick={annuler}>
            {busy !== null ? 'Annulation…' : "Annuler l'inscription"}
          </Button>
        {/if}
      </AlertDialog.Footer>
    </AlertDialog.Content>
  </AlertDialog.Root>
{/if}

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
