import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../db';
import { AccountRepository } from '../AccountRepository';
import { TransactionRepository } from '../TransactionRepository';
import { DueRepository } from '../DueRepository';
import { PersonRepository } from '../PersonRepository';
import { isSplitTransaction } from '../../types';

describe('Dexie Database & Repositories (Phase 1)', () => {
  beforeEach(async () => {
    await db.accounts.clear();
    await db.transactions.clear();
    await db.debts.clear();
    await db.people.clear();
  });

  describe('AccountRepository', () => {
    it('creates accounts and manages default account single-instance invariant', async () => {
      const acc1 = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'HDFC Bank',
        type: 'BANK',
        currentBalance: 5000,
        isDefault: true,
      });

      expect(acc1.id).toBeDefined();
      expect(acc1.isDefault).toBe(true);

      const defaultAcc1 = await AccountRepository.getDefaultAccount();
      expect(defaultAcc1?.id).toBe(acc1.id);

      // Create a second default account; should unset acc1 as default
      const acc2 = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Cash',
        type: 'CASH',
        currentBalance: 1000,
        isDefault: true,
      });

      const defaultAcc2 = await AccountRepository.getDefaultAccount();
      expect(defaultAcc2?.id).toBe(acc2.id);

      const accounts = await AccountRepository.getAccounts();
      expect(accounts.length).toBe(2);
      const acc1Updated = accounts.find((a) => a.id === acc1.id);
      expect(acc1Updated?.isDefault).toBe(false);
    });

    it('setBalance overrides balance absolutely (ground truth)', async () => {
      const acc = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Wallet',
        type: 'UPI_WALLET',
        currentBalance: 500,
        isDefault: true,
      });

      await AccountRepository.setBalance(acc.id, 1200);

      const accounts = await AccountRepository.getAccounts();
      expect(accounts[0].currentBalance).toBe(1200);
    });

    it('softDelete excludes account from getAccounts', async () => {
      const acc = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Savings',
        type: 'BANK',
        currentBalance: 2000,
        isDefault: false,
      });

      await AccountRepository.softDelete(acc.id);

      const accounts = await AccountRepository.getAccounts();
      expect(accounts.length).toBe(0);
    });

    it('transferFunds transfers money between accounts and records transactions', async () => {
      const acc1 = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'HDFC',
        type: 'BANK',
        currentBalance: 5000,
        isDefault: true,
      });

      const acc2 = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Cash',
        type: 'CASH',
        currentBalance: 1000,
        isDefault: false,
      });

      await AccountRepository.transferFunds(acc1.id, acc2.id, 1500);

      const accounts = await AccountRepository.getAccounts();
      const updated1 = accounts.find((a) => a.id === acc1.id);
      const updated2 = accounts.find((a) => a.id === acc2.id);

      expect(updated1?.currentBalance).toBe(3500);
      expect(updated2?.currentBalance).toBe(2500);

      const txs = await TransactionRepository.getTransactions();
      expect(txs.length).toBe(1);
      expect(txs[0].label).toBe('Transfer: HDFC → Cash');
      expect(txs[0].mutationType).toBe('TRANSFER');
    });

    it('deleteAccountWithReallocation transfers balance and soft deletes account', async () => {
      const acc1 = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Old Bank',
        type: 'BANK',
        currentBalance: 3000,
        isDefault: true,
      });

      const acc2 = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'New Bank',
        type: 'BANK',
        currentBalance: 2000,
        isDefault: false,
      });

      await AccountRepository.deleteAccountWithReallocation(acc1.id, acc2.id);

      const accounts = await AccountRepository.getAccounts();
      expect(accounts.length).toBe(1);
      expect(accounts[0].id).toBe(acc2.id);
      expect(accounts[0].currentBalance).toBe(5000);
      expect(accounts[0].isDefault).toBe(true);
    });
  });

  describe('TransactionRepository', () => {
    it('deducts balance on DEBIT and adds balance on CREDIT', async () => {
      const acc = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Cash',
        type: 'CASH',
        currentBalance: 1000,
        isDefault: true,
      });

      // DEBIT 200
      await TransactionRepository.addTransaction({
        userId: 'user-1',
        accountId: acc.id,
        amount: 200,
        label: 'Groceries',
        mutationType: 'DEBIT',
        timestamp: Date.now(),
      });

      let updatedAccounts = await AccountRepository.getAccounts();
      expect(updatedAccounts[0].currentBalance).toBe(800);

      // CREDIT 500
      await TransactionRepository.addTransaction({
        userId: 'user-1',
        accountId: acc.id,
        amount: 500,
        label: 'Salary Refund',
        mutationType: 'CREDIT',
        timestamp: Date.now(),
      });

      updatedAccounts = await AccountRepository.getAccounts();
      expect(updatedAccounts[0].currentBalance).toBe(1300);
    });

    it('does NOT deduct balance when mutationType is RECORD_ONLY', async () => {
      const acc = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Cash',
        type: 'CASH',
        currentBalance: 1000,
        isDefault: true,
      });

      await TransactionRepository.addTransaction({
        userId: 'user-1',
        accountId: acc.id,
        amount: 300,
        label: 'External Expense',
        mutationType: 'RECORD_ONLY',
        timestamp: Date.now(),
      });

      const updatedAccounts = await AccountRepository.getAccounts();
      expect(updatedAccounts[0].currentBalance).toBe(1000);

      const txs = await TransactionRepository.getTransactions();
      expect(txs.length).toBe(1);
      expect(txs[0].mutationType).toBe('RECORD_ONLY');
    });

    it('deducts balance when converting RECORD_ONLY to DEBIT via updateTransaction', async () => {
      const acc = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Bank',
        type: 'BANK',
        currentBalance: 5000,
        isDefault: true,
      });

      const tx = await TransactionRepository.addTransaction({
        userId: 'user-1',
        accountId: acc.id,
        amount: 400,
        label: 'Dinner Record',
        mutationType: 'RECORD_ONLY',
        timestamp: Date.now(),
      });

      let updatedAccounts = await AccountRepository.getAccounts();
      expect(updatedAccounts[0].currentBalance).toBe(5000);

      await TransactionRepository.updateTransaction(
        tx.id,
        {
          userId: 'user-1',
          accountId: acc.id,
          amount: 400,
          label: 'Dinner Expense',
          mutationType: 'DEBIT',
          timestamp: Date.now(),
        },
        { revertOldDebit: false }
      );

      updatedAccounts = await AccountRepository.getAccounts();
      expect(updatedAccounts[0].currentBalance).toBe(4600);
    });

    it('softDeleteAndRevertBalance on TRANSFER reverts both source (+amount) and destination (-amount) balances', async () => {
      const acc1 = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'HDFC',
        type: 'BANK',
        currentBalance: 5000,
        isDefault: true,
      });

      const acc2 = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Cash',
        type: 'CASH',
        currentBalance: 1000,
        isDefault: false,
      });

      // Transfer 1500 from HDFC to Cash -> balances: HDFC=3500, Cash=2500
      await AccountRepository.transferFunds(acc1.id, acc2.id, 1500);

      let accounts = await AccountRepository.getAccounts();
      expect(accounts.find((a) => a.id === acc1.id)?.currentBalance).toBe(3500);
      expect(accounts.find((a) => a.id === acc2.id)?.currentBalance).toBe(2500);

      const txs = await TransactionRepository.getTransactions();
      expect(txs.length).toBe(1);
      expect(txs[0].mutationType).toBe('TRANSFER');

      // Soft delete & revert transfer
      await TransactionRepository.softDeleteAndRevertBalance(txs[0].id);

      accounts = await AccountRepository.getAccounts();
      expect(accounts.find((a) => a.id === acc1.id)?.currentBalance).toBe(5000);
      expect(accounts.find((a) => a.id === acc2.id)?.currentBalance).toBe(1000);
    });
  });

  describe('DueRepository', () => {
    it('OWED_BY_CONTACT with balanceDeductible: true deducts account balance on creation', async () => {
      await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Cash',
        type: 'CASH',
        currentBalance: 1000,
        isDefault: true,
      });

      const person = await PersonRepository.createPerson('Rahul');

      await DueRepository.createDebt({
        userId: 'user-1',
        personId: person.id,
        personName: person.name,
        label: 'Chai & Snacks',
        amount: 150,
        remainingAmount: 150,
        direction: 'OWED_BY_CONTACT',
        balanceDeductible: true,
        status: 'UNSETTLED',
      });

      const updatedAccounts = await AccountRepository.getAccounts();
      expect(updatedAccounts[0].currentBalance).toBe(850);
    });

    it('OWED_BY_CONTACT with balanceDeductible: false does NOT deduct account balance', async () => {
      await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Cash',
        type: 'CASH',
        currentBalance: 1000,
        isDefault: true,
      });

      const person = await PersonRepository.createPerson('Priya');

      await DueRepository.createDebt({
        userId: 'user-1',
        personId: person.id,
        personName: person.name,
        label: 'Lent Money',
        amount: 200,
        remainingAmount: 200,
        direction: 'OWED_BY_CONTACT',
        balanceDeductible: false,
        status: 'UNSETTLED',
      });

      const updatedAccounts = await AccountRepository.getAccounts();
      expect(updatedAccounts[0].currentBalance).toBe(1000);
    });

    it('settleDebt credits settlement account for OWED_BY_CONTACT and logs audit transaction', async () => {
      const acc = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Bank',
        type: 'BANK',
        currentBalance: 500,
        isDefault: true,
      });

      const person = await PersonRepository.createPerson('Amit');

      const debt = await DueRepository.createDebt({
        userId: 'user-1',
        personId: person.id,
        personName: person.name,
        label: 'Dinner Split',
        amount: 400,
        remainingAmount: 400,
        direction: 'OWED_BY_CONTACT',
        balanceDeductible: false,
        status: 'UNSETTLED',
      });

      await DueRepository.settleDebt(debt.id, acc.id);

      const unsettled = await DueRepository.getUnsettledDebts();
      expect(unsettled.length).toBe(0);

      const updatedAccounts = await AccountRepository.getAccounts();
      expect(updatedAccounts[0].currentBalance).toBe(900); // 500 + 400

      const txs = await TransactionRepository.getTransactions();
      expect(txs.length).toBe(1);
      expect(txs[0].mutationType).toBe('CREDIT');
      expect(txs[0].label).toBe('Settled Due: Dinner Split');
    });

    it('settleDebt debits settlement account for OWED_TO_CONTACT and logs audit transaction', async () => {
      const acc = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Bank',
        type: 'BANK',
        currentBalance: 1000,
        isDefault: true,
      });

      const person = await PersonRepository.createPerson('Karan');

      const debt = await DueRepository.createDebt({
        userId: 'user-1',
        personId: person.id,
        personName: person.name,
        label: 'Borrowed for Cab',
        amount: 300,
        remainingAmount: 300,
        direction: 'OWED_TO_CONTACT',
        balanceDeductible: false,
        status: 'UNSETTLED',
      });

      await DueRepository.settleDebt(debt.id, acc.id);

      const updatedAccounts = await AccountRepository.getAccounts();
      expect(updatedAccounts[0].currentBalance).toBe(700); // 1000 - 300

      const txs = await TransactionRepository.getTransactions();
      expect(txs.length).toBe(1);
      expect(txs[0].mutationType).toBe('DEBIT');
      expect(txs[0].label).toBe('Paid Due: Borrowed for Cab');
    });

    it('settleDebt supports partial settlement and updates remainingAmount', async () => {
      const acc = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'HDFC',
        type: 'BANK',
        currentBalance: 2000,
        isDefault: true,
      });

      const person = await PersonRepository.createPerson('Rahul');

      const debt = await DueRepository.createDebt({
        userId: 'user-1',
        personId: person.id,
        personName: person.name,
        label: 'Trip Split',
        amount: 1000,
        remainingAmount: 1000,
        direction: 'OWED_BY_CONTACT',
        balanceDeductible: false,
        status: 'UNSETTLED',
      });

      // Partially settle 400 out of 1000
      const res = await DueRepository.settleDebt(debt.id, acc.id, 400);

      expect(res.fullySettled).toBe(false);
      expect(res.remainingAmount).toBe(600);

      const unsettled = await DueRepository.getUnsettledDebts();
      expect(unsettled.length).toBe(1);
      expect(unsettled[0].remainingAmount).toBe(600);
      expect(unsettled[0].status).toBe('UNSETTLED');

      const updatedAccounts = await AccountRepository.getAccounts();
      expect(updatedAccounts[0].currentBalance).toBe(2400); // 2000 + 400
    });

    it('updateDebt updates debt properties', async () => {
      const person = await PersonRepository.createPerson('Vikram');

      const debt = await DueRepository.createDebt({
        userId: 'user-1',
        personId: person.id,
        personName: person.name,
        label: 'Movie Ticket',
        amount: 250,
        remainingAmount: 250,
        direction: 'OWED_BY_CONTACT',
        balanceDeductible: false,
        status: 'UNSETTLED',
      });

      await DueRepository.updateDebt(debt.id, { label: 'IMAX Ticket', amount: 350 });

      const allDebts = await DueRepository.getDebts();
      const updated = allDebts.find((d) => d.id === debt.id);
      expect(updated?.label).toBe('IMAX Ticket');
      expect(updated?.amount).toBe(350);
    });

    it('OWED_TO_CONTACT with balanceDeductible: true does NOT deduct balance on creation', async () => {
      await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Cash',
        type: 'CASH',
        currentBalance: 1000,
        isDefault: true,
      });

      const person = await PersonRepository.createPerson('Rohan');

      await DueRepository.createDebt({
        userId: 'user-1',
        personId: person.id,
        personName: person.name,
        label: 'Borrowed Money',
        amount: 300,
        remainingAmount: 300,
        direction: 'OWED_TO_CONTACT',
        balanceDeductible: true,
        status: 'UNSETTLED',
      });

      const updatedAccounts = await AccountRepository.getAccounts();
      expect(updatedAccounts[0].currentBalance).toBe(1000); // balance untouched on creation
    });

    it('updateDebt reverts old balance effect and applies new balance effect', async () => {
      await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Bank',
        type: 'BANK',
        currentBalance: 2000,
        isDefault: true,
      });

      const person = await PersonRepository.createPerson('Neha');

      // Create due of 500 (deducts 500 -> 1500)
      const debt = await DueRepository.createDebt({
        userId: 'user-1',
        personId: person.id,
        personName: person.name,
        label: 'Dinner',
        amount: 500,
        remainingAmount: 500,
        direction: 'OWED_BY_CONTACT',
        balanceDeductible: true,
        status: 'UNSETTLED',
      });

      let accounts = await AccountRepository.getAccounts();
      expect(accounts[0].currentBalance).toBe(1500);

      // Update due amount to 800 (reverts 500 -> 2000, deducts 800 -> 1200)
      await DueRepository.updateDebt(
        debt.id,
        { amount: 800, remainingAmount: 800 },
        debt
      );

      accounts = await AccountRepository.getAccounts();
      expect(accounts[0].currentBalance).toBe(1200);
    });

    it('softDelete on Due with OWED_BY_CONTACT & balanceDeductible restores balance', async () => {
      await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Bank',
        type: 'BANK',
        currentBalance: 1000,
        isDefault: true,
      });

      const person = await PersonRepository.createPerson('Anik');

      const debt = await DueRepository.createDebt({
        userId: 'user-1',
        personId: person.id,
        personName: person.name,
        label: 'Lent Money',
        amount: 400,
        remainingAmount: 400,
        direction: 'OWED_BY_CONTACT',
        balanceDeductible: true,
        status: 'UNSETTLED',
      });

      let accounts = await AccountRepository.getAccounts();
      expect(accounts[0].currentBalance).toBe(600);

      await DueRepository.softDelete(debt.id);

      accounts = await AccountRepository.getAccounts();
      expect(accounts[0].currentBalance).toBe(1000); // restored
    });

    it('updateTransaction on CREDIT transaction reverts old credit and applies new credit', async () => {
      const acc = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Bank',
        type: 'BANK',
        currentBalance: 1000,
        isDefault: true,
      });

      // Add CREDIT 500 -> balance becomes 1500
      const creditTx = await TransactionRepository.addTransaction({
        userId: 'user-1',
        accountId: acc.id,
        amount: 500,
        label: 'Bonus',
        mutationType: 'CREDIT',
        timestamp: Date.now(),
      });

      let accounts = await AccountRepository.getAccounts();
      expect(accounts[0].currentBalance).toBe(1500);

      // Edit CREDIT 500 to CREDIT 700 -> reverts 500, applies 700 -> balance becomes 1700
      await TransactionRepository.updateTransaction(
        creditTx.id,
        {
          userId: 'user-1',
          accountId: acc.id,
          amount: 700,
          label: 'Updated Bonus',
          mutationType: 'CREDIT',
          timestamp: Date.now(),
        }
      );

      accounts = await AccountRepository.getAccounts();
      expect(accounts[0].currentBalance).toBe(1700);
    });
  });

  describe('PersonRepository', () => {
    it('creates person with avatarSeed and colorTheme', async () => {
      const person = await PersonRepository.createPerson('Sneha');
      expect(person.id).toBeDefined();
      expect(person.avatarSeed).toBeDefined();
      expect(person.colorTheme).toBeDefined();

      const people = await PersonRepository.getPeople();
      expect(people.length).toBe(1);
      expect(people[0].name).toBe('Sneha');
    });
  });

  describe('Split Payment Transactions', () => {
    it('addTransaction with splits debits each account and sets accountId to null', async () => {
      const acc1 = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Cash',
        type: 'CASH',
        currentBalance: 1000,
        isDefault: true,
      });
      const acc2 = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Bank',
        type: 'BANK',
        currentBalance: 2000,
        isDefault: false,
      });

      const tx = await TransactionRepository.addTransaction({
        userId: 'user-1',
        accountId: acc1.id, // should be overridden to null by splits
        amount: 150,
        label: 'Groceries Split',
        mutationType: 'DEBIT',
        timestamp: Date.now(),
        splits: [
          { accountId: acc1.id, amount: 100 },
          { accountId: acc2.id, amount: 50 },
        ],
      });

      expect(tx.accountId).toBeNull();
      expect(tx.splits).toHaveLength(2);
      expect(isSplitTransaction(tx)).toBe(true);

      const accounts = await AccountRepository.getAccounts();
      expect(accounts.find((a) => a.id === acc1.id)?.currentBalance).toBe(900);
      expect(accounts.find((a) => a.id === acc2.id)?.currentBalance).toBe(1950);
    });

    it('addTransaction throws if split amounts do not equal total amount', async () => {
      const acc1 = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Cash',
        type: 'CASH',
        currentBalance: 1000,
        isDefault: true,
      });
      const acc2 = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Bank',
        type: 'BANK',
        currentBalance: 2000,
        isDefault: false,
      });

      await expect(
        TransactionRepository.addTransaction({
          userId: 'user-1',
          accountId: null,
          amount: 150,
          label: 'Mismatched Split',
          mutationType: 'DEBIT',
          timestamp: Date.now(),
          splits: [
            { accountId: acc1.id, amount: 100 },
            { accountId: acc2.id, amount: 100 }, // sum 200 != 150
          ],
        })
      ).rejects.toThrow('Split legs sum must equal total amount');

      // Balances remain untouched
      const accounts = await AccountRepository.getAccounts();
      expect(accounts.find((a) => a.id === acc1.id)?.currentBalance).toBe(1000);
      expect(accounts.find((a) => a.id === acc2.id)?.currentBalance).toBe(2000);
    });

    it('updateTransaction reverts old split legs and applies new split legs', async () => {
      const acc1 = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Cash',
        type: 'CASH',
        currentBalance: 1000,
        isDefault: true,
      });
      const acc2 = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Bank',
        type: 'BANK',
        currentBalance: 2000,
        isDefault: false,
      });

      // Create split: Cash 100, Bank 50 (balances: Cash=900, Bank=1950)
      const tx = await TransactionRepository.addTransaction({
        userId: 'user-1',
        accountId: null,
        amount: 150,
        label: 'Dinner',
        mutationType: 'DEBIT',
        timestamp: Date.now(),
        splits: [
          { accountId: acc1.id, amount: 100 },
          { accountId: acc2.id, amount: 50 },
        ],
      });

      // Update split: Cash 30, Bank 120 (total 150)
      await TransactionRepository.updateTransaction(tx.id, {
        userId: 'user-1',
        accountId: null,
        amount: 150,
        label: 'Updated Dinner',
        mutationType: 'DEBIT',
        timestamp: Date.now(),
        splits: [
          { accountId: acc1.id, amount: 30 },
          { accountId: acc2.id, amount: 120 },
        ],
      });

      const accounts = await AccountRepository.getAccounts();
      expect(accounts.find((a) => a.id === acc1.id)?.currentBalance).toBe(970); // 1000 - 30
      expect(accounts.find((a) => a.id === acc2.id)?.currentBalance).toBe(1880); // 2000 - 120
    });

    it('softDeleteAndRevertBalance restores balance for each split leg', async () => {
      const acc1 = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Cash',
        type: 'CASH',
        currentBalance: 1000,
        isDefault: true,
      });
      const acc2 = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Bank',
        type: 'BANK',
        currentBalance: 2000,
        isDefault: false,
      });

      const tx = await TransactionRepository.addTransaction({
        userId: 'user-1',
        accountId: null,
        amount: 200,
        label: 'Shopping',
        mutationType: 'DEBIT',
        timestamp: Date.now(),
        splits: [
          { accountId: acc1.id, amount: 120 },
          { accountId: acc2.id, amount: 80 },
        ],
      });

      let accounts = await AccountRepository.getAccounts();
      expect(accounts.find((a) => a.id === acc1.id)?.currentBalance).toBe(880);
      expect(accounts.find((a) => a.id === acc2.id)?.currentBalance).toBe(1920);

      await TransactionRepository.softDeleteAndRevertBalance(tx.id);

      accounts = await AccountRepository.getAccounts();
      expect(accounts.find((a) => a.id === acc1.id)?.currentBalance).toBe(1000);
      expect(accounts.find((a) => a.id === acc2.id)?.currentBalance).toBe(2000);
    });

    it('settleDebtWithSplits debits multiple accounts and marks debt SETTLED', async () => {
      const acc1 = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Cash',
        type: 'CASH',
        currentBalance: 1000,
        isDefault: true,
      });
      const acc2 = await AccountRepository.createAccount({
        userId: 'user-1',
        name: 'Bank',
        type: 'BANK',
        currentBalance: 2000,
        isDefault: false,
      });

      const person = await PersonRepository.createPerson('Karan');

      const debt = await DueRepository.createDebt({
        userId: 'user-1',
        personId: person.id,
        personName: person.name,
        label: 'Cab Split',
        amount: 300,
        remainingAmount: 300,
        direction: 'OWED_TO_CONTACT',
        balanceDeductible: false,
        status: 'UNSETTLED',
      });

      const res = await DueRepository.settleDebtWithSplits(debt.id, [
        { accountId: acc1.id, amount: 200 },
        { accountId: acc2.id, amount: 100 },
      ]);

      expect(res.fullySettled).toBe(true);

      const accounts = await AccountRepository.getAccounts();
      expect(accounts.find((a) => a.id === acc1.id)?.currentBalance).toBe(800); // 1000 - 200
      expect(accounts.find((a) => a.id === acc2.id)?.currentBalance).toBe(1900); // 2000 - 100

      const txs = await TransactionRepository.getTransactions();
      expect(txs.length).toBe(1);
      expect(txs[0].accountId).toBeNull();
      expect(txs[0].splits).toHaveLength(2);
      expect(txs[0].mutationType).toBe('DEBIT');
    });

    it('isSplitTransaction helper returns true only for splits.length > 1', () => {
      expect(isSplitTransaction({ splits: [{ accountId: '1', amount: 10 }, { accountId: '2', amount: 20 }] } as any)).toBe(true);
      expect(isSplitTransaction({ splits: [{ accountId: '1', amount: 30 }] } as any)).toBe(false);
      expect(isSplitTransaction({ splits: [] } as any)).toBe(false);
      expect(isSplitTransaction({} as any)).toBe(false);
    });
  });
});

