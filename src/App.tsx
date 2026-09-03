import { useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { toast } from 'sonner';
import { AccountRepository } from './db/AccountRepository';
import { TransactionRepository } from './db/TransactionRepository';
import { DueRepository } from './db/DueRepository';
import { PersonRepository } from './db/PersonRepository';

import { TopHeader } from './components/layout/TopHeader';
import { AppSidebar } from './components/layout/AppSidebar';
import { MobileNav } from './components/layout/MobileNav';

import { HomeTab } from './pages/HomeTab';
import { DueTab } from './pages/DueTab';
import { YouTab } from './pages/YouTab';
import { ConflictResolutionPage } from './pages/ConflictResolutionPage';

import { BalanceEditModal } from './components/accounts/BalanceEditModal';
import { TransactionEditModal } from './components/transactions/TransactionEditModal';

import { SidebarProvider, SidebarInset } from './components/ui/sidebar';
import { TooltipProvider } from './components/ui/tooltip';
import { Toaster } from './components/ui/sonner';

import type { Account, Transaction, TabType } from './types';

export function App() {
  const [activeTab, setActiveTab] = useState<TabType>('home');
  const [isSyncPageOpen, setIsSyncPageOpen] = useState(false);

  // Modals state
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);

  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  // Live queries from Dexie.js
  const accounts = useLiveQuery(() => AccountRepository.getAccounts()) || [];
  const transactions = useLiveQuery(() => TransactionRepository.getTransactions()) || [];
  const debts = useLiveQuery(() => DueRepository.getUnsettledDebts()) || [];
  const people = useLiveQuery(() => PersonRepository.getPeople()) || [];

  // Seed default data if database is completely empty on first launch
  useEffect(() => {
    async function seedDefaults() {
      const existingAccs = await AccountRepository.getAccounts();
      if (existingAccs.length === 0) {
        const hdfc = await AccountRepository.createAccount({
          userId: 'local-user',
          name: 'HDFC Bank',
          type: 'BANK',
          currentBalance: 24500,
          isDefault: true,
        });

        const cash = await AccountRepository.createAccount({
          userId: 'local-user',
          name: 'Cash',
          type: 'CASH',
          currentBalance: 1200,
          isDefault: false,
        });

        await AccountRepository.createAccount({
          userId: 'local-user',
          name: 'PhonePe',
          type: 'UPI_WALLET',
          currentBalance: 3500,
          isDefault: false,
        });

        const rahul = await PersonRepository.createPerson('Rahul');
        await PersonRepository.createPerson('Priya');

        // Seed transactions
        await TransactionRepository.addTransaction({
          userId: 'local-user',
          accountId: hdfc.id,
          amount: 75,
          rawExpression: '20*3 + 15',
          label: 'Chai & Snacks',
          mutationType: 'DEBIT',
          timestamp: Date.now() - 3600000,
        });

        await TransactionRepository.addTransaction({
          userId: 'local-user',
          accountId: cash.id,
          amount: 500,
          label: 'Petrol',
          mutationType: 'DEBIT',
          timestamp: Date.now() - 86400000,
        });

        // Seed owes
        await DueRepository.createDebt({
          userId: 'local-user',
          personId: rahul.id,
          label: 'Dinner Split',
          amount: 250,
          remainingAmount: 250,
          direction: 'OWED_BY_CONTACT',
          balanceDeductible: false,
          status: 'UNSETTLED',
        });
      }
    }
    seedDefaults();
  }, []);

  const totalBalance = accounts.reduce((acc, a) => acc + a.currentBalance, 0);

  const handleEditAccount = (acc: Account) => {
    setEditingAccount(acc);
    setIsAccountModalOpen(true);
  };

  const handleAddAccount = () => {
    setEditingAccount(null);
    setIsAccountModalOpen(true);
  };

  const handleEditTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    setIsTxModalOpen(true);
  };

  const handleAddTransaction = () => {
    setEditingTx(null);
    setIsTxModalOpen(true);
  };

  return (
    <TooltipProvider>
      <SidebarProvider defaultOpen={false}>
        <div className="min-h-screen bg-background text-foreground flex w-full">
          {/* App Sidebar (handles Collapsible Full & Icon Rail) */}
          <AppSidebar
            activeTab={activeTab}
            onTabChange={(tab) => {
              setActiveTab(tab);
              setIsSyncPageOpen(false);
            }}
            unsettledDebtsCount={debts.length}
            accounts={accounts}
            onAddTransaction={handleAddTransaction}
            onAddAccount={handleAddAccount}
          />

          {/* Main Inset Content Area */}
          <SidebarInset className="flex-1 flex flex-col min-w-0 min-h-screen">
            <TopHeader
              syncStatus="SYNCED"
              pendingCount={0}
              onOpenSyncPage={() => setIsSyncPageOpen(!isSyncPageOpen)}
            />

            <main className="flex-1 w-full max-w-none px-4 md:px-6 py-6">
              {isSyncPageOpen ? (
                <ConflictResolutionPage
                  conflictClusters={[]}
                  pendingCount={0}
                  onBack={() => setIsSyncPageOpen(false)}
                  onResolveCluster={() => { }}
                />
              ) : (
                <>
                  {activeTab === 'home' && (
                    <HomeTab
                      accounts={accounts}
                      transactions={transactions}
                      totalBalance={totalBalance}
                      onManageAccounts={() => setActiveTab('you')}
                      onAddAccount={handleAddAccount}
                      onEditAccount={handleEditAccount}
                      onAddTransaction={handleAddTransaction}
                      onEditTransaction={handleEditTransaction}
                    />
                  )}

                  {(activeTab === 'due' || activeTab === 'owe') && (
                    <DueTab
                      debts={debts}
                      people={people}
                      accounts={accounts}
                      onPersonCreated={() => { }}
                      onRefresh={() => { }}
                      onToast={(msg) => toast.success(msg)}
                    />
                  )}

                  {activeTab === 'you' && (
                    <YouTab
                      accounts={accounts}
                      people={people}
                      onEditAccount={handleEditAccount}
                      onAddAccount={handleAddAccount}
                    />
                  )}
                </>
              )}
            </main>

            {/* Mobile Navigation Sheet Trigger */}
            <MobileNav
              activeTab={activeTab}
              onTabChange={(tab) => {
                setActiveTab(tab);
                setIsSyncPageOpen(false);
              }}
            />
          </SidebarInset>
        </div>

        {/* Modals */}
        <BalanceEditModal
          isOpen={isAccountModalOpen}
          onClose={() => setIsAccountModalOpen(false)}
          editingAccount={editingAccount}
          accounts={accounts}
          onSaved={(msg) => {
            if (msg?.toLowerCase().includes('delete')) {
              toast.error(msg);
            } else {
              toast.success(msg || 'Account updated');
            }
          }}
        />

        <TransactionEditModal
          isOpen={isTxModalOpen}
          onClose={() => setIsTxModalOpen(false)}
          accounts={accounts}
          editingTransaction={editingTx}
          onSaved={(result) => {
            if (result.type === 'deleted') {
              toast.error('Transaction deleted');
            } else if (result.type === 'updated') {
              toast.success('Transaction updated');
            } else {
              toast.success('Transaction saved');
            }
          }}
        />

        {/* Official Sonner Toast Provider */}
        <Toaster />
      </SidebarProvider>
    </TooltipProvider>
  );
}

export default App;
