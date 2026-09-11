import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { BalanceCard } from '../components/accounts/BalanceCard';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import type { Account, Person } from '../types';

interface YouTabProps {
  accounts: Account[];
  people?: Person[];
  onEditAccount: (acc: Account) => void;
  onAddAccount: () => void;
}

export const YouTab: React.FC<YouTabProps> = ({
  accounts,
  people = [],
  onEditAccount,
  onAddAccount,
}) => {
  return (
    <div className="space-y-6 pb-24 md:pb-8">
      {/* Profile Card */}
      <Card className="flex items-center gap-4 p-5">
        <div className="w-14 h-14 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center font-bold text-xl">
          P
        </div>
        <div>
          <h3 className="text-lg font-bold leading-tight">Solo Ledger User</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Offline-first local Dexie.js DB</p>
          <div className="flex items-center gap-2 mt-2">
            <Badge variant="secondary" className="gap-1 text-[11px]">
              <ShieldCheck className="w-3 h-3 text-emerald-500" /> IndexedDB Active
            </Badge>
          </div>
        </div>
      </Card>

      {/* Balances Overview List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-lg font-semibold">Manage Balances</h3>
          <Button variant="link" size="sm" onClick={onAddAccount} className="p-0 h-auto font-semibold">
            + Add Balance
          </Button>
        </div>

        <div className="space-y-2">
          {accounts.map((acc) => (
            <BalanceCard
              key={acc.id}
              amount={acc.currentBalance}
              label={acc.name}
              type={acc.type}
              isDefault={acc.isDefault}
              variant="Row"
              onSelect={() => onEditAccount(acc)}
            />
          ))}
        </div>
      </div>

      {/* Contacts Summary */}
      <Card className="p-5 space-y-3">
        <h3 className="text-sm font-bold">Registered Contacts</h3>
        {people.length === 0 ? (
          <p className="text-xs text-muted-foreground italic">No contacts registered yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {people.map((p) => (
              <span
                key={p.id}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-muted text-xs font-medium text-foreground"
              >
                <span className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center text-[10px] font-bold">
                  {p.name.charAt(0).toUpperCase()}
                </span>
                {p.name}
              </span>
            ))}
          </div>
        )}
      </Card>
      {/* Reset System Data */}
      <Card className="p-5 space-y-3 border-destructive/20 bg-destructive/5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-destructive">Reset All System Data</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Clear all accounts, transactions, and dues to start completely fresh.
            </p>
          </div>
          <Button
            variant="destructive"
            size="sm"
            onClick={async () => {
              if (
                window.confirm(
                  'Are you sure you want to reset all local data? This will clear all accounts, transactions, and dues so you can start from scratch.'
                )
              ) {
                const { db } = await import('../db/db');
                await db.accounts.clear();
                await db.transactions.clear();
                await db.debts.clear();
                await db.people.clear();
                await db.syncQueue.clear();
                await db.conflictClusters.clear();
                window.location.href = '/';
              }
            }}
            className="shrink-0 font-semibold cursor-pointer"
          >
            Reset Data
          </Button>
        </div>
      </Card>
    </div>
  );
};
