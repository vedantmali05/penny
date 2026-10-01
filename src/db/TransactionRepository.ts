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
    const isSplit = Array.isArray(data.splits) && data.splits.length > 1;

    if (isSplit) {
      const sum = data.splits!.reduce((acc, leg) => acc + leg.amount, 0);
      if (Math.abs(sum - data.amount) > 0.01) {
        throw new Error('Split legs sum must equal total amount');
      }
    }

    const newTx: Transaction = {
      ...data,
      userId: data.userId || getAuthUserId(),
      id: uuidv4(),
      accountId: isSplit ? null : data.accountId,
      clientUpdatedAt: now,
      isDeleted: false,
    };

    await db.transaction('rw', db.transactions, db.accounts, db.syncQueue, async () => {
      await db.transactions.add(newTx);
      await SyncQueue.enqueue('transactions', newTx.id, 'INSERT', newTx);

      if (isSplit && newTx.splits && newTx.mutationType !== 'RECORD_ONLY') {
        for (const leg of newTx.splits) {
          await AccountRepository.adjustBalance(leg.accountId, -leg.amount);
        }
      } else if (newTx.accountId && newTx.mutationType !== 'RECORD_ONLY') {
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

        if (tx.splits && tx.splits.length > 1) {
          if (tx.mutationType !== 'RECORD_ONLY') {
            for (const leg of tx.splits) {
              await AccountRepository.adjustBalance(leg.accountId, +leg.amount);
            }
          }
        } else if (tx.mutationType === 'TRANSFER') {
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

        if (action === 'update_balance_and_delete') {
          if (tx.splits && tx.splits.length > 1) {
            for (const leg of tx.splits) {
              await AccountRepository.adjustBalance(leg.accountId, leg.amount);
            }
          } else if (tx.accountId) {
            if (tx.mutationType === 'RECORD_ONLY') {
              await AccountRepository.adjustBalance(tx.accountId, -tx.amount);
            } else if (tx.mutationType === 'DEBIT') {
              await AccountRepository.adjustBalance(tx.accountId, tx.amount);
            }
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

    const isNewSplit = Array.isArray(data.splits) && data.splits.length > 1;
    if (isNewSplit) {
      const sum = data.splits!.reduce((acc, leg) => acc + leg.amount, 0);
      if (Math.abs(sum - data.amount) > 0.01) {
        throw new Error('Split legs sum must equal total amount');
      }
    }

    let updatedTx: Transaction = {
      ...data,
      userId: data.userId || getAuthUserId(),
      id: ids[0],
      accountId: isNewSplit ? null : data.accountId,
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
      if (oldTx && !oldTx.isDeleted && options.revertOldDebit !== false && oldTx.mutationType !== 'RECORD_ONLY') {
        if (oldTx.splits && oldTx.splits.length > 1) {
          for (const leg of oldTx.splits) {
            await AccountRepository.adjustBalance(leg.accountId, +leg.amount);
          }
        } else if (oldTx.accountId) {
          if (oldTx.mutationType === 'DEBIT') {
            await AccountRepository.adjustBalance(oldTx.accountId, oldTx.amount);
          } else if (oldTx.mutationType === 'CREDIT') {
            await AccountRepository.adjustBalance(oldTx.accountId, -oldTx.amount);
          }
        }
      }

      // Apply new transaction balance effect
      if (isNewSplit && data.splits && data.mutationType !== 'RECORD_ONLY') {
        for (const leg of data.splits) {
          await AccountRepository.adjustBalance(leg.accountId, -leg.amount);
        }
      } else if (data.accountId && !isNewSplit) {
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
        accountId: isNewSplit ? null : data.accountId,
        clientUpdatedAt: now,
        isDeleted: false,
      };
      await db.transactions.add(updatedTx);
      await SyncQueue.enqueue('transactions', newTxId, 'INSERT', updatedTx);
    });

    return updatedTx;
  }
}
