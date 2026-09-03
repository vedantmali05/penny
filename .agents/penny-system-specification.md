# Penny — System Architecture & Technical Specification Document

**Product Name:** Penny — Personal Finance & Solo Ledger Manager  
**Target Platforms:** Cross-Platform Web (PWA/Desktop) & Mobile (Capacitor Android Shell)  
**Author / Engineering Context:** Core Technical & System Design  
**Version:** 1.0.0 (Production Architecture Spec)  
**Date:** August 2026  

---

## 1. Executive Summary & Core Philosophy

**Penny** is an offline-first personal financial manager and solo ledger engineered for zero-friction balance management, historical expense tracking, and counterparty debt tracking (*Owe / iOwe* system).

### Core Architectural Pillars
1. **Decoupled Balance State & Historical Ledger:** Unlike rigid double-entry accounting engines, Penny recognizes that personal finance involves external adjustments and balance reconciliations. It supports balance-deductible transactions, history-only records (`/exp-record-only`), and authoritarian direct balance overrides (`/set` style balance locking).
2. **Local-First & Resilient Offline Sync:** All local interactions write directly to an indexed client-side database (`Dexie.js` / IndexedDB). The client manages a mutation queue that syncs bi-directionally with a remote Supabase PostgreSQL backend whenever connectivity is available.
3. **Smart Conflict Resolution & Near-Duplicate Detection:** Resolves the critical offline multi-device collision problem (e.g., entering ₹50 Nashta on Web and ₹60 Nashta on Phone while offline) using heuristic proximity matching, fuzzy scoring, automated LWW (Last-Write-Wins) preselection, and an intuitive manual review screen.
4. **Fluid Inline Arithmetic:** Eliminates the mental friction of pre-calculating multi-part expenses by supporting dynamic arithmetic evaluation (e.g., `20*3 + 15 Chai @Cash`) in input fields while preserving original arithmetic strings for auditing.
5. **Mobile-First Responsive Parity:** A unified interface using a tailored design system (`shadcn/ui` Rhea tokens, GB Garamond serif headings, Manrope numeric/body font, and Lucide React icons) scaling cleanly across mobile phones, tablets, and wide desktop viewports with 1:1 functional parity.

---

## 2. Design System, Typography & UI Tokens

### 2.1 Typography System
* **Primary Headings & Brand Elements (`font-serif`):** **GB Garamond / EB Garamond**
  * Applied to: Top bar branding (`"Penny"`), modal sheet headers, section titles (`"Transactions"`, `"Manage Balances"`), and major card titles.
  * Attributes: Refined, editorial, high-contrast, timeless aesthetic.
* **Body, Form Controls & Tabular Numerics (`font-sans`):** **Manrope**
  * Applied to: Currency figures (`₹###.##`), dates, timestamps, balance indicators, badges, inputs, buttons, and arithmetic preview tags.
  * Attributes: Highly legible geometric sans with native `tabular-nums` support to ensure numbers line up across transaction feeds and balance cards.

### 2.2 Component Library & Theme Tokens
* **Base Library:** `shadcn/ui` with the **Rhea** styling variant.
* **Design Language:** Soft rounded corners (`rounded-xl` / `rounded-2xl`), subtle border lines (`border-border/60`), muted surface backgrounds (`bg-card`, `bg-muted/40`), and high-contrast active states.
* **Iconography:** `lucide-react` (standard shadcn icon suite).
  * Navigation: `House` (Home), `ArrowLeftRight` (Owe), `CircleUserRound` (You).
  * Sync Beacon: `CloudCheck` (Synced), `CloudBackup` (Queue Pending), `CloudAlert` (Conflict Detected).
  * Actions: `Plus`, `Trash2`, `Edit3`, `Check`, `RotateCcw`, `CheckCircle2`, `UserCheck`, `UserPlus`.

---

## 3. Data Architecture & Relational Schema

Penny utilizes a local IndexedDB instance managed via `Dexie.js` on both Web and Capacitor Android WebView, syncing with Supabase PostgreSQL.

### 3.1 TypeScript Domain Models

