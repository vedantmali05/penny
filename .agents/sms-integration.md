# Penny — SMS Expense Detection: Integration Plan

> **Status: PLAN — awaiting approval. No code has been written.**
> Authored from: master plan v2 + live codebase audit + user grilling session (2026-11-28).
> Updated: real SMS samples added for BOM (8 messages, 3 template types) and HDFC (1 message, 1 template type).

---

## 1. What We Are Building

A fully local, privacy-first SMS pipeline that:
1. Captures incoming bank SMS on Android via a custom Capacitor Kotlin plugin.
2. Parses, deduplicates, and classifies events entirely in TypeScript.
3. Stages parsed candidates in a **Review Inbox** (new 3rd tab in `MobileNav`).
4. On user approval, opens the existing `TransactionEditModal` **prefilled** — no new save path, the existing repository layer is authoritative.

No auto-approve. No SMS ever touches the ledger directly. No network calls in any SMS module.

---

## 2. Ground-Truth Facts (from grilling + codebase)

| Fact | Detail |
|---|---|
| **Banks** | HDFC Bank + Bank of Maharashtra (BOM) |
| **SIM setup** | Both on same SIM — no subscriptionId shortcut for account routing |
| **BOM samples** | 3 template types: UPI debit, UPI credit, UPI Lite top-up (8 real SMS confirmed) |
| **HDFC samples** | 1 template type: UPI sent (1 real SMS confirmed, more formats TBD) |
| **Duplicate issue** | Identical SMS body delivered twice by carrier — same RRN, same sender |
| **UPI Lite** | BOM sends separate SMS for Lite top-ups (Bank → Lite). Treated as DEBIT from BOM account. No suffix in Lite SMS — mapped to BOM by sender ID alone. |
| **Account relationship** | HDFC and BOM are independent. Each bank SMS maps to its own Penny account. No cross-bank correlation ever needed. |
| **Android version** | Android 15 (API 35) |
| **Delivery model** | Sideloaded APK — no Play Store policy risk |
| **UI home** | Third tab in `MobileNav` — badge-gated, only visible when pending candidates exist |
| **TabType** | Currently `'home' \| 'due'` in `src/types/index.ts` — needs `'inbox'` added |

---

## 3. Architecture Overview

```
Android SMS
    │
    ▼
SmsReceiver.kt  ──────────────────────────────────────────────────
  • Allowlist filter (senders stored in SharedPreferences)          │  KOTLIN
  • Multipart SMS join (getMessagesFromIntent)                      │  LAYER
  • goAsync() — write to SmsQueue.kt, return fast                   │
    │                                                               │
    ▼                                                            ───┘
SmsCapturePlugin.kt
  • getPending({limit})
  • ack({ids[]})
  • addListener('smsQueued')   ← fired when app is foregrounded with pending items

    │
    ▼  TypeScript boundary
SmsIngestService.ts  (runs on app start, resume, 'smsQueued' event)
    │
    ├─ 1. Drain native queue (ordered, idempotent on bodyHash)
    ├─ 2. Normalize
    ├─ 3. BankMatcher → BankProfile config lookup
    ├─ 4. TemplateMatcher → named-group regex extraction
    ├─ 5. Classify EventType
    ├─ 6. Correlate (RRN-first, then body-hash dedup)
    ├─ 7. Resolve Account (suffix → smsAccountMap → ask user)
    ├─ 8. Upsert SmsCandidate in Dexie
    └─ 9. Ack native queue (only after Dexie commit)

    │
    ▼
Dexie tables: smsEvents + smsCandidates + smsAccountMap
    │
    ▼
Review Inbox (InboxTab.tsx)
    │  user Approve → opens TransactionEditModal prefilled
    │  user Reject  → candidate.state = REJECTED
    │  user Dismiss → candidate.state = DISMISSED
    ▼
TransactionRepository.addTransaction()   ← existing, unchanged
```

