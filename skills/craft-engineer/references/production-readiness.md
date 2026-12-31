# Mode 7: `ship` — Production Readiness

Use when auditing whether an application is genuinely **completed, well-architected, and production-ready**—bridging the gap between an "80% happy-path prototype" and finished software.

**Read-Only Audit First:** Measure actual repository evidence across the 7 finish-line pillars below using strict `MET` / `UNMET` / `UNOBSERVABLE` counts (never a single vanity percentage), surface the **Top-3 Finish-Line Blockers** (or report clean pillars plainly without inventing churn), and **STOP** for the user's pick before editing code.

---

## The 7 Finish-Line Pillars

### 1. Lifecycle
- **Day-0 Bootstrap & Clean-Boot Zero-Seed Smoke:** Zero-friction default path works out of the box; booting against a fresh empty temp data directory (without `--demo`) routes `/` cleanly to `/setup`, completes first-boot setup with **zero** pre-seeded orgs, tenants, entities, or domain records (default-seed helpers must never run outside explicit `--demo`), serves `0` on metrics/KPIs, and permanently locks `/setup` after initialization.
- **Fail-Fast Boot Validation:** Startup validates all required env vars, files, and ports up front, exiting immediately with a plain-English message naming the exact bad setting rather than crashing later on user traffic.
- **Skip-Version Migrations:** Automated, idempotent startup migrations survive multi-version jumps (`v1.0 → v1.4`) safely.
- **Backup, Restore, Export:** Atomic online snapshot/export in clean open formats (zero lock-in) paired with an integrity-checked **restore** path (not just "copy the file").
- **Clean Deletion Cascades:** Deleting a user, tenant, or resource revokes active sessions/tokens/leases and cleans up child records without orphan state.

### 2. Completeness
- **6-State View Matrix:** Every user-facing view handles `Empty` (calm guidance + CTA, zero fake demo rows), `Loading` (no layout jump, double-submit disabled), `Populated` (paginated, survives 10,000 rows and long unbroken strings without overflow), `Stale` (visible indicator when live stream/network drops), `Forbidden` (clear reason, never a blank broken box), and `Error` (plain-word cause + recovery/retry action, zero raw stack traces, and never masked as an empty list).
- **Perceived Responsiveness:** Non-blocking UI feedback (`<100ms` instant with zero spinner flash vs. `>300ms` calm progress indicator), reserved layout dimensions (zero layout shift), and `tabular-nums` on live counters.
- **Diagnostic Errors:** Every user- or API-facing error names **what failed**, **the exact field/parameter**, and **how to fix it** (structured machine code + plain sentence—never bare `"Bad Request"` or `"Oops! Something went wrong"`).
- **Human-Error Protection, URL State & Object Graph:** Prerequisite-aware primary CTAs (disabled with a plain reason when `0` prerequisites exist, matching exact `"Step 1: Do X"` copy), unsaved-changes guard on dirty forms, server-verified **type-to-confirm impact drawers** on critical deletes, clickable cross-links on every entity reference ("everything links to everything"), working browser back button with shareable URL state for filters/tabs/pagination, truthful session role badge directly from backend session state, and complete keyboard flow (`Tab` from address bar, `:focus-visible`, `Esc`, `Enter`).
- **Viewport Scroll, 200% Zoom & Edge-Clip Check:** Run `scripts/craft-gate.sh --viewport` to statically flag `overflow: hidden` on `html`/`body`/`#root` paired with full-screen views lacking `h-screen overflow-y-auto` or flex children missing `min-h-0 overflow-y-auto`. Then run `scripts/craft-browser-audit.mjs --url <url> --viewports 1440x900,390x844` (strict-CSP safe, zero npm deps; pass `--routes` for SPAs/hash routes) to verify zero horizontal overflow, zero edge-clipped headings/nav (`left >= 0`), WCAG AA contrast (`4.5:1` normal / `3.0:1` large), accessible names, form labels, broken images, and zero JS/HTTP errors; verify 200% zoom manually in a browser when available (mark `UNOBSERVABLE` if no browser is available).

