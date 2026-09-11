import { supabase } from '../lib/supabase';
import { SyncQueue } from './SyncQueue';
import { detectConflicts } from './ConflictDetector';
import { db } from '../db/db';
import type { Transaction, SyncEntityTable } from '../types';

function toSnakeCase(tableName: SyncEntityTable, record: any): any {
  const maps: Record<string, Record<string, string>> = {
    accounts: {
      userId: 'user_id',
      currentBalance: 'current_balance',
      isDefault: 'is_default',
      clientUpdatedAt: 'client_updated_at',
      isDeleted: 'is_deleted',
    },
    transactions: {
      userId: 'user_id',
      accountId: 'account_id',
      rawExpression: 'raw_expression',
      mutationType: 'mutation_type',
      clientUpdatedAt: 'client_updated_at',
      isDeleted: 'is_deleted',
    },
    debts: {
      userId: 'user_id',
      personId: 'person_id',
      personName: 'person_name',
      remainingAmount: 'remaining_amount',
      balanceDeductible: 'balance_deductible',
      settlementAccountId: 'settlement_account_id',
      sourceAccountId: 'source_account_id',
      rawExpression: 'raw_expression',
      settledAt: 'settled_at',
      clientUpdatedAt: 'client_updated_at',
      isDeleted: 'is_deleted',
    },
    people: {
      userId: 'user_id',
      avatarSeed: 'avatar_seed',
      colorTheme: 'color_theme',
      clientUpdatedAt: 'client_updated_at',
      isDeleted: 'is_deleted',
    },
  };
  const fieldMap = maps[tableName] ?? {};
  const result: any = {};
  for (const [key, value] of Object.entries(record)) {
    result[fieldMap[key] ?? key] = value;
  }
  return result;
}

export class SyncWorker {
  private static isFlushing = false;
  private static MAX_ATTEMPTS = 5;

  static async flush(): Promise<void> {
    if (this.isFlushing || !navigator.onLine) return;
    this.isFlushing = true;

    try {
      const items = await SyncQueue.getPendingItems();

      for (const item of items) {
        if (item.attempts >= this.MAX_ATTEMPTS) {
          // Skip permanently failing items beyond retry cap
          continue;
        }

        try {
          const { tableName, operation, payload } = item;

          if (operation === 'INSERT' || operation === 'UPDATE') {
            const transformed = toSnakeCase(tableName, payload);
            const { error } = await supabase
              .from(tableName)
              .upsert(transformed);

            if (error) throw error;
          } else if (operation === 'DELETE') {
            const { error } = await supabase
              .from(tableName)
              .delete()
              .eq('id', item.entityId);

            if (error) throw error;
          }

          // Successfully committed to Supabase
          await SyncQueue.remove(item.queueId);
        } catch (err: any) {
          const msg = err?.message || 'Supabase sync failed';
          await SyncQueue.recordFailure(item.queueId, msg);
        }
      }
    } finally {
      this.isFlushing = false;
    }
  }

  /**
   * Processes incoming remote transactions and runs ConflictDetector against local Dexie transactions.
   */
  static async processIncomingTransactions(incoming: Transaction[]): Promise<void> {
    const local = await db.transactions.filter((t) => !t.isDeleted).toArray();
    const clusters = detectConflicts(incoming, local);

    for (const cluster of clusters) {
      await db.conflictClusters.put(cluster);
    }
  }

  /**
   * Starts event listeners for automatic queue flushing when online.
   */
  static startSyncListeners(): void {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        SyncWorker.flush();
      });
    }
  }
}
