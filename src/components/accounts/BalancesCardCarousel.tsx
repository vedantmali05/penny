import React from 'react';
import { Plus } from 'lucide-react';
import { BalanceCard } from './BalanceCard';
import { formatCurrency } from '../../lib/utils';
import type { Account } from '../../types';

interface BalancesCardCarouselProps {
  accounts: Account[];
  totalBalance: number;
  onManageClick?: () => void;
  onAddAccountClick: () => void;
  onEditAccountClick?: (account: Account) => void;
}


export const BalancesCardCarousel: React.FC<BalancesCardCarouselProps> = ({
  accounts,
  totalBalance,
  onAddAccountClick,
  onEditAccountClick,
}) => {
  // Ensure default account stays at the beginning
  const sortedAccounts = [...accounts].sort((a, b) => {
    if (a.isDefault === b.isDefault) return 0;
    return a.isDefault ? -1 : 1;
  });

  return (
    <div className="w-full bg-primary text-primary-foreground rounded-none md:rounded-3xl py-5 md:p-6 shadow-sm overflow-hidden">
      {/* Section Header: Total Amount written directly */}
      <div className="flex items-center justify-between mb-4 px-5 md:px-0">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-white/80">
            Total Balance
          </span>
          <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums text-white">
            {formatCurrency(totalBalance)}
          </h3>
        </div>
        <span className="text-[11px] px-2.5 py-1 rounded-full bg-white/20 text-white font-medium">
          {accounts.length} {accounts.length === 1 ? 'Account' : 'Accounts'}
        </span>
      </div>

      {/* MOBILE VIEW (< 768px): Horizontal Swipe Carousel */}
      <div className="block md:hidden w-full">
        <div className="flex gap-3.5 overflow-x-auto pb-2 pt-1 pl-5 scroll-snap-x no-scrollbar">
          {/* Individual Accounts starting with Default Account */}
          {sortedAccounts.map((acc) => (
            <div key={acc.id} className="shrink-0">
              <BalanceCard
                amount={acc.currentBalance}
                label={acc.name}
                type={acc.type}
                isDefault={acc.isDefault}
                variant="Card"
                onSelect={() => onEditAccountClick?.(acc)}
              />
            </div>
          ))}

          {/* Trailing Add Account Card */}
          <button
            onClick={onAddAccountClick}
            className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-white/40 hover:border-white/70 bg-white/15 hover:bg-white/25 min-w-[150px] w-40 h-36 scroll-snap-item shrink-0 transition-all text-white cursor-pointer"
          >
            <div className="p-2.5 rounded-full bg-white/20 text-white">
              <Plus className="size-5" />
            </div>
            <span className="text-xs font-semibold">Add Balance</span>
          </button>

          {/* Trailing spacer so the last card has breathing room at the end of scroll */}
          <div className="w-5 shrink-0" aria-hidden="true" />
        </div>
      </div>

      {/* TABLET / DESKTOP VIEW (>= 768px): 2-Column Accounts Grid */}
      <div className="hidden md:block">
        <div className="grid grid-cols-2 gap-3">
          {sortedAccounts.map((acc) => (
            <BalanceCard
              key={acc.id}
              amount={acc.currentBalance}
              label={acc.name}
              type={acc.type}
              isDefault={acc.isDefault}
              variant="Card"
              className="w-full min-w-0 h-32 p-4"
              onSelect={() => onEditAccountClick?.(acc)}
            />
          ))}

          {/* Add Account Card */}
          <button
            onClick={onAddAccountClick}
            className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-2xl border-2 border-dashed border-white/40 hover:border-white/70 bg-white/15 hover:bg-white/25 h-32 transition-all text-white cursor-pointer"
          >
            <div className="p-2 rounded-full bg-white/20 text-white">
              <Plus className="size-4" />
            </div>
            <span className="text-xs font-semibold">Add Balance</span>
          </button>
        </div>
      </div>
    </div>
  );
};
