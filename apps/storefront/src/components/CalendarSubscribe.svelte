<script lang="ts">
  import { untrack } from 'svelte';
  import { CalendarPlus } from '@lucide/svelte';
  import DiscoveryBubble from './DiscoveryBubble.svelte';
  import { Sheet } from '@nba/ui';
  import { androidBrowserLink, calendarMailLink, isAndroid, type CalendarLinks } from '../lib/calendar-feed';

  /**
   * L'abonnement du profil actif à son agenda.
   *
   * L'état n'est lu qu'à l'ouverture : la page Calendrier n'a pas à payer une lecture de
   * base à chaque affichage pour un bouton qu'on n'utilise qu'une fois. L'adresse ne se
   * montre qu'à sa création — seule son empreinte est gardée —, d'où « Remplacer » plutôt
   * que « Revoir » quand elle existe déjà.
   */
  interface Props {
    firstName: string;
    /**
     * Le profil actif est-il celui du titulaire du compte ? Oui : l'écran parle à la première
     * personne (« mon agenda »). Non — un enfant rattaché au compte de son parent — : il
     * nomme l'enfant (« l'agenda de Léo »).
     */
    owner?: boolean;
  }

  let { firstName, owner = true }: Props = $props();
  const titreSynchro = $derived(owner ? 'Mon agenda est synchronisé' : `L'agenda de ${firstName} est synchronisé`);
  const titreAbonner = $derived(owner ? 'Mon agenda dans mon calendrier' : `L'agenda de ${firstName} dans mon calendrier`);
  const chapo = $derived(
    owner
      ? 'Mes rendez-vous, rencontres et séances de jeu libre dans mon calendrier, toujours à jour.'
      : `Les rendez-vous, rencontres et séances de jeu libre de ${firstName} dans mon calendrier, toujours à jour.`
  );

  const ENDPOINT = '/api/agenda/abonnement';

  let open = $state(false);
  let loading = $state(false);
  let error = $state('');
  let subscribed = $state<boolean | null>(null);
  let links = $state<CalendarLinks | null>(null);
  let confirming = $state<'replace' | 'stop' | null>(null);
  let copied = $state(false);
  /**
   * Le bouton n'a jamais été ouvert sur cet appareil : il s'éclaire, comme l'avatar du compte à
   * la première visite. Même clé que la bulle de la barre du bas : l'ouvrir range les deux.
   */
  const DISCOVERY_KEY = 'nba:calendar-feed-hint:v1';
  let fresh = $state(false);
  /** Une bulle à la fois : celle-ci attend que la bulle du compte ait été vue. */
  let accountSeen = $state(false);
  $effect(() => {
    const read = () => {
      try {
        fresh = localStorage.getItem(DISCOVERY_KEY) !== '1';
        accountSeen = localStorage.getItem('nba:account-hint:v1') === '1';
      } catch {
        fresh = false;
      }
    };
    read();
    window.addEventListener('nba:hint-dismissed', read);
    return () => window.removeEventListener('nba:hint-dismissed', read);
  });
  // Lu à l'ouverture, jamais au rendu serveur : le tiroir n'existe qu'au navigateur.
  let android = $state(false);

  async function call(method: string): Promise<any> {
    loading = true;
    error = '';
    try {
      const res = await fetch(ENDPOINT, { method, headers: { 'Content-Type': 'application/json' } });
      const json = (await res.json()) as any;
      if (!res.ok || !json.ok) throw new Error(json.error || 'Abonnement indisponible.');
      return json;
    } catch (e) {
      error = e instanceof Error ? e.message : 'Abonnement indisponible.';
      return null;
    } finally {
      loading = false;
    }
  }

  async function load() {
    const json = await call('GET');
    if (json) subscribed = json.subscribed;
  }

  function onOpenChange(next: boolean) {
    open = next;
    if (!next) {
      // L'adresse secrète ne reste pas à l'écran une fois le tiroir refermé.
      links = null;
      confirming = null;
      copied = false;
      subscribed = null;
      error = '';
    } else {
      forgetDiscovery();
      android = typeof navigator !== 'undefined' && isAndroid(navigator.userAgent);
      void load();
    }
  }

  // Arrivée depuis la bulle de nouveauté (`/agenda?abonnement`) : la feuille s'ouvre d'elle-même.
  $effect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('abonnement')) return;
    url.searchParams.delete('abonnement');
    history.replaceState(history.state, '', url);
    untrack(() => onOpenChange(true));
  });

  /** La découverte est faite : ni l'éclairage ni les bulles (ici et dans la barre du bas) ne reviennent. */
  function forgetDiscovery() {
    fresh = false;
    try {
      localStorage.setItem(DISCOVERY_KEY, '1');
    } catch {}
    // La bulle suivante (l'onglet Interclubs) attendait celle-ci.
    window.dispatchEvent(new Event('nba:hint-dismissed'));
  }

  async function create() {
    const json = await call('POST');
    if (json) {
      links = json.links;
      subscribed = true;
      confirming = null;
    }
  }

  async function stop() {
    const json = await call('DELETE');
    if (json) {
      links = null;
      subscribed = false;
      confirming = null;
    }
  }

  async function copy() {
    if (!links) return;
    try {
      await navigator.clipboard.writeText(links.feed);
      copied = true;
    } catch {
      error = "La copie a échoué : sélectionnez l'adresse à la main.";
    }
  }

  // Le panneau a l'orange de la bannière, et ses boutons celui de la bannière : à la largeur
  // de leur texte, rangés et centrés sur une ligne (`rangee`), qui passe à la suivante faute de place.
  const button = 'inline-flex min-h-[44px] items-center justify-center rounded-full px-4 text-sm font-bold shadow-sm disabled:opacity-50';
  const primary = `${button} bg-primary-foreground text-primary`;
  const secondary = primary;
  const rangee = 'flex flex-wrap justify-center gap-2';
