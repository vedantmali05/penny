import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useForm, Controller } from 'react-hook-form';
import {
  Check,
  Landmark,
  Banknote,
  Wallet,
  PiggyBank,
  ArrowLeftRight,
  ArrowDownLeft,
  Trash2,
  ChevronRight,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Switch } from '../components/ui/switch';
import { Label } from '../components/ui/label';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '../components/ui/select';
import { AccountRepository } from '../db/AccountRepository';
import { getAuthUserId } from '../lib/supabase';
import { CreditBalanceModal } from '../components/accounts/CreditBalanceModal';
import { TransferMoneyModal } from '../components/accounts/TransferMoneyModal';
import { DeleteAccountModal } from '../components/accounts/DeleteAccountModal';
import { TransactionFeed } from '../components/transactions/TransactionFeed';
import { cn } from '../lib/utils';
import type { Account, AccountPresetType, Transaction } from '../types';

interface AccountManagementPageProps {
  accounts: Account[];
  transactions: Transaction[];
  onSaved: (message?: string) => void;
  onEditTransaction: (tx: Transaction) => void;
}

type FilterTab = 'balance_updates' | 'expenses' | 'all';

interface BalanceFormData {
  name: string;
  type: AccountPresetType;
  balance: string;
  isDefault: boolean;
}

