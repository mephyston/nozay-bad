<script lang="ts">
  import { Button, annoncer, annoncerEtRecharger } from '@nba/ui';

  /**
   * Le geste qui remplace la recherche de bénévole par SMS.
   *
   * Rendu seulement aux détenteurs de clé — mais ce n'est qu'un confort d'affichage :
   * le refus qui compte est celui du serveur, qui vérifie la licence de la session contre
   * la liste des bénévoles. Un navigateur qui forgerait la requête se ferait refuser.
   *
   * Comme l'îlot d'inscription, il ignore l'identité : la page qui le porte la tient.
   */
  let {
    sessionId,
    /** Nom du bénévole en place, ou `null` si la séance cherche encore preneur. */
    openerName = null,
    /** Suis-je celui qui la tient ? Décide entre s'engager et se rétracter. */
    iAmOpener = false,
    /** Le seuil est atteint et personne ne s'est déclaré : l'appel est pressant. */
    needsOpener = false,
    endpoint = ''
  } = $props<{
    sessionId: number;
    openerName?: string | null;
    iAmOpener?: boolean;
    needsOpener?: boolean;
    endpoint?: string;
  }>();

  let busy = $state(false);
  let errorMsg = $state('');
  /**
   * Confirmation posée dans le composant, et non par `uiConfirm` : l'espace adhérent ne
   * monte pas `GlobalConfirm`, l'hôte qui répond à ce store. La promesse rendue par
   * `uiConfirm` n'y était donc jamais résolue, et le bouton « Je ne peux plus ouvrir »
   * restait sans effet — sans dialogue, sans requête, et sans même une erreur à lire.
   * Même parade que `MemberPhotoField`, pour la même raison.
   */
  let confirmingRelease = $state(false);

  async function send(action: 'claim' | 'release') {
    busy = true;
    errorMsg = '';

    try {
      const response = await fetch(endpoint || '', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, sessionId })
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

      // Rechargement : l'état de la séance a changé pour tout le monde, pas seulement
      // pour le bouton. La bannière le confirme ensuite.
      annoncerEtRecharger(
        action === 'claim'
          ? { ton: 'succes', titre: 'Merci, vous ouvrez cette séance', texte: 'Votre nom apparaît désormais sur la séance.' }
          : { ton: 'succes', titre: 'Séance libérée', texte: "Elle repart à la recherche d'un bénévole." }
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "L'opération a échoué.";
      if (!annoncer({ ton: 'erreur', titre: 'Action impossible', texte: message })) errorMsg = message;
      busy = false;
      confirmingRelease = false;
    }
  }
</script>

<div class="mt-2">
  {#if iAmOpener}
    <div class="flex flex-wrap items-center justify-between gap-2">
      <p class="text-sm font-medium text-primary">C'est vous qui ouvrez cette séance.</p>
      {#if !confirmingRelease}
        <Button
          variant="outline"
          onclick={() => (confirmingRelease = true)}
          disabled={busy}
          class="min-h-[44px]"
        >
          {busy ? 'Un instant…' : 'Je ne peux plus ouvrir'}
        </Button>
      {/if}
    </div>

    {#if confirmingRelease}
      <div class="mt-2 flex flex-wrap items-center gap-2">
        <p class="text-sm text-muted-foreground">
          Des adhérents comptent sur vous. La séance repartira à la recherche d’un bénévole.
        </p>
        <Button
          variant="destructive"
          onclick={() => send('release')}
          disabled={busy}
          class="min-h-[44px]"
        >
          {busy ? 'Un instant…' : 'Je ne peux plus'}
        </Button>
        <Button
          variant="ghost"
          onclick={() => (confirmingRelease = false)}
          disabled={busy}
          class="min-h-[44px]"
        >
          Annuler
        </Button>
      </div>
    {/if}
  {:else if openerName}
    <p class="text-sm text-muted-foreground">{openerName} ouvre cette séance.</p>
  {:else}
    <div class="flex flex-wrap items-center justify-between gap-2">
      <p class="text-sm text-muted-foreground">
        {needsOpener
          ? 'Assez de joueurs, mais personne pour ouvrir.'
          : 'On cherche toujours un bénévole pour ouvrir.'}
      </p>
      <Button onclick={() => send('claim')} disabled={busy} class="min-h-[44px] font-bold">
        {busy ? 'Un instant…' : "J'ouvre ce créneau"}
      </Button>
    </div>
  {/if}

  {#if errorMsg}
    <p class="mt-2 text-xs font-medium text-destructive" role="alert">{errorMsg}</p>
  {/if}
</div>
