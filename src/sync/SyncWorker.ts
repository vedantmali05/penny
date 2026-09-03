import { supabase } from '../lib/supabase';
import { SyncQueue } from './SyncQueue';
import { detectConflicts } from './ConflictDetector';
import { db } from '../db/db';
import type { Transaction } from '../types';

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
            const { error } = await supabase
              .from(tableName)
              .upsert(payload);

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
