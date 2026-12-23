<script lang="ts">
  import { Button, ErrorAlert, uiConfirm } from '@nba/ui';
  import { Lock } from '@lucide/svelte';
  import { relayWrite } from '../../shared/relay-api';
  import type { CloseEveningOutput } from '../dto';

  /**
   * Clôture de la soirée (RF-BLK-004), en bas des réglages : irréversible, elle bloque tout
   * paiement et envoie la synthèse en comptabilité.
   */
  let {
    eventId,
    closedAt = null,
    canClose = false,
    endpoint = '/admin/api/blackminton/evening'
  }: { eventId: number; closedAt?: string | null; canClose?: boolean; endpoint?: string } = $props();

  let fermeeLe = $state<string | null>(closedAt);
  let bilan = $state('');
  let error = $state('');
  let busy = $state(false);

  const euros = (cents: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(cents / 100);
  const date = (iso: string) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Paris' }).format(new Date(iso));

  async function cloturer() {
    const ok = await uiConfirm({
      title: 'Clôturer la soirée ?',
      description: "Plus aucun paiement, inscrit ni score ne pourra être saisi ou modifié, à la caisse comme ici. Les recettes en espèces et SumUp partent en comptabilité. C'est sans retour.",
      confirmLabel: 'Clôturer',
      destructive: true
    });
    if (!ok) return;
    busy = true;
    error = '';
    try {
      const r = await relayWrite<CloseEveningOutput>(endpoint, { action: 'close', eventId });
      fermeeLe = r.closedAt;
      bilan = `En comptabilité : ${euros(r.cashCents)} en espèces, ${euros(r.sumupCents)} par SumUp${r.offeredCount ? `, ${r.offeredCount} offert${r.offeredCount > 1 ? 's' : ''} sans écriture` : ''}.`;
    } catch (e) {
      error = e instanceof Error ? e.message : 'La clôture a échoué.';
    } finally {
      busy = false;
    }
  }
</script>

<section class="mt-8 space-y-3 border-t pt-6">
  <h2 class="text-base font-semibold">Clôture de la soirée</h2>
  {#if fermeeLe}
    <p class="flex items-center gap-2 text-sm"><Lock class="size-4" aria-hidden="true" />Soirée clôturée le {date(fermeeLe)} : plus aucun paiement n'est possible.</p>
    {#if bilan}<p class="text-muted-foreground text-sm">{bilan}</p>{/if}
  {:else}
    <p class="text-muted-foreground text-sm">À faire après les finales, tout le monde réglé : la caisse se ferme, les scores et les inscrits se figent, et les recettes passent en comptabilité.</p>
    {#if error}<ErrorAlert message={error} />{/if}
    {#if !canClose}<p class="text-muted-foreground text-sm">Réservé à la trésorerie.</p>{/if}
    {#if canClose}
      <Button variant="destructive-outline" disabled={busy} onclick={cloturer}>{busy ? 'Clôture…' : 'Clôturer la soirée'}</Button>
    {/if}
  {/if}
</section>
