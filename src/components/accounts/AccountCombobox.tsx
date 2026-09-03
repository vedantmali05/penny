import React from 'react';
import { Banknote, Landmark, Wallet, PiggyBank, Ban } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { formatCurrency } from '../../lib/utils';
import type { Account, AccountPresetType } from '../../types';

interface AccountComboboxProps {
  accounts: Account[];
  selectedAccountId?: string | null;
  onSelectAccount: (accountId: string | null) => void;
  placeholder?: string;
  className?: string;
  allowNoneOption?: boolean;
  noneOptionLabel?: string;
}

export const AccountCombobox: React.FC<AccountComboboxProps> = ({
  accounts,
  selectedAccountId,
  onSelectAccount,
  placeholder = 'Select target account...',
  className,
  allowNoneOption = false,
  noneOptionLabel = "Don't deduct",
}) => {
  const getAccountIcon = (type?: AccountPresetType) => {
    switch (type) {
      case 'CASH':
        return <Banknote className="size-4 text-primary shrink-0" />;
      case 'BANK':
        return <Landmark className="size-4 text-primary shrink-0" />;
      case 'UPI_WALLET':
        return <Wallet className="size-4 text-primary shrink-0" />;
      case 'CUSTOM':
      default:
        return <PiggyBank className="size-4 text-primary shrink-0" />;
    }
  };

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId);
  const isNoneSelected = selectedAccountId === 'none' || (!selectedAccountId && allowNoneOption);

  return (
    <Select
      value={isNoneSelected ? 'none' : selectedAccountId || ''}
      onValueChange={(val: string | null) => onSelectAccount(val === 'none' ? null : val)}
    >
      <SelectTrigger className={className}>
        <SelectValue placeholder={placeholder}>
          {isNoneSelected ? (
            <div className="flex items-center gap-2 text-muted-foreground font-medium">
              <Ban className="size-4 shrink-0 text-muted-foreground/70" />
              <span>{noneOptionLabel}</span>
            </div>
          ) : selectedAccount ? (
            <div className="flex items-center gap-2.5 min-w-0 pr-2">
              <div className="p-1 rounded-md bg-muted shrink-0">
                {getAccountIcon(selectedAccount.type)}
              </div>
              <span className="truncate font-semibold">{selectedAccount.name}</span>
              <span className="tabular-nums text-[11px] text-muted-foreground ml-auto pr-2">
                {formatCurrency(selectedAccount.currentBalance)}
              </span>
            </div>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
        </SelectValue>
      </SelectTrigger>

      <SelectContent align="start" className="w-[var(--anchor-width)]">
        {allowNoneOption && (
          <>
            <SelectItem value="none">
              <div className="flex items-center gap-2 text-muted-foreground font-medium py-0.5">
                <Ban className="size-4 shrink-0 text-muted-foreground/70" />
                <span>{noneOptionLabel}</span>
              </div>
            </SelectItem>
            <div className="my-1 border-t border-border/50" />
          </>
        )}

        {accounts.map((acc) => (
          <SelectItem key={acc.id} value={acc.id}>
            <div className="flex items-center justify-between w-full gap-3 min-w-0 pr-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="p-1 rounded-md bg-muted shrink-0">
                  {getAccountIcon(acc.type)}
                </div>
                <span className="truncate font-medium">{acc.name}</span>
              </div>
              <span className="tabular-nums text-muted-foreground text-xs shrink-0 ml-auto pr-2">
                {formatCurrency(acc.currentBalance)}
              </span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
