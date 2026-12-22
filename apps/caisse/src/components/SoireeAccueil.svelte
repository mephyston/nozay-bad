<script lang="ts">
  import { onMount } from 'svelte';
  import { Banknote, Check, ChevronLeft, CreditCard, UserPlus } from '@lucide/svelte';
  import { Button, Select } from '@nba/ui';
  import { OnsiteSheet, RegistrationsRoster, TEAM_MAX, type Roster } from '@nba/blackminton-ui';
  import { isIosDevice, sumUpLink } from '../lib/sumup-link';
  import { callApi, formatEuros } from '../lib/cart';

  /**
   * L'accueil de la soirée blackminton (RF-BLK-004) : on cherche un nom, on ouvre son groupe,
   * on encaisse en espèces ou par SumUp. Les équipes se forment dans l'admin. Le paiement SumUp
   * n'entre qu'après relecture chez SumUp ; la tentative en cours survit à un rechargement.
   */
  let { affiliateKey, clubName, buvette }: { affiliateKey: string; clubName: string; buvette: boolean } = $props();

  interface Attempt { foreignTxId: string; amountCents: number; status: string; anomaly: string | null; players: string[]; message: string }
  const PENDING_KEY = 'blackminton-cb';

  let eventId = $state<number | null>(null);
  let roster = $state<Roster | null>(null);
  let open = $state<Attempt[]>([]);
  let leadId = $state<number | null>(null);
  let selection = $state<number[]>([]);
  let pending = $state<{ foreignTxId: string; amountCents: number } | null>(null);
  let busy = $state(false);
  let error = $state('');
  /** L'erreur se règle en refaisant la connexion Cloudflare Access (ReconnectError). */
  let aReconnecter = $state(false);
  let notice = $state('');

  // Inscrire un arrivant (RF-BLK-002) : seul, ou dans le groupe ouvert (l'enfant d'un adulte présent).
  let arrivant = $state(false);
  let groupeArrivant = $state<number | null>(null);
  const adultes = $derived((roster?.groups ?? []).flatMap((g) => g.players).filter((p) => !p.isMinor).map((p) => ({ id: p.id, name: `${p.firstName} ${p.lastName}` })));
  function inscrire(groupId: number | null) {
    groupeArrivant = groupId;
    arrivant = true;
  }

  const groupe = $derived(roster?.groups.find((g) => g.leadId === leadId) ?? null);
  const doit = (p: { payment: { dueCents: number } }) => p.payment.dueCents > 0;
  const total = $derived(groupe ? groupe.players.filter((p) => selection.includes(p.id)).reduce((s, p) => s + p.payment.dueCents, 0) : 0);

  async function run(action: () => Promise<void>) {
    busy = true;
    error = '';
    aReconnecter = false;
    try {
      await action();
    } catch (e) {
      error = e instanceof Error ? e.message : 'Une erreur est survenue.';
      aReconnecter = e instanceof Error && 'reconnect' in e;
    } finally {
      busy = false;
    }
  }

  async function relire() {
    if (eventId === null) eventId = (await callApi<{ eventId: number }>('blackminton/events/next')).eventId;
    const [liste, tentatives] = await Promise.all([
      callApi<Roster>(`blackminton/events/${eventId}/registrations`),
      callApi<Attempt[]>(`blackminton/events/${eventId}/card-attempts`)
    ]);
    roster = liste;
    open = tentatives;
  }

  function ouvrir(id: number) {
    leadId = id;
    notice = '';
    selection = (roster?.groups.find((g) => g.leadId === id)?.players ?? []).filter(doit).map((p) => p.id);
  }

  const tournoi = (p: { formula: string }) => p.formula !== 'free_play';

  /** Placer un retardataire dans une équipe (RF-BLK-005). */
  function placer(playerId: number, valeur: string) {
    if (!valeur) return;
    run(async () => {
      await callApi(`blackminton/events/${eventId}/players/${playerId}/team`, { teamId: Number(valeur) });
      await relire();
    });
  }

  const basculer = (id: number) => (selection = selection.includes(id) ? selection.filter((x) => x !== id) : [...selection, id]);

  function especes() {
    run(async () => {
      const out = await callApi<{ collectedCents: number; skipped: string[] }>(`blackminton/events/${eventId}/payments`, { playerIds: selection, method: 'cash' });
      notice = [`${formatEuros(out.collectedCents)} encaissés en espèces.`, ...out.skipped].join(' ');
      await relire();
      if (!out.skipped.length) leadId = null;
    });
  }

  function lancer(foreignTxId: string, amountCents: number) {
    location.href = sumUpLink({ affiliateKey, amountCents, foreignTxId, origin: location.origin, isIos: isIosDevice(), title: 'Blackminton' });
  }

  function sumup() {
    run(async () => {
      const envoi = await callApi<{ foreignTxId: string; amountCents: number; skipped: string[] }>(`blackminton/events/${eventId}/card-attempts`, { playerIds: selection });
      pending = { foreignTxId: envoi.foreignTxId, amountCents: envoi.amountCents };
      localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
      lancer(envoi.foreignTxId, envoi.amountCents);
    });
  }

  /** Au retour de SumUp, ou au doigt : SumUp seul dit si l'argent est pris. */
  async function verifier() {
    if (!pending) return;
    const etat = await callApi<Attempt>('blackminton/card-attempts/verify', { foreignTxId: pending.foreignTxId });
    if (etat.status !== 'pending') {
      notice = etat.message;
      pending = null;
      localStorage.removeItem(PENDING_KEY);
      leadId = null;
    }
    await relire();
  }

  onMount(() => {
    const saved = localStorage.getItem(PENDING_KEY);
    pending = saved ? JSON.parse(saved) : null;
    run(async () => {
      await relire();
      if (pending) await verifier();
    });
    const reprendre = () => {
      if (document.visibilityState === 'visible' && pending) run(verifier);
    };
    document.addEventListener('visibilitychange', reprendre);
    return () => document.removeEventListener('visibilitychange', reprendre);
  });
