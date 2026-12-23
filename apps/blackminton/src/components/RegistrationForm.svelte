<script lang="ts">
  import { Baby, Pencil, UserPlus, X } from '@lucide/svelte';
  import { Button, Checkbox, ErrorAlert, FormSheet } from '@nba/ui';
  import PlayerFields from './PlayerFields.svelte';
  import TeamWishChoice from './TeamWishChoice.svelte';
  import { FORMULES, emptyPlayer, euros, missing, priceOf, toPayload, type Kind, type PlayerDraft, type Prices } from '../lib/registration-model';

  interface Props {
    eventId: number;
    prices: Prices;
    /** Faux quand l'adresse est déjà inscrite et revient ajouter des joueurs. */
    withSelf: boolean;
    /** Le nom de l'inscripteur, proposé aux joueurs qu'il ajoute. */
    familyName?: string;
  }

  let { eventId, prices, withSelf, familyName = '' }: Props = $props();

  let players = $state<PlayerDraft[]>(withSelf ? [emptyPlayer('self')] : []);
  let acceptTerms = $state(false);
  let teamWish = $state<'own' | 'open'>('open');
  /** Les joueurs du tournoi de cette inscription : ensemble, ils jouent dans la même équipe. */
  const auTournoi = $derived(players.filter((p) => p.formula !== 'free_play').length);
  let error = $state('');
  let busy = $state(false);

  const total = $derived(players.reduce((sum, p) => sum + priceOf(p.formula, prices), 0));
  const nomDeFamille = () => players.find((p) => p.kind === 'self')?.lastName || familyName;

  // Un joueur ajouté se saisit dans un tiroir, sur une copie : « Fermer » ne laisse rien
  // de partiel dans la liste. `index` à -1 : un nouveau joueur.
  let brouillon = $state<{ player: PlayerDraft; index: number } | null>(null);
  let erreurTiroir = $state('');

  // Un mineur porte en général le nom de son inscripteur ; un adulte ajouté est souvent un
  // ami : son nom reste vide.
  function ajouter(kind: Kind) {
    erreurTiroir = '';
    brouillon = { player: emptyPlayer(kind, kind === 'minor' ? nomDeFamille() : ''), index: -1 };
  }

  function modifier(index: number) {
    erreurTiroir = '';
    brouillon = { player: { ...players[index] }, index };
  }

  function valider(event: Event) {
    event.preventDefault();
    if (!brouillon) return;
    const manque = missing(brouillon.player);
    if (manque) return void (erreurTiroir = manque);
    if (brouillon.index < 0) players.push(brouillon.player);
    else players[brouillon.index] = brouillon.player;
    brouillon = null;
  }

  async function envoyer(event: Event) {
    event.preventDefault();
    error = '';
    const manque = players.map(missing).find(Boolean);
    if (manque) return void (error = manque);
    if (players.length === 0) return void (error = 'Ajoutez au moins un joueur.');
    if (!acceptTerms) return void (error = "Acceptez les conditions d'inscription pour continuer.");
    busy = true;
    try {
      const self = players.find((p) => p.kind === 'self');
      const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId,
          self: self ? toPayload(self) : null,
          others: players.filter((p) => p.kind !== 'self').map(toPayload),
          // Le vœu ne se pose qu'à la première démarche, et dès 3 joueurs du tournoi.
          teamWish: withSelf && auTournoi >= 3 ? teamWish : 'open',
          acceptTerms
        })
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload?.ok) throw new Error(payload?.error || 'Le serveur ne répond pas.');
      location.href = '/inscription?ok=1';
    } catch (e) {
      error = e instanceof Error ? e.message : 'Une erreur est survenue.';
    } finally {
      busy = false;
    }
  }
</script>

