import { sqliteTable, text, integer, index, uniqueIndex, check } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';
export const seasonsTable = sqliteTable('seasons', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  active: integer('active', { mode: 'boolean' }).notNull().default(false),
  closedAt: integer('closed_at', { mode: 'timestamp' }),
  approvedAt: integer('approved_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
});


export const accountClassesTable = sqliteTable('account_classes', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  code: text('code').notNull().unique(),
  label: text('label').notNull(),
  type: text('type', { enum: ['recette', 'depense', 'tresorerie'] }).notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
});

/** Ce qu'est un compte de trésorerie — c'est la nature, et non le code, qui décide de son usage. */
export const ACCOUNT_KINDS = ['bank', 'cash', 'wallet', 'voucher', 'third_party'] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];

export const accountsTable = sqliteTable('accounts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  code: text('code').notNull().unique(),
  label: text('label').notNull(),
  accountClassId: integer('account_class_id').notNull().references(() => accountClassesTable.id),
  /**
   * `bank` se rapproche par relevé ; `cash` et `wallet` ont chacun leur écran ; `voucher`
   * porte les bons et chèques tiers reçus (Labaz, Pass'Sport, tickets loisir) en attente de
   * remboursement — des valeurs à l'encaissement, hors disponibilités ; `third_party` est le
   * compte d'attente des adhérents, une dette hors trésorerie.
   */
  kind: text('kind', { enum: ACCOUNT_KINDS }).notNull().default('bank'),
  /** Inactif : retiré des menus et des formulaires, jamais supprimé — les écritures y renvoient. */
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  /** Le numéro que la banque écrit dans ses relevés (`<ACCTID>` OFX) : l'import y reconnaît le compte. */
  statementAccountNumber: text('statement_account_number'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
});

/** Le comportement d'un moyen de paiement : ce qu'on dit à l'adhérent, où l'argent va. */
export const PAYMENT_METHOD_KINDS = ['transfer', 'cheque', 'cash', 'card', 'voucher', 'internal'] as const;
export type PaymentMethodKind = (typeof PAYMENT_METHOD_KINDS)[number];

export const paymentMethodsTable = sqliteTable('payment_methods', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  code: text('code').notNull().unique(),
  label: text('label').notNull(),
  defaultAccountId: integer('default_account_id').notNull().references(() => accountsTable.id),
  defaultEntryStatus: text('default_entry_status', { enum: ['cleared', 'in_vault', 'pending_debit'] }).notNull(),
  kind: text('kind', { enum: PAYMENT_METHOD_KINDS }).notNull().default('transfer'),
  /** Inactif : proposé à personne, ni admin ni adhérent. Les écritures passées le gardent. */
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  /** Proposé aux adhérents dans la boutique. Sans effet s'il est inactif. */
  storefront: integer('storefront', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
});

/**
 * Les regroupements de catégories que lisent les indicateurs du tableau de bord.
 *
 * Deux familles, une seule table : les **pôles** (bilan recettes / dépenses par activité)
 * et les **rubriques** de « Où va votre cotisation ». Avant elles, les pôles se
 * reconnaissaient à des mots du libellé des catégories : renommer « Volants » en
 * « Consommables » faisait sortir la catégorie du pôle Matériel sans un mot. Le bureau
 * range désormais chaque catégorie lui-même, une fois.
 *
 * `membership_fees` désigne la rubrique des cotisations : c'est elle que l'indicateur
 * rapporte au coût d'un adhérent. Sans objet pour un pôle.
 */
export const CATEGORY_GROUP_KINDS = ['pole', 'rubrique'] as const;
export type CategoryGroupKind = (typeof CATEGORY_GROUP_KINDS)[number];

export const categoryGroupsTable = sqliteTable('category_groups', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  kind: text('kind', { enum: CATEGORY_GROUP_KINDS }).notNull(),
  label: text('label').notNull(),
  position: integer('position').notNull().default(0),
  membershipFees: integer('membership_fees', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
}, (table) => ({
  kindLabelIdx: uniqueIndex('category_groups_kind_label_idx').on(table.kind, table.label),
  kindCheck: check('category_groups_kind_check', sql`${table.kind} IN ('pole', 'rubrique')`)
}));

