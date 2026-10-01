import React, { useState } from 'react';
import { Copy, X } from 'lucide-react';
import { toast } from 'sonner';
import { TransactionItem } from './TransactionItem';
import { formatDate, formatCurrency, formatTransactionsForClipboard } from '../../lib/utils';
import { Button } from '../ui/button';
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
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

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

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === collapsedTransactions.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(collapsedTransactions.map((t) => t.id)));
    }
  };

  const handleCopy = () => {
    const selectedTx = collapsedTransactions.filter((t) => selectedIds.has(t.id));
    if (selectedTx.length === 0) return;

    const formattedText = formatTransactionsForClipboard(selectedTx);
    navigator.clipboard.writeText(formattedText);
    toast.success(`Copied ${selectedTx.length} transaction${selectedTx.length > 1 ? 's' : ''} to clipboard`);
  };

  return (
    <div className="space-y-4 relative">
      {/* Feed Control Bar */}
      <div className="flex items-center justify-between pb-1">
        <span className="text-xs text-muted-foreground font-medium">
          {collapsedTransactions.length} transaction{collapsedTransactions.length === 1 ? '' : 's'}
        </span>
        <Button
          variant={isSelectionMode ? 'secondary' : 'ghost'}
          size="sm"
          onClick={() => {
            const nextMode = !isSelectionMode;
            setIsSelectionMode(nextMode);
            if (!nextMode) setSelectedIds(new Set());
          }}
          className="gap-1.5 text-xs h-7 px-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <Copy className="size-3.5" />
          <span>{isSelectionMode ? 'Cancel Selection' : 'Select & Copy'}</span>
        </Button>
      </div>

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
                    accounts={accounts}
                    accountName={tx.accountId ? accountMap.get(tx.accountId) : undefined}
                    onEdit={() => onEditTransaction?.(tx)}
                    isSelectionMode={isSelectionMode}
                    isSelected={selectedIds.has(tx.id)}
                    onToggleSelect={() => toggleSelect(tx.id)}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Floating Sticky Selection Action Bar */}
      {isSelectionMode && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md bg-card/95 backdrop-blur-md border border-border shadow-2xl rounded-2xl p-3 flex items-center justify-between gap-2.5 animate-in fade-in slide-in-from-bottom-5 duration-200">
          <div className="flex items-center gap-2 pl-1">
            <span className="text-xs font-semibold text-foreground">
              {selectedIds.size} of {collapsedTransactions.length} selected
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={toggleSelectAll}
              className="text-xs h-8 px-2.5 cursor-pointer"
            >
              {selectedIds.size === collapsedTransactions.length ? 'Deselect All' : 'Select All'}
            </Button>

            <Button
              type="button"
              variant="default"
              size="sm"
              disabled={selectedIds.size === 0}
              onClick={handleCopy}
              className="gap-1.5 text-xs h-8 px-3 font-medium cursor-pointer"
            >
              <Copy className="size-3.5" />
              <span>Copy</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setIsSelectionMode(false);
                setSelectedIds(new Set());
              }}
              className="text-xs h-8 px-2.5 cursor-pointer"
            >
              <X className="size-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