---

## 4. Event Types & Classification

```
DEBIT_CONFIRMED   — debited / deducted / sent / paid
CREDIT_CONFIRMED  — credited / received
FAILED            — failed / declined / unsuccessful / insufficient
REVERSED          — reversed / refunded (creates "needs attention" if already approved)
BALANCE_ONLY      — only contains balance, no debit/credit signal
IGNORE            — OTP / promo / login / marketing → body NOT stored
UNKNOWN           — allowlisted sender but no template matches → minimal record, not shown as ready
```

**Precedence rule (applied in order):**
1. IGNORE signals (OTP: `is your OTP`, marketing keywords) → `IGNORE`, stop.
2. Negative signals (`failed`, `declined`, `unsuccessful`, `reversed`, `insufficient`) → `FAILED` or `REVERSED`.
3. Confirmation signals (`debited`, `credited`, `sent`, `paid`, `received`) → `DEBIT_CONFIRMED` or `CREDIT_CONFIRMED`.
4. Balance-only → `BALANCE_ONLY`.
5. Else → `UNKNOWN`.

A `FAILED` candidate **never** becomes a ledger entry under any path.

---

## 5. BankProfile Config — Real Patterns from Actual SMS

> All regexes are derived directly from the 9 real SMS samples provided. Named groups are the extraction contract.

### BOM — Bank of Maharashtra

**Android sender ID:** Likely `BMBANK`, `BOMBNK`, or `MAHABK` — confirm in P0 spike by logging `sender` field. The message body always ends with `-Bank of Maharashtra` or `- Bank of Maharashtra` as a secondary fallback match.

#### Template 1 — UPI Debit (`bom-upi-debit`)
```
Corpus: A/c X4148 debited by Rs. 40.00 for UPI payment to VENDEKIN TECHNO on 23-Nov-26 RRN: 632796969274. if not you...
        A/c X4148 debited by Rs. 38.00 for UPI payment to HungerBox on 25-Nov-26 RRN: 669590474645. if not you...
        A/c X4148 debited by Rs. 92.00 for UPI payment to HungerBox on 24-Nov-26 RRN: 669486517217. if not you...
        A/c X4148 debited by Rs. 70.83 for UPI payment to PUNE MAHANAGAR  on 22-Nov-26 RRN: 669258758955. if not you...
```
```ts
{
  id: 'bom-upi-debit',
  eventType: 'DEBIT_CONFIRMED',
  regex: /A\/c\s+(?<suffix>\w+)\s+debited by\s+Rs\.\s*(?<amount>[\d,]+\.?\d*)\s+for UPI payment to\s+(?<counterparty>.+?)\s+on\s+[\d\-]+\s+RRN:\s*(?<refId>\d+)/i,
  // Extracts: suffix="X4148", amount="70.83", counterparty="PUNE MAHANAGAR", refId="669258758955"
}
```

#### Template 2 — UPI Credit (`bom-upi-credit`)
```
Corpus: A/c X4148 credited with Rs. 500.00 on 18-Nov-26 from PADMA RRN: 632241626326 -Bank of Maharashtra
        A/c X4148 credited with Rs. 1000.00 on 22-Nov-26 from NANDKISHOR LAXM RRN: 632604605401 -Bank of Maharashtra
```
```ts
{
  id: 'bom-upi-credit',
  eventType: 'CREDIT_CONFIRMED',
  regex: /A\/c\s+(?<suffix>\w+)\s+credited with\s+Rs\.\s*(?<amount>[\d,]+\.?\d*)\s+on\s+[\d\-]+\s+from\s+(?<counterparty>.+?)\s+RRN:\s*(?<refId>\d+)/i,
  // Extracts: suffix="X4148", amount="500.00", counterparty="PADMA", refId="632241626326"
}
```

