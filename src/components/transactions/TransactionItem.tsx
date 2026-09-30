import React from 'react';
import { Tag, ArrowDownLeft, ArrowUpRight, ArrowLeftRight, ArrowRight, ScrollText, Calculator, Pencil, Check } from 'lucide-react';
import { formatCurrency, formatTime } from '../../lib/utils';
import { Badge } from '../ui/badge';
import type { Transaction } from '../../types';

interface TransactionItemProps {
  transaction: Transaction;
  accountName?: string;
  onEdit?: () => void;
  isSelectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: () => void;
}

const cleanAccountName = (name?: string) => {
  if (!name) return '';
  return name.replace(/\s+Bank$/i, '').trim();
};

export const TransactionItem: React.FC<TransactionItemProps> = ({
  transaction,
  accountName,
  onEdit,
  isSelectionMode = false,
  isSelected = false,
  onToggleSelect,
}) => {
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

  return (
    <div
      onClick={handleClick}
      className={`group flex flex-row items-center justify-between p-3.5 sm:p-4 rounded-2xl transition-all ${
        isSelected
          ? 'bg-primary/10 border-primary/50 shadow-xs ring-1 ring-primary/30'
          : isRecordOnly
          ? 'bg-muted/25 border border-dashed border-border/70 hover:bg-muted/45 hover:border-border'
          : 'bg-secondary/60 border border-border/40 hover:bg-secondary/90'
      } ${isSelectionMode || isEditable ? 'cursor-pointer' : 'cursor-default'}`}
    >
      {/* Left side: Checkbox (if selecting) + Icon + Title & Metadata */}
      <div className="flex items-center gap-3 min-w-0">
        {isSelectionMode && (
          <div
            className={`size-5 rounded-md border transition-all shrink-0 flex items-center justify-center ${
              isSelected
                ? 'bg-primary border-primary text-primary-foreground'
                : 'border-muted-foreground/40 bg-background/50 hover:border-foreground/60'
            }`}
          >
            {isSelected && <Check className="size-3.5 stroke-[3]" />}
          </div>
        )}

        <div
          className={`flex size-9 items-center justify-center rounded-lg border shrink-0 ${
            isTransfer
              ? 'bg-blue-500/10 border-blue-500/20 text-blue-600 dark:text-blue-400'
              : isCredit
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
              : isRecordOnly
              ? 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400'
          }`}
        >
          {isTransfer ? (
            <ArrowLeftRight className="size-4" />
          ) : isRecordOnly ? (
            <ScrollText className="size-4" />
          ) : isCredit ? (
            <ArrowDownLeft className="size-4" />
          ) : (
            <ArrowUpRight className="size-4" />
          )}
        </div>

        <div className="flex flex-col min-w-0 text-left">
          <div className="flex items-center gap-2">
            <h4 className="font-semibold text-sm text-foreground truncate leading-none">
              {displayLabel}
            </h4>
          </div>

          <div className="flex items-center flex-wrap gap-1.5 mt-1.5 text-xs text-muted-foreground">
            <span className="text-[11px] font-medium">{formatTime(transaction.timestamp)}</span>
            
            {transaction.metadata?.fromAccountName && transaction.metadata?.toAccountName ? (
              <Badge variant="outline" className="flex items-center gap-1">
                <Tag className="size-2.5 text-muted-foreground" />
                <span>@{cleanAccountName(transaction.metadata.fromAccountName)}</span>
                <ArrowRight className="size-2.5 text-muted-foreground" />
                <span>@{cleanAccountName(transaction.metadata.toAccountName)}</span>
              </Badge>
            ) : accountName ? (
              <Badge variant="outline">
                <Tag className="size-2.5" /> @{cleanAccountName(accountName)}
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
            className={`font-semibold text-sm sm:text-base tabular-nums text-right ${
              isTransfer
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

        {!isSelectionMode && isEditable && (
          <div className="p-1.5 rounded-lg bg-muted/60 text-muted-foreground group-hover:text-foreground group-hover:bg-muted opacity-0 group-hover:opacity-100 transition-all duration-200 shrink-0">
            <Pencil className="size-3.5" />
          </div>
        )}
      </div>
    </div>
  );
};
