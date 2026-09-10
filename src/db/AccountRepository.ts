import { v4 as uuidv4 } from 'uuid';
import { db } from './db';
import type { Account } from '../types';
import { SyncQueue } from '../sync/SyncQueue';
import { getAuthUserId } from '../lib/supabase';

export class AccountRepository {
  static async createAccount(
    data: Omit<Account, 'id' | 'clientUpdatedAt' | 'isDeleted'>
  ): Promise<Account> {
    const now = Date.now();
    const newAccount: Account = {
      ...data,
      id: uuidv4(),
      clientUpdatedAt: now,
      isDeleted: false,
    };

    await db.transaction('rw', db.accounts, db.syncQueue, async () => {
      if (newAccount.isDefault) {
        const existingDefaults = await db.accounts
          .filter((a) => a.isDefault && !a.isDeleted)
          .toArray();
        for (const acc of existingDefaults) {
          await db.accounts.update(acc.id, {
            isDefault: false,
            clientUpdatedAt: now,
          });
          await SyncQueue.enqueue('accounts', acc.id, 'UPDATE', {
            id: acc.id,
            isDefault: false,
            clientUpdatedAt: now,
          });
        }
      }
      await db.accounts.add(newAccount);
      await SyncQueue.enqueue('accounts', newAccount.id, 'INSERT', newAccount);
    });

    return newAccount;
  }

  static async getAccounts(): Promise<Account[]> {
    return await db.accounts
      .filter((a) => !a.isDeleted)
      .toArray();
  }

  static async getById(id: string): Promise<Account | undefined> {
    const account = await db.accounts.get(id);
    if (!account || account.isDeleted) return undefined;
    return account;
  }

  static async updateAccount(
    id: string,
    patch: Partial<Omit<Account, 'id' | 'clientUpdatedAt' | 'isDeleted'>>
  ): Promise<void> {
    const now = Date.now();
    await db.transaction('rw', db.accounts, db.syncQueue, async () => {
      const account = await db.accounts.get(id);
      if (!account || account.isDeleted) return;

      if (patch.isDefault && !account.isDefault) {
        const existingDefaults = await db.accounts
          .filter((a) => a.isDefault && !a.isDeleted && a.id !== id)
          .toArray();
        for (const acc of existingDefaults) {
          await db.accounts.update(acc.id, {
            isDefault: false,
            clientUpdatedAt: now,
          });
          await SyncQueue.enqueue('accounts', acc.id, 'UPDATE', {
            id: acc.id,
            isDefault: false,
            clientUpdatedAt: now,
          });
        }
      }

      const updateData = {
        ...patch,
        clientUpdatedAt: now,
      };

      await db.accounts.update(id, updateData);
      await SyncQueue.enqueue('accounts', id, 'UPDATE', {
        id,
        ...updateData,
      });
    });
  }

  static async getDefaultAccount(): Promise<Account | undefined> {
    const accounts = await db.accounts
      .filter((a) => a.isDefault && !a.isDeleted)
      .toArray();
    return accounts[0];
  }

  static async setBalance(accountId: string, amount: number): Promise<void> {
    const now = Date.now();
    await db.transaction('rw', db.accounts, db.syncQueue, async () => {
      await db.accounts.update(accountId, {
        currentBalance: amount,
        clientUpdatedAt: now,
      });
      await SyncQueue.enqueue('accounts', accountId, 'UPDATE', {
        id: accountId,
        currentBalance: amount,
        clientUpdatedAt: now,
      });
    });
  }

  static async adjustBalance(accountId: string, delta: number): Promise<void> {
    await db.transaction('rw', db.accounts, db.syncQueue, async () => {
      const account = await db.accounts.get(accountId);
      if (account && !account.isDeleted) {
        const now = Date.now();
        const newBalance = account.currentBalance + delta;
        await db.accounts.update(accountId, {
          currentBalance: newBalance,
          clientUpdatedAt: now,
        });
        await SyncQueue.enqueue('accounts', accountId, 'UPDATE', {
          id: accountId,
          currentBalance: newBalance,
          clientUpdatedAt: now,
        });
      }
    });
  }

  static async softDelete(accountId: string): Promise<void> {
    const now = Date.now();
    await db.transaction('rw', db.accounts, db.syncQueue, async () => {
      await db.accounts.update(accountId, {
        isDeleted: true,
        clientUpdatedAt: now,
      });
      await SyncQueue.enqueue('accounts', accountId, 'UPDATE', {
        id: accountId,
        isDeleted: true,
        clientUpdatedAt: now,
      });
    });
  }

  static async transferFunds(
    fromAccountId: string,
    toAccountId: string,
    amount: number
  ): Promise<void> {
    if (amount <= 0 || fromAccountId === toAccountId) return;
    const now = Date.now();
    await db.transaction('rw', db.accounts, db.transactions, db.syncQueue, async () => {
      const fromAcc = await db.accounts.get(fromAccountId);
      const toAcc = await db.accounts.get(toAccountId);
      if (!fromAcc || !toAcc || fromAcc.isDeleted || toAcc.isDeleted) return;

      const updatedFromBal = fromAcc.currentBalance - amount;
      const updatedToBal = toAcc.currentBalance + amount;

      await db.accounts.update(fromAccountId, { currentBalance: updatedFromBal, clientUpdatedAt: now });
      await db.accounts.update(toAccountId, { currentBalance: updatedToBal, clientUpdatedAt: now });

      await SyncQueue.enqueue('accounts', fromAccountId, 'UPDATE', { id: fromAccountId, currentBalance: updatedFromBal, clientUpdatedAt: now });
      await SyncQueue.enqueue('accounts', toAccountId, 'UPDATE', { id: toAccountId, currentBalance: updatedToBal, clientUpdatedAt: now });

      // Write a single unified transfer transaction record to history
      const transferTx = {
        id: uuidv4(),
        userId: fromAcc.userId || getAuthUserId(),
        accountId: fromAccountId,
        amount,
        label: `Transfer: ${fromAcc.name} → ${toAcc.name}`,
        mutationType: 'TRANSFER' as const,
        metadata: {
          fromAccountId,
          toAccountId,
          fromAccountName: fromAcc.name,
          toAccountName: toAcc.name,
        },
        timestamp: now,
        clientUpdatedAt: now,
        isDeleted: false,
      };

      await db.transactions.add(transferTx);
      await SyncQueue.enqueue('transactions', transferTx.id, 'INSERT', transferTx);
    });
  }

  static async deleteAccountWithReallocation(
    accountId: string,
    targetAccountId?: string
  ): Promise<void> {
    const account = await db.accounts.get(accountId);
    if (!account || account.isDeleted) return;

    if (targetAccountId && account.currentBalance > 0) {
      await AccountRepository.transferFunds(accountId, targetAccountId, account.currentBalance);
    }

    if (account.isDefault) {
      const activeAccounts = await db.accounts
        .filter((a) => !a.isDeleted && a.id !== accountId)
        .toArray();
      if (activeAccounts.length > 0) {
        const now = Date.now();
        await db.accounts.update(activeAccounts[0].id, { isDefault: true, clientUpdatedAt: now });
        await SyncQueue.enqueue('accounts', activeAccounts[0].id, 'UPDATE', { id: activeAccounts[0].id, isDefault: true, clientUpdatedAt: now });
      }
    }

    await AccountRepository.softDelete(accountId);
  }
}
