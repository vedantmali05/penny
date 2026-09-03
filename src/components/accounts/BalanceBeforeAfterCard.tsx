import React from 'react';
import { ArrowRight, Landmark, Banknote, Wallet, PiggyBank, CreditCard } from 'lucide-react';
import { formatCurrency } from '../../lib/utils';
import type { Account } from '../../types';

export const getAccountIcon = (type?: string) => {
  switch (type) {
    case 'CASH':
      return Banknote;
    case 'UPI_WALLET':
    case 'WALLET':
      return Wallet;
    case 'CUSTOM':
      return PiggyBank;
    case 'CREDIT_CARD':
      return CreditCard;
    case 'BANK':
    default:
      return Landmark;
  }
};

interface BalanceBeforeAfterCardProps {
  account: Account;
  delta: number; // Positive for credit (+), Negative for debit (-)
  badgeColor?: string;
  className?: string;
}

export const BalanceBeforeAfterCard: React.FC<BalanceBeforeAfterCardProps> = ({
  account,
  delta,
  badgeColor = 'text-blue-600 dark:text-blue-400',
  className = '',
}) => {
  const Icon = getAccountIcon(account.type);
  const isPositive = delta >= 0;
  const afterBalance = Math.max(0, account.currentBalance + delta);

  return (
    <div className={`relative z-10 rounded-2xl border border-border/80 bg-card p-4.5 pt-6 pb-6 shadow-2xs ${className}`}>
      {/* Floating Badge */}
      <div className={`absolute -top-3.5 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full text-xs font-bold bg-card border border-border/80 shadow-2xs whitespace-nowrap flex items-center gap-1.5 z-20 ${badgeColor}`}>
        <Icon className={`size-3.5 ${badgeColor}`} />
        <span>{account.name}</span>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="text-left">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground block mb-0.5">
            BEFORE
          </span>
          <span className="text-sm font-bold tabular-nums text-foreground">
            {formatCurrency(account.currentBalance)}
          </span>
        </div>

        <div className="flex flex-col items-center justify-center px-2 min-w-[90px] sm:min-w-[120px] pt-1">
          <span className={`text-xs font-black mb-1.5 tabular-nums ${isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {isPositive ? '+' : '-'}{formatCurrency(Math.abs(delta))}
          </span>
          <div className="flex items-center w-full text-muted-foreground/40 my-0.5">
            <div className="h-[1px] flex-1 bg-border/80" />
            <ArrowRight className={`size-3.5 mx-1.5 stroke-[2.5] ${isPositive ? 'text-emerald-500' : 'text-rose-500'}`} />
            <div className="h-[1px] flex-1 bg-border/80" />
          </div>
        </div>

        <div className="text-right">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground block mb-0.5">
            AFTER
          </span>
          <span className="text-sm font-bold tabular-nums text-foreground">
            {formatCurrency(afterBalance)}
          </span>
        </div>
      </div>
    </div>
  );
};
