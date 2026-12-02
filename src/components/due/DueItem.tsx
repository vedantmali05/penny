import React from 'react';
import { ArrowDownLeft, ArrowUpRight, Check, CheckCircle2, Landmark } from 'lucide-react';
import { formatCurrency, formatDate } from '../../lib/utils';
import { Badge } from '../ui/badge';
import type { Due, Person } from '../../types';

interface DueItemProps {
  debt: Due;
  person?: Person;
  accountName?: string;
  onInitiateSettlement: (debt: Due) => void;
  onEdit?: (debt: Due) => void;
}

const cleanAccountName = (name?: string) => {
  if (!name) return '';
  return name.replace(/\s+Bank$/i, '').trim();
};

export const DueItem: React.FC<DueItemProps> = ({
  debt,
  person,
  accountName,
  onInitiateSettlement,
  onEdit,
}) => {
  const isReceive = debt.direction === 'OWED_BY_CONTACT';
  const isSettled = debt.status === 'SETTLED';
  const contactName = debt.personName || person?.name || 'Someone';
  const initial = contactName.trim().charAt(0).toUpperCase() || '?';
  const displayAmount =
    debt.remainingAmount > 0 && debt.remainingAmount < debt.amount
      ? debt.remainingAmount
      : debt.amount;

  return (
    <div
      onClick={() => {
        if (!isSettled && onEdit) {
          onEdit(debt);
        }
      }}
      className={`group flex items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl bg-muted/60 hover:bg-muted/90 border border-border/40 transition-all ${
        isSettled ? 'opacity-60 cursor-default' : 'cursor-pointer active:scale-[0.99]'
      }`}
    >
      {/* Left: Contact Avatar with directional corner badge + Label & Contact */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="relative shrink-0">
          <div
            className={`size-10 rounded-full flex items-center justify-center font-bold text-sm border ${
              isSettled
                ? 'bg-muted text-muted-foreground border-border/40'
                : isReceive
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                  : 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25'
            }`}
          >
            {initial}
          </div>
          {!isSettled && (
            <span
              className={`absolute -bottom-0.5 -right-0.5 size-4.5 rounded-full flex items-center justify-center border-2 border-card ${
                isReceive
                  ? 'bg-emerald-500 text-white'
                  : 'bg-rose-500 text-white'
              }`}
              aria-hidden="true"
            >
              {isReceive ? (
                <ArrowDownLeft className="size-2.5 stroke-[2.5]" />
              ) : (
                <ArrowUpRight className="size-2.5 stroke-[2.5]" />
              )}
            </span>
          )}
        </div>

        <div className="flex flex-col min-w-0">
          <h3
            className={`font-semibold text-sm truncate leading-snug ${
              isSettled ? 'line-through text-muted-foreground' : 'text-foreground'
            }`}
          >
            {debt.label}
          </h3>

          <div className="flex items-center flex-wrap gap-1.5 mt-0.5 text-xs text-muted-foreground">
            <span className="font-medium text-foreground/80 truncate max-w-[130px]">
              {contactName}
            </span>
            <span aria-hidden="true">&middot;</span>
            <span className="text-[11px]">{formatDate(debt.clientUpdatedAt)}</span>

            {debt.balanceDeductible && accountName && (
              <Badge variant="pink" className="text-[10px] gap-1 px-1.5 py-0 font-medium">
                <Landmark className="size-2.5 shrink-0" />
                <span>{cleanAccountName(accountName)}</span>
              </Badge>
            )}
          </div>
        </div>
      </div>

      {/* Right: Amount + Thumb-friendly Settle Button */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="flex flex-col items-end">
          <p
            className={`font-bold text-sm sm:text-base tabular-nums ${
              isSettled
                ? 'line-through text-muted-foreground'
                : isReceive
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {isSettled ? '' : isReceive ? '+' : '-'}
            {formatCurrency(displayAmount)}
          </p>

          {debt.remainingAmount > 0 && debt.remainingAmount < debt.amount && !isSettled && (
            <span className="text-[10px] text-muted-foreground font-medium tabular-nums">
              of {formatCurrency(debt.amount)}
            </span>
          )}
        </div>

        {!isSettled ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInitiateSettlement(debt);
            }}
            aria-label={`Settle ${debt.label}`}
            className="size-10 rounded-full border border-border/60 bg-card hover:bg-emerald-500/15 hover:border-emerald-500/40 hover:text-emerald-600 dark:hover:text-emerald-400 text-muted-foreground flex items-center justify-center transition-all active:scale-90 cursor-pointer shrink-0 shadow-2xs"
          >
            <Check className="size-4 stroke-[2.2]" />
          </button>
        ) : (
          <div
            className="size-10 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0"
            aria-label="Settled"
          >
            <CheckCircle2 className="size-4" />
          </div>
        )}
      </div>
    </div>
  );
};

export const OweItem = DueItem;
