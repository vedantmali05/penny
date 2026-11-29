import React, { useRef, useEffect } from 'react';
import { Plus, ShieldCheck } from 'lucide-react';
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
  onOpenSecurity?: () => void;
}

export const BalancesCardCarousel: React.FC<BalancesCardCarouselProps> = ({
  accounts,
  totalBalance,
  isLoading = false,
  onAddAccountClick,
  onEditAccountClick,
  onOpenSecurity,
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
    <div className="w-full bg-primary text-primary-foreground rounded-none md:rounded-3xl pt-[max(env(safe-area-inset-top,0px),1.25rem)] pb-9 md:p-6 shadow-sm overflow-hidden">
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

        {/* Accounts count badge + Security button */}
        <div className="flex items-center gap-2">
          {onOpenSecurity && (
            <button
              type="button"
              onClick={onOpenSecurity}
              aria-label="App Security Settings"
              className="md:hidden size-10 rounded-full bg-white/20 hover:bg-white/30 active:scale-95 transition-all text-white flex items-center justify-center cursor-pointer shadow-xs touch-manipulation"
            >
              <ShieldCheck className="size-4.5" />
            </button>
          )}
          {!isLoading && accounts.length > 0 && (
            <button
              type="button"
              onClick={onAddAccountClick}
              aria-label="Add new balance"
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-full bg-white/20 hover:bg-white/30 active:scale-95 transition-all text-white font-medium text-xs cursor-pointer shadow-xs touch-manipulation group"
            >
              <span className="tabular-nums font-semibold">
                {accounts.length} {accounts.length === 1 ? 'Account' : 'Accounts'}
              </span>
              <span className="size-5 rounded-full bg-white/25 group-hover:bg-white/35 flex items-center justify-center transition-colors">
                <Plus className="size-3.5 stroke-[2.5]" />
              </span>
            </button>
          )}
        </div>
      </div>

      {/* MOBILE VIEW (< 768px) */}
      <div className="block md:hidden w-full">
        {isLoading ? (
          <div
            ref={scrollContainerRef}
            style={{ overflowAnchor: 'none', scrollPaddingLeft: '1.25rem' }}
            className="flex gap-3.5 overflow-x-auto pb-2 pt-1 pl-5 scroll-pl-5 scroll-snap-x no-scrollbar"
          >
            {/* Skeleton Card 1 (Default Account Shape) */}
            <div className="w-64 h-28 sm:h-30 rounded-2xl p-4 sm:p-4.5 bg-white/20 animate-pulse flex flex-col justify-between shrink-0 shadow-xs border border-white/10">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="size-7 rounded-xl bg-white/30" />
                  <div className="w-20 h-4 rounded-md bg-white/30" />
                </div>
                <div className="w-12 h-4 rounded-full bg-white/25" />
              </div>
              <div className="w-full flex justify-end mt-auto">
                <div className="w-28 h-7 rounded-lg bg-white/30" />
              </div>
            </div>

            {/* Skeleton Card 2 */}
            <div className="w-64 h-28 sm:h-30 rounded-2xl p-4 sm:p-4.5 bg-white/15 animate-pulse flex flex-col justify-between shrink-0 shadow-xs border border-white/10">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="size-7 rounded-xl bg-white/20" />
                  <div className="w-16 h-4 rounded-md bg-white/20" />
                </div>
              </div>
              <div className="w-full flex justify-end mt-auto">
                <div className="w-24 h-7 rounded-lg bg-white/20" />
              </div>
            </div>

            {/* Skeleton Add Balance */}
            <div className="min-w-[140px] w-36 h-28 sm:h-30 rounded-2xl border-2 border-dashed border-white/30 bg-white/10 shrink-0 animate-pulse flex flex-col items-center justify-center gap-1.5">
              <div className="p-2 rounded-full bg-white/20">
                <Plus className="size-4 text-white/50" />
              </div>
              <div className="w-16 h-3 rounded bg-white/20" />
            </div>
          </div>
        ) : sortedAccounts.length === 0 ? (
          /* Empty State: 100% width Add Balance card when no accounts exist */
          <div className="px-5">
            <button
              type="button"
              onClick={onAddAccountClick}
              className="w-full h-28 sm:h-30 rounded-2xl sm:rounded-3xl border-2 border-dashed border-white/40 hover:border-white/70 bg-white/15 hover:bg-white/25 active:scale-[0.99] transition-all flex flex-col items-center justify-center gap-1.5 text-white cursor-pointer p-5 group"
            >
              <div className="p-2.5 rounded-full bg-white/20 group-hover:bg-white/30 text-white transition-colors shadow-xs">
                <Plus className="size-5 stroke-[2.5]" />
              </div>
              <span className="text-sm font-semibold">Add Balance</span>
            </button>
          </div>
        ) : (
          /* Active Carousel when accounts exist */
          <div
            ref={scrollContainerRef}
            style={{ overflowAnchor: 'none', scrollPaddingLeft: '1.25rem' }}
            className="flex gap-3.5 overflow-x-auto pb-2 pt-1 pl-5 scroll-pl-5 scroll-snap-x no-scrollbar"
          >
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
              type="button"
              onClick={onAddAccountClick}
              className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-2xl border-2 border-dashed border-white/40 hover:border-white/70 bg-white/15 hover:bg-white/25 min-w-[140px] w-36 h-28 sm:h-30 scroll-snap-item shrink-0 transition-all text-white cursor-pointer"
            >
              <div className="p-2 rounded-full bg-white/20 text-white">
                <Plus className="size-4.5" />
              </div>
              <span className="text-xs font-semibold">Add Balance</span>
            </button>

            {/* Trailing spacer so the last card has breathing room at the end of scroll */}
            <div className="w-5 shrink-0" aria-hidden="true" />
          </div>
        )}
      </div>

      {/* TABLET / DESKTOP VIEW (>= 768px) */}
      <div className="hidden md:block">
        {isLoading ? (
          <div className="grid grid-cols-2 gap-3">
            <div className="h-28 p-4 rounded-2xl bg-white/20 animate-pulse border border-white/10" />
            <div className="h-28 p-4 rounded-2xl bg-white/15 animate-pulse border border-white/10" />
          </div>
        ) : sortedAccounts.length === 0 ? (
          /* Empty State: 100% width Add Balance card when no accounts exist */
          <button
            type="button"
            onClick={onAddAccountClick}
            className="w-full h-28 rounded-2xl border-2 border-dashed border-white/40 hover:border-white/70 bg-white/15 hover:bg-white/25 active:scale-[0.99] transition-all flex flex-col items-center justify-center gap-1.5 text-white cursor-pointer p-4 group"
          >
            <div className="p-2 rounded-full bg-white/20 group-hover:bg-white/30 text-white transition-colors">
              <Plus className="size-4.5 stroke-[2.5]" />
            </div>
            <span className="text-xs font-semibold">Add Balance</span>
          </button>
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
                className="w-full min-w-0 h-28 p-4"
                onSelect={() => onEditAccountClick?.(acc)}
              />
            ))}

            {/* Add Account Card */}
            <button
              type="button"
              onClick={onAddAccountClick}
              className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-2xl border-2 border-dashed border-white/40 hover:border-white/70 bg-white/15 hover:bg-white/25 h-28 transition-all text-white cursor-pointer"
            >
              <div className="p-1.5 rounded-full bg-white/20 text-white">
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
