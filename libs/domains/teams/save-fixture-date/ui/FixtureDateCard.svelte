<script lang="ts">
  import { Button, Input, Alert, annoncer } from '@nba/ui';
  import { CalendarClock, TriangleAlert, CircleCheck, Info, LoaderCircle } from '@lucide/svelte';
  import type { GetLineupOutput } from '../../get-lineup/dto';
  import { mondayOf } from '../../shared/week';

  let { lineup }: { lineup: GetLineupOutput } = $props();

  /*
   * Enregistrement automatique, sans bouton.
   *
   * La carte avait son propre « Enregistrer la date », juste au-dessus des boutons de la
   * composition : un capitaine a rempli la date, cliqué en bas de page, et cru tout
   * enregistré — les champs gardaient sa saisie, rien ne disait le contraire. Une date
   * n'a ni brouillon ni publication : chaque champ part dès qu'on le quitte, et l'état
   * s'affiche dans l'en-tête de la carte. Le seul bouton de la page est celui de la compo.
   */
  let playedAt = $state(lineup.playedAt ?? '');
  let venue = $state(lineup.venue ?? '');
  let opponent = $state(lineup.opponent ?? '');

  const snapshot = () => JSON.stringify([playedAt, venue.trim(), opponent.trim()]);
  let saved = $state(snapshot());
  const dirty = $derived(snapshot() !== saved);

  let saving = $state(false);
  let error = $state<string | null>(null);
  /** Le motif a été pris par la bannière d'annonce : la carte ne le répète pas. */
  let errorAnnounced = $state(false);
  /** Jour inhabituel pour ce championnat : signalé, jamais bloquant. */
  let unusualDay = $state(false);
  let justSaved = $state(false);

  /**
   * Date hors semaine déjà assumée. Une date déjà enregistrée l'est forcément ; une
   * nouvelle attend que le capitaine confirme le report, et ne part pas avant.
   */
  let confirmedFor = $state(lineup.playedAt ?? '');
  const outsideWeek = $derived(Boolean(playedAt) && mondayOf(playedAt.slice(0, 10)) !== lineup.weekStart);
  const awaitingConfirmation = $derived(outsideWeek && playedAt !== confirmedFor);

  const frenchDate = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', {
      weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC'
    });

  /* Un sélecteur de date émet un `change` par segment saisi : on laisse retomber. */
  let timer: ReturnType<typeof setTimeout> | undefined;
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(save, 400);
  }

  /** Une modification arrivée pendant un envoi repart à sa suite, jamais en parallèle. */
  let again = false;

  async function save() {
    clearTimeout(timer);
    if (!dirty || awaitingConfirmation) return;
    if (saving) {
      again = true;
      return;
    }
    saving = true;
    justSaved = false;
    error = null;
    const sent = snapshot();
    try {
      const response = await fetch('', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Une fermeture d'onglet n'interrompt pas l'envoi en cours.
        keepalive: true,
        body: JSON.stringify({
          action: 'save-fixture-date',
          // La rencontre visée suit la composition affichée : une journée régionale en
          // compte deux, et la date de l'une n'est pas celle de l'autre.
          slot: lineup.slot,
          playedAt: playedAt || null,
          venue: venue.trim() || null,
          opponent: opponent.trim() || null,
          confirmOutsideWeek: outsideWeek
        })
      });
      const payload = (await response.json()) as {
        data?: { outsideTheoreticalWeek: boolean; matchDay: string };
        error?: string;
      };
      if (!response.ok) throw new Error(payload.error || "L'enregistrement a échoué.");

      saved = sent;
      justSaved = true;
      unusualDay = payload.data?.matchDay === 'unusual';
    } catch (e) {
      error = e instanceof Error ? e.message : "L'enregistrement a échoué.";
      // Le motif part dans la bannière ; l'en-tête de la carte garde « Non enregistrée ».
      errorAnnounced = annoncer({ ton: 'erreur', titre: 'Date non enregistrée', texte: error });
    } finally {
      saving = false;
      // Après un refus, on attend le capitaine (« Réessayer » ou son prochain champ) :
      // relancer d'office doublerait la requête et la bannière d'erreur.
      if (again && !error) void save();
      again = false;
    }
  }

  function confirmReport() {
    confirmedFor = playedAt;
    void save();
  }

  function cancelReport() {
    playedAt = JSON.parse(saved)[0];
  }

  $effect(() => {
    // Quitter la page avec une saisie en suspens : on envoie, et le navigateur avertit.
    // Après un refus, pas de relance d'office : « Réessayer » reste au capitaine.
    const flush = () => document.visibilityState === 'hidden' && !error && void save();
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty || saving) event.preventDefault();
    };
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('beforeunload', warn);
    return () => {
      document.removeEventListener('visibilitychange', flush);
      window.removeEventListener('beforeunload', warn);
    };
  });
</script>

