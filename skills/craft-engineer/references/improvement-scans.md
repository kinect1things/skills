# Domain-Agnostic Improvement Scans (`Fix-One → Scan-the-Class`)

When a user catches **one** violation—or asks for a sweep to tighten craft—never patch only that single line. Run a **class-wide scan** across all active pages, modules, and configs, then present a prioritized shortlist (or `BLOCKER/MAJOR/MINOR` list) so the entire codebase speaks with one clean cadence.

All 17 scans below are **100% domain- and stack-agnostic** and obey `visual-craft-lock.md` (never flatten 3D glass, HUD, or bespoke spatial aesthetics).

---

## Scan 1: Cadenced Purpose & Plain-Copy Clarity
- **Jargon / Metaphor Buttons:** Flag opaque or metaphor verbs (`Mint`, `Anchor`, `Seal`, `Forge`, `Hydrate`, `Orchestrate`) on user actions → replace with plain verbs (`Create`, `Sign`, `Save`, `Connect`, `Run`, `Delete`).
- **Compound `Thing & Thing` Headings & Parallel Grammar:** Flag split `A & B` titles, non-parallel sibling nav labels (prefer `Physical / Virtual / Network`), opaque ticker/code chips lacking spelled-out names, implementation/storage jargon in UI headers (`"SQLite-backed"`), and self-congratulatory `"Signed & Verified"` header badges.
- **Duplicate Navigation & Labels:** Flag repeated links across header, sidebar, and footer, or duplicated badges/labels on the same screen.
- **Leaked Inspiration Vendor Names:** Flag third-party reference/competitor product names left inside user-facing copy, tooltips, or headings.
- **Dead-End Error Copy & Edit-at-Source:** Flag generic `"Oops! Something went wrong"` copy lacking cause + next step. When fixing user-facing text that originates from i18n/translation files, CMS entries, or config/props, update it at its source rather than hardcoding an override in the component.

## Scan 2: Truthful State & Zero-Fake-UI
- **Failed Load Masked as Empty State (Critical on Sight):** Flag fetch/query errors that fall through into an empty-state message (e.g., `"No items yet"`) instead of rendering a plain error state with a retry action.
- **Fake Telemetry, Unexpiring Badges & Unverified Claims:** Flag hardcoded sparklines, static "live" counters (`"99.9%"`), unverified marketing claims (`"Trusted by 10,000+"`), hardcoded `"New"` badges with no expiry condition, and stock placeholder people (`pravatar`, `John Doe`, `Lorem ipsum`).
- **Clean-Boot Zero-Seed Gate & Demo Pollution:** Boot against an empty temp data dir, complete first-boot setup (without `--demo`), and assert **zero** pre-seeded orgs, tenants, entities, or records—any default-seed helper (e.g., `with_default_org_*()`, `seed_default_*()`) invoked on a clean non-demo boot fails immediately. Flag hardcoded demo rows, KPI counts, RBAC grants, or fallback tenant/site slugs (`--demo` must be strictly opt-in).
- **Catch-All Route Masking & Dead Plain-Text Entities:** Flag wildcard routes (`/{topic}/{sub}`) returning `200` placeholder pages instead of `404` (blinding dead-link checks), and table/card entity names that render as dead plain text instead of linking to their detail page.
- **Exposed Dev / Simulation Controls:** Flag leftover debug, seed, or simulation triggers visible in normal operator surfaces.
- **Broken Empty States & Unescaped Dynamic Output:** Verify empty tables/diagrams render cleanly and dynamic SVG/XML/HTML interpolations are properly escaped.

## Scan 3: Duplicate Plumbing & Foundation Drift
- **Re-Implemented Shared Primitives:** Flag SSRF guards, CIDR/host/port parsers, DB schema/column migration helpers, HTTP retry clients, or page-context/session builders duplicated across modules instead of consolidated in one `foundation` seam.
- **Hidden UI-Only Business Logic:** Flag mutations or validation rules buried in UI/template handlers instead of calling the shared service/API layer.
- **God Modules:** Flag monolith files mixing routing, auth, serialization, and domain state that should be decomposed along clean seams.
- **Compiled-But-Unwired Features & Split-Process Drift:** Flag library functions, listeners, or security controls that pass unit tests in isolation **but have zero callers in the CLI/runtime or UI**, or multi-process UI actions that mutate only local in-process caches without notifying sibling processes.