```typescript
// ==========================================
// 1. ACCOUNT & BALANCE ENTITY
// ==========================================
export type AccountPresetType = 'CASH' | 'BANK' | 'UPI_WALLET' | 'CUSTOM';

export interface Account {
  id: string;                  // Client-generated UUIDv4
  userId: string;              // Supabase auth.users ID
  name: string;                // e.g., "HDFC Bank", "Cash", "PhonePe"
  type: AccountPresetType;
  currentBalance: number;      // Evaluated operational balance
  isDefault: boolean;          // Default fallback account for untagged entries
  clientUpdatedAt: number;     // Unix timestamp (epoch ms)
  updatedAt?: string;          // ISO string from Supabase server
  isDeleted: boolean;          // Soft delete flag for sync propagation
}

// ==========================================
// 2. TRANSACTION / LEDGER ENTITY
// ==========================================
export type MutationType = 
  | 'DEBIT'                    // Standard expense: deducts from account balance
  | 'CREDIT'                   // Income / refund: adds to account balance
  | 'RECORD_ONLY';             // Ledger audit only: no balance impact

export interface Transaction {
  id: string;                  // Client-generated UUIDv4
  userId: string;
  accountId: string | null;    // Foreign key to Account (null for RECORD_ONLY)
  amount: number;              // Evaluated numeric value (e.g., 75.00)
  rawExpression?: string;      // Preserved arithmetic (e.g., "20*3 + 15")
  label: string;               // Transaction description (e.g., "Chai")
  mutationType: MutationType;
  timestamp: number;           // Transaction date/time (epoch ms)
  metadata?: {
    tagAccountName?: string;   // Original @token parsed
    sourceDevice?: string;     // e.g., "mobile-android", "web-chrome"
    conflictResolvedFrom?: string; // ID of duplicate entry if merged
  };
  clientUpdatedAt: number;     // Unix timestamp (epoch ms)
  updatedAt?: string;
  isDeleted: boolean;
}

// ==========================================
// 3. PEOPLE & COUNTERPARTY ENTITY
// ==========================================
export interface Person {
  id: string;                  // Client-generated UUIDv4
  userId: string;
  name: string;                // Contact name (e.g., "Rahul", "Priya")
  avatarSeed: string;          // Deterministic seed for mascot generator
  colorTheme: string;          // Hex or Tailwind color token (e.g., "emerald", "amber")
  clientUpdatedAt: number;
  updatedAt?: string;
  isDeleted: boolean;
}

// ==========================================
// 4. DUE / DEBT ENTITY (Asymmetric Counterparty Tracker)
// ==========================================
export type DueDirection = 
  | 'OWED_BY_CONTACT'          // You <- Contact (Receive / Lent / /owe)
  | 'OWED_TO_CONTACT';         // You -> Contact (Pay / Borrowed / /iowe)

export type DebtDirection = DueDirection;

export type DueStatus = 'UNSETTLED' | 'SETTLED';
export type DebtStatus = DueStatus;

export interface Due {
  id: string;                  // Client-generated UUIDv4
  userId: string;
  personId?: string;           // Optional legacy reference
  personName?: string;         // Direct freeform contact name string (e.g. "Rahul")
  label: string;               // Description (e.g., "Chai & Snacks", "Cab Split")
  amount: number;              // Evaluated original due amount
  remainingAmount: number;     // Remaining unsettled amount
  direction: DueDirection;
  balanceDeductible: boolean;  // True = liquid balance deducted on creation; False = [no deduct]
  status: DueStatus;
  settlementAccountId?: string;// Account credited/debited upon settlement
  settledAt?: number;          // Timestamp when marked settled
  clientUpdatedAt: number;
  updatedAt?: string;
  isDeleted: boolean;
}

export type Debt = Due;

// ==========================================
// 5. LOCAL SYNC QUEUE ENTITY
// ==========================================
export type SyncOperation = 'INSERT' | 'UPDATE' | 'DELETE';
export type SyncEntityTable = 'accounts' | 'transactions' | 'debts' | 'people';

export interface SyncQueueItem {
  queueId: string;             // UUIDv4
  entityId: string;            // Primary key of the record
  tableName: SyncEntityTable;
  operation: SyncOperation;
  payload: any;                // JSON snapshot of the mutation
  timestamp: number;
  attempts: number;
  lastError?: string;
}

// ==========================================
// 6. SYNC CONFLICT CANDIDATE ENTITY
// ==========================================
export interface ConflictCluster {
  clusterId: string;
  originalTransaction: Transaction;
  incomingTransaction: Transaction;
  similarityScore: number;     // Levenshtein / Dice coefficient (0.0 to 1.0)
  timeDeltaMinutes: number;
  preselectedKeepId: string;   // Auto-selected via latest clientUpdatedAt
  status: 'PENDING' | 'RESOLVED';
}
```

