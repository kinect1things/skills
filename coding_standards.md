# Universal Coding Standards

Evidence-first, mechanically enforceable engineering standards for human and AI contributors across all repositories and stacks.

- **Enforcer & Bootstrap:** `scripts/standards-gate.sh` (`--all`, `--staged`, `--stack`, `--strict-tools`, `--binary`, `--http`, `--selftest`) · `scripts/init-standards.sh` (`--all`, `--linters`, `--hooks`, `--ci`)
- **Blueprints & Linters:** `standards/security-checklists.md` · `standards/ci-templates.md` · `standards/adoption-templates.md` · `standards/linters/`
- **Enforcement Tiers:** `[AUTO]` = checked by `standards-gate.sh`, linters, or CI · `[REVIEW]` = verified in diff/PR review · `[DESIGN]` = verified at architecture/design checkpoints

---

## 1. Scope & Precedence (`BASE`)

- **`BASE-1 [DESIGN]` Baseline Contract:** Treat this document as the universal floor for architecture, security, reliability, UI craft, and verification. Repository-local `AGENTS.md`, `CONTRIBUTING.md`, or ADR files may specialize or tighten rules (e.g., stricter crypto suites, SPDX headers, domain taxonomies), never weaken safety, fail-closed auth, portability, or verification gates.
- **`BASE-2 [DESIGN]` Free/OSS Tooling Bias:** Prefer the repository's native toolchain and free, open-source local linters, scanners, and test runners. Never depend on paid SaaS gates or closed-source features as baseline requirements.
- **`BASE-3 [REVIEW]` Three-Valued Truth & Fresh-Evidence Iron Law:** Report every check as **`PASS`**, **`FAIL`**, or **`UNOBSERVABLE`**—never mark skipped tests, missing tools, or unreachable targets as `PASS`. Any code edit invalidates prior test/lint results; re-run verification *after* the final edit before claiming `PASS`.

---

## 2. Architecture & Simplicity (`ARCH`)

