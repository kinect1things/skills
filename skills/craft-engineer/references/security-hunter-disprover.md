# Mode 4: `security` — Adversarial Hunter → Skeptic → Referee Security Audit

Security reviews fail when they either dump noisy theoretical warnings (alert fatigue) or miss subtle authorization and logic flaws that static scanners cannot see. This mode pairs **Deterministic Risk Triage + Scan-Then-Read** with a three-way adversarial **Hunter → Skeptic (Disprover) → Referee** filter.

---

## Hard Safety Boundaries

- **Read-Only Auditor by Default:** Do **not** edit source code during an audit pass unless the user explicitly asks to remediate specific verified findings.
- **Never Quote Literal Secrets:** If you find a hardcoded API key, token, private key, password, or credential in code, tests, or git history, report `path:line` and secret type—**never print the secret value**.
- **No Destructive Exploits:** Never run destructive payloads against live systems, push commits, or alter production state.

---

## 5-Phase Adversarial Audit Workflow

### Phase 1: Deterministic Risk Triage & Attack-Surface Inventory
Define the audit boundary (full repo, specific module, or branch diff `git diff <base>...HEAD`), rank files deterministically by risk before deep reading (**`CRITICAL`**: auth/session/crypto/RBAC/parsers → **`HIGH`**: state mutations/DB/concurrency/outbound HTTP → **`MEDIUM`**: UI/wiring/helpers; style/formatting nits are explicitly out of scope), and inventory all high-risk entry points:
- **Identity & AuthZ:** Login, session/JWT/cookie handling, OIDC/SAML callbacks, RBAC/IAM checks, breakglass/setup locks (write-endpoint auth must fail closed even when uninitialized/pre-setup—never depend on bootstrap state), `GET` read/export/list routes missing from auth middleware, cookie-authenticated JSON API mutations or logout missing `X-CSRF-Token`, and privilege escalation paths.
- **Crypto & Secrets:** Key storage (refuse ephemeral boot-generated signing/encryption keys that break persistence across restarts; enforce `0700` data dirs and `0600` DB/WAL/key/socket permissions on creation), **pinned authority keys** (never verify a signed job/token using a public key supplied inside the untrusted payload itself), constant-time comparisons, CSPRNG usage, TLS/cert validation, and secret scrubbing.
- **Untrusted Input, Scoping & Strict-CSP:** SQL/command/template/HTML injection, SSRF, path traversal, deserialization, archive/zip slip, header/host spoofing, user-created slugs/names bypassing content/abuse filters, raw unvalidated tenant/site scope strings bypassing typed scope guards, and (in strict-CSP apps) inline `<style>`/`<script>`/`style=`/`onclick=`/`innerHTML` violations.
- **State & Race Conditions:** TOCTOU checks, replay attacks, non-atomic balance/quota/state transitions, fail-open error paths, and unquarantined legacy-interop fallbacks silently downgrading core security policy.
- **Supply Chain, Unsafe Budget & Container Hygiene:** Unbudgeted `unsafe`/low-level escape blocks outside an audited allowlist, unpinned CI actions or container base digests, overly broad permissions, root containers, secret leakage in logs/artifacts, and deployment PII.

### Phase 2: Scan-Then-Read (Free/OSS Native Tooling First)
Run the repository's native free/open-source static analyzer, dependency vulnerability audit, secret scanner, and container/IaC scanner first (record any missing scanner as `UNOBSERVABLE`, never `PASS`).
- **Specialist Escalation:** When auditing deep vertical domains (embedded/firmware memory safety, cryptographic constant-time/formal proofs, smart contracts, or custom SAST variant rules), stay as the Hunter-vs-Disprover coordinator and invoke the repository's native specialized harnesses (fuzzers, formal provers, constant-time/mutation suites, or installed specialist skills) rather than improvising shallow prose checks.

**Then manually read every line** in the scoped attack surface—scanners miss business-logic flaws, broken object-level authorization (IDOR), and fail-open auth gates.

### Phase 3: Hunter — Submit Concrete Candidates (+ Variant Expansion)
For each suspected vulnerability (including **sharp-edge footgun APIs** and **fail-open insecure defaults**), draft a structured candidate and run a quick **variant analysis** sweep across sibling modules for the same pattern:
- **Location:** Exact `path:line` (and commit/diff context if differential).
- **Preconditions:** What attacker capability is required (unauthenticated, authenticated operator, malicious payload, compromised peer)?
- **Exploit Path:** Exact step-by-step data flow from untrusted input to vulnerable sink.
- **Impact:** Concrete consequence (auth bypass, RCE, secret exposure, privilege escalation, DoS).

### Phase 4: Skeptic (Disprover) & Independent Referee Adjudication
First switch posture to a **ruthless Skeptic** and try to **disprove** every Hunter candidate:
- Trace upstream middleware, routers, auth guards, framework protections, and reverse-proxy/CSP headers—does an outer gate actually block the path?
- Check type constraints, bounds checks, parameterized queries, and sanitizers along the exact call graph.
- Verify the code path is actually reachable in production (not dead code or a test-only harness).

Then run an independent **Referee** adjudication weighing both the Hunter's exploit path and the Skeptic's counter-evidence to assign calibrated confidence and final verdict (**only Referee-verified findings clear for remediation**):
- **`VERIFIED`**: Survived Skeptic disproof with a concrete, reachable exploit path and clear impact.
- **`DISPROVED`**: Blocked by an actual upstream/framework control or unreachable (record why, drop from final findings).
- **`UNOBSERVABLE`**: Depends on external deployment config not visible in the repo (report separately as an assumption/verification item, never as a confirmed vuln).

### Phase 5: Report & Remediation Gate
Present **only `VERIFIED` findings** ranked by severity (`CRITICAL` / `HIGH` / `MEDIUM` / `LOW`), followed by a brief `UNOBSERVABLE` assumptions list and scanner coverage table:

```markdown
### Verified Findings
- **[CRITICAL|HIGH|MEDIUM|LOW] `path/to/file.ext:line` — <vuln class>**
  - **Precondition:** <attacker capability>
  - **Exploit Path:** <source → sink>
  - **Skeptic / Referee Verdict:** <why upstream auth/framework guards do NOT block this + calibrated confidence>
  - **Remediation:** <1-line concrete fix>

### Scanner Coverage
| Scanner | Status | Notes |
|---|---|---|
| `<tool>` | `PASS` / `FAIL` / `UNOBSERVABLE` | <finding count or missing binary> |
```

End by asking which Referee-verified findings (if any) the user wants remediated—each fix then runs on a safe branch inside an **immutable fixer scope** (locked strictly to the chosen findings and their direct seam) via Mode 3 (`fix`) with a red-to-green regression test.
