import { describe, it, expect, afterEach } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import IndivSessionForm from './IndivSessionForm.svelte';

/*
  Régression : l'effet d'ouverture relisait `date` après l'avoir posée. Chaque date
  saisie relançait l'effet, qui la remettait à vide : impossible de créer une soirée.
*/
describe('IndivSessionForm', () => {
  let app: ReturnType<typeof mount> | undefined;

  afterEach(() => {
    if (app) unmount(app);
    app = undefined;
    document.body.innerHTML = '';
  });

  it('garde la date saisie, et cale l’heure de début sur le jour choisi', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    app = mount(IndivSessionForm, {
      target: host,
      props: { open: true, venues: [{ id: 1, name: 'Gymnase' }], endpoint: '/admin/api/schedules/indiv' }
    });
    flushSync();

    const date = document.getElementById('indiv-date') as HTMLInputElement;
    expect(date).not.toBeNull();
    // 2099-03-22 est un dimanche : la soirée démarre alors à 10 h.
    date.value = '2099-03-22';
    date.dispatchEvent(new Event('input', { bubbles: true }));
    date.dispatchEvent(new Event('change', { bubbles: true }));
    flushSync();

    expect((document.getElementById('indiv-date') as HTMLInputElement).value).toBe('2099-03-22');
    expect((document.getElementById('indiv-start') as HTMLInputElement).value).toBe('10:00');
  });
});
