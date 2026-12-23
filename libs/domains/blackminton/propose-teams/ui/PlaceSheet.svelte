<script lang="ts">
  import { Button, ResponsiveSheet } from '@nba/ui';
  import { Plus, UserMinus, Users } from '@lucide/svelte';

  /**
   * Placer au doigt (RF-BLK-005) : au téléphone, glisser vers une équipe plus bas dans la page est
   * impossible. Un appui sur un joueur ou un groupe ouvre ce tiroir, qui liste où le mettre.
   */
  let { open = $bindable(false), title, targets, onChoose }: {
    open?: boolean;
    title: string;
    /** `libres`, `nouvelle` ou une clé d'équipe ; `full` : l'équipe n'a plus la place. */
    targets: { key: string; label: string; detail?: string; full?: boolean }[];
    onChoose: (key: string) => void;
  } = $props();

  const icone = (key: string) => (key === 'nouvelle' ? Plus : key === 'libres' ? UserMinus : Users);
</script>

<ResponsiveSheet bind:open {title} description="Choisissez où le placer.">
  <div class="grid gap-2">
    {#each targets as t (t.key)}
      {@const Icone = icone(t.key)}
      <Button variant="outline" class="h-auto min-h-11 justify-start py-2 text-left" disabled={t.full} onclick={() => { open = false; onChoose(t.key); }}>
        <Icone />
        <span class="grow">{t.label}</span>
        {#if t.detail}<span class="text-muted-foreground text-xs">{t.full ? 'complète' : t.detail}</span>{/if}
      </Button>
    {/each}
  </div>
</ResponsiveSheet>
