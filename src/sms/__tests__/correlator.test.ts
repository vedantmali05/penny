import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../../db/db';
import type { Account } from '../../types';
import { saveAccountMapping } from '../SmsAccountResolver';
import { clearAllSmsData, correlateAndPersistEvent } from '../SmsCorrelator';
import { parseSmsMessage } from '../SmsParser';

const mockAccounts: Account[] = [
  {
    id: 'acc-bom',
    userId: 'user-1',
    name: 'BOM Savings',
    type: 'BANK',
    currentBalance: 5000,
    isDefault: true,
    clientUpdatedAt: 1000,
    isDeleted: false,
  },
  {
    id: 'acc-hdfc',
    userId: 'user-1',
    name: 'HDFC',
    type: 'BANK',
    currentBalance: 3000,
    isDefault: false,
    clientUpdatedAt: 1000,
    isDeleted: false,
  },
];

describe('SmsCorrelator — Rules R1–R5 & Account Mapping', () => {
  beforeEach(async () => {
    await clearAllSmsData();
    await db.accounts.clear();
    await db.accounts.bulkAdd(mockAccounts);
  });

  it('R1: drops identical carrier duplicate SMS within 2 minutes', async () => {
    const body = 'A/c X4148 debited by Rs. 72.50 for UPI payment to PUNE METRO CCA on 28-Nov-26 RRN: 633201157085 -Bank of Maharashtra';
    const e1 = parseSmsMessage({ id: 'm1', sender: 'BMBANK', body, timestamp: 1732790000000 });
    const e2 = parseSmsMessage({ id: 'm2', sender: 'BMBANK', body, timestamp: 1732790030000 });

    const r1 = await correlateAndPersistEvent(e1, mockAccounts);
    const r2 = await correlateAndPersistEvent(e2, mockAccounts);

    expect(r1.action).toBe('CREATED');
    expect(r2.action).toBe('DROPPED');
    expect(await db.smsCandidates.count()).toBe(1);
    expect(await db.smsEvents.count()).toBe(1);
  });

  it('R2: merges events with the same RRN and transitions PENDING -> READY', async () => {
    const pending = parseSmsMessage({
      id: 'm1',
      sender: 'BMBANK',
      body: 'UPI payment of Rs. 40.00 initiated from A/c X4148 RRN: 632796969274',
      timestamp: 1732790000000,
    });
    const confirmed = parseSmsMessage({
      id: 'm2',
      sender: 'BMBANK',
      body: 'A/c X4148 debited by Rs. 40.00 for UPI payment to VENDEKIN TECHNO on 23-Nov-26 RRN: 632796969274 -Bank of Maharashtra',
      timestamp: 1732790015000,
    });

    await correlateAndPersistEvent(pending, mockAccounts);
    await correlateAndPersistEvent(confirmed, mockAccounts);

    const candidates = await db.smsCandidates.toArray();
    expect(candidates).toHaveLength(1);
    expect(candidates[0].state).toBe('READY');
    expect(candidates[0].eventIds).toHaveLength(2);
    expect(candidates[0].counterparty).toBe('VENDEKIN TECHNO');
  });

  it('R4: creates two candidates and flags possible_duplicate when distinct RRNs share amount within 10 min', async () => {
    const e1 = parseSmsMessage({
      id: 'm1',
      sender: 'BMBANK',
      body: 'A/c X4148 debited by Rs. 38.00 for UPI payment to HungerBox on 25-Nov-26 RRN: 669590474645 -Bank of Maharashtra',
      timestamp: 1732790000000,
    });
    const e2 = parseSmsMessage({
      id: 'm2',
      sender: 'BMBANK',
      body: 'A/c X4148 debited by Rs. 38.00 for UPI payment to HungerBox on 25-Nov-26 RRN: 669590474999 -Bank of Maharashtra',
      timestamp: 1732790060000,
    });

    await correlateAndPersistEvent(e1, mockAccounts);
    await correlateAndPersistEvent(e2, mockAccounts);

    const candidates = await db.smsCandidates.toArray();
    expect(candidates).toHaveLength(2);
    const second = candidates.find((c) => c.refId === '669590474999');
    expect(second?.flags).toContain('possible_duplicate');
  });

  it('R5: attaches BALANCE_ONLY to newest debit within 2 min without creating a candidate', async () => {
    const debit = parseSmsMessage({
      id: 'm1',
      sender: 'BMBANK',
      body: 'A/c X4148 debited by Rs. 40.00 for UPI payment to VENDEKIN TECHNO on 23-Nov-26 RRN: 632796969274 -Bank of Maharashtra',
      timestamp: 1732790000000,
    });
    const bal = parseSmsMessage({
      id: 'm2',
      sender: 'BMBANK',
      body: 'Available balance in A/c X4148 is Rs. 4,960.00 -Bank of Maharashtra',
      timestamp: 1732790020000,
    });

    await correlateAndPersistEvent(debit, mockAccounts);
    await correlateAndPersistEvent(bal, mockAccounts);

    const candidates = await db.smsCandidates.toArray();
    expect(candidates).toHaveLength(1);
    expect(candidates[0].eventIds).toHaveLength(2);
  });

  it('marks failed transaction as FAILED and never READY', async () => {
    const failed = parseSmsMessage({
      id: 'm1',
      sender: 'HDFCBK',
      body: 'Your UPI txn of Rs. 199.00 from HDFC Bank A/C *6661 has failed due to insufficient balance. Ref 133445263909',
      timestamp: 1732790000000,
    });
    await correlateAndPersistEvent(failed, mockAccounts);

    const candidates = await db.smsCandidates.toArray();
    expect(candidates).toHaveLength(1);
    expect(candidates[0].state).toBe('FAILED');
  });

  it('resolves UPI Lite top-up (no suffix) via sender-only mapping', async () => {
    await saveAccountMapping('bom', 'X4148', 'acc-bom');

    const lite = parseSmsMessage({
      id: 'm1',
      sender: 'MAHABK',
      body: 'UPI LITE Top-up amounting to Rs. 500.00  has been successful. RRN : 102643655844 - Bank of Maharashtra',
      timestamp: 1732790000000,
    });

    await correlateAndPersistEvent(lite, mockAccounts);
    const candidates = await db.smsCandidates.toArray();
    expect(candidates).toHaveLength(1);
    expect(candidates[0].accountId).toBe('acc-bom');
    expect(candidates[0].counterparty).toBe('UPI Lite');
  });

  it('creates needs_attention REVERSED candidate when reversal arrives for an APPROVED transaction', async () => {
    const debit = parseSmsMessage({
      id: 'm1',
      sender: 'BMBANK',
      body: 'A/c X4148 debited by Rs. 70.83 for UPI payment to PUNE MAHANAGAR on 22-Nov-26 RRN: 669258758955 -Bank of Maharashtra',
      timestamp: 1732790000000,
    });
    const res = await correlateAndPersistEvent(debit, mockAccounts);
    await db.smsCandidates.update(res.candidateId!, { state: 'APPROVED', transactionId: 'tx-123' });

    const reversal = parseSmsMessage({
      id: 'm2',
      sender: 'BMBANK',
      body: 'Rs. 70.83 reversed to A/c X4148 for failed UPI RRN: 669258758955 -Bank of Maharashtra',
      timestamp: 1732790600000,
    });
    await correlateAndPersistEvent(reversal, mockAccounts);

    const candidates = await db.smsCandidates.toArray();
    expect(candidates).toHaveLength(2);
    const attention = candidates.find((c) => c.state === 'REVERSED');
    expect(attention).toBeDefined();
    expect(attention?.flags).toContain('needs_attention');
    expect(attention?.transactionId).toBe('tx-123');
  });

  it('matches HDFC *6661 and XX6661 to the same mapped account', async () => {
    await saveAccountMapping('hdfc', '6661', 'acc-hdfc');

    const credit = parseSmsMessage({
      id: 'm1',
      sender: 'HDFCBK',
      body: 'Credit Alert! Rs.100.00 credited to HDFC Bank A/c XX6661 on 28-11-26 from VPA *05-1@okicici (UPI 669874816046)',
      timestamp: 1732790000000,
    });
    await correlateAndPersistEvent(credit, mockAccounts);

    const candidates = await db.smsCandidates.toArray();
    expect(candidates).toHaveLength(1);
    expect(candidates[0].accountId).toBe('acc-hdfc');
    expect(candidates[0].direction).toBe('CREDIT');
  });
});
