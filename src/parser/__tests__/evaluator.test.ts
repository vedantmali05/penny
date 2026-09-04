import { describe, it, expect } from 'vitest';
import { evaluateExpression, evaluateMath, parseMultiExpression } from '../evaluator';
import { buildMutationIntent, matchAccount, calculateDiceCoefficient } from '../intentMapper';
import { parseBatch, isDateHeader } from '../batchParser';
import type { Account } from '../../types';

describe('Parser & Evaluator Engine (Phase 2)', () => {
  describe('evaluateMath', () => {
    it('evaluates arithmetic expressions with operator precedence', () => {
      expect(evaluateMath('20*3 + 15')).toBe(75);
      expect(evaluateMath('25+18+23')).toBe(66);
      expect(evaluateMath('2 + 3 * 4')).toBe(14);
      expect(evaluateMath('(10 + 20) / 3')).toBe(10);
      expect(evaluateMath('170')).toBe(170);
      expect(evaluateMath('500')).toBe(500);
      expect(evaluateMath('50.75 - 10.25')).toBe(40.5);
    });

    it('returns null for division by zero or invalid syntax', () => {
      expect(evaluateMath('10 / 0')).toBeNull();
      expect(evaluateMath('10 + + 5')).toBeNull();
      expect(evaluateMath('hello')).toBeNull();
    });
  });

  describe('evaluateExpression - Spec §4.2 Examples', () => {
    it('Example 1: "20*3 + 15 Chai @Cash"', () => {
      const res = evaluateExpression('20*3 + 15 Chai @Cash');
      expect(res.amount).toBe(75);
      expect(res.rawExpression).toBe('20*3 + 15');
      expect(res.label).toBe('Chai');
      expect(res.accountTag).toBe('Cash');
    });

    it('Example 2: "170 Oats + Dahi"', () => {
      const res = evaluateExpression('170 Oats + Dahi');
      expect(res.amount).toBe(170);
      expect(res.rawExpression).toBeUndefined();
      expect(res.label).toBe('Oats + Dahi');
      expect(res.accountTag).toBeUndefined();
    });

    it('Example 3: "25+18+23 Metro @Bank"', () => {
      const res = evaluateExpression('25+18+23 Metro @Bank');
      expect(res.amount).toBe(66);
      expect(res.rawExpression).toBe('25+18+23');
      expect(res.label).toBe('Metro');
      expect(res.accountTag).toBe('Bank');
    });

    it('Example 4: "500 Petrol"', () => {
      const res = evaluateExpression('500 Petrol');
      expect(res.amount).toBe(500);
      expect(res.rawExpression).toBeUndefined();
      expect(res.label).toBe('Petrol');
      expect(res.accountTag).toBeUndefined();
    });

    it('handles numeric quantity in label: "30 3 Kitkats"', () => {
      const res = evaluateExpression('30 3 Kitkats');
      expect(res.amount).toBe(30);
      expect(res.rawExpression).toBeUndefined();
      expect(res.label).toBe('3 Kitkats');
    });

    it('handles numeric labels correctly: "23 4"', () => {
      const res = evaluateExpression('23 4');
      expect(res.amount).toBe(23);
      expect(res.rawExpression).toBeUndefined();
      expect(res.label).toBe('4');
      expect(res.hasValidLabel).toBe(true);
    });

    it('flags missing label for numeric inputs like "27"', () => {
      const res = evaluateExpression('27');
      expect(res.amount).toBe(27);
      expect(res.rawExpression).toBeUndefined();
      expect(res.label).toBe('');
      expect(res.hasValidLabel).toBe(false);
    });
  });

  describe('parseMultiExpression', () => {
    it('parses single expression into 1 item', () => {
      const results = parseMultiExpression('25+18+23 Metro @Bank');
      expect(results.length).toBe(1);
      expect(results[0].amount).toBe(66);
      expect(results[0].label).toBe('Metro');
    });

    it('parses comma-separated expressions into distinct items', () => {
      const results = parseMultiExpression('25+18+23 Metro @Bank, 100 Coffee, 15 Chai @Cash');
      expect(results.length).toBe(3);
      expect(results[0].amount).toBe(66);
      expect(results[0].label).toBe('Metro');
      expect(results[1].amount).toBe(100);
      expect(results[1].label).toBe('Coffee');
      expect(results[2].amount).toBe(15);
      expect(results[2].label).toBe('Chai');
      expect(results[2].accountTag).toBe('Cash');
    });

    it('parses newline-separated expressions into distinct items', () => {
      const results = parseMultiExpression('500 Petrol\n170 Oats + Dahi\n30 3 Kitkats');
      expect(results.length).toBe(3);
      expect(results[0].amount).toBe(500);
      expect(results[0].label).toBe('Petrol');
      expect(results[1].amount).toBe(170);
      expect(results[1].label).toBe('Oats + Dahi');
      expect(results[2].amount).toBe(30);
      expect(results[2].label).toBe('3 Kitkats');
    });
  });


  describe('intentMapper & Account Fuzzy Matching', () => {
    const mockAccounts: Account[] = [
      {
        id: 'acc-1',
        userId: 'user-1',
        name: 'Cash',
        type: 'CASH',
        currentBalance: 1000,
        isDefault: true,
        clientUpdatedAt: 1,
        isDeleted: false,
      },
      {
        id: 'acc-2',
        userId: 'user-1',
        name: 'HDFC Bank',
        type: 'BANK',
        currentBalance: 5000,
        isDefault: false,
        clientUpdatedAt: 1,
        isDeleted: false,
      },
      {
        id: 'acc-3',
        userId: 'user-1',
        name: 'PhonePe Wallet',
        type: 'UPI_WALLET',
        currentBalance: 200,
        isDefault: false,
        clientUpdatedAt: 1,
        isDeleted: false,
      },
    ];

    it('matches exact account name case-insensitively', () => {
      const acc = matchAccount('Cash', mockAccounts);
      expect(acc?.id).toBe('acc-1');
    });

    it('matches prefix account name (e.g. @HDFC -> HDFC Bank)', () => {
      const acc = matchAccount('HDFC', mockAccounts);
      expect(acc?.id).toBe('acc-2');
    });

    it('matches via prefix/Dice score for fuzzy names (e.g. @PhonePe -> PhonePe Wallet)', () => {
      const acc = matchAccount('PhonePe', mockAccounts);
      expect(acc?.id).toBe('acc-3');
    });

    it('falls back to default account when tag is missing or unrecognized', () => {
      const fallbackAcc = matchAccount('NonExistentBank', mockAccounts);
      expect(fallbackAcc?.id).toBe('acc-1');

      const noTagAcc = matchAccount(undefined, mockAccounts);
      expect(noTagAcc?.id).toBe('acc-1');
    });

    it('builds typed MutationIntent', () => {
      const parsed = evaluateExpression('20*3 + 15 Chai @HDFC');
      const intent = buildMutationIntent(parsed, mockAccounts, 'DEBIT');

      expect(intent.amount).toBe(75);
      expect(intent.rawExpression).toBe('20*3 + 15');
      expect(intent.label).toBe('Chai');
      expect(intent.accountId).toBe('acc-2');
      expect(intent.mutationType).toBe('DEBIT');
      expect(intent.metadata?.tagAccountName).toBe('HDFC');
    });

    it('calculates Dice similarity correctly', () => {
      expect(calculateDiceCoefficient('UPI Wallet', 'Wallet')).toBeGreaterThanOrEqual(0.7);
      expect(calculateDiceCoefficient('Apple', 'Banana')).toBeLessThan(0.3);
    });
  });

  describe('batchParser', () => {
    it('identifies valid date section headers', () => {
      expect(isDateHeader('Sun, Aug 30, 2026')).toBe(true);
      expect(isDateHeader('Aug 30, 2026')).toBe(true);
      expect(isDateHeader('2026-08-30')).toBe(true);
      expect(isDateHeader('500 Petrol')).toBe(false);
    });

    it('groups multi-line text input by date headers', () => {
      const rawText = `
Sun, Aug 30, 2026
20*3 + 15 Chai @Cash
500 Petrol

Mon, Aug 31, 2026
170 Oats + Dahi
25+18+23 Metro @Bank
      `;

      const groups = parseBatch(rawText);
      expect(groups.length).toBe(2);

      expect(groups[0].dateHeader).toBe('Sun, Aug 30, 2026');
      expect(groups[0].items.length).toBe(2);
      expect(groups[0].items[0].parsed.amount).toBe(75);
      expect(groups[0].items[1].parsed.label).toBe('Petrol');

      expect(groups[1].dateHeader).toBe('Mon, Aug 31, 2026');
      expect(groups[1].items.length).toBe(2);
      expect(groups[1].items[0].parsed.label).toBe('Oats + Dahi');
      expect(groups[1].items[1].parsed.amount).toBe(66);
    });
  });
});
