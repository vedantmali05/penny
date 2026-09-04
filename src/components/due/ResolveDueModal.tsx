import React, { useState, useEffect } from 'react';
import { Check, CheckCircle2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Label } from '../ui/label';
import { Input } from '../ui/input';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { Badge } from '../ui/badge';
import { AccountCombobox } from '../accounts/AccountCombobox';
import { BalanceBeforeAfterCard } from '../accounts/BalanceBeforeAfterCard';
import { DueRepository } from '../../db/DueRepository';
import { formatCurrency } from '../../lib/utils';
import type { Due, Account } from '../../types';

interface ResolveDueModalProps {
  isOpen: boolean;
  onClose: () => void;
  debt: Due | null;
  accounts: Account[];
  onSettled: (toastMessage: string) => void;
}

export const ResolveDueModal: React.FC<ResolveDueModalProps> = ({
  isOpen,
  onClose,
  debt,
  accounts,
  onSettled,
}) => {
  const defaultAcc = accounts.find((a) => a.isDefault) || accounts[0];
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(defaultAcc?.id || null);

  const dueBefore = debt ? (debt.remainingAmount > 0 ? debt.remainingAmount : debt.amount) : 0;
  const [settleInput, setSettleInput] = useState<string>('');

  useEffect(() => {
    if (debt && isOpen) {
      const currentMax = debt.remainingAmount > 0 ? debt.remainingAmount : debt.amount;
      setSettleInput(currentMax.toString());
      const defaultAcc = accounts.find((a) => a.isDefault) || accounts[0];
      if (!selectedAccountId || !accounts.some((a) => a.id === selectedAccountId)) {
        setSelectedAccountId(defaultAcc?.id || null);
      }
    }
  }, [debt, isOpen, accounts, selectedAccountId]);

  if (!debt) return null;

  const parsedSettleAmount = parseFloat(settleInput) || 0;
  const isValidAmount = !isNaN(parsedSettleAmount) && parsedSettleAmount > 0 && parsedSettleAmount <= dueBefore;
  const remainingAmount = isValidAmount ? Math.max(0, dueBefore - parsedSettleAmount) : dueBefore;
  const isPartial = isValidAmount && parsedSettleAmount < dueBefore;

  const isReceive = debt.direction === 'OWED_BY_CONTACT';
  const selectedAcc = accounts.find((a) => a.id === selectedAccountId);

  // Delta for account balance: receiving money (+) increases balance, paying money (-) decreases balance
  const balanceDelta = isReceive ? parsedSettleAmount : -parsedSettleAmount;

  const handleConfirmSettlement = async () => {
    if (!selectedAccountId || !isValidAmount) return;

    const res = await DueRepository.settleDebt(debt.id, selectedAccountId, parsedSettleAmount);
    onSettled(res.fullySettled ? 'Due fully settled 👍' : 'Partial settlement recorded 👍');
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Settle Due ({debt.label})</span>
          </DialogTitle>
        </DialogHeader>

        <DialogBody className="space-y-5">
          {/* Contact Header (Unenclosed clean row) */}
          <div className="flex items-center justify-between px-0.5 pb-1">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar className="size-9 border border-border/60 shrink-0">
                <AvatarFallback className="size-9 text-xs font-bold bg-muted text-foreground">
                  {(debt.personName || 'Contact').charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                  Settling With
                </span>
                <h4 className="text-sm font-bold text-foreground truncate mt-0.5">
                  {debt.personName || 'Contact'}
                </h4>
              </div>
            </div>

            <Badge
              variant="outline"
              className={
                isReceive
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs py-0.5 px-2.5 font-semibold gap-1 shrink-0'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs py-0.5 px-2.5 font-semibold gap-1 shrink-0'
              }
            >
              {isReceive ? 'You receive' : 'You pay'}
            </Badge>
          </div>

          {/* 3-Row Visual Block */}
          <div className="rounded-2xl border border-border/80 bg-card overflow-hidden divide-y divide-border/60 shadow-2xs">
            {/* Row 1: Due Before */}
            <div className="h-11 px-4 bg-card flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">Due Before</span>
              <span className="text-sm font-bold tabular-nums text-foreground">
                {formatCurrency(dueBefore)}
              </span>
            </div>

            {/* Row 2: Settle Amount (Flat full-width gray row with right-aligned input) */}
            <div className="h-11 px-4 bg-muted/50 flex items-center justify-between gap-3">
              <Label htmlFor="settle-amount-input" className="text-xs font-semibold text-foreground shrink-0">
                Settle Amount
              </Label>

              <div className="relative flex items-center flex-1 justify-end min-w-0">
                <span className="text-sm font-bold text-muted-foreground select-none pointer-events-none mr-1">
                  ₹
                </span>
                <Input
                  id="settle-amount-input"
                  type="number"
                  step="any"
                  min={0.01}
                  max={dueBefore}
                  value={settleInput}
                  onChange={(e) => setSettleInput(e.target.value)}
                  className="text-right font-bold text-base sm:text-lg tabular-nums bg-transparent h-9 border-none shadow-none focus-visible:ring-0 p-0 text-foreground"
                  placeholder="0.00"
                />
              </div>
            </div>

            {/* Row 3: Remaining Amount (Live Computed) */}
            <div className="h-11 px-4 bg-card flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">Remaining Amount</span>
              <span className="text-sm font-bold tabular-nums text-foreground">
                {formatCurrency(remainingAmount)}
              </span>
            </div>
          </div>

          {/* Balance Selection Section + Live Before/After Card */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Select Balance for Settlement</Label>
              <AccountCombobox
                accounts={accounts}
                selectedAccountId={selectedAccountId || undefined}
                onSelectAccount={(id) => setSelectedAccountId(id)}
                placeholder="Select settlement balance..."
              />
            </div>

            {/* Reused Before/After Balance Card */}
            {selectedAcc && (
              <div className="pt-2">
                <BalanceBeforeAfterCard
                  account={selectedAcc}
                  delta={balanceDelta}
                  badgeColor={isReceive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}
                />
              </div>
            )}
          </div>
        </DialogBody>

        <DialogFooter className="pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleConfirmSettlement}
            disabled={!selectedAccountId || !isValidAmount}
            className="gap-2 font-bold"
          >
            <Check className="size-4" />
            <span>{isPartial ? `Settle ${formatCurrency(parsedSettleAmount)}` : 'Mark Settled'}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const ResolveOweModal = ResolveDueModal;
