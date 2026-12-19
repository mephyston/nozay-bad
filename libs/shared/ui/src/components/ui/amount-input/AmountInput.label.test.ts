import { afterEach, describe, expect, it } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import AmountHarness from './AmountHarness.svelte';

/** jsdom n'a pas `matchMedia` : c'est lui qui fait passer le champ en présentation téléphone. */
function poserTelephone() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches: true, media: query, onchange: null,
      addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false
    })
  });
}

describe('AmountInput au téléphone', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it("garde son intitulé visible : pré-rempli, il n'affiche jamais d'invite", () => {
    poserTelephone();
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(AmountHarness, { target });
    flushSync();
    const label = target.querySelector('label')!;
    expect(label.textContent).toBe('Jeu libre (€)');
    expect(label.classList.contains('sr-only')).toBe(false);
    unmount(component);
  });
});