#### Template 3 — UPI Lite Top-up (`bom-upi-lite-topup`)
```
Corpus: UPI LITE Top-up amounting to Rs. 500.00  has been successful. RRN : 102643655844 - Bank of Maharashtra
        UPI LITE Top-up amounting to Rs. 60.00  has been successful. RRN : 116286374519 - Bank of Maharashtra
```
```ts
{
  id: 'bom-upi-lite-topup',
  eventType: 'DEBIT_CONFIRMED',           // Money leaves BOM → goes to UPI Lite wallet
  regex: /UPI LITE Top-up amounting to\s+Rs\.\s*(?<amount>[\d,]+\.?\d*)\s+has been successful\.\s+RRN\s*:\s*(?<refId>\d+)/i,
  // Extracts: amount="500.00", refId="102643655844"
  // NOTE: No suffix in this SMS. Account resolved by sender ID alone → mapped to BOM account.
  // counterparty is hardcoded to "UPI Lite" in the extractor.
}
```

> [!IMPORTANT]
> **UPI Lite top-up has no account suffix in the SMS body.** `SmsAccountResolver` must map it via sender ID alone (not `senderId+suffix`). A special `SmsAccountMap` entry with `suffix: undefined` handles this — first time the user is asked which account is their BOM account, it's stored permanently.

> [!NOTE]
> **Why UPI Lite is DEBIT_CONFIRMED:** Money physically leaves the BOM linked account and loads into the UPI Lite balance (a prepaid sub-wallet). From Penny's perspective, this is a real cash outflow from BOM. The user confirmed: "UPI Lite should be counted." If the user later transfers UPI Lite balance back to bank, BOM will send a CREDIT SMS which Template 2 already handles.

---

### HDFC — HDFC Bank

**Android sender ID:** Likely `HDFCBK` or `HDFC` — confirm in P0.

#### Template 1 — UPI Sent (`hdfc-upi-sent`)
```
Corpus: Sent Rs.199.00\nFrom HDFC Bank A/C *6661\nTo Mr VEDANT NANDKISHOR MALI\nOn 28/11/26\nRef 133445263909\nNot You?\nCall 18002586161...
```
```ts
{
  id: 'hdfc-upi-sent',
  eventType: 'DEBIT_CONFIRMED',
  regex: /Sent\s+Rs\.(?<amount>[\d,]+\.?\d*)\s+From HDFC Bank A\/C \*(?<suffix>\d+)\s+To\s+(?<counterparty>.+?)\s+On\s+[\d\/]+\s+Ref\s+(?<refId>\d+)/im,
  // Extracts: amount="199.00", suffix="6661", counterparty="Mr VEDANT NANDKISHOR MALI", refId="133445263909"
}
```

> **Note on HDFC counterparty:** When you send to yourself (account transfer or top-up), counterparty will be your own name `VEDANT NANDKISHOR MALI`. When you pay a merchant, it'll be the merchant name. The label shown in Review Inbox should strip `Mr `/`Ms ` prefix for cleanliness.

---

### Generic Fallback
```ts
{
  id: 'generic-amount',
  eventType: 'UNKNOWN',
  confidence: 'LOW',
  regex: /(?:Rs\.|INR|₹)\s*(?<amount>[\d,]+\.?\d*)/i,
  // Only fires for allowlisted senders with no template match.
  // Never shown as READY without manual account + label entry.
}
```

---

### Full BankProfile config shape
```ts
export const BANK_PROFILES: BankProfile[] = [
  {
    id: 'bom',
    // Confirm exact sender IDs in P0 spike by logging incoming sender field
    senderPatterns: [/^BM.*BANK/i, /^MAHABK/i, /^BOMBNK/i, /Bank of Maharashtra/i],
    templates: [
      /* Template 1: bom-upi-debit   */
      /* Template 2: bom-upi-credit  */
      /* Template 3: bom-upi-lite-topup */
    ],
  },
  {
    id: 'hdfc',
    senderPatterns: [/^HDFCBK/i, /^HDFC/i],
    templates: [
      /* Template 1: hdfc-upi-sent */
    ],
  },
];
```

