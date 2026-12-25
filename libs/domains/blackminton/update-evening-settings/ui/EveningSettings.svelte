<script lang="ts">
  import { AmountInput, Badge, ChoiceField, DateTimeField, FormField, FormSheet, Input, ListRow, ListView, Textarea } from '@nba/ui';
  import { Settings2 } from '@lucide/svelte';
  import { ETATS_INSCRIPTION, htmlVersTexte, resumes, texteVersHtml, type EveningSettingsLike, type SettingsGroup } from './settings-model';
  import { saveEveningSettings } from './settings-api';

  /**
   * Les réglages d'une soirée blackminton (RF-BLK-001) : une ligne par groupe, la
   * saisie dans un tiroir. Le titre, la date et la publication restent dans l'agenda.
   */
  let {
    eventId,
    evening,
    categories = [],
    paymentMethods = [],
    canWrite = false,
    canReadAccounting = false,
    endpoint = '/admin/api/blackminton/evening'
  }: {
    eventId: number;
    evening: EveningSettingsLike;
    categories?: { id: number; name: string }[];
    /** Espèces et cartes actives, pour la clôture. */
    paymentMethods?: { id: number; name: string; kind: string }[];
    canWrite?: boolean;
    /** Sans droit de lecture comptable, la liste des catégories n'est pas fournie. */
    canReadAccounting?: boolean;
    endpoint?: string;
  } = $props();

  let reglages = $state<EveningSettingsLike>({ ...evening });
  let groupe = $state<SettingsGroup | null>(null);
  let ouvert = $state(false);
  let busy = $state(false);
  let errorMsg = $state('');

  // Brouillon du tiroir, en unités de saisie (euros, texte).
  let prixLibre = $state(0);
  let prixTournoi = $state(0);
  let prixDeux = $state(0);
  let libreDebut = $state('');
  let libreFin = $state('');
  let tournoiDebut = $state('');
  let tournoiFin = $state('');
  let finales = $state('');
  let ouverture = $state('');
  let cloture = $state('');
  let contact = $state('');
  let limiteSurPlace = $state('');
  let terrains = $state('7');
  let dureeMatch = $state('12');
  let categorie = $state('');
  let especes = $state('');
  let sumup = $state('');
  let reglement = $state('');

  const lignes = $derived(resumes(reglages, categories));
  const etat = $derived(ETATS_INSCRIPTION[reglages.registrationState]);
  const titres = Object.fromEntries(resumes(evening, []).map((l) => [l.group, l.title])) as Record<SettingsGroup, string>;

  function ouvrir(g: SettingsGroup) {
    const s = reglages;
    prixLibre = s.freePlayPriceCents / 100;
    prixTournoi = s.tournamentPriceCents / 100;
    prixDeux = s.bothPriceCents / 100;
    [libreDebut, libreFin, tournoiDebut, tournoiFin] = [s.freePlayStartsAt, s.freePlayEndsAt, s.tournamentStartsAt, s.tournamentEndsAt];
    finales = s.finalsAt?.slice(-5) ?? '';
    ouverture = s.registrationOpensAt ?? '';
    cloture = s.registrationClosesAt ?? '';
    contact = s.contactEmail ?? '';
    limiteSurPlace = s.onsiteLimitAt;
    terrains = String(s.courts);
    dureeMatch = String(s.matchMinutes);
    // Sans catégorie réglée, on propose celle qui porte le nom de la soirée, si elle existe.
    const suggeree = categories.find((c) => /blackminton/i.test(c.name))?.id;
    categorie = String(s.revenueCategoryId ?? suggeree ?? '');
    especes = String(s.cashPaymentMethodId ?? paymentMethods.find((m) => m.kind === 'cash')?.id ?? '');
    sumup = String(s.cardPaymentMethodId ?? paymentMethods.find((m) => m.kind === 'card')?.id ?? '');
    reglement = s.rulesHtml ? htmlVersTexte(s.rulesHtml) : '';
    errorMsg = '';
    groupe = g;
    ouvert = true;
  }

  const cents = (euros: number) => Math.round(euros * 100);
  const moyens = (kind: string) => paymentMethods.filter((m) => m.kind === kind).map((m) => ({ value: String(m.id), label: m.name }));

  function changements(g: SettingsGroup): Record<string, unknown> {
    switch (g) {
      case 'prices':
        return { freePlayPriceCents: cents(prixLibre), tournamentPriceCents: cents(prixTournoi), bothPriceCents: cents(prixDeux) };
      case 'schedule':
        return { freePlayStartsAt: libreDebut, freePlayEndsAt: libreFin, tournamentStartsAt: tournoiDebut, tournamentEndsAt: tournoiFin, finalsAt: finales || null };
      case 'registrations':
        return { registrationOpensAt: ouverture || null, registrationClosesAt: cloture || null, contactEmail: contact.trim() || null };
      case 'tournament':
        return { onsiteLimitAt: limiteSurPlace, courts: Number(terrains), matchMinutes: Number(dureeMatch) };
      case 'accounting':
        return { revenueCategoryId: categorie ? Number(categorie) : null, cashPaymentMethodId: especes ? Number(especes) : null, cardPaymentMethodId: sumup ? Number(sumup) : null };
      case 'rules':
        return { rulesHtml: texteVersHtml(reglement) };
    }
  }

  async function enregistrer(event: Event) {
    event.preventDefault();
    if (!groupe) return;
    busy = true;
    errorMsg = '';
    try {
      reglages = await saveEveningSettings(endpoint, eventId, changements(groupe));
      ouvert = false;
    } catch (error) {
      // Le tiroir couvre la page : le refus reste dans le formulaire.
      errorMsg = error instanceof Error ? error.message : "L'enregistrement a échoué.";
    } finally {
      busy = false;
    }
  }
