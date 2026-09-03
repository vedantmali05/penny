import { v4 as uuidv4 } from 'uuid';
import { db } from './db';
import type { Transaction } from '../types';
import { AccountRepository } from './AccountRepository';
import { SyncQueue } from '../sync/SyncQueue';

export class TransactionRepository {
  static async addTransaction(
    data: Omit<Transaction, 'id' | 'clientUpdatedAt' | 'isDeleted'>
  ): Promise<Transaction> {
    const now = Date.now();
    const newTx: Transaction = {
      ...data,
      id: uuidv4(),
      clientUpdatedAt: now,
      isDeleted: false,
    };

    await db.transaction('rw', db.transactions, db.accounts, db.syncQueue, async () => {
      await db.transactions.add(newTx);
      await SyncQueue.enqueue('transactions', newTx.id, 'INSERT', newTx);

      if (newTx.accountId && newTx.mutationType !== 'RECORD_ONLY') {
        const delta =
          newTx.mutationType === 'DEBIT'
            ? -newTx.amount
            : newTx.mutationType === 'TRANSFER' && newTx.metadata?.isTransferSource
            ? -newTx.amount
            : newTx.mutationType === 'TRANSFER' && newTx.metadata?.isTransferSource === false
            ? newTx.amount
            : newTx.mutationType === 'CREDIT'
            ? newTx.amount
            : -newTx.amount;
        await AccountRepository.adjustBalance(newTx.accountId, delta);
      }
    });

    return newTx;
  }

  static async getTransactions(limit?: number): Promise<Transaction[]> {
    const collection = await db.transactions
      .filter((t) => !t.isDeleted)
      .reverse()
      .sortBy('timestamp');

    if (limit && limit > 0) {
      return collection.slice(0, limit);
    }
    return collection;
  }

  static async softDelete(transactionId: string | string[]): Promise<void> {
    const ids = Array.isArray(transactionId) ? transactionId : [transactionId];
    const now = Date.now();
    await db.transaction('rw', db.transactions, db.syncQueue, async () => {
      for (const id of ids) {
        await db.transactions.update(id, {
          isDeleted: true,
          clientUpdatedAt: now,
        });
        await SyncQueue.enqueue('transactions', id, 'UPDATE', {
          id,
          isDeleted: true,
          clientUpdatedAt: now,
        });
      }
    });
  }

  static async softDeleteAndRevertBalance(transactionId: string | string[]): Promise<void> {
    const ids = Array.isArray(transactionId) ? transactionId : [transactionId];
    const now = Date.now();

    await db.transaction('rw', db.transactions, db.accounts, db.syncQueue, async () => {
      for (const id of ids) {
        const tx = await db.transactions.get(id);
        if (!tx || tx.isDeleted) continue;

        await db.transactions.update(id, {
          isDeleted: true,
          clientUpdatedAt: now,
        });
        await SyncQueue.enqueue('transactions', id, 'UPDATE', {
          id,
          isDeleted: true,
          clientUpdatedAt: now,
        });

        if (tx.accountId && tx.mutationType !== 'RECORD_ONLY') {
          const reverseDelta =
            tx.mutationType === 'DEBIT'
              ? tx.amount
              : tx.mutationType === 'CREDIT'
              ? -tx.amount
              : tx.mutationType === 'TRANSFER' && tx.metadata?.isTransferSource
              ? tx.amount
              : tx.mutationType === 'TRANSFER' && tx.metadata?.isTransferSource === false
              ? -tx.amount
              : tx.amount;
          await AccountRepository.adjustBalance(tx.accountId, reverseDelta);
        }
      }
    });
  }
}