---

## 6. Correlation Rules (in priority order)

| Rule | Condition | Action |
|---|---|---|
| **R1 — Body hash dedup** | Same `bodyHash` from same `sender` within 2 min | Drop duplicate; this is the BOM carrier-duplicate problem |
| **R2 — RRN match** | Same `sender` + same `refId` (RRN/UTR) | Same candidate — attach event, update state |
| **R3 — Fuzzy** (no refId) | Same `accountSuffix` + `amount` + `direction` + normalized `counterparty` within 10 min, lifecycle-compatible | Merge into existing candidate |
| **R4 — Two distinct debits** | Same suffix + amount but different refIds | Two separate candidates; second tagged `possible_duplicate` flag |
| **R5 — BALANCE_ONLY** | `eventType === BALANCE_ONLY` | Never a transaction. Attach to newest debit within 2 min if balance math checks out; else keep as a balance hint only |

> **R1 directly solves the BOM duplicate SMS problem** you described. The identical body produces the same `bodyHash`; second delivery within 2 min is silently dropped before any candidate is created.

---

## 7. Dexie Schema (3 new tables — NOT registered with Supabase sync)

```ts
// New version bump: db.version(3).stores({...})

interface SmsEvent {
  id: string;               // uuid
  bodyHash: string;         // sha256 of normalized body — dedup key
  sender: string;
  receivedAt: number;       // ms timestamp
  bankId?: string;          // matched BankProfile.id
  templateId?: string;
  eventType: EventType;
  amount?: number;
  direction?: 'DEBIT' | 'CREDIT';
  accountSuffix?: string;   // e.g. "X4148"
  refId?: string;           // RRN/UTR/UPI ref
  counterparty?: string;
  balanceAfter?: number;
  occurredAt?: number;      // parsed date from SMS text
  candidateId?: string;     // linked SmsCandidate
  rawBody?: string;         // PURGED after parse; never logged
  parsedAt: number;
}

interface SmsCandidate {
  id: string;
  state: 'PENDING' | 'READY' | 'APPROVED' | 'REJECTED' | 'DISMISSED' | 'FAILED' | 'REVERSED' | 'DUPLICATE';
  amount: number;
  direction: 'DEBIT' | 'CREDIT';
  counterparty?: string;
  refId?: string;
  occurredAt: number;
  accountId?: string;       // null = unresolved, needs user pick
  confidence: 'HIGH' | 'LOW';
  eventIds: string[];
  duplicateOf?: string;
  flags: string[];          // e.g. ['possible_duplicate', 'needs_attention']
  transactionId?: string;   // set after approval
  updatedAt: number;
}

interface SmsAccountMap {
  id: string;
  senderId: string;         // e.g. "BOM-BANK"
  suffix?: string;          // e.g. "X4148"
  accountId: string;        // mapped Penny Account.id
}
```

**Dexie indexes:**
```
smsEvents:      'id, bodyHash, refId, candidateId, receivedAt'
smsCandidates:  'id, state, refId, accountId, updatedAt'
smsAccountMap:  'id, [senderId+suffix]'
```

**Retention:** `rawBody` purged after parse. Terminal-state candidates + events purged after 90 days. "Delete all SMS data" button in settings wipes all 3 tables + native queue.

---

## 8. Android / Capacitor Native Layer

### Files to create
```
android/app/src/main/java/vedantmali05/penny/
  plugins/sms/
    SmsCapturePlugin.kt    — Capacitor @CapacitorPlugin bridge
    SmsReceiver.kt         — BroadcastReceiver for SMS_RECEIVED
    SmsQueue.kt            — SharedPreferences-backed ring buffer
```