---

### 3.2 Supabase PostgreSQL Schema (DDL)

```sql
-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Accounts Table
CREATE TABLE public.accounts (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'CUSTOM',
  current_balance NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  client_updated_at BIGINT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

-- 2. People Table
CREATE TABLE public.people (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  avatar_seed TEXT NOT NULL,
  color_theme TEXT NOT NULL,
  client_updated_at BIGINT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

-- 3. Transactions Table
CREATE TABLE public.transactions (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
  amount NUMERIC(12, 2) NOT NULL,
  raw_expression TEXT,
  label TEXT NOT NULL,
  mutation_type TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  timestamp BIGINT NOT NULL,
  client_updated_at BIGINT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

-- 4. Debts Table
CREATE TABLE public.debts (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  person_id UUID REFERENCES public.people(id) ON DELETE CASCADE NOT NULL,
  label TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL,
  remaining_amount NUMERIC(12, 2) NOT NULL,
  direction TEXT NOT NULL,
  balance_deductible BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'UNSETTLED',
  settlement_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
  settled_at BIGINT,
  client_updated_at BIGINT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

-- Row Level Security (RLS) Policies
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.people ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.debts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can access their own accounts" 
  ON public.accounts FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can access their own people" 
  ON public.people FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can access their own transactions" 
  ON public.transactions FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can access their own debts" 
  ON public.debts FOR ALL USING (auth.uid() = user_id);

-- Realtime Configuration
ALTER PUBLICATION supabase_realtime ADD TABLE public.accounts, public.people, public.transactions, public.debts;
```

---

## 4. Parser & Inline Arithmetic Engine

Penny provides high-speed GUI input fields supporting inline arithmetic calculations, label extraction, and account assignment via `@` tokens. (Note: Chatbot-style `/` slash prefixes are omitted in favor of modern GUI controls).

### 4.1 Parser Grammar & Syntax Rules
```
Input Expression Grammar:
Pattern: ^([0-9+\-*/.\s()]+)\s+(.+?)(?:\s+@([a-zA-Z0-9_-]+))?$
```

* **Arithmetic Token (Prefix):**
  * Matches arithmetic equations composed of integers, decimals, spaces, and operators: `+`, `-`, `*`.
  * Evaluated safely using mathematical operator precedence (multiplication evaluated before addition/subtraction).
* **Label Token (Middle):**
  * Any text following the arithmetic expression representing the expense item description.
* **Account Token (Suffix with `@`):**
  * An optional `@AccountName` token anywhere in the string.
  * Matched against existing `Account.name` entries (case-insensitive fuzzy match).
  * If omitted, routes automatically to the account marked `isDefault: true`.

### 4.2 Parser Evaluation Examples

| User Input String | Evaluated Amount | `rawExpression` | Parsed Label | Target Account |
| :--- | :--- | :--- | :--- | :--- |
| `20*3 + 15 Chai @Cash` | `75.00` | `"20*3 + 15"` | `"Chai"` | `"Cash"` |
| `170 Oats + Dahi` | `170.00` | `undefined` | `"Oats + Dahi"` | *Default Account* |
| `25+18+23 Metro @Bank` | `66.00` | `"25+18+23"` | `"Metro"` | `"Bank"` |
| `500 Petrol` | `500.00` | `undefined` | `"Petrol"` | *Default Account* |

---

## 5. Storage, Capacitor Shell & Multi-Device Sync Protocol

### 5.1 Local Persistence Engine (Dexie.js)
* Works identically across standard web browsers (IndexedDB) and native Android WebViews (`@capacitor/app`).
* Requires zero native Android build bridges or C++ SQLite compilers, ensuring fast load times and clean PWA/bundle parity.

```typescript
import Dexie, { Table } from 'dexie';

export class PennyDatabase extends Dexie {
  accounts!: Table<Account, string>;
  transactions!: Table<Transaction, string>;
  debts!: Table<Debt, string>;
  people!: Table<Person, string>;
  syncQueue!: Table<SyncQueueItem, string>;

  constructor() {
    super('PennyDB');
    this.version(1).stores({
      accounts: 'id, userId, isDefault, isDeleted, clientUpdatedAt',
      transactions: 'id, userId, accountId, timestamp, isDeleted, clientUpdatedAt',
      debts: 'id, userId, personId, status, direction, isDeleted, clientUpdatedAt',
      people: 'id, userId, isDeleted, clientUpdatedAt',
      syncQueue: 'queueId, entityId, tableName, timestamp'
    });
  }
}
export const db = new PennyDatabase();
```

