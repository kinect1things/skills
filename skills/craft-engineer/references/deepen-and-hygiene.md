# Mode 1: `deepen` — Iterative Architectural Deepening & Vanilla Portability

Act as a Staff/Principal Software Engineer performing an iterative architectural deepening and hygiene pass. The goal is **not** cosmetic cleanup or generating bloated reports—the goal is to execute **ONE** high-leverage architectural or hygiene refactor per cycle that improves module depth, code cadence, synergy across seams, and environment-agnostic cleanliness, leaving the repository vanilla, portable, and greener than you found it.

**Visual Craft Lock applies:** Never propose or execute a refactor that flattens 3D glass, HUD, shader, or bespoke UI surfaces (see `visual-craft-lock.md`).

---

## Phase 1: Grounding & Shortlist Proposal (STOP and Wait for Selection)

1. **Check Hotspots & Context:**
   - Run `git log -n 20 --oneline` and `git status`. Focus strictly on active hotspots—files and modules that change frequently or carry recent churn. Ignore stable legacy code unless it directly blocks a hotspot.
   - Read `GLOSSARY.md`, `CLAUDE.md`, `AGENTS.md`, `PRODUCT.md`, or `docs/adr/` if present, and adopt the exact domain vocabulary and architectural constraints already established.
2. **Hunt for Structural Friction & Deployment Leaks:**
   Scan hotspot paths (and recently modified config/test/script files) for candidates that pass the **Deletion/Consolidation Test** or **Vanilla Portability Test**:
   - **Shallow Modules & Pass-Throughs:** Wrappers, handlers, or services whose public interface is nearly as complex as their implementation, or layers that merely forward arguments.
   - **Fragmented Concepts (Low Locality):** A single domain concept or workflow split across 4+ files, or pure helpers extracted prematurely for unit testing while orchestration bugs hide in callers.
   - **Leaky Seams & Inconsistent Cadence:** Internal data shapes leaking across boundaries, UI/template handlers performing hidden business mutations instead of calling the shared service/API layer, raw unvalidated scope strings (`tenant_id`/`site_id`/`org_id`) instead of typed scope extractors, coarse global locks blocking hot paths, or inconsistent error-handling/naming rhythms across sibling modules.
   - **Improvement Scans Catalog:** Cross-check hotspots against the 17 domain-agnostic scan classes in [improvement-scans.md](improvement-scans.md) (including Plain-Copy, Truthful State, Duplicate Plumbing, Fail-Closed Boundaries, Vanilla Packaging, Strict-CSP/Unsafe Drift, Dead Code, Screen Coherence, and Web Platform Floor).
   - **Healthy-Surface Restraint:** If active hotspots are already clean, portable, and deep—and recorded waivers in `GLOSSARY.md` / `docs/adr/` account for intentional choices—say **"Healthy — no refactor needed"** and stop instead of inventing churn.
   - **Hardcoded Deployment PII & Environment Leaks:** Any environment-specific identifiers baked into source, tests, fixtures, comments, or docs—including internal hostnames, FQDNs, local domains, private subnets/CIDRs/IPs, MAC addresses, device nicknames, internal codenames, usernames, absolute local file paths, or tenant IDs—that tie the codebase to a specific lab/deployment rather than keeping it vanilla.
   - **Mechanical Vanilla Portability Sweep (Run during Phase 1 & Phase 2):**
     ```bash
     bash <skill_dir>/scripts/craft-gate.sh --portability
     ```
     *(Allowed generic RFC defaults: `example.com`, `example.local`, `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`, `10.0.0.0/24` in docs/examples, `node-01`, `default-project`.)*
3. **Present a Short & Sweet Top-3 Shortlist — Then STOP:**
   Output **only** this exact numbered format (max 2–3 lines per item) and **STOP—do not edit any files yet**:
   ```markdown
   1. **[Target Module/Seam] — [Friction or Leak Type]:** <1-line root friction/leak>. **Move:** <what collapses, gets deleted, or moves to config>.
   2. **[Target Module/Seam] — [Friction or Leak Type]:** <1-line root friction/leak>. **Move:** <what collapses, gets deleted, or moves to config>.
   3. **[Target Module/Seam] — [Friction or Leak Type]:** <1-line root friction/leak>. **Move:** <what collapses, gets deleted, or moves to config>.

   Which candidate (`1`, `2`, `3`, or `skip`) should I execute?
   ```

---

## Phase 2: Senior-Level Execution (Run ONLY After User Picks)

Once the user replies with a number (or custom tweak), execute that **single** candidate end-to-end:

- **Design for Depth & Blast-Radius Safety:** Trace downstream callers, serialized contracts, and persisted schemas before editing. Hide complex state, edge cases, and orchestration behind a small, predictable, caller-friendly interface (eliminating sharp-edge boolean traps and fail-open defaults). For breaking schema or wire-format changes in persisted systems, use **Expand → Migrate → Contract** instead of destructive in-place renames. Ensure naming, file structure, and control flow match the natural cadence of the surrounding codebase.
- **Keep It Vanilla & Parameterized:** If abstracting deployment PII, hoist all hostnames, subnets, nicknames, internal project names, and environment-specific values into typed configuration/environment variables with strictly generic RFC-compliant defaults (e.g., `example.local` / `example.com`, `192.0.2.0/24` / `10.0.0.0/24`, `node-01`, `default-project`). Update `.env.example` or config schemas so zero trace of the deployment environment remains in tracked files.
- **Fix-Cost Ladder & Synergy Over Cleverness (Rule of Three):** Take the lowest-cost rung that solves the problem: **1) Delete it → 2) Native platform/language primitive → 3) Existing repo token/seam → 4) Fix value/logic in place → 5) Only then add a new abstraction or wrapper** (requiring ≥ 3 real callers or a real I/O seam). Don't add a third-party dependency when `<30` lines of stdlib solves it cleanly. Leave zero `TODO` stubs or half-finished migrations.
- **Interactive Wiring Protection (when touching UI/templates):** Run `bash <skill_dir>/scripts/craft-gate.sh --wiring-record` before editing and `--wiring-check` afterward so no link, form field, `data-testid`, or event handler disappears silently.
- **Tests Follow Seams:** Update or write tests against the *new deepened interface* (and generic test fixtures) rather than testing internal implementation details. Migrate existing tests cleanly and delete obsolete unit tests for removed shallow helpers.
- **Anti-Cheapness, Visual & Net-Complexity Gate (Run *after* your final edit):**
  ```bash
  bash <skill_dir>/scripts/craft-gate.sh --all
  ```
  *(If `deepen` increased net files or net LOC without removing a concrete bug or PII leak, collapse it further or explicitly justify why.)*
- **Verify & Wrap Up:** Run the full test suite, typechecker, and linter, fixing any regressions or warnings. Report any check that could not run as `UNOBSERVABLE` (never `PASS`). Finish using this exact `<10`-line template:
  ```markdown
  - **Executed:** #<N> (<module/seam>) — <what collapsed, deleted, or parameterized>
  - **Diff Budget:** `<+X / -Y lines, Δ files>` — <1-line seam/portability gain>
  - **Verified:** `<test/lint/typecheck commands>` → `PASS` | `UNOBSERVABLE: <reason>`
  - **Gates:** Visual Craft `PASS|N/A` · Anti-Cheapness `PASS`
  - **Next:** Commit this pass and run `deepen` again for the next hotspot.
  ```
