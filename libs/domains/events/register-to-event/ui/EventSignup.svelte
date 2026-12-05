<script lang="ts">
  import { Button, ChoiceField, FormField, FormSheet, annoncer, annoncerEtRecharger } from '@nba/ui';
  import { MAX_GUESTS } from '../../shared/event';

  /**
   * Bouton d'inscription d'un adhérent à un événement.
   *
   * Volontairement ignorant de l'endroit où il est posé : il reçoit l'identifiant de
   * l'événement et l'état courant, il rend compte à la page qui le porte. C'est cette
   * page — l'agenda de l'espace adhérent, ou une actualité qui annonce l'événement —
   * qui détient la session et impose l'identité de l'inscrit. L'îlot n'en connaît rien,
   * et ne pourrait donc pas inscrire quelqu'un d'autre même si on le lui demandait.
   */
  let {
    eventId,
    /** Accompagnants annoncés, ou `null` si l'adhérent n'est pas inscrit. */
    myGuests = null,
    /** Faux quand les inscriptions sont closes : l'encart informe au lieu d'agir. */
    open = true,
    endpoint = '',
    titre = 'Inscription',
    sousTitre = '',
    compact = false
  } = $props<{
    eventId: number;
    myGuests?: number | null;
    open?: boolean;
    /** Page à qui poster. Vide = la page courante, cas de l'agenda. */
    endpoint?: string;
    /** De quel rendez-vous parle le tiroir : sans lui, la feuille s'ouvre sur « Inscription » et rien d'autre. */
    titre?: string;
    sousTitre?: string;
    /**
     * Sur la ligne d'actions du calendrier : un bouton à la largeur de son texte, qui dit
     * l'état (« Inscrit ✓ · +2 ») au lieu d'une phrase en dessous.
     */
    compact?: boolean;
  }>();

  const registered = $derived(myGuests !== null);

  let busy = $state(false);
  let errorMsg = $state('');

  const GUEST_CHOICES = Array.from({ length: MAX_GUESTS + 1 }, (_, index) => index);

  function guestLabel(count: number): string {
    if (count === 0) return 'Je viens seul·e';
    return `Accompagné·e de ${count} personne${count > 1 ? 's' : ''}`;
  }

  /* `ChoiceField` parle en chaînes ; le nombre d'accompagnants reste un nombre. */
  const optionsDAccompagnants = GUEST_CHOICES.map((count) => ({
    value: String(count),
    label: guestLabel(count)
  }));
  let accompagnants = $state('0');

  /**
   * L'inscription se prend **dans un tiroir**, comme celles du jeu libre et de l'indiv.
   *
   * Elle était dépliée sous chaque rendez-vous : une liste déroulante et deux boutons
   * sur chacune des lignes de l'agenda, qui se lisait donc à travers les formulaires de
   * tout le monde. La ligne ne porte plus qu'une commande, et dit ce qu'elle fera.
   */
  let ouvert = $state(false);

  /* Rouvrir après un abandon repart de l'état enregistré, non de la saisie abandonnée. */
  function ouvrir() {
    accompagnants = String(myGuests ?? 0);
    errorMsg = '';
    ouvert = true;
  }

  async function send(action: 'register' | 'unregister') {
    busy = true;
    errorMsg = '';

    try {
      const response = await fetch(endpoint || '', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, eventId, guests: Number(accompagnants) })
      });

      if (!response.ok) {
        let message = "L'opération a échoué.";
        try {
          const payload = (await response.json()) as { error?: string };
          if (payload.error) message = payload.error;
        } catch {
          /* message générique */
        }
        throw new Error(message);
      }

      // Rechargement plutôt qu'une mise à jour locale : les compteurs affichés à côté
      // ont bougé pour tout le monde, et rien ne garantit qu'ils n'aient bougé que de
      // notre fait pendant que la page était ouverte. La bannière le confirme ensuite.
      const n = Number(accompagnants);
      annoncerEtRecharger(
        action === 'unregister'
          ? { ton: 'succes', titre: 'Désinscription enregistrée', texte: 'Votre place et celles de vos accompagnants sont rendues au groupe.' }
          : {
              ton: 'succes',
              titre: registered ? 'Inscription mise à jour' : 'Inscription enregistrée',
              texte: `${titre}${n > 0 ? ` — avec ${n} accompagnant${n > 1 ? 's' : ''}` : ''}.`
            }
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "L'opération a échoué.";
      // Tiroir ouvert : le refus s'y lit, à côté du formulaire. Fermé : la bannière.
      if (ouvert || !annoncer({ ton: 'erreur', titre: 'Action impossible', texte: message })) errorMsg = message;
      busy = false;
    }
  }