### AndroidManifest.xml additions
```xml
<!-- Permissions -->
<uses-permission android:name="android.permission.RECEIVE_SMS" />

<!-- Receiver — exported=false, no data tag, only SMS_RECEIVED -->
<receiver
    android:name=".plugins.sms.SmsReceiver"
    android:exported="false"
    android:permission="android.permission.BROADCAST_SMS">
  <intent-filter android:priority="999">
    <action android:name="android.provider.Telephony.SMS_RECEIVED" />
  </intent-filter>
</receiver>
```

> **Android 15 note:** `android:exported="false"` with `BROADCAST_SMS` permission is the correct pattern. No runtime changes from Android 14 for SMS_RECEIVED broadcast receivers on sideloaded apps. The "Allow restricted settings" prompt (Android 13+) must be clicked once in App Info → three-dot menu → "Allow restricted settings" before granting `RECEIVE_SMS` at runtime.

### Plugin API surface
```ts
// src/sms/SmsCapturePlugin.ts
interface SmsCapturePlugin {
  checkPermission(): Promise<{ granted: boolean }>;
  requestPermission(): Promise<{ granted: boolean }>;
  setAllowlist(opts: { senders: string[] }): Promise<void>;
  getPending(opts: { limit: number }): Promise<{ messages: NativeMessage[] }>;
  ack(opts: { ids: string[] }): Promise<void>;
  addListener(event: 'smsQueued', handler: () => void): Promise<PluginListenerHandle>;
}

interface NativeMessage {
  id: string;        // native queue id
  sender: string;
  body: string;
  timestamp: number;
  subscriptionId?: number;
}
```

### SmsQueue.kt design
- Stored in `SharedPreferences` (private, `backup=false`).
- Max 200 entries ring buffer (oldest dropped on overflow).
- Allowlist stored in same SharedPreferences so `SmsReceiver` can read it without IPC when the app is dead.
- No SMS content in logcat (no `Log.d` with body).

---

## 9. TypeScript Service Layer

```
src/sms/
  SmsCapturePlugin.ts       — TS wrapper (typed, Capacitor registerPlugin)
  bankProfiles.ts           — BankProfile[] config (BOM + HDFC to start)
  SmsParser.ts              — normalize → bankMatch → templateMatch → extract → classify
  SmsCorrelator.ts          — R1–R5 rules, upsert smsCandidates
  SmsAccountResolver.ts     — suffix → smsAccountMap → subscriptionId → ask user
  SmsIngestService.ts       — orchestrator: drain → parse → correlate → resolve → ack
  smsTypes.ts               — EventType, SmsEvent, SmsCandidate, SmsAccountMap interfaces
  __tests__/
    parser.test.ts          — fixture per template × bank (success, fail, OTP, promo)
    correlator.test.ts      — all R1–R5 scenarios
```

### SmsIngestService lifecycle hooks
```ts
// Called from src/lib/capacitor.ts (already wires appStateChange)
export async function initSmsCapture(accounts: Account[]) {
  if (!Capacitor.isNativePlatform()) return;
  const { granted } = await SmsCapturePlugin.checkPermission();
  if (!granted) return; // banner shown in InboxTab

  await SmsCapturePlugin.setAllowlist({ senders: getAllowlistSenders() });
  await SmsIngestService.drain(accounts);

  SmsCapturePlugin.addListener('smsQueued', async () => {
    await SmsIngestService.drain(accounts);
  });
}
```

`drain()` is idempotent — safe to call multiple times. Acks native queue only after Dexie commit succeeds (crash-safe).

---

## 10. UI — Review Inbox Tab

### Navigation change (`src/types/index.ts`)
```ts
// Before:
export type TabType = 'home' | 'due';

// After:
export type TabType = 'home' | 'due' | 'inbox';
```

### MobileNav change (`src/components/layout/MobileNav.tsx`)
- Add third tab item `{ id: 'inbox', label: 'Inbox', icon: Inbox }` from `lucide-react`.
- **Conditionally rendered:** only shown when `pendingCandidateCount > 0`.
- When hidden (zero candidates): nav stays as 2 tabs. When visible: 3 tabs with orange badge.
- Badge style: matches existing `due` badge pattern — `bg-amber-500 text-white`.

