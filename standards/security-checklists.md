# Security & Hardening Blueprints (`SEC-1`..`SEC-10`)

Drop-in implementation checklists backing [../coding_standards.md](../coding_standards.md). Every item is stack-agnostic and uses free, open-source tooling.

---

## 1. Auth, Session & Mutating-Route Audit (`SEC-1`, `SEC-2`, `SEC-3`)

- **Pre-Setup Fail-Closed:** Write routes (`/api/*`, `/admin/*`, `/setup` post-init) must return `401`/`403` even when no admin exists yet. Never leave auth middleware disabled during bootstrap.
- **One-Time `/setup` Lock:** Once initial admin creation succeeds, atomically flip a persisted initialization flag and return `403`/`404` on any subsequent `/setup` `POST`.
- **Cookie & Session Hardening:**
  - Public HTTPS cookies: `__Host-<name>=...; Path=/; Secure; HttpOnly; SameSite=Strict`.
  - Plain-HTTP loopback dev/local cookies: pair session cookies with an origin-bound header (`X-App-Origin-Key` + `Sec-Fetch-Site: same-origin` + strict `Host == localhost:<port>` allowlist).
  - Never accept ambient `X-Forwarded-For`, `X-Forwarded-Proto`, or `X-Forwarded-Host` unless `TRUSTED_PROXIES` is explicitly configured and the peer socket IP matches it.
- **Mutating-Route Gate Script Pattern:**
  Run a repo check in CI verifying every `POST`/`PUT`/`PATCH`/`DELETE` handler calls both an authorization/permission check and CSRF verification (except protocol/login endpoints listed in a reviewed `mutating-route-allowlist.txt` with explicit rationale).
- **Native SSO Over Forward-Auth:** Integrate OIDC/SAML directly with state/nonce/PKCE verification and group/role allowlists rather than trusting external proxy identity headers.

---

## 2. Socket-Level SSRF & Redirect Defense (`SEC-4`)

Validate the **resolved peer IP at socket connect time** (defeating DNS rebinding), never just the parsed URL string before DNS lookup.

1. **Client Configuration:**
   - Disable ambient `HTTP_PROXY` / `HTTPS_PROXY` inheritance on untrusted fetchers.
   - Disable automatic redirect following; implement a manual loop (`max 5 hops`).
   - On every redirect hop: re-run URL + socket-IP validation, and **strip `Authorization`, `Cookie`, and custom auth headers** whenever scheme, host, or port changes.
2. **Permanent Blocklist (Never Overridable Unless Explicitly Allowlisted):**
   - **IPv4:** `0.0.0.0/8`, `127.0.0.0/8` (loopback), `169.254.0.0/16` (link-local & cloud metadata `169.254.169.254`, `169.254.170.2`), `100.64.0.0/10` (CGNAT including `100.100.100.200`), RFC 1918 private ranges (`10.0.0.0/8`, `172.16/12`, `192.168/16`), `198.18.0.0/15` (benchmarking), `224.0.0.0/4` (multicast), `240.0.0.0/4` (reserved/broadcast).
   - **IPv6:** Unwrap *only* IPv4-mapped `::ffff:0:0/96` into the IPv4 validator. Block `::/128`, `::1/128` (loopback), `fe80::/10` (link-local), `fc00::/7` (ULA including `fd00:ec2::254`), `64:ff9b::/96` & `64:ff9b:1::/48` (NAT64), `::ffff:0:0:0/96` (SIIT), `100::/64` (discard), `2001::/23` (Teredo/IETF protocol), `2001:db8::/32` (docs), `2002::/16` (`6to4`), `ff00::/8` (multicast), and default-deny anything outside `2000::/3` Global Unicast.
3. **Filesystem Containment:** Open user-supplied relative paths with `O_NOFOLLOW` / capability-scoped directory handles (`cap-std` or `openat2` `RESOLVE_BENEATH`), rejecting `..`, NUL bytes, and symlink escapes outside explicit allowed roots.

---

## 3. Secrets, Zeroization & Boundary Scrubbing (`SEC-5`, `SEC-6`)

- **Key Persistence & Permissions:** Refuse ephemeral boot-generated signing or DB encryption keys that break restart continuity; create key/DB/WAL/socket files with `0600` and sensitive data directories with `0700`.
- **Envelope Encryption with Context-Bound AAD:** Bind authenticated encryption (`AES-256-GCM` / `XChaCha20-Poly1305`) to length-prefixed AAD `(table, row_id, column, scope_id, key_version)` so ciphertext cannot be transplanted across rows or tenants.
- **In-Memory Zeroization & Host Pinning:** Wrap secret bytes in zeroizing buffers on drop; enforce `allowed_hosts` on outbound secret injection (`secrets.*`, `env.*`, `file.*`) so a prompt-injected URL cannot exfiltrate credentials to an attacker host.
- **I/O-Boundary Scrubbing:** Redact active secrets (including Base64 standard/URL-safe variants across all 3 phase alignments and JSON-escaped forms) to `***` across stdout/stderr, background job error columns, logs, and SSE streams without holding non-zeroizable regex DFA tables in heap RAM.
- **Pinned Authority & Quarantined Legacy Interop:** Verify signatures strictly against pinned keys (never keys shipped inside the untrusted payload). Isolate mandatory RFC/protocol legacy algorithms inside one explicitly named, visibly badged `legacy_interop` module so scanners can verify zero accidental spread.

---

## 4. AI / MCP Untrusted-Content Framing (`SEC-7`)

- **Hard Isolation:** Context compilers and read-only AI/MCP tools must have zero code paths or handles to secret-unsealing primitives.
- **Explicit Framing:** Wrap untrusted crawled pages, inbound emails, webhooks, issue bodies, and repo comments in unambiguous untrusted-data delimiters before passing them to LLM/MCP consumers.
- **Zero Shell Evaluation:** Never pass declarative verification predicates, webhook templates, or scraped metadata to `sh -c`, `eval`, or shell interpolation.

---

## 5. HTTP Headers, TLS, Binary & Container Hardening (`SEC-8`, `PORT-3`)

- **Required HTTP Response Headers (`scripts/standards-gate.sh --http <url>`):**
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains` (on HTTPS)
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY` + `Content-Security-Policy: ...; frame-ancestors 'none'`
  - `Referrer-Policy: no-referrer`
  - `Permissions-Policy: geolocation=(), microphone=(), camera=()`
  - `Cache-Control: no-store` on authenticated/secret API responses; `Cache-Control: no-cache` on SPA/HTML entrypoints
  - Reject HTTP `TRACE` (`400`/`403`/`405`/`501`)
- **ELF Binary Hardening (`scripts/standards-gate.sh --binary <path>`):**
  - Position-Independent Executable (`ET_DYN`), non-executable stack (`GNU_STACK` without `E`), Full RELRO (`GNU_RELRO` + `BIND_NOW`), zero `RPATH`/`RUNPATH`, and `--remap-path-prefix` for reproducible path-free builds.
- **Container Runtime Hardening:**
  - Pin base image digests, run as fixed non-root UID/GID (`65532:65532`), and verify under `--read-only --tmpfs /tmp:rw,noexec,nosuid,mode=1777,size=64m --cap-drop=ALL --security-opt=no-new-privileges:true` with `/healthz` + graceful `SIGTERM` exit `0`.
