# Penny — Final Data Flow & CRUD Correctness Analysis

**Date:** September 2026
**Scope:** All form submissions, balance mutations, delete/edit reversals, due creation/settlement/deletion, credit flows, and Supabase wiring.
**Files examined:** `TransactionRepository.ts`, `DueRepository.ts`, `AccountRepository.ts`, `TransactionEditModal.tsx`, `CreateDueModal.tsx`, `AccountManagementPage.tsx`, `CreditBalanceModal.tsx`, `DeleteBalanceModal.tsx`, `SyncWorker.ts`, `App.tsx`

---

## 1. Domain Invariants (Reference)

These are the non-negotiable rules from `AGENTS.md` and the spec that every mutation must respect:

| # | Rule |
|---|------|
| D1 | `OWED_BY_CONTACT` (you lent) → deducts liquid balance on creation when `balanceDeductible: true`. |
| D2 | `OWED_TO_CONTACT` (you owe) → **never deducts** balance on creation. |
| D3 | Settlement always credits/debits the user-selected account. |
| D4 | Direct balance override (`setBalance`) is ground truth — never retroactively flagged. |
| D5 | `RECORD_ONLY` transactions do **not** touch balance. |
| D6 | Deleting a DEBIT transaction offers two paths: revert balance or just delete. |
| D7 | Editing a DEBIT must first revert the old debit, then apply the new one. |

---

## 2. Bug Inventory

### 2.1 `DueRepository.createDebt` — Wrong balance direction for `OWED_TO_CONTACT`

**File:** `src/db/DueRepository.ts` · Lines 38–41
**Severity:** Critical

```typescript
// Current (WRONG):
const delta = newDebt.direction === 'OWED_BY_CONTACT' ? -newDebt.amount : newDebt.amount;
await AccountRepository.adjustBalance(accountId, delta);
```

**Problem:** When `direction === 'OWED_TO_CONTACT'` and `balanceDeductible: true`, the code adds
`+amount` to the account — the opposite of correct. Per D2, `OWED_TO_CONTACT` must never deduct
balance at creation time at all.

**What should happen:**
- `OWED_BY_CONTACT` + `balanceDeductible: true` → deduct `-amount` (you lent money, cash left your hand)
- `OWED_TO_CONTACT` + any `balanceDeductible` → **no balance change** at creation

**Fix:**
```typescript
if (newDebt.balanceDeductible && newDebt.direction === 'OWED_BY_CONTACT') {
  await AccountRepository.adjustBalance(accountId, -newDebt.amount);
}
// OWED_TO_CONTACT: never deducts on creation
```

---

### 2.2 `DueRepository.updateDebt` — No balance reversal on edit

**File:** `src/db/DueRepository.ts` · Lines 48–64
**Severity:** Critical

**Problem:** `updateDebt` is a pure field patch with zero balance side-effects. But editing a due
with `balanceDeductible: true` can change:
- The `amount` (₹250 → ₹300)
- `balanceDeductible` (true → false: must restore balance)
- `direction` (OWED_BY_CONTACT → OWED_TO_CONTACT: must restore balance)
- The source `accountId`

None of these transitions are handled. The balance is left stale after every edit.

**Full transition matrix:**

| Old state | New state | Required balance action |
|-----------|-----------|------------------------|
| `OWED_BY_CONTACT`, deductible, amount=A | amount=B, same direction, deductible | Revert +A to old account; deduct -B from new account |
| `OWED_BY_CONTACT`, deductible | `balanceDeductible: false` | Restore +A to old account |
| `OWED_BY_CONTACT`, deductible | `OWED_TO_CONTACT`, deductible | Restore +A to old account (new direction never deducts) |
| `OWED_BY_CONTACT`, not deductible | `balanceDeductible: true` | Deduct -B from account |
| `OWED_TO_CONTACT`, anything | any change | No balance change |

**Fix:** `updateDebt` must accept the old `Due` snapshot, revert its balance effect, then apply the new one.
New signature: `updateDebt(debtId, updates, oldDebt: Due)`.

---

### 2.3 `DueRepository.softDelete` — No balance reversal for `OWED_BY_CONTACT` + `balanceDeductible: true`

**File:** `src/db/DueRepository.ts` · Lines 134–147
**Severity:** Critical