### New files
```
src/pages/InboxTab.tsx           — the Review Inbox page
src/components/sms/
  InboxCandidateCard.tsx         — single grouped candidate card (Ready/Waiting/etc.)
  InboxSection.tsx               — section header + collapsed/expanded wrapper
  AccountPickerInline.tsx        — compact account picker for "Needs account" state
  SmsPermissionBanner.tsx        — permission revoked / not granted banner
```

### InboxTab layout (matches existing Penny design language)

```
InboxTab
├── SmsPermissionBanner (shown if !granted)
│
├── READY section
│   └── InboxCandidateCard ×N
│       ├── Amount (large, rose/emerald colored per direction, same as TransactionItem)
│       ├── Counterparty (semibold)
│       ├── Account chip (Badge variant="pink" — same as TransactionItem)
│       ├── Time (muted, same formatTime() util)
│       ├── "[N messages]" expandable (shows raw event types, NOT bodies)
│       └── [Approve] [Edit] [Reject] action row
│
├── NEEDS ACCOUNT section
│   └── InboxCandidateCard with AccountPickerInline
│       (Approve disabled until account selected)
│
├── WAITING section (collapsed by default)
│   └── PENDING state cards, auto-refresh via useLiveQuery
│
├── NEEDS ATTENTION section
│   └── REVERSED candidates linked to an approved transaction
│       → "A refund was detected for [label]. Review?" + link to original
│
└── IGNORED section (collapsed, reason labels)
    └── FAILED / DISMISSED / DUPLICATE candidates
        with reason chip: "Failed", "Duplicate", "Dismissed"
```

### InboxCandidateCard design principles
- Uses **same** `bg-muted/60 border border-border/40 rounded-2xl p-3.5 sm:p-4` base as `TransactionItem`.
- Amount colored rose (DEBIT) / emerald (CREDIT) — same class names as `TransactionItem`.
- Account chip: `Badge variant="pink"` with account type icon — identical to `TransactionItem`.
- **[Approve]** button: same style as the existing primary `Button` (companion-dark).
- **[Edit]** button: outline variant — opens `TransactionEditModal` prefilled.
- **[Reject]** button: ghost/muted text button (destructive color on hover).
- No new color tokens. No new font sizes. No new border-radius values.

### Approval flow
```
User taps [Approve]
  → setEditingTx({ amount, label: counterparty, mutationType: 'DEBIT'/'CREDIT',
                   accountId, timestamp: occurredAt })
  → setIsTxModalOpen(true)
  → User confirms (or edits) in existing TransactionEditModal
  → onSaved() → candidate.transactionId = tx.id, candidate.state = 'APPROVED'
```

The existing `TransactionEditModal` is **not modified**. We just open it with prefilled state — which it already supports via the `editingTransaction` prop path.

---

## 11. App.tsx Integration

```ts
// Add to App.tsx state:
const pendingCandidateCount = useLiveQuery(
  () => db.smsCandidates.where('state').anyOf(['READY', 'PENDING']).count()
) ?? 0;

// Add route:
<Route path="/inbox" element={<InboxTab accounts={accounts} />} />

// MobileNav: pass pendingCandidateCount
<MobileNav
  ...
  pendingCandidateCount={pendingCandidateCount}
/>

// initSmsCapture called once accounts are loaded:
useEffect(() => {
  if (accounts.length > 0) {
    initSmsCapture(accounts);
  }
}, [accounts.length > 0]);
```

---

## 12. Fixture Test Table (P2)

All 9 real SMS mapped to expected parser output. These become the `parser.test.ts` fixture set.

