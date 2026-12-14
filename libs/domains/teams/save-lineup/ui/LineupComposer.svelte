<script lang="ts">
  import { Button, SearchableCombobox, Alert, annoncer, correspondA } from '@nba/ui';
  import { TriangleAlert, CircleCheck, Info } from '@lucide/svelte';
  import type { GetLineupOutput, LineupSlotView, LineupCandidate } from '../../get-lineup/dto';
  import { DISCIPLINE_RANKING } from '../../shared/ranking';
  import { trierParClassement } from './candidate-order';

  let { initial }: { initial: GetLineupOutput } = $props();

  /**
   * Île volontairement ignorante de la session : elle poste à la page qui l'héberge, et
   * c'est cette page qui impose la licence de l'adhérent connecté. La composition n'est
   * jamais engagée au nom de quelqu'un que le navigateur aurait désigné.
   */
  let view = $state<GetLineupOutput>(initial);
  let saving = $state(false);

  /**
   * Retour dans la page, en repli seulement (voir `signaler()`).
   *
   * L'espace adhérent ne monte ni `Toaster` ni `GlobalConfirm` : un `uiAlert()` y
   * disparaissait sans trace, et le capitaine voyait son enregistrement échouer en
   * silence. Le résultat part dans la bannière d'annonce ; cet encadré ne sert que si
   * aucune bannière ne l'a pris en charge.
   */
  let feedback = $state<{ kind: 'success' | 'error'; message: string } | null>(null);

  /**
   * Le résultat part dans la bannière d'annonce de l'espace adhérent, qui descend
   * par-dessus l'écran sans masquer les boutons du bas. Faute de bannière à l'écoute,
   * il reste dans la page.
   */
  function signaler(kind: 'success' | 'error', titre: string, texte: string) {
    if (annoncer({ ton: kind === 'success' ? 'succes' : 'erreur', titre, texte })) return;
    feedback = { kind, message: `${titre}. ${texte}` };
  }

  /** Sélection en cours, indexée « SH2 ». */
  let picks = $state<Record<string, { l1: string; l2: string }>>(
    Object.fromEntries(
      initial.slots.map((s) => [
        `${s.discipline}${s.position}`,
        { l1: s.licence1 ?? '', l2: s.licence2 ?? '' }
      ])
    )
  );

  const byLicence = $derived(new Map(view.candidates.map((c) => [c.licence, c])));

  function label(c: LineupCandidate): string {
    const rank = [c.singles, c.doubles, c.mixed].map((r) => r ?? '—').join('/');
    return `${c.lastName} ${c.firstName} — ${rank}`;
  }

  /**
   * Les joueurs proposés sur une ligne : genre compatible, triés par classement sur le
   * tableau, liste plafonnée. Le club compte plus de deux cents adhérents, et tout rendre fige le
   * sélecteur à chaque frappe — au-delà d'une trentaine de noms on tape, on ne parcourt pas.
   */
  const MAX_SUGGESTIONS = 30;
  let queries = $state<Record<string, string>>({});

  function optionsFor(slot: LineupSlotView, position: 1 | 2) {
    const wanted =
      slot.discipline === 'MX'
        ? position === 1 ? 'H' : 'F'
        : slot.discipline === 'SH' || slot.discipline === 'DH'
          ? 'H'
          : 'F';

    const query = queries[`${slot.discipline}${slot.position}-${position}`] ?? '';
    const selected = position === 1
      ? picks[`${slot.discipline}${slot.position}`]?.l1
      : picks[`${slot.discipline}${slot.position}`]?.l2;

    // Le classement qui compte sur cette ligne : simple pour SH/SD, double pour DH/DD,
    // mixte pour MX. Un joueur peut être admis sur l'un et pas sur l'autre.
    const ranked = DISCIPLINE_RANKING[slot.discipline];

    // Du mieux classé au moins bien classé sur ce tableau : l'ordre où le capitaine les place.
    const matching = trierParClassement(
      view.candidates.filter((c) => c.gender === wanted && correspondA(query, c.lastName, c.firstName, c.licence)),
      slot.discipline
    );

    const items = matching.slice(0, MAX_SUGGESTIONS).map((c) => {
      // Un refus propre à ce tableau, distinct des motifs valables sur toutes les lignes.
      const admittedHere = c.eligibleDisciplines.includes(ranked);
      const reason = c.unavailableReason ?? (admittedHere ? null : 'Classement hors division sur ce tableau');
      return {
        label: reason ? `${label(c)} — ${reason}` : label(c),
        value: c.licence,
        disabled: Boolean(reason)
      };
    });

    // La sélection courante reste visible, sinon son libellé retomberait au placeholder.
    if (selected && !items.some((i) => i.value === selected)) {
      const chosen = byLicence.get(selected);
      items.unshift({
        label: chosen ? label(chosen) : `Licence ${selected}`,
        value: selected,
        disabled: false
      });
    }
    return items;
  }

  function lines() {
    return view.slots
      .map((s) => {
        const pick = picks[`${s.discipline}${s.position}`];
        if (!pick?.l1) return null;
        return {
          discipline: s.discipline,
          position: s.position,
          licence1: pick.l1,
          licence2: s.double ? pick.l2 || null : null
        };
      })
      .filter((l): l is NonNullable<typeof l> => l !== null)
      // Un double sans partenaire n'est pas une ligne : l'envoyer ferait échouer la
      // rencontre entière alors que le capitaine est simplement en cours de saisie.
      .filter((l) => !view.slots.find((s) => s.discipline === l.discipline && s.position === l.position)?.double || l.licence2);
  }

  /**
   * Trois gestes, selon l'état de la composition.
   *
   * `draft` garde le brouillon pour le staff, `publish` le publie à l'équipe — et, sur une
   * composition déjà publiée, enregistre les retouches en reprévenant l'équipe.
   * `unpublish` la retire : elle redevient un brouillon que l'équipe ne voit plus.
   */
  type Geste = 'draft' | 'publish' | 'unpublish';
  const published = $derived(view.lineupStatus === 'validated');
  /** Le retrait se confirme dans la page : l'espace adhérent ne monte aucune boîte de dialogue. */
  let confirmingWithdrawal = $state(false);

  async function submit(geste: Geste) {
    saving = true;
    feedback = null;
    confirmingWithdrawal = false;
    const wasPublished = published;
    try {
      const response = await fetch('', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // `slot` suit la rencontre affichée : sans lui, une saisie faite sur la seconde
        // rencontre d'une journée régionale serait écrite sur la première.
        body: JSON.stringify({
          action: 'save-lineup',
          slot: view.slot,
          lines: lines(),
          validate: geste === 'publish',
          unpublish: geste === 'unpublish'
        })
      });
      const payload = (await response.json()) as { data?: GetLineupOutput; error?: string };
      if (!response.ok) throw new Error(payload.error || "L'enregistrement a échoué.");

      if (payload.data) view = payload.data;
      if (geste === 'unpublish') signaler('success', 'Composition retirée', "L'équipe ne la voit plus et a été prévenue.");
      else if (geste === 'draft') signaler('success', 'Brouillon enregistré', 'Visible de vous et de votre adjoint seulement.');
      else if (wasPublished) signaler('success', 'Modifications enregistrées', "L'équipe a été prévenue à nouveau.");
      else signaler('success', 'Composition publiée', "L'équipe a été prévenue.");
    } catch (error) {
      signaler('error', 'Composition non enregistrée', error instanceof Error ? error.message : "L'enregistrement a échoué.");
    } finally {
      saving = false;
    }
  }

  const filled = $derived(lines().length);
  const formatValue = (v: number | null) => (v === null ? '—' : v.toFixed(2).replace('.', ','));
  /*
   * Ce qui est une faute de composition s'affiche en rouge, comme les erreurs dures.
   *
   * `W1` (valeur supérieure à celle de l'équipe du dessus) et `W2` (joueurs hors de l'ordre
   * du classement) sont des manquements au règlement : le premier fait perdre la rencontre
   * **aux deux équipes** par pénalité, le second contrevient à l'article 6.2.2. Les afficher
   * en ambre ou en bleu les rangeait visuellement avec les remarques anodines, alors qu'ils
   * demandent une correction avant la journée. `W5` (joueur passé trop souvent par les
   * équipes du dessus) et `W9` (trop de rencontres de régional) font perdre ses matchs au
   * joueur : même rouge. `W10` à `W12` (équipe incomplète au-dessus d'une complète, forfait,
   * repos) font perdre des matchs ou des rencontres : rouge aussi.
   *
   * `W3`, `W4` et `W8` (historique incomplet) restent en information, et ce n'est pas un oubli : le règlement **prévoit**
   * l'équipe incomplète et ajuste le diviseur en conséquence, et un classement inconnu est une
   * donnée manquante, pas une erreur du capitaine, tout comme une équipe du dessus qui ne
   * saisit pas ses compositions. Les peindre en rouge apprendrait à ignorer
   * la couleur — c'est exactement ce qu'on cherche à éviter.
   */
  const FAULT_CODES = new Set(['W1', 'W2', 'W5', 'W9', 'W10', 'W11', 'W12']);
  const isFault = (code: string) => FAULT_CODES.has(code);
