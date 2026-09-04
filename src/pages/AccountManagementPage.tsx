import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Landmark,
  Banknote,
  Wallet,
  PiggyBank,
  ArrowLeftRight,
  ArrowDownLeft,
  ArrowUpRight,
  Trash2,
  Receipt,
  History,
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
import { Tabs, TabsList, TabsTrigger } from '../components/ui/tabs';
import { AccountRepository } from '../db/AccountRepository';
import { CreditBalanceModal } from '../components/accounts/CreditBalanceModal';
import { TransferMoneyModal } from '../components/accounts/TransferMoneyModal';
import { DeleteAccountModal } from '../components/accounts/DeleteAccountModal';
import { formatCurrency } from '../lib/utils';
import type { Account, AccountPresetType, Transaction } from '../types';

interface AccountManagementPageProps {
  accounts: Account[];
  transactions: Transaction[];
  onSaved: (message?: string) => void;
  onEditTransaction?: (tx: Transaction) => void;
}

type FilterTab = 'all' | 'credits' | 'transfers' | 'expenses';

export const AccountManagementPage: React.FC<AccountManagementPageProps> = ({
  accounts,
  transactions,
  onSaved,
  onEditTransaction,
}) => {
  const navigate = useNavigate();
  const { accountId } = useParams<{ accountId: string }>();

  const isNewMode = accountId === 'new';
  const currentAccount = accounts.find((a) => a.id === accountId) || null;

  // Form state
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountPresetType>('CASH');
  const [balance, setBalance] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [filterTab, setFilterTab] = useState<FilterTab>('all');

  // Sub-modal states
  const [isCreditOpen, setIsCreditOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  useEffect(() => {
    if (currentAccount) {
      setName(currentAccount.name);
      setType(currentAccount.type);
      setBalance(currentAccount.currentBalance.toString());
      setIsDefault(currentAccount.isDefault);
    } else if (isNewMode) {
      setName('');
      setType('CASH');
      setBalance('');
      setIsDefault(accounts.length === 0);
    }
  }, [currentAccount, accountId, isNewMode, accounts.length]);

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
    if (filterTab === 'credits') {
      return accountTransactions.filter((t) => t.mutationType === 'CREDIT');
    }
    if (filterTab === 'transfers') {
      return accountTransactions.filter((t) => t.mutationType === 'TRANSFER');
    }
    if (filterTab === 'expenses') {
      return accountTransactions.filter(
        (t) => t.mutationType === 'DEBIT' || t.mutationType === 'RECORD_ONLY'
      );
    }
    return accountTransactions;
  }, [accountTransactions, filterTab]);

  // Calculations for stats
  const totalCredits = useMemo(() => {
    return accountTransactions
      .filter((t) => t.mutationType === 'CREDIT')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [accountTransactions]);

  const totalDebits = useMemo(() => {
    return accountTransactions
      .filter((t) => t.mutationType === 'DEBIT')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [accountTransactions]);

  const presets: { type: AccountPresetType; label: string; icon: React.ReactNode }[] = [
    { type: 'CASH', label: 'Cash', icon: <Banknote className="size-4" /> },
    { type: 'BANK', label: 'Bank Account', icon: <Landmark className="size-4" /> },
    { type: 'UPI_WALLET', label: 'UPI / Wallet', icon: <Wallet className="size-4" /> },
    { type: 'CUSTOM', label: 'Other', icon: <PiggyBank className="size-4" /> },
  ];

  const selectedPreset = presets.find((p) => p.type === type) || presets[0];
  const hasMultipleAccounts = accounts.length > 1;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numBalance = parseFloat(balance) || 0;

    if (currentAccount) {
      await AccountRepository.setBalance(currentAccount.id, numBalance);
      if (
        name !== currentAccount.name ||
        type !== currentAccount.type ||
        isDefault !== currentAccount.isDefault
      ) {
        const accs = await AccountRepository.getAccounts();
        const target = accs.find((a) => a.id === currentAccount.id);
        if (target) {
          target.name = name;
          target.type = type;
          target.isDefault = isDefault;
        }
      }
      onSaved('Balance updated');
    } else {
      const created = await AccountRepository.createAccount({
        userId: 'local-user',
        name: name || 'New Balance',
        type,
        currentBalance: numBalance,
        isDefault,
      });
      onSaved('Balance created');
      navigate(`/accounts/${created.id}`, { replace: true });
      return;
    }

    navigate(-1);
  };

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6 pb-16">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/50 pb-4">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={() => navigate(-1)}
            className="h-10 w-10 rounded-xl shrink-0 cursor-pointer"
            title="Go back"
          >
            <ArrowLeft className="size-5 text-foreground" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight font-serif text-foreground">
                {isNewMode ? 'Add New Balance' : currentAccount?.name || 'Account Management'}
              </h1>
              {currentAccount && (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-muted text-muted-foreground uppercase tracking-wider">
                  {selectedPreset.label}
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isNewMode
                ? 'Create a new financial account balance'
                : 'Manage ground truth balance, transfers, credits, and audit history'}
            </p>
          </div>
        </div>

        {currentAccount && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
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

      {/* 2-Column Responsive Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left Column (Col 1): Balance Editor Form ("As it is, see SS") */}
        <div className="md:col-span-5 lg:col-span-5 bg-card border border-border/60 rounded-3xl p-5 sm:p-6 shadow-2xs space-y-6">
          <div className="border-b border-border/40 pb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-muted text-muted-foreground">
                {selectedPreset.icon}
              </div>
              <span>Balance Details</span>
            </h2>
            {currentAccount && (
              <span className="text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg">
                Current: {formatCurrency(currentAccount.currentBalance)}
              </span>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Field 1: Balance Name */}
            <div className="space-y-1.5">
              <Label htmlFor="page-acc-name" className="text-xs font-semibold">
                Balance Name
              </Label>
              <Input
                id="page-acc-name"
                type="text"
                required
                placeholder="e.g. HDFC Bank, Cash, PhonePe"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-11 rounded-xl text-xs sm:text-sm font-semibold px-3.5"
              />
            </div>

            {/* Field 2: Balance Type Dropdown */}
            <div className="space-y-1.5">
              <Label htmlFor="page-acc-type" className="text-xs font-semibold">
                Balance Type
              </Label>
              <Select
                value={type}
                onValueChange={(val: string | null) => val && setType(val as AccountPresetType)}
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
            </div>

            {/* Field 3: Absolute Balance Input (Ground Truth) */}
            <div className="space-y-1.5">
              <Label htmlFor="page-acc-balance" className="text-xs font-semibold">
                {currentAccount ? 'Set Absolute Balance (Ground Truth)' : 'Initial Balance'}
              </Label>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 text-muted-foreground font-bold select-none text-base sm:text-lg pointer-events-none">
                  ₹
                </span>
                <Input
                  id="page-acc-balance"
                  type="number"
                  step="0.01"
                  required
                  placeholder="0.00"
                  value={balance}
                  onChange={(e) => setBalance(e.target.value)}
                  className="pl-9 pr-4 text-right font-bold tabular-nums text-lg sm:text-xl h-11 rounded-xl"
                />
              </div>

              {/* Compact Row: Default Balance Switch + Credit & Transfer buttons */}
              <div className="flex items-center justify-between gap-3 pt-3">
                <label className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-foreground cursor-pointer select-none">
                  <Switch
                    checked={isDefault}
                    onCheckedChange={(checked) => setIsDefault(checked)}
                  />
                  <span>Default Balance</span>
                </label>

                {currentAccount && (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsCreditOpen(true)}
                      className="h-10 px-4 gap-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs sm:text-sm font-bold transition-all border-emerald-500/35 hover:border-emerald-500/60 shadow-2xs cursor-pointer"
                    >
                      <ArrowDownLeft className="size-4 text-emerald-600 dark:text-emerald-400 stroke-[2.25]" />
                      <span>Credit</span>
                    </Button>

                    {hasMultipleAccounts && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsTransferOpen(true)}
                        className="h-10 px-4 gap-2 rounded-xl bg-secondary/70 hover:bg-secondary/90 text-foreground text-xs sm:text-sm font-bold transition-all border border-border/70 hover:border-blue-500/40 shadow-2xs cursor-pointer"
                      >
                        <ArrowLeftRight className="size-4 text-blue-500 stroke-[2.25]" />
                        <span>Transfer</span>
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Footer Buttons Bar */}
            <div className="flex items-center justify-between pt-4 border-t border-border/40">
              {currentAccount ? (
                <button
                  type="button"
                  onClick={() => setIsDeleteOpen(true)}
                  className="text-xs text-muted-foreground hover:text-destructive flex items-center gap-1.5 font-medium transition-colors cursor-pointer px-2.5 py-1.5 rounded-lg hover:bg-destructive/10"
                >
                  <Trash2 className="size-4" />
                  <span>Delete Balance</span>
                </button>
              ) : (
                <div />
              )}
              <div className="flex items-center gap-2.5">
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
                  className="h-10 px-5 text-sm font-bold gap-2 rounded-xl shadow-sm bg-foreground text-background hover:bg-foreground/90 cursor-pointer"
                >
                  <Check className="size-4" />
                  <span>Save Balance</span>
                </Button>
              </div>
            </div>
          </form>
        </div>

        {/* Right Column (Col 2): Account History (Transfers & Credits for THAT account) */}
        <div className="md:col-span-7 lg:col-span-7 bg-card border border-border/60 rounded-3xl p-5 sm:p-6 shadow-2xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/40 pb-4">
            <div>
              <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
                <History className="size-4 text-primary" />
                <span>Account Activity & History</span>
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                All credits, transfers, and expense entries associated with this account
              </p>
            </div>

            {currentAccount && accountTransactions.length > 0 && (
              <div className="flex items-center gap-3 text-xs font-semibold tabular-nums text-muted-foreground">
                <span className="text-emerald-600 dark:text-emerald-400">
                  + {formatCurrency(totalCredits)} credits
                </span>
                <span>•</span>
                <span>- {formatCurrency(totalDebits)} debits</span>
              </div>
            )}
          </div>

          {/* Filter Tabs */}
          <Tabs
            value={filterTab}
            onValueChange={(v) => setFilterTab(v as FilterTab)}
            className="w-full"
          >
            <TabsList className="w-full sm:w-auto grid grid-cols-4 sm:flex">
              <TabsTrigger value="all" className="text-xs">
                All ({accountTransactions.length})
              </TabsTrigger>
              <TabsTrigger value="credits" className="text-xs">
                Credits (+
                {accountTransactions.filter((t) => t.mutationType === 'CREDIT').length})
              </TabsTrigger>
              <TabsTrigger value="transfers" className="text-xs">
                Transfers (↔
                {accountTransactions.filter((t) => t.mutationType === 'TRANSFER').length})
              </TabsTrigger>
              <TabsTrigger value="expenses" className="text-xs">
                Expenses (-
                {
                  accountTransactions.filter(
                    (t) => t.mutationType === 'DEBIT' || t.mutationType === 'RECORD_ONLY'
                  ).length
                }
                )
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {/* Activity List Container */}
          <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
            {filteredTransactions.length > 0 ? (
              filteredTransactions.map((tx) => {
                const isCredit = tx.mutationType === 'CREDIT';
                const isTransfer = tx.mutationType === 'TRANSFER';
                const isDebit = tx.mutationType === 'DEBIT';

                return (
                  <div
                    key={tx.id}
                    onClick={() => onEditTransaction?.(tx)}
                    className="p-3.5 rounded-2xl border border-border/50 bg-background/60 hover:bg-accent/40 transition-all flex items-center justify-between gap-3 cursor-pointer group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`size-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isCredit
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : isTransfer
                            ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="size-5 stroke-[2.25]" />
                        ) : isTransfer ? (
                          <ArrowLeftRight className="size-5 stroke-[2.25]" />
                        ) : (
                          <ArrowUpRight className="size-5 stroke-[2.25]" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-foreground truncate">
                            {tx.label}
                          </p>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider shrink-0 ${
                              isCredit
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : isTransfer
                                ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                                : 'bg-muted text-muted-foreground'
                            }`}
                          >
                            {tx.mutationType}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                          <span>
                            {new Date(tx.timestamp).toLocaleString(undefined, {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}
                          </span>
                          {tx.rawExpression && (
                            <>
                              <span>•</span>
                              <span className="font-mono text-[11px] bg-muted/60 px-1.5 py-0.2 rounded">
                                {tx.rawExpression}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p
                        className={`text-sm font-bold tabular-nums ${
                          isCredit
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : isTransfer
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-foreground'
                        }`}
                      >
                        {isCredit ? '+' : isDebit ? '-' : ''} {formatCurrency(tx.amount)}
                      </p>
                      {isTransfer && (
                        <p className="text-[11px] text-muted-foreground font-medium mt-0.5">
                          {tx.metadata?.fromAccountName && tx.metadata?.toAccountName
                            ? `${tx.metadata.fromAccountName} → ${tx.metadata.toAccountName}`
                            : 'Transfer'}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="flex flex-col items-center justify-center p-10 rounded-2xl border-2 border-dashed border-border/50 text-center space-y-3 bg-muted/20">
                <div className="p-3 rounded-full bg-muted text-muted-foreground">
                  <Receipt className="size-6" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">No Transactions Found</h3>
                  <p className="text-xs text-muted-foreground mt-1 max-w-xs mx-auto">
                    {isNewMode
                      ? 'Save this balance account to start logging credits, transfers, and expense records.'
                      : 'No transfers, credits, or transactions match the selected filter.'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sub-modals */}
      {currentAccount && (
        <>
          <CreditBalanceModal
            isOpen={isCreditOpen}
            onClose={() => setIsCreditOpen(false)}
            account={currentAccount}
            onCredited={(msg) => {
              onSaved(msg);
            }}
          />

          <TransferMoneyModal
            isOpen={isTransferOpen}
            onClose={() => setIsTransferOpen(false)}
            sourceAccount={currentAccount}
            accounts={accounts}
            onTransferred={(msg) => {
              onSaved(msg);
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