export const categoriesTable = sqliteTable('categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  // Unique : rend `INSERT OR IGNORE` du seed de référence réellement idempotent
  // (un rejeu de migration avait dupliqué toutes les catégories, cf. 0008).
  adminLabel: text('admin_label').notNull().unique(),
  adherentLabel: text('adherent_label').notNull(),
  hideInExpenses: integer('hide_in_expenses', { mode: 'boolean' }).notNull().default(false),
  receiptAccountClassId: integer('receipt_account_class_id').references(() => accountClassesTable.id),
  expenseAccountClassId: integer('expense_account_class_id').references(() => accountClassesTable.id),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  /** Pôle du tableau de bord ; sans pôle, la catégorie n'apparaît dans aucun bilan de pôle. */
  poleId: integer('pole_id').references(() => categoryGroupsTable.id, { onDelete: 'set null' }),
  /** Rubrique de « Où va votre cotisation » ; sans rubrique, elle compte dans « Autres ». */
  rubriqueId: integer('rubrique_id').references(() => categoryGroupsTable.id, { onDelete: 'set null' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
});

export const seasonBalancesTable = sqliteTable('season_balances', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  seasonId: integer('season_id').notNull().references(() => seasonsTable.id),
  accountId: integer('account_id').notNull().references(() => accountsTable.id),
  initialBalanceCents: integer('initial_balance_cents').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
}, (table) => ({
  seasonAccountIdx: uniqueIndex('season_account_idx').on(table.seasonId, table.accountId),
}));

export const bankStatementLinesTable = sqliteTable('bank_statement_lines', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  fitid: text('fitid').notNull().unique(),
  accountId: integer('account_id').notNull().references(() => accountsTable.id),
  amountCents: integer('amount_cents').notNull(),
  date: text('date').notNull(),
  name: text('name').notNull(),
  memo: text('memo'),
  status: text('status', { enum: ['pending', 'reconciled'] }).notNull().default('pending'),
  aiSuggestions: text('ai_suggestions'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
}, (table) => ({
  // Posés par les migrations 0026 à 0028 : relevé par compte, par date, et le filtre « à rapprocher ».
  accountDateIdx: index('bank_statement_lines_account_date_idx').on(table.accountId, table.date),
  dateIdIdx: index('bank_statement_lines_date_id_idx').on(table.date, table.id),
  statusDateIdx: index('bank_statement_lines_status_date_idx').on(table.status, table.date, table.id)
}));

/*
 * Le solde que la banque, elle, annonce — la seule chose qu'une écriture ne peut pas
 * bouger.
 *
 * `bank_statement_lines` porte les mouvements du relevé ; il y manquait le `<LEDGERBAL>`
 * du fichier OFX, c'est-à-dire le solde arrêté par la banque à une date. Sans lui on
 * pouvait pointer les opérations une à une, mais jamais boucler un état de rapprochement :
 * il n'y avait aucun nombre extérieur auquel confronter le solde des livres.
 *
 * Une ligne par compte et par arrêté (`account_id`, `date`) : réimporter deux fois le même
 * relevé écrase la ligne au lieu d'en empiler une seconde.
 */
export const bankStatementBalancesTable = sqliteTable('bank_statement_balances', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  accountId: integer('account_id').notNull().references(() => accountsTable.id),
  date: text('date').notNull(),
  balanceCents: integer('balance_cents').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
}, (table) => ({
  accountDateIdx: uniqueIndex('bank_statement_balance_account_date_idx').on(table.accountId, table.date),
}));

export const checkDepositsTable = sqliteTable('check_deposits', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  seasonId: integer('season_id').notNull().references(() => seasonsTable.id),
  reference: text('reference').notNull().unique(),
  date: text('date').notNull(),
  amountCents: integer('amount_cents').notNull(),
  status: text('status', { enum: ['pending', 'deposited', 'cleared'] }).notNull().default('pending'),
  bankStatementLineId: integer('bank_statement_line_id').references(() => bankStatementLinesTable.id),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
});

export const invoicesTable = sqliteTable('invoices', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  invoiceNumber: text('invoice_number').notNull().unique(),
  seasonId: integer('season_id').notNull().references(() => seasonsTable.id),
  date: text('date').notNull(),
  dueDate: text('due_date').notNull(),
  clientName: text('client_name').notNull(),
  clientAddress: text('client_address'),
  clientEmail: text('client_email'),
  subject: text('subject'),
  location: text('location'),
  period: text('period'),
  attendees: text('attendees'),
  status: text('status', { enum: ['draft', 'sent', 'paid', 'cancelled'] }).notNull().default('draft'),
  totalAmountCents: integer('total_amount_cents').notNull(),
  bankStatementLineId: integer('bank_statement_line_id').references(() => bankStatementLinesTable.id),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
});

