# Penny — System Context & Architecture Analysis

## 1. Executive Summary & App Purpose
**Penny** is a personal, offline-first financial ledger and expense tracker built for high-speed tracking with zero friction. It bridges the gap between structured double-entry accounting and rapid, chaotic solo logging.
- **Tech Stack:** React 19, TypeScript, Vite, Tailwind CSS v4, Dexie.js (IndexedDB), Capacitor (Android Native), Supabase (Auth + Remote Sync).
- **Primary Delivery:** Mobile Android app via Capacitor, with browser fallback.

---

## 2. Core Domain Invariants & Rules
1. **Decoupled Balance vs. Ledger:** Recording a transaction and mutating balance are optionally disjoint. Supports standard entries (`DEBIT`/`CREDIT`), `RECORD_ONLY` (logs history without touching balance), and balance-only adjustments.
2. **Balance Authoritarianism:** Direct balance overrides (`/set` or Balance Edit modal) are absolute ground truth. The system never recalculates or flags discrepancies against an overridden balance.
3. **Expression Retention:** Preserves inline arithmetic (e.g., `25+18+23 Metro` evaluates to `66` while keeping raw string `"25+18+23"` in metadata).
4. **Counterparty Debt Asymmetry:** 
   - `OWED_BY_CONTACT` (lent) deducts liquid balance on creation if `balanceDeductible: true`.
   - `OWED_TO_CONTACT` (borrowed) never deducts balance.
   - Settlement credits funds back into a chosen account.
5. **Offline-First Storage:** Dexie.js is the source of truth. All writes happen locally first; Supabase sync runs opportunistically in the background.

---

## 3. Current Implementation Status
- **Database & Repositories:** Dexie.js schema defined (`accounts`, `transactions`, `people`, `debts`, `syncQueue`, `conflictClusters`).
- **Parser Engine:** Evaluator handles compound math, fuzzy `@account` tagging, and batch multi-line paste.
- **UI & Design:** GB Garamond (headings) + Manrope (numbers/body), shadcn/ui components, responsive layout (bottom dock on mobile, carousel balances, date-grouped transaction feed, modals for edit/create/resolve).
- **Mobile Native:** Capacitor Android shell initialized (`vedantmali05.penny`), hardware status bar and keyboard listeners active.
- **Sync Engine:** Supabase sync queue with offline detection and proximity-based conflict detection.

---

## 4. New Initiative: Automated SMS Expense Detection

### 4.1 Problem & Motivation
Manual logging has high friction during busy schedules. With reliable instant SMS alerts restored on the user's new phone, automated SMS detection will capture real-world transactions as they happen.

### 4.2 Scope & Goals
- **Android Native SMS Listener:** Capture incoming bank/UPI transactional SMS locally in near real-time.
- **Pre-Ingestion Review Staging:** Transactions must NOT be auto-applied blindly. They land in an **Inbox / Review Queue** within Penny for user confirmation, categorization, and account assignment before entering the ledger.
- **Multi-Bank & Multi-SMS Handling:** 
  - User operates across 2 bank accounts.
  - One bank sends redundant notifications for a single transaction (e.g., UPI trigger + debit alert + balance update). System must deduplicate.
- **Status & Failure Filtering:**
  - Robust detection of failed vs. successful transactions (banks send SMS for declined/failed attempts).
  - Suppression of non-transactional messages: OTPs, marketing, promotional alerts, login notifications.
- **Account Routing:** Automatically suggest or map the detected transaction to the matching Penny `Account` using sender IDs or account number suffixes (e.g., `**1234`).

---

## 5. Costs & Pitfalls to Avoid
- **Zero Recurring Costs / No Paid APIs:** No paid external LLM/AI APIs or cloud parsing services for reading SMS. All parsing must run locally on-device.
- **Privacy & Security (Strict Local Processing):** Financial SMS data must never be transmitted to third parties or remote endpoints before user approval. Local parsing only.
- **Zero Battery / Background Drain:** Avoid continuous background polling or heavy persistent services that drain battery or trigger aggressive Android OEM task killers. Use standard Android broadcast receivers / Capacitor background plugins.
- **No Ledger Pollution / Ghost Records:** Failed transactions, pending authorizations, or duplicate alerts must never silently corrupt account balances or history.
- **No Token / Context Bloat:** Keep parser rules, schemas, and agent context lean and deterministic.
