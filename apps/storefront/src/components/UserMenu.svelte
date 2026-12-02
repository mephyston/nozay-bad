<script lang="ts">
  import DiscoveryBubble from './DiscoveryBubble.svelte';
  import { User, IdCard, Wallet, FileText, Bell, Receipt, LogOut, Check, ChevronDown, ChevronRight, ScanLine, X } from '@lucide/svelte';

  interface Member {
    id: number;
    firstName: string;
    lastName: string;
    licence: string;
    expenseAuthorized?: boolean;
  }

  /*
    Le menu du compte : ce qui ne concerne que l'adhérent connecté.

    Il ne portait que l'identité (changer de profil, se déconnecter) et une seule ligne
    « Mon compte » : personne ne devinait que la fiche, la cotisation, l'attestation CSE
    ou les notifications se trouvaient derrière le prénom en haut à droite. Il liste
    donc désormais ces écrans, sous l'identité de la personne active — et le changement
    de profil descend dans sa propre section, en bas. Un lien placé au-dessus du
    sélecteur, sous le nom de qui est connecté, ne peut plus sembler suivre le profil
    qu'on vient de choisir.

    Il s'ouvre comme la cloche et la recherche : un panneau pleine largeur qui descend du
    haut de l'écran, sur un voile sombre — angles du bas arrondis au téléphone, droits à
    l'ordinateur —, aux lignes assez hautes pour être visées au pouce. Trois menus dans
    l'en-tête, une seule façon de s'ouvrir.
  */
  let {
    members = [],
    activeMemberId,
    currentPath = '',
    features = {}
  }: {
    members: Member[];
    activeMemberId: number;
    currentPath?: string;
    /** Fonctionnalités du club ; une clé absente vaut « allumée ». */
    features?: Partial<Record<string, boolean>>;
  } = $props();

  let open = $state(false);
  let busy = $state(false);
  /** Le portrait a répondu 404 : on reste sur les initiales. */
  let photoMissing = $state(false);
  /** Bulle de première visite, montrée une fois par appareil. */
  let hint = $state(false);

  const HINT_KEY = 'nba:account-hint:v1';

  let active = $derived(members.find((m) => m.id === activeMemberId) || members[0]);
  let initials = $derived(
    `${active?.firstName?.[0] ?? ''}${active?.lastName?.[0] ?? ''}`.toUpperCase() || '?'
  );
  let licence8 = $derived(String(active?.licence ?? '').replace(/\D/g, '').padStart(8, '0'));
  /*
    Sans version dans l'adresse : la session ne connaît pas la date du portrait, et
    l'en-tête ne fait aucun appel pour l'apprendre. La route sert donc cette adresse en
    `no-cache` : le navigateur revalide à chaque page par l'ETag (304 sans octets), et un
    portrait changé depuis la fiche ou par le bureau apparaît ici aussi. Un adhérent sans
    portrait coûte de même une requête légère, qui répond 404 et laisse les initiales.
    `menu=1` ne sert qu'à changer d'adresse : l'ancienne, servie `immutable` pendant un
    an, resterait figée dans les navigateurs qui l'ont déjà chargée.
  */
  let photoSrc = $derived(`/api/adherents/photo/${licence8}?size=128&menu=1`);

  let entries = $derived(
    [
      { href: '/mon-compte', label: 'Mon compte', icon: User },
      { href: `/adherents/${licence8}`, label: 'Ma fiche', icon: IdCard },
      { href: '/mon-compte/cotisation', label: 'Ma cotisation', icon: Wallet },
      ...(features.cash_receipts !== false ? [{ href: '/mon-compte/recu', label: 'Scanner un reçu', icon: ScanLine }] : []),
      ...(features.attestations !== false ? [{ href: '/attestation', label: 'Mon attestation CSE', icon: FileText }] : []),
      ...(features.push !== false ? [{ href: '/notifications', label: 'Notifications', icon: Bell }] : []),
      ...(active?.expenseAuthorized && features.expenses !== false
        ? [{ href: '/note-de-frais', label: 'Notes de frais', icon: Receipt }]
        : [])
    ]
  );

  // Lu après montage seulement : le rendu serveur ne connaît pas l'appareil, et une
  // lecture pendant l'hydratation ferait diverger les deux rendus.
  $effect(() => {
    try {
      hint = localStorage.getItem(HINT_KEY) !== '1';
    } catch {
      hint = false;
    }
  });

  $effect(() => {
    if (!open) return;
    const echap = (event: KeyboardEvent) => {
      if (event.key === 'Escape') open = false;
    };
    document.addEventListener('keydown', echap);
    return () => document.removeEventListener('keydown', echap);
  });

  /**
   * L'en-tête est collant et fait son propre empilement : laissés dedans, le voile et le
   * panneau passeraient sous la barre d'onglets et sous la bannière. Ils sont donc déplacés
   * en fin de page.
   */
  function enFinDePage(node: HTMLElement) {
    document.body.appendChild(node);
    return { destroy: () => node.remove() };
  }

  function dismissHint() {
    hint = false;
    try {
      localStorage.setItem(HINT_KEY, '1');
    } catch {}
    // La bulle du calendrier attend celle-ci : elle peut paraître maintenant.
    window.dispatchEvent(new Event('nba:hint-dismissed'));
  }

  function toggle() {
    open = !open;
    // Ouvrir le menu, c'est l'avoir trouvé : la bulle n'a plus rien à apprendre.
    if (open && hint) dismissHint();
  }

  /**
   * L'entrée qui correspond le mieux à l'adresse courante, et elle seule.
   *
   * Le préfixe seul ne suffit plus depuis que les rubriques du compte ont leur page :
   * sur `/mon-compte/cotisation`, « Mon compte » **et** « Ma cotisation » se
   * déclaraient courants, soit deux `aria-current="page"` dans un même menu. On garde
   * la correspondance par préfixe — c'est elle qui marque « Mon club » sur la fiche
   * d'une équipe — mais seule la plus longue l'emporte.
   */
  const cheminActif = $derived.by(() => {
    const candidats = entries
      .map((e) => e.href.split('#')[0])
      .filter((path) => currentPath === path || (path !== '/' && currentPath.startsWith(`${path}/`)));
    return candidats.sort((a, b) => b.length - a.length)[0] ?? null;
  });

  function isCurrent(href: string): boolean {
    return href.split('#')[0] === cheminActif;
  }

  async function switchProfile(memberId: number) {
    if (memberId === activeMemberId) {
      open = false;
      return;
    }
    busy = true;
    try {
      const res = await fetch('/api/auth/switch-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId })
      });
      if (res.ok) {
        window.location.reload();
        return;
      }
    } catch {}
    busy = false;
  }

  async function logout() {
    busy = true;
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    window.location.href = '/login';
  }
