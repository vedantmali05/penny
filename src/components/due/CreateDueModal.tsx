import React, { useState, useEffect } from 'react';
import { Check, ArrowUpDown, Calculator, AlertCircle, HeartHandshake, Trash2, CheckCircle2, User } from 'lucide-react';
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
import { RadioGroup, RadioGroupItem } from '../ui/radio-group';
import { AccountCombobox } from '../accounts/AccountCombobox';
import { DueRepository } from '../../db/DueRepository';
import { evaluateExpression } from '../../parser/evaluator';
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
}

export const CreateDueModal: React.FC<CreateDueModalProps> = ({
  isOpen,
  onClose,
  accounts,
  editingDebt,
  onSaved,
  onDelete,
  onResolveFirst,
}) => {
  const defaultAcc = accounts.find((a) => a.isDefault) || accounts[0];
  const [rawInput, setRawInput] = useState('');
  const [direction, setDirection] = useState<DueDirection>('OWED_BY_CONTACT');
  const [personName, setPersonName] = useState<string>('');
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(defaultAcc?.id || null);
  const [balanceDeductible, setBalanceDeductible] = useState<boolean>(true);

  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [deleteOption, setDeleteOption] = useState<'resolve' | 'delete_directly'>('resolve');

  useEffect(() => {
    if (editingDebt) {
      setRawInput(editingDebt.rawExpression || (editingDebt.label ? `${editingDebt.amount} ${editingDebt.label}` : `${editingDebt.amount}`));
      setDirection(editingDebt.direction);
      setPersonName(editingDebt.personName || '');
      setBalanceDeductible(editingDebt.balanceDeductible);
      setSelectedAccountId(editingDebt.settlementAccountId || defaultAcc?.id || null);
    } else {
      setRawInput('');
      setDirection('OWED_BY_CONTACT');
      setPersonName('');
      setBalanceDeductible(true);
      setSelectedAccountId(defaultAcc?.id || null);
    }
    setDeleteOption('resolve');
  }, [editingDebt, isOpen, defaultAcc]);

  const parsed = evaluateExpression(rawInput);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalPersonName = personName.trim() || 'Contact';

    if (parsed.amount <= 0 && !editingDebt) return;

    if (editingDebt) {
      await DueRepository.updateDebt(editingDebt.id, {
        personName: finalPersonName,
        label: parsed.label || editingDebt.label,
        amount: parsed.amount > 0 ? parsed.amount : editingDebt.amount,
        remainingAmount: parsed.amount > 0 ? parsed.amount : editingDebt.remainingAmount,
        direction,
        balanceDeductible,
        rawExpression: parsed.rawExpression || rawInput,
        settlementAccountId: balanceDeductible ? (selectedAccountId || undefined) : undefined,
      });
      onSaved('Due record updated 👍');
    } else {
      await DueRepository.createDebt(
        {
          userId: 'local-user',
          personName: finalPersonName,
          label: parsed.label || 'Due',
          amount: parsed.amount,
          remainingAmount: parsed.amount,
          direction,
          balanceDeductible,
          status: 'UNSETTLED',
          rawExpression: parsed.rawExpression,
          settlementAccountId: balanceDeductible ? (selectedAccountId || undefined) : undefined,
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
      className={`flex items-center gap-2 h-11 px-3.5 pr-16 border-b border-border/60 bg-secondary/70 hover:bg-secondary/90 transition-all ${
        isTop ? 'rounded-t-2xl' : ''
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

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <HeartHandshake className="size-5 text-primary shrink-0" />
              <span>{editingDebt ? 'Edit Due' : 'Add Due'}</span>
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
            <DialogBody className="space-y-4">
              {/* 1. Merged Reason and Amount (Expression input with attached live evaluator) */}
              <div className="space-y-1.5">
                <Label htmlFor="due-expression" className="text-xs font-semibold">Expression</Label>
                <div>
                  <Input
                    id="due-expression"
                    type="text"
                    required
                    autoFocus
                    placeholder="e.g. 250 Dinner Split or 1200+300 Cab"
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

              {/* 2. Due Direction Stacked Card */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Due Direction & Contact</Label>
                <div className="relative rounded-2xl border border-border/80 bg-card overflow-visible shadow-2xs">
                  {/* Floating Toggle Button centered on seam with default stroke weight ArrowUpDown */}
                  <button
                    type="button"
                    onClick={toggleDirection}
                    className="absolute right-4 top-[44px] -translate-y-1/2 z-20 size-9 rounded-full border border-border bg-background shadow-md flex items-center justify-center hover:bg-muted hover:scale-110 active:scale-95 transition-all cursor-pointer"
                    title="Switch positions"
                  >
                    <ArrowUpDown className="size-4 text-foreground" />
                  </button>

                  {/* Swappable Rows based on direction */}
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

                  {/* Bottom Row: Narrative Summary Bar */}
                  <div className="flex items-center justify-center px-4 py-2.5 rounded-b-2xl bg-card text-xs text-center">
                    {isReceive ? (
                      <p className="text-muted-foreground text-xs">
                        You will{' '}
                        <strong className="text-emerald-600 dark:text-emerald-400 font-bold">
                          receive from
                        </strong>{' '}
                        <span className="text-foreground font-medium">{personName.trim() || 'Contact'}</span>
                      </p>
                    ) : (
                      <p className="text-muted-foreground text-xs">
                        You will{' '}
                        <strong className="text-rose-600 dark:text-rose-400 font-bold">
                          pay to
                        </strong>{' '}
                        <span className="text-foreground font-medium">{personName.trim() || 'Contact'}</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* 3. Direct Liquid Balance Selector with "Don't deduct / Don't credit" option */}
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
            </DialogBody>

            {/* Sticky Footer */}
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
                  disabled={!personName.trim() || (rawInput.trim().length > 0 && !parsed.hasValidLabel) || (parsed.amount <= 0 && !editingDebt)}
                  className="gap-2"
                >
                  <Check className="size-4" />
                  <span>{editingDebt ? 'Save Changes' : 'Add Due'}</span>
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Account-Style Confirmation Modal */}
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
                {/* Option 1: Resolve first */}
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

                {/* Option 2: Delete directly */}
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
