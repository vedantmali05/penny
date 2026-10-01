import { v4 as uuidv4 } from 'uuid';
import { db } from './db';
import type { Due, Transaction, SplitLeg } from '../types';
import { getAuthUserId } from '../lib/supabase';
import { SyncQueue } from '../sync/SyncQueue';

export class DueRepository {
  static async createDebt(
    data: Omit<Due, 'id' | 'clientUpdatedAt' | 'isDeleted'>,
    sourceAccountId?: string
  ): Promise<Due> {
    const now = Date.now();

    let resolvedAccountId = sourceAccountId || data.sourceAccountId || data.settlementAccountId;
    if (!resolvedAccountId && data.balanceDeductible) {
      const defaultAcc = await db.accounts
        .filter((a) => a.isDefault && !a.isDeleted)
        .first();
      if (defaultAcc) {
        resolvedAccountId = defaultAcc.id;
      } else {
        const firstAcc = await db.accounts
          .filter((a) => !a.isDeleted)
          .first();
        if (firstAcc) resolvedAccountId = firstAcc.id;
      }
    }

    const newDebt: Due = {
      ...data,
      id: uuidv4(),
      userId: data.userId || getAuthUserId(),
      sourceAccountId: resolvedAccountId,
      clientUpdatedAt: now,
      isDeleted: false,
    };

    await db.transaction('rw', db.debts, db.accounts, db.syncQueue, async () => {
      await db.debts.add(newDebt);
      await SyncQueue.enqueue('debts', newDebt.id, 'INSERT', newDebt);

      // Only deduct balance if OWED_BY_CONTACT (you lent money) and balanceDeductible is true
      if (newDebt.balanceDeductible && newDebt.direction === 'OWED_BY_CONTACT' && resolvedAccountId) {
        const account = await db.accounts.get(resolvedAccountId);
        if (account && !account.isDeleted) {
          const newBalance = account.currentBalance - newDebt.amount;
          await db.accounts.update(resolvedAccountId, {
            currentBalance: newBalance,
            clientUpdatedAt: now,
          });
          await SyncQueue.enqueue('accounts', resolvedAccountId, 'UPDATE', {
            id: resolvedAccountId,
            currentBalance: newBalance,
            clientUpdatedAt: now,
          });
        }
      }
    });

    return newDebt;
  }

