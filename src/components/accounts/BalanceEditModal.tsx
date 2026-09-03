import React, { useState, useEffect } from 'react';
import { Check, Landmark, Banknote, Wallet, PiggyBank, ArrowLeftRight, ArrowDownLeft, Trash2 } from 'lucide-react';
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
import { Switch } from '../ui/switch';
import { Label } from '../ui/label';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '../ui/select';
import { AccountRepository } from '../../db/AccountRepository';
import { TransferMoneyModal } from './TransferMoneyModal';
import { CreditBalanceModal } from './CreditBalanceModal';
import { DeleteAccountModal } from './DeleteAccountModal';
import type { Account, AccountPresetType } from '../../types';

interface BalanceEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingAccount?: Account | null;
  accounts?: Account[];
  onSaved: (message?: string) => void;
}

export const BalanceEditModal: React.FC<BalanceEditModalProps> = ({
  isOpen,
  onClose,
  editingAccount,
  accounts = [],
  onSaved,
}) => {
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountPresetType>('CASH');
  const [balance, setBalance] = useState('');
  const [isDefault, setIsDefault] = useState(false);

  // Sub-modal states
  const [isCreditOpen, setIsCreditOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  useEffect(() => {
    if (editingAccount) {
      setName(editingAccount.name);
      setType(editingAccount.type);
      setBalance(editingAccount.currentBalance.toString());
      setIsDefault(editingAccount.isDefault);
    } else {
      setName('');
      setType('CASH');
      setBalance('');
      setIsDefault(false);
    }
  }, [editingAccount, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numBalance = parseFloat(balance) || 0;

    if (editingAccount) {
      await AccountRepository.setBalance(editingAccount.id, numBalance);
      if (name !== editingAccount.name || type !== editingAccount.type || isDefault !== editingAccount.isDefault) {
        const accs = await AccountRepository.getAccounts();
        const target = accs.find((a) => a.id === editingAccount.id);
        if (target) {
          target.name = name;
          target.type = type;
          target.isDefault = isDefault;
        }
      }
    } else {
      await AccountRepository.createAccount({
        userId: 'local-user',
        name: name || 'New Balance',
        type,
        currentBalance: numBalance,
        isDefault,
      });
    }

    onSaved(editingAccount ? 'Balance updated' : 'Balance created');
    onClose();
  };

  const presets: { type: AccountPresetType; label: string; icon: React.ReactNode }[] = [
    { type: 'CASH', label: 'Cash', icon: <Banknote className="size-4" /> },
    { type: 'BANK', label: 'Bank Account', icon: <Landmark className="size-4" /> },
    { type: 'UPI_WALLET', label: 'UPI / Wallet', icon: <Wallet className="size-4" /> },
    { type: 'CUSTOM', label: 'Other', icon: <PiggyBank className="size-4" /> },
  ];

  const selectedPreset = presets.find((p) => p.type === type) || presets[0];
  const hasMultipleAccounts = accounts.length > 1;

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingAccount ? 'Edit Balance' : 'Add New Balance'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
            <DialogBody>
              {/* Field 1: Balance Name */}
              <div className="space-y-1.5">
                <Label htmlFor="acc-name" className="text-xs font-semibold">
                  Balance Name
                </Label>
                <Input
                  id="acc-name"
                  type="text"
                  required
                  placeholder="e.g. HDFC Bank, Cash, PhonePe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-11 rounded-xl text-xs sm:text-sm font-semibold px-3.5"
                />
              </div>

              {/* Field 2: Balance Type Dropdown */}
              <div className="space-y-1.5">
                <Label htmlFor="acc-type" className="text-xs font-semibold">
                  Balance Type
                </Label>
                <Select value={type} onValueChange={(val: string | null) => val && setType(val as AccountPresetType)}>
                  <SelectTrigger id="acc-type">
                    <SelectValue placeholder="Select balance type...">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="p-1 rounded-md bg-muted shrink-0 text-muted-foreground">
                          {selectedPreset.icon}
                        </div>
                        <span className="font-semibold">{selectedPreset.label}</span>
                      </div>
                    </SelectValue>
                  </SelectTrigger>

                  <SelectContent align="start" className="w-[var(--anchor-width)]">
                    {presets.map((p) => (
                      <SelectItem key={p.type} value={p.type}>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="p-1 rounded-md bg-muted shrink-0 text-muted-foreground">
                            {p.icon}
                          </div>
                          <span className="font-medium">{p.label}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Absolute Balance Input */}
              <div className="space-y-1.5">
                <Label htmlFor="acc-balance" className="text-xs font-semibold">
                  {editingAccount ? 'Set Absolute Balance (Ground Truth)' : 'Initial Balance'}
                </Label>
                <div className="relative flex items-center">
                  <span className="absolute left-3.5 text-muted-foreground font-bold select-none text-base sm:text-lg pointer-events-none">
                    ₹
                  </span>
                  <Input
                    id="acc-balance"
                    type="number"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={balance}
                    onChange={(e) => setBalance(e.target.value)}
                    className="pl-9 pr-4 text-right font-bold tabular-nums text-lg sm:text-xl h-11 rounded-xl"
                  />
                </div>

                {/* Compact Row: Default Account Switch (Left) + Credit & Transfer Buttons (Right) */}
                <div className="flex items-center justify-between gap-3 pt-3">
                  <label className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-foreground cursor-pointer select-none">
                    <Switch
                      checked={isDefault}
                      onCheckedChange={(checked) => setIsDefault(checked)}
                    />
                    <span>Default Balance</span>
                  </label>

                  {editingAccount && (
                    <div className="flex items-center gap-2.5">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsCreditOpen(true)}
                        className="h-10 px-4 sm:px-5 gap-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs sm:text-sm font-bold transition-all cursor-pointer border-emerald-500/35 hover:border-emerald-500/60 shadow-2xs hover:shadow-xs active:scale-95"
                      >
                        <ArrowDownLeft className="size-4 text-emerald-600 dark:text-emerald-400 stroke-[2.25]" />
                        <span>Credit</span>
                      </Button>

                      {hasMultipleAccounts && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setIsTransferOpen(true)}
                          className="h-10 px-4 sm:px-5 gap-2 rounded-xl bg-secondary/70 hover:bg-secondary/90 text-foreground text-xs sm:text-sm font-bold transition-all cursor-pointer border border-border/70 hover:border-blue-500/40 shadow-2xs hover:shadow-xs active:scale-95"
                        >
                          <ArrowLeftRight className="size-4 text-blue-500 stroke-[2.25]" />
                          <span>Transfer</span>
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </DialogBody>

            {/* Sticky Footer with Delete Balance trigger */}
            <DialogFooter className="flex items-center justify-between sm:justify-between pt-4">
              {editingAccount ? (
                <button
                  type="button"
                  onClick={() => setIsDeleteOpen(true)}
                  className="text-xs text-muted-foreground hover:text-destructive flex items-center gap-1.5 font-medium transition-colors cursor-pointer px-2 py-1.5 rounded-lg hover:bg-destructive/10"
                >
                  <Trash2 className="size-4" />
                  <span>Delete Balance</span>
                </button>
              ) : (
                <div />
              )}
              <div className="flex items-center gap-2.5">
                <Button type="button" variant="outline" onClick={onClose} className="h-10 px-4 text-sm font-semibold">
                  Cancel
                </Button>
                <Button type="submit" className="h-10 px-5 text-sm font-bold gap-2 shadow-sm">
                  <Check className="size-4" />
                  <span>Save Balance</span>
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Credit Balance Modal */}
      {editingAccount && (
        <CreditBalanceModal
          isOpen={isCreditOpen}
          onClose={() => setIsCreditOpen(false)}
          account={editingAccount}
          onCredited={(msg) => {
            onSaved(msg);
            onClose();
          }}
        />
      )}

      {/* Transfer Funds Modal */}
      {editingAccount && (
        <TransferMoneyModal
          isOpen={isTransferOpen}
          onClose={() => setIsTransferOpen(false)}
          sourceAccount={editingAccount}
          accounts={accounts}
          onTransferred={(msg) => {
            onSaved(msg);
            onClose();
          }}
        />
      )}

      {/* Delete Account Modal */}
      {editingAccount && (
        <DeleteAccountModal
          isOpen={isDeleteOpen}
          onClose={() => setIsDeleteOpen(false)}
          account={editingAccount}
          allAccounts={accounts}
          onDeleted={(msg) => {
            onSaved(msg);
            onClose();
          }}
        />
      )}
    </>
  );
};