export type AccountPresetType = 'CASH' | 'BANK' | 'UPI_WALLET' | 'CUSTOM';
export type MutationType = 'DEBIT' | 'CREDIT' | 'TRANSFER' | 'RECORD_ONLY';
export type DueDirection = 'OWED_BY_CONTACT' | 'OWED_TO_CONTACT';
export type DebtDirection = DueDirection;

export type DueStatus = 'UNSETTLED' | 'SETTLED';
export type DebtStatus = DueStatus;

export type SyncOperation = 'INSERT' | 'UPDATE' | 'DELETE';
export type SyncEntityTable = 'accounts' | 'transactions' | 'debts' | 'people';
export type TabType = 'home' | 'due' | 'owe' | 'inbox';

export interface Account {
  id: string;
  userId: string;
  name: string;
  type: AccountPresetType;
  currentBalance: number;
  isDefault: boolean;
  clientUpdatedAt: number;
  isDeleted: boolean;
}

export interface SplitLeg {
  accountId: string;
  amount: number;
}

export interface Transaction {
  id: string;
  userId: string;
  accountId: string | null;
  splits?: SplitLeg[];
  amount: number;
  rawExpression?: string;
  label: string;
  mutationType: MutationType;
  timestamp: number;
  metadata?: Record<string, any>;
  clientUpdatedAt: number;
  isDeleted: boolean;
}

export const isSplitTransaction = (tx: Transaction): boolean =>
  Array.isArray(tx.splits) && tx.splits.length > 1;


export interface Person {
  id: string;
  userId: string;
  name: string;
  avatarSeed: string;
  colorTheme: string;
  clientUpdatedAt: number;
  isDeleted: boolean;
}

export interface Due {
  id: string;
  userId: string;
  personId?: string;
  personName?: string;
  label: string;
  amount: number;
  rawExpression?: string;
  remainingAmount: number;
  direction: DueDirection;
  balanceDeductible: boolean;
  status: DueStatus;
  sourceAccountId?: string | null;
  settlementAccountId?: string | null;
  settledAt?: number;
  clientUpdatedAt: number;
  isDeleted: boolean;
}

export type Debt = Due;

export interface SyncQueueItem {
  queueId: string;
  entityId: string;
  tableName: SyncEntityTable;
  operation: SyncOperation;
  payload: any;
  timestamp: number;
  attempts: number;
  lastError?: string;
}

export interface ConflictCluster {
  clusterId: string;
  originalTransaction: Transaction;
  incomingTransaction: Transaction;
  similarityScore: number;
  timeDeltaMinutes: number;
  preselectedKeepId: string;
  status: 'PENDING' | 'RESOLVED_KEEP_SELECTED' | 'RESOLVED_KEEP_BOTH';
}