  static async updateDebt(
    debtId: string,
    updates: Partial<Omit<Due, 'id' | 'clientUpdatedAt' | 'isDeleted'>>,
    oldDebt?: Due
  ): Promise<void> {
    const now = Date.now();
    await db.transaction('rw', db.debts, db.accounts, db.syncQueue, async () => {
      const existing = oldDebt || (await db.debts.get(debtId));
      if (!existing || existing.isDeleted) return;

      // 1. Revert old balance effect if old debt had balanceDeductible && OWED_BY_CONTACT
      if (existing.balanceDeductible && existing.direction === 'OWED_BY_CONTACT') {
        const oldSourceAccountId = existing.sourceAccountId ?? existing.settlementAccountId;
        if (oldSourceAccountId) {
          const oldAccount = await db.accounts.get(oldSourceAccountId);
          if (oldAccount && !oldAccount.isDeleted) {
            const restoredBalance = oldAccount.currentBalance + existing.amount;
            await db.accounts.update(oldSourceAccountId, {
              currentBalance: restoredBalance,
              clientUpdatedAt: now,
            });
            await SyncQueue.enqueue('accounts', oldSourceAccountId, 'UPDATE', {
              id: oldSourceAccountId,
              currentBalance: restoredBalance,
              clientUpdatedAt: now,
            });
          }
        }
      }

      // Merge updates
      const updatedDebtData = {
        ...updates,
        clientUpdatedAt: now,
      };

      const newDirection = updates.direction ?? existing.direction;
      const newDeductible = updates.balanceDeductible ?? existing.balanceDeductible;
      const newAmount = updates.amount ?? existing.amount;
      const newSourceAccountId =
        updates.sourceAccountId ??
        updates.settlementAccountId ??
        existing.sourceAccountId ??
        existing.settlementAccountId;

      // 2. Apply new balance effect if new state has balanceDeductible && OWED_BY_CONTACT
      if (newDeductible && newDirection === 'OWED_BY_CONTACT' && newSourceAccountId) {
        const newAccount = await db.accounts.get(newSourceAccountId);
        if (newAccount && !newAccount.isDeleted) {
          const newBalance = newAccount.currentBalance - newAmount;
          await db.accounts.update(newSourceAccountId, {
            currentBalance: newBalance,
            clientUpdatedAt: now,
          });
          await SyncQueue.enqueue('accounts', newSourceAccountId, 'UPDATE', {
            id: newSourceAccountId,
            currentBalance: newBalance,
            clientUpdatedAt: now,
          });
        }
      }

      await db.debts.update(debtId, updatedDebtData);
      await SyncQueue.enqueue('debts', debtId, 'UPDATE', {
        id: debtId,
        ...updatedDebtData,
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

        // Add settlement transaction directly inside the outer transaction block
        const newTxId = uuidv4();
        const settlementTx: Transaction = {
          id: newTxId,
          userId: debt.userId || getAuthUserId(),
          accountId: settlementAccountId,
          amount: actualSettleAmount,
          label: `${labelPrefix}: ${debt.label}`,
          mutationType: isReceive ? 'CREDIT' : 'DEBIT',
          timestamp: now,
          clientUpdatedAt: now,
          isDeleted: false,
        };

        await db.transactions.add(settlementTx);
        await SyncQueue.enqueue('transactions', newTxId, 'INSERT', settlementTx);

        // Adjust account balance directly
        const balanceDelta = isReceive ? actualSettleAmount : -actualSettleAmount;
        const acc = await db.accounts.get(settlementAccountId);
        if (acc && !acc.isDeleted) {
          const updatedBal = acc.currentBalance + balanceDelta;
          await db.accounts.update(settlementAccountId, {
            currentBalance: updatedBal,
            clientUpdatedAt: now,
          });
          await SyncQueue.enqueue('accounts', settlementAccountId, 'UPDATE', {
            id: settlementAccountId,
            currentBalance: updatedBal,
            clientUpdatedAt: now,
          });
        }
      }
    });

    return result;
  }

  static async settleDebtWithSplits(
    debtId: string,
    splits: SplitLeg[],
    settleAmountInput?: number
  ): Promise<{ fullySettled: boolean; remainingAmount: number }> {
    const now = Date.now();
    let result = { fullySettled: true, remainingAmount: 0 };

    if (!splits || splits.length < 2) {
      throw new Error('settleDebtWithSplits requires at least 2 split legs');
    }

    const totalSplitAmount = splits.reduce((acc, leg) => acc + leg.amount, 0);

    await db.transaction('rw', db.debts, db.accounts, db.transactions, db.syncQueue, async () => {
      const debt = await db.debts.get(debtId);
      if (debt && !debt.isDeleted && debt.status !== 'SETTLED') {
        const currentRemaining = debt.remainingAmount > 0 ? debt.remainingAmount : debt.amount;
        const actualSettleAmount =
          settleAmountInput && settleAmountInput > 0
            ? Math.min(settleAmountInput, currentRemaining)
            : currentRemaining;

        if (Math.abs(totalSplitAmount - actualSettleAmount) > 0.01) {
          throw new Error('Split legs sum must equal settlement amount');
        }

        const newRemainingAmount = Math.max(0, currentRemaining - actualSettleAmount);
        const isFullySettled = newRemainingAmount === 0;
        result = { fullySettled: isFullySettled, remainingAmount: newRemainingAmount };

        const updatePayload = {
          status: isFullySettled ? ('SETTLED' as const) : ('UNSETTLED' as const),
          remainingAmount: newRemainingAmount,
          settlementAccountId: null,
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

        const newTxId = uuidv4();
        const settlementTx: Transaction = {
          id: newTxId,
          userId: debt.userId || getAuthUserId(),
          accountId: null,
          splits,
          amount: actualSettleAmount,
          label: `${labelPrefix}: ${debt.label}`,
          mutationType: isReceive ? 'CREDIT' : 'DEBIT',
          timestamp: now,
          clientUpdatedAt: now,
          isDeleted: false,
        };

        await db.transactions.add(settlementTx);
        await SyncQueue.enqueue('transactions', newTxId, 'INSERT', settlementTx);

        for (const leg of splits) {
          const balanceDelta = isReceive ? leg.amount : -leg.amount;
          const acc = await db.accounts.get(leg.accountId);
          if (acc && !acc.isDeleted) {
            const updatedBal = acc.currentBalance + balanceDelta;
            await db.accounts.update(leg.accountId, {
              currentBalance: updatedBal,
              clientUpdatedAt: now,
            });
            await SyncQueue.enqueue('accounts', leg.accountId, 'UPDATE', {
              id: leg.accountId,
              currentBalance: updatedBal,
              clientUpdatedAt: now,
            });
          }
        }
      }
    });

    return result;
  }

  static async getDebts(): Promise<Due[]> {
    const results = await db.debts
      .filter((d) => !d.isDeleted)
      .sortBy('clientUpdatedAt');
    return results.reverse();
  }

  static async getUnsettledDebts(): Promise<Due[]> {
    return await db.debts
      .filter((d) => !d.isDeleted && d.status === 'UNSETTLED')
      .toArray();
  }

  static async softDelete(debtId: string): Promise<void> {
    const now = Date.now();
    await db.transaction('rw', db.debts, db.accounts, db.syncQueue, async () => {
      const debt = await db.debts.get(debtId);
      if (!debt || debt.isDeleted) return;

      if (
        debt.balanceDeductible &&
        debt.direction === 'OWED_BY_CONTACT' &&
        debt.status === 'UNSETTLED'
      ) {
        const revertAmount = debt.remainingAmount > 0 ? debt.remainingAmount : debt.amount;
        const sourceAccountId = debt.sourceAccountId ?? debt.settlementAccountId;
        if (sourceAccountId) {
          const acc = await db.accounts.get(sourceAccountId);
          if (acc && !acc.isDeleted) {
            const restoredBalance = acc.currentBalance + revertAmount;
            await db.accounts.update(sourceAccountId, {
              currentBalance: restoredBalance,
              clientUpdatedAt: now,
            });
            await SyncQueue.enqueue('accounts', sourceAccountId, 'UPDATE', {
              id: sourceAccountId,
              currentBalance: restoredBalance,
              clientUpdatedAt: now,
            });
          }
        }
      }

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
