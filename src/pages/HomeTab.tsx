import React, { useState, useEffect, useRef } from 'react';
import { Plus, ArrowLeft } from 'lucide-react';
import { BalancesCardCarousel } from '../components/accounts/BalancesCardCarousel';
import { TransactionFeed } from '../components/transactions/TransactionFeed';
import { Button } from '../components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/tabs';
import { cn } from '../lib/utils';
import type { Account, Transaction } from '../types';

interface HomeTabProps {
  accounts: Account[];
  transactions: Transaction[];
  totalBalance: number;
  isLoadingAccounts?: boolean;
  onManageAccounts: () => void;
  onAddAccount: () => void;
  onEditAccount: (acc: Account) => void;
  onAddTransaction: () => void;
  onEditTransaction: (tx: Transaction) => void;
  isExpensesFullscreen?: boolean;
  setIsExpensesFullscreen?: (val: boolean) => void;
}

type FeedTab = 'expenses' | 'balance-updates' | 'all';

export const HomeTab: React.FC<HomeTabProps> = ({
  accounts,
  transactions,
  totalBalance,
  isLoadingAccounts = false,
  onManageAccounts,
  onAddAccount,
  onEditAccount,
  onAddTransaction,
  onEditTransaction,
  isExpensesFullscreen = false,
  setIsExpensesFullscreen,
}) => {
  const [activeTab, setActiveTab] = useState<FeedTab>('expenses');
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const feedSectionRef = useRef<HTMLElement>(null);
  const isScrollingBackRef = useRef(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.innerWidth >= 768) {
        if (isExpensesFullscreen) setIsExpensesFullscreen?.(false);
        return;
      }

      if (isScrollingBackRef.current) return;

      const feedEl = feedSectionRef.current;
      if (!feedEl) return;

      // In selection mode: enforce staying in full screen and prevent scrolling above the feed
      if (isSelectionMode) {
        const targetTop = feedEl.offsetTop;
        if (window.scrollY < targetTop) {
          window.scrollTo({ top: targetTop });
        }
        return;
      }

      const scrollY = window.scrollY;
      const rect = feedEl.getBoundingClientRect();

      // Trigger full screen when the top of the feed reaches the top area (<= 75px)
      // or scrollY has scrolled past the balances section
      if (rect.top <= 75 || scrollY >= 180) {
        if (!isExpensesFullscreen) {
          setIsExpensesFullscreen?.(true);
        }
      } else if (scrollY < 50) {
        if (isExpensesFullscreen) {
          setIsExpensesFullscreen?.(false);
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isExpensesFullscreen, setIsExpensesFullscreen, isSelectionMode]);

  // Lock downward drag (scrolling up past feed) during selection mode
  useEffect(() => {
    if (!isSelectionMode) return;

    let touchStartY = 0;

    const handleTouchStart = (e: TouchEvent) => {
      touchStartY = e.touches[0]?.clientY || 0;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isSelectionMode) return;
      const feedEl = feedSectionRef.current;
      if (!feedEl) return;

      const currentY = e.touches[0]?.clientY || 0;
      const isDraggingDown = currentY > touchStartY;

      // If at or above the feed top and trying to drag down (scroll up past feed)
      if (window.scrollY <= feedEl.offsetTop && isDraggingDown) {
        e.preventDefault();
      }
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, [isSelectionMode]);

  const handleSelectionModeChange = (isSelecting: boolean) => {
    setIsSelectionMode(isSelecting);
    if (isSelecting) {
      if (window.innerWidth < 768) {
        setIsExpensesFullscreen?.(true);
        if (window.scrollY < 140 && feedSectionRef.current) {
          const targetTop = feedSectionRef.current.offsetTop;
          window.scrollTo({ top: targetTop, behavior: 'smooth' });
        }
      }
    }
    // Full screen exit is intentionally NOT handled here
  };

  const handleBackToBalances = () => {
    isScrollingBackRef.current = true;
    setIsExpensesFullscreen?.(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const checkScrollEnd = () => {
      if (window.scrollY <= 10) {
        isScrollingBackRef.current = false;
        window.removeEventListener('scroll', checkScrollEnd);
      }
    };
    window.addEventListener('scroll', checkScrollEnd, { passive: true });
    setTimeout(() => {
      isScrollingBackRef.current = false;
      window.removeEventListener('scroll', checkScrollEnd);
    }, 600);
  };

  const expensesTx = transactions.filter(
    (t) => t.mutationType === 'DEBIT' || t.mutationType === 'RECORD_ONLY'
  );
  const balanceUpdatesTx = transactions.filter(
    (t) => t.mutationType === 'TRANSFER' || t.mutationType === 'CREDIT'
  );
  const allTx = transactions;

  return (
    <div className="w-full pb-24 md:pb-8">
      {/* MOBILE VIEW (< 768px): Single-column stacked stream */}
      <div className="md:hidden">
        <section className="-mx-4 -mt-6">
          <BalancesCardCarousel
            accounts={accounts}
            totalBalance={totalBalance}
            isLoading={isLoadingAccounts}
            onManageClick={onManageAccounts}
            onAddAccountClick={onAddAccount}
            onEditAccountClick={onEditAccount}
          />
        </section>

        {/* Mobile View Feed Section overlapping pink balances with rounded top sheet */}
        <section
          ref={feedSectionRef}
          className={cn(
            "-mx-4 -mt-6 relative z-10 pb-6 px-4 sm:px-5 bg-card border-t border-border/30 space-y-4 transition-all duration-300",
            isExpensesFullscreen
              ? "rounded-t-none border-t-transparent pt-0 min-h-screen"
              : "rounded-t-[32px] sm:rounded-t-[36px] pt-4"
          )}
        >
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as FeedTab)} className="w-full">
            {/* Screen-Specific Sticky Header */}
            <div
              className={cn(
                "sticky top-0 z-30 transition-all duration-300 -mx-4 sm:-mx-5 px-4 sm:px-5 flex items-center justify-between",
                isExpensesFullscreen
                  ? "bg-card/95 backdrop-blur-md border-b border-border/60 py-2.5 pt-[max(env(safe-area-inset-top,0px),0.75rem)] shadow-2xs"
                  : "bg-transparent border-b-transparent py-0.5"
              )}
            >
              {/* Back Button beside the Tabs (hidden during selection mode) */}
              <button
                type="button"
                onClick={handleBackToBalances}
                aria-label="Back to balances"
                className={cn(
                  "flex items-center justify-center size-9 rounded-full bg-muted/70 hover:bg-muted text-foreground transition-all duration-300 cursor-pointer shrink-0 active:scale-90",
                  isExpensesFullscreen && !isSelectionMode
                    ? "opacity-100 translate-x-0 pointer-events-auto mr-2"
                    : "opacity-0 -translate-x-3 pointer-events-none w-0 h-0 p-0 m-0 overflow-hidden"
                )}
              >
                <ArrowLeft className="size-4.5 stroke-[2.2]" />
              </button>

              {/* Tabs right aligned */}
              <div className="flex items-center overflow-x-auto no-scrollbar py-0.5 ml-auto">
                <TabsList variant="pills" className="flex gap-2 ml-auto">
                  <TabsTrigger value="expenses">Expenses</TabsTrigger>
                  <TabsTrigger value="balance-updates">Balance Updates</TabsTrigger>
                  <TabsTrigger value="all">All</TabsTrigger>
                </TabsList>
              </div>
            </div>

            <TabsContent value="expenses" className="mt-4">
              <TransactionFeed
                transactions={expensesTx}
                accounts={accounts}
                onEditTransaction={onEditTransaction}
                onSelectionModeChange={handleSelectionModeChange}
              />
            </TabsContent>

            <TabsContent value="balance-updates" className="mt-4">
              <TransactionFeed
                transactions={balanceUpdatesTx}
                accounts={accounts}
                onEditTransaction={onEditTransaction}
                onSelectionModeChange={handleSelectionModeChange}
              />
            </TabsContent>

            <TabsContent value="all" className="mt-4">
              <TransactionFeed
                transactions={allTx}
                accounts={accounts}
                onEditTransaction={onEditTransaction}
                onSelectionModeChange={handleSelectionModeChange}
              />
            </TabsContent>
          </Tabs>
        </section>

        {/* Floating Action Button (FAB) on Mobile: above bottom navigation bar or at bottom when nav hidden */}
        {activeTab === 'expenses' && (
          <button
            type="button"
            onClick={onAddTransaction}
            aria-label="Add Expense"
            className={cn(
              "fixed right-5 z-40 md:hidden h-12 px-5 rounded-full bg-companion-dark hover:bg-companion-dark/90 text-white shadow-md active:scale-95 transition-all flex items-center gap-2 font-bold text-sm cursor-pointer touch-manipulation shadow-companion-dark/25",
              isExpensesFullscreen
                ? "bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))]"
                : "bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))]",
              isSelectionMode && "scale-0 opacity-0 pointer-events-none"
            )}
          >
            <Plus className="size-5 stroke-[2.5]" />
            <span>Add</span>
          </button>
        )}
      </div>

      {/* TABLET & DESKTOP VIEW (>= 768px): 100% Width 2-Column Split Dashboard Pane */}
      <div className="hidden md:grid md:grid-cols-12 gap-8 lg:gap-10 xl:gap-12 items-start w-full">
        {/* Left Pane: Balances & Accounts Grid */}
        <section className="md:col-span-5 lg:col-span-4 xl:col-span-4 sticky top-[73px] space-y-6">
          <BalancesCardCarousel
            accounts={accounts}
            totalBalance={totalBalance}
            isLoading={isLoadingAccounts}
            onManageClick={onManageAccounts}
            onAddAccountClick={onAddAccount}
            onEditAccountClick={onEditAccount}
          />
        </section>

        {/* Right Pane: Tabbed Feed Stream wrapped in opaque card */}
        <section className="md:col-span-7 lg:col-span-8 xl:col-span-8 p-5 sm:p-6 rounded-3xl bg-card border border-border/40 shadow-2xs min-w-0">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as FeedTab)} className="w-full">
            <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4">
              {activeTab === 'expenses' ? (
                <Button onClick={onAddTransaction} className="gap-1.5 shadow-2xs shrink-0 px-4 h-9 text-xs sm:text-sm font-semibold cursor-pointer bg-companion-dark hover:bg-companion-dark/90 text-white rounded-full">
                  <Plus className="size-4 stroke-[2.5]" />
                  <span className="hidden md:hidden lg:inline">Add Expense</span>
                  <span className="lg:hidden font-medium">Add</span>
                </Button>
              ) : <div />}

              <TabsList variant="pills" className="flex gap-2 ml-auto">
                <TabsTrigger value="expenses">Expenses</TabsTrigger>
                <TabsTrigger value="balance-updates">Balance Updates</TabsTrigger>
                <TabsTrigger value="all">All</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="expenses" className="mt-4">
              <TransactionFeed
                transactions={expensesTx}
                accounts={accounts}
                onEditTransaction={onEditTransaction}
              />
            </TabsContent>

            <TabsContent value="balance-updates" className="mt-4">
              <TransactionFeed
                transactions={balanceUpdatesTx}
                accounts={accounts}
                onEditTransaction={onEditTransaction}
              />
            </TabsContent>

            <TabsContent value="all" className="mt-4">
              <TransactionFeed
                transactions={allTx}
                accounts={accounts}
                onEditTransaction={onEditTransaction}
              />
            </TabsContent>
          </Tabs>
        </section>
      </div>
    </div>
  );
};
