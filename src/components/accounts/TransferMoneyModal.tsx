import React, { useState, useEffect } from 'react';
import { ArrowLeftRight, Check } from 'lucide-react';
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
import { AccountCombobox } from './AccountCombobox';
import { BalanceBeforeAfterCard } from './BalanceBeforeAfterCard';
import { AccountRepository } from '../../db/AccountRepository';
import { formatCurrency } from '../../lib/utils';
import type { Account } from '../../types';

interface TransferMoneyModalProps {
  isOpen: boolean;
  onClose: () => void;
  sourceAccount?: Account | null;
  accounts: Account[];
  onTransferred: (message: string) => void;
}

export const TransferMoneyModal: React.FC<TransferMoneyModalProps> = ({
  isOpen,
  onClose,
  sourceAccount,
  accounts,
  onTransferred,
}) => {
  const availableTargetAccounts = accounts.filter(
    (a) => !sourceAccount || a.id !== sourceAccount.id
  );

  const [targetAccountId, setTargetAccountId] = useState<string | null>(
    availableTargetAccounts[0]?.id || null
  );
  const [amount, setAmount] = useState('');

  useEffect(() => {
    const validTargets = accounts.filter(
      (a) => !sourceAccount || a.id !== sourceAccount.id
    );
    setTargetAccountId(validTargets[0]?.id || null);
    setAmount('');
  }, [sourceAccount, isOpen, accounts]);

  if (!sourceAccount) return null;

  const parsedAmount = parseFloat(amount) || 0;
  const targetAcc = accounts.find((a) => a.id === targetAccountId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetAccountId) return;
    if (parsedAmount <= 0) return;

    await AccountRepository.transferFunds(
      sourceAccount.id,
      targetAccountId,
      parsedAmount
    );

    onTransferred(
      `Transferred ${formatCurrency(parsedAmount)} to ${targetAcc?.name || 'account'}`
    );
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowLeftRight className="size-5 text-blue-500" />
            <span>Transfer Balance</span>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <DialogBody className="space-y-6">
            {/* Our Large Amount Input */}
            <div className="space-y-1.5">
              <Label htmlFor="transfer-amount" className="text-xs font-semibold text-muted-foreground">
                Transfer Amount
              </Label>
              <div className="relative flex items-center bg-card border border-border/80 rounded-xl px-3.5 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
                <span className="text-foreground font-bold select-none text-base sm:text-lg pointer-events-none">
                  ₹
                </span>
                <Input
                  id="transfer-amount"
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

            {/* Destination Balance Input, properly labeled */}
            <div className="space-y-1.5">
              <Label htmlFor="destination-account" className="text-xs font-semibold text-muted-foreground">
                Destination Balance
              </Label>
              <AccountCombobox
                accounts={availableTargetAccounts}
                selectedAccountId={targetAccountId || undefined}
                onSelectAccount={(id) => setTargetAccountId(id)}
                placeholder="Select destination account..."
              />
            </div>

            {/* 2 Closely Stacked Before & After Cards */}
            <div className="pt-4 flex flex-col space-y-4">
              <BalanceBeforeAfterCard account={sourceAccount} delta={-parsedAmount} />
              {targetAcc && (
                <BalanceBeforeAfterCard account={targetAcc} delta={parsedAmount} />
              )}
            </div>
          </DialogBody>

          <DialogFooter className="pt-4">
            <Button type="button" variant="outline" onClick={onClose} className="h-10 px-4 text-sm font-semibold">
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!targetAccountId || parsedAmount <= 0}
              className="h-10 px-5 gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-sm"
            >
              <Check className="size-4" />
              <span>Confirm Transfer</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