**Problem:** `softDelete` only sets `isDeleted: true`. When a due was created with
`OWED_BY_CONTACT + balanceDeductible: true`, money was deducted from the account.
Deleting that due without restoring balance leaves a phantom deduction permanently.

**What should happen:**
- If `due.balanceDeductible && due.direction === 'OWED_BY_CONTACT' && due.status === 'UNSETTLED'`
  → restore `remainingAmount` back to `sourceAccountId`
- If `due.status === 'SETTLED'` → do nothing (settlement already credited via transaction record)

**Fix:**
```typescript
static async softDelete(debtId: string): Promise<void> {
  const now = Date.now();
  await db.transaction('rw', db.debts, db.accounts, db.syncQueue, async () => {
    const debt = await db.debts.get(debtId);
    if (!debt || debt.isDeleted) return;

    if (
      debt.balanceDeductible &&
      debt.direction === 'OWED_BY_CONTACT' &&
      debt.status === 'UNSETTLED'
    ) {
      const revertAmount = debt.remainingAmount > 0 ? debt.remainingAmount : debt.amount;
      const sourceAccountId = debt.sourceAccountId ?? debt.settlementAccountId;
      if (sourceAccountId) {
        await AccountRepository.adjustBalance(sourceAccountId, revertAmount);
      }
    }

    await db.debts.update(debtId, { isDeleted: true, clientUpdatedAt: now });
    await SyncQueue.enqueue('debts', debtId, 'UPDATE', { id: debtId, isDeleted: true, clientUpdatedAt: now });
  });
}
```

> **Design gap requiring schema fix:** The `Due` type stores `settlementAccountId` (used at
> settlement time), but there is no `sourceAccountId` field recording which account was debited at
> *creation*. This field must be added to `Due` (see §4, Phase A item 2).

---

### 2.4 `CreateDueModal.handleSubmit` — `updateDebt` never corrects balance + resets `remainingAmount`

**File:** `src/components/due/CreateDueModal.tsx` · Lines 138–149
**Severity:** Critical

```typescript
// Current (broken edit path):
await DueRepository.updateDebt(editingDebt.id, {
  amount: parsedAmount,
  remainingAmount: parsedAmount,  // <-- always resets to full amount
  direction,
  balanceDeductible,
  ...
});
```

**Sub-bugs:**

1. **`remainingAmount` reset:** Always sets `remainingAmount = parsedAmount`. If the due had
   partial settlements (e.g. ₹250 total, ₹100 already paid, ₹150 remaining), editing
   the amount resets `remainingAmount` back to the new full amount, erasing partial payment history.

2. **No balance reversal:** As described in §2.2, balance is never adjusted on edit.

**Fix for `remainingAmount`:**
```typescript
const alreadySettled = editingDebt.amount - (editingDebt.remainingAmount ?? editingDebt.amount);
const newRemainingAmount = Math.max(0, parsedAmount - alreadySettled);
```

---

### 2.5 `DueRepository.settleDebt` — Nested Dexie transaction deadlock risk

**File:** `src/db/DueRepository.ts` · Lines 74, 107–114
**Severity:** Critical (silent deadlock / data corruption in some environments)

```typescript
await db.transaction('rw', db.debts, db.accounts, db.transactions, db.syncQueue, async () => {
  ...
  await TransactionRepository.addTransaction({...}); // opens another db.transaction internally
});
```

`addTransaction` calls `AccountRepository.adjustBalance` which opens a third nested
`db.transaction`. Dexie promotes nested transactions to the outer scope only when table sets
overlap exactly. Three nesting levels with overlapping-but-not-identical table sets can cause
deadlocks in certain Dexie versions.

**Fix:** Inline the balance adjustment and transaction insert directly inside `settleDebt` using
a single flat `db.transaction` block, eliminating all nesting.

---

### 2.6 `TransactionRepository.updateTransaction` — Only reverts DEBIT; CREDIT edits ignored

**File:** `src/db/TransactionRepository.ts` · Lines 170–176
**Severity:** Critical