## Scan 4: Fail-Closed Boundaries & Idempotency
- **Untyped Scope Strings:** Flag raw `org_id`/`site_id`/`tenant_id` strings passed into queries instead of typed scope extractors.
- **Fail-Open Proxy & Header Trust:** Flag `X-Forwarded-For`, `Host`, or `Origin` headers trusted without explicit fail-closed validation.
- **Non-Idempotent Actions & Manual-Record Clobbering:** Flag state transitions that double-fire on retry/double-click, or automated sync loops that silently overwrite operator-declared manual records.
- **Hot-Path Locks & Unbounded Queues:** Flag coarse global locks (e.g., single `Mutex<DB>`), blocking I/O on hot request paths, or unbounded channels.

## Scan 5: Vanilla Baseline & Packaging Portability
- **Deployment / Lab PII Leaks:** Run the Vanilla Portability Sweep (see `deepen-and-hygiene.md`) for private RFC1918 IPs, `/home/` or `/Users/` paths, MACs, internal TLDs, or private repo URLs in manifests.
- **3rd-Party Bloat in Core Baseline:** Flag optional showcase bundles or third-party integrations baked into the core repo that belong in plugins or config.
- **Container & Cache Hygiene:** Flag unpinned base image/CI action digests, missing cross-arch or container-engine portability, wrong `USER`/`VOLUME` ordering, or HTML entrypoints missing `Cache-Control: no-cache`.

## Scan 6: Security & Strict-CSP Drift
- **Unbudgeted `unsafe` & Production Panics:** Flag `unsafe` blocks outside an explicit audited allowlist and `.unwrap()` / `.expect()` / `panic!()` calls in non-test production code paths.
- **Unquarantined Legacy Interop:** Flag weak/legacy compatibility fallbacks mixed into core code instead of isolated behind an explicit, visibly badged interop boundary.
- **Strict-CSP Inline Violations** *(in strict-CSP apps)*: Flag inline `<style>`, `<script>`, `style="..."`, `onclick="..."`, or `innerHTML` on untrusted data.

## Scan 7: Dead Code & Render Bloat
- **Orphaned Files & Helpers:** Flag unused legacy UI files, unreachable helpers, dead feature flags, or obsolete tests left behind after refactors.
- **Render-Blocking Assets:** Flag blocking external scripts or bloated entry bundles slowing initial load.

## Scan 8: Verification, CI & Operational Integrity
- **Broad Exception Masking & Silent Coercion:** Flag generic `catch`/`except` blocks placed above specific verification/security errors (turning a real failure into "unreachable"), silent type coercions in version/numeric guards (e.g., dotted version string coerced to `0`), and UTF-8 byte-offset slicing after case-folding.
- **Self-Matching & Redirect-Blind Probes:** Flag log queries or scanners that match their own query/detector literals, HTTP probes that follow redirects silently when asserting `302` or absence/deletion (disable redirects explicitly), and state-changing writes verified only by exit code instead of read-back.
- **CI Fan-In, Publish Ordering & Shell Traps:** Flag `if: always()` fan-in jobs that omit explicit `needs.<job>.result` checks (`skipped`/`cancelled` must fail loudly), publish workflows triggered in parallel with test workflows instead of gated behind them, `GITHUB_TOKEN` pushes that silently fail to trigger downstream workflows, and `set -e` / last-command exit traps in shell blocks.
- **Wall-Clock Test Flakiness:** Flag tight wall-clock timing assertions that pass on fast local machines and flake on 2-vCPU CI runners; prefer deterministic state transitions or monotonic counters.
- **Unsafe Process, Worktree & Polling Hygiene:** Flag `pkill -f` / pattern-based process kills (kill by exact captured child PID), tight-loop API polling without backoff (stop immediately on `401`/`403`), non-idempotent setup/migration scripts failing to reach `changed=0` on a second run, and filesystem checkers that accidentally walk git worktrees or miss untracked files via `git ls-files`.

## Scan 9: API Sharp Edges, Insecure Defaults & Tautological Tests
- **Sharp-Edge Footgun APIs (`sharp-edges`):** Flag boolean trap parameters (`save(true, false)`), stringly-typed states, or order-dependent call sequences that make misuse easy. *Remediative tweak:* Replace with typed option structs/enums or make invalid states unrepresentable.
- **Fail-Open Defaults (`insecure-defaults`):** Flag `0.0.0.0` default binds, wildcard CORS `*`, missing HTTP/DB timeouts, default-enabled debug/signup flags, or hardcoded fallback keys. *Remediative tweak:* Flip to fail-closed defaults (`127.0.0.1`, explicit allowlists, bounded timeouts, explicit opt-in).
- **Tautological / Hollow Tests:** Flag tests that mock out the real logic under test or assert static fixtures so they stay green even when the core condition is inverted. *Remediative tweak:* Test the real public seam and verify mutation resistance (inverting the logic breaks the test).

