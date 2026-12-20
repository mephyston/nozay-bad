<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, ChoiceField, FormField, FormSheet } from '@nba/ui';
  import PlayerFields from '../../shared/PlayerFields.svelte';
  import { includesTournament, type EveningPrices } from '../../shared/evening';
  import { relayWrite } from '../../shared/relay-api';
  import type { Formula, Level } from '../../shared/schema';
  import { TEAM_MAX } from '../../shared/teams';

  interface EditablePlayer {
    id: number;
    firstName: string;
    lastName: string;
    formula: Formula;
    level: Level | null;
    photoConsent: boolean;
    teamId: number | null;
  }

  /**
   * L'organisateur corrige un inscrit (RF-BLK-002) : un joueur payé qui passe à une formule
   * plus chère doit la différence, que l'accueil affiche ensuite. Il place aussi le joueur
   * dans une équipe, ou l'en sort (RF-BLK-005). Le retrait est confié à l'écran qui compose,
   * `onremove`.
   */
  let {
    open = $bindable(false),
    eventId,
    player,
    prices,
    teams = [],
    endpoint,
    onchanged,
    onremove
  }: {
    open?: boolean;
    eventId: number;
    player: EditablePlayer;
    prices: EveningPrices;
    /** Les équipes de la soirée et leur effectif, pour placer le joueur. */
    teams?: { id: number; name: string; size: number }[];
    endpoint: string;
    onchanged: () => void;
    onremove?: () => void;
  } = $props();

  let firstName = $state('');
  let lastName = $state('');
  let formula = $state<Formula>('both');
  let level = $state<Level | ''>('');
  let photoConsent = $state(false);
  let team = $state('aucune');
  let busy = $state(false);
  let error = $state('');

  // Les champs repartent du joueur à chaque ouverture, pas à chaque relecture de la liste.
  let etaitOuvert = false;
  $effect(() => {
    if (open && !etaitOuvert) {
      untrack(() => {
        ({ firstName, lastName, formula, photoConsent } = player);
        level = player.level ?? '';
        team = player.teamId ? String(player.teamId) : 'aucune';
        error = '';
      });
    }
    etaitOuvert = open;
  });

  const quitteEquipe = $derived(player.teamId !== null && !includesTournament(formula));
  // Une option explicite pour le remettre en recherche d'équipe : la liste ne revient pas à vide.
  const choixEquipes = $derived([
    { value: 'aucune', label: "En recherche d'équipe" },
    ...teams
      .filter((t) => t.size < TEAM_MAX || t.id === player.teamId)
      .map((t) => ({ value: String(t.id), label: `${t.name} (${t.size}/${TEAM_MAX})` }))
  ]);

  async function enregistrer(event: Event) {
    event.preventDefault();
    if (includesTournament(formula) && !level) return void (error = 'Indiquez le niveau : la formule comprend le tournoi.');
    busy = true;
    error = '';
    try {
      await relayWrite(endpoint, {
        action: 'editPlayer',
        eventId,
        playerId: player.id,
        firstName,
        lastName,
        formula,
        level: includesTournament(formula) ? level : null,
        photoConsent
      });
      const voulue = team === 'aucune' ? null : Number(team);
      if (includesTournament(formula) && voulue !== player.teamId) {
        // Deux écritures : si le placement est refusé, dire que la fiche, elle, est enregistrée.
        try {
          await relayWrite(endpoint, { action: 'placePlayer', eventId, playerId: player.id, teamId: voulue });
        } catch (e) {
          onchanged();
          throw new Error(`Fiche enregistrée, mais ${player.firstName} n'a pas changé d'équipe : ${e instanceof Error ? e.message : 'le placement a échoué.'}`);
        }
      }
      onchanged();
      open = false;
    } catch (e) {
      error = e instanceof Error ? e.message : "L'enregistrement a échoué.";
    } finally {
      busy = false;
    }
  }
</script>

<FormSheet bind:open title="Modifier {player.firstName}" {error} isSubmitting={busy} onSubmit={enregistrer}>
  <PlayerFields prefix="bm-modif" {prices} bind:firstName bind:lastName bind:formula bind:level bind:photoConsent />
  {#if includesTournament(formula)}
    <FormField id="bm-modif-equipe" label="Équipe">
      <ChoiceField id="bm-modif-equipe" label="Équipe" options={choixEquipes} bind:value={team} />
    </FormField>
  {/if}
  {#if quitteEquipe}<p class="text-warning text-sm">Sans le tournoi, {player.firstName} quittera son équipe.</p>{/if}
  {#if onremove}
    <Button variant="link" class="text-destructive h-auto px-0" disabled={busy} onclick={onremove}>Retirer {player.firstName} de la soirée</Button>
  {/if}
</FormSheet>