```typescript
// Current (incomplete):
if (oldTx && oldTx.mutationType === 'DEBIT' && options.revertOldDebit !== false) {
  await AccountRepository.adjustBalance(oldTx.accountId, oldTx.amount); // revert old debit
}
if (data.mutationType === 'DEBIT') {
  await AccountRepository.adjustBalance(data.accountId, -data.amount); // apply new debit
}
```

**Missing paths:**
- **CREDIT → CREDIT edit:** Old credit never reversed; new credit never applied
- **CREDIT → DEBIT:** Old credit not reversed; confusingly, new debit IS applied

**What is actually correct (verified):**
- **RECORD_ONLY → DEBIT:** UI calls `performSave(false)` → `revertOldDebit: false` → old
  RECORD_ONLY not reverted (correct, it had no balance effect), new DEBIT applied. ✅
- **DEBIT account/amount change:** Old reverted, new applied. ✅

**Fix — add symmetric CREDIT handling:**
```typescript
// After the DEBIT revert block, add:
if (oldTx && !oldTx.isDeleted && oldTx.accountId && oldTx.mutationType === 'CREDIT') {
  await AccountRepository.adjustBalance(oldTx.accountId, -oldTx.amount); // revert old credit
}
// After the new DEBIT apply block, add:
if (data.accountId && data.mutationType === 'CREDIT') {
  await AccountRepository.adjustBalance(data.accountId, data.amount); // apply new credit
}
```

---

### 2.7 `TransactionEditModal` — Silently closes on CREDIT/TRANSFER tap instead of offering delete

**File:** `src/components/transactions/TransactionEditModal.tsx` · Lines 52–55
**Severity:** Medium (UX gap)

```typescript
if (editingTransaction.mutationType === 'TRANSFER' || editingTransaction.mutationType === 'CREDIT') {
  onClose();
  return;
}
```

Tapping a CREDIT or TRANSFER transaction item silently dismisses the modal with no feedback.
Users have no path to delete a wrong credit or undo a transfer. Fix: show a read-only view with
a delete-only option for CREDIT, and a read-only info view for TRANSFER.

---

### 2.8 `AccountManagementPage.onSubmit` — Two separate non-atomic DB writes for balance + metadata

**File:** `src/pages/AccountManagementPage.tsx` · Lines 182–188
**Severity:** Medium

```typescript
await AccountRepository.setBalance(currentAccount.id, numBalance);
await AccountRepository.updateAccount(currentAccount.id, {
  name: data.name,
  type: data.type,
  isDefault: data.isDefault,
});
```

Two separate Dexie transactions. A crash between them leaves balance updated but name/type stale
(or vice versa). Both writes also enqueue separate sync items, causing two Supabase round-trips.

**Fix:** Collapse into one atomic call:
```typescript
await AccountRepository.updateAccount(currentAccount.id, {
  name: data.name,
  type: data.type,
  isDefault: data.isDefault,
  currentBalance: numBalance,
});
```

This requires `updateAccount` to accept `currentBalance` in its patch type (currently excluded).

---

### 2.9 `CreateDueModal` Delete path — "Resolve first" option is dead (never wired up)

**File:** `src/components/due/CreateDueModal.tsx` · Lines 595–609; `src/pages/DueTab.tsx` · Lines 226–241
**Severity:** Critical (UX + logic)

The delete confirm dialog offers two options:
- **"Resolve first (Recommended)"** → calls `onResolveFirst(editingDebt)`
- **"Delete directly"** → calls `onDelete(editingDebt.id)`

`onResolveFirst` is a prop on `CreateDueModal`, but `DueTab` never passes it:

```typescript
// DueTab.tsx — mobile modal fallback:
<CreateDueModal
  ...
  onDelete={handleDeleteDebt}
  // onResolveFirst is NOT PASSED → prop is undefined
/>
```

When `onResolveFirst` is `undefined`, pressing "Resolve & Delete" does nothing — the dialog
closes silently without settling or deleting the due.

Additionally, "Delete directly" triggers `DueRepository.softDelete` which does not revert balance
(§2.3), so even the working path leaves balance corrupted.

**Fix:** Wire `onResolveFirst` to open the settle view inline, then after settlement confirm,
call `softDelete` (which by then is safe to call since balance was credited via settlement tx).

---

### 2.10 `DueRepository.getDebts` — `.reverse().sortBy()` yields wrong sort order

