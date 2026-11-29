import { useState, useEffect, useRef } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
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
import { InboxTab } from './pages/InboxTab';
import { ConflictResolutionPage } from './pages/ConflictResolutionPage';
import { AccountManagementPage } from './pages/AccountManagementPage';

import { TransactionEditModal, type TransactionPrefill } from './components/transactions/TransactionEditModal';
import { initSmsCapture, SmsIngestService } from './sms/SmsIngestService';
import type { SmsCandidate } from './sms/smsTypes';
import { ensureAuth, supabase } from './lib/supabase';
import { AppLockScreen } from './components/security/AppLockScreen';
import { SecuritySettingsDialog } from './components/security/SecuritySettingsDialog';
import { loadSecurityConfig, type SecurityConfig } from './security/AppSecurity';
import { AppLockPlugin } from './security/AppLockPlugin';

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
  const [txPrefill, setTxPrefill] = useState<TransactionPrefill | null>(null);
  const [approvingCandidateId, setApprovingCandidateId] = useState<string | null>(null);

  // Mobile Feed fullscreen mode state
  const [isExpensesFullscreen, setIsExpensesFullscreen] = useState(false);

  // App Security & Lock state
  const [securityConfig, setSecurityConfig] = useState<SecurityConfig>(() => loadSecurityConfig());
  const [isLocked, setIsLocked] = useState<boolean>(() => loadSecurityConfig().lockEnabled);
  const [isSecurityOpen, setIsSecurityOpen] = useState(false);
  const backgroundedAtRef = useRef<number | null>(null);
  const isLockedRef = useRef<boolean>(isLocked);
  const justUnlockedAtRef = useRef<number>(0);

  useEffect(() => {
    isLockedRef.current = isLocked;
  }, [isLocked]);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      AppLockPlugin.setScreenPrivacy({ enabled: securityConfig.screenPrivacy });
    }
  }, [securityConfig.screenPrivacy]);

  useEffect(() => {
    const handleHidden = () => {
      if (isLockedRef.current) return;
      if (Date.now() - justUnlockedAtRef.current < 1500) return;
      if (loadSecurityConfig().lockEnabled && backgroundedAtRef.current === null) {
        backgroundedAtRef.current = Date.now();
      }
    };
    const handleVisible = () => {
      if (isLockedRef.current) return;
      if (Date.now() - justUnlockedAtRef.current < 1500) {
        backgroundedAtRef.current = null;
        return;
      }
      const cfg = loadSecurityConfig();
      if (!cfg.lockEnabled) return;
      const bgAt = backgroundedAtRef.current;
      backgroundedAtRef.current = null;
      if (bgAt !== null && Date.now() - bgAt >= cfg.autoLockSeconds * 1000) {
        setSecurityConfig(cfg);
        setIsLocked(true);
      }
    };

    const onVisChange = () => {
      if (document.visibilityState === 'hidden') handleHidden();
      else if (document.visibilityState === 'visible') handleVisible();
    };
    document.addEventListener('visibilitychange', onVisChange);

    let capListener: { remove: () => Promise<void> } | null = null;
    if (Capacitor.isNativePlatform()) {
      CapApp.addListener('appStateChange', ({ isActive }) => {
        if (!isActive) handleHidden();
        else handleVisible();
      }).then((h) => {
        capListener = h;
      });
    }

    return () => {
      document.removeEventListener('visibilitychange', onVisChange);
      capListener?.remove();
    };
  }, []);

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
      const historyCleared = localStorage.getItem('penny_history_cleared_v3');
      if (!historyCleared) {
        await db.transactions.clear();
        await db.conflictClusters.clear();
        await db.syncQueue.where('tableName').equals('transactions').delete();
        try {
          const uid = await ensureAuth();
          await supabase.from('transactions').delete().eq('user_id', uid);
        } catch (err) {
          console.warn('[Penny] Failed to clear remote transactions:', err);
        }
        localStorage.setItem('penny_history_cleared_v3', 'true');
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
  const pendingCandidateCount =
    useLiveQuery(() => db.smsCandidates.where('state').anyOf(['READY', 'PENDING', 'REVERSED']).count()) ?? 0;

  useEffect(() => {
    if (accounts.length > 0) {
      initSmsCapture(accounts);
    }
  }, [accounts.length]);

  useEffect(() => {
    const onFocus = () => {
      if (accounts.length > 0) {
        SmsIngestService.drain(accounts);
      }
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [accounts]);

  // Determine active tab from path
  const getActiveTabFromPath = (path: string): TabType => {
    if (path.startsWith('/due') || path.startsWith('/owe')) return 'due';
    if (path.startsWith('/inbox')) return 'inbox';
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
    setTxPrefill(null);
    setApprovingCandidateId(null);
    setEditingTx(tx);
    setIsTxModalOpen(true);
  };

  const handleAddTransaction = () => {
    setEditingTx(null);
    setTxPrefill(null);
    setApprovingCandidateId(null);
    setIsTxModalOpen(true);
  };

  const handleApproveCandidate = (candidate: SmsCandidate) => {
    setEditingTx(null);
    setApprovingCandidateId(candidate.id);
    setTxPrefill({
      amount: candidate.amount,
      label: candidate.counterparty || (candidate.direction === 'CREDIT' ? 'UPI Credit' : 'UPI Payment'),
      mutationType: candidate.direction === 'CREDIT' ? 'CREDIT' : 'DEBIT',
      accountId: candidate.accountId ?? null,
      timestamp: candidate.occurredAt,
    });
    setIsTxModalOpen(true);
  };

  const handleTabChange = (tab: TabType) => {
    if (tab === 'home') navigate('/');
    else if (tab === 'due' || tab === 'owe') navigate('/due');
    else if (tab === 'inbox') navigate('/inbox');
  };

  if (isLocked) {
    return (
      <>
        <AppLockScreen
          config={securityConfig}
          onUnlock={() => {
            backgroundedAtRef.current = null;
            justUnlockedAtRef.current = Date.now();
            setIsLocked(false);
          }}
        />
        <Toaster />
      </>
    );
  }

  return (
    <TooltipProvider>
      <SidebarProvider defaultOpen={false}>
        <div className="min-h-screen bg-background text-foreground flex w-full">
          {/* App Sidebar */}
          <AppSidebar
            activeTab={activeTab}
            onTabChange={handleTabChange}
            unsettledDebtsCount={debts.length}
            pendingCandidateCount={pendingCandidateCount}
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
              onOpenSecurity={() => setIsSecurityOpen(true)}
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
                      onOpenSecurity={() => setIsSecurityOpen(true)}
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
                  path="/inbox"
                  element={
                    <InboxTab
                      accounts={accounts}
                      onApproveCandidate={handleApproveCandidate}
                      onOpenSecurity={() => setIsSecurityOpen(true)}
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
              pendingCandidateCount={pendingCandidateCount}
              isHidden={isExpensesFullscreen}
            />
          </SidebarInset>
        </div>

        {/* Transaction Edit Modal */}
        <TransactionEditModal
          isOpen={isTxModalOpen}
          onClose={() => {
            setIsTxModalOpen(false);
            setTxPrefill(null);
            setApprovingCandidateId(null);
          }}
          accounts={accounts}
          editingTransaction={editingTx}
          prefill={txPrefill}
          onSaved={async (result) => {
            if (result.type === 'saved' && approvingCandidateId) {
              await db.smsCandidates.update(approvingCandidateId, {
                state: 'APPROVED',
                transactionId: result.transaction?.id,
                updatedAt: Date.now(),
              });
              setApprovingCandidateId(null);
              setTxPrefill(null);
            }
            if (result.type === 'deleted') {
              toast.error('Transaction deleted');
            } else if (result.type === 'updated') {
              toast.success('Transaction updated');
            } else {
              toast.success('Transaction saved');
            }
          }}
        />

        {/* Security Settings Dialog */}
        <SecuritySettingsDialog
          isOpen={isSecurityOpen}
          onClose={() => setIsSecurityOpen(false)}
          onConfigChange={(cfg) => setSecurityConfig(cfg)}
          onLockNow={() => setIsLocked(true)}
        />

        {/* Official Sonner Toast Provider */}
        <Toaster />
      </SidebarProvider>
    </TooltipProvider>
  );
}

export default App;
