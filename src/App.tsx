import { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { toast } from 'sonner';
import { AccountRepository } from './db/AccountRepository';
import { TransactionRepository } from './db/TransactionRepository';
import { DueRepository } from './db/DueRepository';
import { db } from './db/db';
import { getAuthUserId } from './lib/supabase';

import { TopHeader } from './components/layout/TopHeader';
import { AppSidebar } from './components/layout/AppSidebar';
import { MobileNav } from './components/layout/MobileNav';

import { HomeTab } from './pages/HomeTab';
import { DueTab } from './pages/DueTab';
import { YouTab } from './pages/YouTab';
import { ConflictResolutionPage } from './pages/ConflictResolutionPage';
import { AccountManagementPage } from './pages/AccountManagementPage';

import { TransactionEditModal } from './components/transactions/TransactionEditModal';

import { SidebarProvider, SidebarInset } from './components/ui/sidebar';
import { TooltipProvider } from './components/ui/tooltip';
import { Toaster } from './components/ui/sonner';

import type { Account, Transaction, TabType } from './types';

export function App() {
  const navigate = useNavigate();
  const location = useLocation();

  // Transaction Edit Modal state
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  // Live queries from Dexie.js
  const accounts = useLiveQuery(() => AccountRepository.getAccounts()) || [];
  const transactions = useLiveQuery(() => TransactionRepository.getTransactions()) || [];
  const debts = useLiveQuery(() => DueRepository.getUnsettledDebts()) || [];
  const pendingSyncCount = useLiveQuery(() => db.syncQueue.count()) ?? 0;

  // Determine active tab from path
  const getActiveTabFromPath = (path: string): TabType => {
    if (path.startsWith('/due') || path.startsWith('/owe')) return 'due';
    if (path.startsWith('/you')) return 'you';
    return 'home';
  };

  const activeTab = getActiveTabFromPath(location.pathname);

  // Seed default data if database is completely empty on first launch
  useEffect(() => {
    async function seedDefaults() {
      const existingAccs = await AccountRepository.getAccounts();
      if (existingAccs.length === 0) {
        const hdfc = await AccountRepository.createAccount({
          userId: getAuthUserId(),
          name: 'HDFC Bank',
          type: 'BANK',
          currentBalance: 24500,
          isDefault: true,
        });

        const cash = await AccountRepository.createAccount({
          userId: getAuthUserId(),
          name: 'Cash',
          type: 'CASH',
          currentBalance: 1200,
          isDefault: false,
        });

        await AccountRepository.createAccount({
          userId: getAuthUserId(),
          name: 'PhonePe',
          type: 'UPI_WALLET',
          currentBalance: 3500,
          isDefault: false,
        });

        // Seed transactions
        await TransactionRepository.addTransaction({
          userId: getAuthUserId(),
          accountId: hdfc.id,
          amount: 75,
          rawExpression: '20*3 + 15',
          label: 'Chai & Snacks',
          mutationType: 'DEBIT',
          timestamp: Date.now() - 3600000,
        });

        await TransactionRepository.addTransaction({
          userId: getAuthUserId(),
          accountId: cash.id,
          amount: 500,
          label: 'Petrol',
          mutationType: 'DEBIT',
          timestamp: Date.now() - 86400000,
        });

        // Seed owes
        await DueRepository.createDebt({
          userId: getAuthUserId(),
          personName: 'Rahul',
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
    navigate(`/accounts/${acc.id}`);
  };

  const handleAddAccount = () => {
    navigate('/accounts/new');
  };

  const handleEditTransaction = (tx: Transaction) => {
    if (tx.mutationType === 'TRANSFER' || tx.mutationType === 'CREDIT') return;
    setEditingTx(tx);
    setIsTxModalOpen(true);
  };

  const handleAddTransaction = () => {
    setEditingTx(null);
    setIsTxModalOpen(true);
  };

  const handleTabChange = (tab: TabType) => {
    if (tab === 'home') navigate('/');
    else if (tab === 'due' || tab === 'owe') navigate('/due');
    else if (tab === 'you') navigate('/you');
  };

  return (
    <TooltipProvider>
      <SidebarProvider defaultOpen={false}>
        <div className="min-h-screen bg-background text-foreground flex w-full">
          {/* App Sidebar */}
          <AppSidebar
            activeTab={activeTab}
            onTabChange={handleTabChange}
            unsettledDebtsCount={debts.length}
            accounts={accounts}
            onAddTransaction={handleAddTransaction}
            onAddAccount={handleAddAccount}
            onEditAccount={handleEditAccount}
          />

          {/* Main Inset Content Area */}
          <SidebarInset className="flex-1 flex flex-col min-w-0 min-h-screen">
            <TopHeader
              syncStatus={pendingSyncCount > 0 ? 'PENDING' : 'SYNCED'}
              pendingCount={pendingSyncCount}
              onOpenSyncPage={() => {
                if (location.pathname === '/sync') {
                  navigate(-1);
                } else {
                  navigate('/sync');
                }
              }}
            />

            <main className="flex-1 w-full max-w-none px-4 md:px-6 py-6">
              <Routes>
                <Route
                  path="/"
                  element={
                    <HomeTab
                      accounts={accounts}
                      transactions={transactions}
                      totalBalance={totalBalance}
                      onManageAccounts={() => navigate('/you')}
                      onAddAccount={handleAddAccount}
                      onEditAccount={handleEditAccount}
                      onAddTransaction={handleAddTransaction}
                      onEditTransaction={handleEditTransaction}
                    />
                  }
                />

                <Route
                  path="/due"
                  element={
                    <DueTab
                      debts={debts}
                      accounts={accounts}
                      onPersonCreated={() => { }}
                      onRefresh={() => { }}
                      onToast={(msg) => toast.success(msg)}
                    />
                  }
                />

                <Route
                  path="/owe"
                  element={
                    <DueTab
                      debts={debts}
                      accounts={accounts}
                      onPersonCreated={() => { }}
                      onRefresh={() => { }}
                      onToast={(msg) => toast.success(msg)}
                    />
                  }
                />

                <Route
                  path="/you"
                  element={
                    <YouTab
                      accounts={accounts}
                      onEditAccount={handleEditAccount}
                      onAddAccount={handleAddAccount}
                    />
                  }
                />

                <Route
                  path="/sync"
                  element={
                    <ConflictResolutionPage
                      conflictClusters={[]}
                      pendingCount={0}
                      onBack={() => navigate(-1)}
                      onResolveCluster={() => { }}
                    />
                  }
                />

                <Route
                  path="/accounts/:accountId"
                  element={
                    <AccountManagementPage
                      accounts={accounts}
                      transactions={transactions}
                      onSaved={(msg) => {
                        if (msg?.toLowerCase().includes('delete')) {
                          toast.error(msg);
                        } else {
                          toast.success(msg || 'Balance updated');
                        }
                      }}
                      onEditTransaction={handleEditTransaction}
                    />
                  }
                />
              </Routes>
            </main>

            {/* Mobile Navigation Sheet Trigger */}
            <MobileNav
              activeTab={activeTab}
              onTabChange={handleTabChange}
            />
          </SidebarInset>
        </div>

        {/* Transaction Edit Modal */}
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