**File:** `src/db/DueRepository.ts` · Lines 121–126
**Severity:** Medium

```typescript
return await db.debts
  .filter((d) => !d.isDeleted)
  .reverse()
  .sortBy('clientUpdatedAt');
```

In Dexie, `.reverse()` modifies the index cursor direction for index-based reads. But `.sortBy()`
on a filtered Collection sorts the results **after** iteration, returning a plain array sorted
ascending regardless of `.reverse()`. The result is ascending order (oldest first), not descending.

**Fix:**
```typescript
const results = await db.debts
  .filter((d) => !d.isDeleted)
  .sortBy('clientUpdatedAt');
return results.reverse(); // reverse the array, not the cursor
```

---

### 2.11 `SyncWorker.ts` — `db.conflictClusters` table does not exist in Dexie schema

**File:** `src/sync/SyncWorker.ts` · Line 62
**Severity:** Critical (runtime crash on first conflict)

```typescript
await db.conflictClusters.put(cluster);
```

`db.ts` defines only: `accounts`, `transactions`, `debts`, `people`, `syncQueue`.
`conflictClusters` is missing. This throws `TypeError: db.conflictClusters is not a table`
the first time any conflict cluster is written.

**Fix — add to `db.ts`:**
```typescript
// PennyDatabase class:
conflictClusters!: Table<ConflictCluster, string>;

// In version stores:
conflictClusters: 'clusterId, status',
```

---

### 2.12 `SyncWorker.ts` — Supabase upsert payload is camelCase; columns are snake_case

**File:** `src/sync/SyncWorker.ts` · Lines 27–31
**Severity:** Critical (entire sync layer is broken; writes nothing useful to Supabase)

```typescript
await supabase.from(tableName).upsert(payload);
```

`SyncQueue` stores raw Dexie record snapshots with camelCase keys (`userId`, `accountId`,
`currentBalance`, `isDefault`, `clientUpdatedAt`). The Supabase DDL uses snake_case columns
(`user_id`, `account_id`, `current_balance`, `is_default`, `client_updated_at`).

Postgres silently ignores unknown JSON keys in an upsert. Only `id` (a UUID, case-insensitive)
survives — all other columns are written as `NULL`. This means every sync operation either
creates a nearly-empty row or silently fails RLS.

**Fix — add transform in `SyncWorker.flush()` before upsert:**

```typescript
function toSnakeCase(tableName: SyncEntityTable, record: any): any {
  const maps: Record<string, Record<string, string>> = {
    accounts: {
      userId: 'user_id',
      currentBalance: 'current_balance',
      isDefault: 'is_default',
      clientUpdatedAt: 'client_updated_at',
      isDeleted: 'is_deleted',
    },
    transactions: {
      userId: 'user_id',
      accountId: 'account_id',
      rawExpression: 'raw_expression',
      mutationType: 'mutation_type',
      clientUpdatedAt: 'client_updated_at',
      isDeleted: 'is_deleted',
    },
    debts: {
      userId: 'user_id',
      personId: 'person_id',
      remainingAmount: 'remaining_amount',
      balanceDeductible: 'balance_deductible',
      settlementAccountId: 'settlement_account_id',
      sourceAccountId: 'source_account_id',
      settledAt: 'settled_at',
      clientUpdatedAt: 'client_updated_at',
      isDeleted: 'is_deleted',
    },
    people: {
      userId: 'user_id',
      avatarSeed: 'avatar_seed',
      colorTheme: 'color_theme',
      clientUpdatedAt: 'client_updated_at',
      isDeleted: 'is_deleted',
    },
  };
  const fieldMap = maps[tableName] ?? {};
  const result: any = {};
  for (const [key, value] of Object.entries(record)) {
    result[fieldMap[key] ?? key] = value;
  }
  return result;
}
```

Then in `flush()`:
```typescript
await supabase.from(tableName).upsert(toSnakeCase(tableName, payload));
```

---

### 2.13 `AccountRepository.transferFunds` — `'TRANSFER'` is not in the `MutationType` union

**File:** `src/db/AccountRepository.ts` · Line 177
**Severity:** Medium (type suppression via `as const`)

```typescript
mutationType: 'TRANSFER' as const,
```