</script>

<!-- Une simple icône à côté du titre : son nom passe par aria-label, et par title au survol. -->
<span class="relative inline-flex">
  <button
    type="button"
    class={`relative inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 ${fresh ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : ''}`}
    aria-label="S'abonner depuis mon agenda"
    title="S'abonner depuis mon agenda"
    data-testid="calendar-subscribe"
    onclick={() => onOpenChange(true)}
  >
    <CalendarPlus class="size-5" aria-hidden="true" />
    {#if fresh}
      <span class="pointer-events-none absolute -right-0.5 -top-0.5 flex size-2.5" aria-hidden="true">
        <span class="absolute inline-flex size-full rounded-full bg-primary opacity-75 motion-safe:animate-ping"></span>
        <span class="relative inline-flex size-2.5 rounded-full bg-primary"></span>
      </span>
    {/if}
  </button>
  {#if fresh && accountSeen && !open}
    <!-- La même bulle que celle du compte : elle pointe l'icône, une fois par appareil. -->
    <DiscoveryBubble
      testid="calendar-subscribe-hint"
      class="absolute left-0 top-full mt-2 w-64"
      arrowStyle="left: 1rem"
      title="Votre agenda, dans votre téléphone"
      text="Ajoutez les rendez-vous du club et vos rencontres à Google Agenda, Apple Calendrier ou Outlook : ils suivront les changements."
      primary={{ label: 'Découvrir', onclick: () => onOpenChange(true) }}
      secondary={{ label: 'Plus tard', onclick: forgetDiscovery }}
    />
  {/if}
</span>

<Sheet.Root {open} {onOpenChange}>
  <!--
    Les marges vivent sur un conteneur intérieur : pour un tiroir du bas, `Sheet.Content` pose en
    style en ligne `padding-top: 0` et `padding-bottom: env(safe-area-inset-bottom)`, qui
    écrasent toute classe `p-*` posée ici. Le contenu touchait le haut et le bas de l'écran.
  -->
  <Sheet.Content side="bottom" class="max-h-[90dvh] gap-0 overflow-y-auto rounded-t-[1.25rem] border-0 bg-primary p-0 text-primary-foreground md:rounded-none" data-testid="calendar-sheet">
    <div class="space-y-4 px-4 pt-6 pb-[max(1.5rem,calc(env(safe-area-inset-bottom)+1rem))] sm:px-6">
    <Sheet.Header class="p-0 pr-10">
      <!-- Abonné, le titre le dit : plus besoin d'une phrase pour l'annoncer en dessous. -->
      <Sheet.Title class="font-bold text-primary-foreground">
        {subscribed === true && !links ? titreSynchro : titreAbonner}
      </Sheet.Title>
      <Sheet.Description class="text-primary-foreground/90">
        {chapo}
      </Sheet.Description>
    </Sheet.Header>

    <div class="space-y-3 text-sm">
      {#if error}
        <p class="rounded-lg border border-primary-foreground/60 bg-black/15 p-3 font-medium" role="alert">{error}</p>
      {/if}

      {#if links && android}
        <!--
          Android : l'application Google Agenda ne sait pas s'abonner à une adresse et intercepte le
          lien ?cid= sans rien en faire ; webcal:// n'y ouvre rien. L'abonnement passe par le site,
          en version ordinateur, puis la synchronisation s'active dans l'application.
        -->
        <p class="font-medium">Votre adresse est prête. Sur Android, l'abonnement se fait une fois, sur le site de Google Agenda :</p>
        <ol class="list-decimal space-y-3 pl-5" data-testid="calendar-android-steps">
          <li class="space-y-2">
            <span>Copiez l'adresse.</span>
            <div class={rangee}><button type="button" class={primary} onclick={copy} data-testid="calendar-copy">
              {copied ? 'Adresse copiée' : "Copier l'adresse"}
            </button></div>
          </li>
          <li class="space-y-2">
            <span>
              Ouvrez la page « Ajouter à partir de l'URL » de Google, collez l'adresse, puis touchez « Ajouter un agenda ».
              Si Google vous renvoie vers l'application ou n'affiche pas ce champ, cochez « Version pour ordinateur » dans le menu ⋮ de Chrome.
            </span>
            <div class={rangee}><a href={androidBrowserLink()} class={secondary} data-testid="calendar-android-google">Ouvrir Google Agenda dans Chrome</a></div>
          </li>
          <li>
            Dans l'application Google Agenda : menu ☰, Paramètres, touchez le nom du nouvel agenda, puis activez « Synchroniser ».
            Sans cela, ses rendez-vous n'apparaissent pas sur le téléphone.
          </li>
        </ol>
        <p class="opacity-90">Plus simple depuis un ordinateur ? Envoyez-vous l'adresse : elle ne sera plus affichée ici.</p>
        <div class={rangee}><a href={calendarMailLink(links.feed, firstName)} class={secondary} data-testid="calendar-mail">M'envoyer l'adresse par e-mail</a></div>
        <p class="break-all rounded-lg bg-black/15 p-3 font-mono text-xs opacity-90" data-testid="calendar-address">{links.feed}</p>
      {:else if links}
        <p class="font-medium">Votre adresse est prête : choisissez votre application.</p>
        <div class={rangee}>
        <a href={links.google} target="_blank" rel="noopener noreferrer" class={primary}>Google Agenda</a>
        <a href={links.webcal} class={secondary}>Apple Calendrier, Outlook</a>
        <button type="button" class={secondary} onclick={copy} data-testid="calendar-copy">
          {copied ? 'Adresse copiée' : "Copier l'adresse"}
        </button>
        </div>
        <p class="break-all rounded-lg bg-black/15 p-3 font-mono text-xs opacity-90" data-testid="calendar-address">{links.feed}</p>
        <p class="opacity-90">Cette adresse ne sera plus affichée.</p>
      {:else if subscribed === false}
        <div class={rangee}><button type="button" class={primary} disabled={loading} onclick={create} data-testid="calendar-create">
          Créer mon adresse d'abonnement
        </button></div>
      {:else if subscribed === true}
        {#if confirming === 'replace'}
          <p class="opacity-90">L'ancienne adresse cessera de fonctionner d'ici une heure : il faudra vous réabonner avec la nouvelle.</p>
          <div class={rangee}>
            <button type="button" class={primary} disabled={loading} onclick={create} data-testid="calendar-confirm-replace">Remplacer l'adresse</button>
            <button type="button" class={secondary} onclick={() => (confirming = null)}>Annuler</button>
          </div>
        {:else if confirming === 'stop'}
          <p class="opacity-90">Le calendrier cessera de se mettre à jour d'ici une heure.</p>
          <div class={rangee}>
            <button type="button" class={primary} disabled={loading} onclick={stop} data-testid="calendar-confirm-stop">Arrêter l'abonnement</button>
            <button type="button" class={secondary} onclick={() => (confirming = null)}>Annuler</button>
          </div>
        {:else}
          <div class={rangee}>
            <button type="button" class={secondary} onclick={() => (confirming = 'replace')} data-testid="calendar-replace">Obtenir une nouvelle adresse</button>
            <button type="button" class={secondary} onclick={() => (confirming = 'stop')} data-testid="calendar-stop">Arrêter l'abonnement</button>
          </div>
        {/if}
      {:else if loading}
        <p class="opacity-90">Chargement…</p>
      {/if}

      {#if subscribed !== null || links}
        <p class="opacity-90">Cette adresse est personnelle : ne la partagez pas.</p>
      {/if}

    </div>
    </div>
  </Sheet.Content>
</Sheet.Root>