### 5.2 Capacitor Android Shell Configuration
* **Status Bar:** Configured via `@capacitor/status-bar` to use overlay style with transparent status bar tokens that adapt to light and dark theme surfaces.
* **Keyboard Management:** Configured via `@capacitor/keyboard` with mode `KeyboardResize.Body`. Entering transaction numbers automatically shifts the bottom dock and modal buttons above the virtual keyboard without obscuring inputs.
* **Lifecycle Listeners:**
  * `App.addListener('appStateChange', ({ isActive }) => ...)`: On `isActive: true` (app foregrounded), triggers an immediate background delta sync.
  * `window.addEventListener('online', () => ...)`: Auto-flushes pending items in `syncQueue`.

---

### 5.3 Offline Multi-Device Conflict Engine & Manual Review Protocol

#### The Problem Scenario
A user goes offline on their Phone and logs `60 Nashta`. Simultaneously, on Web, they logged `50 Nashta` earlier. If the system simply appends both, ₹110 is deducted instead of the intended ₹60. If the system strictly uses automatic Last-Write-Wins, distinct legitimate purchases made around the same time might be discarded silently.

#### The Heuristic Pipeline

```
              Incoming Remote Mutation
                         │
                         ▼
        Exact Match (ID / Timestamp / Amount)?
        ├── YES ──► Auto-Discard (Duplicate already committed)
        │
        └── NO ───► Conflict Detection Heuristics:
                     1. Time Proximity: |t1 - t2| <= 3 Hours
                     2. Fuzzy Text Match: Dice/Levenshtein Score >= 0.70
                     3. Account Match: Same Account or Unassigned
                         │
                         ├── Score < 0.70 ──► Auto-Commit (Distinct entries)
                         │
                         └── Score >= 0.70 ─► Flag Conflict Cluster
                                              ├── Trigger CloudAlert Beacon
                                              └── Open Conflict Resolution Card
```

#### Automated Preselection & Conflict Review UI
1. **Cloud Sync Beacon State:** The header beacon icon switches immediately from `CloudCheck` to `CloudAlert` (amber/red indicator).
2. **Preselection Heuristic:** The review screen automatically preselects the entry with the **latest `clientUpdatedAt`** timestamp (e.g., `₹60 Nashta` logged at 10:15 AM on Phone is preselected to keep; `₹50 Nashta` logged at 09:45 AM on Web is preselected to discard).
3. **User Controls:**
   * `[✓] Keep Selected Only` (Marks unselected entry as `isDeleted: true` with audit tag `discarded_via_conflict_resolution`).
   * `[ ] Keep Both as Separate Transactions` (Commits both entries as valid independent expenditures).

---

## 6. Mobile-First Screens & Component Specifications

```
Mobile Viewport Architecture (< 768px):
┌─────────────────────────────────────────────────────────────┐
│ Header: "Penny" (GB Garamond)    [Cloud Sync Status Beacon] │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│                    Active Tab Main View                     │
│               [Home Tab | Owe Tab | You Tab]                │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│ Fixed Bottom Navigation Dock:                               │
│   [House] Home     │   [ArrowLeftRight] Owe   │  [User] You │
└─────────────────────────────────────────────────────────────┘
```

---

### 6.1 Top Header & Bottom Dock

#### Top App Header
* **Branding:** `"Penny"` left-aligned in GB Garamond semibold.
* **Sync Beacon Button:** Right-aligned icon trigger:
  * `CloudCheck` (Lucide): Fully synchronized with Supabase.
  * `CloudBackup` (Lucide): Mutations queued locally (`N` items pending upload).
  * `CloudAlert` (Lucide): 1 or more conflict clusters require review.
  * **Interaction:** Clicking opens the **Status & Conflict Resolution Page**.

#### Bottom Navigation Dock
* **`Home` Tab:** `lucide-react/house` icon + `"Home"` label.
* **`Owe` Tab:** `lucide-react/arrow-left-right` icon + `"Owe"` label.
* **`You` Tab:** `lucide-react/circle-user-round` icon + `"You"` label.

