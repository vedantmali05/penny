import React, { useState, useEffect } from 'react';
import { Check, Trash2, AlertCircle, ArrowLeftRight, Banknote, Landmark, Wallet, PiggyBank, X, Ban } from 'lucide-react';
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
import { parseMultiExpression } from '../../parser/evaluator';
import { matchAccount } from '../../parser/intentMapper';
import { DatePicker } from '../ui/date-picker';
import { TransactionRepository } from '../../db/TransactionRepository';
import { getAuthUserId } from '../../lib/supabase';
import type { Account, AccountPresetType, Transaction, MutationType, SplitLeg } from '../../types';
import { cn, formatCurrency } from '../../lib/utils';
import { SplitDistributionSheet } from './SplitDistributionSheet';

const getAccountIcon = (type?: AccountPresetType) => {
  switch (type) {
    case 'CASH':
      return <Banknote className="size-3.5 text-primary shrink-0" />;
    case 'BANK':
      return <Landmark className="size-3.5 text-primary shrink-0" />;
    case 'UPI_WALLET':
      return <Wallet className="size-3.5 text-primary shrink-0" />;
    case 'CUSTOM':
    default:
      return <PiggyBank className="size-3.5 text-primary shrink-0" />;
  }
};

export interface TransactionPrefill {
  amount: number;
  label: string;
  mutationType: MutationType;
  accountId: string | null;
  timestamp: number;
  rawExpression?: string;
}

interface TransactionEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  accounts: Account[];
  editingTransaction?: Transaction | null;
  prefill?: TransactionPrefill | null;
  onSaved: (result: { type: 'saved' | 'updated' | 'deleted'; transaction?: Transaction }) => void;
}