## Scan 10: Blast Radius, Temporal Coupling & Error Boundaries
- **Unmapped Blast Radius & Breaking Migrations:** Flag refactors or schema/wire changes with unverified downstream callers or destructive in-place drops/renames. *Remediative tweak:* Trace callers/contracts first and use **Expand → Migrate → Contract** for persisted schema/API changes.
- **Temporal Coupling:** Flag core business logic tightly coupled to raw `setTimeout`/`setInterval` or wall-clock `now()` calls. *Remediative tweak:* Separate pure decision logic from retry/timer orchestration and inject deterministic clocks for testing.
- **Missing Error Boundaries & Cleanup Leaks:** Flag entry points or UI subtrees lacking failure-containment boundaries, or error paths that leak locks, file handles, or subscriptions. *Remediative tweak:* Add structured containment with explicit resource cleanup (`defer`/RAII/`finally`).

## Scan 11: Type-Driven Boundaries (`Parse, Don't Validate`)
- **Shotgun Parsing:** Flag raw strings/primitives re-validated piecemeal deep inside domain functions instead of once at the I/O edge. *Remediative tweak:* Parse into a validated domain type / smart constructor at the boundary; inner logic accepts only trusted types.
- **Boolean Blindness & Illegal State Bags:** Flag `isValid(x) -> bool` checks that discard parsed structure, or loose boolean/optional field bags (`isLoading`, `isError`, `data?`) that allow contradictory states. *Remediative tweak:* Return `Result<T, E>`/`Option<T>` and replace flag bags with discriminated unions / enums with exhaustive matching.

## Scan 12: Database, Lifecycle & Runtime Resilience
- **N+1 Queries & Unbounded Fetches:** Flag DB queries inside loops, unconstrained `.all()`/`SELECT *` endpoints without `LIMIT`/cursor pagination, or huge bulk writes without chunking. *Remediative tweak:* Prefetch/join or batch queries, enforce cursor/limit pagination, and chunk bulk writes (e.g., 500–1,000 rows).
- **External I/O Inside Transactions & Lock Ordering:** Flag HTTP/RPC/file I/O executed inside an open DB transaction, or inconsistent table/resource lock ordering across code paths. *Remediative tweak:* Move external I/O outside transactions, enforce deterministic lock ordering, and keep transactions short.
- **Cancellation, Backpressure, Structured Logs & Graceful `SIGTERM`:** Flag async/DB work missing request cancellation tokens or timeouts, unbounded queues/caches lacking backpressure, vague `Error occurred` logs lacking structured context (never logging secrets), or servers that drop in-flight requests on `SIGTERM`. *Remediative tweak:* Propagate cancellation contexts + timeouts, bound pools/queues, emit structured contextual logs, and drain active requests before closing DB pools on `SIGTERM`.

## Scan 13: Data Integrity, Time, Precision & Text Boundaries
- **Timezones & Clock Skew:** Flag local-time persistence, naive `+ 24h` day math (breaks across DST), wall-clock ordering across distributed nodes, or missing clock-skew leeway on token/session expiry. *Remediative tweak:* Store UTC, use timezone-aware calendar math, use monotonic clocks for durations and logical/ordered IDs for global ordering, and add bounded expiry leeway.
- **Floating-Point Precision:** Flag binary floats used for currency, exact inventory, or direct equality (`a == b`). *Remediative tweak:* Use minor-unit integers or arbitrary-precision decimals for exact values, and epsilon tolerances for float comparisons.
- **Unicode & Text Boundaries:** Flag un-normalized lookups (`NFC`/`NFD`), byte-index slicing that splits multi-byte codepoints/graphemes, or unstripped invisible bidi/control characters. *Remediative tweak:* Normalize at boundaries, slice on character/grapheme boundaries, and strip control/bidi overrides.

## Scan 14: Caching, API Evolution & Traffic Resilience
- **Cache Invalidation & Stampedes:** Flag writes missing cache invalidation, un-namespaced cache keys (cross-tenant leaks), thundering-herd expirations lacking single-flight/jitter, or long negative-cache TTLs. *Remediative tweak:* Namespace keys by scope/version, invalidate on write, bound negative TTLs, and coalesce concurrent misses.
- **Additive API Evolution:** Flag breaking field renames/deletes or rigid deserializers that choke on unknown fields. *Remediative tweak:* Make additions optional, ignore unknown response fields, and deprecate with sunset windows before removal.
- **Retry Storms & Circuit Breakers:** Flag un-jittered retry loops, unbounded retries, retries on non-idempotent mutations without an idempotency key, or outbound calls missing circuit breakers and rate limits (`Retry-After`). *Remediative tweak:* Cap retries with exponential backoff + jitter, require idempotency keys on mutating retries, and wrap external calls in circuit breakers.