export const invoiceItemsTable = sqliteTable('invoice_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  invoiceId: integer('invoice_id').notNull().references(() => invoicesTable.id, { onDelete: 'cascade' }),
  description: text('description').notNull(),
  /**
   * L'imputation comptable de la ligne, et donc du produit qu'elle encaissera.
   *
   * Nullable : les factures antérieures n'en portent pas, et leur en attribuer une d'office
   * les étiquetterait à tort. Absente, elle est demandée à la comptable au rapprochement —
   * qui la posait jusqu'ici en dur sur « Adhésions & Inscriptions », quel que soit l'objet
   * facturé.
   */
  categoryId: integer('category_id').references(() => categoriesTable.id),
  quantity: integer('quantity').notNull().default(1),
  unitPriceCents: integer('unit_price_cents').notNull(),
  totalPriceCents: integer('total_price_cents').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
});

/**
 * Un virement interne : de l'argent qui passe d'un compte du club à un autre.
 *
 * Il ne s'agit **pas** d'une écriture, mais de ce qui relie les deux qu'il produit. Le modèle
 * précédent tenait en une seule ligne portant ses deux comptes ; c'était juste comptablement, mais
 * `ledger_entries.bank_statement_line_id` est scalaire alors qu'un virement courant↔livret produit
 * deux lignes de relevé. Une écriture ne pouvait en pointer qu'une, et le rapprochement ne bouclait
 * jamais sur le second compte.
 *
 * `reference` est en UNIQUE parce qu'elle sert de **clé naturelle** au batch D1 :
 * `last_insert_rowid()` ne vaut que pour un seul enfant, et un virement en a deux.
 */
export const internalTransfersTable = sqliteTable('internal_transfers', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  seasonId: integer('season_id').notNull().references(() => seasonsTable.id),
  reference: text('reference').notNull().unique(),
  amountCents: integer('amount_cents').notNull(),
  description: text('description').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
}, (table) => ({
  amountCheck: check('internal_transfers_amount_cents_check', sql`${table.amountCents} > 0`)
}));

