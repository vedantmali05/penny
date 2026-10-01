import Dexie, { type Table } from 'dexie';
import type { Account, Transaction, Debt, Person, SyncQueueItem, ConflictCluster } from '../types';

export class PennyDatabase extends Dexie {
  accounts!: Table<Account, string>;
  transactions!: Table<Transaction, string>;
  debts!: Table<Debt, string>;
  people!: Table<Person, string>;
  syncQueue!: Table<SyncQueueItem, string>;
  conflictClusters!: Table<ConflictCluster, string>;

  constructor() {
    super('PennyDB');
    this.version(2).stores({
      accounts: 'id, userId, isDefault, isDeleted, clientUpdatedAt',
      transactions: 'id, userId, accountId, timestamp, isDeleted, clientUpdatedAt, *splits',
      debts: 'id, userId, personId, status, direction, isDeleted, clientUpdatedAt',
      people: 'id, userId, isDeleted, clientUpdatedAt',
      syncQueue: 'queueId, entityId, tableName, timestamp',
      conflictClusters: 'clusterId, status'
    });
  }

  get dues(): Table<Debt, string> {
    return this.debts;
  }
}

export const db = new PennyDatabase();
