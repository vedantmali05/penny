import React, { useState, useEffect, useRef } from 'react';
import { Banknote, Landmark, Wallet, PiggyBank, Plus, X, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter } from '../ui/dialog';
import { Button } from '../ui/button';
import type { Account, AccountPresetType, SplitLeg } from '../../types';
import { formatCurrency } from '../../lib/utils';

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
      if (initialSplits && initialSplits.length > 1) {
        setLegs(
          initialSplits.map((s) => ({
            accountId: s.accountId,
            rawInput: String(s.amount),
            amount: s.amount,
          }))
        );
      } else {
        const primary = accounts.find((a) => a.id === primaryAccountId) || accounts[0];
        setLegs([
          {
            accountId: primary ? primary.id : primaryAccountId,
            rawInput: String(totalAmount),
            amount: totalAmount,
          },
        ]);
      }
    }
    prevIsOpen.current = isOpen;
  }, [isOpen, initialSplits, primaryAccountId, totalAmount, accounts]);

  const availableAccountsToAdd = accounts.filter(
    (acc) => !acc.isDeleted && !legs.some((l) => l.accountId === acc.id)
  );

  const getAccountIcon = (type?: AccountPresetType) => {
    switch (type) {
      case 'CASH':
        return <Banknote className="size-4 text-primary shrink-0" />;
      case 'BANK':
        return <Landmark className="size-4 text-primary shrink-0" />;
      case 'UPI_WALLET':
        return <Wallet className="size-4 text-primary shrink-0" />;
      case 'CUSTOM':
      default:
        return <PiggyBank className="size-4 text-primary shrink-0" />;
    }
  };

  const handleAddAccount = (accId: string) => {
    const currentSum = legs.reduce((s, l) => s + l.amount, 0);
    const remainder = Math.max(0, Math.round((totalAmount - currentSum) * 100) / 100);
    setLegs((prev) => [
      ...prev,
      {
        accountId: accId,
        rawInput: remainder > 0 ? String(remainder) : '',
        amount: remainder,
      },
    ]);
  };

  const handleLegAmountChange = (index: number, val: string) => {
    const parsed = parseFloat(val);
    const amount = isNaN(parsed) || parsed < 0 ? 0 : parsed;
    setLegs((prev) =>
      prev.map((l, i) => (i === index ? { ...l, rawInput: val, amount } : l))
    );
  };

  const handleDeleteLeg = (index: number) => {
    if (legs.length <= 1) return;
    setLegs((prev) => prev.filter((_, i) => i !== index));
  };

  const sumOfLegs = Math.round(legs.reduce((s, l) => s + l.amount, 0) * 100) / 100;
  const remainingToAllocate = Math.round((totalAmount - sumOfLegs) * 100) / 100;
  const isBalanced = Math.abs(remainingToAllocate) < 0.01;

  const hasOverdraft = legs.some((l) => {
    const acc = accounts.find((a) => a.id === l.accountId);
    return acc ? l.amount > acc.currentBalance : false;
  });

  const isConfirmEnabled =
    isBalanced &&
    legs.length >= 2 &&
    legs.every((l) => l.accountId && l.amount > 0) &&
    !hasOverdraft;

  const handleConfirmSubmit = () => {
    if (!isConfirmEnabled) return;
    const cleanSplits: SplitLeg[] = legs.map((l) => ({
      accountId: l.accountId,
      amount: l.amount,
    }));
    onConfirm(cleanSplits);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex justify-between items-baseline pr-6">
            <DialogTitle>Split Payment</DialogTitle>
            <span className="text-xs text-muted-foreground font-mono tabular-nums">
              Total: {formatCurrency(totalAmount)}
            </span>
          </div>
          {label && <p className="text-xs text-muted-foreground font-medium">{label}</p>}
        </DialogHeader>

        <DialogBody className="space-y-4 py-4">
          {/* Summary / Progress Bar */}
          <div className="p-3.5 rounded-xl border border-border/70 bg-card space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground font-medium">Allocated Amount</span>
              <span className="font-bold tabular-nums text-foreground">
                {formatCurrency(sumOfLegs)} <span className="text-muted-foreground font-normal">/ {formatCurrency(totalAmount)}</span>
              </span>
            </div>
            <div className="h-2 w-full bg-muted rounded-full overflow-hidden flex">
              <div
                className={`h-full transition-all duration-200 ${
                  hasOverdraft
                    ? 'bg-amber-500'
                    : isBalanced
                    ? 'bg-emerald-500'
                    : sumOfLegs > totalAmount
                    ? 'bg-destructive'
                    : 'bg-amber-500'
                }`}
                style={{ width: `${Math.min(100, (sumOfLegs / Math.max(1, totalAmount)) * 100)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px]">
              {hasOverdraft ? (
                <span className="text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1">
                  <AlertCircle className="size-3 shrink-0" />
                  One account exceeds its balance
                </span>
              ) : isBalanced ? (
                <span className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                  <CheckCircle2 className="size-3 shrink-0" />
                  Fully allocated
                </span>
              ) : remainingToAllocate > 0 ? (
                <span className="text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1">
                  <AlertCircle className="size-3 shrink-0" />
                  {formatCurrency(remainingToAllocate)} remaining
                </span>
              ) : (
                <span className="text-destructive font-medium flex items-center gap-1">
                  <AlertCircle className="size-3 shrink-0" />
                  Exceeds total by {formatCurrency(-remainingToAllocate)}
                </span>
              )}
            </div>
          </div>

          {/* Leg Cards */}
          <div className="space-y-2.5">
            {legs.map((leg, index) => {
              const acc = accounts.find((a) => a.id === leg.accountId);
              const isOverdraft = acc ? leg.amount > acc.currentBalance : false;

              return (
                <div
                  key={leg.accountId + index}
                  className={`rounded-xl border bg-card p-3 transition-all ${
                    isOverdraft
                      ? 'border-destructive/60 bg-destructive/5'
                      : 'border-border/80 hover:border-border'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className="p-2 rounded-lg bg-muted/80 shrink-0">
                        {getAccountIcon(acc?.type)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-xs font-semibold text-foreground truncate block">
                          {acc?.name || 'Unknown Account'}
                        </span>
                        <span className="text-[11px] text-muted-foreground tabular-nums block">
                          Available: {formatCurrency(acc?.currentBalance ?? 0)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-semibold">
                          ₹
                        </span>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={leg.rawInput}
                          onChange={(e) => handleLegAmountChange(index, e.target.value)}
                          placeholder="0"
                          className={`w-28 rounded-lg border bg-background pl-6 pr-2.5 py-1.5 text-right text-xs font-bold tabular-nums focus-visible:ring-2 focus-visible:outline-none transition-all ${
                            isOverdraft
                              ? 'border-destructive text-destructive focus-visible:ring-destructive'
                              : 'border-border focus-visible:ring-ring'
                          }`}
                        />
                      </div>

                      {legs.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="text-muted-foreground hover:text-destructive h-8 w-8 shrink-0"
                          onClick={() => handleDeleteLeg(index)}
                        >
                          <X className="size-3.5" />
                          <span className="sr-only">Remove leg</span>
                        </Button>
                      )}
                    </div>
                  </div>

                  {isOverdraft && (
                    <div className="mt-2 text-[11px] text-destructive font-medium flex items-center gap-1 pt-1.5 border-t border-destructive/20">
                      <AlertCircle className="size-3 shrink-0" />
                      <span>Exceeds available balance of {formatCurrency(acc?.currentBalance ?? 0)}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Account selector chips for adding remaining accounts */}
          {availableAccountsToAdd.length > 0 && (
            <div className="pt-1 space-y-1.5">
              <span className="text-[11px] font-semibold text-muted-foreground block">
                + Add account
              </span>
              <div className="flex flex-wrap gap-1.5">
                {availableAccountsToAdd.map((acc) => (
                  <Button
                    key={acc.id}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-xs h-8 px-2.5 gap-1.5 rounded-lg border-dashed hover:border-solid hover:bg-accent"
                    onClick={() => handleAddAccount(acc.id)}
                  >
                    {getAccountIcon(acc.type)}
                    <span>{acc.name}</span>
                    <span className="text-[10px] text-muted-foreground tabular-nums">
                      ({formatCurrency(acc.currentBalance)})
                    </span>
                    <Plus className="size-3 ml-0.5 text-muted-foreground" />
                  </Button>
                ))}
              </div>
            </div>
          )}
        </DialogBody>

        <DialogFooter className="flex items-center justify-between sm:justify-between">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!isConfirmEnabled}
            onClick={handleConfirmSubmit}
            className="gap-2"
          >
            <CheckCircle2 className="size-4" />
            <span>Confirm Split</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