`MutationType = 'DEBIT' | 'CREDIT' | 'RECORD_ONLY'` — `'TRANSFER'` is not a member.
`as const` silences TypeScript but doesn't fix the schema. Downstream: the Supabase column
`mutation_type TEXT` accepts it, but any typed filtering on `MutationType` will miss TRANSFER
records.

**Fix:** Add to the type union in `src/types/index.ts`:
```typescript
export type MutationType = 'DEBIT' | 'CREDIT' | 'RECORD_ONLY' | 'TRANSFER';
```

---

### 2.14 `CreditBalanceModal` — Hardcoded `"Credit Balance"` label with no context

**File:** `src/components/accounts/CreditBalanceModal.tsx` · Line 65
**Severity:** Low (UX)

Every credit shows in the transaction feed as `"Credit Balance"` regardless of reason.
Add an optional `label` input field to the modal (e.g. "Salary", "Refund from Amazon").

---

### 2.15 `CreateDueModal.handleSubmit` — `rawExpression` always set, even for plain numbers

**File:** `src/components/due/CreateDueModal.tsx` · Line 146
**Severity:** Low

```typescript
rawExpression: `${parsedAmount} ${finalReason}`,
```

`rawExpression` should only be stored when the input contains arithmetic operators. Storing
`"250 Dinner Split"` as a `rawExpression` corrupts the audit trail — it looks like an expression
but is just a concatenation.

**Fix:** Only persist `rawExpression` if the amount input contains `+`, `-`, `*`, or `/`.

---

### 2.16 `App.tsx` — `onRefresh` is a no-op; misleading API on `DueTab`

**File:** `src/App.tsx` · Lines 195–196
**Severity:** Low (cosmetic)

```typescript
onRefresh={() => { }}
```

`DueTab` calls `onRefresh()` post-delete expecting a list refresh. Since `useLiveQuery`
auto-reacts to Dexie mutations, the empty handler works in practice. However it creates a
false impression of a manual refresh mechanism. The prop should either be removed from
`DueTab`'s interface, or documented as vestigial.

---

## 3. Missing CRUD Coverage Table

| Entity | Create | Read | Update | Delete |
|--------|--------|------|--------|--------|
| Account | ✅ Correct | ✅ | ⚠️ Two non-atomic writes (§2.8) | ✅ Reallocation option |
| Transaction DEBIT | ✅ Deducts balance | ✅ | ✅ DEBIT↔DEBIT correct; RECORD_ONLY→DEBIT correct | ✅ Two-path dialog |
| Transaction CREDIT | ✅ Credits balance | ✅ | ❌ Blocked in UI; repo path buggy (§2.6, §2.7) | ❌ No UI delete path |
| Transaction RECORD_ONLY | ✅ No balance effect | ✅ | ✅ Conversion dialogs work | ✅ Two-path dialog |
| Transaction TRANSFER | ✅ Two-account delta | ✅ | ❌ Blocked in UI | ❌ No UI delete path |
| Due OWED_BY_CONTACT | ❌ Wrong delta (§2.1) | ✅ | ❌ No balance reversal (§2.2, §2.4) | ❌ No balance revert (§2.3) |
| Due OWED_TO_CONTACT | ❌ Incorrectly credits (§2.1) | ✅ | ❌ No balance reversal (§2.2) | ✅ (no balance effect) |
| Due Settlement | ✅ Correct after §2.1 fix | ✅ | N/A | N/A |
| Partial Settlement | ✅ remainingAmount updated | ✅ | ❌ Edit resets remainingAmount (§2.4) | N/A |

---

## 4. Proposed Fix Plan

### Phase A — Critical balance integrity (fix first; everything else builds on this)

1. **Fix `DueRepository.createDebt` direction** (§2.1)
   - Guard: only deduct when `OWED_BY_CONTACT && balanceDeductible`
   - `OWED_TO_CONTACT` never touches balance at creation

2. **Add `sourceAccountId` field to `Due` type and Dexie/Supabase schema** (prerequisite for §2.3)
   - `Due.sourceAccountId?: string` — the account debited at creation
   - Populate it in `createDebt` before the balance adjustment
   - Add `source_account_id UUID REFERENCES accounts(id) ON DELETE SET NULL` to Supabase `debts` table