## Scan 15: Test Integrity, Memory & Dependency Hygiene
- **Flaky Tests & Missing Invariants:** Flag shared mutable test state, order-dependent tests, or example-only tests on parsers/codecs/state machines. *Remediative tweak:* Isolate test state, pin random seeds, and add round-trip/idempotence property checks (`decode(encode(x)) == x`).
- **Memory & Listener Leaks:** Flag unbounded in-memory maps/caches without eviction, unclosed handles/sockets, or un-removed event/timer listeners. *Remediative tweak:* Add bounded eviction policies and deterministic teardown hooks.
- **Lockfile & Dependency Bloat:** Flag unpinned package versions or heavy third-party dependencies added where `<30` lines of standard library suffices. *Remediative tweak:* Pin lockfiles and prefer stdlib primitives.

## Scan 16: Screen Coherence, Cadence & State Semantics
- **CTA ↔ Next-Step Match:** Every guided step or empty-state prompt (e.g., `"Step 1: Create Primary Resource"`) must pair with a visible primary button bearing the exact same name—never buried under a different synonym or jargon label (e.g., `"+ Create Store"`).
- **Prerequisite Gating:** Dependent actions (e.g., issuing or creating a child record when `0` prerequisites exist) must be disabled with a plain-word reason explaining what is missing rather than allowing a dead-end submit.
- **Cross-Widget Count Invariants:** Totals must equal the sum of their filter buckets (`Bucket A + Bucket B = All`), match the visible table row count, never disagree across summary cards on the same screen (`1` vs `0`), and never mix entity types (e.g., counting a hidden or parent entity inside a child-record counter).
- **Icon ↔ State Truth:** Never render success or completion icons (e.g., green checkmarks) on incomplete, pending, or unverified steps/items.
- **Single Mental Model per Screen:** Flag two competing tables, views, or competing terms for the same underlying resource on one page (e.g., showing two separate tables with different nouns for the same entity).
- **Truthful Session Role Badge:** Header/chrome role display must come directly from the authenticated backend session role—never from a 2-branch fallback ternary (e.g., `role === 'admin' ? 'Admin' : 'Owner'`) that silently mislabels other roles.

## Scan 17: Web Platform & Accessibility Floor
- **Non-Native Interactive Controls:** Flag clickable `<div>`/`<span>`/`<article>` elements with `onClick` instead of native `<button>` or `<a href>` (unreachable by keyboard and silent to screen readers).
- **Focus & Zoom Destruction:** Flag `outline: none` without a replacement `:focus-visible` style, controls styled on `:hover` without `:focus-visible`, and viewport tags or listeners that disable zoom (`user-scalable=no`, `maximum-scale=1`).
- **Missing Text Alternatives & Placeholder-as-Label:** Flag content images (`<img>`, `<Image>`, `<NuxtImg>`) missing `alt` text (decorative images must use `alt=""`) and form inputs relying solely on `placeholder` instead of a `<label>`.
- **Hidden-at-Rest & Unbounded Motion:** Flag content initialized at `opacity: 0` waiting on client JS to become visible (breaks when JS fails/lags), missing `prefers-reduced-motion: reduce` fallbacks, blanket `transition-all`, and infinite decorative `animate-pulse`/`animate-bounce` on non-skeleton elements.
- **Automated Rendered Audit:** Run `scripts/craft-browser-audit.mjs --url <url> --viewports 1440x900,390x844` to mechanically catch rendered WCAG AA contrast failures, empty accessible names, unlabeled form inputs, broken images, missing `alt`, tiny text, and mobile horizontal overflow under strict CSP without injecting scripts or styles.

---

## Scan Output Contract (Compact & Actionable)
Group findings by scan class with exact `path:line`, the offending pattern, and the 1-line simplification—then **STOP** and ask which class(es) or items the user wants executed:
```markdown
### Improvement Scan Results (<Scope>)
1. **[Scan Class] — N occurrences:** `file:line` (`"Old Pattern"` → `"Clean Replacement"`), …
2. **[Scan Class] — N occurrences:** …

Which item(s) should I execute (`1`, `2`, `all`, or `skip`)?
```