</script>

<div class="mb-3 flex items-center gap-2">
  <Badge variant={etat.variant}>{etat.label}</Badge>
</div>

<ListView items={lignes}>
  {#snippet listRow(ligne)}
    <ListRow
      item={ligne}
      title={ligne.title}
      subtitle={ligne.subtitle}
      onclick={canWrite && (ligne.group !== 'accounting' || canReadAccounting) ? () => ouvrir(ligne.group) : undefined}
    />
  {/snippet}
</ListView>

<FormSheet
  bind:open={ouvert}
  title={groupe ? titres[groupe] : 'Réglages'}
  icon={Settings2}
  error={errorMsg}
  isSubmitting={busy}
  submitLabel="Enregistrer"
  submittingLabel="Enregistrement…"
  onSubmit={enregistrer}
>
  {#if groupe === 'prices'}
    <FormField id="bm-prix-libre" label="Jeu libre"><AmountInput id="bm-prix-libre" bind:value={prixLibre} /></FormField>
    <FormField id="bm-prix-tournoi" label="Tournoi"><AmountInput id="bm-prix-tournoi" bind:value={prixTournoi} /></FormField>
    <FormField id="bm-prix-deux" label="Les deux" hint="Un changement de prix ne touche pas les paiements déjà enregistrés.">
      <AmountInput id="bm-prix-deux" bind:value={prixDeux} />
    </FormField>
  {:else if groupe === 'schedule'}
    <FormField id="bm-libre-debut" label="Début du jeu libre"><DateTimeField id="bm-libre-debut" label="Début du jeu libre" type="time" bind:value={libreDebut} /></FormField>
    <FormField id="bm-libre-fin" label="Fin du jeu libre"><DateTimeField id="bm-libre-fin" label="Fin du jeu libre" type="time" bind:value={libreFin} /></FormField>
    <FormField id="bm-tournoi-debut" label="Début du tournoi"><DateTimeField id="bm-tournoi-debut" label="Début du tournoi" type="time" bind:value={tournoiDebut} /></FormField>
    <FormField id="bm-tournoi-fin" label="Fin du tournoi"><DateTimeField id="bm-tournoi-fin" label="Fin du tournoi" type="time" bind:value={tournoiFin} /></FormField>
    <FormField id="bm-finales" label="Début des finales" hint="Vide : 20 min avant la fin du tournoi. Plus aucun match de poule ne commence une durée de match avant.">
      <DateTimeField id="bm-finales" label="Début des finales" type="time" bind:value={finales} />
    </FormField>
  {:else if groupe === 'registrations'}
    <FormField id="bm-ouverture" label="Ouverture" hint="Vide : les inscriptions en ligne ne sont pas ouvertes.">
      <DateTimeField id="bm-ouverture" label="Ouverture" type="datetime-local" bind:value={ouverture} />
    </FormField>
    <FormField id="bm-cloture" label="Clôture" hint="Vide : la veille de la soirée à 23 h 59. Ensuite, seuls les organisateurs modifient.">
      <DateTimeField id="bm-cloture" label="Clôture" type="datetime-local" bind:value={cloture} min={ouverture || undefined} />
    </FormField>
    <FormField id="bm-contact" label="Adresse de l'organisateur">
      <Input id="bm-contact" type="email" bind:value={contact} />
    </FormField>
  {:else if groupe === 'tournament'}
    <FormField id="bm-limite" label="Limite des inscriptions sur place" hint="Les organisateurs inscrivent les arrivants jusqu'à cette heure, puis forment les équipes.">
      <DateTimeField id="bm-limite" label="Limite des inscriptions sur place" type="time" bind:value={limiteSurPlace} />
    </FormField>
    <FormField id="bm-terrains" label="Terrains"><Input id="bm-terrains" type="number" min="1" max="30" bind:value={terrains} /></FormField>
    <FormField id="bm-duree" label="Durée d'un match (min)" hint="Changement de terrain compris : c'est elle qui fixe le format du tournoi.">
      <Input id="bm-duree" type="number" min="5" max="60" bind:value={dureeMatch} />
    </FormField>
  {:else if groupe === 'accounting'}
    <FormField id="bm-categorie" label="Catégorie de recette" hint="Les recettes de la soirée y sont passées à sa clôture, une par mode de paiement.">
      <ChoiceField
        id="bm-categorie"
        label="Catégorie de recette"
        bind:value={categorie}
        options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
      />
    </FormField>
    <FormField id="bm-especes" label="Espèces encaissées sur">
      <ChoiceField id="bm-especes" label="Espèces" bind:value={especes} options={moyens('cash')} />
    </FormField>
    <FormField id="bm-sumup" label="Paiements SumUp encaissés sur">
      <ChoiceField id="bm-sumup" label="SumUp" bind:value={sumup} options={moyens('card')} />
    </FormField>
  {:else if groupe === 'rules'}
    <FormField id="bm-reglement" label="Conditions d'inscription et règlement" hint="Tarifs payables sur place, annulation, déroulé et règles du tournoi. Une ligne vide sépare deux paragraphes.">
      <Textarea id="bm-reglement" rows={12} bind:value={reglement} />
    </FormField>
  {/if}
</FormSheet>