### 3. Architecture
- **Deep Seams & End-to-End Wiring:** Shared service layer drives UI, API, and CLI alike (zero hidden UI-only mutations); zero compiled-but-unwired library features lacking runtime/UI callers; multi-process mutations notify sibling processes over a reload bus; unknown routes return real `404`s (never catch-all `200` preview pages masking dead links); zero production panics (`.unwrap()`/`.expect()`/`panic!`); short transactions with zero external I/O inside.
- **Crash-Safe Durability:** State writes use atomic `write-temp → fsync → rename` or WAL commits (`SIGKILL`-safe); workers acknowledge jobs/webhooks **only after** commit and isolate poison-pill inputs into quarantine/dead-letter lanes instead of crash-looping.
- **Tiered Degradation:** Tier-0 core workflows stay up when Tier-1 non-critical dependencies slow down or fail; downstream timeouts are strictly *shorter* than upstream caller deadlines with capped retry budgets.
- **Vanilla Portability:** Passes `scripts/craft-gate.sh --portability` and `--cheapness` with zero host/lab PII, stubs, or lint suppressions.

### 4. Security
- **Fail-Closed Posture:** Default-deny auth (including pre-setup), typed scope extractors, CSRF/CORS/CSP headers, secrets encrypted at rest and redacted from logs/errors, and pinned supply-chain digests.
- **Positive + Negative RBAC Matrix:** For every role created by first-boot setup (e.g., system/cluster admin, organization admin, operator), require both **negative tests** (`403` on forbidden routes) and **positive tests** (`200` on every primary workflow/endpoint that role owns—catching roles accidentally blocked from their own endpoints).
- **Per-Actor Fairness:** Rate limits and quotas (`429` + `Retry-After`) apply per tenant/user/token—not just global IP—so one noisy neighbor cannot starve others.
- **Forensic Auditability:** Privileged and state-mutating actions record an append-only trail (`actor`, `target`, `action`, `timestamp`, `request_id`).

### 5. Operability
- **Split Health Probes:** Distinct **Liveness** (`/healthz` — process alive) vs. **Readiness** (`/readyz` — storage, keys, and required dependencies ready for traffic), wired to graceful `SIGTERM` connection draining.
- **Self-Diagnosis:** Built-in version/commit stamp, migration status, subsystem health readout (or redacted support bundle), and structured logs with request correlation IDs.

### 6. Verification
- **Mutation-Resistant Suite:** Real-seam tests (fail when core logic is inverted), round-trip/idempotence property checks on codecs/parsers/state machines, and automated gates blocking unverified releases.

### 7. Packaging
- **Fresh-Machine Reproducibility:** Deterministic single-command build, non-root runtime, clear `LICENSE`, copy-paste quickstart that works on a clean machine, and zero leftover prototype routes, dev buttons, or dead flags.

---

## Scorecard Output Contract — Then STOP

```markdown
### Production Readiness Scorecard (<App>)
| Pillar | MET / (MET + UNMET) | UNOBSERVABLE | Key Gap (file:line or missing seam) |
|---|---|---|---|
| 1. Lifecycle | X / Y | Z | <gap or `clean`> |
| 2. Completeness | X / Y | Z | <gap or `clean`> |
| 3. Architecture | X / Y | Z | <gap or `clean`> |
| 4. Security | X / Y | Z | <gap or `clean`> |
| 5. Operability | X / Y | Z | <gap or `clean`> |
| 6. Verification | X / Y | Z | <gap or `clean`> |
| 7. Packaging | X / Y | Z | <gap or `clean`> |

### Top-3 Finish-Line Moves
1. **[Pillar — Target]:** <concrete gap and exact completion move>.
2. **[Pillar — Target]:** <concrete gap and exact completion move>.
3. **[Pillar — Target]:** <concrete gap and exact completion move>.

Which move (`1`, `2`, `3`, or `skip`) should we execute via `deepen`, `fix`, or `orchestrate`?
```