---

### 6.2 Home Tab Viewport

#### 1. Home Main View
* **Balances Section:**
  * Contains `<BalancesCardCarousel/>`.
  * First card (Index 0): **Total Balance Card** (highlighted in primary theme fill with large Manrope bold font).
  * Subsequent cards: Individual account balances (`Bank Account`, `Cash`, `PhonePe`, custom accounts).
* **Transactions Section:**
  * **Sticky Section Header:**
    * Left: `"Transactions"` title in GB Garamond.
    * Right: `+ Add New Transaction` button (`shadcn/ui` Button, primary variant).
  * **Transaction Feed:**
    * Grouped reverse-chronologically by formatted date string (`DDD, Mon DD, YYYY`). Days with zero activity are completely suppressed.
    * Day subtotal rendered in muted Manrope tabular text on the date header line.
    * Iterates and renders a list of `<TransactionItem/>` components.

#### 2. Manage Balances View
* Accessible via the `"Manage"` button on the Balances Card Carousel.
* Renders a full vertical list of `<BalanceCard variant="Row"/>` items.
* Includes a `+ Add New Account` button.

#### 3. Balance Edit & Lock Modal (Drawer / Dialog)
* **Preset Account Selector:** Pills for `Cash`, `Bank Account`, `UPI / Wallet`, or custom name input.
* **Balance Amount Input:** Numeric pad input supporting direct absolute balance overrides (`/set` operation).
* **Default Toggle:** Switch to mark account as the default fallback for untagged transactions.

#### 4. Transaction Edit Modal (Drawer / Dialog)
* **Transaction Label Input:** Input field supporting inline arithmetic and `@account` tags (e.g., `20*3 + 15 Chai @Cash`).
* **Amount:** Evaluated numeric field with live arithmetic preview tag.
* **Mutation Type Selector:** Segmented toggle for `Debit (-)` vs `Credit (+)`.
* **Select Balance:** Embeds `<BalanceCardSelector/>`.
* **Date & Time Picker:** Pre-filled to current system time, editable for backdated logs.
* **Record Only Toggle:** Switch to log expense to audit history without deducting operational account balance (`RECORD_ONLY`).

---

### 6.3 Owe Tab Viewport

#### 1. Owe Main View
* **Owe Activity List:**
  * Feed of active counterparty debt records sorted reverse-chronologically.
  * Checkbox on each item to initiate the resolution flow.
  * Status badges:
    * `You -> User B` with `[Pay]` badge (Liability / /iowe).
    * `You <- User B` with `[Receive]` badge (Receivable / /owe).

```
Owe Item Visual Representation:
┌─────────────────────────────────────────────────────────────┐
│ [ ] Chai & Snacks                            ₹120.00        │
│     You <- Rahul (Receive badge)             14 Aug, 2026   │
├─────────────────────────────────────────────────────────────┤
│ [ ] Shared Cab Split                          ₹85.00        │
│     You -> Priya (Pay badge)                 12 Aug, 2026   │
└─────────────────────────────────────────────────────────────┘
```

* **Action Button:** Sticky floating or header `+ Create Owe` button.

#### 2. Create / Edit Owe Modal
* **Amount Input:** Evaluated numeric amount.
* **Label Input:** Reason / expenditure description.
* **Owe / iOwe Toggle:** Segmented button (`Receive from Contact` vs `Pay to Contact`).
* **Balance Impact Switch:** Deduct from liquid balance now (standard `/owe`) vs non-cashflow obligation (`balanceDeductible = false`).
* **Counterparty Field:** Embeds `<PeopleCombobox/>`.

#### 3. Resolve Owe Modal (Settlement)
* Triggered when checking an unsettled debt item.
* **Destination / Source Account Selector:** Embeds `<BalanceCardSelector/>` to specify which account receives the credited funds or pays out the liability.
* **Done Button:** Commits settlement, updates debt status to `SETTLED`, mutates account balance, writes settlement transaction record, and fires toast: `Balance updated 👍`.

---

### 6.4 Status & Conflict Resolution Page

