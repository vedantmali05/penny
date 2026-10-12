import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { BalancesCardCarousel } from '../components/accounts/BalancesCardCarousel';
import { TransactionFeed } from '../components/transactions/TransactionFeed';
import { Button } from '../components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/tabs';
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
}) => {
  const [activeTab, setActiveTab] = useState<FeedTab>('expenses');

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
        <section className="-mx-4 -mt-6 relative z-10 pt-3 pb-6 px-4 sm:px-5 rounded-t-[32px] sm:rounded-t-[36px] bg-card border-t border-border/30 space-y-4 overflow-hidden">
          {/* Grab handle indicator matching reference */}
          <div className="w-10 h-1.5 rounded-full bg-muted-foreground/25 mx-auto mb-3" aria-hidden="true" />

          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as FeedTab)} className="w-full">
            <div className="flex items-center justify-between gap-2">
              <TabsList className="h-9 p-1">
                <TabsTrigger value="expenses" className="px-2.5 sm:px-3 text-xs sm:text-sm">Expenses</TabsTrigger>
                <TabsTrigger value="balance-updates" className="px-2.5 sm:px-3 text-xs sm:text-sm">Balance Updates</TabsTrigger>
                <TabsTrigger value="all" className="px-2.5 sm:px-3 text-xs sm:text-sm">All</TabsTrigger>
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

        {/* Floating Action Button (FAB) on Mobile: above bottom navigation bar */}
        {activeTab === 'expenses' && (
          <button
            type="button"
            onClick={onAddTransaction}
            aria-label="Add Expense"
            className="fixed right-5 bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))] z-40 md:hidden h-12 px-5 rounded-full bg-companion-dark hover:bg-companion-dark/90 text-white shadow-md active:scale-95 transition-all flex items-center gap-2 font-bold text-sm cursor-pointer touch-manipulation shadow-companion-dark/25"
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
              <TabsList className="h-9 p-1">
                <TabsTrigger value="expenses" className="px-2.5 sm:px-3 text-xs sm:text-sm">Expenses</TabsTrigger>
                <TabsTrigger value="balance-updates" className="px-2.5 sm:px-3 text-xs sm:text-sm">Balance Updates</TabsTrigger>
                <TabsTrigger value="all" className="px-2.5 sm:px-3 text-xs sm:text-sm">All</TabsTrigger>
              </TabsList>

              {activeTab === 'expenses' && (
                <Button onClick={onAddTransaction} className="gap-1.5 shadow-2xs shrink-0 px-3 sm:px-3.5 h-9 text-xs sm:text-sm font-medium cursor-pointer">
                  <Plus className="size-4 stroke-[2.5]" />
                  <span className="hidden md:hidden lg:inline">Add Expense</span>
                  <span className="lg:hidden font-medium">Add</span>
                </Button>
              )}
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
