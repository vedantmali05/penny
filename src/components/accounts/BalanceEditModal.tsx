import React, { useState, useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import {
  Check,
  Landmark,
  Banknote,
  Wallet,
  PiggyBank,
  ArrowLeftRight,
  ArrowDownLeft,
  Trash2,
  ChevronRight,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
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
import { getAuthUserId } from '../../lib/supabase';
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

interface BalanceFormData {
  name: string;
  type: AccountPresetType;
  balance: string;
  isDefault: boolean;
}

export const BalanceEditModal: React.FC<BalanceEditModalProps> = ({
  isOpen,
  onClose,
  editingAccount,
  accounts = [],
  onSaved,
}) => {
  // Sub-modal states
  const [isCreditOpen, setIsCreditOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDefaultState, setIsDefaultState] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    control,
    watch,
    setValue,
    formState: { isDirty },
  } = useForm<BalanceFormData>({
    defaultValues: {
      name: '',
      type: 'CASH',
      balance: '',
      isDefault: false,
    },
  });

  useEffect(() => {
    if (isOpen) {
      const defaultVal = editingAccount ? editingAccount.isDefault : false;
      setIsDefaultState(defaultVal);
      reset({
        name: editingAccount ? editingAccount.name : '',
        type: editingAccount ? editingAccount.type : 'CASH',
        balance: editingAccount ? editingAccount.currentBalance.toString() : '',
        isDefault: defaultVal,
      });
    }
  }, [
    editingAccount?.id,
    editingAccount?.currentBalance,
    editingAccount?.name,
    editingAccount?.type,
    editingAccount?.isDefault,
    isOpen,
    reset,
  ]);

  const selectedType = watch('type');

  const handleDefaultToggle = async (checked: boolean) => {
    setIsDefaultState(checked);
    setValue('isDefault', checked);
    if (editingAccount) {
      await AccountRepository.updateAccount(editingAccount.id, { isDefault: checked });
      onSaved(checked ? 'Set as default balance' : 'Removed as default balance');
    }
  };

  const onSubmit = async (data: BalanceFormData) => {
    const numBalance = parseFloat(data.balance) || 0;

    if (editingAccount) {
      await AccountRepository.setBalance(editingAccount.id, numBalance);
      if (
        data.name !== editingAccount.name ||
        data.type !== editingAccount.type
      ) {
        const accs = await AccountRepository.getAccounts();
        const target = accs.find((a) => a.id === editingAccount.id);
        if (target) {
          target.name = data.name;
          target.type = data.type;
        }
      }
    } else {
      await AccountRepository.createAccount({
        userId: getAuthUserId(),
        name: data.name || 'New Balance',
        type: data.type,
        currentBalance: numBalance,
        isDefault: isDefaultState,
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

  const selectedPreset = presets.find((p) => p.type === selectedType) || presets[0];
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

          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col flex-1 overflow-hidden">
            <DialogBody className="space-y-5 pb-6">
              {/* Field 1: Balance Name */}
              <div className="space-y-1.5">
                <Label htmlFor="acc-name" className="text-xs font-semibold">
                  Balance Name
                </Label>
                <Input
                  id="acc-name"
                  type="text"
                  placeholder="e.g. HDFC Bank, Cash, PhonePe"
                  {...register('name', { required: true })}
                  className="h-11 rounded-xl text-xs sm:text-sm font-semibold px-3.5"
                />
              </div>

              {/* Field 2: Balance Type Dropdown */}
              <div className="space-y-1.5">
                <Label htmlFor="acc-type" className="text-xs font-semibold">
                  Balance Type
                </Label>
                <Controller
                  name="type"
                  control={control}
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(val: string | null) => val && field.onChange(val as AccountPresetType)}
                    >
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
                  )}
                />
              </div>

              {/* Absolute Balance Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="acc-balance" className="text-xs font-semibold">
                    {editingAccount ? 'Set Absolute Balance' : 'Initial Balance'}
                  </Label>
                  {editingAccount && (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsCreditOpen(true)}
                        className="h-8 px-3 gap-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-bold transition-all cursor-pointer border-emerald-500/35 shadow-2xs active:scale-95"
                      >
                        <ArrowDownLeft className="size-3.5 text-emerald-600 dark:text-emerald-400 stroke-[2.25]" />
                        <span>Credit</span>
                      </Button>

                      {hasMultipleAccounts && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setIsTransferOpen(true)}
                          className="h-8 px-3 gap-1.5 rounded-lg bg-secondary/70 hover:bg-secondary/90 text-foreground text-xs font-bold transition-all cursor-pointer border border-border/70 shadow-2xs active:scale-95"
                        >
                          <ArrowLeftRight className="size-3.5 text-blue-500 stroke-[2.25]" />
                          <span>Transfer</span>
                        </Button>
                      )}
                    </div>
                  )}
                </div>
                <div className="relative flex items-center">
                  <span className="absolute left-3.5 text-muted-foreground font-bold select-none text-base sm:text-lg pointer-events-none">
                    ₹
                  </span>
                  <Input
                    id="acc-balance"
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    {...register('balance', { required: true })}
                    className="pl-9 pr-4 text-right font-bold tabular-nums text-lg sm:text-xl h-11 rounded-xl"
                  />
                </div>
              </div>

              {/* 1. Default Balance Row Tile (Independent action) */}
              <div className="flex items-center justify-between p-3.5 rounded-xl border border-border/70 bg-card">
                <div className="space-y-0.5 select-none">
                  <div className="text-xs sm:text-sm font-semibold text-foreground">
                    Default Balance
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Use as your primary balance for new transactions
                  </div>
                </div>
                <Switch
                  checked={isDefaultState}
                  onCheckedChange={handleDefaultToggle}
                />
              </div>

              {/* 2. Cancel + Save Changes Row */}
              <div className="flex items-center justify-between gap-3 pt-2">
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
                  disabled={!isDirty}
                  className="h-10 px-5 text-sm font-bold gap-2 shadow-sm rounded-xl cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Check className="size-4" />
                  <span>Save Balance</span>
                </Button>
              </div>

              {/* 3. Leaving space ... Delete Button Tile */}
              {editingAccount && (
                <div className="pt-6">
                  <button
                    type="button"
                    onClick={() => setIsDeleteOpen(true)}
                    className="w-full flex items-center justify-between p-3.5 rounded-xl border border-destructive/25 bg-destructive/5 hover:bg-destructive/10 text-destructive transition-all cursor-pointer group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-destructive/10 text-destructive shrink-0">
                        <Trash2 className="size-4" />
                      </div>
                      <div className="text-left">
                        <div className="text-xs sm:text-sm font-semibold text-destructive">Delete Balance</div>
                        <div className="text-[11px] text-destructive/70">Remove or reallocate this balance</div>
                      </div>
                    </div>
                    <ChevronRight className="size-4 text-destructive/70 group-hover:translate-x-0.5 transition-transform shrink-0" />
                  </button>
                </div>
              )}
            </DialogBody>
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