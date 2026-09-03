import React from 'react';
import { TransactionItem } from './TransactionItem';
import { formatDate, formatCurrency } from '../../lib/utils';
import type { Transaction, Account } from '../../types';

interface TransactionFeedProps {
  transactions: Transaction[];
  accounts: Account[];
  onEditTransaction?: (transaction: Transaction) => void;
}

function collapseTransferTransactions(
  txList: Transaction[],
  accounts: Account[]
): Transaction[] {
  const accountMap = new Map<string, string>();
  accounts.forEach((a) => accountMap.set(a.id, a.name));

  const result: Transaction[] = [];
  const processedPairIds = new Set<string>();

  for (let i = 0; i < txList.length; i++) {
    const tx = txList[i];
    if (processedPairIds.has(tx.id)) continue;

    const isTransferType = tx.mutationType === 'TRANSFER';
    const isLegacyTransferLabel =
      tx.label.startsWith('Transfer to ') || tx.label.startsWith('Transfer from ');

    if (isTransferType || isLegacyTransferLabel) {
      // Look for a matching paired transfer record
      let pairIdx = -1;
      for (let j = i + 1; j < txList.length; j++) {
        const other = txList[j];
        if (processedPairIds.has(other.id)) continue;

        const timeDiff = Math.abs(tx.timestamp - other.timestamp);
        const sameAmount = tx.amount === other.amount;
        const isOtherTransfer =
          other.mutationType === 'TRANSFER' ||
          other.label.startsWith('Transfer to ') ||
          other.label.startsWith('Transfer from ');

        if (sameAmount && timeDiff < 3000 && isOtherTransfer) {
          pairIdx = j;
          break;
        }
      }

      if (pairIdx !== -1) {
        const pairTx = txList[pairIdx];
        processedPairIds.add(tx.id);
        processedPairIds.add(pairTx.id);

        let fromName = 'Account';
        let toName = 'Account';

        if (tx.label.startsWith('Transfer to ')) {
          toName = tx.label.replace('Transfer to ', '').trim();
          fromName = tx.accountId ? accountMap.get(tx.accountId) || 'Account' : 'Account';
        } else if (tx.label.startsWith('Transfer from ')) {
          fromName = tx.label.replace('Transfer from ', '').trim();
          toName = tx.accountId ? accountMap.get(tx.accountId) || 'Account' : 'Account';
        } else if (pairTx.label.startsWith('Transfer to ')) {
          toName = pairTx.label.replace('Transfer to ', '').trim();
          fromName = pairTx.accountId ? accountMap.get(pairTx.accountId) || 'Account' : 'Account';
        } else if (pairTx.label.startsWith('Transfer from ')) {
          fromName = pairTx.label.replace('Transfer from ', '').trim();
          toName = pairTx.accountId ? accountMap.get(pairTx.accountId) || 'Account' : 'Account';
        }

        result.push({
          ...tx,
          label: `Transfer: ${fromName} → ${toName}`,
          mutationType: 'TRANSFER',
          metadata: {
            fromAccountName: fromName,
            toAccountName: toName,
            originalIds: [tx.id, pairTx.id],
          },
        });
        continue;
      }
    }

    result.push(tx);
  }

  return result;
}

export const TransactionFeed: React.FC<TransactionFeedProps> = ({
  transactions,
  accounts,
  onEditTransaction,
}) => {
  if (transactions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center bg-card/40 rounded-3xl border border-dashed border-border">
        <p className="text-sm font-medium text-muted-foreground">No transactions recorded yet.</p>
        <p className="text-xs text-muted-foreground/80 mt-1">
          Click "+ Add New Transaction" to log an expense or income.
        </p>
      </div>
    );
  }

  const accountMap = new Map<string, string>();
  accounts.forEach((acc) => accountMap.set(acc.id, acc.name));

  // Collapse transfer pairs into single unified records
  const collapsedTransactions = collapseTransferTransactions(transactions, accounts);

  // Group transactions by Date String ("DDD, Mon DD, YYYY")
  const groupedMap = new Map<string, Transaction[]>();
  collapsedTransactions.forEach((tx) => {
    const dateStr = formatDate(tx.timestamp);
    if (!groupedMap.has(dateStr)) {
      groupedMap.set(dateStr, []);
    }
    groupedMap.get(dateStr)!.push(tx);
  });

  return (
    <div className="space-y-6">
      {Array.from(groupedMap.entries()).map(([dateStr, txList]) => {
        const dailySubtotal = txList.reduce((acc, t) => {
          if (t.mutationType === 'CREDIT') return acc + t.amount;
          if (t.mutationType === 'DEBIT') return acc - t.amount;
          if (t.mutationType === 'TRANSFER') return acc;
          return acc;
        }, 0);

        return (
          <div key={dateStr} className="space-y-2.5">
            {/* Date Header with Daily Subtotal */}
            <div className="flex items-center justify-between py-1.5 px-1">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {dateStr}
              </h4>
              <span className="text-xs font-sans font-bold tabular-nums text-muted-foreground">
                {dailySubtotal >= 0 ? `+${formatCurrency(dailySubtotal)}` : formatCurrency(dailySubtotal)}
              </span>
            </div>

            {/* List of TransactionItems */}
            <div className="space-y-2">
              {txList.map((tx) => (
                <TransactionItem
                  key={tx.id}
                  transaction={tx}
                  accountName={tx.accountId ? accountMap.get(tx.accountId) : undefined}
                  onEdit={() => onEditTransaction?.(tx)}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
};
