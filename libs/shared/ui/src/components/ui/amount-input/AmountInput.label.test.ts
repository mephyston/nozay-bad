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

  it("porte son intitulé dans la rangée, à gauche du montant : pré-rempli, il n'aurait jamais d'invite", () => {
    poserTelephone();
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(AmountHarness, { target });
    flushSync();
    const rangee = target.querySelector('[data-field-row]')!;
    expect(rangee).not.toBeNull();
    expect(rangee.querySelector('label')!.textContent).toBe('Jeu libre');
    expect(rangee.querySelector('label')!.classList.contains('sr-only')).toBe(false);
    expect((rangee.querySelector('input') as HTMLInputElement).value).toBe('5,00');
    // Le libellé du bloc reste pour le lecteur d'écran, sans s'afficher en double.
    expect(target.querySelector(':scope > div > label')!.classList.contains('sr-only')).toBe(true);
    unmount(component);
  });
});