export const AccountManagementPage: React.FC<AccountManagementPageProps> = ({
  accounts,
  transactions,
  onSaved,
  onEditTransaction,
}) => {
  const navigate = useNavigate();
  const { accountId } = useParams<{ accountId: string }>();

  const isNewMode = accountId === 'new';

  // Live query directly from IndexedDB for currentAccount to avoid prop timing races
  const currentAccount = useLiveQuery(
    () => (accountId && accountId !== 'new' ? AccountRepository.getById(accountId) : Promise.resolve(null)),
    [accountId]
  );

  // Form & UI state
  const [loadedAccountId, setLoadedAccountId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'edit' | 'history'>('edit');
  const [filterTab, setFilterTab] = useState<FilterTab>('balance_updates');

  // Sub-modal states
  const [isCreditOpen, setIsCreditOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    control,
    watch,
    formState: { isDirty },
  } = useForm<BalanceFormData>({
    defaultValues: {
      name: '',
      type: 'CASH',
      balance: '',
      isDefault: false,
    },
  });

  useEffect(() => {
    if (isNewMode) {
      if (loadedAccountId !== 'new') {
        reset({
          name: '',
          type: 'CASH',
          balance: '',
          isDefault: accounts.length === 0,
        });
        setLoadedAccountId('new');
      }
    } else if (currentAccount) {
      reset({
        name: currentAccount.name,
        type: currentAccount.type,
        balance: currentAccount.currentBalance.toString(),
        isDefault: currentAccount.isDefault,
      });
      setLoadedAccountId(currentAccount.id);
    }
  }, [
    currentAccount?.id,
    currentAccount?.currentBalance,
    currentAccount?.name,
    currentAccount?.type,
    currentAccount?.isDefault,
    isNewMode,
    accounts.length,
    loadedAccountId,
    reset,
  ]);

  const selectedType = watch('type');

  // Filter transactions for this specific account
  const accountTransactions = useMemo(() => {
    if (!currentAccount) return [];
    const accId = currentAccount.id;
    return transactions.filter((t) => {
      if (t.accountId === accId) return true;
      if (t.metadata?.fromAccountId === accId || t.metadata?.toAccountId === accId) return true;
      return false;
    });
  }, [currentAccount, transactions]);

  // Derived filtered transactions by tab
  const filteredTransactions = useMemo(() => {
    if (filterTab === 'balance_updates') {
      return accountTransactions.filter(
        (t) => t.mutationType === 'CREDIT' || t.mutationType === 'TRANSFER'
      );
    }
    if (filterTab === 'expenses') {
      return accountTransactions.filter(
        (t) => t.mutationType === 'DEBIT' || t.mutationType === 'RECORD_ONLY'
      );
    }
    return accountTransactions;
  }, [accountTransactions, filterTab]);

  const presets: { type: AccountPresetType; label: string; icon: React.ReactNode }[] = [
    { type: 'CASH', label: 'Cash', icon: <Banknote className="size-4" /> },
    { type: 'BANK', label: 'Bank Account', icon: <Landmark className="size-4" /> },
    { type: 'UPI_WALLET', label: 'UPI / Wallet', icon: <Wallet className="size-4" /> },
    { type: 'CUSTOM', label: 'Other', icon: <PiggyBank className="size-4" /> },
  ];

  const selectedPreset = presets.find((p) => p.type === selectedType) || presets[0];
  const hasMultipleAccounts = accounts.length > 1;

  const balanceUpdatesCount = useMemo(
    () =>
      accountTransactions.filter(
        (t) => t.mutationType === 'CREDIT' || t.mutationType === 'TRANSFER'
      ).length,
    [accountTransactions]
  );
  const expensesCount = useMemo(
    () =>
      accountTransactions.filter(
        (t) => t.mutationType === 'DEBIT' || t.mutationType === 'RECORD_ONLY'
      ).length,
    [accountTransactions]
  );

  const onSubmit = async (data: BalanceFormData) => {
    const numBalance = parseFloat(data.balance) || 0;

    if (currentAccount) {
      await AccountRepository.updateAccount(currentAccount.id, {
        name: data.name,
        type: data.type,
        isDefault: data.isDefault,
        currentBalance: numBalance,
      });
      onSaved('Balance updated');
    } else {
      const created = await AccountRepository.createAccount({
        userId: getAuthUserId(),
        name: data.name || 'New Balance',
        type: data.type,
        currentBalance: numBalance,
        isDefault: data.isDefault,
      });
      onSaved('Balance created');
      navigate(`/accounts/${created.id}`, { replace: true });
      return;
    }

    navigate(-1);
  };

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6 pb-16">
      {/* Mobile-only View Switcher Pill */}
      {currentAccount && (
        <div className="flex md:hidden items-center p-1 rounded-xl bg-muted/60 text-xs font-medium w-full">
          <button
            type="button"
            onClick={() => setMobileTab('edit')}
            className={cn(
              'flex-1 py-1.5 rounded-lg transition-all text-center cursor-pointer',
              mobileTab === 'edit'
                ? 'bg-foreground text-background shadow-xs font-semibold'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Edit Account
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('history')}
            className={cn(
              'flex-1 py-1.5 rounded-lg transition-all text-center cursor-pointer',
              mobileTab === 'history'
                ? 'bg-foreground text-background shadow-xs font-semibold'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Activity History ({accountTransactions.length})
          </button>
        </div>
      )}

      {/* 2-Column Responsive Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 xl:gap-12 items-start">
        {/* Left Column (Col 1): Flat Balance Editor Form (Sticky) */}
        <div
          className={cn(
            'col-span-12 md:col-span-5 lg:col-span-4 space-y-6 md:sticky md:top-[85px] md:self-start',
            currentAccount && mobileTab !== 'edit' && 'hidden md:block'
          )}
        >
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            {/* Field 1: Balance Name */}
            <div className="space-y-1.5">
              <Label htmlFor="page-acc-name" className="text-xs font-semibold">
                Balance Name
              </Label>
              <Input
                id="page-acc-name"
                type="text"
                placeholder="e.g. HDFC Bank, Cash, PhonePe"
                {...register('name', { required: true })}
                className="h-11 rounded-xl text-xs sm:text-sm font-semibold px-3.5"
              />
            </div>

            {/* Field 2: Balance Type Dropdown */}
            <div className="space-y-1.5">
              <Label htmlFor="page-acc-type" className="text-xs font-semibold">
                Balance Type
              </Label>
              <Controller
                name="type"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(val: string | null) => val && field.onChange(val as AccountPresetType)}
                  >
                    <SelectTrigger id="page-acc-type">
                      <SelectValue placeholder="Select balance type...">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="p-1 rounded-md bg-muted shrink-0 text-muted-foreground">
                            {selectedPreset.icon}
                          </div>
                          <span className="font-semibold">{selectedPreset.label}</span>
                        </div>
                      </SelectValue>
                    </SelectTrigger>

                    <SelectContent align="start" className="w-[var(--anchor-width)]">
                      {presets.map((p) => (
                        <SelectItem key={p.type} value={p.type}>
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="p-1 rounded-md bg-muted shrink-0 text-muted-foreground">
                              {p.icon}
                            </div>
                            <span className="font-medium">{p.label}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            {/* Field 3: Absolute Balance Input  */}
            <div className="space-y-1.5">
              <Label htmlFor="page-acc-balance" className="text-xs font-semibold">
                {currentAccount ? 'Set Absolute Balance' : 'Initial Balance'}
              </Label>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 text-muted-foreground font-bold select-none text-base sm:text-lg pointer-events-none">
                  ₹
                </span>
                <Input
                  id="page-acc-balance"
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  {...register('balance', { required: true })}
                  className="pl-9 pr-4 text-right font-bold tabular-nums text-lg sm:text-xl h-11 rounded-xl"
                />
              </div>
            </div>

            {/* 1. Default Balance Row Tile */}
            <div className="flex items-center justify-between p-3.5 rounded-xl border border-border/70 bg-card">
              <div className="space-y-0.5 select-none">
                <div className="text-xs sm:text-sm font-semibold text-foreground">
                  Default Balance
                </div>
                <div className="text-xs text-muted-foreground">
                  Use as your primary balance for new transactions
                </div>
              </div>
              <Controller
                name="isDefault"
                control={control}
                render={({ field }) => (
                  <Switch
                    checked={field.value}
                    onCheckedChange={(checked) => {
                      field.onChange(checked);
                      if (currentAccount) {
                        AccountRepository.updateAccount(currentAccount.id, { isDefault: checked });
                        onSaved(checked ? 'Set as default balance' : 'Removed as default balance');
                      }
                    }}
                  />
                )}
              />
            </div>

            {/* 2. Cancel + Save Changes Row */}
            <div className="flex items-center justify-between w-full pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate(-1)}
                className="h-10 px-4 text-sm font-semibold rounded-xl cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!isDirty}
                className="h-10 px-5 text-sm font-bold gap-2 rounded-xl shadow-sm bg-foreground text-background hover:bg-foreground/90 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Check className="size-4" />
                <span>Save Balance</span>
              </Button>
            </div>

            {/* 3. Leaving space ... Delete Button Tile */}
            {currentAccount && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setIsDeleteOpen(true)}
                  className="w-full flex items-center justify-between p-3.5 rounded-xl border border-destructive/25 bg-destructive/5 hover:bg-destructive/10 text-destructive transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-destructive/10 text-destructive shrink-0">
                      <Trash2 className="size-4" />
                    </div>
                    <div className="text-left">
                      <div className="text-xs sm:text-sm font-semibold text-destructive">Delete Balance</div>
                      <div className="text-[11px] text-destructive/70">Remove or reallocate this balance</div>
                    </div>
                  </div>
                  <ChevronRight className="size-4 text-destructive/70 group-hover:translate-x-0.5 transition-transform shrink-0" />
                </button>
              </div>
            )}
          </form>
        </div>

        {/* Right Column (Col 2): Account History */}
        <div
          className={cn(
            'col-span-12 md:col-span-7 lg:col-span-8 bg-card border border-border/40 rounded-3xl p-5 sm:p-6 shadow-2xs space-y-4',
            currentAccount && mobileTab !== 'history' && 'hidden md:block'
          )}
        >
          {/* Header Row: Filter Pills on Left (DueTab style) + Action Buttons on Right */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="inline-flex items-center p-1 rounded-xl bg-muted/60 text-xs font-medium">
              <button
                type="button"
                onClick={() => setFilterTab('balance_updates')}
                className={cn(
                  'px-3 py-1 rounded-lg transition-all cursor-pointer',
                  filterTab === 'balance_updates'
                    ? 'bg-foreground text-background shadow-xs font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Balance Updates ({balanceUpdatesCount})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('expenses')}
                className={cn(
                  'px-3 py-1 rounded-lg transition-all cursor-pointer',
                  filterTab === 'expenses'
                    ? 'bg-foreground text-background shadow-xs font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Expenses ({expensesCount})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('all')}
                className={cn(
                  'px-3 py-1 rounded-lg transition-all cursor-pointer',
                  filterTab === 'all'
                    ? 'bg-foreground text-background shadow-xs font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                All ({accountTransactions.length})
              </button>
            </div>

            {currentAccount && (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCreditOpen(true)}
                  className="h-9 px-3.5 gap-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-bold transition-all border-emerald-500/35 hover:border-emerald-500/60 shadow-2xs cursor-pointer"
                >
                  <ArrowDownLeft className="size-4 text-emerald-600 dark:text-emerald-400 stroke-[2.25]" />
                  <span>Credit Balance</span>
                </Button>

                {hasMultipleAccounts && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsTransferOpen(true)}
                    className="h-9 px-3.5 gap-2 rounded-xl bg-secondary/70 hover:bg-secondary/90 text-foreground text-xs font-bold transition-all border border-border/70 hover:border-blue-500/40 shadow-2xs cursor-pointer"
                  >
                    <ArrowLeftRight className="size-4 text-blue-500 stroke-[2.25]" />
                    <span>Transfer Money</span>
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Activity Feed rendered via standard TransactionFeed component */}
          <TransactionFeed
            transactions={filteredTransactions}
            accounts={accounts}
            onEditTransaction={onEditTransaction}
          />
        </div>
      </div>

      {/* Sub-modals */}
      {currentAccount && (
        <>
          <CreditBalanceModal
            isOpen={isCreditOpen}
            onClose={() => setIsCreditOpen(false)}
            account={currentAccount}
            onCredited={async (msg) => {
              onSaved(msg);
              const updated = await AccountRepository.getById(currentAccount.id);
              if (updated) {
                reset({
                  name: updated.name,
                  type: updated.type,
                  balance: updated.currentBalance.toString(),
                  isDefault: updated.isDefault,
                });
              }
            }}
          />

          <TransferMoneyModal
            isOpen={isTransferOpen}
            onClose={() => setIsTransferOpen(false)}
            sourceAccount={currentAccount}
            accounts={accounts}
            onTransferred={async (msg) => {
              onSaved(msg);
              const updated = await AccountRepository.getById(currentAccount.id);
              if (updated) {
                reset({
                  name: updated.name,
                  type: updated.type,
                  balance: updated.currentBalance.toString(),
                  isDefault: updated.isDefault,
                });
              }
            }}
          />

          <DeleteAccountModal
            isOpen={isDeleteOpen}
            onClose={() => setIsDeleteOpen(false)}
            account={currentAccount}
            allAccounts={accounts}
            onDeleted={(msg) => {
              onSaved(msg);
              navigate(-1);
            }}
          />
        </>
      )}
    </div>
  );
};

