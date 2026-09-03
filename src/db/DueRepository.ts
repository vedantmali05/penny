import { v4 as uuidv4 } from 'uuid';
import { db } from './db';
import type { Due } from '../types';
import { AccountRepository } from './AccountRepository';
import { TransactionRepository } from './TransactionRepository';
import { SyncQueue } from '../sync/SyncQueue';

export class DueRepository {
  static async createDebt(
    data: Omit<Due, 'id' | 'clientUpdatedAt' | 'isDeleted'>,
    sourceAccountId?: string
  ): Promise<Due> {
    const now = Date.now();
    const newDebt: Due = {
      ...data,
      id: uuidv4(),
      clientUpdatedAt: now,
      isDeleted: false,
    };

    await db.transaction('rw', db.debts, db.accounts, db.syncQueue, async () => {
      await db.debts.add(newDebt);
      await SyncQueue.enqueue('debts', newDebt.id, 'INSERT', newDebt);

      if (newDebt.balanceDeductible) {
        let accountId = sourceAccountId;
        if (!accountId) {
          const defaultAcc = await AccountRepository.getDefaultAccount();
          if (defaultAcc) {
            accountId = defaultAcc.id;
          } else {
            const allAccounts = await AccountRepository.getAccounts();
            if (allAccounts.length > 0) {
              accountId = allAccounts[0].id;
            }
          }
        }
        if (accountId) {
          const delta = newDebt.direction === 'OWED_BY_CONTACT' ? -newDebt.amount : newDebt.amount;
          await AccountRepository.adjustBalance(accountId, delta);
        }
      }
    });

    return newDebt;
  }

  static async updateDebt(
    debtId: string,
    updates: Partial<Omit<Due, 'id' | 'clientUpdatedAt' | 'isDeleted'>>
  ): Promise<void> {
    const now = Date.now();
    await db.transaction('rw', db.debts, db.syncQueue, async () => {
      const updatePayload = {
        ...updates,
        clientUpdatedAt: now,
      };
      await db.debts.update(debtId, updatePayload);
      await SyncQueue.enqueue('debts', debtId, 'UPDATE', {
        id: debtId,
        ...updatePayload,
      });
    });
  }

  static async settleDebt(
    debtId: string,
    settlementAccountId: string,
    settleAmountInput?: number
  ): Promise<{ fullySettled: boolean; remainingAmount: number }> {
    const now = Date.now();
    let result = { fullySettled: true, remainingAmount: 0 };

    await db.transaction('rw', db.debts, db.accounts, db.transactions, db.syncQueue, async () => {
      const debt = await db.debts.get(debtId);
      if (debt && !debt.isDeleted && debt.status !== 'SETTLED') {
        const currentRemaining = debt.remainingAmount > 0 ? debt.remainingAmount : debt.amount;
        const actualSettleAmount =
          settleAmountInput && settleAmountInput > 0
            ? Math.min(settleAmountInput, currentRemaining)
            : currentRemaining;

        const newRemainingAmount = Math.max(0, currentRemaining - actualSettleAmount);
        const isFullySettled = newRemainingAmount === 0;
        result = { fullySettled: isFullySettled, remainingAmount: newRemainingAmount };

        const updatePayload = {
          status: isFullySettled ? ('SETTLED' as const) : ('UNSETTLED' as const),
          remainingAmount: newRemainingAmount,
          settlementAccountId,
          settledAt: isFullySettled ? now : (debt.settledAt || now),
          clientUpdatedAt: now,
        };

        await db.debts.update(debtId, updatePayload);
        await SyncQueue.enqueue('debts', debtId, 'UPDATE', {
          id: debtId,
          ...updatePayload,
        });

        const isReceive = debt.direction === 'OWED_BY_CONTACT';
        const labelPrefix = isFullySettled
          ? isReceive ? 'Settled Due' : 'Paid Due'
          : isReceive ? 'Partial Due Settlement' : 'Partial Due Payment';

        // Record settlement transaction in audit feed (which also adjusts account balance)
        await TransactionRepository.addTransaction({
          userId: debt.userId || 'local-user',
          accountId: settlementAccountId,
          amount: actualSettleAmount,
          label: `${labelPrefix}: ${debt.label}`,
          mutationType: isReceive ? 'CREDIT' : 'DEBIT',
          timestamp: now,
        });
      }
    });

    return result;
  }

  static async getDebts(): Promise<Due[]> {
    return await db.debts
      .filter((d) => !d.isDeleted)
      .reverse()
      .sortBy('clientUpdatedAt');
  }

  static async getUnsettledDebts(): Promise<Due[]> {
    return await db.debts
      .filter((d) => !d.isDeleted && d.status === 'UNSETTLED')
      .toArray();
  }

  static async softDelete(debtId: string): Promise<void> {
    const now = Date.now();
    await db.transaction('rw', db.debts, db.syncQueue, async () => {
      await db.debts.update(debtId, {
        isDeleted: true,
        clientUpdatedAt: now,
      });
      await SyncQueue.enqueue('debts', debtId, 'UPDATE', {
        id: debtId,
        isDeleted: true,
        clientUpdatedAt: now,
      });
    });
  }
}

export const DebtRepository = DueRepository;
