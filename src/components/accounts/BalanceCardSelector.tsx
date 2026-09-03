import React from 'react';
import { BalanceCard } from './BalanceCard';
import type { Account } from '../../types';

interface BalanceCardSelectorProps {
  accounts: Account[];
  selectedAccountId: string | null;
  onSelect: (accountId: string) => void;
}

export const BalanceCardSelector: React.FC<BalanceCardSelectorProps> = ({
  accounts,
  selectedAccountId,
  onSelect,
}) => {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
        Target Account
      </label>
      <div className="grid grid-cols-2 gap-2">
        {accounts.map((acc) => (
          <BalanceCard
            key={acc.id}
            amount={acc.currentBalance}
            label={acc.name}
            type={acc.type}
            variant="Compact"
            selectable={true}
            isSelected={selectedAccountId === acc.id}
            onSelect={() => onSelect(acc.id)}
          />
        ))}
      </div>
    </div>
  );
};