</script>

{#snippet avatar(size: string)}
  <span
    class={`relative inline-flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/15 text-[11px] font-bold text-primary`}
    aria-hidden="true"
  >
    {initials}
    {#if !photoMissing}
      <img
        src={photoSrc}
        alt=""
        decoding="async"
        class="absolute inset-0 size-full object-cover"
        onerror={() => (photoMissing = true)}
      />
    {/if}
  </span>
{/snippet}

<!-- La liste, dans ses deux tailles : `large` au doigt (lignes de 52 px, texte courant),
     compacte à la souris. -->
{#snippet items(large: boolean)}
  {@const row = large
    ? 'flex items-center gap-3 px-4 min-h-[52px] text-sm'
    : 'flex items-center gap-2.5 rounded px-2 py-2 text-xs'}
  {@const icon = large ? 'h-5 w-5 shrink-0 opacity-70' : 'h-4 w-4 shrink-0 opacity-70'}
  {@const rule = large ? 'my-2 border-t border-border' : 'my-1 border-t border-border'}
  {@const caption = large
    ? 'px-4 pb-1 pt-2 text-[11px] uppercase tracking-wide text-muted-foreground'
    : 'px-2 py-1 text-[10px] uppercase tracking-wide text-muted-foreground'}

  {#each entries as entry (entry.href)}
    {@const Icon = entry.icon}
    <a
      href={entry.href}
      role="menuitem"
      aria-current={isCurrent(entry.href) ? 'page' : undefined}
      class={`${row} decoration-transparent hover:bg-accent ${
        isCurrent(entry.href) ? 'font-semibold text-primary' : 'text-foreground'
      }`}
    >
      <Icon class={icon} />
      <span class="flex-1">{entry.label}</span>
      {#if large}
        <ChevronRight class="h-4 w-4 opacity-40" />
      {/if}
    </a>
  {/each}

  {#if members.length > 1}
    <div class={rule}></div>
    <p class={caption}>Changer de profil</p>
    {#each members as m (m.id)}
      <button
        type="button"
        role="menuitemradio"
        aria-checked={m.id === activeMemberId}
        disabled={busy}
        onclick={() => switchProfile(m.id)}
        class={`${row} w-full justify-between text-left hover:bg-accent disabled:opacity-50 ${m.id === activeMemberId ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}
      >
        <span>{m.firstName} {m.lastName}</span>
        {#if m.id === activeMemberId}
          <Check class={large ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
        {/if}
      </button>
    {/each}
  {/if}

  <div class={rule}></div>
  <button
    type="button"
    role="menuitem"
    disabled={busy}
    onclick={logout}
    class={`${row} w-full text-left text-destructive hover:bg-destructive/10 disabled:opacity-50`}
  >
    <LogOut class={icon} />
    Se déconnecter
  </button>
{/snippet}

<div class="relative">
  <!-- Un portrait rond, le code universel de « mon compte » ; le prénom ne l'accompagne
       qu'à partir de la largeur tablette. -->
  <button
    type="button"
    onclick={toggle}
    aria-label={`Mon compte — ${active?.firstName ?? ''} ${active?.lastName ?? ''}`.trim()}
    aria-expanded={open}
    aria-haspopup="menu"
    data-testid="account-button"
    class="flex items-center gap-1.5 rounded-full border border-border bg-muted py-0.5 pl-0.5 pr-2 text-xs font-medium text-foreground hover:bg-accent min-h-[36px] sm:rounded-md sm:pl-1"
  >
    {@render avatar('size-7')}
    <span class="hidden sm:inline max-w-[10ch] truncate">{active?.firstName ?? 'Compte'}</span>
    <ChevronDown class="h-3.5 w-3.5 opacity-70" />
  </button>

  {#if hint && !open}
    <!-- Bulle de première visite : elle nomme ce que le bouton cache, une fois. -->
    <DiscoveryBubble
      testid="account-hint"
      class="absolute right-0 mt-2 w-64"
      title="Votre espace personnel est ici"
      text="Votre fiche, votre cotisation, votre attestation CSE et vos notifications se trouvent derrière ce bouton."
      primary={{ label: 'Compris', onclick: dismissHint }}
    />
  {/if}

  {#if open}
    <button use:enFinDePage type="button" class="voile fixed inset-0 z-[55] cursor-default bg-black/40" aria-label="Fermer" onclick={() => (open = false)}></button>
    <div use:enFinDePage role="menu" data-testid="account-menu" class="panneau fixed inset-x-0 top-0 z-[60] rounded-b-[1.25rem] bg-card text-foreground shadow-xl md:rounded-none">
      <div class="mx-auto max-w-3xl pb-3">
        <!-- L'identité d'abord : tout ce qui suit est à elle. -->
        <div class="flex items-center gap-3 border-b border-border px-4 py-3">
          {@render avatar('size-11')}
          <div class="min-w-0 flex-1">
            <p class="truncate text-base font-semibold text-foreground">{active?.firstName} {active?.lastName}</p>
            {#if active?.licence}
              <p class="text-xs text-muted-foreground">Licence {active.licence}</p>
            {/if}
          </div>
          <button type="button" class="-mr-2 inline-flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-muted" aria-label="Fermer le menu" onclick={() => (open = false)}>
            <X class="h-5 w-5" />
          </button>
        </div>
        <nav class="max-h-[75dvh] overflow-y-auto py-2" aria-label="Mon compte">
          {@render items(true)}
        </nav>
      </div>
    </div>
  {/if}
</div>

<style>
  /* La descente des panneaux de l'en-tête : depuis le haut de l'écran, sur toute sa course. */
  .panneau {
    padding-top: env(safe-area-inset-top, 0px);
    animation: panneau-descend 0.45s cubic-bezier(0.2, 0.9, 0.25, 1.05);
  }
  .voile {
    animation: voile-parait 0.3s ease;
  }
  @keyframes panneau-descend {
    from {
      transform: translateY(-100%);
    }
    to {
      transform: translateY(0);
    }
  }
  @keyframes voile-parait {
    from {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .panneau,
    .voile {
      animation: none;
    }
  }
</style>
