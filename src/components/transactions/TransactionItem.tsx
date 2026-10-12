import React, { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight, ArrowRight, ScrollText, Calculator, Check, ChevronDown, ChevronUp, Banknote, Landmark, Wallet, PiggyBank } from 'lucide-react';
import { formatCurrency, formatTime } from '../../lib/utils';
import { Badge } from '../ui/badge';
import { type Transaction, type Account, type AccountPresetType, isSplitTransaction } from '../../types';

interface TransactionItemProps {
  transaction: Transaction;
  accountName?: string;
  accounts?: Account[];
  onEdit?: () => void;
  isSelectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: () => void;
  onIconClick?: () => void;
}

const cleanAccountName = (name?: string) => {
  if (!name) return '';
  return name.replace(/\s+Bank$/i, '').trim();
};

const getAccountType = (
  accId?: string | null,
  name?: string,
  accList?: Account[]
): AccountPresetType => {
  if (accId && accList) {
    const matched = accList.find((a) => a.id === accId);
    if (matched) return matched.type;
  }
  if (name && accList) {
    const clean = cleanAccountName(name).toLowerCase();
    const matched = accList.find((a) => cleanAccountName(a.name).toLowerCase() === clean);
    if (matched) return matched.type;
  }
  const lowerName = (name || '').toLowerCase();
  if (lowerName === 'cash') return 'CASH';
  if (
    lowerName === 'online' ||
    lowerName.includes('upi') ||
    lowerName.includes('wallet') ||
    lowerName.includes('gpay') ||
    lowerName.includes('paytm') ||
    lowerName.includes('phonepe')
  ) {
    return 'UPI_WALLET';
  }
  if (
    lowerName.includes('bank') ||
    lowerName === 'hdfc' ||
    lowerName === 'sbi' ||
    lowerName === 'icici' ||
    lowerName === 'axis'
  ) {
    return 'BANK';
  }
  return 'CUSTOM';
};

const renderAccountIcon = (type: AccountPresetType, className = "size-3 shrink-0") => {
  switch (type) {
    case 'CASH':
      return <Banknote className={className} />;
    case 'BANK':
      return <Landmark className={className} />;
    case 'UPI_WALLET':
      return <Wallet className={className} />;
    case 'CUSTOM':
    default:
      return <PiggyBank className={className} />;
  }
};

const getAccountIcon = (type?: AccountPresetType) => {
  switch (type) {
    case 'CASH':
      return <Banknote className="size-3.5 text-primary shrink-0" />;
    case 'BANK':
      return <Landmark className="size-3.5 text-primary shrink-0" />;
    case 'UPI_WALLET':
      return <Wallet className="size-3.5 text-primary shrink-0" />;
    case 'CUSTOM':
    default:
      return <PiggyBank className="size-3.5 text-primary shrink-0" />;
  }
};

