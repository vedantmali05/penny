import React, { useState, useEffect } from 'react';
import { ArrowDownLeft, Check, ArrowRight, Banknote, Landmark, Wallet, PiggyBank } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { TransactionRepository } from '../../db/TransactionRepository';
import { getAuthUserId } from '../../lib/supabase';
import { formatCurrency } from '../../lib/utils';
import type { Account } from '../../types';

interface CreditBalanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  account?: Account | null;
  onCredited: (message: string) => void;
}

const getAccountIcon = (type?: string) => {
  switch (type) {
    case 'CASH':
      return Banknote;
    case 'UPI_WALLET':
      return Wallet;
    case 'CUSTOM':
      return PiggyBank;
    case 'BANK':
    default:
      return Landmark;
  }
};

export const CreditBalanceModal: React.FC<CreditBalanceModalProps> = ({
  isOpen,
  onClose,
  account,
  onCredited,
}) => {
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    setAmount('');
    setReason('');
  }, [account, isOpen]);

  if (!account) return null;

  const parsedAmount = parseFloat(amount) || 0;
  const newBalance = account.currentBalance + Math.max(0, parsedAmount);
  const AccountIcon = getAccountIcon(account.type);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedAmount <= 0) return;

    const finalLabel = reason.trim() || 'Credit Balance';

    await TransactionRepository.addTransaction({
      userId: account.userId || getAuthUserId(),
      accountId: account.id,
      amount: parsedAmount,
      label: finalLabel,
      mutationType: 'CREDIT',
      timestamp: Date.now(),
    });

    onCredited(`Credited ${formatCurrency(parsedAmount)} to ${account.name}`);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowDownLeft className="size-5 text-emerald-500" />
            <span>Credit Balance</span>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <DialogBody className="space-y-4">
            {/* Amount Input */}
            <div className="space-y-1.5">
              <Label htmlFor="credit-amount" className="text-xs font-semibold text-muted-foreground">
                Credit Amount
              </Label>
              <div className="relative flex items-center bg-secondary/70 hover:bg-secondary/90 border border-border/70 rounded-xl px-3.5 focus-within:bg-background focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20 transition-all">
                <span className="text-foreground font-bold select-none text-base sm:text-lg pointer-events-none">
                  ₹
                </span>
                <Input
                  id="credit-amount"
                  type="number"
                  step="0.01"
                  required
                  autoFocus
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="pl-2 pr-0 text-right font-bold tabular-nums text-lg sm:text-xl h-11 bg-transparent border-0 shadow-none focus-visible:ring-0 text-foreground placeholder:text-muted-foreground/30"
                />
              </div>
            </div>

            {/* Optional Reason Input */}
            <div className="space-y-1.5">
              <Label htmlFor="credit-reason" className="text-xs font-semibold text-muted-foreground">
                Reason / Note (Optional)
              </Label>
              <Input
                id="credit-reason"
                type="text"
                placeholder="e.g. Salary, ATM Cash Deposit, Refund"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="h-10 rounded-xl text-xs sm:text-sm font-medium px-3.5"
              />
            </div>

            {/* Before and After Card with floating badge */}
            <div className="relative mt-6 pt-1">
              <div className="relative z-10 rounded-2xl border border-border/80 bg-card p-4.5 pt-6 pb-8 shadow-2xs">
                {/* Plain white/card, opaque, subtly-outlined floating badge on top border line with colored text & icon */}
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full text-xs font-bold bg-card text-emerald-600 dark:text-emerald-400 border border-border/80 shadow-2xs whitespace-nowrap flex items-center gap-1.5 z-20">
                  <AccountIcon className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{account.name}</span>
                </div>

                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                  {/* Left: BEFORE */}
                  <div className="text-left">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground block mb-0.5">
                      BEFORE
                    </span>
                    <span className="text-sm sm:text-base font-bold tabular-nums text-foreground">
                      {formatCurrency(account.currentBalance)}
                    </span>
                  </div>

                  {/* Center: Arrow line + Amount (+ in green) on top */}
                  <div className="flex flex-col items-center justify-center px-2 min-w-[90px] sm:min-w-[120px] pt-1">
                    <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 mb-1.5 tabular-nums">
                      +{formatCurrency(parsedAmount)}
                    </span>
                    <div className="flex items-center w-full text-muted-foreground/40 my-0.5">
                      <div className="h-[1px] flex-1 bg-border/80" />
                      <ArrowRight className="size-3.5 mx-1.5 text-emerald-500 stroke-[2.5]" />
                      <div className="h-[1px] flex-1 bg-border/80" />
                    </div>
                  </div>

                  {/* Right: AFTER */}
                  <div className="text-right">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground block">
                      AFTER
                    </span>
                    <span className="text-sm sm:text-base font-bold tabular-nums text-foreground">
                      {formatCurrency(newBalance)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </DialogBody>

          <DialogFooter className="pt-4">
            <Button type="button" variant="outline" onClick={onClose} className="h-10 px-4 text-sm font-semibold">
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!amount || parsedAmount <= 0}
              className="h-10 px-5 gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm"
            >
              <Check className="size-4" />
              <span>Confirm Credit</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