<form class="space-y-4" onsubmit={envoyer} novalidate>
  {#each players as p, i (i)}
    {#if p.kind === 'self'}
      <PlayerFields bind:player={players[i]} {prices} index={i} />
    {:else}
      <div class="bg-card flex items-center justify-between gap-3 rounded-xl border p-3 pl-4">
        <div class="min-w-0">
          <p class="truncate font-medium">{p.firstName} {p.lastName} <span class="text-muted-foreground text-xs">· {p.kind === 'minor' ? 'mineur' : 'adulte'}</span></p>
          <p class="text-muted-foreground text-sm">{FORMULES.find((f) => f.value === p.formula)?.label} · {euros(priceOf(p.formula, prices))}</p>
        </div>
        <span class="flex shrink-0 gap-2">
          <Button type="button" variant="outline" class="size-11 rounded-full p-0" aria-label="Modifier {p.firstName}" onclick={() => modifier(i)}><Pencil /></Button>
          <Button type="button" variant="destructive-outline" class="size-11 rounded-full p-0" aria-label="Retirer {p.firstName}" onclick={() => players.splice(i, 1)}><X /></Button>
        </span>
      </div>
    {/if}
  {/each}

  <div class="flex flex-wrap gap-2">
    <!-- Les couleurs fluo de l'affiche : ajouter des amis est ce qu'on veut voir faire. -->
    <Button type="button" variant="outline" class="border-2 border-[#ffc21a] shadow-[0_0_14px_#ffc21a66] font-bold text-[#ffc21a] hover:bg-[#ffc21a]/10 hover:text-[#ffc21a]" onclick={() => ajouter('adult')}><UserPlus />Ajouter un adulte</Button>
    <Button type="button" variant="outline" class="border-2 border-[#ff2e63] shadow-[0_0_14px_#ff2e6366] font-bold text-[#ff2e63] hover:bg-[#ff2e63]/10 hover:text-[#ff2e63]" onclick={() => ajouter('minor')}><Baby />Ajouter un mineur</Button>
  </div>
  <p class="text-muted-foreground text-xs">
    Vous venez à plusieurs ? Inscrivez-les ici : au tournoi, vous jouerez dans la même équipe. Un adulte ajouté reçoit un
    e-mail et gère ensuite lui-même son inscription. Un mineur n'a pas d'adresse : c'est vous qui gérez la sienne.
  </p>

  {#if withSelf && auTournoi >= 3}
    <section class="space-y-2">
      <h2 class="font-semibold">Votre équipe au tournoi</h2>
      <TeamWishChoice bind:value={teamWish} />
    </section>
  {:else if withSelf && auTournoi === 2}
    <p class="text-sm">Au tournoi, vous jouerez ensemble ; les organisateurs compléteront votre équipe.</p>
  {/if}

  {#if players.length > 0}
    <label class="flex items-start gap-3 text-sm">
      <Checkbox bind:checked={acceptTerms} class="mt-0.5" aria-label="J'accepte les conditions d'inscription" />
      <span>
        J'accepte les <a href="/conditions" class="text-primary underline">conditions d'inscription</a> et la
        <a href="/confidentialite" class="text-primary underline">politique de confidentialité</a>{players.length > 1 ? ', pour moi et les joueurs que j\'inscris' : ''}.
      </span>
    </label>

    {#if error}<ErrorAlert message={error} />{/if}

    <div class="bg-card flex items-center justify-between gap-3 rounded-xl border p-4">
      <p>À payer sur place : <strong>{euros(total)}</strong></p>
      <Button type="submit" disabled={busy}>{busy ? 'Inscription…' : withSelf ? "M'inscrire" : 'Inscrire'}</Button>
    </div>
  {/if}
</form>

{#if brouillon}
  <!-- Un tiroir qui monte du bas sur téléphone : le formulaire de la page ne s'allonge pas. -->
  <FormSheet
    open
    title={brouillon.index < 0 ? (brouillon.player.kind === 'minor' ? 'Ajouter un mineur' : 'Ajouter un adulte') : `Modifier ${brouillon.player.firstName}`}
    error={erreurTiroir}
    submitLabel={brouillon.index < 0 ? 'Ajouter' : 'Enregistrer'}
    onSubmit={valider}
    onOpenChange={(o) => { if (!o) brouillon = null; }}
  >
    <PlayerFields bind:player={brouillon.player} {prices} index={99} bare />
  </FormSheet>
{/if}