export const TransactionItem: React.FC<TransactionItemProps> = ({
  transaction,
  accountName,
  accounts,
  onEdit,
  isSelectionMode = false,
  isSelected = false,
  onToggleSelect,
  onIconClick,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const isSplit = isSplitTransaction(transaction);
  const isCredit = transaction.mutationType === 'CREDIT';
  const isTransfer = transaction.mutationType === 'TRANSFER';
  const isRecordOnly = transaction.mutationType === 'RECORD_ONLY';
  const isEditable = !isCredit && !isTransfer;

  const displayLabel = isTransfer ? 'Transfer' : transaction.label;

  const handleClick = () => {
    if (isSelectionMode) {
      onToggleSelect?.();
    } else if (isEditable) {
      onEdit?.();
    }
  };

  const handleIconClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onIconClick) {
      onIconClick();
    } else if (onToggleSelect) {
      onToggleSelect();
    }
  };

  return (
    <div
      onClick={handleClick}
      className={`group flex flex-col p-3.5 sm:p-4 rounded-2xl transition-all ${isSelected
        ? 'bg-companion-dark/10 border-companion-dark/40 shadow-xs ring-1 ring-companion-dark/30'
        : isRecordOnly
          ? 'bg-muted/25 border border-dashed border-border/70 hover:bg-muted/45 hover:border-border'
          : 'bg-muted/60 border border-border/40 hover:bg-muted/90'
        } ${isSelectionMode || isEditable ? 'cursor-pointer' : 'cursor-default'}`}
    >
      <div className="flex flex-row items-center justify-between w-full">
        {/* Left side: Icon (acting as select trigger & check indicator) + Title & Metadata */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleIconClick}
            aria-label={isSelected ? 'Deselect transaction' : 'Select transaction'}
            className={`flex size-9 items-center justify-center rounded-lg border shrink-0 transition-all cursor-pointer focus:outline-hidden ${isSelected
              ? 'bg-companion-dark border-companion-dark text-white shadow-xs scale-105'
              : isTransfer
                ? 'bg-blue-500/10 border-blue-500/20 text-blue-600 dark:text-blue-400 hover:border-blue-500/40 hover:bg-blue-500/15'
                : isCredit
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400 hover:border-emerald-500/40 hover:bg-emerald-500/15'
                  : isRecordOnly
                    ? 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400 hover:border-amber-500/40 hover:bg-amber-500/15'
                    : 'bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400 hover:border-rose-500/40 hover:bg-rose-500/15'
              }`}
          >
            {isSelected ? (
              <Check className="size-4.5 stroke-[2.5] animate-in zoom-in-75 duration-150" />
            ) : isTransfer ? (
              <ArrowLeftRight className="size-4" />
            ) : isRecordOnly ? (
              <ScrollText className="size-4" />
            ) : isCredit ? (
              <ArrowDownLeft className="size-4" />
            ) : (
              <ArrowUpRight className="size-4" />
            )}
          </button>

          <div className="flex flex-col min-w-0 text-left">
            <div className="flex items-center gap-2">
              <h4 className="font-semibold text-sm text-foreground truncate leading-none">
                {displayLabel}
              </h4>
            </div>

            <div className="flex items-center flex-wrap gap-1.5 mt-1.5 text-xs text-muted-foreground">
              <span className="text-[11px] font-medium">{formatTime(transaction.timestamp)}</span>

              {isSplit ? (
                <Badge
                  variant="pink"
                  className="flex items-center gap-1 cursor-pointer select-none"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsExpanded(!isExpanded);
                  }}
                >
                  <PiggyBank className="size-3 shrink-0" />
                  <span>Split · {transaction.splits?.length} accounts</span>
                  {isExpanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                </Badge>
              ) : transaction.metadata?.fromAccountName && transaction.metadata?.toAccountName ? (
                <Badge variant="pink" className="flex items-center gap-1.5">
                  {renderAccountIcon(getAccountType(undefined, transaction.metadata.fromAccountName, accounts))}
                  <span>{cleanAccountName(transaction.metadata.fromAccountName)}</span>
                  <ArrowRight className="size-2.5 opacity-60" />
                  {renderAccountIcon(getAccountType(undefined, transaction.metadata.toAccountName, accounts))}
                  <span>{cleanAccountName(transaction.metadata.toAccountName)}</span>
                </Badge>
              ) : accountName ? (
                <Badge variant="pink" className="flex items-center gap-1.5">
                  {renderAccountIcon(getAccountType(transaction.accountId, accountName, accounts))}
                  <span>{cleanAccountName(accountName)}</span>
                </Badge>
              ) : null}

              {isRecordOnly && (
                <Badge variant="record-only">
                  Record Only
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* Right side: Amount + Expression below Amount + Hover Edit Indicator */}
        <div className="flex items-center gap-2.5 shrink-0 ml-3">
          <div className="flex flex-col items-end">
            <p
              className={`font-semibold text-sm sm:text-base tabular-nums text-right ${isTransfer
                ? 'text-blue-600 dark:text-blue-400'
                : isCredit
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : isRecordOnly
                    ? 'text-muted-foreground italic'
                    : 'text-foreground'
                }`}
            >
              {isTransfer
                ? ''
                : isCredit
                  ? '+'
                  : isRecordOnly
                    ? ''
                    : '-'}
              {formatCurrency(transaction.amount)}
            </p>

            {/* Expression displayed right below the amount */}
            {transaction.rawExpression && (
              <span className="inline-flex items-center gap-1 text-[10px] tabular-nums text-muted-foreground/80 bg-muted/40 px-1.5 py-0.5 rounded border border-border/40 mt-1">
                <Calculator className="size-2.5 opacity-70" />
                {transaction.rawExpression}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Expanded Split Legs Sub-rows */}
      {isSplit && isExpanded && transaction.splits && (
        <div className="mt-3 pt-2.5 border-t border-border/30 space-y-1.5 w-full">
          {transaction.splits.map((leg, idx) => {
            const acc = accounts?.find((a) => a.id === leg.accountId);
            const accName = acc?.name || 'Account';
            return (
              <div key={idx} className="text-xs text-muted-foreground tabular-nums px-1 flex justify-between items-center">
                <div className="flex items-center gap-2 min-w-0">
                  {getAccountIcon(acc?.type)}
                  <span className="truncate font-medium">{cleanAccountName(accName)}</span>
                </div>
                <span className="font-semibold text-foreground shrink-0">{formatCurrency(leg.amount)}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
