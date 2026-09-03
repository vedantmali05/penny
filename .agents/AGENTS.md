# Penny — Agent Execution & System Governance

**Read [penny-system-specification.md](file:///home/vedant/Projects/penny/.agents/penny-system-specification.md) in full before writing any code.** It is the ground truth for schema, UI layout, parser grammar, component props, and sync protocol. This file only captures what the spec cannot: invariants, execution rules, and pointers.

---

## Context Pointers

- **System Specification** — [penny-system-specification.md](file:///home/vedant/Projects/penny/.agents/penny-system-specification.md): schema, parser grammar, component specs, responsive layouts, conflict heuristics.
- **Historical Analysis** — [exp-tracker-analysis.md](file:///home/vedant/Projects/penny/.agents/exp-tracker-analysis.md): state decoupling rationale and LLM friction lessons — read before designing the parser.
- **Roadmap** — [ROADMAP.md](file:///home/vedant/Projects/penny/.agents/ROADMAP.md): phase-by-phase task checklist with completion criteria.

---

## Domain Invariants

Every agent turn must preserve these. They are not enforced by types alone.

1. **Decoupled balance vs. ledger** — Recording a transaction and mutating a balance are *optionally disjoint*. The GUI exposes a "Record Only" toggle (`mutationType: RECORD_ONLY`) that logs to history without touching any account balance.
2. **Balance authoritarianism** — A direct balance edit (absolute override via the Balance Edit modal) is ground truth. Never retroactively recalculate or flag discrepancies against it.
3. **Expression retention** — When the arithmetic prefix is separable from the label (e.g., `25+18+23 Metro`), evaluate to the total (`66`) and store the raw string (`"25+18+23"`) in `rawExpression`. Single-value entries and labels containing operators (e.g., `Oats + Dahi`) produce no `rawExpression`.
4. **Debt asymmetry** — `OWED_BY_CONTACT` (you lent money) deducts liquid balance on creation unless `balanceDeductible: false`. `OWED_TO_CONTACT` (you owe) never deducts. Settlement always credits back to a user-selected account.
5. **Offline-first** — Every mutation hits Dexie.js first. The UI never awaits a Supabase response. The sync queue fires opportunistically.

---

## Technology Stack

| Layer | Choice |
|---|---|
| App shell | React 19 + TypeScript + Vite |
| Styling | Tailwind CSS v4 + shadcn/ui **Maia variant** |
| Fonts | **GB Garamond** (headings/brand) · **Manrope** (body/numerics, `tabular-nums`) |
| Icons | `lucide-react` |
| Local DB | Dexie.js (IndexedDB) |
| Mobile | Capacitor Android (Phase 4 only) |
| Backend | Supabase PostgreSQL + Realtime + Auth |
| Tests | Vitest + `@testing-library/react` + `jsdom` |

---

## Execution Rules

1. **Test before marking done** — Run `npx vitest run` and `npm run build` autonomously. Both must pass before committing a phase.
2. **Self-heal diagnostics** — Read full error output, trace root cause, apply fix. Never surface a failing test or build error to the user.
3. **No stubs** — Fully typed TypeScript. No `// TODO`, no empty handlers, no swallowed exceptions, no `as any` outside `SyncQueueItem.payload`.
4. **Micro-commit per phase** — Commit with a descriptive message once a phase's completion criterion is met.
5. **Spec is canonical** — When this file and the system spec conflict, the system spec wins.

---

## Agent skills

### Issue tracker

Local markdown files under `.scratch/`. See [docs/agents/issue-tracker.md](file:///home/vedant/Projects/penny/docs/agents/issue-tracker.md).

### Domain docs

Single-context layout. See [docs/agents/domain.md](file:///home/vedant/Projects/penny/docs/agents/domain.md).

