# **Expense Tracker System Analysis & Architecture Specification**

## **1\. Historical Context: What Has Been Done**

The existing system operates as a stateful, text-driven personal ledger designed for solo financial tracking. It was initially operated through conversational prompt sessions and later codified into an agentic "Skill" specification with persistent session storage.

### **1.1 Core Functional Domains Identified**

* **Multi-Account Balance Management:** Tracking isolated account balances (initially binary Online vs. Cash, subsequently expanded to arbitrary accounts like HDFC, PhonePe, Paytm) alongside an aggregated total balance.  
* **Dual-Layer Expense Logging:**  
  * Standard logging (/exp): Simultaneously records an expense to the date-indexed ledger and deducts the corresponding amount from an account balance.  
  * History-only logging (/exp-record-only): Writes to the historical expense ledger without modifying account balances (used for reconciling past or externally settled expenditures).  
* **Counterparty Debt Tracking (Owe / IOwe System):**  
  * Tracking money lent (/owe): Deducts current account balance and establishes an unsettled receivable claim against a contact.  
  * Tracking money borrowed (/iowe): Registers an unsettled payable liability.  
  * Non-cashflow debt logging (/owe-record-only): Logs counterparty obligations without executing a balance deduction (\[no deduct\] flag).  
  * Settlement resolution (/settle): Resolves obligations, with standard debts crediting back to liquid balances upon return.  
* **Direct Balance Mutations & Reconciliation:**  
  * Silent balance adjustments (/credit, /debit): Directly mutates account balances without leaving an expense history entry.  
  * Balance Overrides (/set): Absolute state override mechanism where the user declares the true balance, bypassing calculation history.  
  * Inter-Account Transfers (/transfer): Moves liquidity across accounts with net-zero effect on total funds.  
* **Ledger Aggregation & History Presentation:**  
  * Reverse-chronological feed grouped by date (DDD, Mon DD, YYYY).  
  * Suppression of inactive/empty days.  
  * Mode switching between clean view (label \+ amount) and annotated view (label \+ amount \+ account tag).  
  * In-line arithmetic retention for multi-part purchases (e.g., storing 25+18+23 Metro as evaluated ₹66 while preserving the component string).  
* **Onboarding & Initialization Protocol:**  
  * Structured 3-step conversational wizard: multi-account entry ![][image1] default account assignment ![][image1] syntax/action cheatsheet display.

## **2\. Identified Patterns & Operational Behaviors**

### **2.1 State Decoupling Pattern**

The system explicitly decouples the **Balance State** from the **Historical Ledger State**:

* ![][image2]**Pattern:** Transactions are treated as independent events where ledger recording and balance mutation are optionally disjoint.  
* **Implication:** The system does not enforce strict double-entry invariants across the board. It supports "balance-only mutations" (adjustments/credits without history) and "history-only entries" (ledger entries without balance impact).

### **2.2 Balance Authoritarianism (Override-First Model)**

* **Pattern:** The user's explicitly declared balance (/set) acts as the immutable ground truth.  
* **Implication:** The system never attempts to retroactively re-calculate or flag discrepancies between logged history and a forced balance override. Historical ledger entries serve an analytical/auditing role, while the account balances serve an operational reality role.

### **2.3 Compound Arithmetic and Batch Ingestion**

* **Pattern:** The user frequently inputs multi-line entries spanning multiple dates and items containing un-evaluated mathematical expressions (e.g., 170 Oats \+ Dahi, 25+18+23 Metro).  
* **Implication:** Input ingestion must handle continuous batch parsing, tokenize mixed strings containing arithmetic operators, calculate sums, and preserve the original equation as metadata.

### **2.4 Debt Lifecycle & Asymmetric Deduction**

* **Pattern:**  
  * Lending cash (/owe) represents a cash outflow; it leaves liquid balance immediately.  
  * Settling a debt (/settle) represents a cash inflow, returning funds to the default account.  
  * \[no deduct\] tags designate debts created outside the tracked liquid ecosystem.  
* **Implication:** Debt entities require explicit state flags determining whether balance restoration occurs upon state transitions (active ![][image1] settled).

### **2.5 LLM Interface Friction & Failure Modes**

Observations from the transition from raw prompts to agent skills reveal significant operational friction in conversational AI runtimes:

* **Initialization Latency:** LLM state-checking often causes silent loads or irrelevant system-status replies (e.g., "State found. Ready to go").  
* **Verbosity Creep:** Natural language conversational filler degrades high-speed logging efficiency.  
* **Non-Deterministic Syntax Parsing:** Natural variations in command formatting, spaces, or hyphenated aliases lead to missed balance updates.

## **3\. Conclusions for Dedicated App Architecture**

### **3.1 Entity & Data Model Architecture**

The app must be structured around four interconnected entities:

1. **Account Entity:**  
   * Identifier, Name, Current Balance, Default Flag, Timestamp.  
2. **Transaction / Ledger Entity:**  
   * Identifier, Date, Account ID (nullable for legacy/untracked modes), Amount (evaluated), Expression Metadata (e.g., 25+18+23), Label/Category, Mutation Type (LedgerOnly, BalanceDeduct, BalanceCredit, Transfer).  
3. **Debt/Counterparty Entity:**  
   * Identifier, Contact Name, Direction (OwedByContact / OwedToContact), Amount, BalanceDeductible (Boolean), Status (Unsettled, PartiallySettled, Settled), Linked Transactions.  
4. **Transfer/Adjustment Record:**  
   * Source Account ID, Destination Account ID, Amount, Timestamp.

### **3.2 Input Engine & Parser Requirements**

* **Quick-Input Parser (CLI/Slash Engine):** The user relies heavily on compact syntax (/exp, /owe, /set). The application interface requires a single-line command bar or natural quick-entry field supporting shorthand entry and arithmetic evaluation.  
* **Multi-Line Batch Parsing:** Direct support for pasting multi-line dated text directly into the input buffer, parsing each line into individual records sequentially.  
* **Fallback Defaults:** Any entry lacking an account tag must automatically route through the configured default\_account.

### **3.3 UI / UX Paradigms**

* **Zero-Friction Dashboards:** Permanent display of aggregated balances (Total \+ Account Breakdown) and pending debts at the viewport top.  
* **Reverse-Chronological Stream:** Single-view unified timeline grouping expenses by date, omitting zero-activity days, with instant toggles for account tags (history-modes).  
* **Brevity & Feedback:** Ultra-fast micro-feedback loops (e.g., instant optimistic UI updates and minimal confirmation toasts like Saved 👍).  
* **Independent Balance Lock Interface:** Dedicated override controls allowing direct balance setting without creating mock transactions.

[image1]: <data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABUAAAAZCAYAAADe1WXtAAAAhUlEQVR4XmNgGAWjgCQgLS0tgy5GMZCVlQ0HUozo4pQCdhkZGU90QYqBnJzcESDeiS5OERAXFxcDGnpUSkpKA10ODOTl5WvJwUBDG4H4MZBdjW4muYAZaOAaYNhyokuQDYAGLgTiXejiFAGgl73RxSgCwMTvyEDtdApM/DroYqNgFAw1AADzbBnxEmonQgAAAABJRU5ErkJggg==>

[image2]: <data:image/png;base64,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>