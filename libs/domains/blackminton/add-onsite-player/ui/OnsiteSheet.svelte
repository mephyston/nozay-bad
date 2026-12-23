<script lang="ts">
  import { untrack } from 'svelte';
  import { ChoiceField, FormField, FormSheet, Input, SwitchField } from '@nba/ui';
  import PlayerFields from '../../shared/PlayerFields.svelte';
  import { includesTournament, type EveningPrices } from '../../shared/evening';
  import { relayWrite } from '../../shared/relay-api';
  import { TEAM_MAX } from '../../shared/teams';
  import type { Formula, Level } from '../../shared/schema';

  /**
   * Inscrire un arrivant (RF-BLK-002), l'acceptation se faisant oralement. Ouvert depuis un
   * groupe, il y entre directement : c'est ainsi qu'on inscrit l'enfant d'un adulte présent.
   */
  let {
    open = $bindable(false),
    eventId,
    prices,
    endpoint = '',
    save,
    adults,
    teams,
    teamsFormed,
    onsiteLimitAt,
    groupId = null,
    onchanged
  }: {
    open?: boolean;
    eventId: number;
    prices: EveningPrices;
    /** Le relais de l'admin ; la caisse passe plutôt `save`, qui appelle sa propre route. */
    endpoint?: string;
    save?: (body: Record<string, unknown>) => Promise<unknown>;
    /** Les adultes inscrits, qui peuvent accompagner un mineur. */
    adults: { id: number; name: string }[];
    teams: { id: number; name: string; size: number }[];
    teamsFormed: boolean;
    onsiteLimitAt: string;
    groupId?: number | null;
    onchanged: (firstName: string) => void;
  } = $props();

  let firstName = $state('');
  let lastName = $state('');
  let formula = $state<Formula>('both');
  let level = $state<Level | ''>('');
  let isMinor = $state(false);
  let email = $state('');
  let registrant = $state('');
  let team = $state('');
  let busy = $state(false);
  let error = $state('');

  let etaitOuvert = false;
  $effect(() => {
    if (open && !etaitOuvert) {
      untrack(() => {
        firstName = lastName = email = team = error = '';
        level = '';
        formula = 'both';
        isMinor = false;
        registrant = groupId ? String(groupId) : '';
      });
    }
    etaitOuvert = open;
  });

  const tournoi = $derived(includesTournament(formula));
  const placees = $derived(teams.filter((t) => t.size < TEAM_MAX).map((t) => ({ value: String(t.id), label: `${t.name} (${t.size}/${TEAM_MAX})` })));

  async function inscrire(event: Event) {
    event.preventDefault();
    if (tournoi && !level) return void (error = 'Indiquez le niveau : la formule comprend le tournoi.');
    busy = true;
    error = '';
    try {
      const body = {
        firstName,
        lastName,
        formula,
        level: tournoi ? level : null,
        isMinor,
        email: isMinor ? null : email,
        registrantId: registrant ? Number(registrant) : null,
        teamId: tournoi && team ? Number(team) : null
      };
      await (save ? save(body) : relayWrite(endpoint, { action: 'addPlayer', eventId, ...body }));
      onchanged(firstName);
      open = false;
    } catch (e) {
      error = e instanceof Error ? e.message : "L'inscription a échoué.";
    } finally {
      busy = false;
    }
  }
</script>

<FormSheet bind:open title="Inscrire un arrivant" description="Lisez-lui les conditions : il les accepte oralement." {error} isSubmitting={busy} submitLabel="Inscrire" submittingLabel="Inscription…" onSubmit={inscrire}>
  <PlayerFields prefix="bm-arrivant" {prices} bind:firstName bind:lastName bind:formula bind:level />
  <SwitchField id="bm-arrivant-mineur" label="Mineur" hint="Un mineur arrive avec un adulte inscrit, qui consent pour lui." bind:checked={isMinor} />
  {#if !isMinor}
    <FormField id="bm-arrivant-courriel" label="Courriel"><Input id="bm-arrivant-courriel" type="email" placeholder="Courriel" autocomplete="off" bind:value={email} /></FormField>
  {/if}
  <FormField id="bm-arrivant-groupe" label={isMinor ? 'Adulte qui l\'accompagne' : 'Arrive avec (facultatif)'} hint="Il sera encaissé avec ce groupe.">
    <ChoiceField
      id="bm-arrivant-groupe"
      label="Groupe"
      placeholder={isMinor ? 'Choisir…' : 'Aucun groupe'}
      options={[
        // Un adulte peut revenir sur son choix : « Aucun groupe » le laisse seul. Un mineur, jamais.
        ...(isMinor ? [] : [{ value: '', label: 'Aucun groupe' }]),
        ...adults.map((a) => ({ value: String(a.id), label: a.name }))
      ]}
      bind:value={registrant}
    />
  </FormField>
  {#if tournoi}
    <FormField
      id="bm-arrivant-equipe"
      label="Équipe"
      hint={teamsFormed ? `Passé ${onsiteLimitAt.replace(':', 'h')}, les équipes sont formées : choisissez-en une qui a de la place, ou le jeu libre.` : undefined}
    >
      <ChoiceField id="bm-arrivant-equipe" label="Équipe" placeholder={teamsFormed ? 'Choisir…' : "En recherche d'équipe"} options={placees} bind:value={team} />
    </FormField>
  {/if}
</FormSheet>
