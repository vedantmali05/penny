import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../../db/db';
import { SyncQueue } from '../SyncQueue';
import { detectConflicts } from '../ConflictDetector';
import type { Transaction } from '../../types';

describe('Sync Queue & Conflict Detection Engine (Phase 4)', () => {
  beforeEach(async () => {
    await db.accounts.clear();
    await db.transactions.clear();
    await db.syncQueue.clear();
    await db.conflictClusters.clear();
  });

  describe('SyncQueue', () => {
    it('enqueues mutations and preserves chronological ordering', async () => {
      await SyncQueue.enqueue('accounts', 'acc-1', 'INSERT', { name: 'HDFC' });
      await SyncQueue.enqueue('transactions', 'tx-1', 'INSERT', { label: 'Chai' });

      const items = await SyncQueue.getPendingItems();
      expect(items.length).toBe(2);
      expect(items[0].tableName).toBe('accounts');
      expect(items[1].tableName).toBe('transactions');
    });

    it('removes processed items from queue', async () => {
      const item = await SyncQueue.enqueue('accounts', 'acc-1', 'INSERT', { name: 'HDFC' });
      let items = await SyncQueue.getPendingItems();
      expect(items.length).toBe(1);

      await SyncQueue.remove(item.queueId);
      items = await SyncQueue.getPendingItems();
      expect(items.length).toBe(0);
    });

    it('records attempt failures up to max attempts', async () => {
      const item = await SyncQueue.enqueue('accounts', 'acc-1', 'INSERT', { name: 'HDFC' });
      await SyncQueue.recordFailure(item.queueId, 'Network error');

      const items = await SyncQueue.getPendingItems();
      expect(items[0].attempts).toBe(1);
      expect(items[0].lastError).toBe('Network error');
    });
  });

  describe('ConflictDetector', () => {
    const baseTime = 1700000000000;

    const localTx: Transaction = {
      id: 'tx-local-1',
      userId: 'user-1',
      accountId: 'acc-1',
      amount: 50,
      label: 'Nashta',
      mutationType: 'DEBIT',
      timestamp: baseTime,
      clientUpdatedAt: baseTime + 1000,
      isDeleted: false,
    };

    it('flags conflict cluster for time-proximate similar labels', () => {
      const incomingTx: Transaction = {
        id: 'tx-remote-1',
        userId: 'user-1',
        accountId: 'acc-1',
        amount: 60,
        label: 'Nashta',
        mutationType: 'DEBIT',
        timestamp: baseTime + 15 * 60 * 1000, // +15 minutes
        clientUpdatedAt: baseTime + 5000, // Newer client timestamp
        isDeleted: false,
      };

      const clusters = detectConflicts([incomingTx], [localTx]);
      expect(clusters.length).toBe(1);
      expect(clusters[0].originalTransaction.id).toBe('tx-local-1');
      expect(clusters[0].incomingTransaction.id).toBe('tx-remote-1');
      expect(clusters[0].preselectedKeepId).toBe('tx-remote-1'); // Latest clientUpdatedAt
      expect(clusters[0].similarityScore).toBe(1.0);
    });

    it('does NOT flag conflict for distant timestamps (> 180 minutes)', () => {
      const incomingTx: Transaction = {
        id: 'tx-remote-2',
        userId: 'user-1',
        accountId: 'acc-1',
        amount: 60,
        label: 'Nashta',
        mutationType: 'DEBIT',
        timestamp: baseTime + 200 * 60 * 1000, // +200 minutes (outside 3 hours)
        clientUpdatedAt: baseTime + 2000,
        isDeleted: false,
      };

      const clusters = detectConflicts([incomingTx], [localTx]);
      expect(clusters.length).toBe(0);
    });

    it('does NOT flag conflict for completely dissimilar labels', () => {
      const incomingTx: Transaction = {
        id: 'tx-remote-3',
        userId: 'user-1',
        accountId: 'acc-1',
        amount: 50,
        label: 'Grocery Shopping',
        mutationType: 'DEBIT',
        timestamp: baseTime + 10 * 60 * 1000,
        clientUpdatedAt: baseTime + 2000,
        isDeleted: false,
      };

      const clusters = detectConflicts([incomingTx], [localTx]);
      expect(clusters.length).toBe(0);
    });

    it('preselects latest clientUpdatedAt entry as keep candidate', () => {
      const incomingTxOlder: Transaction = {
        id: 'tx-remote-4',
        userId: 'user-1',
        accountId: 'acc-1',
        amount: 50,
        label: 'Nashta',
        mutationType: 'DEBIT',
        timestamp: baseTime + 5 * 60 * 1000,
        clientUpdatedAt: baseTime - 1000, // Older than localTx
        isDeleted: false,
      };

      const clusters = detectConflicts([incomingTxOlder], [localTx]);
      expect(clusters.length).toBe(1);
      expect(clusters[0].preselectedKeepId).toBe('tx-local-1');
    });
  });
});
