/** Ce que SumUp dit d'une tentative. `unknown` : SumUp ne la connaît pas (encore). */
export interface CardTransaction {
  status: 'successful' | 'failed' | 'pending' | 'unknown';
  amountCents?: number;
  currency?: string;
  transactionCode?: string;
}

/** La relecture d'une tentative chez SumUp, fournie par l'API (elle tient la clé). */
export type CardLookup = (foreignTxId: string) => Promise<CardTransaction>;