- **`ARCH-1 [DESIGN]` Deep Modules Over Shallow Pass-Throughs:** Design modules whose small, predictable interface hides non-trivial state, error handling, and orchestration. Delete dead layers and collapse pass-through wrappers, single-method delegates, and concepts fragmented across 4+ files before adding new abstractions.
- **`ARCH-2 [REVIEW]` Rule of Three & Zero-Dep Bias:** Never introduce a factory, trait/interface, or wrapper without ≥ 3 concrete callers/implementations or a real I/O boundary. Do not add a third-party dependency when `<30` lines of standard library code solves the problem cleanly.
- **`ARCH-3 [DESIGN]` Single Service Seam & End-to-End Wiring:** Drive UI, HTTP/RPC APIs, and CLI commands from the same shared domain/service layer—never bury mutations or validation rules in UI/template handlers. Ship zero compiled-but-unwired features lacking live runtime callers; when multi-process state mutates, notify sibling processes over an explicit reload or event bus.
- **`ARCH-4 [REVIEW]` Type-Driven Boundaries (`Parse, Don't Validate`):** Parse raw untrusted inputs (including tenant/org/site scope IDs) once at the I/O edge into validated domain types or typed scope extractors (`TenantScope`, `SiteScope`). Inner domain and DB functions must accept only trusted typed values—never raw `tenant_id` or `site_id` strings.
- **`ARCH-5 [REVIEW]` Eliminate Sharp-Edge APIs:** Replace boolean trap parameters (`save(true, false)`), stringly-typed states, order-dependent call sequences, and contradictory optional/boolean state bags (`isLoading`, `isError`, `data?`) with typed option structs, `Result`/`Option`, and discriminated unions with exhaustive matching.
- **`ARCH-6 [DESIGN]` Additive Schema & API Evolution:** Persist and evolve schemas and wire contracts via **Expand → Migrate → Contract**—never destructive in-place drops or renames. Keep new fields optional, ignore unknown response fields in clients, deprecate with sunset windows, and make startup migrations idempotent across multi-version jumps (`v1.0 → v1.4`).
- **`ARCH-7 [AUTO]` Zero-Shortcut Hygiene:** Leave zero `TODO`/`FIXME`/`HACK` stubs, zero linter or type suppressions (`#[allow(...)]`, `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, `// nolint`, `# type: ignore`, `# noqa`), zero empty `catch`/`except` blocks, zero production `.unwrap()`/`.expect()`/`panic!()`, and zero `|| true` error swallowing.

---

## 3. Security, Cryptography & Fail-Closed Boundaries (`SEC`)

- **`SEC-1 [DESIGN]` Fail-Closed Defaults:** Default-deny every auth and authorization path—including pre-setup/uninitialized state (never rely on bootstrap state to guard write routes). Bind loopback (`127.0.0.1`) by default, never `0.0.0.0`. Require explicit allowlists for `Host`, `Origin`, and CORS (never wildcard `*` or unvalidated `X-Forwarded-For` trust). Permanently lock one-time `/setup` routes immediately after initialization.
- **`SEC-2 [AUTO]` Mutating-Route Protection:** Enforce explicit authorization checks and CSRF verification (`X-CSRF-Token` / SameSite + token) on every `POST`/`PUT`/`PATCH`/`DELETE` route, including cookie-authenticated API mutations and logout. Mechanically audit all mutating handlers against an explicit, rationale-backed allowlist for protocol/login endpoints.
- **`SEC-3 [DESIGN]` Native Auth Over Forward-Auth:** Prefer native OIDC/SAML SSO or the app's own local login (self-signup disabled, explicit allowlist, `__Host-` `Secure; HttpOnly; SameSite=Strict` cookies, hashed API tokens) over proxy forward-auth header trust.
- **`SEC-4 [DESIGN]` Socket-Level SSRF, Redirect & Path Containment:** Validate resolved IPs at socket connect time (defeating DNS rebinding), disable ambient `HTTP_PROXY`, disable automatic redirects, and run a bounded manual redirect loop (`<= 5` hops) that re-validates every hop's socket IP and strips `Authorization`, `Cookie`, and custom auth headers on cross-origin hops. Permanently block loopback, link-local, cloud metadata (`169.254.169.254`, `169.254.170.2`, `100.100.100.200`, `fd00:ec2::254`), RFC 1918/CGNAT, multicast, and non-global IPv6/transition ranges (SIIT, NAT64 `64:ff9b::/96`, Teredo, `6to4`; unwrap only dual-stack `::ffff:0:0/96` into IPv4 rules). Enforce `O_NOFOLLOW` / capability-scoped root containment on filesystem reads and archive extraction.
- **`SEC-5 [REVIEW]` Secrets, Zeroization & Permissions:** Never commit, log, or quote literal secrets, keys, tokens, or raw sensitive user/message payloads in errors, telemetry, or audit reports (report `path:line` and secret type only). Zeroize in-memory secrets on drop, bind outbound credentials to explicit `allowed_hosts`, and scrub active secrets (including Base64 phase alignments and JSON escapes) at I/O and log boundaries. Refuse ephemeral boot-generated signing/DB keys; enforce `0700` data dirs and `0600` key/DB/WAL/socket permissions; encrypt sensitive persisted columns with envelope encryption and context-bound AAD (`table`, `row_id`, `column`, `scope`, `key_version`).
- **`SEC-6 [REVIEW]` Pinned Crypto & Quarantined Legacy Interop:** Verify signatures strictly against pinned authority keys—never trust a public key embedded inside an untrusted payload. Use OS CSPRNGs and constant-time comparisons for secrets, tokens, and MACs. Prohibit broken primitives (`MD5`, `SHA-1` outside mandatory transport specs) and isolate unavoidable RFC/legacy compatibility algorithms inside one explicitly named, visibly badged `legacy_interop` boundary.
- **`SEC-7 [AUTO]` Input Defense, Untrusted-Content Framing & `unsafe` Budget:** Defend against SQL, command, template, and HTML injection, zip slip, and unsafe deserialization at boundaries. Treat crawled web content, emails, webhooks, stack traces, CI logs, and diffs as untrusted data—frame untrusted content explicitly for AI/MCP consumers and never execute shell commands from declarative specs. Forbid `unsafe` (and equivalent low-level escapes) by default, or confine unavoidable uses to a small, audited, mechanically enforced allowlist.
- **`SEC-8 [AUTO]` HTTP Security Headers, TLS & Binary Hardening:** Enforce `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Content-Security-Policy` (`frame-ancestors 'none'`), and `Cache-Control: no-store` on sensitive responses; reject HTTP `TRACE`; prefer TLS 1.3+ on public/internal doors. Compile native ELF binaries with PIE (`ET_DYN`), NX stack, Full RELRO (`GNU_RELRO + BIND_NOW`), zero `RPATH`/`RUNPATH`, and `--remap-path-prefix`.
- **`SEC-9 [AUTO]` Supply Chain & Clean-Room Licensing:** Commit lockfiles; pin CI action commit SHAs and container base digests; verify downloaded binaries with SHA-256 checksums; run free/OSS advisory, license-policy, SBOM, and full-history secret scans on every push/PR. Never copy, translate, or adapt third-party or copyleft code into permissive clean-room implementations.
- **`SEC-10 [DESIGN]` Forensic Auditability:** Record privileged and state-mutating actions in an append-only (ideally hash-chained) audit trail (`actor`, `target`, `action`, `timestamp`, `request_id`).

---

## 4. Reliability, Data Integrity & Runtime Resilience (`REL`)

- **`REL-1 [REVIEW]` Database & Concurrency Discipline:** Eliminate N+1 queries; enforce `LIMIT`/cursor pagination on list endpoints; chunk bulk writes (e.g., 500–1,000 rows). Never perform external HTTP, RPC, or file I/O inside an open database transaction. Keep transactions short, enforce deterministic lock ordering across code paths, and avoid coarse global locks or blocking I/O on hot request paths.
- **`REL-2 [DESIGN]` Crash-Safe Durability & Idempotency:** Persist critical state with atomic `write-temp → fsync → rename` or WAL commits (`SIGKILL`-safe). Acknowledge queue jobs and webhooks only after durable commit, routing poison-pill payloads to dead-letter/quarantine lanes instead of crash-looping. Require idempotency keys on retried mutations, and never allow automated sync loops to silently overwrite operator-declared manual records.
- **`REL-3 [REVIEW]` Time, Precision & Unicode Boundaries:** Persist timestamps in UTC and use timezone-aware calendar math (never naive `+ 24h` day math across DST). Use monotonic clocks for durations/timeouts, logical/ordered IDs for distributed ordering, and bounded clock-skew leeway on token expiry. Never use binary floats for money or exact quantities (use minor-unit integers or arbitrary-precision decimals) or direct `a == b` float equality. Normalize Unicode (`NFC`) at boundaries, slice strictly on character/grapheme boundaries (never raw byte offsets after case-folding), and strip invisible bidi/control overrides.
- **`REL-4 [REVIEW]` Caching, Traffic & Backpressure:** Namespace cache keys by scope/tenant and schema version, invalidate on write, bound negative-cache TTLs, and coalesce concurrent misses (single-flight + jitter). Cap retries with exponential backoff and jitter (stop immediately on `401`/`403`), keep downstream timeouts strictly shorter than upstream caller deadlines, wrap outbound calls in circuit breakers, apply per-actor rate limits (`429` + `Retry-After`), and bound all in-memory queues, pools, and maps to prevent memory, FD, and listener leaks.
- **`REL-5 [REVIEW]` Deterministic Compute & Data Pipelines:** Pin RNG seeds in simulations and tests, enforce deterministic sort tie-breakers, prevent temporal/lookahead data leakage in analytics and backtests, and isolate pure computation from I/O orchestration.
- **`REL-6 [AUTO]` Operability & Clean Lifecycle:** Validate required env vars, files, and ports at startup, failing fast with a plain diagnostic error naming **what failed**, **the exact field**, and **how to fix it**. Split **Liveness** (`/healthz`) from **Readiness** (`/readyz`), emit structured contextual logs with request correlation IDs, drain in-flight requests cleanly on `SIGTERM` before closing storage pools, provide atomic backup/export paired with integrity-checked restore, and revoke active sessions/tokens/child records cleanly on delete cascades.

---

## 5. UI, Copy & Visual Craft (`UI`)

- **`UI-1 [AUTO]` Visual & Spatial Craft Lock:** Never flatten, rigidify, strip, or "standardize" bespoke 3D glass surfaces, optical bezels, corner registration brackets, depth shadows, `backdrop-filter`, WebGL/Canvas stages, shaders, `z-index` strata, or root theme attributes (`data-glass`, `data-bg`, `data-hud-*`) into generic flat cards. Always refactor the headless seam (`*Adapter`, `*Store`, `*Client`), not the skin, and preserve no-glass-on-glass compositing.
- **`UI-2 [AUTO]` Strict-CSP & Zero-CDN Discipline** *(for strict-CSP or air-gapped apps)*: Embed or self-host all CSS and JS; forbid external CDN `<script>`/`<link>` tags, inline `<style>`/`<script>`, `style="..."`, `onclick="..."`, and untrusted `innerHTML`.
- **`UI-3 [REVIEW]` Plain Copy & Truthful State:** Use plain action verbs (`Create`, `Sign`, `Save`, `Connect`, `Run`, `Delete`) instead of opaque metaphor jargon (`Mint`, `Anchor`, `Forge`, `Hydrate`). Avoid compound `A & B` headings, duplicate navigation links, storage/implementation jargon in UI headers, and leaked third-party vendor/competitor names in visible copy. Never ship fake telemetry, catch-all `200` placeholder routes masking `404`s, or demo data on clean non-demo boots (`--demo` must be strictly opt-in).
- **`UI-4 [REVIEW]` 6-State Views & Human-Error Protection:** Every view must handle `Empty` (calm guidance + CTA), `Loading` (zero layout jump, double-submit disabled), `Populated` (paginated, survives long strings and 10,000+ rows), `Stale` (visible offline/lag indicator), `Forbidden` (clear reason), and `Error` (plain recovery action, zero raw stack traces). Use `tabular-nums` on live counters, clickable cross-links on entity references, dirty-form unsaved guards, server-verified type-to-confirm on destructive deletes, and full keyboard flow (`Tab`, `:focus-visible`, `Esc`, `Enter`).

---

## 6. Vanilla Portability & Packaging (`PORT`)

- **`PORT-1 [AUTO]` Zero Deployment PII:** Keep zero environment-specific identifiers in tracked files—no local home directory paths, usernames, RFC 1918 private IPs, hardware MAC addresses, internal codenames, or private non-RFC internal TLDs. Hoist environment specifics into typed configuration/env with `.env.example` and RFC-compliant defaults (`example.com`, `example.local`, `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`, `node-01`, `default-project`).
- **`PORT-2 [AUTO]` Clean-Boot & Packaging Hygiene:** Ensure deterministic single-command builds, an explicit `LICENSE` (plus SPDX headers where repo policy requires), zero leftover prototype/dev toggles, and an automated clean-boot smoke test against an empty temp data dir verifying zero seeded counts and zero demo data.
- **`PORT-3 [AUTO]` Hardened Multi-Arch Containers:** Build reproducible `amd64`/`arm64` images pinned by base digest and running as a fixed non-root UID/GID (e.g., `65532:65532`). Verify images under `--read-only` rootfs, `--cap-drop=ALL`, `--security-opt=no-new-privileges:true`, healthcheck, graceful `SIGTERM` exit `0`, and `Cache-Control: no-cache` on HTML entrypoints.

---

## 7. Debugging, Verification & Language Baselines (`VER`)

- **`VER-1 [REVIEW]` Red-to-Green Gate (`fix`):** Do not edit production code for a bug until **one named command** has been run and observed failing (`RED`). Execute: `Reproduce → Minimize → Rank Hypotheses → Instrument → Surgical Fix + Variant Sweep + Regression Test → Verify GREEN`. Stop after **3 consecutive failed attempts** on the same snag and surface plain-word options.
- **`VER-2 [REVIEW]` Real-Seam, Mutation-Resistant Tests:** Exercise real public seams so inverting the core condition breaks the test. Isolate shared state, inject deterministic clocks, pin random seeds, verify state-changing writes via read-back, disable HTTP redirects when asserting `302`/`404`, avoid tight wall-clock timing assertions, and add round-trip/idempotence property checks (plus fuzzing, UB checks, or mutation testing for parsers and crypto).
- **`VER-3 [REVIEW]` `Fix-One → Scan-the-Class`:** When catching a single naming, copy, bug, or security violation, sweep all sibling modules and templates for variants of the same class before closing.
- **`VER-4 [AUTO]` Local-First & Safe Process Execution:** Run formatters, linters, typecheckers, and tests locally before pushing. Terminate background test processes strictly by exact child PID—never broad pattern kills.
- **`VER-5 [AUTO]` Per-Stack Verification Baselines:**

| Stack | Required Local & CI Checks | Non-Negotiable Code Rules |
|---|---|---|
| **Rust** | `cargo fmt --all -- --check`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo test --workspace` (`--locked`), `cargo audit`, `cargo deny check` | Zero prod `.unwrap()`/`.expect()`/`panic!()`, `checked_*`/`saturating_*` & `str::get(...)` on untrusted data, `#![forbid(unsafe_code)]` or audited allowlist |
| **Go** | `gofmt -l .` (empty), `go vet ./...`, `go test -race -count=1 ./...`, `govulncheck ./...` | Explicit error handling (no ignored errors), propagate `context.Context` cancellation and timeouts |
| **Python** | Pinned lockfile/venv, `python3 -m py_compile`, `pytest` / `unittest`, `pip-audit` | Type annotations at public/I/O boundaries, explicit exception classes (never bare `except:`), resource cleanup via context managers |
| **TS / Web** | Strict `tsc --noEmit`, `npm ci`, `npm run build`, `npm audit` | Explicit error boundaries, zero `any`/suppression escapes, clean teardown of timers/listeners/subscriptions |
| **Shell / CI / IaC** | `yamllint`/syntax checks, idempotent second run (`changed=0`), full-history secret scan | `set -euo pipefail`, quoted expansions, `trap ... EXIT` cleanup, minimal `permissions`, pinned action SHAs, SHA-256 verified downloads, explicit `needs.<job>.result` checks in `if: always()` fan-ins, publish gated behind tests/scans |

---

## 8. Git, Reviews & Collaboration (`GIT`)

- **`GIT-1 [AUTO]` Branch & Commit Hygiene:** Work on feature/topic branches—never push directly to protected branches (`main`/`dev`). Make small, focused commits with plain-English messages under the repository's configured git identity. Never include AI attribution trailers.
- **`GIT-2 [REVIEW]` Evidence-Backed Communication & `Calls Made`:** Cite real `path:line` locations and fresh command outputs for every claim. Explain trade-offs in plain words with concrete examples, and list routine judgment calls under **`Calls Made`** so reviewers can audit or reverse them quickly.
- **`GIT-3 [REVIEW]` Objective, Full-Diff Reviews:** Always read the complete diff before reviewing—never sample truncated diffs. Tier concrete defects as `BLOCKER`, `MAJOR`, or `MINOR` with exact `path:line`, trigger, impact, and seam fix. Verify review suggestions against actual code before applying, and separate Generator from a read-only Evaluator on multi-subsystem builds.
- **`GIT-4 [REVIEW]` Compounding Memory:** Record settled architectural trade-offs, domain terminology, and rejected alternatives briefly in `GLOSSARY.md` or `docs/adr/` (when present) so future passes never re-propose rejected designs.

---

## 9. Anti-Rationalization Table

| Common Excuse | Rejection Rule |
|---|---|
| *"This bug is obvious; skip the reproduction script."* | **REJECT (`VER-1`).** Run one named command that turns `RED` before editing production code. |
| *"I'll tidy up this CSS / component wrapper while I'm here."* | **REJECT (`UI-1`).** Refactor the headless seam, never the visual skin. |
| *"The scanner or browser isn't installed, so mark it clean."* | **REJECT (`BASE-3`).** Missing observability is `UNOBSERVABLE`, never `PASS`. |
| *"This is a temporary stub or `#[allow]` just to pass CI."* | **REJECT (`ARCH-7`).** Fix the root seam; zero stubs, suppressions, or `|| true`. |
| *"The router handles auth later, so pre-setup doesn't matter."* | **REJECT (`SEC-1`).** Default-deny all routes from byte zero, including pre-setup. |
| *"Let me add a factory/trait so it's future-proof."* | **REJECT (`ARCH-2`).** Rule of Three: require ≥ 3 real callers or an actual I/O seam. |
| *"Validation happens inside the domain helper anyway."* | **REJECT (`ARCH-4`).** Parse untrusted inputs into typed boundaries once at the I/O edge. |
| *"Tests passed before my last 2-line tweak."* | **REJECT (`BASE-3`).** Fresh-Evidence Iron Law: re-run checks *after* the final edit. |
| *"Internal URLs don't need SSRF checks."* | **REJECT (`SEC-4`).** Validate socket IP + strip auth on cross-origin redirects on every outbound hop. |
| *"Local host/IP defaults make setup faster for me."* | **REJECT (`PORT-1`).** Keep tracked files 100% vanilla; hoist specifics to env/config. |

---

## 10. 60-Second Pre-PR Exit Gate

Run before every commit or PR (and re-run after any final edit):

1. `scripts/standards-gate.sh --all --stack` → `PASS` (report any missing external binary as `UNOBSERVABLE`).
2. Repository native test, lint, format, and typecheck suites → `PASS` (freshly run *after* final edit).
3. If UI/templates changed for a non-visual task: visual gate `PASS` + browser check (or `UNOBSERVABLE`).
4. If security/auth/crypto/outbound-HTTP changed: verify `standards/security-checklists.md` items (`SEC-1`..`SEC-10`).
5. Confirm zero unpinned CI actions, zero deployment PII, zero literal secrets, and clean-boot smoke passes.
6. Write PR/wrap-up with real `path:line` evidence, `Calls Made`, and exact `PASS`/`FAIL`/`UNOBSERVABLE` results.