| # | Bank | Template ID | Input (key fields) | Expected eventType | Expected amount | Expected counterparty | Expected refId |
|---|---|---|---|---|---|---|---|
| 1 | BOM | `bom-upi-credit` | `A/c X4148 credited with Rs. 500.00...from PADMA RRN: 632241626326` | `CREDIT_CONFIRMED` | 500.00 | "PADMA" | "632241626326" |
| 2 | BOM | `bom-upi-lite-topup` | `UPI LITE Top-up amounting to Rs. 500.00...RRN : 102643655844` | `DEBIT_CONFIRMED` | 500.00 | "UPI Lite" | "102643655844" |
| 3 | BOM | `bom-upi-credit` | `A/c X4148 credited with Rs. 1000.00...from NANDKISHOR LAXM RRN: 632604605401` | `CREDIT_CONFIRMED` | 1000.00 | "NANDKISHOR LAXM" | "632604605401" |
| 4 | BOM | `bom-upi-lite-topup` | `UPI LITE Top-up amounting to Rs. 60.00...RRN : 116286374519` | `DEBIT_CONFIRMED` | 60.00 | "UPI Lite" | "116286374519" |
| 5 | BOM | `bom-upi-debit` | `A/c X4148 debited by Rs. 40.00...VENDEKIN TECHNO...RRN: 632796969274` | `DEBIT_CONFIRMED` | 40.00 | "VENDEKIN TECHNO" | "632796969274" |
| 6 | BOM | `bom-upi-debit` | `A/c X4148 debited by Rs. 38.00...HungerBox...RRN: 669590474645` | `DEBIT_CONFIRMED` | 38.00 | "HungerBox" | "669590474645" |
| 7 | BOM | `bom-upi-debit` | `A/c X4148 debited by Rs. 92.00...HungerBox...RRN: 669486517217` | `DEBIT_CONFIRMED` | 92.00 | "HungerBox" | "669486517217" |
| 8 | BOM | `bom-upi-debit` | `A/c X4148 debited by Rs. 70.83...PUNE MAHANAGAR...RRN: 669258758955` | `DEBIT_CONFIRMED` | 70.83 | "PUNE MAHANAGAR" | "669258758955" |
| 9 | HDFC | `hdfc-upi-sent` | `Sent Rs.199.00 From HDFC Bank A/C *6661 To Mr VEDANT...Ref 133445263909` | `DEBIT_CONFIRMED` | 199.00 | "VEDANT NANDKISHOR MALI" | "133445263909" |

**Additional fixture cases (edge cases, no real SMS yet):**
- BOM: failed/declined debit → `FAILED` (block approve path)
- BOM: OTP SMS → `IGNORE` (body not stored)
- BOM: promotional SMS → `IGNORE`
- HDFC: received/credited → `CREDIT_CONFIRMED` (format TBD)
- Generic: allowlisted sender, no template match → `UNKNOWN` (not shown as READY)

---

## 12. Privacy & Security Constraints

| Constraint | Enforcement |
|---|---|
| No SMS text in logs | No `console.log` / `Log.d` with body in any SMS module |
| No network calls in SMS modules | CI lint: grep `fetch\|supabase` in `src/sms/` — fail if found |
| `rawBody` purged after parse | `SmsParser.ts` deletes `rawBody` before returning to correlator |
| SMS tables excluded from Supabase sync | `SyncEntityTable` type does NOT include sms tables |
| Backup excluded | Native queue `SharedPreferences` with `MODE_PRIVATE` |
| Delete-all button | Wipes all 3 Dexie tables + calls `SmsCapturePlugin.clearQueue()` |

---

## 13. Roadmap

### P0 — Spike & Device Verification (1–2 days, throwaway)
Confirm delivery works on Android 15 before writing production code.
- Minimal `SmsReceiver.kt` logs sender + body.length only.
- Test: app closed → SMS → reopen → logs appear.
- Test: reboot → SMS → open → logs appear.
- Test: "Allow restricted settings" flow on Android 13+.
- **Go/No-Go gate.**