3. **Fix `DueRepository.softDelete` to revert balance on delete** (§2.3)
   - Read `debt.sourceAccountId` and restore `remainingAmount` to it if OWED_BY_CONTACT + UNSETTLED

4. **Fix `DueRepository.updateDebt` to revert old balance, apply new** (§2.2)
   - New signature: `updateDebt(debtId, updates, oldDebt: Due)`
   - Compute deltas from old→new and apply atomically

5. **Fix `CreateDueModal.handleSubmit` — preserve settled amount on edit** (§2.4)
   - Compute `newRemainingAmount = max(0, newAmount - alreadySettledAmount)`

6. **Wire `onResolveFirst` in `DueTab`** (§2.9)
   - On mobile modal: pass a handler that switches `initialMode` to `'settle'`
   - On desktop inline: already shows settle view; just ensure the back-to-editor→settle flow works

7. **Fix `TransactionRepository.updateTransaction` for CREDIT edits** (§2.6)
   - Symmetric CREDIT revert + CREDIT apply alongside existing DEBIT logic

### Phase B — Supabase wiring (required for real DB connection to work at all)

8. **Add `toSnakeCase` transform in `SyncWorker.flush()`** (§2.12)
   - Map all camelCase Dexie keys to snake_case Supabase column names before upsert
   - Without this, the sync layer writes nothing meaningful to the database

9. **Add Supabase auth — anonymous sign-in** (§5 below)
   - Wire `ensureAuth()` in `main.tsx`
   - Replace all `userId: 'local-user'` with the real `auth.uid()`

10. **Add `conflictClusters` to Dexie schema** (§2.11)
    - Prevents runtime crash on conflict detection

11. **Add `'TRANSFER'` to `MutationType` union** (§2.13)
    - Remove `as const` suppression

### Phase C — Atomicity and correctness

12. **Merge `setBalance` + `updateAccount` into single write in `AccountManagementPage`** (§2.8)
    - Accept `currentBalance` in `updateAccount` patch type

13. **Fix `DueRepository.getDebts` sort order** (§2.10)
    - Sort array then call `.reverse()` on the result, not on the Dexie collection cursor

14. **Flatten nested Dexie transaction in `settleDebt`** (§2.5)
    - Inline balance + transaction insert directly; avoid calling `addTransaction` inside outer tx

### Phase D — UX gaps (polish after correctness is established)

15. **Unblock editing/deleting CREDIT and TRANSFER transactions** (§2.7)
    - CREDIT: read-only modal with delete-only path (revert credit on delete)
    - TRANSFER: read-only info modal with no balance edit (complex to reverse atomically)

16. **Add label field to `CreditBalanceModal`** (§2.14)

17. **Fix `rawExpression` on due update** (§2.15)
    - Only persist when input contains arithmetic operators

18. **Document or remove `onRefresh` no-op** (§2.16)

---

## 5. Supabase Real Database Connection

Since this is a single-user app, the connection approach is:

### 5.1 Auth — anonymous session (no login UI needed)

```typescript
// src/lib/supabase.ts
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

export async function ensureAuth(): Promise<string> {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.user) return session.user.id;
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.user) throw new Error('Auth failed: ' + error?.message);
  return data.user.id;
}
```

Call `ensureAuth()` in `main.tsx` before rendering `<App />`, store the returned `userId`
in a module-level variable or context, and use it everywhere `userId: 'local-user'` appears.

### 5.2 Environment variables

```
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

Add to `.env.local` (gitignored). Also add to Vite's `env.d.ts`:
```typescript
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
}
```

### 5.3 `userId` replacement pattern

Search codebase for `'local-user'` and replace with the stored auth UID.
Pattern to look for: `userId: 'local-user'` in all `Repository` calls and seed data.

### 5.4 Supabase DDL amendments required

Run these against the project SQL editor **after** the initial DDL from the spec:

```sql
-- Amendment 1: Add sourceAccountId to debts (required for due delete balance revert)
ALTER TABLE public.debts
  ADD COLUMN IF NOT EXISTS source_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL;