export const TransactionEditModal: React.FC<TransactionEditModalProps> = ({
  isOpen,
  onClose,
  accounts,
  editingTransaction,
  prefill,
  onSaved,
}) => {
  const [rawInput, setRawInput] = useState('');
  const [mutationType, setMutationType] = useState<MutationType>('DEBIT');
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [splits, setSplits] = useState<SplitLeg[] | null>(null);
  const [isSplitSheetOpen, setIsSplitSheetOpen] = useState(false);
  const [timestamp, setTimestamp] = useState<number>(Date.now());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDeleteAlert, setShowDeleteAlert] = useState(false);
  const [showRecordOnlyAlert, setShowRecordOnlyAlert] = useState(false);
  const [showRecordToDebitAlert, setShowRecordToDebitAlert] = useState(false);

  const parsedList = parseMultiExpression(rawInput);
  const totalAmount = parsedList.reduce((sum, p) => sum + p.amount, 0);

  useEffect(() => {
    if (isOpen) {
      if (editingTransaction) {
        setMutationType(editingTransaction.mutationType);
        setSelectedAccountId(editingTransaction.accountId);
        if (editingTransaction.splits && editingTransaction.splits.length > 1) {
          setSplits(editingTransaction.splits);
        } else {
          setSplits(null);
        }
        setTimestamp(editingTransaction.timestamp);

        if (editingTransaction.mutationType !== 'TRANSFER' && editingTransaction.mutationType !== 'CREDIT') {
          const initialInput = editingTransaction.rawExpression
            ? `${editingTransaction.rawExpression} ${editingTransaction.label}`
            : `${editingTransaction.amount} ${editingTransaction.label}`;
          setRawInput(initialInput);
        }
      } else if (prefill) {
        setMutationType(prefill.mutationType);
        setSplits(null);
        const defaultId = accounts.find((a) => a.isDefault)?.id || accounts[0]?.id || null;
        setSelectedAccountId(prefill.accountId || defaultId);
        setTimestamp(prefill.timestamp);
        const initialInput = prefill.rawExpression
          ? `${prefill.rawExpression} ${prefill.label}`
          : `${prefill.amount} ${prefill.label}`;
        setRawInput(initialInput);
      } else {
        setMutationType('DEBIT');
        setSplits(null);
        const defaultId = accounts.find((a) => a.isDefault)?.id || accounts[0]?.id || null;
        if (!selectedAccountId || !accounts.some((a) => a.id === selectedAccountId)) {
          setSelectedAccountId(defaultId);
        }
        setTimestamp(Date.now());
        setRawInput('');
      }
      setShowDeleteAlert(false);
      setShowRecordOnlyAlert(false);
      setShowRecordToDebitAlert(false);
    }
  }, [editingTransaction, prefill, isOpen]);

  useEffect(() => {
    if (parsedList.length > 0 && accounts.length > 0) {
      const taggedItem = parsedList.find((p) => p.accountTag);
      if (taggedItem && taggedItem.accountTag) {
        const matched = matchAccount(taggedItem.accountTag, accounts);
        if (matched) {
          setSelectedAccountId(matched.id);
        }
      }
    }
  }, [rawInput, accounts]);

  const selectedAccountObj = accounts.find((a) => a.id === selectedAccountId);
  const isInsufficientBalance =
    mutationType === 'DEBIT' &&
    splits === null &&
    Boolean(selectedAccountObj && totalAmount > selectedAccountObj.currentBalance);

  const isFormValid =
    parsedList.length > 0 &&
    parsedList.every((p) => p.hasValidLabel && (p.amount > 0 || editingTransaction)) &&
    !isInsufficientBalance;

  const performSave = async (revertOldDebit: boolean) => {
    if (parsedList.length === 0) return;
    setIsSubmitting(true);
    try {
      let lastCreated: Transaction | undefined;
      if (editingTransaction) {
        const targetIds = editingTransaction.metadata?.originalIds || editingTransaction.id;
        const first = parsedList[0];
        const firstAccount = splits && splits.length > 1
          ? null
          : (first.accountTag
            ? (matchAccount(first.accountTag, accounts)?.id || (mutationType === 'RECORD_ONLY' ? null : selectedAccountId))
            : (mutationType === 'RECORD_ONLY' ? null : selectedAccountId));

        await TransactionRepository.updateTransaction(
          targetIds,
          {
            userId: getAuthUserId(),
            accountId: firstAccount,
            splits: splits && splits.length > 1 ? splits : undefined,
            amount: first.amount,
            rawExpression: first.rawExpression,
            label: first.label || 'Expense',
            mutationType,
            timestamp,
            metadata: first.accountTag ? { tagAccountName: first.accountTag } : undefined,
          },
          { revertOldDebit }
        );

        for (let i = 1; i < parsedList.length; i++) {
          const item = parsedList[i];
          const itemAccount = splits && splits.length > 1
            ? null
            : (item.accountTag
              ? (matchAccount(item.accountTag, accounts)?.id || (mutationType === 'RECORD_ONLY' ? null : selectedAccountId))
              : (mutationType === 'RECORD_ONLY' ? null : selectedAccountId));

          lastCreated = await TransactionRepository.addTransaction({
            userId: getAuthUserId(),
            accountId: itemAccount,
            splits: splits && splits.length > 1 ? splits : undefined,
            amount: item.amount,
            rawExpression: item.rawExpression,
            label: item.label || 'Expense',
            mutationType,
            timestamp,
            metadata: item.accountTag ? { tagAccountName: item.accountTag } : undefined,
          });
        }
      } else {
        for (const item of parsedList) {
          const itemAccount = splits && splits.length > 1
            ? null
            : (item.accountTag
              ? (matchAccount(item.accountTag, accounts)?.id || (mutationType === 'RECORD_ONLY' ? null : selectedAccountId))
              : (mutationType === 'RECORD_ONLY' ? null : selectedAccountId));

          lastCreated = await TransactionRepository.addTransaction({
            userId: getAuthUserId(),
            accountId: itemAccount,
            splits: splits && splits.length > 1 ? splits : undefined,
            amount: item.amount,
            rawExpression: item.rawExpression,
            label: item.label || 'Expense',
            mutationType,
            timestamp,
            metadata: item.accountTag ? { tagAccountName: item.accountTag } : undefined,
          });
        }
      }

      onSaved({ type: editingTransaction ? 'updated' : 'saved', transaction: lastCreated });
      onClose();
    } catch (err) {
      console.error('Failed to save transaction:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedList.length === 0 || !isFormValid) return;

    if (editingTransaction && editingTransaction.mutationType === 'DEBIT' && mutationType === 'RECORD_ONLY') {
      setShowRecordOnlyAlert(true);
      return;
    }

    if (editingTransaction && editingTransaction.mutationType === 'RECORD_ONLY' && mutationType === 'DEBIT') {
      setShowRecordToDebitAlert(true);
      return;
    }

    await performSave(true);
  };

  const handleDeleteAndRevert = async () => {
    if (!editingTransaction) return;
    const targetIds = editingTransaction.metadata?.originalIds || editingTransaction.id;
    if (editingTransaction.mutationType === 'RECORD_ONLY') {
      await TransactionRepository.softDeleteWithRecordOnlyAction(targetIds, 'update_balance_and_delete');
    } else {
      await TransactionRepository.softDeleteAndRevertBalance(targetIds);
    }
    setShowDeleteAlert(false);
    onSaved({ type: 'deleted' });
    onClose();
  };

  const handleJustDelete = async () => {
    if (!editingTransaction) return;
    const targetIds = editingTransaction.metadata?.originalIds || editingTransaction.id;
    if (editingTransaction.mutationType === 'RECORD_ONLY') {
      await TransactionRepository.softDeleteWithRecordOnlyAction(targetIds, 'just_delete');
    } else {
      await TransactionRepository.softDelete(targetIds);
    }
    setShowDeleteAlert(false);
    onSaved({ type: 'deleted' });
    onClose();
  };

  const originalAccountObj = accounts.find((a) => a.id === editingTransaction?.accountId);

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingTransaction ? 'Edit Expense' : 'New Expense'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
            <DialogBody className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="tx-input" className="text-xs font-semibold text-foreground/85">Amount &amp; Reason</Label>
                <textarea
                  id="tx-input"
                  required
                  autoFocus
                  rows={Math.min(4, Math.max(1, rawInput.split('\n').length))}
                  placeholder="e.g. 20*3 + 15 Chai, 100 Coffee"
                  value={rawInput}
                  onChange={(e) => setRawInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmit(e);
                    }
                  }}
                  className="w-full min-h-[48px] py-3 px-4 rounded-2xl border border-border/70 bg-muted/35 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:bg-card resize-none font-medium transition-all"
                />

                {parsedList.length === 1 && (
                  <div className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-muted/35 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-bold text-sm tabular-nums text-primary shrink-0">
                        {formatCurrency(parsedList[0].amount)}
                      </span>
                      {parsedList[0].rawExpression && (
                        <span className="px-2 py-0.5 rounded-lg bg-card font-mono text-[11px] text-muted-foreground tabular-nums truncate">
                          {parsedList[0].rawExpression}
                        </span>
                      )}
                    </div>
                    {parsedList[0].hasValidLabel ? (
                      <span className="font-semibold text-foreground truncate max-w-[160px]">
                        {parsedList[0].label}
                      </span>
                    ) : (
                      <span className="text-destructive font-semibold flex items-center gap-1 shrink-0">
                        <AlertCircle className="size-3.5 shrink-0" />
                        <span>Add reason</span>
                      </span>
                    )}
                  </div>
                )}

                {parsedList.length > 1 && (
                  <div className="p-3.5 rounded-2xl bg-muted/35 text-xs space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <span className="font-semibold text-muted-foreground">
                        {parsedList.length} items
                      </span>
                      <span className="font-bold text-sm tabular-nums text-primary">
                        {formatCurrency(totalAmount)}
                      </span>
                    </div>

                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {parsedList.map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-2 py-2 px-3 rounded-xl bg-card text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-bold tabular-nums text-primary shrink-0">
                              {formatCurrency(item.amount)}
                            </span>
                            {item.rawExpression && (
                              <span className="text-[11px] text-muted-foreground font-mono truncate">
                                {item.rawExpression}
                              </span>
                            )}
                            {item.accountTag && (
                              <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-md font-semibold shrink-0">
                                {item.accountTag}
                              </span>
                            )}
                          </div>
                          {item.hasValidLabel ? (
                            <span className="font-semibold text-foreground truncate max-w-[140px]">
                              {item.label}
                            </span>
                          ) : (
                            <span className="text-destructive font-semibold flex items-center gap-1 text-[11px] shrink-0">
                              <AlertCircle className="size-3 shrink-0" />
                              <span>Add reason</span>
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <div className="flex justify-between items-center">
                  <Label className="text-xs font-semibold text-foreground/85">Account</Label>
                  {!splits && mutationType !== 'RECORD_ONLY' && (
                    <button
                      type="button"
                      onClick={() => setIsSplitSheetOpen(true)}
                      className="flex items-center gap-1.5 text-xs font-semibold text-primary bg-primary/10 hover:bg-primary/15 rounded-full px-3 py-1 transition-colors cursor-pointer"
                    >
                      <ArrowLeftRight className="size-3" />
                      Split
                    </button>
                  )}
                </div>

                {splits && splits.length > 1 ? (
                  <div className="rounded-2xl border border-border/70 bg-card p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                        <ArrowLeftRight className="size-3.5 text-primary shrink-0" />
                        <span>Split &middot; {splits.length} accounts</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setIsSplitSheetOpen(true)}
                          className="text-primary hover:underline font-semibold cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setSplits(null)}
                          className="text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                          title="Remove split"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="space-y-1.5 pt-1 border-t border-border/50">
                      {splits.map((s, idx) => {
                        const acc = accounts.find((a) => a.id === s.accountId);
                        return (
                          <div key={idx} className="flex items-center justify-between text-xs py-0.5">
                            <div className="flex items-center gap-2 min-w-0">
                              {getAccountIcon(acc?.type)}
                              <span className="font-medium text-foreground truncate">{acc?.name || 'Account'}</span>
                            </div>
                            <span className="font-semibold tabular-nums text-foreground shrink-0">{formatCurrency(s.amount)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-3 w-full">
                      {accounts.map((acc) => {
                        const isSelected = mutationType !== 'RECORD_ONLY' && selectedAccountId === acc.id;
                        return (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() => {
                              setMutationType('DEBIT');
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
                              {getAccountIcon(acc.type)}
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
                          setMutationType('RECORD_ONLY');
                          setSelectedAccountId(null);
                        }}
                        className={cn(
                          'flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98]',
                          mutationType === 'RECORD_ONLY'
                            ? 'bg-primary/8 border-primary ring-2 ring-primary/25 shadow-sm'
                            : 'bg-card border-border/70 hover:bg-muted/40'
                        )}
                      >
                        <span
                          className={cn(
                            'size-9 rounded-xl flex items-center justify-center shrink-0',
                            mutationType === 'RECORD_ONLY' ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground'
                          )}
                        >
                          <Ban className="size-4 shrink-0" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-foreground truncate leading-tight">Record Only</p>
                          <p className="text-xs font-medium text-muted-foreground truncate leading-tight mt-1">No change</p>
                        </div>
                      </button>
                    </div>

                    {isInsufficientBalance && (
                      <div className="text-xs text-amber-600 dark:text-amber-400 px-1 font-medium">
                        <span>Balance is {formatCurrency(selectedAccountObj?.currentBalance ?? 0)} &mdash; split to continue.</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <DatePicker
                timestamp={timestamp}
                onChange={(newTs) => setTimestamp(newTs)}
              />
            </DialogBody>

            {/* Sticky Dialog Footer with well-spaced CTAs */}
            <DialogFooter className="flex items-center gap-3 w-full">
              {editingTransaction && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setShowDeleteAlert(true)}
                  aria-label="Delete Transaction"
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
                disabled={isSubmitting || !isFormValid}
                className="flex-[2] sm:flex-none h-11 px-6 rounded-xl gap-2 font-bold cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Check className="size-4" />
                <span>{editingTransaction ? 'Update Expense' : 'Save Expense'}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Record Only Conversion Dialog */}
      <Dialog open={showRecordOnlyAlert} onOpenChange={setShowRecordOnlyAlert}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <AlertCircle className="size-5 text-amber-500" />
              <span>Convert to Record Only</span>
            </DialogTitle>
          </DialogHeader>

          <DialogBody className="py-4 space-y-2">
            <p className="text-xs sm:text-sm text-foreground font-medium">
              This transaction previously deducted <strong className="tabular-nums font-bold text-foreground">{formatCurrency(editingTransaction?.amount || 0)}</strong> from {originalAccountObj?.name || 'your balance'}.
            </p>
            <p className="text-xs text-muted-foreground">
              Choose whether to restore the deducted amount back to your balance or keep your balance as is.
            </p>
          </DialogBody>

          <DialogFooter className="flex flex-row items-center justify-end gap-2 sm:flex-row sm:justify-end sm:space-x-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowRecordOnlyAlert(false)}
              className="text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setShowRecordOnlyAlert(false);
                performSave(false);
              }}
              className="text-xs font-semibold border-border text-foreground hover:bg-muted cursor-pointer"
            >
              Just Record Only
            </Button>

            <Button
              type="button"
              onClick={() => {
                setShowRecordOnlyAlert(false);
                performSave(true);
              }}
              className="text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-xs"
            >
              Update Balance & Convert
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Record Only to Expense (DEBIT) Conversion Dialog */}
      <Dialog open={showRecordToDebitAlert} onOpenChange={setShowRecordToDebitAlert}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <AlertCircle className="size-5 text-amber-500" />
              <span>Convert to Active Expense</span>
            </DialogTitle>
          </DialogHeader>

          <DialogBody className="py-4 space-y-2">
            <p className="text-xs sm:text-sm text-foreground font-medium">
              Converting this record will deduct <strong className="tabular-nums font-bold text-foreground">{formatCurrency(totalAmount)}</strong> from {selectedAccountObj?.name || 'selected account'}.
            </p>
            <p className="text-xs text-muted-foreground">
              Your account balance will be updated to reflect this expense.
            </p>
          </DialogBody>

          <DialogFooter className="flex flex-row items-center justify-end gap-2 sm:flex-row sm:justify-end sm:space-x-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowRecordToDebitAlert(false)}
              className="text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>

            <Button
              type="button"
              onClick={() => {
                setShowRecordToDebitAlert(false);
                performSave(false);
              }}
              className="text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer shadow-xs"
            >
              Deduct & Save Expense
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation AlertDialog */}
      <Dialog open={showDeleteAlert} onOpenChange={setShowDeleteAlert}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Trash2 className="size-5 text-destructive" />
              <span>
                {editingTransaction?.mutationType === 'RECORD_ONLY'
                  ? 'Delete Record Only Transaction'
                  : 'Delete Transaction'}
              </span>
            </DialogTitle>
          </DialogHeader>

          <DialogBody className="py-4 space-y-2">
            <p className="text-sm text-foreground font-medium">
              Are you sure you want to delete this transaction ({editingTransaction?.label})?
            </p>
            {editingTransaction?.mutationType === 'RECORD_ONLY' ? (
              <p className="text-xs text-muted-foreground">
                This transaction is currently set to Record Only. You can delete it without touching balance, or update balance by deducting {formatCurrency(editingTransaction?.amount || 0)}.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                You can delete it without touching balance, or revert the deducted amount ({formatCurrency(editingTransaction?.amount || 0)}) back to your balance.
              </p>
            )}
          </DialogBody>

          <DialogFooter className="flex flex-row items-center justify-end gap-2 sm:flex-row sm:justify-end sm:space-x-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowDeleteAlert(false)}
              className="text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handleJustDelete}
              className="text-xs font-medium border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive cursor-pointer"
            >
              Just Delete
            </Button>

            <Button
              type="button"
              variant="destructive"
              autoFocus
              onClick={handleDeleteAndRevert}
              className="text-xs font-semibold cursor-pointer shadow-xs"
            >
              {editingTransaction?.mutationType === 'RECORD_ONLY'
                ? 'Update Balance & Delete'
                : 'Delete & Revert'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SplitDistributionSheet
        isOpen={isSplitSheetOpen}
        onClose={() => setIsSplitSheetOpen(false)}
        totalAmount={totalAmount}
        label={parsedList[0]?.label || ''}
        accounts={accounts}
        primaryAccountId={selectedAccountId || accounts.find((a) => a.isDefault)?.id || accounts[0]?.id || ''}
        initialSplits={splits || undefined}
        onConfirm={(confirmedSplits) => {
          setSplits(confirmedSplits);
          setIsSplitSheetOpen(false);
        }}
      />
    </>
  );
};