* Triggered via Header Cloud Beacon.
* **Sync Health Overview:** Network status badge (`Online` / `Offline`), last synced timestamp, and count of local pending mutations.
* **Manual Sync Trigger:** `[Sync Now]` button to force flush the local `Dexie.js` queue.
* **Conflict Resolution Cards:**
  * Renders list of detected near-duplicate clusters.
  * Radio card selection showing timestamp, amount, label, and origin device.
  * Defaults to pre-selecting the latest `clientUpdatedAt` record.
  * Actions: `[Keep Selected Only]` or `[Keep Both as Separate]`.

---

## 7. Atomic Component Hierarchy & Specifications

### 7.1 Balances & Accounts Components

#### `<BalancesCardCarousel/>`
* **Props:** `accounts: Account[]`, `totalBalance: number`, `onManageClick: () => void`.
* **Behavior:** Smooth horizontal swipe carousel (`overflow-x-auto`, `scroll-snap-type-x mandatory`).
* **Structure:**
  * Index 0: Fixed Total Funds card (`bg-primary text-primary-foreground`).
  * Index 1..N: Individual `<BalanceCard variant="Card"/>` components.
  * Trailing Item: Manage Balances action card.

#### `<BalanceCard/>`
* **Props:**
  * `amount: number`
  * `label: string` (e.g., "Cash", "HDFC Bank")
  * `variant: "Card" | "Row" | "Compact"`
  * `selectable?: boolean`
  * `isSelected?: boolean`
  * `onSelect?: () => void`
* **Variants:**
  * `Card`: Prominent card for horizontal carousel.
  * `Row`: Full-width tabular row for Manage Balances view.
  * `Compact`: Dense chip containing mini icon, label, and balance for selectors.

#### `<BalanceCardSelector/>`
* **Props:** `selectedAccountId: string | null`, `onSelect: (id: string) => void`.
* **Behavior:** Renders available accounts using `<BalanceCard variant="Compact" selectable={true}/>` with visual checkmark indicator.

---

### 7.2 Transaction Components

#### `<TransactionItem/>`
* **Props:** `transaction: Transaction`, `accountName?: string`, `onEdit?: () => void`.
* **Layout Structure:**
```
┌─────────────────────────────────────────────────────────────┐
│ [Label of Transaction]                     [+ / -] ₹###.##  │
│ Date & Time (Manrope muted)         [Balance Name Chip]     │
│ (Optional sub-text: 20*3 + 15)                              │
└─────────────────────────────────────────────────────────────┘
```
* **Styling Rules:**
  * Amount formatted in Manrope bold tabular numerals.
  * Negative / Debit: standard foreground text.
  * Positive / Credit: `text-emerald-500` / green accent.
  * Sub-text: If `rawExpression` exists, render in muted monospace/tabular font below label.

---

### 7.3 People & Counterparty Components

#### `<ExistingPeopleList/>`
* **Props:** `people: Person[]`, `selectedPersonId?: string`, `onSelect: (person: Person) => void`, `multiselect?: boolean`.
* **Behavior:** Vertical scroll list showing person mascot avatar, theme color ring, contact name, and selection radio/checkbox.

#### `<CreateNewPerson/>`
* **Props:** `onCreate: (person: Person) => void`.
* **Behavior:** Input for person name; auto-generates mascot identifier and assigns deterministic pastel theme color.

#### `<PeopleCombobox/>`
* **Props:** `value: string | null`, `onChange: (personId: string) => void`.
* **Behavior:** `shadcn/ui` Popover + Command autocomplete combobox embedding `<ExistingPeopleList/>` and `+ Create New Person` action button.

---

## 8. Responsive Viewport Scaling & Layout Parity

To ensure seamless usability across all device form factors while maintaining **1:1 strict functional parity** (no extra non-core features like analytics):

```
Responsive Viewport Matrix:
┌─────────────────┬───────────────────────────────────┬─────────────────────────────────┐
│ Viewport        │ Navigation Structure              │ Content Layout                  │
├─────────────────┼───────────────────────────────────┼─────────────────────────────────┤
│ Mobile (<768px) │ Fixed Bottom Dock (3 Tabs)        │ 1-Column Feed with Carousel     │
│ Tablet (768-1024│ Collapsed Left Nav Rail           │ 2-Column Split: Balances | Feed │
│ Desktop (>1024) │ Expanded Left Sidebar (240px)     │ 3-Pane Balanced Dashboard       │
└─────────────────┴───────────────────────────────────┴─────────────────────────────────┘
```

---

### 8.1 Tablet Viewport Layout (`768px – 1024px`)