</script>

<header class="bg-background sticky top-0 z-40 border-b" style="height: calc(3.5rem + env(safe-area-inset-top, 0px)); padding-top: env(safe-area-inset-top, 0px)">
  <div class="mx-auto flex h-full max-w-2xl items-center justify-between px-4">
    <div class="flex items-center gap-2">
      <img src="/logo.png" alt="" class="size-7 shrink-0 object-contain" />
      <div>
        <span class="text-foreground block text-sm font-bold tracking-tight">{clubName}</span>
        <span class="text-muted-foreground -mt-0.5 block text-[10px] font-semibold tracking-wider uppercase">Blackminton</span>
      </div>
    </div>
    <div class="flex items-center">
      {#if buvette}<a href="/buvette" class="text-muted-foreground flex min-h-11 items-center px-2 text-xs font-medium">Buvette</a>{/if}
    </div>
  </div>
</header>

<main class="mx-auto max-w-2xl space-y-4 p-4 pb-24">
  {#if error}
    <div role="alert" class="bg-destructive/10 text-destructive rounded-lg p-3 text-sm">
      <p>{error}</p>
      <!-- Navigation dure : la page efface les cookies Cloudflare Access. -->
      {#if aReconnecter}<a href="/reconnexion?depuis=soiree" class="mt-2 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Se reconnecter</a>{/if}
    </div>
  {/if}
  {#if notice}<div role="status" class="bg-muted rounded-lg p-3 text-sm">{notice}</div>{/if}
  {#each open.filter((a) => a.anomaly) as a (a.foreignTxId)}
    <div role="alert" class="border-warning/40 bg-warning/10 text-warning rounded-lg border p-3 text-sm">{a.players.join(', ')} : {a.message}</div>
  {/each}

  {#if pending}
    <section class="bg-card space-y-3 rounded-2xl border p-4 text-center">
      <p class="text-muted-foreground text-sm">Paiement SumUp en attente</p>
      <p class="text-4xl font-semibold tabular-nums">{formatEuros(pending.amountCents)}</p>
      <Button size="lg" class="h-14 w-full text-lg" disabled={busy} onclick={() => run(verifier)}>Vérifier le paiement</Button>
      <Button variant="outline" class="w-full" disabled={busy} onclick={() => lancer(pending!.foreignTxId, pending!.amountCents)}>Rouvrir SumUp</Button>
      <!-- La tentative reste relue par le serveur : un paiement passé quand même finit enregistré. -->
      <Button variant="ghost" class="w-full" disabled={busy} onclick={() => { localStorage.removeItem(PENDING_KEY); pending = null; }}>Laisser de côté</Button>
    </section>
  {:else if groupe}
    <section class="space-y-3">
      <button type="button" class="text-muted-foreground -ml-1 flex min-h-11 items-center gap-1 text-sm" onclick={() => (leadId = null)}><ChevronLeft class="size-5" />Tous les inscrits</button>
      <ul class="bg-card divide-y rounded-2xl border">
        {#each groupe.players as p (p.id)}
          <li>
            <button type="button" class="flex min-h-14 w-full items-center gap-3 border-l-4 px-4 py-3 text-left disabled:opacity-60 {doit(p) ? (p.payment.status === 'owes' ? 'border-l-warning bg-warning/10' : 'border-l-destructive bg-destructive/10') : 'border-l-success bg-success/10'}" disabled={!doit(p) || roster?.closed} onclick={() => basculer(p.id)}>
              <span class="flex size-6 shrink-0 items-center justify-center rounded-md border {selection.includes(p.id) ? 'bg-primary text-primary-foreground border-primary' : ''}">
                {#if selection.includes(p.id)}<Check class="size-4" />{/if}
              </span>
              <span class="grow">
                <span class="block font-medium">{p.firstName} {p.lastName}{p.isMinor ? ' · mineur' : ''}</span>
                <span class="text-muted-foreground block text-sm">{doit(p) ? `${formatEuros(p.payment.dueCents)} à payer` : p.payment.status === 'offered' ? 'Offert' : 'Payé'}</span>
              </span>
            </button>
            {#if tournoi(p) && p.teamName}
              <p class="text-muted-foreground px-4 pb-3 pl-13 text-sm">Équipe : {p.teamName}</p>
            {:else if tournoi(p) && roster?.teamsFormed && !roster.closed}
              <!-- Les équipes se forment dans l'admin ; passé la limite, un retardataire rejoint une équipe qui a de la place (RF-BLK-005). -->
              <label class="flex items-center gap-2 px-4 pb-3 pl-13 text-sm">
                <span class="text-muted-foreground shrink-0">Placer dans</span>
                <Select class="grow" value="" disabled={busy} onchange={(e: Event) => placer(p.id, (e.currentTarget as HTMLSelectElement).value)}>
                  <option value="">Choisir une équipe</option>
                  {#each (roster?.teams ?? []).filter((t) => t.size < TEAM_MAX) as t (t.id)}<option value={String(t.id)}>{t.name} ({t.size}/{TEAM_MAX})</option>{/each}
                </Select>
              </label>
            {/if}
          </li>
        {/each}
      </ul>
      {#if !roster?.closed}<Button variant="outline" class="w-full" onclick={() => inscrire(groupe!.leadId)}><UserPlus />Ajouter au groupe</Button>{/if}
      {#if !roster?.closed && groupe.players.some(doit)}
        <p class="text-center">À encaisser : <strong class="text-2xl tabular-nums">{formatEuros(total)}</strong></p>
        <div class="grid grid-cols-2 gap-2">
          <Button size="lg" class="h-14 text-lg" disabled={busy || !selection.length} onclick={especes}><Banknote />Espèces</Button>
          <Button size="lg" class="h-14 text-lg" disabled={busy || !selection.length || !affiliateKey} onclick={sumup}><CreditCard />SumUp</Button>
        </div>
        {#if !affiliateKey}<p class="text-muted-foreground text-center text-xs">SumUp n'est pas configuré sur cette caisse.</p>{/if}
      {:else if roster?.closed}
        <p class="text-muted-foreground text-center text-sm">Soirée clôturée : plus aucun paiement.</p>
      {/if}
    </section>
  {:else if roster}
    <RegistrationsRoster {roster} onOpenGroup={ouvrir} />
  {:else if !error}
    <p class="text-muted-foreground">Chargement…</p>
  {/if}
</main>

<!-- Le bouton rond de l'accueil, à portée de pouce, comme l'action principale de l'admin. -->
{#if roster && !roster.closed && leadId === null}
  <button
    type="button"
    aria-label="Inscrire un arrivant"
    class="bg-primary text-primary-foreground fixed right-4 flex size-14 items-center justify-center rounded-full shadow-lg active:scale-95"
    style="bottom: calc(env(safe-area-inset-bottom, 0px) + 1rem)"
    onclick={() => inscrire(null)}
  >
    <UserPlus class="size-6" />
  </button>
{/if}

{#if roster && eventId !== null}
  <OnsiteSheet
    bind:open={arrivant}
    eventId={eventId}
    prices={roster.prices}
    save={(body) => callApi(`blackminton/events/${eventId}/players`, body)}
    adults={adultes}
    teams={roster.teams}
    teamsFormed={roster.teamsFormed}
    onsiteLimitAt={roster.onsiteLimitAt}
    groupId={groupeArrivant}
    onchanged={async (prenom) => {
      notice = `${prenom} est inscrit : encaissez son paiement.`;
      await relire();
      if (groupeArrivant !== null) ouvrir(groupeArrivant);
    }}
  />
{/if}