export const ledgerEntriesTable = sqliteTable('ledger_entries', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  seasonId: integer('season_id').notNull().references(() => seasonsTable.id),
  type: text('type', { enum: ['recette', 'depense', 'transfert'] }).notNull(),
  accountId: integer('account_id').notNull().references(() => accountsTable.id),
  /*
   * Les deux jambes d'un virement interne. `transferLeg` dit de quel côté se tient l'écriture :
   * `source` retire l'argent de `accountId`, `destination` l'y verse. Chaque jambe porte donc sa
   * propre date de valeur, son propre statut et son propre pointage bancaire — c'est tout l'objet
   * du modèle à deux jambes, et ce que l'ancienne colonne `destination_account_id` interdisait.
   */
  transferId: integer('transfer_id').references(() => internalTransfersTable.id),
  transferLeg: text('transfer_leg', { enum: ['source', 'destination'] }),
  categoryId: integer('category_id').references(() => categoriesTable.id),
  amountCents: integer('amount_cents').notNull(),
  date: text('date').notNull(),
  paymentMethodId: integer('payment_method_id').notNull().references(() => paymentMethodsTable.id),
  description: text('description').notNull(),
  reference: text('reference'),
  accrualType: text('accrual_type', {
    enum: ['normal', 'produit_constate_avance', 'charge_constatee_avance', 'charge_a_payer', 'produit_a_recevoir']
  }).notNull().default('normal'),
  accrualNote: text('accrual_note'),
  // Adhésion (`memberships.id`), et non personne : une commande, une dépense, une écriture
  // ou une inscription appartient à la saison où elle a eu lieu. La colonne garde son nom
  // `member_id` — la renommer aurait imposé deux migrations de plus et la réécriture de
  // cinq tables, pour un gain de vocabulaire.
  memberId: integer('member_id'),
  bankStatementLineId: integer('bank_statement_line_id').references(() => bankStatementLinesTable.id),
  invoiceId: integer('invoice_id').references(() => invoicesTable.id),
  status: text('status', { enum: ['pending_debit', 'in_vault', 'cleared'] }).notNull().default('cleared'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
}, (table) => ({
  // Positif, ou recette négative : un remboursement diminue la recette de sa catégorie (0040).
  amountCheck: check(
    'ledger_entries_amount_cents_check',
    sql`${table.amountCents} > 0 OR (${table.type} = 'recette' AND ${table.amountCents} < 0)`
  ),
  /*
   * Une écriture de virement est une jambe, et rien d'autre : elle appartient à un virement, se
   * situe d'un côté, et ne porte jamais de catégorie — un virement ne change pas le résultat.
   */
  transfertCheck: check(
    'ledger_entries_transfert_check',
    sql`(${table.type} = 'transfert' AND ${table.transferId} IS NOT NULL AND ${table.transferLeg} IN ('source', 'destination') AND ${table.categoryId} IS NULL) OR (${table.type} <> 'transfert' AND ${table.transferId} IS NULL AND ${table.transferLeg} IS NULL)`
  ),
  /*
   * « Au plus une jambe de chaque sens par virement ». Que la paire soit **complète** et de
   * montants égaux ne se contraint pas en SQLite : c'est gardé en applicatif et vérifié par
   * `scripts/check-schema-integrity.js`.
   */
  transferLegIdx: uniqueIndex('internal_transfer_leg_idx').on(table.transferId, table.transferLeg),
  /*
   * Les trois chemins de lecture du grand livre. `season_id` et `date` restent séparés
   * parce que le filtre est un OR (« la saison OU l'intervalle »), que SQLite sert en
   * réunissant deux index ; `(account_id, date)` sert le solde progressif, qui parcourt
   * un compte dans l'ordre des dates.
   */
  seasonIdx: index('ledger_entries_season_idx').on(table.seasonId),
  dateIdx: index('ledger_entries_date_idx').on(table.date),
  accountDateIdx: index('ledger_entries_account_date_idx').on(table.accountId, table.date),
  // Posés par les migrations 0027 et 0038 : l'écran « à recevoir » et les totaux par moyen de paiement.
  accrualDateIdx: index('ledger_entries_accrual_date_idx').on(table.accrualType, table.date),
  paymentMethodIdx: index('ledger_entries_payment_method_idx').on(table.paymentMethodId)
}));

export const checksTable = sqliteTable('checks', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  checkDepositId: integer('check_deposit_id').references(() => checkDepositsTable.id),
  seasonId: integer('season_id').notNull().references(() => seasonsTable.id),
  number: text('number').notNull(),
  amountCents: integer('amount_cents').notNull(),
  emitter: text('emitter').notNull(),
  bank: text('bank'),
  memberId: integer('member_id'),
  ledgerEntryId: integer('ledger_entry_id').references(() => ledgerEntriesTable.id),
  status: text('status', { enum: ['received', 'deposited'] }).notNull().default('received'),
  photoUrl: text('photo_url'),
  /** Mois calendaire (1-12) où le chèque devrait partir en banque : une indication, pas un rattachement. */
  plannedDepositMonth: integer('planned_deposit_month'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
});

export const seasonCategoryBudgetsTable = sqliteTable('season_category_budgets', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  seasonId: integer('season_id').notNull().references(() => seasonsTable.id),
  categoryId: integer('category_id').notNull().references(() => categoriesTable.id),
  type: text('type', { enum: ['recette', 'depense'] }).notNull(),
  amountCents: integer('amount_cents').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
}, (table) => ({
  seasonCategoryIdx: uniqueIndex('season_category_idx').on(table.seasonId, table.categoryId, table.type),
}));

/**
 * Remise d'espèces : un encaisseur rend au trésorier les espèces de ses reçus.
 *
 * C'est elle qui passe les écritures, de la main du trésorier — l'entraîneur et la
 * présidence n'écrivent jamais au grand livre. `expected_cents` est la somme des reçus
 * rattachés à l'ouverture, `counted_cents` ce que le trésorier a compté : leur différence
 * est l'écart, passé dans `gap_category_id` et rattaché à cette remise, donc à la personne.
 *
 * L'encaisseur signe en scannant le QR code de la remise depuis l'admin (`admin`), ou au
 * doigt sur l'écran du trésorier (`signature`).
 */
