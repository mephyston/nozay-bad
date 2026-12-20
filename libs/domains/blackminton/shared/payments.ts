import type { PaymentMethod } from './schema';
import { euros } from './labels';

/** Un paiement tel que le voit l'accueil. */
export interface PaymentLine {
  id: number;
  amountCents: number;
  method: PaymentMethod;
  recordedBy: string;
  createdAt: string;
}

/**
 * Où en est un joueur (RF-BLK-004). Offert : rien n'est dû. Sinon le dû est le prix de sa
 * formule au réglage du moment, moins ce qu'il a déjà payé : un joueur qui passe de
 * « Tournoi » à « Les deux » doit la différence.
 */
export type PaymentStatus = 'unpaid' | 'owes' | 'paid' | 'offered';

export interface PaymentState {
  paidCents: number;
  dueCents: number;
  status: PaymentStatus;
  payments: PaymentLine[];
}

export function paymentState(priceCents: number, payments: PaymentLine[]): PaymentState {
  const paidCents = payments.reduce((sum, p) => sum + p.amountCents, 0);
  if (payments.some((p) => p.method === 'offered')) return { paidCents, dueCents: 0, status: 'offered', payments };
  const dueCents = Math.max(0, priceCents - paidCents);
  const status: PaymentStatus = paidCents === 0 ? 'unpaid' : dueCents > 0 ? 'owes' : 'paid';
  return { paidCents, dueCents, status, payments };
}

/** Payé ou offert, le joueur est présent : il n'y a pas de pointage séparé. */
export const isPresent = (s: PaymentState) => s.status === 'paid' || s.status === 'offered' || s.status === 'owes';

const MODES: Record<PaymentMethod, string> = { cash: 'en espèces', sumup: 'par SumUp', offered: 'offert' };
export const methodLabel = (m: PaymentMethod) => MODES[m];


/** Ce qu'une ligne montre d'un joueur à l'accueil : la valeur à droite, son ton, sa légende. */
export function paymentDisplay(s: PaymentState, priceCents: number): { value: string; tone: 'foreground' | 'success' | 'warning' | 'muted'; caption?: string } {
  const last = s.payments[s.payments.length - 1];
  if (s.status === 'offered') return { value: 'Offert', tone: 'success' };
  // Une formule revue à la baisse après paiement : l'accueil voit ce qu'il doit rendre.
  if (s.status === 'paid' && s.paidCents > priceCents) return { value: `À rendre ${euros(s.paidCents - priceCents)}`, tone: 'warning', caption: `${euros(s.paidCents)} payés pour ${euros(priceCents)}` };
  if (s.status === 'paid') return { value: 'Payé', tone: 'success', caption: `${euros(s.paidCents)} ${methodLabel(last.method)}` };
  if (s.status === 'owes') return { value: `Doit ${euros(s.dueCents)}`, tone: 'warning', caption: `${euros(s.paidCents)} déjà payés` };
  return { value: euros(priceCents), tone: 'foreground', caption: 'à payer' };
}

/** Un joueur tel que l'accueil l'encaisse. */
export interface DeskPlayer {
  id: number;
  firstName: string;
  lastName: string;
  isMinor: boolean;
  formula: 'free_play' | 'tournament' | 'both';
  priceCents: number;
  payment: PaymentState;
}
