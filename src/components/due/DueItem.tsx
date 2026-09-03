import React from 'react';
import { ArrowLeft, ArrowRight, HeartHandshake, CheckCircle2, Tag, Check } from 'lucide-react';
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

  return (
    <div
      onClick={() => {
        if (!isSettled && onEdit) {
          onEdit(debt);
        }
      }}
      className={`group flex flex-row items-center justify-between p-3.5 sm:p-4 rounded-2xl bg-secondary/60 hover:bg-secondary/90 border border-border/40 transition-all ${
        isSettled ? 'opacity-65 cursor-default' : 'cursor-pointer'
      }`}
    >
      {/* Left side: Icon + Title & Metadata */}
      <div className="flex items-center gap-3 min-w-0 text-left">
        <div
          className={`flex size-9 items-center justify-center rounded-xl border shrink-0 ${
            isSettled
              ? 'bg-muted/40 border-border/40 text-muted-foreground/60'
              : 'bg-muted/70 border-border/60 text-foreground/80'
          }`}
        >
          <HeartHandshake className="size-4" />
        </div>

        <div className="flex flex-col min-w-0">
          <h4
            className={`font-semibold text-sm truncate leading-none ${
              isSettled ? 'line-through text-muted-foreground' : 'text-foreground'
            }`}
          >
            {debt.label}
          </h4>

          <div className="flex items-center flex-wrap gap-1.5 mt-1.5 text-xs text-muted-foreground">
            <span className="text-[11px] font-medium">{formatDate(debt.clientUpdatedAt)}</span>
            <span>·</span>
            <span className="text-xs text-muted-foreground font-medium">You</span>
            <Badge
              variant="outline"
              className={
                isReceive
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-[10px] py-0 px-1.5 font-semibold gap-0.5'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400 text-[10px] py-0 px-1.5 font-semibold gap-0.5'
              }
            >
              {isReceive ? (
                <>
                  <ArrowLeft className="size-2.5" /> Receive
                </>
              ) : (
                <>
                  <ArrowRight className="size-2.5" /> Pay
                </>
              )}
            </Badge>
            <span className="font-semibold text-xs text-foreground truncate max-w-[120px]">
              {debt.personName || person?.name || 'Contact'}
            </span>
          </div>
        </div>
      </div>

      {/* Right side: Amount & @ Badge FIRST, then Check Settle Button AFTER the value with space before */}
      <div className="flex items-center gap-3 sm:gap-4 shrink-0 ml-4">
        <div className="flex flex-col items-end shrink-0 min-w-[70px]">
          <p
            className={`font-semibold text-sm sm:text-base tabular-nums text-right ${
              isSettled
                ? 'line-through text-muted-foreground'
                : isReceive
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-foreground'
            }`}
          >
            {formatCurrency(debt.remainingAmount > 0 && debt.remainingAmount < debt.amount ? debt.remainingAmount : debt.amount)}
          </p>

          {debt.remainingAmount > 0 && debt.remainingAmount < debt.amount && !isSettled && (
            <span className="text-[10px] text-muted-foreground/80 font-medium tabular-nums">
              of {formatCurrency(debt.amount)}
            </span>
          )}

          {debt.balanceDeductible && accountName ? (
            <Badge variant="outline" className="text-[10px] gap-1 px-1.5 py-0 mt-0.5 font-medium">
              <Tag className="size-2.5 text-muted-foreground" />
              <span>@{cleanAccountName(accountName)}</span>
            </Badge>
          ) : (
            <Badge variant="outline" className="text-[10px] gap-1 px-1.5 py-0 mt-0.5 text-muted-foreground font-medium">
              <Tag className="size-2.5 text-muted-foreground" />
              <span>@No deduction</span>
            </Badge>
          )}
        </div>

        {!isSettled ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInitiateSettlement(debt);
            }}
            className="size-7.5 rounded-full border border-border/60 bg-muted/30 hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center transition-all cursor-pointer shrink-0"
            title="Settle Due"
          >
            <Check className="size-3.5" />
          </button>
        ) : (
          <div
            className="size-7.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0"
            title="Settled"
          >
            <CheckCircle2 className="size-3.5" />
          </div>
        )}
      </div>
    </div>
  );
};

export const OweItem = DueItem;
