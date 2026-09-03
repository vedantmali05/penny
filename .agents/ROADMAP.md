# Penny — Implementation Roadmap

Phases are sequential. Do not start a phase until the previous phase's completion criterion is met (tests green + build clean).

The system specification at [penny-system-specification.md](file:///home/vedant/Projects/penny/.agents/penny-system-specification.md) is the canonical reference for all schema, component props, parser rules, and layout details. Tasks below are actionable steps, not specs — read the relevant spec section before implementing each task.

---

## Phase 1 — Environment, Domain Models & Dexie.js Layer

**Goal**: A passing Vitest suite proving correct offline balance management before any UI exists.

### Setup
- [x] **1.1** Run `npm create vite@latest . -- --template react-ts` in project root (`/home/vedant/Projects/penny`).
- [x] **1.2** Install runtime deps: `npm i dexie dexie-react-hooks uuid @supabase/supabase-js`
- [x] **1.3** Install dev deps: `npm i -D vitest @vitest/ui jsdom @testing-library/react @testing-library/jest-dom tailwindcss @tailwindcss/vite`
- [x] **1.4** Add `@tailwindcss/vite` plugin to `vite.config.ts`. Import `tailwindcss` in `src/index.css`. Configure Vitest environment to `jsdom` in `vite.config.ts`.
- [x] **1.5** Add Google Fonts link for **EB Garamond** and **Manrope** to `index.html`.

### Domain Layer
- [x] **1.6** Create `src/types/index.ts` — implement all 6 TypeScript interfaces verbatim from Spec §3.1: `Account`, `Transaction`, `Person`, `Debt`, `SyncQueueItem`, `ConflictCluster`. Include all union types (`AccountPresetType`, `MutationType`, `DebtDirection`, `DebtStatus`, `SyncOperation`, `SyncEntityTable`).
- [x] **1.7** Create `src/db/db.ts` — implement `PennyDatabase extends Dexie` with all 5 tables and index definitions verbatim from Spec §5.1. Export singleton `db`.

### Repository Layer
- [x] **1.8** Create `src/db/AccountRepository.ts`:
  - `createAccount(data: Omit<Account, 'id' | 'clientUpdatedAt' | 'isDeleted'>): Promise<Account>`
  - `getAccounts(): Promise<Account[]>` — excludes soft-deleted
  - `getDefaultAccount(): Promise<Account | undefined>`
  - `setBalance(accountId: string, amount: number): Promise<void>` — absolute override (ground truth, no ledger entry)
  - `adjustBalance(accountId: string, delta: number): Promise<void>` — additive mutation
  - `softDelete(accountId: string): Promise<void>`
- [x] **1.9** Create `src/db/TransactionRepository.ts`:
  - `addTransaction(data: Omit<Transaction, 'id' | 'clientUpdatedAt' | 'isDeleted'>): Promise<Transaction>` — also calls `adjustBalance` unless `mutationType === 'RECORD_ONLY'`
  - `getTransactions(limit?: number): Promise<Transaction[]>` — reverse-chronological, excludes soft-deleted
  - `softDelete(transactionId: string): Promise<void>`
- [x] **1.10** Create `src/db/DebtRepository.ts`:
  - `createDebt(data: Omit<Debt, 'id' | 'clientUpdatedAt' | 'isDeleted'>): Promise<Debt>` — deducts balance if `balanceDeductible && direction === 'OWED_BY_CONTACT'`
  - `settleDebt(debtId: string, settlementAccountId: string): Promise<void>` — sets `status: 'SETTLED'`, credits `settlementAccountId`
  - `getUnsettledDebts(): Promise<Debt[]>`
- [x] **1.11** Create `src/db/PersonRepository.ts`:
  - `createPerson(name: string): Promise<Person>` — auto-generates `avatarSeed` (UUID) and assigns deterministic `colorTheme` from a fixed palette
  - `getPeople(): Promise<Person[]>`

### Tests
- [x] **1.12** Create `src/db/__tests__/db.test.ts`. Cover:
  - Balance deduct on `DEBIT` transaction; no deduct on `RECORD_ONLY`
  - `setBalance` sets absolute value and is not affected by prior transaction history
  - `OWED_BY_CONTACT` debt with `balanceDeductible: true` deducts account balance on creation
  - `OWED_BY_CONTACT` debt with `balanceDeductible: false` does NOT deduct balance
  - `settleDebt` credits the specified account and sets status to `SETTLED`
  - Soft-deleted records excluded from all list queries

**Completion criterion**: `npx vitest run` passes. `npm run build` succeeds. Commit: `"Phase 1: domain types, Dexie schema, repository layer + tests"`.

---

## Phase 2 — Expression Parser & Input Engine

**Goal**: A pure-function parser that converts a raw GUI input string into a typed mutation intent, fully tested.

Read Spec §4 (Parser Grammar) before implementing.

### Implementation
- [x] **2.1** Create `src/parser/evaluator.ts` — `evaluateExpression(input: string): { amount: number; rawExpression: string | undefined; label: string; accountTag: string | undefined }`.
  - Regex: `^([0-9+\-*/.\ ()]+)\s+(.+?)(?:\s+@([a-zA-Z0-9_-]+))?$`
  - Evaluate arithmetic prefix safely (no `eval()` — use a recursive descent parser or `Function` constructor sandboxed to math-only tokens).
  - Only set `rawExpression` when the prefix is an arithmetic expression (contains an operator); pure integers produce no `rawExpression`.
  - Fuzzy-match `accountTag` against existing account names (case-insensitive prefix or Dice coefficient ≥ 0.7); fall back to default account.
- [x] **2.2** Create `src/parser/intentMapper.ts` — `buildMutationIntent(parsed: ParsedExpression, accounts: Account[], mutationType: MutationType): MutationIntent`. `MutationIntent` is a plain object ready to pass to the repository layer.
- [x] **2.3** Create `src/parser/batchParser.ts` — `parseBatch(rawText: string): ParsedLine[]`. Splits on newlines, strips blank lines, parses each line, groups by detected date headers (format: `DDD, Mon DD, YYYY`).

### Tests
- [x] **2.4** Create `src/parser/__tests__/evaluator.test.ts`. Cover every row in Spec §4.2 table plus edge cases: operator-only label ambiguity (`Oats + Dahi`), `@` tag fuzzy match, missing account fallback, malformed input rejection.

**Completion criterion**: `npx vitest run` passes all parser tests. `npm run build` succeeds. Commit: `"Phase 2: expression evaluator, intent mapper, batch parser + tests"`.

---

## Phase 3 — UI, Design System & All Screens

**Goal**: A fully responsive React app implementing every screen and component from Spec §6, §7, and §8.

Read Spec §2 (design system), §6 (screen specs), §7 (component hierarchy), §8 (responsive layout) before implementing.

### Design System Bootstrap
- [x] **3.1** Install shadcn/ui with Rhea variant: `npx shadcn@latest init` — select Rhea theme. Add required components: `Button`, `Input`, `Dialog`, `Sheet`, `Drawer`, `Badge`, `Switch`, `Tabs`, `Popover`, `Command`, `Carousel`, `Toast`.
- [x] **3.2** Configure `src/index.css` — apply GB Garamond (`font-serif`) to headings, Manrope (`font-sans`) with `tabular-nums` to body/numerics. Match Spec §2.1 token assignments.

### Shell & Navigation
- [x] **3.3** `src/components/layout/TopHeader.tsx` — brand (`"Penny"` in EB Garamond), right-aligned sync beacon (`CloudCheck` / `CloudBackup` / `CloudAlert` from `lucide-react`) that opens Conflict Resolution Page on click.
- [x] **3.4** `src/components/layout/BottomDock.tsx` — `House` / `ArrowLeftRight` / `CircleUserRound` icons with labels; active tab highlight.
- [x] **3.5** `src/components/layout/NavRail.tsx` — slim 48px vertical rail for tablet.
- [x] **3.6** `src/components/layout/Sidebar.tsx` — 240px expanded sidebar for desktop with text labels.
- [x] **3.7** `src/App.tsx` — responsive shell wiring: bottom dock `<768px`, rail `768–1024px`, sidebar `>1024px`. Tab routing: Home / Owe / You.

### Balance & Account Components (Spec §7.1)
- [x] **3.8** `src/components/accounts/BalanceCard.tsx` — props: `amount`, `label`, `variant: "Card" | "Row" | "Compact"`, `selectable?`, `isSelected?`, `onSelect?`. Three visual variants per spec.
- [x] **3.9** `src/components/accounts/BalancesCardCarousel.tsx` — horizontal scroll-snap carousel; index 0 = Total Funds primary card; trailing = Manage action card.
- [x] **3.10** `src/components/accounts/BalanceCardSelector.tsx` — compact chip grid for account selection in modals.
- [x] **3.11** `src/components/accounts/BalanceEditModal.tsx` — preset account type pills, numeric balance input (absolute override), default toggle. Calls `AccountRepository.setBalance`.

### Transaction Components (Spec §7.2)
- [x] **3.12** `src/components/transactions/TransactionItem.tsx` — label, ± amount (green for `CREDIT`), muted date/time, account chip, optional `rawExpression` sub-text in monospace.
- [x] **3.13** `src/components/transactions/TransactionFeed.tsx` — groups `TransactionItem` components by date header (`DDD, Mon DD, YYYY`), suppresses empty days, shows daily subtotal.
- [x] **3.14** `src/components/transactions/TransactionEditModal.tsx` — inline arithmetic input with live evaluated preview tag, `MutationType` segmented toggle (Debit / Credit), `BalanceCardSelector`, date picker, Record Only switch.

### People & Debt Components (Spec §7.3, §6.3)
- [x] **3.15** `src/components/people/ExistingPeopleList.tsx` — person avatar (color ring + mascot seed), name, radio/checkbox selection.
- [x] **3.16** `src/components/people/CreateNewPerson.tsx` — name input; auto-generates `avatarSeed` + `colorTheme`.
- [x] **3.17** `src/components/people/PeopleCombobox.tsx` — shadcn Popover + Command wrapping `ExistingPeopleList` + create action.
- [x] **3.18** `src/components/due/DueItem.tsx` (`OweItem` alias) — checkbox, label, amount, direction badge (`Pay` / `Receive`), date.
- [x] **3.19** `src/components/due/CreateDueModal.tsx` (`CreateOweModal` alias) — amount, label, black `ArrowUpDown` direction toggle with physical row swapping, `balanceDeductible` switch, freeform contact name input with avatar addon.
- [x] **3.20** `src/components/due/ResolveDueModal.tsx` (`ResolveOweModal` alias) — `BalanceCardSelector` for settlement account, Done button; on confirm calls `DueRepository.settleDebt`, shows toast.

### Tabs & Pages
- [x] **3.21** `src/pages/HomeTab.tsx` — `BalancesCardCarousel` + sticky "Transactions" header + `[+ Add New Transaction]` button + `TransactionFeed`.
- [x] **3.22** `src/pages/OweTab.tsx` — `OweItem` list + `[+ Create Owe]` button; checkboxes open `ResolveOweModal`.
- [x] **3.23** `src/pages/YouTab.tsx` — user profile, account summary.
- [x] **3.24** `src/pages/ConflictResolutionPage.tsx` — sync health (Online/Offline badge, last synced, pending count), `[Sync Now]` button, `ConflictCluster` review cards with radio selection and `[Keep Selected Only]` / `[Keep Both]` actions.

**Completion criterion**: `npm run build` succeeds with zero TypeScript errors and zero console errors on load. Commit: `"Phase 3: full UI — all screens, components, responsive layout"`.

---

## Phase 4 — Supabase Backend, Sync Queue & Conflict Engine

**Goal**: Bi-directional sync with a running Supabase project; heuristic conflict detection fully tested.

Read Spec §3.2 (DDL), §5.2–5.3 (Capacitor config + conflict pipeline) before implementing.

### Supabase Setup
- [x] **4.1** Apply the exact DDL from Spec §3.2 to the Supabase project: `accounts`, `people`, `transactions`, `debts` tables, RLS policies, Realtime publication. Store `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local`.
- [x] **4.2** Create `src/lib/supabase.ts` — instantiate Supabase client from env vars.

### Sync Layer
- [x] **4.3** Create `src/sync/SyncQueue.ts` — `enqueue(item: Omit<SyncQueueItem, 'queueId' | 'attempts'>): Promise<void>`. All repository mutations must enqueue before returning.
- [x] **4.4** Create `src/sync/SyncWorker.ts` — `flush(): Promise<void>`. Dequeues items ordered by `timestamp`, upserts to Supabase, removes on success, increments `attempts` and stores `lastError` on failure. Retry cap: 5 attempts.
- [x] **4.5** Wire `window.addEventListener('online', flush)` and Capacitor `appStateChange` → `flush` in `src/main.tsx`.

### Conflict Engine
- [x] **4.6** Create `src/sync/ConflictDetector.ts` — `detectConflicts(incoming: Transaction[], local: Transaction[]): ConflictCluster[]`.
  - Skip if IDs match (exact duplicate).
  - Flag conflict when: `|t1.timestamp - t2.timestamp| ≤ 180 minutes` AND Dice/Levenshtein label similarity ≥ 0.70 AND same `accountId` (or either is null).
  - Set `preselectedKeepId` to the entry with the latest `clientUpdatedAt`.
- [x] **4.7** Integrate `ConflictDetector` into `SyncWorker.flush()` — detected clusters written to a `conflictClusters` Dexie table; sync beacon updates reactively.

### Tests
- [x] **4.8** Create `src/sync/__tests__/sync.test.ts`. Cover: queue enqueue/dequeue ordering, idempotent flush on duplicate IDs, conflict detection for time-proximate similar labels, no-conflict for dissimilar labels, `preselectedKeepId` always points to latest `clientUpdatedAt`.

**Completion criterion**: `npx vitest run` passes all sync tests. `.env.local` configured; app syncs a test transaction to Supabase dashboard. Commit: `"Phase 4: Supabase sync, mutation queue, conflict heuristics + tests"`.
