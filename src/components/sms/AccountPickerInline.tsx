import React from 'react';
import { AccountCombobox } from '../accounts/AccountCombobox';
import type { Account } from '../../types';

interface AccountPickerInlineProps {
  accounts: Account[];
  selectedAccountId?: string;
  onSelect: (accountId: string) => void;
}

export const AccountPickerInline: React.FC<AccountPickerInlineProps> = ({
  accounts,
  selectedAccountId,
  onSelect,
}) => {
  return (
    <div className="pt-2.5 border-t border-border/40">
      <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 mb-1.5">
        Select matching account (remembered for future SMS)
      </p>
      <AccountCombobox
        accounts={accounts}
        selectedAccountId={selectedAccountId ?? null}
        onSelectAccount={(id) => {
          if (id) onSelect(id);
        }}
        placeholder="Choose account..."
      />
    </div>
  );
};
