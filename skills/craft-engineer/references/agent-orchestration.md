# Mode 5: `orchestrate` — Multi-Agent & Generator-Evaluator Orchestration

Single agents reviewing their own work are pathological optimists—they rationalize mediocre architecture, miss subtle regressions, and silently drift into generic UI. Multi-agent orchestration solves this by **separating generation from evaluation**, isolating file ownership, and enforcing crisp human checkpoints.

---

## 1. When to Use (and When NOT to Use)

- **Use `orchestrate` when:** A task spans multiple independent modules/subsystems, requires both deep backend work and live visual/functional evaluation, or benefits from parallel investigation (e.g., Architecture + Security + Test Coverage).
- **Do NOT use `orchestrate` when:** A single-file fix, small `deepen` loop, or targeted `fix` can be completed cleanly in one context. Never spin up agents for theater.

---

## 2. Core Pattern: The Generator-Evaluator Separation

```text
  [PLANNER / COORDINATOR]
      │  Scope, File Ownership, Acceptance Gates, Visual Craft Lock
      ▼
  ┌───────────────────┐          ┌───────────────────┐
  │    GENERATOR(S)   │ ──code──▶│     EVALUATOR     │
  │ (Isolated Branch/ │          │ (Read-Only Critic │
  │     Worktree)     │ ◀─fixes──│  + Live Verifier) │
  └───────────────────┘          └───────────────────┘
      │  Clean Diff + Tests Pass + Visual Parity Verified
      ▼
  [HUMAN CHECKPOINT]  ──▶ Merge / Next Cycle
```

- **Coordinator (You):** Owns the spec, splits work into **disjoint file/directory scopes** (no two writers edit the same file), propagates `visual-craft-lock.md` to every worker, and integrates verified diffs.
- **Generator Worker(s):** Build or refactor strictly within their assigned scope in an isolated git worktree or branch. Must run unit/lint checks before handing off.
- **Evaluator Worker (Separate Context):** Never shares the Generator's confirmation bias. For high-stakes reviews or bug hunts, split evaluation into a 3-role read-only **Hunter → Skeptic → Referee** pass (Hunter maximizes recall, Skeptic challenges false positives, Referee adjudicates final `VERIFIED` findings and locks an **immutable fixer scope** before any Generator edits code on a safe branch). Evaluates the Generator's diff against:
  1. **Functional & Test Proof:** All tests, typechecks, and red-to-green harnesses pass (`PASS` / `FAIL` / `UNOBSERVABLE`).
  2. **Architectural Depth, Simplicity & Anti-Cheapness:** No shallow pass-throughs, no speculative single-caller abstractions (Rule of Three), zero `TODO`/suppression/empty-catch shortcuts, and zero deployment PII leaks.
  3. **Security Spot-Check:** No new unguarded inputs, auth regressions, or secret leaks.
  4. **Visual & Spatial Craft Lock + Viewport Check:** If UI files were touched, verify 3D glass, tokens, stacking strata, and live browser screenshots were not flattened or broken; at both full (`1440×900`) and half-screen (`900×700`) widths, assert every nav/heading bounding box has `left >= 0` and every primary submit button is reachable via scroll.

---

## 3. Worker Brief Contract (Every Delegated Agent Must Receive)

Keep every worker brief compact, concrete, and unambiguous:
1. **Owned Scope:** Exact files/directories this worker may edit (and explicit "do not touch" boundaries, especially protected UI surfaces).
2. **Definition of Done:** Exact verification command(s) that must pass (test suite, build/typecheck, live check).
3. **Hard Invariants:** Reference `visual-craft-lock.md`, vanilla portability (RFC defaults), zero `TODO` stubs, and three-valued reporting (`PASS` / `FAIL` / `UNOBSERVABLE`).
4. **Handoff Format:** Every worker returns this exact `<15`-line **Session Baton**:
   ```markdown
   - **Role / Branch:** <worker> (`<branch-or-worktree>`)
   - **Changed Files:** `<file1>`, `<file2>`
   - **Calls Made:** <routine judgment calls made, or `none`>
   - **Verified:** `<commands>` → `PASS` | `FAIL` | `UNOBSERVABLE`
   - **Visual Craft Gate:** `PASS` | `N/A`
   - **Open Risks / Next Step:** <1-line handoff>
   ```

---

## 4. Phase Gates & Human Checkpoints

1. **Plan & Ownership Gate (STOP before spawning writers):** Present the worker split in a compact table and confirm before launching parallel write workers:
   ```markdown
   | Worker | Role | Owned Paths (Disjoint) | Done Command |
   |---|---|---|---|
   | `w1` | Generator | `src/api/**` | `<native test command>` |
   | `eval` | Evaluator (Read-Only) | *none (diff + live check)* | `visual-gate + full suite` |
   ```
2. **Isolated Execution & Worktree Hygiene:** Writers work in isolated worktrees/branches so failed experiments never dirty the main working tree. After worktree teardown, verify shared `core.hooksPath` was not overwritten and ensure filesystem checkers ignore worktree directories.
3. **Adversarial Evaluation Loop (Bounded Budget & 3-Failure Circuit Breaker):** Route Generator output through the independent Evaluator. For UI/live visual evaluations, enforce a tight fresh-context budget: **1 batched look (screenshots + 1-line product description) → 1 fix batch → 1 confirming look**. Feed only concrete, line-cited defects back to the Generator—never vague prose. If **3 consecutive rounds** fail on the same defect, **STOP** and surface plain-word options to the user.
4. **Clean Integration & Wrap-Up:** Merge verified work cleanly, run the full repository verification suite once on the integrated tree, and summarize in `<10` lines.

---

## 5. Multi-Loop Architecture Completion Swarm (`Sweep → Scan → Fix → Gate → Progress`)

For large multi-subsystem builds or 5–10 loop hardening campaigns, split into 5 non-overlapping roles:
- **`arch-scout` (Read-Only Ledger Owner):** Owns *only* `docs/gap-ledger.md` (`P0..P3` ranked by architecture impact, with `file:line` evidence, owner, and runnable done-condition). Re-sweeps after every loop to verify shipped items **actually execute at runtime, not just compile**.
- **Disjoint Builders (e.g., `runtime`, `domain`, `ui`):** Each owns strict non-overlapping directories (excluding shared integration tests). Cross-boundary edits go via explicit requests—never colliding writes.
- **`loop-gate` (Verifier & Committer):** Owns integration tests, `scripts/`, and commits. Waits for builders, runs the full test/lint/CSP/cheapness gates **plus a clean empty-dir boot smoke test**, returns blockers to the responsible builder if red, or commits `(loop N)` when green.
