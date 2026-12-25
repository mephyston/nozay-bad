<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, Input } from '@nba/ui';

  interface Props {
    siteKey: string;
  }

  let { siteKey }: Props = $props();

  let step = $state<'email' | 'code'>('email');
  let email = $state('');
  let code = $state('');
  let error = $state('');
  let busy = $state(false);
  let widget = $state<HTMLElement>();
  let turnstileToken = '';

  onMount(() => {
    if (!siteKey) return;
    // Le script se charge à part : on attend qu'il soit là pour poser le widget invisible.
    const timer = setInterval(() => {
      const turnstile = (window as any).turnstile;
      if (!turnstile || !widget) return;
      clearInterval(timer);
      turnstile.render(widget, { sitekey: siteKey, appearance: 'interaction-only', callback: (t: string) => (turnstileToken = t) });
    }, 100);
    return () => clearInterval(timer);
  });

  async function post(path: string, body: unknown) {
    const res = await fetch(`/api/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok || !payload?.ok) throw new Error(payload?.error || 'Le serveur ne répond pas.');
  }

  /**
   * Revenir à la page demandée, sans laisser d'adresse extérieure s'y glisser : on résout
   * l'adresse comme le navigateur (« /\site » devient « //site ») et on exige la même origine.
   */
  function destination(): string {
    const next = new URLSearchParams(location.search).get('next') ?? '';
    try {
      const url = new URL(next, location.origin);
      return url.origin === location.origin ? url.pathname + url.search : '/';
    } catch {
      return '/';
    }
  }

  async function submit(event: Event) {
    event.preventDefault();
    busy = true;
    error = '';
    try {
      if (step === 'email') {
        await post('request-code', { email, turnstileToken });
        step = 'code';
      } else {
        await post('verify-code', { code });
        location.href = destination();
      }
    } catch (e) {
      error = e instanceof Error ? e.message : 'Une erreur est survenue.';
      (window as any).turnstile?.reset();
    } finally {
      busy = false;
    }
  }
</script>

{#if error}
  <p role="alert" class="bg-destructive/10 text-destructive rounded-md p-3 text-sm">{error}</p>
{/if}

<form class="space-y-3" onsubmit={submit}>
  {#if step === 'email'}
    <label class="block space-y-1">
      <span class="text-xs font-medium">Votre adresse e-mail</span>
      <Input touch type="email" autocomplete="email" required bind:value={email} placeholder="vous@exemple.fr" />
    </label>
    <div bind:this={widget}></div>
    <Button type="submit" size="touch" class="w-full bouton-principal" disabled={busy}>Recevoir mon code</Button>
  {:else}
    <p class="text-sm">Un code a été envoyé à <strong>{email}</strong>.</p>
    <label class="block space-y-1">
      <span class="text-xs font-medium">Code à 6 chiffres</span>
      <Input touch inputmode="numeric" autocomplete="one-time-code" maxlength={6} required bind:value={code} />
    </label>
    <Button type="submit" size="touch" class="w-full bouton-principal" disabled={busy}>Continuer</Button>
    <Button variant="ghost" size="touch" class="w-full" onclick={() => { step = 'email'; code = ''; error = ''; }}>Changer d'adresse</Button>
  {/if}
</form>