// `treasurer` : le trésorier dépose en Caisse les espèces qu'il a lui-même encaissées, seul.
export const CASH_SIGNATURE_METHODS = ['qr', 'code', 'signature', 'admin', 'treasurer'] as const;
export type CashSignatureMethod = (typeof CASH_SIGNATURE_METHODS)[number];

export const cashHandoversTable = sqliteTable('cash_handovers', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  seasonId: integer('season_id').notNull().references(() => seasonsTable.id),
  collectorEmail: text('collector_email').notNull(),
  treasurerEmail: text('treasurer_email').notNull(),
  expectedCents: integer('expected_cents').notNull(),
  countedCents: integer('counted_cents').notNull(),
  gapCategoryId: integer('gap_category_id').references(() => categoriesTable.id),
  status: text('status', { enum: ['pending', 'sealed', 'cancelled'] }).notNull().default('pending'),
  tokenHash: text('token_hash'),
  tokenExpiresAt: integer('token_expires_at', { mode: 'timestamp' }),
  signatureMethod: text('signature_method', { enum: CASH_SIGNATURE_METHODS }),
  signatureData: text('signature_data'),
  signedAt: integer('signed_at', { mode: 'timestamp' }),
  gapLedgerEntryId: integer('gap_ledger_entry_id').references(() => ledgerEntriesTable.id),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
}, (table) => ({
  collectorIdx: index('cash_handovers_collector_idx').on(table.collectorEmail, table.status),
  countedCheck: check('cash_handovers_counted_check', sql`${table.countedCents} >= 0`)
}));

/**
 * Reçu d'espèces : un payeur remet de l'argent à un encaisseur, au gymnase.
 *
 * Il n'existe qu'une fois signé des deux parties (`sealed`). L'encaisseur signe en
 * l'ouvrant, connecté à l'admin ; le payeur par le QR code scanné dans son espace
 * adhérent (`qr`), par un code reçu par courriel (`code`), ou au doigt (`signature`).
 *
 * Le jeton du QR code et le code ne sont gardés que hachés, à usage unique et pour une
 * durée courte. Aucune écriture comptable ici : `ledger_entry_id` est posé à la remise.
 */
export const cashReceiptsTable = sqliteTable('cash_receipts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  seasonId: integer('season_id').notNull().references(() => seasonsTable.id),
  collectorEmail: text('collector_email').notNull(),
  collectorName: text('collector_name').notNull(),
  /** Adhésion du payeur (`memberships.id`) ; absente pour un payeur extérieur au club. */
  payerMemberId: integer('payer_member_id'),
  payerName: text('payer_name').notNull(),
  /** Où partent le code et le reçu : l'adresse du foyer, ou celle donnée par un payeur extérieur. */
  payerEmail: text('payer_email'),
  amountCents: integer('amount_cents').notNull(),
  categoryId: integer('category_id').notNull().references(() => categoriesTable.id),
  description: text('description').notNull().default(''),
  status: text('status', { enum: ['pending', 'sealed', 'cancelled'] }).notNull().default('pending'),
  tokenHash: text('token_hash'),
  tokenExpiresAt: integer('token_expires_at', { mode: 'timestamp' }),
  codeHash: text('code_hash'),
  codeExpiresAt: integer('code_expires_at', { mode: 'timestamp' }),
  codeAttempts: integer('code_attempts').notNull().default(0),
  signatureMethod: text('signature_method', { enum: CASH_SIGNATURE_METHODS }),
  /** Qui a signé côté payeur : l'adresse du foyer connecté, ou celle qui a reçu le code. */
  signedBy: text('signed_by'),
  /** Signature au doigt, en image PNG base64. */
  signatureData: text('signature_data'),
  signedAt: integer('signed_at', { mode: 'timestamp' }),
  handoverId: integer('handover_id').references(() => cashHandoversTable.id),
  ledgerEntryId: integer('ledger_entry_id').references(() => ledgerEntriesTable.id),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
}, (table) => ({
  collectorIdx: index('cash_receipts_collector_idx').on(table.collectorEmail, table.status, table.handoverId),
  tokenIdx: index('cash_receipts_token_idx').on(table.tokenHash),
  amountCheck: check('cash_receipts_amount_check', sql`${table.amountCents} > 0`)
}));
