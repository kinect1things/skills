# Mode 6: `benchmark` — Analytical Comparative & Gap Discovery

Use when designing a new module, evaluating an existing feature for blind spots, or deciding what to build next. The goal is **not** to blindly clone competitors or accumulate "me-too" feature bloat—the goal is a disciplined **analytical comparative** against similar apps to uncover:
1. **What hasn't been done** (genuine unserved whitespace and operator pain points).
2. **What was done poorly** (half-baked UX, bolted-on security, leaky workflows, and category anti-patterns we can solve cleanly).
3. **Hard-won domain invariants** (edge cases, protocol traps, and failure modes peers already paid to learn).

---

## 1. Hard Guardrails

- **Borrow Mechanics, Never Generic Skins:** Adopt proven domain invariants and edge-case handling, never copy generic flat SaaS layouts or violate `visual-craft-lock.md`.
- **Judge Free/OSS Editions Honestly:** Always label whether a peer capability is available in its **Free/OSS** edition or locked behind a **Paid/Enterprise** tier. Never count paywalled features as free baselines.
- **No Me-Too Bloat:** Every proposed gap must solve real user/operator friction—reject checklist features that fail the Rule-of-Three / simplicity floor.
- **Evidence Over Assumptions:** Cite real docs, source repos, issues, or observed behavior. Mark unverified peer internals as `UNOBSERVABLE`—never guess how a closed-source peer works internally.

---

## 2. 5-Step Comparative Protocol

1. **Anchor on Our Subject First:** Read our app's `PRODUCT.md`, `README.md`, or target module so the comparison is grounded in our exact architecture, users, and constraints.
2. **Pick 3–5 Sharp Peers:**
   - **1–2 Category Leaders** (to establish baseline expectations and expose incumbent bloat/paywalls).
   - **1–2 Open-Source / Self-Hosted Peers** (to inspect real implementation seams, protocols, and community pain points in GitHub issues/PRs).
   - **1 Adjacent-Domain Reference** (optional: a tool from another field that nails the same underlying workflow or interaction cleanly).
3. **Run the 4-Lens Teardown:**
   - **Hard-Won Invariants:** Edge cases, data models, or protocol details peers got right that would bite us later if ignored.
   - **Poorly Thought Out (Category Anti-Patterns):** Recurring design mistakes across peers (e.g., fragile config, noisy alerts, brittle migrations, awkward auth/permissions, poor offline/failure recovery).
   - **Unserved Whitespace (What Hasn't Been Done):** Concrete workflows where every peer forces manual glue, external scripts, or compromises.
   - **Explicit Reject Pile:** Popular peer features we intentionally refuse to copy (and why).
4. **Synthesize the Comparative Matrix + Top-3 Moves — Then STOP:**
   Output this compact, scannable format and **STOP—do not write code yet**:
   ```markdown
   ### Comparative Matrix (<Subject>)
   | Dimension | Peer A (OSS/Paid) | Peer B (OSS/Paid) | Our App (Current) | Gap / Opportunity |
   |---|---|---|---|---|
   | <Workflow/Seam> | <how it works> | <how it works> | <current state> | <whitespace or anti-pattern to beat> |

   ### Poorly Thought Out Across Peers (Avoid)
   - **<Anti-pattern>:** <why it breaks in practice + how we avoid it>

   ### Explicit Reject Pile (Won't Copy)
   - **<Feature>:** <why it's bloat or violates simplicity>

   ### Top-3 Highest-Leverage Moves
   1. **[Move Name] — [Whitespace | Fix Category Flaw | Hard-Won Invariant]:** <1–2 lines on what to build/deepen and why it beats peers>.
   2. **[Move Name] — [Type]:** <1–2 lines>.
   3. **[Move Name] — [Type]:** <1–2 lines>.

   Which move (`1`, `2`, `3`, or `skip`) should we design or hand off to `deepen` / `orchestrate`?
   ```
5. **Handoff:** Once the user picks a move, hand off cleanly to **`deepen`** (single-module/seam implementation) or **`orchestrate`** (multi-subsystem build with independent Evaluator).
