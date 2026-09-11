import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/db';
import { SyncWorker } from './SyncWorker';
import type { SyncQueueItem, SyncEntityTable, SyncOperation } from '../types';

export class SyncQueue {
  static async enqueue(
    tableName: SyncEntityTable,
    entityId: string,
    operation: SyncOperation,
    payload: any
  ): Promise<SyncQueueItem> {
    const queueItem: SyncQueueItem = {
      queueId: uuidv4(),
      entityId,
      tableName,
      operation,
      payload,
      timestamp: Date.now(),
      attempts: 0,
    };

    await db.syncQueue.add(queueItem);
    SyncWorker.flush().catch((err) => console.warn('Auto sync flush error:', err));
    return queueItem;
  }

  static async getPendingItems(): Promise<SyncQueueItem[]> {
    return await db.syncQueue.orderBy('timestamp').toArray();
  }

  static async remove(queueId: string): Promise<void> {
    await db.syncQueue.delete(queueId);
  }

  static async clearQueue(): Promise<void> {
    await db.syncQueue.clear();
  }

  static async recordFailure(queueId: string, errorMsg: string): Promise<void> {
    const item = await db.syncQueue.get(queueId);
    if (item) {
      const nextAttempts = item.attempts + 1;
      if (nextAttempts >= 5) {
        // Discard item after 5 failed attempts to prevent infinite retry loops and network spam
        console.warn(`[SyncQueue] Discarding entity ${item.entityId} from ${item.tableName} after 5 failed attempts.`);
        await db.syncQueue.delete(queueId);
      } else {
        await db.syncQueue.update(queueId, {
          attempts: nextAttempts,
          lastError: errorMsg,
        });
      }
    }
  }
}

if (typeof window !== 'undefined') {
  (window as any).clearSyncQueue = () => SyncQueue.clearQueue();
}
