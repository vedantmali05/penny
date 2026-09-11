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

  static async recordFailure(queueId: string, errorMsg: string): Promise<void> {
    const item = await db.syncQueue.get(queueId);
    if (item) {
      await db.syncQueue.update(queueId, {
        attempts: item.attempts + 1,
        lastError: errorMsg,
      });
    }
  }
}