-- Amendment 2: Add conflict_clusters table (required to avoid runtime crash)
CREATE TABLE IF NOT EXISTS public.conflict_clusters (
  cluster_id UUID PRIMARY KEY,
  original_transaction_id UUID REFERENCES public.transactions(id) ON DELETE CASCADE,
  incoming_transaction_id UUID REFERENCES public.transactions(id) ON DELETE CASCADE,
  similarity_score NUMERIC(4,3),
  time_delta_minutes INTEGER,
  preselected_keep_id UUID,
  status TEXT NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

Note: `conflict_clusters` does not need RLS for a single-user app, but add it if you ever
want multi-device conflict visibility to be scoped per user.

### 5.5 SyncWorker initialization

In `main.tsx`:
```typescript
import { SyncWorker } from './sync/SyncWorker';
import { ensureAuth } from './lib/supabase';

ensureAuth().then(() => {
  SyncWorker.startSyncListeners();
  SyncWorker.flush(); // flush any queued items from previous offline session
});
```

### 5.6 Sync beacon wiring

`TopHeader` is currently hardcoded `syncStatus="SYNCED"`. Wire it to real queue state:

```typescript
// In App.tsx
const pendingSyncCount = useLiveQuery(() =>
  db.syncQueue.count()
) ?? 0;

// Pass to TopHeader:
syncStatus={pendingSyncCount > 0 ? 'PENDING' : 'SYNCED'}
pendingCount={pendingSyncCount}
```

---

## 6. Correct Balance Effects — Quick Reference Table

| Operation | Balance effect |
|-----------|---------------|
| Add DEBIT transaction | `-amount` from `accountId` |
| Delete DEBIT → Revert | `+amount` to `accountId` |
| Delete DEBIT → Just delete | No change |
| Edit DEBIT (same account, new amount) | `+oldAmount` then `-newAmount` (net: difference) |
| Edit DEBIT (move to different account) | `+oldAmount` to old account; `-newAmount` to new account |
| Add CREDIT transaction | `+amount` to `accountId` |
| Delete CREDIT | `-amount` from `accountId` (UI currently blocks this) |
| Edit CREDIT | Revert old credit, apply new credit (UI currently blocks this) |
| Add RECORD_ONLY | No change |
| Delete RECORD_ONLY → Just delete | No change |
| Delete RECORD_ONLY → "Update balance" | `-amount` from `accountId` (retroactively treat as DEBIT) |
| Transfer A → B | `-amount` from A; `+amount` to B |
| Create Due OWED_BY_CONTACT + deductible | `-amount` from `sourceAccountId` |
| Create Due OWED_BY_CONTACT + not deductible | No change |
| Create Due OWED_TO_CONTACT + any | No change |
| Edit Due OWED_BY_CONTACT + deductible, amount A→B | `+A` to sourceAccountId; `-B` to new sourceAccountId |
| Edit Due, toggle deductible OFF | `+remainingAmount` to sourceAccountId |
| Edit Due, toggle deductible ON | `-amount` from selectedAccountId |
| Delete Due OWED_BY_CONTACT + deductible + UNSETTLED | `+remainingAmount` to `sourceAccountId` |
| Delete Due OWED_BY_CONTACT + deductible + SETTLED | No change (settlement tx already credited) |
| Delete Due OWED_TO_CONTACT + any | No change |
| Settle Due OWED_BY_CONTACT (you receive) | `+settleAmount` CREDIT to `settlementAccountId` |
| Settle Due OWED_TO_CONTACT (you pay) | `-settleAmount` DEBIT from `settlementAccountId` |
| Set Balance (absolute override via form) | `currentBalance = newAmount` (no transaction record; no reversal) |
| Credit Balance modal | `+amount` via CREDIT transaction to account (adjusts balance) |
| Transfer funds modal | `-amount` from source; `+amount` to target (via `transferFunds`) |

---

## 7. Schema Changes Summary

| Entity | Field | Type | Why needed |
|--------|-------|------|-----------|
| `Due` | `sourceAccountId?: string` | UUIDv4 | Track which account was debited at creation for revert-on-delete |
| Dexie `PennyDatabase` | `conflictClusters` table | `Table<ConflictCluster, string>` | Prevents runtime crash in SyncWorker |
| `MutationType` | Add `'TRANSFER'` | union member | Removes `as const` suppression; allows proper typing |
| `Account` update patch | Allow `currentBalance` | `Partial<Account>` | Enables atomic name+balance save |
