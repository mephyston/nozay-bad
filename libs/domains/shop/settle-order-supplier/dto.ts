export interface SettleOrderSupplierInput {
  /** Les commandes du relevé, pointées ou dépointées d'un coup. */
  orderIds: number[];
  /** `true` : réglées au fournisseur aujourd'hui ; `false` : le pointage est retiré. */
  settled: boolean;
}

export interface SettleOrderSupplierOutput {
  /** Les commandes effectivement changées (celles déjà dans l'état demandé n'y sont pas). */
  updated: number;
  /** AAAA-MM-JJ, ou `null` quand le pointage est retiré. */
  supplierSettledAt: string | null;
}
