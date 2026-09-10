import React, { useState, useEffect } from 'react';
import { Check, ArrowUpDown, HeartHandshake, Trash2, CheckCircle2, User, ChevronRight, ArrowLeft } from 'lucide-react';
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
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '../ui/input-group';
import { Label } from '../ui/label';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { Badge } from '../ui/badge';
import { RadioGroup, RadioGroupItem } from '../ui/radio-group';
import { AccountCombobox } from '../accounts/AccountCombobox';
import { BalanceBeforeAfterCard } from '../accounts/BalanceBeforeAfterCard';
import { DueRepository } from '../../db/DueRepository';
import { getAuthUserId } from '../../lib/supabase';
import { formatCurrency, cn } from '../../lib/utils';
import type { DueDirection, Due, Account } from '../../types';

interface CreateDueModalProps {
  isOpen: boolean;
  onClose: () => void;
  accounts: Account[];
  editingDebt?: Due | null;
  onSaved: (message: string) => void;
  onDelete?: (debtId: string) => Promise<void>;
  onResolveFirst?: (debt: Due) => void;
  isInline?: boolean;
  initialMode?: 'edit' | 'settle';
}

export const CreateDueModal: React.FC<CreateDueModalProps> = ({
  isOpen,
  onClose,
  accounts,
  editingDebt,
  onSaved,
  onDelete,
  onResolveFirst,
  isInline = false,
  initialMode = 'edit',
}) => {
  const defaultAcc = accounts.find((a) => a.isDefault) || accounts[0];
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [direction, setDirection] = useState<DueDirection>('OWED_BY_CONTACT');
  const [personName, setPersonName] = useState<string>('');
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(defaultAcc?.id || null);
  const [balanceDeductible, setBalanceDeductible] = useState<boolean>(true);

  // Settlement state
  const [isSettling, setIsSettling] = useState<boolean>(initialMode === 'settle');
  const [settleInput, setSettleInput] = useState<string>('');
  const [settleAccountId, setSettleAccountId] = useState<string | null>(defaultAcc?.id || null);

  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [deleteOption, setDeleteOption] = useState<'resolve' | 'delete_directly'>('resolve');

  useEffect(() => {
    if (editingDebt) {
      setAmount(editingDebt.amount ? editingDebt.amount.toString() : '');
      setReason(editingDebt.label || '');
      setDirection(editingDebt.direction);
      setPersonName(editingDebt.personName || '');
      setBalanceDeductible(editingDebt.balanceDeductible);
      setSelectedAccountId(editingDebt.settlementAccountId || defaultAcc?.id || null);

      const maxSettle = editingDebt.remainingAmount > 0 ? editingDebt.remainingAmount : editingDebt.amount;
      setSettleInput(maxSettle.toString());
      setSettleAccountId(defaultAcc?.id || null);
    } else {
      setAmount('');
      setReason('');
      setDirection('OWED_BY_CONTACT');
      setPersonName('');
      setBalanceDeductible(true);
      setSelectedAccountId(defaultAcc?.id || null);
      setSettleInput('');
      setSettleAccountId(defaultAcc?.id || null);
    }
    setIsSettling(initialMode === 'settle');
    setDeleteOption('resolve');
  }, [editingDebt, isOpen, defaultAcc, initialMode]);

  // Calculate form dirty state
  const parsedAmount = parseFloat(amount) || 0;
  const initialAmountStr = editingDebt ? editingDebt.amount.toString() : '';
  const initialReason = editingDebt ? (editingDebt.label || '') : '';
  const initialDirection = editingDebt ? editingDebt.direction : 'OWED_BY_CONTACT';
  const initialPersonName = editingDebt ? (editingDebt.personName || '') : '';
  const initialBalanceDeductible = editingDebt ? editingDebt.balanceDeductible : true;
  const initialAccountId = editingDebt ? (editingDebt.settlementAccountId || defaultAcc?.id || null) : (defaultAcc?.id || null);

  const isDirty = editingDebt ? (
    amount.trim() !== initialAmountStr.trim() ||
    reason.trim() !== initialReason.trim() ||
    direction !== initialDirection ||
    personName.trim() !== initialPersonName.trim() ||
    balanceDeductible !== initialBalanceDeductible ||
    (balanceDeductible && selectedAccountId !== initialAccountId)
  ) : (
    amount.trim() !== '' ||
    reason.trim() !== '' ||
    personName.trim() !== ''
  );

  const canSubmit = isDirty && parsedAmount > 0 && reason.trim().length > 0 && personName.trim().length > 0;

  const dueBefore = editingDebt ? (editingDebt.remainingAmount > 0 ? editingDebt.remainingAmount : editingDebt.amount) : 0;
  const parsedSettleAmount = parseFloat(settleInput) || 0;
  const isValidSettleAmount = !isNaN(parsedSettleAmount) && parsedSettleAmount > 0 && parsedSettleAmount <= dueBefore;
  const remainingSettleAmount = isValidSettleAmount ? Math.max(0, dueBefore - parsedSettleAmount) : dueBefore;
  const isPartialSettle = isValidSettleAmount && parsedSettleAmount < dueBefore;
  const isReceiveSettle = editingDebt ? editingDebt.direction === 'OWED_BY_CONTACT' : true;
  const selectedSettleAcc = accounts.find((a) => a.id === settleAccountId);
  const balanceDelta = isReceiveSettle ? parsedSettleAmount : -parsedSettleAmount;

  const handleConfirmSettlement = async () => {
    if (!editingDebt || !settleAccountId) return;
    if (!isValidSettleAmount) return;

    const res = await DueRepository.settleDebt(editingDebt.id, settleAccountId, parsedSettleAmount);
    onSaved(res.fullySettled ? 'Due fully settled 👍' : 'Partial settlement recorded 👍');
    setIsSettling(false);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalPersonName = personName.trim() || 'Contact';
    const finalReason = reason.trim() || 'Due';
    const parsedAmount = parseFloat(amount) || 0;

    if (parsedAmount <= 0) return;

    const hasArithmetic = /[+\-*/]/.test(amount);

    if (editingDebt) {
      const alreadySettled = editingDebt.amount - (editingDebt.remainingAmount ?? editingDebt.amount);
      const newRemainingAmount = Math.max(0, parsedAmount - alreadySettled);

      await DueRepository.updateDebt(
        editingDebt.id,
        {
          personName: finalPersonName,
          label: finalReason,
          amount: parsedAmount,
          remainingAmount: newRemainingAmount,
          direction,
          balanceDeductible,
          rawExpression: hasArithmetic ? amount : undefined,
          settlementAccountId: balanceDeductible ? (selectedAccountId || undefined) : undefined,
          sourceAccountId: balanceDeductible ? (selectedAccountId || undefined) : undefined,
        },
        editingDebt
      );
      onSaved('Due record updated 👍');
    } else {
      await DueRepository.createDebt(
        {
          userId: getAuthUserId(),
          personName: finalPersonName,
          label: finalReason,
          amount: parsedAmount,
          remainingAmount: parsedAmount,
          direction,
          balanceDeductible,
          status: 'UNSETTLED',
          rawExpression: hasArithmetic ? amount : undefined,
          settlementAccountId: balanceDeductible ? (selectedAccountId || undefined) : undefined,
          sourceAccountId: balanceDeductible ? (selectedAccountId || undefined) : undefined,
        },
        balanceDeductible ? (selectedAccountId || undefined) : undefined
      );
      onSaved('Due record created 👍');
    }

    onClose();
  };

  const toggleDirection = () => {
    setDirection((prev) => (prev === 'OWED_BY_CONTACT' ? 'OWED_TO_CONTACT' : 'OWED_BY_CONTACT'));
  };

  const isReceive = direction === 'OWED_BY_CONTACT';

  const renderYouRow = (isTop: boolean) => (
    <div className={`flex items-center gap-2 h-11 px-3.5 pr-16 bg-card border-b border-border/60 ${isTop ? 'rounded-t-2xl' : ''}`}>
      <Avatar className="size-5 shrink-0">
        <AvatarFallback className="text-[10px] font-semibold bg-muted text-muted-foreground border border-border/60">
          Y
        </AvatarFallback>
      </Avatar>
      <span className="text-sm font-semibold text-foreground truncate">You (Your Balance)</span>
    </div>
  );

  const renderPersonRow = (isTop: boolean) => (
    <div
      className={`flex items-center gap-2 h-11 px-3.5 pr-16 border-b border-border/60 bg-secondary/70 hover:bg-secondary/90 transition-all ${isTop ? 'rounded-t-2xl' : ''
        }`}
    >
      <Avatar className="size-5 shrink-0">
        <AvatarFallback className="text-[10px] font-semibold bg-primary/10 text-primary border border-primary/20">
          {personName.trim() ? (
            personName.trim().charAt(0).toUpperCase()
          ) : (
            <User className="size-3 text-primary" />
          )}
        </AvatarFallback>
      </Avatar>
      <input
        type="text"
        required
        placeholder="Enter contact/person name (e.g. Rahul)..."
        value={personName}
        onChange={(e) => setPersonName(e.target.value)}
        className="w-full flex-1 bg-transparent border-none outline-none focus:outline-none focus:ring-0 p-0 text-foreground font-semibold text-sm placeholder:text-muted-foreground placeholder:font-normal"
      />
    </div>
  );

  if (isInline) {
    if (isSettling && editingDebt) {
      return (
        <div className="space-y-5 max-w-md mx-auto w-full">
          {/* Top Bar with Back Button */}
          <div className="flex items-center justify-between pb-2 border-b border-border/60">
            <button
              type="button"
              onClick={() => setIsSettling(false)}
              className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <ArrowLeft className="size-4" />
              <span>Back to Editor</span>
            </button>
            <span className="text-xs font-bold text-foreground">Settle Due ({editingDebt.label})</span>
          </div>

          {/* Contact Header */}
          <div className="flex items-center justify-between px-0.5 pb-1">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar className="size-9 border border-border/60 shrink-0">
                <AvatarFallback className="size-9 text-xs font-bold bg-muted text-foreground">
                  {(editingDebt.personName || 'Contact').charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                  Settling With
                </span>
                <h4 className="text-sm font-bold text-foreground truncate mt-0.5">
                  {editingDebt.personName || 'Contact'}
                </h4>
              </div>
            </div>

            <Badge
              variant="outline"
              className={
                isReceiveSettle
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs py-0.5 px-2.5 font-semibold gap-1 shrink-0'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs py-0.5 px-2.5 font-semibold gap-1 shrink-0'
              }
            >
              {isReceiveSettle ? 'You receive' : 'You pay'}
            </Badge>
          </div>

          {/* 3-Row Visual Block */}
          <div className="rounded-2xl border border-border/80 bg-card overflow-hidden divide-y divide-border/60 shadow-2xs">
            <div className="h-11 px-4 bg-card flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">Due Before</span>
              <span className="text-sm font-bold tabular-nums text-foreground">
                {formatCurrency(dueBefore)}
              </span>
            </div>

            <div className="h-11 px-4 bg-muted/50 flex items-center justify-between gap-3">
              <Label htmlFor="inline-settle-input" className="text-xs font-semibold text-foreground shrink-0">
                Settle Amount
              </Label>

              <div className="relative flex items-center flex-1 justify-end min-w-0">
                <span className="text-sm font-bold text-muted-foreground select-none pointer-events-none mr-1">
                  ₹
                </span>
                <Input
                  id="inline-settle-input"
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

            <div className="h-11 px-4 bg-card flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">Remaining Amount</span>
              <span className="text-sm font-bold tabular-nums text-foreground">
                {formatCurrency(remainingSettleAmount)}
              </span>
            </div>
          </div>

          {/* Balance Selection Section + Live Before/After Card */}
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Select Balance for Settlement</Label>
              <AccountCombobox
                accounts={accounts}
                selectedAccountId={settleAccountId || undefined}
                onSelectAccount={(id) => setSettleAccountId(id)}
                placeholder="Select settlement balance..."
              />
            </div>

            {selectedSettleAcc && (
              <div className="pt-1">
                <BalanceBeforeAfterCard
                  account={selectedSettleAcc}
                  delta={balanceDelta}
                  badgeColor={isReceiveSettle ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}
                />
              </div>
            )}
          </div>

          {/* Footer Action Buttons */}
          <div className="flex items-center justify-between gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsSettling(false)}
              className="h-10 px-4 text-sm font-semibold rounded-xl cursor-pointer"
            >
              Back to Editor
            </Button>
            <Button
              type="button"
              onClick={handleConfirmSettlement}
              disabled={!settleAccountId || !isValidSettleAmount}
              className="h-10 px-5 text-sm font-bold gap-2 rounded-xl shadow-sm bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer disabled:opacity-50"
            >
              <Check className="size-4" />
              <span>{isPartialSettle ? `Settle ${formatCurrency(parsedSettleAmount)}` : 'Mark Settled'}</span>
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-5 max-w-md mx-auto w-full">
        {/* Form Body - Flat space-y-5 on page */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* 1. Manually grouped flex inputs: Amount and Reason */}
          <div className="flex items-center gap-3">
            <div className="space-y-1.5 w-36 sm:w-40 shrink-0">
              <Label htmlFor="due-amount" className="text-xs font-semibold">Amount</Label>
              <InputGroup size="default">
                <InputGroupAddon align="inline-start" className="pl-3 pr-0 font-bold text-muted-foreground select-none">
                  ₹
                </InputGroupAddon>
                <InputGroupInput
                  id="due-amount"
                  type="number"
                  step="any"
                  min={0.01}
                  required
                  autoFocus
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="font-bold text-sm tabular-nums"
                />
              </InputGroup>
            </div>

            <div className="space-y-1.5 flex-1 min-w-0">
              <Label htmlFor="due-reason" className="text-xs font-semibold">Reason</Label>
              <Input
                id="due-reason"
                type="text"
                required
                placeholder="e.g. Dinner Split"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="h-11 font-medium text-sm"
              />
            </div>
          </div>

          {/* 2. Due Direction Stacked Card */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Due Direction & Contact</Label>
            <div className="relative rounded-2xl border border-border/80 bg-card overflow-visible">
              <button
                type="button"
                onClick={toggleDirection}
                className="absolute right-4 top-[44px] -translate-y-1/2 z-20 size-9 rounded-full border border-border bg-background shadow-md flex items-center justify-center hover:bg-muted hover:scale-110 active:scale-95 transition-all cursor-pointer"
                title="Switch positions"
              >
                <ArrowUpDown className="size-4 text-foreground" />
              </button>

              {isReceive ? (
                <>
                  {renderYouRow(true)}
                  {renderPersonRow(false)}
                </>
              ) : (
                <>
                  {renderPersonRow(true)}
                  {renderYouRow(false)}
                </>
              )}

              <div className="flex items-center justify-between gap-3 px-4 py-2 rounded-b-2xl bg-card">
                <div className="min-w-0 truncate py-1">
                  {isReceive ? (
                    <p className="text-muted-foreground text-xs truncate">
                      You will{' '}
                      <strong className="text-emerald-600 dark:text-emerald-400 font-bold">
                        receive from
                      </strong>{' '}
                      <span className="text-foreground font-medium">{personName.trim() || 'Contact'}</span>
                    </p>
                  ) : (
                    <p className="text-muted-foreground text-xs truncate">
                      You will{' '}
                      <strong className="text-rose-600 dark:text-rose-400 font-bold">
                        pay to
                      </strong>{' '}
                      <span className="text-foreground font-medium">{personName.trim() || 'Contact'}</span>
                    </p>
                  )}
                </div>

                {editingDebt && (
                  <Button
                    type="button"
                    onClick={() => setIsSettling(true)}
                    className="gap-1.5 px-3.5 h-8 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs shrink-0 cursor-pointer"
                  >
                    <CheckCircle2 className="size-3.5 stroke-[2.5]" />
                    <span>Settle Due</span>
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* 3. Direct Liquid Balance Selector */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Liquid Balance Impact</Label>
            <AccountCombobox
              accounts={accounts}
              selectedAccountId={balanceDeductible ? selectedAccountId : 'none'}
              onSelectAccount={(val) => {
                if (val === 'none' || !val) {
                  setBalanceDeductible(false);
                  setSelectedAccountId(null);
                } else {
                  setBalanceDeductible(true);
                  setSelectedAccountId(val);
                }
              }}
              placeholder="Select balance..."
              allowNoneOption
              noneOptionLabel={direction === 'OWED_BY_CONTACT' ? "Don't deduct balance" : "Don't credit balance"}
            />
          </div>

          {/* Footer Actions Row */}
          <div className="flex items-center justify-between gap-2.5 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-10 px-4 text-sm font-semibold rounded-xl cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!canSubmit}
              className="h-10 px-5 text-sm font-bold gap-2 rounded-xl shadow-sm bg-foreground text-background hover:bg-foreground/90 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Check className="size-4" />
              <span>{editingDebt ? 'Save Changes' : 'Add Due'}</span>
            </Button>
          </div>

          {/* Delete Tile Button */}
          {editingDebt && onDelete && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setIsDeleteConfirmOpen(true)}
                className="w-full flex items-center justify-between p-3.5 rounded-xl border border-destructive/25 bg-destructive/5 hover:bg-destructive/10 text-destructive transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-destructive/10 text-destructive shrink-0">
                    <Trash2 className="size-4" />
                  </div>
                  <div className="text-left">
                    <div className="text-xs sm:text-sm font-semibold text-destructive">Delete Due</div>
                    <div className="text-[11px] text-destructive/70">Remove this due record</div>
                  </div>
                </div>
                <ChevronRight className="size-4 text-destructive/70 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>
            </div>
          )}
        </form>

        {/* Delete Confirmation Modal */}
        <Dialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <Trash2 className="size-5 text-destructive" />
                <span>Delete Due ({editingDebt?.label || 'Record'})</span>
              </DialogTitle>
            </DialogHeader>

            <DialogBody className="space-y-3">
              <div className="space-y-2">
                <Label className="text-xs font-semibold text-muted-foreground">
                  Select how to handle this due record:
                </Label>

                <RadioGroup
                  value={deleteOption}
                  onValueChange={(val) => setDeleteOption(val as 'resolve' | 'delete_directly')}
                  className="grid gap-2.5"
                >
                  <label
                    htmlFor="radio-resolve-first"
                    className={cn(
                      'flex flex-col gap-1.5 rounded-2xl border p-3.5 shadow-2xs transition-all cursor-pointer',
                      deleteOption === 'resolve'
                        ? 'border-primary bg-accent/30 ring-1 ring-primary/20'
                        : 'border-border/80 bg-card hover:bg-muted/30'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <RadioGroupItem value="resolve" id="radio-resolve-first" />
                      <span className="font-semibold text-xs text-foreground">
                        Resolve first (Recommended)
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground pl-7">
                      Record settlement into your account balance and remove the due upon resolution.
                    </p>
                  </label>

                  <label
                    htmlFor="radio-delete-directly"
                    className={cn(
                      'flex flex-col gap-1.5 rounded-2xl border p-3.5 shadow-2xs transition-all cursor-pointer',
                      deleteOption === 'delete_directly'
                        ? 'border-primary bg-accent/30 ring-1 ring-primary/20'
                        : 'border-border/80 bg-card hover:bg-muted/30'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <RadioGroupItem value="delete_directly" id="radio-delete-directly" />
                      <span className="font-semibold text-xs text-foreground">
                        Delete directly
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground pl-7">
                      Permanently remove this record without logging a settlement transaction.
                    </p>
                  </label>
                </RadioGroup>
              </div>
            </DialogBody>

            <DialogFooter className="flex items-center justify-between sm:justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDeleteConfirmOpen(false)}
              >
                Cancel
              </Button>

              {deleteOption === 'resolve' ? (
                <Button
                  type="button"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2 font-semibold cursor-pointer"
                  onClick={() => {
                    if (editingDebt && onResolveFirst) {
                      onResolveFirst(editingDebt);
                      setIsDeleteConfirmOpen(false);
                      onClose();
                    } else if (editingDebt) {
                      setIsSettling(true);
                      setIsDeleteConfirmOpen(false);
                    }
                  }}
                >
                  <CheckCircle2 className="size-4" />
                  <span>Resolve & Delete</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={async () => {
                    if (editingDebt && onDelete) {
                      await onDelete(editingDebt.id);
                      setIsDeleteConfirmOpen(false);
                      onClose();
                    }
                  }}
                  className="gap-2 cursor-pointer"
                >
                  <Trash2 className="size-4" />
                  <span>Confirm Delete</span>
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent>
          {isSettling && editingDebt ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Settle Due ({editingDebt.label})</span>
                  </div>
                  <Badge
                    variant="outline"
                    className={
                      isReceiveSettle
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs py-0.5 px-2.5 font-semibold gap-1 shrink-0'
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs py-0.5 px-2.5 font-semibold gap-1 shrink-0'
                    }
                  >
                    {isReceiveSettle ? 'You receive' : 'You pay'}
                  </Badge>
                </DialogTitle>
              </DialogHeader>

              <DialogBody className="space-y-4">
                {/* Contact Header */}
                <div className="flex items-center gap-3">
                  <Avatar className="size-9 border border-border/60 shrink-0">
                    <AvatarFallback className="size-9 text-xs font-bold bg-muted text-foreground">
                      {(editingDebt.personName || 'Contact').charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col min-w-0">
                    <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                      Settling With
                    </span>
                    <h4 className="text-sm font-bold text-foreground truncate mt-0.5">
                      {editingDebt.personName || 'Contact'}
                    </h4>
                  </div>
                </div>

                {/* 3-Row Visual Block */}
                <div className="rounded-2xl border border-border/80 bg-card overflow-hidden divide-y divide-border/60 shadow-2xs">
                  <div className="h-11 px-4 bg-card flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground">Due Before</span>
                    <span className="text-sm font-bold tabular-nums text-foreground">
                      {formatCurrency(dueBefore)}
                    </span>
                  </div>

                  <div className="h-11 px-4 bg-muted/50 flex items-center justify-between gap-3">
                    <Label htmlFor="dialog-settle-input" className="text-xs font-semibold text-foreground shrink-0">
                      Settle Amount
                    </Label>

                    <div className="relative flex items-center flex-1 justify-end min-w-0">
                      <span className="text-sm font-bold text-muted-foreground select-none pointer-events-none mr-1">
                        ₹
                      </span>
                      <Input
                        id="dialog-settle-input"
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

                  <div className="h-11 px-4 bg-card flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground">Remaining Amount</span>
                    <span className="text-sm font-bold tabular-nums text-foreground">
                      {formatCurrency(remainingSettleAmount)}
                    </span>
                  </div>
                </div>

                {/* Balance Selection Section + Live Before/After Card */}
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Select Balance for Settlement</Label>
                    <AccountCombobox
                      accounts={accounts}
                      selectedAccountId={settleAccountId || undefined}
                      onSelectAccount={(id) => setSettleAccountId(id)}
                      placeholder="Select settlement balance..."
                    />
                  </div>

                  {selectedSettleAcc && (
                    <div className="pt-1">
                      <BalanceBeforeAfterCard
                        account={selectedSettleAcc}
                        delta={balanceDelta}
                        badgeColor={isReceiveSettle ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}
                      />
                    </div>
                  )}
                </div>
              </DialogBody>

              <DialogFooter className="flex items-center justify-between sm:justify-between">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsSettling(false)}
                >
                  Back to Editor
                </Button>
                <Button
                  type="button"
                  onClick={handleConfirmSettlement}
                  disabled={!settleAccountId || !isValidSettleAmount}
                  className="gap-2 font-bold bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer disabled:opacity-50"
                >
                  <Check className="size-4" />
                  <span>{isPartialSettle ? `Settle ${formatCurrency(parsedSettleAmount)}` : 'Mark Settled'}</span>
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <HeartHandshake className="size-5 text-primary shrink-0" />
                  <span>{editingDebt ? 'Edit Due' : 'Add Due'}</span>
                </DialogTitle>
              </DialogHeader>

              <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
                <DialogBody className="space-y-4">
                  {/* 1. Manually grouped flex inputs: Amount and Reason */}
                  <div className="flex items-center gap-3">
                    <div className="space-y-1.5 w-36 sm:w-40 shrink-0">
                      <Label htmlFor="dialog-due-amount" className="text-xs font-semibold">Amount</Label>
                      <InputGroup size="default">
                        <InputGroupAddon align="inline-start" className="pl-3 pr-0 font-bold text-muted-foreground select-none">
                          ₹
                        </InputGroupAddon>
                        <InputGroupInput
                          id="dialog-due-amount"
                          type="number"
                          step="any"
                          min={0.01}
                          required
                          autoFocus
                          placeholder="0.00"
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          className="font-bold text-sm tabular-nums"
                        />
                      </InputGroup>
                    </div>

                    <div className="space-y-1.5 flex-1 min-w-0">
                      <Label htmlFor="dialog-due-reason" className="text-xs font-semibold">Reason</Label>
                      <Input
                        id="dialog-due-reason"
                        type="text"
                        required
                        placeholder="e.g. Dinner Split"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        className="h-11 font-medium text-sm"
                      />
                    </div>
                  </div>

                  {/* 2. Due Direction Stacked Card */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Due Direction & Contact</Label>
                    <div className="relative rounded-2xl border border-border/80 bg-card overflow-visible shadow-2xs">
                      <button
                        type="button"
                        onClick={toggleDirection}
                        className="absolute right-4 top-[44px] -translate-y-1/2 z-20 size-9 rounded-full border border-border bg-background shadow-md flex items-center justify-center hover:bg-muted hover:scale-110 active:scale-95 transition-all cursor-pointer"
                        title="Switch positions"
                      >
                        <ArrowUpDown className="size-4 text-foreground" />
                      </button>

                      {isReceive ? (
                        <>
                          {renderYouRow(true)}
                          {renderPersonRow(false)}
                        </>
                      ) : (
                        <>
                          {renderPersonRow(true)}
                          {renderYouRow(false)}
                        </>
                      )}

                      <div className="flex items-center justify-between gap-3 px-4 py-2 rounded-b-2xl bg-card">
                        <div className="min-w-0 truncate py-1">
                          {isReceive ? (
                            <p className="text-muted-foreground text-xs truncate">
                              You will{' '}
                              <strong className="text-emerald-600 dark:text-emerald-400 font-bold">
                                receive from
                              </strong>{' '}
                              <span className="text-foreground font-medium">{personName.trim() || 'Contact'}</span>
                            </p>
                          ) : (
                            <p className="text-muted-foreground text-xs truncate">
                              You will{' '}
                              <strong className="text-rose-600 dark:text-rose-400 font-bold">
                                pay to
                              </strong>{' '}
                              <span className="text-foreground font-medium">{personName.trim() || 'Contact'}</span>
                            </p>
                          )}
                        </div>

                        {editingDebt && (
                          <Button
                            type="button"
                            onClick={() => setIsSettling(true)}
                            className="gap-1.5 px-3.5 h-8 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs shrink-0 cursor-pointer"
                          >
                            <CheckCircle2 className="size-3.5 stroke-[2.5]" />
                            <span>Settle Due</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 3. Direct Liquid Balance Selector */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Liquid Balance Impact</Label>
                    <AccountCombobox
                      accounts={accounts}
                      selectedAccountId={balanceDeductible ? selectedAccountId : 'none'}
                      onSelectAccount={(val) => {
                        if (val === 'none' || !val) {
                          setBalanceDeductible(false);
                          setSelectedAccountId(null);
                        } else {
                          setBalanceDeductible(true);
                          setSelectedAccountId(val);
                        }
                      }}
                      placeholder="Select balance..."
                      allowNoneOption
                    />
                  </div>
                </DialogBody>

                <DialogFooter className="flex items-center justify-between sm:justify-between">
                  {editingDebt && onDelete ? (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setIsDeleteConfirmOpen(true)}
                      className="text-destructive hover:text-destructive hover:bg-destructive/10 gap-1.5 px-3 cursor-pointer"
                    >
                      <Trash2 className="size-4" />
                      <span>Delete</span>
                    </Button>
                  ) : (
                    <div />
                  )}

                  <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" onClick={onClose}>
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={!canSubmit}
                      className="gap-2 font-bold cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Check className="size-4" />
                      <span>{editingDebt ? 'Save Changes' : 'Add Due'}</span>
                    </Button>
                  </div>
                </DialogFooter>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Trash2 className="size-5 text-destructive" />
              <span>Delete Due ({editingDebt?.label || 'Record'})</span>
            </DialogTitle>
          </DialogHeader>

          <DialogBody className="space-y-3">
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-muted-foreground">
                Select how to handle this due record:
              </Label>

              <RadioGroup
                value={deleteOption}
                onValueChange={(val) => setDeleteOption(val as 'resolve' | 'delete_directly')}
                className="grid gap-2.5"
              >
                <label
                  htmlFor="radio-resolve-first"
                  className={cn(
                    'flex flex-col gap-1.5 rounded-2xl border p-3.5 shadow-2xs transition-all cursor-pointer',
                    deleteOption === 'resolve'
                      ? 'border-primary bg-accent/30 ring-1 ring-primary/20'
                      : 'border-border/80 bg-card hover:bg-muted/30'
                  )}
                >
                  <div className="flex items-center gap-3">
                    <RadioGroupItem value="resolve" id="radio-resolve-first" />
                    <span className="font-semibold text-xs text-foreground">
                      Resolve first (Recommended)
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground pl-7">
                    Record settlement into your account balance and remove the due upon resolution.
                  </p>
                </label>

                <label
                  htmlFor="radio-delete-directly"
                  className={cn(
                    'flex flex-col gap-1.5 rounded-2xl border p-3.5 shadow-2xs transition-all cursor-pointer',
                    deleteOption === 'delete_directly'
                      ? 'border-primary bg-accent/30 ring-1 ring-primary/20'
                      : 'border-border/80 bg-card hover:bg-muted/30'
                  )}
                >
                  <div className="flex items-center gap-3">
                    <RadioGroupItem value="delete_directly" id="radio-delete-directly" />
                    <span className="font-semibold text-xs text-foreground">
                      Delete directly
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground pl-7">
                    Permanently remove this record without logging a settlement transaction.
                  </p>
                </label>
              </RadioGroup>
            </div>
          </DialogBody>

          <DialogFooter className="flex items-center justify-between sm:justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsDeleteConfirmOpen(false)}
            >
              Cancel
            </Button>

            {deleteOption === 'resolve' ? (
              <Button
                type="button"
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2 font-semibold cursor-pointer"
                onClick={() => {
                  if (editingDebt && onResolveFirst) {
                    onResolveFirst(editingDebt);
                    setIsDeleteConfirmOpen(false);
                    onClose();
                  }
                }}
              >
                <CheckCircle2 className="size-4" />
                <span>Resolve & Delete</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="destructive"
                onClick={async () => {
                  if (editingDebt && onDelete) {
                    await onDelete(editingDebt.id);
                    setIsDeleteConfirmOpen(false);
                    onClose();
                  }
                }}
                className="gap-2 cursor-pointer"
              >
                <Trash2 className="size-4" />
                <span>Confirm Delete</span>
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export const CreateOweModal = CreateDueModal;
