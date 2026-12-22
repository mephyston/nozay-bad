<script lang="ts">
  import { LogOut } from '@lucide/svelte';
  import { DropdownMenu } from '@nba/ui';

  /**
   * Le joueur connecté, dans l'en-tête : un rond à son initiale, comme l'avatar de l'espace
   * adhérent. Le menu rappelle l'adresse et porte la déconnexion.
   */
  let { email }: { email: string } = $props();

  // La route efface le cookie côté serveur ; on revient ensuite à l'accueil du portail.
  async function deconnecter() {
    await fetch('/api/logout', { method: 'POST', redirect: 'manual' }).catch(() => null);
    location.href = '/';
  }
</script>

<DropdownMenu.Root>
  <DropdownMenu.Trigger>
    {#snippet child({ props })}
      <button
        {...props}
        type="button"
        class="ml-1 flex size-11 items-center justify-center rounded-full"
        aria-label="Mon compte : {email}"
      >
        <span class="bg-primary/15 text-primary flex size-9 items-center justify-center rounded-full text-sm font-bold uppercase" aria-hidden="true">
          {email.charAt(0)}
        </span>
      </button>
    {/snippet}
  </DropdownMenu.Trigger>
  <DropdownMenu.Content align="end" class="min-w-56">
    <DropdownMenu.Label class="text-muted-foreground truncate font-normal">{email}</DropdownMenu.Label>
    <DropdownMenu.Separator />
    <DropdownMenu.Item class="min-h-11" onSelect={deconnecter}>
      <LogOut />Se déconnecter
    </DropdownMenu.Item>
  </DropdownMenu.Content>
</DropdownMenu.Root>
