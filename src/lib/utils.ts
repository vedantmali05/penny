import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(timestamp: number): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(timestamp));
}

export function formatTime(timestamp: number): string {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(timestamp));
}

export function formatAmountForCopy(amount: number): string {
  if (Number.isInteger(amount)) {
    return amount.toString();
  }
  return parseFloat(amount.toFixed(2)).toString();
}

export function formatTransactionsForClipboard(transactions: { timestamp: number; amount: number; label: string }[]): string {
  if (transactions.length === 0) return '';

  const sorted = [...transactions].sort((a, b) => b.timestamp - a.timestamp);

  const groupedMap = new Map<string, { timestamp: number; amount: number; label: string }[]>();
  sorted.forEach((tx) => {
    const dateStr = formatDate(tx.timestamp);
    if (!groupedMap.has(dateStr)) {
      groupedMap.set(dateStr, []);
    }
    groupedMap.get(dateStr)!.push(tx);
  });

  const dateBlocks: string[] = [];
  groupedMap.forEach((txList, dateStr) => {
    const lines: string[] = [dateStr];
    txList.forEach((tx) => {
      const amountStr = formatAmountForCopy(tx.amount);
      lines.push(`₹${amountStr} ${tx.label}`);
    });
    dateBlocks.push(lines.join('\n'));
  });

  return dateBlocks.join('\n\n');
}