```
┌────┬────────────────────────────────────────────────────────┐
│    │ Header: "Penny"            [Cloud Sync Status Beacon]  │
│    ├───────────────────────────┬────────────────────────────┤
│ N  │ Left Column (40%)         │ Right Column (60%)         │
│ A  │ ───────────────────────── │ ────────────────────────── │
│ V  │ Balances Section          │ [Active Tab Main Feed]     │
│    │ • Total Balance Hero Card │                            │
│ R  │ • 2x2 Grid Balance Cards  │ If Home Tab:               │
│ A  │ • [Manage Balances] btn   │ • Sticky "Transactions"    │
│ I  │                           │   Header + [Add New] btn   │
│ L  │                           │ • List of Transaction Items│
│    │                           │                            │
│    │                           │ If Owe Tab:                │
│    │                           │ • Owe List (Pay/Receive)   │
│    │                           │ • [+ Create Owe] btn       │
└────┴───────────────────────────┴────────────────────────────┘
```

* **Left Navigation Rail:** Replaces the mobile bottom dock with a slim 48px vertical rail containing `House`, `ArrowLeftRight`, and `CircleUserRound` icons.
* **Balances Hub (Left Column):** Converts horizontal carousel into a vertical stacked list or 2-column grid.
* **Activity View (Right Column):** Renders the active tab stream (Transactions Feed or Owe List).
* **Modals & Drawers:** Transaction edit and settlement views open as right-side slide-over sheets (`shadcn/ui` Sheet) rather than bottom drawers.

---

### 8.2 Desktop Viewport Layout (`> 1024px`)

```
┌─────────────────────────────────────────────────────────────┐
│ Header: "Penny" (GB Garamond)    [Cloud Sync Status Beacon] │
├──────────────┬────────────────────────┬─────────────────────┤
│ Left Sidebar │ Center Pane (45%)      │ Right Pane (35%)    │
├──────────────┼────────────────────────┼─────────────────────┤
│ [House] Home │ Balances Section       │ Active Tab Feed     │
│ [Arrow] Owe  │ • Total Balance Card   │                     │
│ [User]  You  │ • Grid of Balance Cards│ If Home:            │
│              │ • [Manage Balances]    │ • Transactions Feed │
│              │                        │ • [+ Add New]       │
│              │                        │                     │
│              │                        │ If Owe:             │
│              │                        │ • Owe List Feed     │
│              │                        │ • [+ Create Owe]    │
└──────────────┴────────────────────────┴─────────────────────┘
```

* **Expanded Left Sidebar:** 240px persistent sidebar displaying app branding, navigation tabs with text labels, and active user profile.
* **Balanced Dual-Pane Workspace (Max-Width 1200px Centered):**
  * **Center Pane:** Balances Card Grid with total balance header card and inline balance override controls.
  * **Right Pane:** Scrollable Transactions Feed or Owe Counterparty Feed with date headers and action triggers.
* **Modals:** Center modal dialogs (`shadcn/ui` Dialog) for transaction editing, Owe creation, and conflict review.

---

## 9. Verification & Acceptance Checklist

| Module | Verification Test Case | Expected Behavior |
| :--- | :--- | :--- |
| **Domain Model** | Direct Balance Override | Invoking `/set` or editing balance overrides account balance without requiring retroactive ledger recalculations. |
| **Inline Parser** | `20*3 + 15 Chai @Cash` | Evaluates amount to `₹75.00`, sets label to `"Chai"`, targets `"Cash"`, and preserves `"20*3 + 15"` in metadata. |
| **Asymmetric Debt** | Create `/owe` vs `[no deduct]` | Standard `/owe` deducts account balance immediately; `[no deduct]` logs counterparty liability without mutating liquid balance. |
| **Debt Settlement** | Settle Debt Flow | Marking debt settled updates status, triggers `<BalanceCardSelector/>`, credits target account, and shows toast: `Balance updated 👍`. |
| **Offline Sync** | Airplane Mode Mutation | Record created offline writes immediately to Dexie.js; beacon switches to `CloudBackup` with pending count. |
| **Conflict Detection**| Concurrent `50` vs `60` Nashta | Flags conflict cluster, switches beacon to `CloudAlert`, and opens review dialog preselecting latest entry. |
| **Responsive Parity** | Mobile to Tablet/Desktop | Layout shifts from bottom dock to left rail/sidebar and 2/3 pane views while keeping identical core feature set. |

---