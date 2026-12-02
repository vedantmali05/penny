import React, { useState, useEffect } from 'react';
import { Check, AlertCircle, HeartHandshake, Trash2, CheckCircle2, User, ChevronRight, ArrowLeft, ArrowDownLeft, ArrowUpRight, Landmark, Banknote, Wallet, PiggyBank, Ban } from 'lucide-react';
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
import { Avatar, AvatarFallback } from '../ui/avatar';
import { Badge } from '../ui/badge';
import { RadioGroup, RadioGroupItem } from '../ui/radio-group';
import { AccountCombobox } from '../accounts/AccountCombobox';
import { BalanceBeforeAfterCard } from '../accounts/BalanceBeforeAfterCard';
import { DueRepository } from '../../db/DueRepository';
import { parseMultiExpression } from '../../parser/evaluator';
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
  const [rawInput, setRawInput] = useState('');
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
      const initialExpr = editingDebt.rawExpression
        ? `${editingDebt.rawExpression} ${editingDebt.label}`
        : `${editingDebt.amount} ${editingDebt.label}`;
      setRawInput(initialExpr);
      setDirection(editingDebt.direction);
      setPersonName(editingDebt.personName || '');
      setBalanceDeductible(editingDebt.balanceDeductible);
      setSelectedAccountId(editingDebt.settlementAccountId || defaultAcc?.id || null);

      const maxSettle = editingDebt.remainingAmount > 0 ? editingDebt.remainingAmount : editingDebt.amount;
      setSettleInput(maxSettle.toString());
      setSettleAccountId(defaultAcc?.id || null);
    } else {
      setRawInput('');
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

  const parsedItems = parseMultiExpression(rawInput);
  const parsedFirst = parsedItems[0];
  const parsedAmount = parsedFirst?.amount || 0;
  const parsedReason = parsedFirst?.label || '';
  const parsedRawExpression = parsedFirst?.rawExpression;

  const initialRawInput = editingDebt
    ? (editingDebt.rawExpression
        ? `${editingDebt.rawExpression} ${editingDebt.label}`
        : `${editingDebt.amount} ${editingDebt.label}`)
    : '';
  const initialDirection = editingDebt ? editingDebt.direction : 'OWED_BY_CONTACT';
  const initialPersonName = editingDebt ? (editingDebt.personName || '') : '';
  const initialBalanceDeductible = editingDebt ? editingDebt.balanceDeductible : true;
  const initialAccountId = editingDebt ? (editingDebt.settlementAccountId || defaultAcc?.id || null) : (defaultAcc?.id || null);

  const isDirty = editingDebt ? (
    rawInput.trim() !== initialRawInput.trim() ||
    direction !== initialDirection ||
    personName.trim() !== initialPersonName.trim() ||
    balanceDeductible !== initialBalanceDeductible ||
    (balanceDeductible && selectedAccountId !== initialAccountId)
  ) : (
    rawInput.trim() !== '' ||
    personName.trim() !== ''
  );

  const canSubmit =
    isDirty &&
    Boolean(parsedFirst?.hasValidLabel) &&
    parsedAmount > 0 &&
    personName.trim().length > 0;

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
    const finalReason = parsedReason.trim() || 'Due';

    if (parsedAmount <= 0 || !parsedFirst?.hasValidLabel) return;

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
          rawExpression: parsedRawExpression,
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
          rawExpression: parsedRawExpression,
          settlementAccountId: balanceDeductible ? (selectedAccountId || undefined) : undefined,
          sourceAccountId: balanceDeductible ? (selectedAccountId || undefined) : undefined,
        },
        balanceDeductible ? (selectedAccountId || undefined) : undefined
      );
      onSaved('Due record created 👍');
    }

    onClose();
  };

  const isReceive = direction === 'OWED_BY_CONTACT';

  const renderExpressionInput = (inputId: string) => (
    <div className="space-y-2">
      <Label htmlFor={inputId} className="text-xs font-semibold text-foreground/85">Amount &amp; Reason</Label>
      <input
        id={inputId}
        type="text"
        required
        autoFocus
        placeholder="e.g. 500 Dinner or 120+80 Cab"
        value={rawInput}
        onChange={(e) => setRawInput(e.target.value)}
        className="w-full h-12 py-2.5 px-4 rounded-2xl border border-border/70 bg-muted/35 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:bg-card font-medium transition-all"
      />

      {parsedFirst && (
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-muted/35 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-bold text-sm tabular-nums text-primary shrink-0">
              {formatCurrency(parsedFirst.amount)}
            </span>
            {parsedFirst.rawExpression && (
              <span className="px-2 py-0.5 rounded-lg bg-card font-mono text-[11px] text-muted-foreground tabular-nums truncate">
                {parsedFirst.rawExpression}
              </span>
            )}
          </div>

          {parsedFirst.hasValidLabel ? (
            <span className="font-semibold text-foreground truncate max-w-[160px]">
              {parsedFirst.label}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-destructive font-semibold shrink-0">
              <AlertCircle className="size-3.5 shrink-0" />
              <span>Add reason</span>
            </span>
          )}
        </div>
      )}
    </div>
  );

  const renderDirectionFlowCard = (inputId: string) => (
    <div className="rounded-2xl border border-border/70 bg-card p-2 space-y-2">
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => setDirection('OWED_BY_CONTACT')}
          className={cn(
            'flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer',
            isReceive
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              : 'text-muted-foreground hover:bg-muted/40 hover:text-foreground'
          )}
        >
          <ArrowDownLeft className="size-3.5 stroke-[2.2] shrink-0" />
          <span>Getting back</span>
        </button>
        <button
          type="button"
          onClick={() => setDirection('OWED_TO_CONTACT')}
          className={cn(
            'flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer',
            !isReceive
              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
              : 'text-muted-foreground hover:bg-muted/40 hover:text-foreground'
          )}
        >
          <ArrowUpRight className="size-3.5 stroke-[2.2] shrink-0" />
          <span>Paying back</span>
        </button>
      </div>

      <div className="flex items-center gap-3 h-11 px-3.5 rounded-xl bg-muted/40 focus-within:bg-muted/60 focus-within:ring-2 focus-within:ring-ring transition-all">
        <User className="size-4 text-muted-foreground shrink-0" />
        <input
          id={inputId}
          type="text"
          required
          placeholder="Friend's name (e.g. Rahul)"
          value={personName}
          onChange={(e) => setPersonName(e.target.value)}
          className="w-full flex-1 bg-transparent border-none outline-none focus:outline-none focus:ring-0 p-0 text-foreground font-medium text-sm placeholder:text-muted-foreground placeholder:font-normal"
        />
      </div>

      {editingDebt && (
        <Button
          type="button"
          onClick={() => setIsSettling(true)}
          className="w-full gap-1.5 h-10 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs cursor-pointer"
        >
          <CheckCircle2 className="size-3.5 stroke-[2.5]" />
          <span>Settle Due</span>
        </Button>
      )}
    </div>
  );

  const getAccIcon = (type: Account['type']) => {
    switch (type) {
      case 'CASH':
        return <Banknote className="size-4 shrink-0" />;
      case 'BANK':
        return <Landmark className="size-4 shrink-0" />;
      case 'UPI_WALLET':
        return <Wallet className="size-4 shrink-0" />;
      default:
        return <PiggyBank className="size-4 shrink-0" />;
    }
  };

  const renderOneTapAccountSelector = () => (
    <div className="space-y-2.5">
      <Label className="text-xs font-semibold text-foreground/85">Account</Label>
      <div className="grid grid-cols-2 gap-3 w-full">
        {accounts.map((acc) => {
          const isSelected = balanceDeductible && selectedAccountId === acc.id;
          return (
            <button
              key={acc.id}
              type="button"
              onClick={() => {
                setBalanceDeductible(true);
                setSelectedAccountId(acc.id);
              }}
              className={cn(
                'flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98]',
                isSelected
                  ? 'bg-primary/8 border-primary ring-2 ring-primary/25 shadow-sm'
                  : 'bg-card border-border/70 hover:bg-muted/40'
              )}
            >
              <span
                className={cn(
                  'size-9 rounded-xl flex items-center justify-center shrink-0',
                  isSelected ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground'
                )}
              >
                {getAccIcon(acc.type)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground truncate leading-tight">
                  {acc.name.replace(/\s+Bank$/i, '').trim()}
                </p>
                <p className={cn('text-xs font-bold tabular-nums leading-tight mt-1', isSelected ? 'text-primary' : 'text-muted-foreground')}>
                  {formatCurrency(acc.currentBalance)}
                </p>
              </div>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => {
            setBalanceDeductible(false);
            setSelectedAccountId(null);
          }}
          className={cn(
            'flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98]',
            !balanceDeductible
              ? 'bg-primary/8 border-primary ring-2 ring-primary/25 shadow-sm'
              : 'bg-card border-border/70 hover:bg-muted/40'
          )}
        >
          <span
            className={cn(
              'size-9 rounded-xl flex items-center justify-center shrink-0',
              !balanceDeductible ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground'
            )}
          >
            <Ban className="size-4 shrink-0" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground truncate leading-tight">Just track</p>
            <p className="text-xs font-medium text-muted-foreground truncate leading-tight mt-1">No change</p>
          </div>
        </button>
      </div>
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
          {/* 1. Split Expression Input: Amount + Reason */}
          {renderExpressionInput('due-expr')}

          {/* 2. Visual Direction Flow Card */}
          <div className="space-y-1.5">
            <Label htmlFor="inline-due-person" className="text-xs font-semibold">Who?</Label>
            {renderDirectionFlowCard('inline-due-person')}
          </div>

          {/* 3. One-tap Account Selector */}
          {renderOneTapAccountSelector()}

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
                <DialogBody className="space-y-6">
                  {/* 1. Split Expression Input: Amount + Reason */}
                  {renderExpressionInput('dialog-due-expr')}

                  {/* 2. Visual Direction Flow Card */}
                  <div className="space-y-1.5">
                    <Label htmlFor="dialog-due-person" className="text-xs font-semibold">Who?</Label>
                    {renderDirectionFlowCard('dialog-due-person')}
                  </div>

                  {/* 3. One-tap Account Selector */}
                  {renderOneTapAccountSelector()}
                </DialogBody>

                <DialogFooter className="flex items-center gap-3 w-full">
                  {editingDebt && onDelete && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setIsDeleteConfirmOpen(true)}
                      aria-label="Delete Due"
                      className="h-11 px-3 text-destructive hover:text-destructive hover:bg-destructive/10 rounded-xl shrink-0 cursor-pointer"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    onClick={onClose}
                    className="flex-1 sm:flex-none h-11 px-5 rounded-xl font-semibold cursor-pointer"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={!canSubmit}
                    className="flex-[2] sm:flex-none h-11 px-6 rounded-xl gap-2 font-bold cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Check className="size-4" />
                    <span>{editingDebt ? 'Save Changes' : 'Add Due'}</span>
                  </Button>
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