> [!IMPORTANT]
> Do NOT proceed to P1 if delivery is unreliable in any tested state.

### P1 — Native Capture Layer
Full production Kotlin plugin. Messages survive app death, drained exactly once.

### P2 — Parser + BankProfiles + Fixtures
BOM (3 templates) + HDFC (1 template) profiles. All 9 real SMS as fixtures, plus synthetic FAILED/OTP/UNKNOWN edge cases.
**All real SMS samples are in hand.** P0 spike sender ID logs complete the template config. P2 can start immediately after P1.

### P3 — Dexie Tables + Correlator + Account Resolver
All R1–R5 correlation scenarios pass in Vitest. Account suffix mapping persists.

### P4 — Review Inbox UI + Approval Flow (MVP complete)
InboxTab live. One approval = one transaction. Reject/dismiss = no ledger entry.

### P5 — Hardening & Retention
Needs-attention items, 90-day purge, delete-all, privacy CI grep, OEM battery setup screen.

---

## 14. Open Questions

| Question | Status |
|---|---|
| OEM behavior on your phone | ✅ Android 15 — standard. Test in P0. |
| "Allow restricted settings" prompt | ✅ Required once. Document in P0. |
| BOM has RRN? | ✅ Yes — confirmed from all 8 BOM samples. R2 is primary dedup key. |
| Two banks on different SIMs? | ✅ No — same SIM. Route by sender ID + account suffix. |
| BOM duplicate cause | ✅ Identical body hash → R1 drops it silently. |
| BOM SMS formats | ✅ 3 templates confirmed: `bom-upi-debit`, `bom-upi-credit`, `bom-upi-lite-topup`. |
| HDFC SMS formats | ✅ 1 template confirmed: `hdfc-upi-sent`. Need: credit/received format for future. |
| UPI Lite handling | ✅ DEBIT_CONFIRMED from BOM. No suffix — resolved by sender ID. Counterparty = "UPI Lite". |
| All fixture samples for P2 | ✅ 9 real SMS confirmed. Edge cases (failed, OTP, promo) to be synthetic fixtures. |
| BOM exact Android sender ID | ⚠️ **Log in P0 spike.** Expected: `BMBANK`, `MAHABK`, or `BOMBNK`. |
| HDFC exact Android sender ID | ⚠️ **Log in P0 spike.** Expected: `HDFCBK` or `HDFC`. |
| HDFC credit SMS format | ⚠️ No sample yet. `hdfc-upi-credit` template will be added when format is known. |

---

## 15. File Change Summary

### New files
```
android/app/src/main/java/vedantmali05/penny/plugins/sms/
  SmsCapturePlugin.kt  SmsReceiver.kt  SmsQueue.kt

src/sms/
  SmsCapturePlugin.ts  bankProfiles.ts  SmsParser.ts
  SmsCorrelator.ts     SmsAccountResolver.ts  SmsIngestService.ts
  smsTypes.ts
  __tests__/parser.test.ts  __tests__/correlator.test.ts

src/pages/InboxTab.tsx
src/components/sms/
  InboxCandidateCard.tsx  InboxSection.tsx
  AccountPickerInline.tsx  SmsPermissionBanner.tsx
```

### Modified files
```
android/app/src/main/AndroidManifest.xml   — RECEIVE_SMS + receiver declaration
src/types/index.ts                         — TabType += 'inbox'
src/db/db.ts                              — version(3) + 3 new tables
src/lib/capacitor.ts                       — initSmsCapture() wired
src/App.tsx                               — /inbox route, pendingCandidateCount, initSmsCapture
src/components/layout/MobileNav.tsx        — conditional 3rd Inbox tab
```

### Untouched (zero changes)
```
TransactionEditModal.tsx   — opened with prefilled props only
TransactionRepository.ts   — called via normal approval path
SyncWorker.ts              — sms tables not registered
```
