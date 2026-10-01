import React, { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter } from '../ui/dialog';
import { Button } from '../ui/button';
import { Plus, X } from 'lucide-react';
import type { Account, SplitLeg } from '../../types';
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
  const [addingAccount, setAddingAccount] = useState(false);
  const [deletingLegIndex, setDeletingLegIndex] = useState<number | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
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
      setAddingAccount(false);
      setDeletingLegIndex(null);
    }
  }, [isOpen, initialSplits, primaryAccountId, totalAmount, accounts]);

  const availableAccountsToAdd = accounts.filter(
    (acc) => !acc.isDeleted && !legs.some((l) => l.accountId === acc.id)
  );

  const handleAddAccount = (accId: string) => {
    if (legs.length === 1) {
      const firstAmount = Math.round((totalAmount / 2) * 100) / 100;
      const secondAmount = Math.round((totalAmount - firstAmount) * 100) / 100;
      setLegs([
        { ...legs[0], rawInput: String(firstAmount), amount: firstAmount },
        { accountId: accId, rawInput: String(secondAmount), amount: secondAmount },
      ]);
    } else {
      const currentSum = legs.reduce((s, l) => s + l.amount, 0);
      const remainder = Math.max(0, Math.round((totalAmount - currentSum) * 100) / 100);
      setLegs([
        ...legs,
        { accountId: accId, rawInput: String(remainder), amount: remainder },
      ]);
    }
    setAddingAccount(false);
  };

  const handleLegAmountChange = (index: number, val: string) => {
    const parsed = parseFloat(val);
    const amount = isNaN(parsed) ? 0 : parsed;
    setLegs((prev) =>
      prev.map((l, i) => (i === index ? { ...l, rawInput: val, amount } : l))
    );
  };

  const handleDeleteLeg = (index: number) => {
    if (legs.length <= 1) return;
    if (legs.length === 2) {
      const remainingIndex = index === 0 ? 1 : 0;
      setLegs([
        {
          ...legs[remainingIndex],
          rawInput: String(totalAmount),
          amount: totalAmount,
        },
      ]);
    } else {
      setDeletingLegIndex(index);
    }
  };

  const handlePourAndRemove = (targetIndex: number) => {
    if (deletingLegIndex === null) return;
    const sourceLeg = legs[deletingLegIndex];
    setLegs((prev) => {
      const next = [...prev];
      const target = next[targetIndex];
      const newAmount = Math.round((target.amount + sourceLeg.amount) * 100) / 100;
      next[targetIndex] = {
        ...target,
        rawInput: String(newAmount),
        amount: newAmount,
      };
      return next.filter((_, i) => i !== deletingLegIndex);
    });
    setDeletingLegIndex(null);
  };

  const sumOfLegs = legs.reduce((s, l) => s + l.amount, 0);
  const isBalanced = Math.abs(sumOfLegs - totalAmount) < 0.01;
  const isConfirmEnabled = isBalanced && legs.length >= 2 && legs.every((l) => l.accountId && l.amount > 0);

  const hasOverdraft = legs.some((l) => {
    const acc = accounts.find((a) => a.id === l.accountId);
    return acc ? l.amount > acc.currentBalance : false;
  });

  const updateDrag = (clientX: number) => {
    if (!trackRef.current || legs.length !== 2) return;
    const rect = trackRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const amount0 = Math.round(ratio * totalAmount * 100) / 100;
    const amount1 = Math.round((totalAmount - amount0) * 100) / 100;
    setLegs([
      { ...legs[0], rawInput: String(amount0), amount: amount0 },
      { ...legs[1], rawInput: String(amount1), amount: amount1 },
    ]);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (legs.length !== 2) return;
    isDraggingRef.current = true;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    updateDrag(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (isDraggingRef.current) {
      updateDrag(e.clientX);
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (isDraggingRef.current) {
      isDraggingRef.current = false;
      (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    }
  };

  const handleConfirmSubmit = () => {
    if (!isConfirmEnabled) return;
    const cleanSplits: SplitLeg[] = legs.map((l) => ({
      accountId: l.accountId,
      amount: l.amount,
    }));
    onConfirm(cleanSplits);
  };

  const leg0Ratio = legs.length === 2 && totalAmount > 0
    ? Math.max(0, Math.min(100, (legs[0].amount / totalAmount) * 100))
    : 50;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex justify-between items-baseline pr-6">
            <DialogTitle>Split Payment</DialogTitle>
            <span className="text-xs text-muted-foreground tabular-nums">
              Total: {formatCurrency(totalAmount)}
            </span>
          </div>
          {label && <p className="text-xs text-muted-foreground font-medium">{label}</p>}
        </DialogHeader>

        <DialogBody className="space-y-4">
          {/* Drag Bar Divider for exactly 2 accounts */}
          {legs.length === 2 && (
            <div className="space-y-1 py-1">
              <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
                <span>{accounts.find((a) => a.id === legs[0].accountId)?.name || 'Account 1'}</span>
                <span>{accounts.find((a) => a.id === legs[1].accountId)?.name || 'Account 2'}</span>
              </div>
              <div
                ref={trackRef}
                className="relative h-6 w-full bg-secondary/80 rounded-full cursor-pointer touch-none select-none p-1 flex items-center"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
              >
                <div
                  className="h-full bg-primary rounded-l-full transition-all duration-75"
                  style={{ width: `${leg0Ratio}%` }}
                />
                <div
                  className="absolute top-1/2 -translate-y-1/2 h-7 w-7 rounded-full bg-background border-2 border-primary shadow-sm flex items-center justify-center -translate-x-1/2 cursor-grab active:cursor-grabbing"
                  style={{ left: `${leg0Ratio}%` }}
                >
                  <div className="w-1.5 h-3 border-x border-muted-foreground/40" />
                </div>
              </div>
            </div>
          )}

          {/* Leg Cards */}
          <div className="space-y-3">
            {legs.map((leg, index) => {
              const acc = accounts.find((a) => a.id === leg.accountId);
              const isOverdraft = acc ? leg.amount > acc.currentBalance : false;

              return (
                <div
                  key={leg.accountId + index}
                  className="rounded-xl border border-border bg-card p-3 space-y-2 relative"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold text-foreground">
                        {acc?.name || 'Unknown Account'}
                      </span>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        Available: {formatCurrency(acc?.currentBalance ?? 0)}
                      </span>
                    </div>
                    {legs.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground hover:text-foreground -mr-1 -mt-1"
                        onClick={() => handleDeleteLeg(index)}
                      >
                        <X className="size-3.5" />
                        <span className="sr-only">Delete leg</span>
                      </Button>
                    )}
                  </div>

                  {deletingLegIndex === index ? (
                    <div className="p-2 bg-destructive/10 rounded-lg border border-destructive/20 space-y-2">
                      <p className="text-xs text-destructive font-medium">
                        Pour {formatCurrency(leg.amount)} into:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {legs.map((otherLeg, otherIndex) => {
                          if (otherIndex === index) return null;
                          const otherAcc = accounts.find((a) => a.id === otherLeg.accountId);
                          return (
                            <Button
                              key={otherLeg.accountId}
                              type="button"
                              variant="outline"
                              size="sm"
                              className="text-xs h-7 px-2"
                              onClick={() => handlePourAndRemove(otherIndex)}
                            >
                              {otherAcc?.name}
                            </Button>
                          );
                        })}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-xs h-7 px-2"
                          onClick={() => setDeletingLegIndex(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <input
                        type="number"
                        step="any"
                        value={leg.rawInput}
                        onChange={(e) => handleLegAmountChange(index, e.target.value)}
                        placeholder="0"
                        className={`w-full rounded-xl border bg-background px-3 py-2 text-sm tabular-nums focus-visible:ring-2 focus-visible:outline-none ${
                          isOverdraft
                            ? 'border-destructive text-destructive focus-visible:ring-destructive'
                            : 'border-border focus-visible:ring-ring'
                        }`}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Add Account Picker */}
          {addingAccount ? (
            <div className="p-3 border border-border rounded-xl bg-muted/30 space-y-2">
              <span className="text-xs font-medium text-muted-foreground">Select account to add:</span>
              <div className="flex flex-wrap gap-1.5">
                {availableAccountsToAdd.map((acc) => (
                  <Button
                    key={acc.id}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-xs"
                    onClick={() => handleAddAccount(acc.id)}
                  >
                    {acc.name} ({formatCurrency(acc.currentBalance)})
                  </Button>
                ))}
                {availableAccountsToAdd.length === 0 && (
                  <span className="text-xs text-muted-foreground">No more accounts available</span>
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground"
                onClick={() => setAddingAccount(false)}
              >
                Cancel
              </Button>
            </div>
          ) : (
            availableAccountsToAdd.length > 0 && (
              <button
                type="button"
                onClick={() => setAddingAccount(true)}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer py-1 font-medium transition-colors"
              >
                <Plus className="size-3.5" />
                Add account
              </button>
            )
          )}

          {/* Balance Status Banner */}
          {!isBalanced && (
            <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs font-medium flex justify-between items-center">
              <span>Remaining to allocate: {formatCurrency(totalAmount - sumOfLegs)}</span>
            </div>
          )}

          {hasOverdraft && (
            <div className="p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs font-medium">
              One or more legs exceed available balance.
            </div>
          )}
        </DialogBody>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!isConfirmEnabled}
            onClick={handleConfirmSubmit}
          >
            Confirm {formatCurrency(totalAmount)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
