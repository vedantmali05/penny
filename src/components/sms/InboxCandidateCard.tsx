import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Pencil,
  X,
  Landmark,
  Banknote,
  Wallet,
  PiggyBank,
} from 'lucide-react';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { formatCurrency, formatTime, formatDate } from '../../lib/utils';
import type { Account, AccountPresetType } from '../../types';
import type { SmsCandidate, SmsEvent } from '../../sms/smsTypes';
import { AccountPickerInline } from './AccountPickerInline';

interface InboxCandidateCardProps {
  candidate: SmsCandidate;
  accounts: Account[];
  events?: SmsEvent[];
  onApprove: (candidate: SmsCandidate) => void;
  onEdit: (candidate: SmsCandidate) => void;
  onReject: (candidate: SmsCandidate) => void;
  onDismiss: (candidate: SmsCandidate) => void;
  onAssignAccount: (candidate: SmsCandidate, accountId: string) => void;
}

function getAccountIcon(type?: AccountPresetType) {
  switch (type) {
    case 'CASH':
      return <Banknote className="size-3 shrink-0" />;
    case 'BANK':
      return <Landmark className="size-3 shrink-0" />;
    case 'UPI_WALLET':
      return <Wallet className="size-3 shrink-0" />;
    default:
      return <PiggyBank className="size-3 shrink-0" />;
  }
}

export const InboxCandidateCard: React.FC<InboxCandidateCardProps> = ({
  candidate,
  accounts,
  events = [],
  onApprove,
  onEdit,
  onReject,
  onDismiss,
  onAssignAccount,
}) => {
  const [showEvents, setShowEvents] = useState(false);

  const isCredit = candidate.direction === 'CREDIT';
  const isFailed = candidate.state === 'FAILED';
  const isReversed = candidate.state === 'REVERSED';
  const isDismissed = candidate.state === 'DISMISSED' || candidate.state === 'DUPLICATE';
  const isApprovable = candidate.state === 'READY' && Boolean(candidate.accountId);
  const needsAccount = candidate.state === 'READY' && !candidate.accountId;

  const account = accounts.find((a) => a.id === candidate.accountId);
  const hasPossibleDup = candidate.flags.includes('possible_duplicate');
  const needsAttention = candidate.flags.includes('needs_attention');

  return (
    <div className="flex flex-col p-3.5 sm:p-4 rounded-2xl bg-muted/60 border border-border/40 space-y-3 transition-all">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`flex size-9 items-center justify-center rounded-lg border shrink-0 ${
              isFailed || isReversed
                ? 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400'
                : isCredit
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400'
            }`}
          >
            {isFailed || isReversed ? (
              <AlertTriangle className="size-4" />
            ) : isCredit ? (
              <ArrowDownLeft className="size-4" />
            ) : (
              <ArrowUpRight className="size-4" />
            )}
          </div>

          <div className="flex flex-col min-w-0">
            <h3 className="font-semibold text-sm text-foreground truncate leading-snug">
              {candidate.counterparty || (isCredit ? 'UPI Credit' : 'UPI Payment')}
            </h3>

            <div className="flex items-center flex-wrap gap-1.5 mt-1 text-xs text-muted-foreground">
              <span className="text-[11px] font-medium">
                {formatDate(candidate.occurredAt)} &middot; {formatTime(candidate.occurredAt)}
              </span>

              {account && (
                <Badge variant="pink" className="flex items-center gap-1">
                  {getAccountIcon(account.type)}
                  <span>{account.name.replace(/\s+Bank$/i, '').trim()}</span>
                </Badge>
              )}

              {candidate.accountSuffix && !account && (
                <Badge variant="outline" className="text-[10px]">
                  A/c {candidate.accountSuffix}
                </Badge>
              )}

              {isFailed && (
                <Badge variant="destructive" className="text-[10px]">
                  Failed
                </Badge>
              )}

              {isDismissed && (
                <Badge variant="secondary" className="text-[10px]">
                  {candidate.state === 'DUPLICATE' ? 'Duplicate' : 'Dismissed'}
                </Badge>
              )}

              {hasPossibleDup && (
                <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/25 text-[10px]">
                  Possible duplicate
                </Badge>
              )}

              {needsAttention && (
                <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/25 text-[10px]">
                  Refund / Reversal
                </Badge>
              )}
            </div>
          </div>
        </div>

        <div className="text-right shrink-0">
          <p
            className={`font-semibold text-sm sm:text-base tabular-nums ${
              isFailed
                ? 'text-muted-foreground line-through'
                : isCredit
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-foreground'
            }`}
          >
            {isCredit ? '+' : '-'}
            {formatCurrency(candidate.amount)}
          </p>
          {candidate.eventIds.length > 1 && (
            <button
              type="button"
              onClick={() => setShowEvents(!showEvents)}
              className="inline-flex items-center gap-0.5 text-[11px] text-muted-foreground hover:text-foreground mt-0.5 cursor-pointer"
            >
              <span>{candidate.eventIds.length} messages</span>
              {showEvents ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
            </button>
          )}
        </div>
      </div>

      {showEvents && events.length > 0 && (
        <div className="pt-2 border-t border-border/40 space-y-1">
          {events.map((ev) => (
            <div key={ev.id} className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span className="font-medium">
                {ev.sender} &middot; {ev.eventType}
              </span>
              <span className="tabular-nums">{formatTime(ev.receivedAt)}</span>
            </div>
          ))}
        </div>
      )}

      {needsAccount && (
        <AccountPickerInline
          accounts={accounts}
          selectedAccountId={candidate.accountId}
          onSelect={(accId) => onAssignAccount(candidate, accId)}
        />
      )}

      {(candidate.state === 'READY' || isReversed) && (
        <div className="flex items-center justify-end gap-2 pt-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onReject(candidate)}
            className="text-xs text-muted-foreground hover:text-destructive rounded-full h-8 px-3 cursor-pointer"
          >
            <X className="size-3.5 mr-1" />
            Not Expense
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onEdit(candidate)}
            className="text-xs rounded-full h-8 px-3 cursor-pointer"
          >
            <Pencil className="size-3.5 mr-1" />
            Edit
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!isApprovable && !isReversed}
            onClick={() => onApprove(candidate)}
            className="text-xs bg-companion-dark hover:bg-companion-dark/90 text-white rounded-full h-8 px-4 cursor-pointer"
          >
            <Check className="size-3.5 mr-1" />
            Approve
          </Button>
        </div>
      )}

      {isFailed && (
        <div className="flex items-center justify-end pt-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onDismiss(candidate)}
            className="text-xs text-muted-foreground hover:text-foreground rounded-full h-7 px-2.5 cursor-pointer"
          >
            Dismiss
          </Button>
        </div>
      )}
    </div>
  );
};
