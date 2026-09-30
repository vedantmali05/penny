import { describe, expect, it } from 'vitest';
import { formatTransactionsForClipboard, formatAmountForCopy } from '../utils';

describe('formatAmountForCopy', () => {
  it('formats integer amounts without decimals', () => {
    expect(formatAmountForCopy(200)).toBe('200');
    expect(formatAmountForCopy(60)).toBe('60');
    expect(formatAmountForCopy(0)).toBe('0');
  });

  it('formats decimal amounts cleanly', () => {
    expect(formatAmountForCopy(200.5)).toBe('200.5');
    expect(formatAmountForCopy(205.75)).toBe('205.75');
  });
});

describe('formatTransactionsForClipboard', () => {
  it('returns empty string when given no transactions', () => {
    expect(formatTransactionsForClipboard([])).toBe('');
  });

  it('formats transactions grouped by date in reverse chronological order', () => {
    // 2026-09-19 12:00:00 local time
    const d1 = new Date(2026, 8, 19, 12, 0, 0).getTime();
    // 2026-09-18 12:00:00 local time
    const d2 = new Date(2026, 8, 18, 12, 0, 0).getTime();
    // 2026-09-17 12:00:00 local time
    const d3 = new Date(2026, 8, 17, 12, 0, 0).getTime();

    const txs = [
      { timestamp: d1, amount: 200, label: 'Haircut' },
      { timestamp: d1, amount: 60, label: 'Nashta' },
      { timestamp: d1, amount: 205, label: 'Petrol' },
      { timestamp: d2, amount: 120, label: 'Aqua' },
      { timestamp: d3, amount: 70, label: 'Lunch' },
      { timestamp: d3, amount: 90, label: 'Petrol' },
      { timestamp: d3, amount: 65, label: 'Porter Transportation' },
    ];

    const result = formatTransactionsForClipboard(txs);

    const expectedHeaderSat = new Date(d1).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const expectedHeaderFri = new Date(d2).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const expectedHeaderThu = new Date(d3).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    const expectedOutput = [
      `${expectedHeaderSat}`,
      '₹200 Haircut',
      '₹60 Nashta',
      '₹205 Petrol',
      '',
      `${expectedHeaderFri}`,
      '₹120 Aqua',
      '',
      `${expectedHeaderThu}`,
      '₹70 Lunch',
      '₹90 Petrol',
      '₹65 Porter Transportation',
    ].join('\n');

    expect(result).toBe(expectedOutput);
  });
});
