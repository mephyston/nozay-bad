<script lang="ts">
  import { ErrorAlert } from '@nba/ui';
  import TeamWishChoice from './TeamWishChoice.svelte';
  import { act, messageOf } from '../lib/portal-actions';
  import type { MyRegistration } from '@nba/blackminton-api';

  /**
   * Le tournoi vu du joueur (RF-BLK-002, RF-BLK-005) : avec qui il joue, et une fois les
   * équipes formées par l'organisateur, le nom de son équipe. Le portail ne gère pas les
   * équipes : il recueille seulement le vœu du groupe.
   */
  let { mine }: { mine: MyRegistration } = $props();

  let wish = $state<'own' | 'open'>(mine.group.wish);
  let error = $state('');
  let busy = $state(false);
  let saved = $state(false);

  const open = $derived(mine.registrationState === 'open');
  // « Manon R., Maël T. » : l'initiale porte déjà son point, la phrase n'en ajoute pas un second.
  const avec = $derived.by(() => {
    const noms = mine.team?.members.filter((m) => m.id !== mine.me?.id).map((m) => `${m.name}${m.isCaptain ? ' (capitaine)' : ''}`) ?? [];
    const phrase = noms.length ? `Avec ${noms.join(', ')}` : 'Personne d\'autre pour le moment';
    return /[.)]$/.test(phrase) && !phrase.endsWith(')') ? phrase : `${phrase}.`;
  });
  const groupe = $derived(mine.group.tournamentPlayers);
  const inscripteur = $derived(mine.registeredBy ? `${mine.registeredBy.firstName} ${mine.registeredBy.lastName}` : '');

  async function choisir(v: 'own' | 'open') {
    error = '';
    saved = false;
    busy = true;
    try {
      await act(mine.eventId, 'team-wish', { wish: v });
      saved = true;
    } catch (e) {
      error = messageOf(e);
      wish = mine.group.wish;
    } finally {
      busy = false;
    }
  }
</script>

<section class="bg-card space-y-3 rounded-xl border p-4">
  <p class="text-muted-foreground text-xs font-semibold tracking-wider uppercase">Tournoi</p>
  {#if mine.team}
    <h2 class="text-xl font-bold">{mine.team.name}</h2>
    <p class="text-sm">{avec}</p>
  {:else if groupe <= 1 && !inscripteur}
    <p class="text-sm">Les organisateurs vous placeront dans une équipe le soir du tournoi.</p>
    <p class="text-muted-foreground text-xs">Pour jouer avec des amis, inscrivez-les ci-dessous : vous serez dans la même équipe.</p>
  {:else if !mine.group.isLead}
    <p class="text-sm">
      Vous jouez avec le groupe inscrit par {inscripteur},
      {mine.group.wish === 'own' && groupe >= 3 ? 'qui forme une équipe à lui seul.' : 'que les organisateurs pourront compléter.'}
    </p>
  {:else if groupe < 3}
    <p class="text-sm">Vous jouerez ensemble ; les organisateurs compléteront votre équipe le soir du tournoi.</p>
  {:else}
    <p class="text-sm">Vous jouez ensemble, à {groupe}. Votre équipe :</p>
    <TeamWishChoice bind:value={wish} disabled={!open || busy} onchange={choisir} />
    {#if saved}<p role="status" class="text-success text-sm">Choix enregistré.</p>{/if}
  {/if}
  {#if !mine.team}<p class="text-muted-foreground text-xs">Le nom de votre équipe apparaîtra ici dès que les organisateurs auront formé les équipes.</p>{/if}
  {#if error}<ErrorAlert message={error} />{/if}
</section>
