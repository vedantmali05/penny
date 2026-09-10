import React, { useState, useEffect } from 'react';
import { Plus, HeartHandshake } from 'lucide-react';
import { DueItem } from '../components/due/DueItem';
import { CreateDueModal } from '../components/due/CreateDueModal';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { DueRepository } from '../db/DueRepository';
import type { Due, Person, Account } from '../types';
import { formatCurrency, cn } from '../lib/utils';

interface DueTabProps {
  debts: Due[];
  people?: Person[];
  accounts: Account[];
  onPersonCreated?: (person: Person) => void;
  onRefresh: () => void;
  onToast: (msg: string) => void;
}

type DueFilter = 'ALL' | 'PAY' | 'RECEIVE';

export const DueTab: React.FC<DueTabProps> = ({
  debts,
  people = [],
  accounts,
  onRefresh,
  onToast,
}) => {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<Due | null>(null);
  const [initialMode, setInitialMode] = useState<'edit' | 'settle'>('edit');
  const [filter, setFilter] = useState<DueFilter>('ALL');

  const [isDesktop, setIsDesktop] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 1024);

  useEffect(() => {
    const checkDesktop = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', checkDesktop);
    return () => window.removeEventListener('resize', checkDesktop);
  }, []);

  const peopleMap = new Map<string, Person>();
  people.forEach((p) => peopleMap.set(p.id, p));

  const accountsMap = new Map<string, Account>();
  accounts.forEach((a) => accountsMap.set(a.id, a));

  const handleDeleteDebt = async (debtOrId: Due | string) => {
    const debtId = typeof debtOrId === 'string' ? debtOrId : debtOrId.id;
    await DueRepository.softDelete(debtId);
    onRefresh();
    onToast('Due record deleted');
  };

  const totalOwedToYou = debts
    .filter((d) => d.direction === 'OWED_BY_CONTACT' && d.status === 'UNSETTLED')
    .reduce((acc, d) => acc + (d.remainingAmount > 0 ? d.remainingAmount : d.amount), 0);

  const totalYouOwe = debts
    .filter((d) => d.direction === 'OWED_TO_CONTACT' && d.status === 'UNSETTLED')
    .reduce((acc, d) => acc + (d.remainingAmount > 0 ? d.remainingAmount : d.amount), 0);

  const payDebtsCount = debts.filter((d) => d.direction === 'OWED_TO_CONTACT').length;
  const receiveDebtsCount = debts.filter((d) => d.direction === 'OWED_BY_CONTACT').length;

  const filteredDebts = debts.filter((d) => {
    if (filter === 'PAY') return d.direction === 'OWED_TO_CONTACT';
    if (filter === 'RECEIVE') return d.direction === 'OWED_BY_CONTACT';
    return true;
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 xl:gap-12 pb-24 md:pb-8 items-start">
      {/* Left Column: Receive + Owe summary and the list of dues */}
      <div className="lg:col-span-5 xl:col-span-5 space-y-4">
        {/* Due Overview Summary Header */}
        <div className="grid grid-cols-2 gap-3">
          <Card className="p-4 bg-emerald-500/10 border-emerald-500/20 shadow-none">
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold uppercase tracking-wider">
              You Receive
            </p>
            <p className="text-2xl font-bold font-sans tracking-tight tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
              {formatCurrency(totalOwedToYou)}
            </p>
          </Card>

          <Card className="p-4 bg-rose-500/10 border-rose-500/20 shadow-none">
            <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold uppercase tracking-wider">
              You Owe
            </p>
            <p className="text-2xl font-bold font-sans tracking-tight tabular-nums text-rose-600 dark:text-rose-400 mt-1">
              {formatCurrency(totalYouOwe)}
            </p>
          </Card>
        </div>

        {/* Header Row: Filter Pills on Left, Add Due on Right */}
        <div className="flex items-center justify-between gap-3 flex-wrap py-1">
          <div className="inline-flex items-center p-1 rounded-xl bg-muted/60 text-xs font-medium">
            <button
              type="button"
              onClick={() => setFilter('ALL')}
              className={cn(
                'px-3 py-1 rounded-lg transition-all cursor-pointer',
                filter === 'ALL'
                  ? 'bg-foreground text-background shadow-xs font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              All ({debts.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('PAY')}
              className={cn(
                'px-3 py-1 rounded-lg transition-all cursor-pointer',
                filter === 'PAY'
                  ? 'bg-foreground text-background shadow-xs font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Pay ({payDebtsCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('RECEIVE')}
              className={cn(
                'px-3 py-1 rounded-lg transition-all cursor-pointer',
                filter === 'RECEIVE'
                  ? 'bg-foreground text-background shadow-xs font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Receive ({receiveDebtsCount})
            </button>
          </div>

          <Button
            onClick={() => {
              setEditingDebt(null);
              setInitialMode('edit');
              setIsCreateOpen(true);
            }}
            className="gap-2 h-10 px-4 text-sm font-semibold shadow-md rounded-xl cursor-pointer hover:scale-[1.02] active:scale-95 transition-all"
          >
            <Plus className="size-4 stroke-[2.5]" />
            <span>Add Due</span>
          </Button>
        </div>

        {/* Debts Feed */}
        {filteredDebts.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-center bg-muted/10 rounded-2xl border border-dashed border-border/60">
            <HeartHandshake className="size-8 text-muted-foreground/50 mb-2" />
            <p className="text-sm font-medium text-muted-foreground">
              {filter === 'PAY'
                ? 'No pay dues.'
                : filter === 'RECEIVE'
                ? 'No receive dues.'
                : 'No dues logged yet.'}
            </p>
            <p className="text-xs text-muted-foreground/70 mt-1">
              Track money lent or borrowed with contacts.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredDebts.map((debt) => (
              <DueItem
                key={debt.id}
                debt={debt}
                person={peopleMap.get(debt.personId || '')}
                accountName={debt.settlementAccountId ? accountsMap.get(debt.settlementAccountId)?.name : undefined}
                onInitiateSettlement={(d) => {
                  setEditingDebt(d);
                  setInitialMode('settle');
                  setIsCreateOpen(true);
                }}
                onEdit={(d) => {
                  setEditingDebt(d);
                  setInitialMode('edit');
                  setIsCreateOpen(true);
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Right Column: Sticky pane (Empty screen initially, Due details/editor when clicked) */}
      <div className="hidden lg:block lg:col-span-7 xl:col-span-7 lg:sticky lg:top-6 min-h-[calc(100vh-6rem)]">
        {isCreateOpen || editingDebt ? (
          <div className="w-full flex justify-center">
            <CreateDueModal
              isInline
              isOpen={isCreateOpen || !!editingDebt}
              initialMode={initialMode}
              onClose={() => {
                setIsCreateOpen(false);
                setEditingDebt(null);
              }}
              accounts={accounts}
              editingDebt={editingDebt}
              onSaved={(msg) => {
                onRefresh();
                onToast(msg);
              }}
              onDelete={handleDeleteDebt}
              onResolveFirst={(d) => {
                setEditingDebt(d);
                setInitialMode('settle');
                setIsCreateOpen(true);
              }}
            />
          </div>
        ) : (
          /* WhatsApp / Telegram Style Full-Height Flat Empty Screen Placeholder */
          <div className="flex flex-col items-center justify-center text-center p-8 rounded-3xl border border-dashed border-border/60 bg-muted/10 space-y-3 min-h-[calc(100vh-6rem)] w-full">
            <div className="size-14 rounded-2xl bg-muted/40 border border-border/60 flex items-center justify-center text-muted-foreground/60">
              <HeartHandshake className="size-7" />
            </div>
            <h3 className="text-sm font-bold text-foreground mt-1">Select a Due</h3>
            <p className="text-xs text-muted-foreground max-w-xs leading-relaxed">
              Click on any due from the list to view or edit details, or click + Add Due to create a new record.
            </p>
          </div>
        )}
      </div>

      {/* Mobile Modal Fallback (< lg screens only) */}
      {!isDesktop && (
        <CreateDueModal
          isOpen={isCreateOpen || !!editingDebt}
          initialMode={initialMode}
          onClose={() => {
            setIsCreateOpen(false);
            setEditingDebt(null);
          }}
          accounts={accounts}
          editingDebt={editingDebt}
          onSaved={(msg) => {
            onRefresh();
            onToast(msg);
          }}
          onDelete={handleDeleteDebt}
          onResolveFirst={(d) => {
            setEditingDebt(d);
            setInitialMode('settle');
            setIsCreateOpen(true);
          }}
        />
      )}
    </div>
  );
};

export const OweTab = DueTab;