</script>

<div class="space-y-4">
  {#if view.canEdit && view.lineupStatus}
    <!-- L'état d'abord : le capitaine doit savoir si l'équipe voit déjà ce qu'il retouche. -->
    <Alert.Root variant={published ? 'success' : 'info'}>
      {#if published}<CircleCheck class="w-4 h-4" />{:else}<Info class="w-4 h-4" />{/if}
      <Alert.Description>
        {published
          ? "Composition publiée : l'équipe la voit. Chaque modification enregistrée la prévient à nouveau."
          : "Brouillon : visible de vous et de votre adjoint seulement. L'équipe la découvrira quand vous la validerez."}
      </Alert.Description>
    </Alert.Root>
  {/if}

  <!--
    Sans classement à la date de référence, chaque joueur est lu comme non classé et une
    division à plancher déclare tout l'effectif inéligible : toutes les lignes seraient
    grisées sans motif. On dit pourquoi.
  -->
  {#if view.rankingsUnavailableReason}
    <Alert.Root variant="warning">
      <TriangleAlert class="w-4 h-4" />
      <Alert.Description>{view.rankingsUnavailableReason}</Alert.Description>
    </Alert.Root>
  {/if}

  {#each view.slots as slot (slot.discipline + slot.position)}
    {@const key = `${slot.discipline}${slot.position}`}
    <div class="rounded-lg border p-3 space-y-2">
      <div class="flex items-baseline justify-between gap-2">
        <span class="font-semibold text-sm">{slot.label}</span>
        <span class="text-xs text-muted-foreground">
          {slot.rankings} · {slot.points === null ? '—' : formatValue(slot.points)} pts
        </span>
      </div>

      <!--
        Les deux joueurs d'un double sont empilés, pas côte à côte : le libellé porte le
        nom **et** les trois classements, et deux colonnes le tronqueraient au point de ne
        plus distinguer deux homonymes. La carte qui les entoure suffit à dire que c'est
        une paire.
      -->
      <div class="space-y-2">
        <div class="min-w-0">
          <SearchableCombobox
            items={optionsFor(slot, 1)}
            filter={false}
            onSearch={(q) => (queries[`${key}-1`] = q)}
            bind:value={picks[key].l1}
            disabled={!view.canEdit || saving}
            placeholder="Choisir un joueur"
            searchPlaceholder="Nom, prénom ou licence…"
          />
        </div>
        {#if slot.double}
          <div class="min-w-0">
            <SearchableCombobox
              items={optionsFor(slot, 2)}
              filter={false}
              onSearch={(q) => (queries[`${key}-2`] = q)}
              bind:value={picks[key].l2}
              disabled={!view.canEdit || saving}
              placeholder="Choisir un partenaire"
              searchPlaceholder="Nom, prénom ou licence…"
            />
          </div>
        {/if}
      </div>
    </div>
  {/each}

  <!-- Le total et la contrainte, côte à côte : c'est la lecture qui décide. -->
  <div class="rounded-lg border p-4 space-y-2 bg-muted/30">
    <div class="flex items-baseline justify-between">
      <span class="text-sm text-muted-foreground">
        Total {view.total} · {filled} ligne(s) sur {view.slots.length}
      </span>
      <span class="text-lg font-semibold">
        Valeur d'équipe {formatValue(view.value)}
      </span>
    </div>

    {#if view.upperTeamValue !== null}
      <p class="text-sm">
        {view.upperTeamName} est à <strong>{formatValue(view.upperTeamValue)}</strong> sur cette
        journée : votre équipe doit rester <strong>inférieure ou égale</strong>.
      </p>
    {:else if view.upperTeamName}
      <p class="text-xs text-muted-foreground">
        {view.upperTeamName} n'a pas encore composé : la contrainte de valeur reste à vérifier.
      </p>
    {/if}
  </div>

  {#if view.errors.length > 0}
    <Alert.Root variant="destructive">
      <TriangleAlert class="w-4 h-4" />
      <Alert.Title>À corriger avant d'enregistrer</Alert.Title>
      <Alert.Description>
        <ul class="space-y-1 text-sm">
          {#each view.errors as issue (issue.code + (issue.slot ?? '') + (issue.licence ?? ''))}
            <li>{issue.message} <span class="text-xs opacity-70">(art. {issue.article})</span></li>
          {/each}
        </ul>
      </Alert.Description>
    </Alert.Root>
  {/if}

  {#each view.warnings as issue (issue.code + (issue.slot ?? '') + (issue.licence ?? ''))}
    <Alert.Root variant={isFault(issue.code) ? 'destructive' : 'info'}>
      {#if isFault(issue.code)}<TriangleAlert class="w-4 h-4" />{:else}<Info class="w-4 h-4" />{/if}
      <Alert.Description>
        {issue.message} <span class="text-xs opacity-70">(art. {issue.article})</span>
      </Alert.Description>
    </Alert.Root>
  {/each}

  {#if view.errors.length === 0 && view.warnings.length === 0 && filled > 0}
    <Alert.Root variant="success">
      <CircleCheck class="w-4 h-4" />
      <Alert.Description>Composition conforme.</Alert.Description>
    </Alert.Root>
  {/if}

  {#if feedback}
    <Alert.Root variant={feedback.kind === 'success' ? 'success' : 'destructive'}>
      {#if feedback.kind === 'success'}
        <CircleCheck class="w-4 h-4" />
      {:else}
        <TriangleAlert class="w-4 h-4" />
      {/if}
      <Alert.Description>{feedback.message}</Alert.Description>
    </Alert.Root>
  {/if}

  {#if view.canEdit && confirmingWithdrawal}
    <Alert.Root variant="warning">
      <TriangleAlert class="w-4 h-4" />
      <Alert.Description>
        <p>L'équipe ne verra plus cette composition, et ceux qui avaient été prévenus apprendront qu'elle est retirée.</p>
        <div class="mt-2 flex flex-wrap justify-end gap-2">
          <Button variant="outline" onclick={() => (confirmingWithdrawal = false)} disabled={saving}>Annuler</Button>
          <Button variant="destructive" onclick={() => submit('unpublish')} disabled={saving}>Retirer la composition</Button>
        </div>
      </Alert.Description>
    </Alert.Root>
  {:else if view.canEdit && published}
    <div class="flex flex-wrap justify-end gap-2">
      <Button variant="outline" onclick={() => (confirmingWithdrawal = true)} disabled={saving}>
        Repasser en brouillon
      </Button>
      <Button onclick={() => submit('publish')} disabled={saving || filled === 0}>
        {saving ? 'Enregistrement…' : 'Enregistrer les modifications'}
      </Button>
    </div>
  {:else if view.canEdit}
    <div class="flex flex-wrap justify-end gap-2">
      <Button variant="outline" onclick={() => submit('draft')} disabled={saving}>
        {saving ? 'Enregistrement…' : 'Enregistrer le brouillon'}
      </Button>
      <Button onclick={() => submit('publish')} disabled={saving || filled === 0}>
        Valider et publier
      </Button>
    </div>
  {:else if view.lineupStatus === null}
    <p class="text-sm text-muted-foreground text-right">
      Le capitaine n'a pas encore publié la composition de cette rencontre.
    </p>
  {:else}
    <p class="text-xs text-muted-foreground text-right">
      Seuls le capitaine et le vice-capitaine peuvent modifier cette composition.
    </p>
  {/if}
</div>
