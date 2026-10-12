import { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { toast } from 'sonner';
import { AccountRepository } from './db/AccountRepository';
import { TransactionRepository } from './db/TransactionRepository';
import { DueRepository } from './db/DueRepository';
import { db } from './db/db';

import { TopHeader } from './components/layout/TopHeader';
import { AppSidebar } from './components/layout/AppSidebar';
import { MobileNav } from './components/layout/MobileNav';

import { HomeTab } from './pages/HomeTab';
import { DueTab } from './pages/DueTab';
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

  // Mobile Feed fullscreen mode state
  const [isExpensesFullscreen, setIsExpensesFullscreen] = useState(false);

  // Auto reset client IndexedDB database to zero
  useEffect(() => {
    async function performFullReset() {
      const resetDone = localStorage.getItem('penny_data_reset_v2');
      if (!resetDone) {
        await db.accounts.clear();
        await db.transactions.clear();
        await db.debts.clear();
        await db.people.clear();
        await db.syncQueue.clear();
        await db.conflictClusters.clear();
        localStorage.setItem('penny_data_reset_v2', 'true');
        window.location.reload();
      }
    }
    performFullReset();
  }, []);

  // Reset fullscreen expenses state on route change
  useEffect(() => {
    if (location.pathname !== '/') {
      setIsExpensesFullscreen(false);
    }
  }, [location.pathname]);

  // Live queries from Dexie.js
  const liveAccounts = useLiveQuery(() => AccountRepository.getAccounts());
  const isAccountsLoading = liveAccounts === undefined;
  const accounts = liveAccounts || [];
  const transactions = useLiveQuery(() => TransactionRepository.getTransactions()) || [];
  const debts = useLiveQuery(() => DueRepository.getUnsettledDebts()) || [];
  const pendingSyncCount = useLiveQuery(() => db.syncQueue.count()) ?? 0;

  // Determine active tab from path
  const getActiveTabFromPath = (path: string): TabType => {
    if (path.startsWith('/due') || path.startsWith('/owe')) return 'due';
    return 'home';
  };

  const activeTab = getActiveTabFromPath(location.pathname);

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
              isHidden={isExpensesFullscreen}
            />

            <main className="flex-1 w-full max-w-none px-4 md:px-6 py-6 pb-24 md:pb-6">
              <Routes>
                <Route
                  path="/"
                  element={
                    <HomeTab
                      accounts={accounts}
                      transactions={transactions}
                      totalBalance={totalBalance}
                      isLoadingAccounts={isAccountsLoading}
                      onManageAccounts={handleAddAccount}
                      onAddAccount={handleAddAccount}
                      onEditAccount={handleEditAccount}
                      onAddTransaction={handleAddTransaction}
                      onEditTransaction={handleEditTransaction}
                      isExpensesFullscreen={isExpensesFullscreen}
                      setIsExpensesFullscreen={setIsExpensesFullscreen}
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
                      onToast={(msg) => toast.success(msg)}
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

            {/* Mobile Bottom Navigation Bar */}
            <MobileNav
              activeTab={activeTab}
              onTabChange={handleTabChange}
              unsettledDebtsCount={debts.length}
              isHidden={isExpensesFullscreen}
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
