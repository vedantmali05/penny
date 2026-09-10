import { v4 as uuidv4 } from 'uuid';
import { db } from './db';
import type { Transaction } from '../types';
import { AccountRepository } from './AccountRepository';
import { SyncQueue } from '../sync/SyncQueue';
import { getAuthUserId } from '../lib/supabase';

export class TransactionRepository {
  static async addTransaction(
    data: Omit<Transaction, 'id' | 'clientUpdatedAt' | 'isDeleted'>
  ): Promise<Transaction> {
    const now = Date.now();
    const newTx: Transaction = {
      ...data,
      userId: data.userId || getAuthUserId(),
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
    const results = await db.transactions
      .filter((t) => !t.isDeleted)
      .sortBy('timestamp');
    const collection = results.reverse();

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

        if (tx.mutationType === 'TRANSFER') {
          const fromId = tx.accountId || tx.metadata?.fromAccountId;
          if (fromId) {
            await AccountRepository.adjustBalance(fromId, tx.amount);
          }
          const toId = tx.metadata?.toAccountId;
          if (toId) {
            await AccountRepository.adjustBalance(toId, -tx.amount);
          }
        } else if (tx.accountId && tx.mutationType !== 'RECORD_ONLY') {
          const reverseDelta =
            tx.mutationType === 'DEBIT'
              ? tx.amount
              : tx.mutationType === 'CREDIT'
              ? -tx.amount
              : tx.amount;
          await AccountRepository.adjustBalance(tx.accountId, reverseDelta);
        }
      }
    });
  }

  static async softDeleteWithRecordOnlyAction(
    transactionId: string | string[],
    action: 'just_delete' | 'update_balance_and_delete'
  ): Promise<void> {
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

        if (action === 'update_balance_and_delete' && tx.accountId) {
          if (tx.mutationType === 'RECORD_ONLY') {
            await AccountRepository.adjustBalance(tx.accountId, -tx.amount);
          } else if (tx.mutationType === 'DEBIT') {
            await AccountRepository.adjustBalance(tx.accountId, tx.amount);
          }
        }
      }
    });
  }

  static async updateTransaction(
    existingTxId: string | string[],
    data: Omit<Transaction, 'id' | 'clientUpdatedAt' | 'isDeleted'>,
    options: { revertOldDebit?: boolean } = { revertOldDebit: true }
  ): Promise<Transaction> {
    const ids = Array.isArray(existingTxId) ? existingTxId : [existingTxId];
    const now = Date.now();

    let updatedTx: Transaction = {
      ...data,
      userId: data.userId || getAuthUserId(),
      id: ids[0],
      clientUpdatedAt: now,
      isDeleted: false,
    };

    await db.transaction('rw', db.transactions, db.accounts, db.syncQueue, async () => {
      const oldTx = await db.transactions.get(ids[0]);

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

      // Revert old transaction balance effect
      if (oldTx && !oldTx.isDeleted && oldTx.accountId && options.revertOldDebit !== false) {
        if (oldTx.mutationType === 'DEBIT') {
          await AccountRepository.adjustBalance(oldTx.accountId, oldTx.amount);
        } else if (oldTx.mutationType === 'CREDIT') {
          await AccountRepository.adjustBalance(oldTx.accountId, -oldTx.amount);
        }
      }

      // Apply new transaction balance effect
      if (data.accountId) {
        if (data.mutationType === 'DEBIT') {
          await AccountRepository.adjustBalance(data.accountId, -data.amount);
        } else if (data.mutationType === 'CREDIT') {
          await AccountRepository.adjustBalance(data.accountId, data.amount);
        }
      }

      const newTxId = uuidv4();
      updatedTx = {
        ...data,
        userId: data.userId || getAuthUserId(),
        id: newTxId,
        clientUpdatedAt: now,
        isDeleted: false,
      };
      await db.transactions.add(updatedTx);
      await SyncQueue.enqueue('transactions', newTxId, 'INSERT', updatedTx);
    });

    return updatedTx;
  }
}
