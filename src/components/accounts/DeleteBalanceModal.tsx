import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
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
import { RadioGroup, RadioGroupItem } from '../ui/radio-group';
import { AccountCombobox } from './AccountCombobox';
import { BalanceBeforeAfterCard } from './BalanceBeforeAfterCard';
import { AccountRepository } from '../../db/AccountRepository';
import { formatCurrency, cn } from '../../lib/utils';
import type { Account } from '../../types';

interface DeleteBalanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  account: Account | null;
  allAccounts: Account[];
  onDeleted: (message: string) => void;
}

export const DeleteBalanceModal: React.FC<DeleteBalanceModalProps> = ({
  isOpen,
  onClose,
  account,
  allAccounts,
  onDeleted,
}) => {
  if (!account) return null;

  const targetAccounts = allAccounts.filter((a) => a.id !== account.id);
  const [deleteOption, setDeleteOption] = useState<'reallocate' | 'delete_only'>(
    targetAccounts.length > 0 ? 'reallocate' : 'delete_only'
  );
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(
    targetAccounts[0]?.id || null
  );

  const selectedTargetAccount = allAccounts.find((a) => a.id === selectedTargetId);
  const transferAmount = account.currentBalance;

  const handleDelete = async () => {
    if (deleteOption === 'reallocate' && selectedTargetId) {
      await AccountRepository.deleteAccountWithReallocation(account.id, selectedTargetId);
      onDeleted(`Balance deleted. ${formatCurrency(transferAmount)} reallocated to ${selectedTargetAccount?.name}`);
    } else {
      await AccountRepository.softDelete(account.id);
      onDeleted(`Balance "${account.name}" deleted`);
    }
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <Trash2 className="size-5 text-destructive" />
            <span>Delete Balance ({account.name})</span>
          </DialogTitle>
        </DialogHeader>

        <DialogBody className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Current balance: <strong className="text-foreground">{formatCurrency(account.currentBalance)}</strong>
          </p>

          <RadioGroup
            value={deleteOption}
            onValueChange={(val) => setDeleteOption(val as 'reallocate' | 'delete_only')}
            className="grid gap-3"
          >
            {targetAccounts.length > 0 && (
              <label
                htmlFor="radio-reallocate"
                className={cn(
                  'flex flex-col gap-2 rounded-2xl border p-3.5 shadow-2xs transition-all cursor-pointer',
                  deleteOption === 'reallocate'
                    ? 'border-primary bg-accent/30 ring-1 ring-primary/20'
                    : 'border-border/80 bg-card hover:bg-muted/30'
                )}
              >
                <div className="flex items-center gap-3">
                  <RadioGroupItem value="reallocate" id="radio-reallocate" />
                  <span className="font-semibold text-xs text-foreground">
                    Reallocate balance before deletion (Recommended)
                  </span>
                </div>
                <p className="text-xs text-muted-foreground pl-7">
                  Transfer {formatCurrency(transferAmount)} to another account before deleting this account.
                </p>
              </label>
            )}

            <label
              htmlFor="radio-delete-only"
              className={cn(
                'flex flex-col gap-2 rounded-2xl border p-3.5 shadow-2xs transition-all cursor-pointer',
                deleteOption === 'delete_only'
                  ? 'border-primary bg-accent/30 ring-1 ring-primary/20'
                  : 'border-border/80 bg-card hover:bg-muted/30'
              )}
            >
              <div className="flex items-center gap-3">
                <RadioGroupItem value="delete_only" id="radio-delete-only" />
                <span className="font-semibold text-xs text-foreground">Delete balance directly</span>
              </div>
              <p className="text-xs text-muted-foreground pl-7">
                Soft-delete this account without reallocating remaining balance.
              </p>
            </label>
          </RadioGroup>

          {/* Reallocation Target Selector + Before/After Card */}
          {deleteOption === 'reallocate' && targetAccounts.length > 0 && (
            <div className="pt-2 space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Select Destination Balance</Label>
                <AccountCombobox
                  accounts={targetAccounts}
                  selectedAccountId={selectedTargetId || undefined}
                  onSelectAccount={(id) => setSelectedTargetId(id)}
                  placeholder="Select destination balance..."
                />
              </div>

              {selectedTargetAccount && (
                <BalanceBeforeAfterCard
                  account={selectedTargetAccount}
                  delta={transferAmount}
                />
              )}
            </div>
          )}
        </DialogBody>

        <DialogFooter className="flex items-center justify-between sm:justify-between pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>

          <Button
            type="button"
            variant="destructive"
            onClick={handleDelete}
            disabled={deleteOption === 'reallocate' && !selectedTargetId}
            className="gap-2 font-bold cursor-pointer"
          >
            <Trash2 className="size-4" />
            <span>Confirm Delete</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const DeleteAccountModal = DeleteBalanceModal;
