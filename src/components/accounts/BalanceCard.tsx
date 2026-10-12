import React from 'react';
import { Banknote, Landmark, Wallet, PiggyBank, Check } from 'lucide-react';
import { cn, formatCurrency } from '../../lib/utils';
import { Card } from '../ui/card';
import { Badge } from '../ui/badge';
import type { AccountPresetType } from '../../types';

interface BalanceCardProps {
  amount: number;
  label: string;
  type?: AccountPresetType;
  variant?: 'Card' | 'Row' | 'Compact';
  selectable?: boolean;
  isSelected?: boolean;
  isDefault?: boolean;
  onSelect?: () => void;
  className?: string;
}

export const BalanceCard: React.FC<BalanceCardProps> = ({
  amount,
  label,
  type = 'CUSTOM',
  variant = 'Card',
  selectable = false,
  isSelected = false,
  isDefault = false,
  onSelect,
  className,
}) => {
  const getIcon = () => {
    switch (type) {
      case 'CASH':
        return <Banknote className="w-4 h-4" />;
      case 'BANK':
        return <Landmark className="w-4 h-4" />;
      case 'UPI_WALLET':
        return <Wallet className="w-4 h-4" />;
      case 'CUSTOM':
      default:
        return <PiggyBank className="w-4 h-4" />;
    }
  };

  if (variant === 'Compact') {
    return (
      <button
        type="button"
        onClick={onSelect}
        className={cn(
          'flex items-center gap-2.5 px-3 py-2.5 rounded-2xl border text-xs font-medium transition-all text-left active:scale-[0.98]',
          isSelected
            ? 'bg-primary text-primary-foreground border-primary shadow-xs'
            : 'bg-card text-foreground border-border/70 hover:bg-muted/60',
          className
        )}
      >
        <span className="p-1.5 rounded-xl bg-muted/60 text-muted-foreground">{getIcon()}</span>
        <div className="flex-1 min-w-0">
          <p className="truncate font-semibold text-xs">{label}</p>
          <p className="opacity-80 tabular-nums font-bold text-xs">{formatCurrency(amount)}</p>
        </div>
        {selectable && isSelected && <Check className="w-4 h-4 shrink-0 text-primary-foreground" />}
      </button>
    );
  }

  if (variant === 'Row') {
    return (
      <Card
        onClick={onSelect}
        className={cn(
          'flex flex-row items-center justify-between p-4 cursor-pointer hover:shadow-sm hover:border-primary/40',
          className
        )}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="p-3 rounded-2xl bg-muted/80 text-foreground shrink-0">{getIcon()}</div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <h4 className="font-semibold text-sm truncate">{label}</h4>
              {isDefault && <Badge variant="default" className="shrink-0">Default</Badge>}
            </div>
            <p className="text-xs text-muted-foreground capitalize mt-0.5">{type === 'CUSTOM' ? 'Other' : type.replace('_', ' ')}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="font-sans font-bold text-base tabular-nums">{formatCurrency(amount)}</p>
        </div>
      </Card>
    );
  }

  const formattedAmount = formatCurrency(amount);

  const getAmountFontSize = (text: string) => {
    const len = text.length;
    if (len <= 8) return 'text-3xl sm:text-4xl';
    if (len <= 11) return 'text-2xl sm:text-3xl';
    if (len <= 14) return 'text-xl sm:text-2xl';
    return 'text-lg sm:text-xl';
  };

  return (
    <Card
      onClick={onSelect}
      className={cn(
        'flex flex-col justify-between p-4 sm:p-4.5 min-w-[200px] w-64 h-28 sm:h-30 scroll-snap-item cursor-pointer hover:shadow-md transition-all hover:scale-[1.01] overflow-hidden min-w-0',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2 min-w-0 w-full">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span className="p-1.5 rounded-xl bg-muted text-foreground shrink-0">{getIcon()}</span>
          <span className="font-medium text-sm text-muted-foreground truncate min-w-0">
            {label}
          </span>
        </div>
        {isDefault && <Badge variant="default" className="shrink-0 text-[10px] px-2 py-0.5">Default</Badge>}
      </div>

      <div className="min-w-0 w-full text-right mt-auto">
        <p className={cn("font-extrabold font-sans tracking-tight tabular-nums truncate text-foreground leading-none", getAmountFontSize(formattedAmount))}>
          {formattedAmount}
        </p>
      </div>
    </Card>
  );
};
