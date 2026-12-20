import { describe, it, expect } from 'vitest';
import { paymentDisplay, paymentState, type PaymentLine } from './payments';

const ligne = (amountCents: number, method: PaymentLine['method'] = 'cash'): PaymentLine => ({ id: 1, amountCents, method, recordedBy: 'x', createdAt: '' });

describe("état de paiement d'un joueur", () => {
  it('non payé, partiellement payé, payé, offert', () => {
    expect(paymentState(800, [])).toMatchObject({ status: 'unpaid', dueCents: 800 });
    expect(paymentState(800, [ligne(500)])).toMatchObject({ status: 'owes', dueCents: 300 });
    expect(paymentState(800, [ligne(500), ligne(300, 'sumup')])).toMatchObject({ status: 'paid', dueCents: 0, paidCents: 800 });
    expect(paymentState(800, [ligne(500), ligne(0, 'offered')])).toMatchObject({ status: 'offered', dueCents: 0 });
  });

  it("une formule revue à la baisse après paiement ne laisse rien dû, sans remboursement automatique", () => {
    expect(paymentState(500, [ligne(800)])).toMatchObject({ status: 'paid', dueCents: 0 });
  });

  it("ce que l'accueil affiche", () => {
    expect(paymentDisplay(paymentState(800, [ligne(800, 'sumup')]), 800)).toMatchObject({ value: 'Payé', caption: '8 € par SumUp' });
    expect(paymentDisplay(paymentState(800, [ligne(500)]), 800)).toMatchObject({ value: 'Doit 3 €', tone: 'warning' });
    expect(paymentDisplay(paymentState(500, [ligne(800)]), 500)).toMatchObject({ value: 'À rendre 3 €', tone: 'warning' });
  });
});
