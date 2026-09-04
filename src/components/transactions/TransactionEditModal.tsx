import React, { useState, useEffect } from 'react';
import { Check, Calculator, Trash2, AlertCircle } from 'lucide-react';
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
import { Field, FieldLabel } from '../ui/field';
import { Switch } from '../ui/switch';
import { evaluateExpression } from '../../parser/evaluator';
import { buildMutationIntent } from '../../parser/intentMapper';
import { AccountCombobox } from '../accounts/AccountCombobox';
import { DatePicker } from '../ui/date-picker';
import { TransactionRepository } from '../../db/TransactionRepository';
import type { Account, Transaction, MutationType } from '../../types';
import { formatCurrency } from '../../lib/utils';

interface TransactionEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  accounts: Account[];
  editingTransaction?: Transaction | null;
  onSaved: (result: { type: 'saved' | 'updated' | 'deleted' }) => void;
}

export const TransactionEditModal: React.FC<TransactionEditModalProps> = ({
  isOpen,
  onClose,
  accounts,
  editingTransaction,
  onSaved,
}) => {
  const [rawInput, setRawInput] = useState('');
  const [mutationType, setMutationType] = useState<MutationType>('DEBIT');
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [timestamp, setTimestamp] = useState<number>(Date.now());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDeleteAlert, setShowDeleteAlert] = useState(false);

  const parsed = evaluateExpression(rawInput);

  useEffect(() => {
    if (editingTransaction) {
      if (editingTransaction.mutationType === 'TRANSFER' || editingTransaction.mutationType === 'CREDIT') {
        onClose();
        return;
      }
      const initialInput = editingTransaction.rawExpression
        ? `${editingTransaction.rawExpression} ${editingTransaction.label}`
        : `${editingTransaction.amount} ${editingTransaction.label}`;

      setMutationType(editingTransaction.mutationType === 'RECORD_ONLY' ? 'RECORD_ONLY' : 'DEBIT');
      setSelectedAccountId(editingTransaction.accountId);
      setTimestamp(editingTransaction.timestamp);
      setRawInput(initialInput);
    } else {
      setMutationType('DEBIT');
      setSelectedAccountId(accounts.find((a) => a.isDefault)?.id || accounts[0]?.id || null);
      setTimestamp(Date.now());
      setRawInput('');
    }
    setShowDeleteAlert(false);
  }, [editingTransaction, isOpen, accounts]);

  useEffect(() => {
    if (parsed.accountTag && accounts.length > 0) {
      const intent = buildMutationIntent(parsed, accounts, mutationType);
      if (intent.accountId) {
        setSelectedAccountId(intent.accountId);
      }
    }
  }, [parsed.accountTag, accounts, mutationType]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((parsed.amount <= 0 && !editingTransaction) || !parsed.hasValidLabel) return;

    setIsSubmitting(true);
    try {
      if (editingTransaction) {
        const targetIds = editingTransaction.metadata?.originalIds || editingTransaction.id;
        await TransactionRepository.softDelete(targetIds);
      }

      await TransactionRepository.addTransaction({
        userId: 'local-user',
        accountId: mutationType === 'RECORD_ONLY' ? (selectedAccountId || null) : selectedAccountId,
        amount: parsed.amount,
        rawExpression: parsed.rawExpression,
        label: parsed.label || 'Expense',
        mutationType,
        timestamp,
        metadata: parsed.accountTag ? { tagAccountName: parsed.accountTag } : undefined,
      });

      onSaved({ type: editingTransaction ? 'updated' : 'saved' });
      onClose();
    } catch (err) {
      console.error('Failed to save transaction:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteAndRevert = async () => {
    if (!editingTransaction) return;
    const targetIds = editingTransaction.metadata?.originalIds || editingTransaction.id;
    await TransactionRepository.softDeleteAndRevertBalance(targetIds);
    setShowDeleteAlert(false);
    onSaved({ type: 'deleted' });
    onClose();
  };

  const handleJustDelete = async () => {
    if (!editingTransaction) return;
    const targetIds = editingTransaction.metadata?.originalIds || editingTransaction.id;
    await TransactionRepository.softDelete(targetIds);
    setShowDeleteAlert(false);
    onSaved({ type: 'deleted' });
    onClose();
  };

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
            <DialogBody>
              <div className="space-y-1.5">
                <Label htmlFor="tx-input" className="text-xs font-semibold">Expression</Label>
                <div>
                  <Input
                    id="tx-input"
                    type="text"
                    required
                    autoFocus
                    placeholder="e.g. 20*3 + 15 Chai @Cash"
                    value={rawInput}
                    onChange={(e) => setRawInput(e.target.value)}
                    className="relative z-10 h-11"
                  />

                  {rawInput.trim().length > 0 && (
                    <div className="relative z-0 -mt-2.5 pt-4.5 pb-2.5 px-3.5 rounded-b-xl bg-card border border-border/80 border-t-0 text-xs font-medium text-foreground shadow-2xs flex items-center gap-2 transition-all animate-in fade-in-50 slide-in-from-top-2 duration-200">
                      <Calculator className="size-3.5 text-primary shrink-0" />
                      <span>Evaluated:</span>
                      <span className="font-bold text-sm tabular-nums text-primary">
                        {formatCurrency(parsed.amount)}
                      </span>
                      {parsed.hasValidLabel ? (
                        <span className="text-muted-foreground ml-auto truncate max-w-[160px]">
                          Label: "{parsed.label}"
                        </span>
                      ) : (
                        <span className="text-destructive font-semibold ml-auto flex items-center gap-1">
                          <AlertCircle className="size-3.5 shrink-0" />
                          <span>Label required</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Target Balance</Label>
                <AccountCombobox
                  accounts={accounts}
                  selectedAccountId={selectedAccountId || undefined}
                  onSelectAccount={(id) => setSelectedAccountId(id)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <Field className="w-full">
                  <FieldLabel>Type</FieldLabel>
                  <div
                    className="flex h-11 w-full min-w-0 items-center justify-between rounded-xl border border-border/70 bg-secondary/70 px-3.5 transition-all hover:bg-secondary/90 hover:border-border cursor-pointer select-none"
                    onClick={() => setMutationType((prev) => (prev === 'RECORD_ONLY' ? 'DEBIT' : 'RECORD_ONLY'))}
                  >
                    <span className="text-sm font-medium text-foreground">Record Only</span>
                    <div onClick={(e) => e.stopPropagation()} className="shrink-0 ml-2">
                      <Switch
                        checked={mutationType === 'RECORD_ONLY'}
                        onCheckedChange={(checked) => setMutationType(checked ? 'RECORD_ONLY' : 'DEBIT')}
                      />
                    </div>
                  </div>
                </Field>

                <DatePicker
                  timestamp={timestamp}
                  onChange={(newTs) => setTimestamp(newTs)}
                />
              </div>
            </DialogBody>

            {/* Sticky Dialog Footer with Bottom-Left Delete Transaction Button */}
            <DialogFooter className="flex items-center justify-between sm:justify-between">
              {editingTransaction ? (
                <button
                  type="button"
                  onClick={() => setShowDeleteAlert(true)}
                  className="text-xs text-muted-foreground hover:text-destructive flex items-center gap-1.5 font-medium transition-colors cursor-pointer px-2 py-1.5 rounded-lg hover:bg-destructive/10"
                >
                  <Trash2 className="size-4" />
                  <span>Delete Transaction</span>
                </button>
              ) : (
                <div />
              )}
              <div className="flex items-center gap-2.5">
                <Button type="button" variant="outline" onClick={onClose}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting || (rawInput.trim().length > 0 && !parsed.hasValidLabel)} className="gap-2">
                  <Check className="size-4" />
                  <span>{editingTransaction ? 'Update Expense' : 'Save Expense'}</span>
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation AlertDialog */}
      <Dialog open={showDeleteAlert} onOpenChange={setShowDeleteAlert}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Trash2 className="size-5 text-destructive" />
              <span>Delete Transaction</span>
            </DialogTitle>
          </DialogHeader>

          <DialogBody className="py-4">
            <p className="text-sm text-muted-foreground">
              Are you sure you want to delete this transaction?
            </p>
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
              Delete & Revert
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
