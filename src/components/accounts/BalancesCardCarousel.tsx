import React from 'react';
import { Plus, SlidersHorizontal } from 'lucide-react';
import { BalanceCard } from './BalanceCard';
import { formatCurrency } from '../../lib/utils';
import type { Account } from '../../types';

interface BalancesCardCarouselProps {
  accounts: Account[];
  totalBalance: number;
  onManageClick: () => void;
  onAddAccountClick: () => void;
  onEditAccountClick?: (account: Account) => void;
}

export const BalancesCardCarousel: React.FC<BalancesCardCarouselProps> = ({
  accounts,
  totalBalance,
  onManageClick,
  onAddAccountClick,
  onEditAccountClick,
}) => {
  return (
    <div className="w-full">
      {/* MOBILE VIEW (< 768px): Horizontal Swipe Carousel */}
      <div className="block md:hidden">
        <div className="flex items-center justify-between px-1 mb-3">
          <h3 className="text-lg font-semibold">Balances</h3>
          <button
            onClick={onManageClick}
            className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="size-3.5" />
            <span>All Balances</span>
          </button>
        </div>

        <div className="flex gap-4 overflow-x-auto pb-4 pt-1 px-1 scroll-snap-x no-scrollbar">
          {/* Index 0: Total Funds Primary Hero Card */}
          <div className="flex flex-col justify-between p-5 rounded-2xl bg-primary text-primary-foreground shadow-md min-w-[220px] w-64 h-36 scroll-snap-item shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider font-semibold opacity-80">
                Total Funds
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary-foreground/20 text-primary-foreground font-medium">
                Combined
              </span>
            </div>
            <div>
              <p className="text-3xl font-bold tracking-tight tabular-nums">
                {formatCurrency(totalBalance)}
              </p>
              <p className="text-xs opacity-75 mt-1">
                across {accounts.length} {accounts.length === 1 ? 'balance' : 'balances'}
              </p>
            </div>
          </div>

          {/* Individual Accounts */}
          {accounts.map((acc) => (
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
            className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-border hover:border-primary/50 bg-card/40 hover:bg-card min-w-[160px] h-36 scroll-snap-item shrink-0 transition-all text-muted-foreground hover:text-foreground"
          >
            <div className="p-3 rounded-full bg-muted">
              <Plus className="size-5" />
            </div>
            <span className="text-xs font-semibold">Add Balance</span>
          </button>
        </div>
      </div>

      {/* TABLET / DESKTOP VIEW (>= 768px): Hero Card + 2-Column Grid */}
      <div className="hidden md:flex md:flex-col md:gap-4">
        {/* Total Funds Hero Card */}
        <div className="flex flex-col justify-between p-6 rounded-2xl bg-primary text-primary-foreground shadow-md w-full h-40">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wider font-semibold opacity-80">
              Total Funds Card
            </span>
            <span className="text-[10px] px-2.5 py-1 rounded-full bg-primary-foreground/20 text-primary-foreground font-medium">
              Combined Liquid
            </span>
          </div>
          <div>
            <p className="text-3xl lg:text-4xl font-bold tracking-tight tabular-nums">
              {formatCurrency(totalBalance)}
            </p>
            <p className="text-xs opacity-80 mt-1">
              across {accounts.length} {accounts.length === 1 ? 'balance' : 'balances'}
            </p>
          </div>
        </div>

        {/* 2-Column Accounts Grid */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h4 className="text-sm font-semibold text-foreground">Balances</h4>
            <button
              onClick={onManageClick}
              className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="size-3" />
              <span>All Balances</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {accounts.map((acc) => (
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
              className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-xl border-2 border-dashed border-border hover:border-primary/50 bg-card/40 hover:bg-card h-32 transition-all text-muted-foreground hover:text-foreground"
            >
              <div className="p-2.5 rounded-full bg-muted">
                <Plus className="size-4" />
              </div>
              <span className="text-xs font-semibold">Add Balance</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
