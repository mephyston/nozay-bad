<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Skeleton, Button, Card } from '@nba/ui';

  /**
   * La mécanique de chargement d'un écran monté dans le navigateur.
   *
   * Monté en `client:load` et non `client:only`, pour une raison qui a coûté une panne :
   * le routeur d'Astro **ne sait pas naviguer vers une page dont le contenu est
   * `client:only`**. Le clic dans la barre latérale n'aboutissait pas, l'URL ne bougeait
   * pas, et rien n'était journalisé côté serveur — la page se chargeait pourtant très
   * bien quand on l'ouvrait directement.
   *
   * `client:load` ne coûte presque rien ici : au rendu serveur, les données ne sont pas
   * encore là, donc c'est le **squelette** qui est produit — une vingtaine de balises —
   * et jamais le composant métier. Tout le gain de la coquille est conservé.
   *
   * Six écrans de la rubrique « site web » suivent le même cycle — demander ses données
   * au relais, patienter, afficher, ou proposer de réessayer. Écrite six fois, cette
   * mécanique aurait divergé six fois : c'est le délai avant squelette qui aurait fini
   * par varier d'un écran à l'autre, ou la gestion d'erreur qui aurait manqué à l'un
   * d'eux.
   *
   * Le squelette **réserve la place** du contenu à venir : sans lui, la page sauterait à
   * l'arrivée des données, ce qui se ressent plus mal qu'une attente.
   *
   * Il s'affiche **tout de suite**, et pour une durée minimale. La première version
   * attendait 150 ms avant de le montrer, pour ne pas le faire clignoter sur un
   * chargement rapide — mais les relais répondent en 2 à 4 ms, si bien qu'il ne
   * s'affichait jamais : la protection contre le clignotement revenait à supprimer le
   * retour visuel. La durée minimale règle le même problème dans l'autre sens — une fois
   * apparu, il reste assez longtemps pour être vu.
   *
   * Le prix est assumé : un écran ne peut plus s'afficher plus vite que ce minimum.
   */
  const { domaine = 'cms', ecran, variante = 'liste', parametres, onDonnees, pret, attente }: {
    /**
     * Domaine dont relève l'écran, et donc relais auquel s'adresser.
     *
     * Les relais suivent les domaines, pas les rubriques du menu : « Site web » réunit
     * dans la barre latérale des écrans du CMS, des séances et de l'agenda, qui n'ont ni
     * les mêmes permissions ni le même modèle.
     */
    domaine?:
      | 'cms'
      | 'schedules'
      | 'events'
      | 'club'
      | 'notifications'
      | 'members'
      | 'accounting'
      | 'dashboard'
      | 'expenses'
      | 'iam'
      | 'shop'
      | 'buvette'
      | 'teams';
    /** Nom de l'écran auprès du relais `/admin/api/<domaine>/[screen]`. */
    ecran: string;
    /** Forme du squelette, à l'image du contenu attendu. */
    variante?: 'liste' | 'formulaire' | 'grille';
    /**
     * Ce qu'on montre pendant le chargement, à la place du squelette.
     *
     * Pour un appelant dont le contenu est **porté hors de la page** — un tiroir : le
     * squelette s'y afficherait au milieu de l'écran d'accueil, avant même que la
     * feuille n'existe, et l'appui sur une rangée semblerait avoir ouvert autre chose.
     */
    attente?: Snippet;
    /**
     * Paramètres à transmettre au relais.
     *
     * Omis, ce sont ceux de l'URL courante — lue **dans le navigateur**, au moment de la
     * requête. C'est ce qui permet à une page figée de porter des filtres : construite une
     * fois, elle n'a pas de chaîne de requête à passer, et seul le client sait laquelle
     * l'utilisateur regarde.
     *
     * Une page rendue par le serveur peut encore les passer explicitement ; c'est
     * équivalent, et ça évite un aller-retour dans le code pour comprendre d'où ils
     * viennent.
     */
    parametres?: Record<string, string | number>;
    /**
     * Appelé à l'arrivée des données, pour ce qui vit hors du gabarit — le titre du
     * document, par exemple, qui dépend ici de ce qu'on édite.
     */
    onDonnees?: (donnees: Record<string, any>) => void;
    /** Rendu une fois les données là. */
    pret: Snippet<[Record<string, any>]>;
  } = $props();

  let etat = $state<'chargement' | 'pret' | 'erreur'>('chargement');
  /*
    Vrai dès le départ : le squelette est rendu **par le serveur**, donc visible avant même
    que l'îlot ne s'hydrate. Initialisé à faux, il y avait un battement pendant lequel la
    page ne montrait rien — précisément ce qu'il est censé éviter.
  */
  let squelette = $state(true);
  let donnees = $state<Record<string, any> | null>(null);
  /*
    Un écran que le relais dit introuvable (404) — fonctionnalité éteinte par le club, en
    général — ne reviendra pas en réessayant : on affiche son message, sans bouton.
  */
  let absent = $state<string | null>(null);

  /** Durée minimale d'affichage du squelette, une fois montré. */
  const MINIMUM_MS = 300;

  async function charger() {
    etat = 'chargement';
    squelette = true;
    const debut = Date.now();

    let suite: 'pret' | 'erreur' = 'pret';
    absent = null;
    try {
      const recherche = parametres
        ? `?${new URLSearchParams(Object.entries(parametres).map(([c, v]) => [c, String(v)]))}`
        : window.location.search;
      let res: Response;
      try {
        res = await fetch(`/admin/api/${domaine}/${ecran}${recherche}`);
      } catch (erreur) {
        // Un appel qui lève, réseau présent : Access renvoie ailleurs (session expirée). Une
        // vraie navigation repasse par Access, qui renouvelle sans code tant que la session
        // globale vaut ; /reconnexion, qui efface tout, reste le recours manuel.
        if (await versReconnexion(`/admin/api/${domaine}/${ecran}${recherche}`)) return;
        throw erreur;
      }
      // Jeton Access périmé : le middleware a effacé le cookie (lib/access-reauth.ts). Seule
      // une vraie navigation repasse par Access, une navigation douce n'y suffirait pas.
      if (res.status === 401 && (await res.clone().json().catch(() => null))?.reauth) {
        window.location.reload();
        return;
      }
      // 404 : écran inconnu ; 400 : refus du relais, écrit pour être lu (« Aucune soirée à venir… »).
      // L'un comme l'autre, « Réessayer » n'y changerait rien.
      if (res.status === 404 || res.status === 400) {
        const corps = await res.json().catch(() => null);
        absent = corps?.error || (res.status === 404 ? 'Cet écran n’existe pas.' : 'Cet écran ne peut pas s’afficher.');
      }
      // Un droit manquant n'est pas une panne : « Réessayer » n'y changerait rien.
      if (res.status === 403) absent = 'Vous n’avez pas accès à cet écran. Demandez le droit à un administrateur.';
      if (!res.ok) throw new Error(String(res.status));
      donnees = (await res.json()).data;
    } catch {
      suite = 'erreur';
    }

    // Le basculement attend la fin du minimum : sans cela le contenu s'afficherait
    // par-dessus un squelette encore visible.
    const reste = MINIMUM_MS - (Date.now() - debut);
    if (reste > 0) await new Promise((r) => setTimeout(r, reste));

    squelette = false;
    etat = suite;
    if (suite === 'pret' && donnees) onDonnees?.(donnees);
  }

  $effect(() => {
    charger();
  });

  /**
   * Recharge la page, mais seulement si c'est bien Cloudflare Access qui renvoie
   * ailleurs. Un appel qui lève peut aussi venir d'un réseau instable ou d'un déploiement en
   * cours : déconnecter alors quelqu'un de bien connecté serait une erreur. On rejoue donc
   * l'appel sans suivre les redirections ; les routes /admin/api ne redirigent jamais
   * d'elles-mêmes (elles répondent en JSON), une redirection ne peut venir que d'Access.
   * Une seule reconnexion automatique par période de deux minutes.
   */
  async function versReconnexion(url: string): Promise<boolean> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    const sonde = await fetch(url, { redirect: 'manual' }).catch(() => null);
    if (sonde?.type !== 'opaqueredirect') return false;
    const CLE = 'nba:reconnexion-auto';
    try {
      const derniere = Number(sessionStorage.getItem(CLE) ?? 0);
      if (Date.now() - derniere < 2 * 60 * 1000) return false;
      sessionStorage.setItem(CLE, String(Date.now()));
    } catch {
      return false;
    }
    window.location.reload();
    return true;
  }
