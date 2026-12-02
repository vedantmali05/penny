import React, { useState, useEffect } from 'react';
import { ArrowDownLeft, ArrowUpRight, Plus, Sparkles } from 'lucide-react';
import { DueItem } from '../components/due/DueItem';
import { CreateDueModal } from '../components/due/CreateDueModal';
import { Button } from '../components/ui/button';
import { DueRepository } from '../db/DueRepository';
import type { Due, Person, Account } from '../types';
import { formatCurrency, cn } from '../lib/utils';

interface DueTabProps {
  debts: Due[];
  people?: Person[];
  accounts: Account[];
  onPersonCreated?: (person: Person) => void;
  onToast: (msg: string) => void;
}

type DueFilter = 'ALL' | 'PAY' | 'RECEIVE';

export const DueTab: React.FC<DueTabProps> = ({
  debts,
  people = [],
  accounts,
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
    onToast('Removed');
  };

  const openNewDue = () => {
    setEditingDebt(null);
    setInitialMode('edit');
    setIsCreateOpen(true);
  };

  const totalOwedToYou = debts
    .filter((d) => d.direction === 'OWED_BY_CONTACT' && d.status === 'UNSETTLED')
    .reduce((acc, d) => acc + (d.remainingAmount > 0 ? d.remainingAmount : d.amount), 0);

  const totalYouOwe = debts
    .filter((d) => d.direction === 'OWED_TO_CONTACT' && d.status === 'UNSETTLED')
    .reduce((acc, d) => acc + (d.remainingAmount > 0 ? d.remainingAmount : d.amount), 0);

  const filteredDebts = debts.filter((d) => {
    if (filter === 'PAY') return d.direction === 'OWED_TO_CONTACT';
    if (filter === 'RECEIVE') return d.direction === 'OWED_BY_CONTACT';
    return true;
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 xl:gap-12 pb-28 md:pb-8 items-start">
      {/* Left Column: Visual Summary Cards + List */}
      <div className="lg:col-span-5 xl:col-span-5 space-y-4">
        {/* Interactive Summary Cards (Tap to filter!) */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setFilter((f) => (f === 'RECEIVE' ? 'ALL' : 'RECEIVE'))}
            className={cn(
              'text-left p-4 rounded-2xl border transition-all cursor-pointer active:scale-[0.98]',
              'bg-emerald-500/10 border-emerald-500/20',
              filter === 'RECEIVE' && 'ring-2 ring-emerald-500/50 bg-emerald-500/15'
            )}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                Getting back
              </span>
              <span className="size-6 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <ArrowDownLeft className="size-3.5 stroke-[2.5]" />
              </span>
            </div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums text-emerald-700 dark:text-emerald-300">
              {formatCurrency(totalOwedToYou)}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setFilter((f) => (f === 'PAY' ? 'ALL' : 'PAY'))}
            className={cn(
              'text-left p-4 rounded-2xl border transition-all cursor-pointer active:scale-[0.98]',
              'bg-rose-500/10 border-rose-500/20',
              filter === 'PAY' && 'ring-2 ring-rose-500/50 bg-rose-500/15'
            )}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                Paying back
              </span>
              <span className="size-6 rounded-full bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <ArrowUpRight className="size-3.5 stroke-[2.5]" />
              </span>
            </div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums text-rose-700 dark:text-rose-300">
              {formatCurrency(totalYouOwe)}
            </p>
          </button>
        </div>

        {/* Compact Filter Row + Desktop Add Button */}
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 rounded-full bg-muted/70 text-xs font-medium">
            {([
              { id: 'ALL', label: 'All' },
              { id: 'RECEIVE', label: 'Getting' },
              { id: 'PAY', label: 'Paying' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={cn(
                  'px-3.5 py-1.5 rounded-full transition-all cursor-pointer',
                  filter === tab.id
                    ? 'bg-card text-foreground shadow-xs font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <Button
            onClick={openNewDue}
            className="hidden md:inline-flex gap-1.5 h-9 px-4 text-xs sm:text-sm font-semibold rounded-full bg-companion-dark hover:bg-companion-dark/90 text-white shadow-2xs cursor-pointer"
          >
            <Plus className="size-4 stroke-[2.5]" />
            <span>Add</span>
          </Button>
        </div>

        {/* Debts Feed */}
        {filteredDebts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 px-6 text-center bg-card rounded-3xl border border-border/40">
            <div className="size-12 rounded-2xl bg-primary/15 text-primary flex items-center justify-center mb-3">
              <Sparkles className="size-6" />
            </div>
            <h2 className="text-sm font-bold text-foreground">
              {filter === 'PAY'
                ? 'Nothing to pay back'
                : filter === 'RECEIVE'
                ? 'Nobody owes you'
                : 'All squared up!'}
            </h2>
            <p className="text-xs text-muted-foreground mt-1 max-w-[220px]">
              Tap + Add whenever you split a bill or lend cash.
            </p>
            <Button
              type="button"
              size="sm"
              onClick={openNewDue}
              className="mt-4 rounded-full bg-companion-dark hover:bg-companion-dark/90 text-white px-5 gap-1.5 cursor-pointer"
            >
              <Plus className="size-4" />
              <span>Add one</span>
            </Button>
          </div>
        ) : (
          <div className="space-y-2.5">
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

      {/* Right Column (Desktop): Sticky editor */}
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
          <div className="flex flex-col items-center justify-center text-center p-8 rounded-3xl border border-dashed border-border/60 bg-muted/10 space-y-3 min-h-[calc(100vh-6rem)] w-full">
            <div className="size-14 rounded-2xl bg-primary/15 text-primary flex items-center justify-center">
              <Sparkles className="size-7" />
            </div>
            <h2 className="text-sm font-bold text-foreground mt-1">Pick a due to edit</h2>
            <p className="text-xs text-muted-foreground max-w-xs leading-relaxed">
              Tap any card on the left to update it, or tap + Add to log a new one.
            </p>
          </div>
        )}
      </div>

      {/* Mobile Floating Action Button (Matches HomeTab FAB) */}
      <button
        type="button"
        onClick={openNewDue}
        aria-label="Add Due"
        className="fixed right-5 bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))] z-40 md:hidden h-12 px-5 rounded-full bg-companion-dark hover:bg-companion-dark/90 text-white shadow-md active:scale-95 transition-all flex items-center gap-2 font-bold text-sm cursor-pointer touch-manipulation shadow-companion-dark/25"
      >
        <Plus className="size-5 stroke-[2.5]" />
        <span>Add</span>
      </button>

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