</script>

{#if compact}
  {#if open}
    <!--
      Au téléphone, le bouton prend toute la largeur que lui laisse la pastille « qui
      vient » : une cible pleine largeur au doigt, sur la même ligne. À l'ordinateur, la
      largeur de son texte.
    -->
    <Button onclick={ouvrir} disabled={busy} variant={registered ? 'outline' : 'default'} class="flex-1 font-bold sm:flex-none">
      {registered ? `Inscrit ✓${myGuests > 0 ? ` · +${myGuests}` : ''}` : "Je m'inscris"}
    </Button>
  {:else}
    <span class="text-sm text-muted-foreground">{registered ? 'Inscrit ✓ · inscriptions closes' : 'Inscriptions closes'}</span>
  {/if}
  {#if errorMsg && !ouvert}
    <p class="w-full text-xs font-medium text-destructive" role="alert">{errorMsg}</p>
  {/if}
{:else if !open || (errorMsg && !ouvert)}
  <!--
    L'encart gris dit un **état** : les inscriptions sont closes. Une commande posée
    dedans se lit comme une étiquette de plus.

    Le nombre de personnes attendues n'y figure plus : le bouton « Voir qui vient (N) »
    d'`EventAttendees`, posé juste en dessous, le dit déjà — les deux faisaient doublon.
  -->
  <div class="rounded-lg border border-border bg-muted/30 p-3">
    {#if !open}
      <p class="text-sm text-muted-foreground">
        {registered
          ? 'Les inscriptions sont closes. Vous êtes inscrit·e.'
          : 'Les inscriptions sont closes.'}
      </p>
    {/if}

    {#if errorMsg && !ouvert}
      <p class:mt-2={!open} class="text-xs font-medium text-destructive" role="alert">{errorMsg}</p>
    {/if}
  </div>
{/if}

{#if open && !compact}
  <div class="mt-2">
    <!-- Une seule commande sur la ligne, et elle dit où elle mène. -->
    <Button onclick={ouvrir} disabled={busy} class="min-h-[44px] w-full font-bold sm:w-auto">
      {registered ? 'Gérer mon inscription' : "Je m'inscris"}
    </Button>

    {#if registered}
      <p class="mt-2 text-xs text-muted-foreground">
        Vous êtes inscrit·e{myGuests > 0
          ? ` avec ${myGuests} accompagnant${myGuests > 1 ? 's' : ''}`
          : ''}.
      </p>
    {/if}
  </div>
{/if}

<!--
  Les deux ronds de la barre : la croix à gauche, la validation à droite. « Me
  désinscrire » ne peut donc pas vivre dans le pied, que les ronds remplacent sous
  768 px : il est posé en fin de formulaire, nommé, là où on le lit après avoir vu ce
  qu'on s'apprête à changer.
-->
<FormSheet
  bind:open={ouvert}
  title={titre}
  description={sousTitre || undefined}
  error={errorMsg || null}
  isSubmitting={busy}
  submitLabel={registered ? 'Mettre à jour' : "Je m'inscris"}
  submittingLabel="Un instant…"
  onSubmit={(e) => {
    e.preventDefault();
    void send('register');
  }}
>
  <FormField id={`guests-${eventId}`} label="Venez-vous accompagné·e ?">
    <ChoiceField
      id={`guests-${eventId}`}
      label="Venez-vous accompagné·e ?"
      options={optionsDAccompagnants}
      bind:value={accompagnants}
    />
  </FormField>

  {#if registered}
    <div class="border-t border-border pt-4">
      <Button
        type="button"
        variant="outline"
        onclick={() => send('unregister')}
        disabled={busy}
        class="min-h-[44px] w-full"
      >
        {busy ? 'Un instant…' : 'Me désinscrire'}
      </Button>
      <p class="mt-2 text-xs text-muted-foreground">
        Votre place et celles de vos accompagnants sont rendues au groupe.
      </p>
    </div>
  {/if}
</FormSheet>
