<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Checkbox, ErrorAlert, ResponsiveSheet, uiConfirm } from '@nba/ui';
  import { Banknote, Gift, Pencil, UserPlus } from '@lucide/svelte';
  import { methodLabel, paymentDisplay, type DeskPlayer } from '../../shared/payments';
  import { euros } from '../../shared/labels';
  import { cancelPayment, offer, pay } from './desk-api';

  /**
   * L'accueil d'un groupe (RF-BLK-004) : ceux qui doivent sont cochés, on encaisse le tout
   * d'un geste ou un joueur à la fois. Le paiement vaut pointage. Dans l'admin, on encaisse en
   * espèces ou l'on offre : SumUp passe par l'application caisse, d'où son retour revient.
   */
  let {
    open = $bindable(false),
    eventId,
    title,
    players,
    endpoint,
    canCancel = false,
    canCollect = false,
    canOffer = false,
    closed = false,
    onchanged,
    onEditPlayer,
    onAddToGroup
  }: {
    open?: boolean;
    eventId: number;
    title: string;
    players: DeskPlayer[];
    endpoint: string;
    canCancel?: boolean;
    /** Encaisser en espèces (rôle Caissier·ère compris) ; offrir est réservé aux organisateurs. */
    canCollect?: boolean;
    canOffer?: boolean;
    closed?: boolean;
    onchanged: () => void;
    /** Modifier un joueur, ajouter un arrivant au groupe : fournis par l'écran qui compose. */
    onEditPlayer?: (playerId: number) => void;
    onAddToGroup?: () => void;
  } = $props();

  let selection = $state<number[]>([]);
  let busy = $state(false);
  let error = $state('');
  /** Un joueur déjà réglé depuis un autre écran : dit dans le tiroir, qui reste ouvert. */
  let notice = $state('');

  const doit = (p: DeskPlayer) => p.payment.status === 'unpaid' || p.payment.status === 'owes';
  const total = $derived(players.filter((p) => selection.includes(p.id)).reduce((s, p) => s + p.payment.dueCents, 0));

  // À l'ouverture seulement, on coche tous ceux qui doivent encore : la relecture qui suit
  // un encaissement ne doit pas effacer le message ni recocher.
  let etaitOuvert = false;
  $effect(() => {
    if (open && !etaitOuvert) {
      untrack(() => {
        selection = players.filter(doit).map((p) => p.id);
        error = '';
        notice = '';
      });
    }
    etaitOuvert = open;
  });
  // Après une relecture, ne garder cochés que ceux qui doivent encore.
  $effect(() => {
    const restants = players.filter(doit).map((p) => p.id);
    untrack(() => (selection = selection.filter((id) => restants.includes(id))));
  });

  const basculer = (id: number, v: boolean) => (selection = v ? [...selection, id] : selection.filter((x) => x !== id));

  async function encaisser(mode: 'cash' | 'offered') {
    if (!selection.length) return;
    busy = true;
    error = '';
    try {
      const out = mode === 'cash' ? await pay(endpoint, eventId, selection) : await offer(endpoint, eventId, selection);
      notice = out.skipped.join(' ');
      onchanged();
      if (!notice) open = false;
    } catch (e) {
      error = e instanceof Error ? e.message : 'Encaissement impossible.';
    } finally {
      busy = false;
    }
  }

  async function annuler(paymentId: number, nom: string) {
    if (!(await uiConfirm({ title: 'Annuler le paiement ?', description: `${nom} devra être encaissé à nouveau.`, confirmLabel: 'Annuler le paiement', destructive: true }))) return;
    busy = true;
    error = '';
    try {
      await cancelPayment(endpoint, eventId, paymentId);
      onchanged();
    } catch (e) {
      error = e instanceof Error ? e.message : 'Annulation impossible.';
    } finally {
      busy = false;
    }
  }
  // Bouton « Offert » masqué à la demande du bureau ; repasser à true pour le rendre (le code et la route restent).
  const OFFERT_VISIBLE = false;
</script>

<ResponsiveSheet bind:open {title} description={closed ? 'Soirée clôturée : plus aucun paiement.' : 'Le paiement vaut pointage : un joueur payé ou offert est présent.'}>
  <ul class="divide-y">
    {#each players as p (p.id)}
      {@const d = paymentDisplay(p.payment, p.priceCents)}
      <li class="flex items-start gap-3 py-3">
        {#if doit(p) && !closed && (canCollect || canOffer)}
          <Checkbox class="mt-1" checked={selection.includes(p.id)} onCheckedChange={(v) => basculer(p.id, v === true)} aria-label={`Encaisser ${p.firstName}`} />
        {/if}
        <div class="min-w-0 flex-1">
          <p class="font-medium">{p.firstName} {p.lastName}{p.isMinor ? ' · mineur' : ''}</p>
          <p class="text-muted-foreground text-sm">{d.value}{d.caption ? ` · ${d.caption}` : ''}</p>
          {#if canCancel && !closed}
            {#each p.payment.payments as line (line.id)}
              <Button variant="link" size="sm" class="text-destructive h-auto px-0" disabled={busy} onclick={() => annuler(line.id, p.firstName)}>
                Annuler {line.method === 'offered' ? "l'offre" : `${euros(line.amountCents)} ${methodLabel(line.method)}`}
              </Button>
            {/each}
          {/if}
        </div>
        {#if doit(p)}<span class="font-semibold">{euros(p.payment.dueCents)}</span>{/if}
        {#if onEditPlayer && !closed}
          <!-- Un vrai bouton, au pouce : le nom en lien ne disait pas qu'il menait à la fiche. -->
          <Button variant="outline" class="size-11 shrink-0 rounded-full p-0" aria-label={`Modifier ${p.firstName} ${p.lastName}`} onclick={() => onEditPlayer(p.id)}>
            <Pencil class="size-4" aria-hidden="true" />
          </Button>
        {/if}
      </li>
    {/each}
  </ul>
  {#if onAddToGroup && !closed}
    <Button variant="outline" size="sm" onclick={onAddToGroup}><UserPlus />Ajouter un arrivant à ce groupe</Button>
  {/if}

  {#if notice}<p role="status" class="border-warning/40 bg-warning/10 text-warning rounded-md border p-3 text-sm">{notice}</p>{/if}
  {#if error}<ErrorAlert message={error} />{/if}

  {#snippet footer()}
    {#if !closed && players.some(doit) && (canCollect || canOffer)}
      <div class="w-full space-y-2">
        <p class="text-center text-sm">À encaisser : <strong class="text-lg">{euros(total)}</strong></p>
        <div class="grid gap-2" class:grid-cols-2={canCollect && OFFERT_VISIBLE && canOffer}>
          {#if canCollect}<Button disabled={busy || !selection.length} onclick={() => encaisser('cash')}><Banknote />Espèces</Button>{/if}
          {#if OFFERT_VISIBLE && canOffer}<Button variant="outline" disabled={busy || !selection.length} onclick={() => encaisser('offered')}><Gift />Offert</Button>{/if}
        </div>
        <p class="text-muted-foreground text-center text-xs">Par carte : depuis l'application caisse.</p>
      </div>
    {/if}
  {/snippet}
</ResponsiveSheet>
