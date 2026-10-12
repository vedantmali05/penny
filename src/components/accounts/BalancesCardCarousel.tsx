import React, { useRef, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { BalanceCard } from './BalanceCard';
import { formatCurrency } from '../../lib/utils';
import type { Account } from '../../types';

interface BalancesCardCarouselProps {
  accounts: Account[];
  totalBalance: number;
  isLoading?: boolean;
  onManageClick?: () => void;
  onAddAccountClick: () => void;
  onEditAccountClick?: (account: Account) => void;
}

export const BalancesCardCarousel: React.FC<BalancesCardCarouselProps> = ({
  accounts,
  totalBalance,
  isLoading = false,
  onAddAccountClick,
  onEditAccountClick,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Ensure default account stays at the beginning
  const sortedAccounts = [...accounts].sort((a, b) => {
    if (a.isDefault === b.isDefault) return 0;
    return a.isDefault ? -1 : 1;
  });

  // Always enforce starting scroll position at the first item when accounts load or change
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollLeft = 0;
      const frame = requestAnimationFrame(() => {
        if (el) el.scrollLeft = 0;
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [accounts.length, isLoading]);

  return (
    <div className="w-full bg-primary text-primary-foreground rounded-none md:rounded-3xl py-5 md:p-6 shadow-sm overflow-hidden">
      {/* Section Header: Total Amount written directly */}
      <div className="flex items-center justify-between mb-4 px-5 md:px-0">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-white/80">
            Total Balance
          </span>
          {isLoading ? (
            <div className="w-32 h-8 rounded-lg bg-white/25 animate-pulse mt-1" />
          ) : (
            <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums text-white">
              {formatCurrency(totalBalance)}
            </h3>
          )}
        </div>
        <span className="text-[11px] px-2.5 py-1 rounded-full bg-white/20 text-white font-medium">
          {isLoading ? '...' : `${accounts.length} ${accounts.length === 1 ? 'Account' : 'Accounts'}`}
        </span>
      </div>

      {/* MOBILE VIEW (< 768px): Horizontal Swipe Carousel */}
      <div className="block md:hidden w-full">
        <div
          ref={scrollContainerRef}
          style={{ overflowAnchor: 'none', scrollPaddingLeft: '1.25rem' }}
          className="flex gap-3.5 overflow-x-auto pb-2 pt-1 pl-5 scroll-pl-5 scroll-snap-x no-scrollbar"
        >
          {isLoading ? (
            <>
              {/* Skeleton Card 1 (Default Account Shape) */}
              <div className="w-64 h-36 rounded-2xl p-5 bg-white/20 animate-pulse flex flex-col justify-between shrink-0 shadow-xs border border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="size-8 rounded-xl bg-white/30" />
                    <div className="w-20 h-4 rounded-md bg-white/30" />
                  </div>
                  <div className="w-12 h-4 rounded-full bg-white/25" />
                </div>
                <div>
                  <div className="w-24 h-3 rounded bg-white/20 mb-2" />
                  <div className="w-32 h-6 rounded bg-white/30" />
                </div>
              </div>

              {/* Skeleton Card 2 */}
              <div className="w-64 h-36 rounded-2xl p-5 bg-white/15 animate-pulse flex flex-col justify-between shrink-0 shadow-xs border border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="size-8 rounded-xl bg-white/20" />
                    <div className="w-16 h-4 rounded-md bg-white/20" />
                  </div>
                </div>
                <div>
                  <div className="w-20 h-3 rounded bg-white/15 mb-2" />
                  <div className="w-28 h-6 rounded bg-white/20" />
                </div>
              </div>

              {/* Skeleton Add Balance */}
              <div className="min-w-[150px] w-40 h-36 rounded-2xl border-2 border-dashed border-white/30 bg-white/10 shrink-0 animate-pulse flex flex-col items-center justify-center gap-2">
                <div className="p-2.5 rounded-full bg-white/20">
                  <Plus className="size-5 text-white/50" />
                </div>
                <div className="w-16 h-3 rounded bg-white/20" />
              </div>
            </>
          ) : sortedAccounts.length === 0 ? (
            <>
              {/* Empty state card */}
              <div className="w-64 h-36 rounded-2xl p-5 bg-white/15 border border-white/20 flex flex-col justify-center items-center text-center shrink-0">
                <p className="text-sm font-bold text-white">No accounts yet</p>
                <p className="text-xs text-white/70 mt-1">Add a balance to start tracking</p>
              </div>
              <button
                onClick={onAddAccountClick}
                className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-white/40 hover:border-white/70 bg-white/15 hover:bg-white/25 min-w-[150px] w-40 h-36 scroll-snap-item shrink-0 transition-all text-white cursor-pointer"
              >
                <div className="p-2.5 rounded-full bg-white/20 text-white">
                  <Plus className="size-5" />
                </div>
                <span className="text-xs font-semibold">Add Balance</span>
              </button>
            </>
          ) : (
            <>
              {/* Individual Accounts starting with Default Account */}
              {sortedAccounts.map((acc) => (
                <div key={acc.id} className="shrink-0 scroll-snap-item">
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
            </>
          )}
        </div>
      </div>

      {/* TABLET / DESKTOP VIEW (>= 768px): 2-Column Accounts Grid */}
      <div className="hidden md:block">
        {isLoading ? (
          <div className="grid grid-cols-2 gap-3">
            <div className="h-32 p-4 rounded-2xl bg-white/20 animate-pulse border border-white/10" />
            <div className="h-32 p-4 rounded-2xl bg-white/15 animate-pulse border border-white/10" />
          </div>
        ) : (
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
        )}
      </div>
    </div>
  );
};