<div class="rounded-lg border p-4 space-y-3">
  <div class="flex items-start gap-2">
    <CalendarClock class="w-5 h-5 text-muted-foreground mt-0.5 shrink-0" />
    <div class="flex-1">
      <div class="flex items-baseline justify-between gap-2">
        <p class="font-semibold text-sm">Date de la rencontre</p>
        {#if lineup.canEdit}
          <span class="text-xs text-muted-foreground inline-flex items-center gap-1" aria-live="polite" data-testid="fixture-date-status">
            {#if saving}
              <LoaderCircle class="w-3 h-3 animate-spin" /> Enregistrement…
            {:else if error}
              <span class="text-destructive">Non enregistrée</span>
              <button type="button" class="ml-1 font-medium text-foreground underline underline-offset-2" onclick={save}>Réessayer</button>
            {:else if awaitingConfirmation}
              <span class="text-destructive">Non enregistrée</span>
            {:else if justSaved && !dirty}
              <CircleCheck class="w-3 h-3 text-success" /> Enregistrée
            {/if}
          </span>
        {/if}
      </div>
      <p class="text-xs text-muted-foreground">
        Semaine de la journée : du {frenchDate(lineup.weekStart)} au {frenchDate(lineup.weekEnd)}.
        Cette semaine est fixée par le comité et ne change pas — c'est elle qui porte les
        règles de composition. La date ci-dessous ne concerne que votre équipe{lineup.canEdit
          ? ' et s’enregistre dès que vous quittez le champ.'
          : '.'}
      </p>
    </div>
  </div>

  {#if lineup.canEdit}
    <div class="grid gap-2 sm:grid-cols-2">
      <div class="min-w-0 space-y-1">
        <label for="played-at" class="text-xs font-medium">Date et heure</label>
        <Input id="played-at" type="datetime-local" bind:value={playedAt} onchange={schedule} />
      </div>
      <div class="min-w-0 space-y-1">
        <label for="venue" class="text-xs font-medium">Gymnase</label>
        <Input id="venue" bind:value={venue} onchange={schedule} placeholder="Facultatif" />
      </div>
      <!--
        L'adversaire distingue les deux rencontres d'une journée régionale : « contre
        Massy 2 » dit laquelle on compose, là où « Rencontre 2 » ne désigne qu'un rang.
      -->
      <div class="min-w-0 space-y-1 sm:col-span-2">
        <label for="opponent" class="text-xs font-medium">Équipe adverse</label>
        <Input id="opponent" bind:value={opponent} onchange={schedule} placeholder="Facultatif" />
      </div>
    </div>
  {:else if lineup.playedAt}
    <p class="text-sm">
      {frenchDate(lineup.playedAt.slice(0, 10))} à {lineup.playedAt.slice(11, 16)}
      {lineup.venue ? ` — ${lineup.venue}` : ''}
      {lineup.opponent ? ` — contre ${lineup.opponent}` : ''}
    </p>
  {:else}
    <p class="text-sm text-muted-foreground">Le capitaine n'a pas encore fixé la date.</p>
  {/if}

  {#if lineup.canEdit && awaitingConfirmation}
    <Alert.Root variant="warning">
      <TriangleAlert class="w-4 h-4" />
      <Alert.Description>
        <p>
          Le {frenchDate(playedAt.slice(0, 10))} sort de la semaine de la journée. S'il s'agit
          d'un report exceptionnel, confirmez : la date changera, mais la journée restera la
          même — c'est elle qui porte les règles de valeur et de composition.
        </p>
        <div class="mt-2 flex flex-wrap justify-end gap-2">
          <Button variant="outline" size="sm" onclick={cancelReport}>Annuler</Button>
          <Button size="sm" onclick={confirmReport}>Confirmer le report</Button>
        </div>
      </Alert.Description>
    </Alert.Root>
  {:else if lineup.canEdit ? outsideWeek : lineup.outsideTheoreticalWeek}
    <Alert.Root variant="warning">
      <TriangleAlert class="w-4 h-4" />
      <Alert.Description>
        Cette rencontre est reportée hors de la semaine de sa journée. La journée reste la
        même : les règles de valeur et de composition s'appliquent toujours sur sa semaine.
      </Alert.Description>
    </Alert.Root>
  {:else if lineup.canEdit && unusualDay && !dirty}
    <Alert.Root variant="info">
      <Info class="w-4 h-4" />
      <Alert.Description>Ce jour n'est pas celui où ce championnat se joue habituellement.</Alert.Description>
    </Alert.Root>
  {/if}

  {#if error && !errorAnnounced}
    <Alert.Root variant="destructive">
      <TriangleAlert class="w-4 h-4" />
      <Alert.Description>
        <p>{error}</p>
        <div class="mt-2 flex justify-end">
          <Button variant="outline" size="sm" onclick={save} disabled={saving}>Réessayer</Button>
        </div>
      </Alert.Description>
    </Alert.Root>
  {/if}
</div>