</script>

{#if etat === 'pret' && donnees}
  {@render pret(donnees)}
{:else if etat === 'erreur'}
  <Card.Root>
    <Card.Content class="flex flex-col items-start gap-3 p-6">
      {#if absent}
        <p class="text-sm text-muted-foreground">{absent}</p>
      {:else}
        <p class="text-sm text-destructive">Impossible de charger cet écran.</p>
        <Button variant="outline" onclick={charger}>Réessayer</Button>
        <!-- Navigation dure : la page de reconnexion efface les cookies Cloudflare Access. -->
        <a href="/reconnexion?depuis=ecran" class="text-sm text-muted-foreground underline underline-offset-4">Toujours bloqué ? Se reconnecter</a>
      {/if}
    </Card.Content>
  </Card.Root>
{:else if attente}
  {@render attente()}
{:else}
  <div aria-busy="true" aria-live="polite" class:invisible={!squelette}>
    <span class="sr-only">Chargement…</span>

    {#if variante === 'formulaire'}
      <Card.Root>
        <Card.Content class="space-y-5 p-6">
          {#each [30, 45, 35, 50] as largeur}
            <div class="space-y-2">
              <Skeleton class="h-3" style={`width: ${largeur}%`} />
              <Skeleton class="h-9 w-full" />
            </div>
          {/each}
          <Skeleton class="h-9 w-36" />
        </Card.Content>
      </Card.Root>
    {:else if variante === 'grille'}
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {#each Array(8) as _}
          <Skeleton class="aspect-square w-full" />
        {/each}
      </div>
    {:else}
      <div class="flex flex-wrap items-center justify-between gap-3">
        <Skeleton class="h-9 w-64" />
        <Skeleton class="h-9 w-40" />
      </div>
      <Card.Root class="mt-4">
        <Card.Content class="space-y-3 p-6">
          {#each [70, 55, 80, 45, 65, 60] as largeur}
            <div class="flex items-center gap-3">
              <Skeleton class="h-9 w-9 shrink-0" />
              <Skeleton class="h-4" style={`width: ${largeur}%`} />
            </div>
          {/each}
        </Card.Content>
      </Card.Root>
    {/if}
  </div>
{/if}
