import React, { useState, useEffect, useRef } from 'react';
import { Banknote, Landmark, Wallet, PiggyBank, AlertCircle, Check } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter } from '../ui/dialog';
import { Button } from '../ui/button';
import type { Account, AccountPresetType, SplitLeg } from '../../types';
import { cn, formatCurrency } from '../../lib/utils';

interface SplitDistributionSheetProps {
  isOpen: boolean;
  onClose: () => void;
  totalAmount: number;
  label: string;
  accounts: Account[];
  primaryAccountId: string;
  initialSplits?: SplitLeg[];
  onConfirm: (splits: SplitLeg[]) => void;
}

interface LegDraft {
  accountId: string;
  rawInput: string;
  amount: number;
}

export const SplitDistributionSheet: React.FC<SplitDistributionSheetProps> = ({
  isOpen,
  onClose,
  totalAmount,
  label,
  accounts,
  primaryAccountId,
  initialSplits,
  onConfirm,
}) => {
  const [legs, setLegs] = useState<LegDraft[]>([]);
  const prevIsOpen = useRef(false);

  useEffect(() => {
    if (isOpen && !prevIsOpen.current) {
      const activeAccounts = accounts.filter((a) => !a.isDeleted);
      const hasInitial = initialSplits && initialSplits.length > 1;

      setLegs(
        activeAccounts.map((acc) => {
          if (hasInitial) {
            const match = initialSplits.find((s) => s.accountId === acc.id);
            const amt = match ? match.amount : 0;
            return {
              accountId: acc.id,
              rawInput: amt > 0 ? String(amt) : '',
              amount: amt,
            };
          }
          const isPrimary = acc.id === primaryAccountId;
          const amt = isPrimary ? totalAmount : 0;
          return {
            accountId: acc.id,
            rawInput: amt > 0 ? String(amt) : '',
            amount: amt,
          };
        })
      );
    }
    prevIsOpen.current = isOpen;
  }, [isOpen, initialSplits, primaryAccountId, totalAmount, accounts]);

  const getAccountIcon = (type?: AccountPresetType) => {
    switch (type) {
      case 'CASH':
        return <Banknote className="size-4 shrink-0" />;
      case 'BANK':
        return <Landmark className="size-4 shrink-0" />;
      case 'UPI_WALLET':
        return <Wallet className="size-4 shrink-0" />;
      case 'CUSTOM':
      default:
        return <PiggyBank className="size-4 shrink-0" />;
    }
  };

  const handleLegAmountChange = (index: number, val: string) => {
    const parsed = parseFloat(val);
    const amount = isNaN(parsed) || parsed < 0 ? 0 : parsed;
    setLegs((prev) =>
      prev.map((l, i) => (i === index ? { ...l, rawInput: val, amount } : l))
    );
  };

  const activeLegs = legs.filter((l) => l.amount > 0);
  const sumOfLegs = Math.round(legs.reduce((s, l) => s + l.amount, 0) * 100) / 100;
  const remainingToAllocate = Math.round((totalAmount - sumOfLegs) * 100) / 100;
  const isBalanced = Math.abs(remainingToAllocate) < 0.01;
  const progressPct = Math.min(100, Math.max(0, (sumOfLegs / Math.max(1, totalAmount)) * 100));

  const hasOverdraft = activeLegs.some((l) => {
    const acc = accounts.find((a) => a.id === l.accountId);
    return acc ? l.amount > acc.currentBalance : false;
  });

  const isConfirmEnabled =
    isBalanced &&
    activeLegs.length >= 2 &&
    !hasOverdraft;

  const handleConfirmSubmit = () => {
    if (!isConfirmEnabled) return;
    const cleanSplits: SplitLeg[] = activeLegs.map((l) => ({
      accountId: l.accountId,
      amount: l.amount,
    }));
    onConfirm(cleanSplits);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Split Payment</DialogTitle>
          {label && <p className="text-xs text-muted-foreground font-medium mt-0.5 truncate">{label}</p>}
        </DialogHeader>

        <DialogBody className="space-y-6">
          {/* Progress Summary Card */}
          <div className="p-4 rounded-2xl bg-muted/35 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-1.5">
                <span className="text-lg font-bold tabular-nums text-foreground">
                  {formatCurrency(sumOfLegs)}
                </span>
                <span className="text-xs font-medium text-muted-foreground tabular-nums">
                  of {formatCurrency(totalAmount)}
                </span>
              </div>

              <span
                className={cn(
                  'px-2.5 py-1 rounded-full text-xs font-semibold tabular-nums',
                  hasOverdraft
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : isBalanced
                      ? activeLegs.length >= 2
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-muted text-muted-foreground'
                      : remainingToAllocate > 0
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'bg-destructive/15 text-destructive'
                )}
              >
                {hasOverdraft
                  ? 'Exceeds balance'
                  : isBalanced
                    ? activeLegs.length >= 2
                      ? 'Ready'
                      : 'Pick 2+ accounts'
                    : remainingToAllocate > 0
                      ? `${formatCurrency(remainingToAllocate)} left`
                      : `${formatCurrency(-remainingToAllocate)} over`}
              </span>
            </div>

            <div className="h-2.5 w-full bg-muted rounded-full overflow-hidden">
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-300',
                  hasOverdraft
                    ? 'bg-amber-500'
                    : isBalanced
                      ? activeLegs.length >= 2
                        ? 'bg-emerald-500'
                        : 'bg-primary'
                      : sumOfLegs > totalAmount
                        ? 'bg-destructive'
                        : 'bg-amber-500'
                )}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* All Accounts Enlisted Directly */}
          <div className="space-y-3">
            {legs.map((leg, index) => {
              const acc = accounts.find((a) => a.id === leg.accountId);
              const currentBalance = acc?.currentBalance ?? 0;
              const isUsed = leg.amount > 0;
              const isOverdraft = isUsed && leg.amount > currentBalance;
              const afterBalance = currentBalance - leg.amount;

              return (
                <div
                  key={leg.accountId}
                  className={cn(
                    'rounded-2xl border p-3.5 transition-all',
                    isOverdraft
                      ? 'border-destructive/60 bg-destructive/5'
                      : isUsed
                        ? 'border-primary/60 bg-primary/5 ring-1 ring-primary/15'
                        : currentBalance <= 0
                          ? 'border-border/50 bg-card/60 opacity-65'
                          : 'border-border/70 bg-card'
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span
                        className={cn(
                          'size-9 rounded-xl flex items-center justify-center shrink-0 transition-colors',
                          isOverdraft
                            ? 'bg-destructive/15 text-destructive'
                            : isUsed
                              ? 'bg-primary/15 text-primary'
                              : 'bg-muted text-muted-foreground'
                        )}
                      >
                        {getAccountIcon(acc?.type)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-foreground truncate leading-tight">
                          {(acc?.name || 'Account').replace(/\s+Bank$/i, '').trim()}
                        </p>
                        {isOverdraft ? (
                          <p className="text-xs font-semibold text-destructive flex items-center gap-1 leading-tight mt-1">
                            <AlertCircle className="size-3 shrink-0" />
                            <span>Only {formatCurrency(currentBalance)}</span>
                          </p>
                        ) : isUsed ? (
                          <p className="text-xs font-medium text-muted-foreground tabular-nums leading-tight mt-1">
                            {formatCurrency(currentBalance)} &rarr; {formatCurrency(afterBalance)}
                          </p>
                        ) : (
                          <p className="text-xs font-medium text-muted-foreground tabular-nums leading-tight mt-1">
                            {formatCurrency(currentBalance)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="relative shrink-0">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-semibold pointer-events-none">
                        ₹
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0"
                        value={leg.rawInput}
                        onChange={(e) => handleLegAmountChange(index, e.target.value)}
                        placeholder="0"
                        className={cn(
                          'w-28 h-10 rounded-xl border bg-muted/35 pl-7 pr-3 text-right text-sm font-bold tabular-nums focus-visible:ring-2 focus-visible:bg-card focus-visible:outline-none transition-all',
                          isOverdraft
                            ? 'border-destructive text-destructive focus-visible:ring-destructive'
                            : isUsed
                              ? 'border-primary/40 bg-card focus-visible:ring-ring'
                              : 'border-border/70 focus-visible:ring-ring'
                        )}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </DialogBody>

        <DialogFooter className="flex items-center gap-3 w-full">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="flex-1 sm:flex-none h-11 px-5 rounded-xl font-semibold cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!isConfirmEnabled}
            onClick={handleConfirmSubmit}
            className="flex-[2] sm:flex-none h-11 px-6 rounded-xl gap-2 font-bold cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Check className="size-4" />
            <span>Save Split</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
