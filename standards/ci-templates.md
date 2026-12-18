# CI & Gate Templates (`SEC-9`, `PORT-3`, `VER-5`)

Copy-paste GitHub Actions building blocks enforcing minimal `permissions`, SHA-pinned actions, `set -euo pipefail`, SHA-256 checksum verification, fail-loud fan-in gates, and hardened multi-arch container smoke tests.

> Replace placeholder action SHAs (`<PINNED_SHA>`) with verified commit SHAs for the target release tag before committing. Jobs default to self-hosted runners via `vars.CI_RUNS_ON` and can be overridden to `["ubuntu-latest"]` per repository where hosted runners are desired.

---

## 1. Workflow Safety Invariants

```yaml
permissions:
  contents: read # Elevate only on the specific publish job

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true
```

- **Fail-Loud `if: always()` Fan-In Gate:** Whenever an aggregator job uses `if: always()` across `needs: [lint, test, secrets]`, explicitly reject `failure`, `cancelled`, and `skipped` results so canceled/skipped upstream jobs never turn green:
  ```yaml
  gate:
    if: always()
    needs: [lint, test, secrets]
    runs-on: ${{ fromJSON(vars.CI_RUNS_ON || '["self-hosted","linux"]') }}
    steps:
      - name: Verify all required jobs succeeded
        run: |
          set -euo pipefail
          for res in "${{ needs.lint.result }}" "${{ needs.test.result }}" "${{ needs.secrets.result }}"; do
            if [ "${res}" != "success" ]; then
              echo "Gate failed: upstream job result='${res}'" >&2
              exit 1
            fi
          done
  ```
- **Publish Gating:** Never run release/container publish jobs in parallel with tests or secret scans—require `needs: [stack_checks, secrets, container_smoke]`.

---

## 2. Universal Hygiene, Portability & Full-History Secret Scan

```yaml
  hygiene-and-secrets:
    name: Standards Gate & Secret Scan
    runs-on: ${{ fromJSON(vars.CI_RUNS_ON || '["self-hosted","linux"]') }}
    steps:
      - uses: actions/checkout@<PINNED_SHA>
        with:
          fetch-depth: 0

      - name: Run Universal Standards Gate
        run: bash scripts/standards-gate.sh --all --all-files

      - name: Run SHA-256 verified Gitleaks full-history scan
        run: |
          set -euo pipefail
          VER="8.24.2"
          case "$(uname -m)" in
            x86_64) ARCH="x64"; SHA="fa0500f6b7e41d28791ebc680f5dd9899cd42b58629218a5f041efa899151a8e" ;;
            aarch64|arm64) ARCH="arm64"; SHA="574a6d52573c61173add7ddb5e3cc68c0e82cb0735818a1eeb9a0a2de1643fbc" ;;
            *) echo "Unsupported arch: $(uname -m)" >&2; exit 1 ;;
          esac
          TMP="$(mktemp -d)"
          trap 'rm -rf "$TMP"' EXIT
          curl -fsSL -o "$TMP/gitleaks.tar.gz" \
            "https://github.com/gitleaks/gitleaks/releases/download/v${VER}/gitleaks_${VER}_linux_${ARCH}.tar.gz"
          echo "${SHA}  $TMP/gitleaks.tar.gz" | sha256sum -c -
          tar -xzf "$TMP/gitleaks.tar.gz" -C "$TMP" gitleaks
          "$TMP/gitleaks" git --verbose --redact .
```

---

## 3. Stack Check Jobs (`VER-5`)

### Rust
```yaml
  rust:
    runs-on: ${{ fromJSON(vars.CI_RUNS_ON || '["self-hosted","linux"]') }}
    steps:
      - uses: actions/checkout@<PINNED_SHA>
      - uses: dtolnay/rust-toolchain@<PINNED_SHA>
        with:
          components: rustfmt, clippy
      - run: cargo fmt --all -- --check
      - run: cargo clippy --workspace --all-targets -- -D warnings
      - run: cargo test --workspace --locked
      - run: cargo audit
      - run: cargo deny check advisories bans sources
```

### Go
```yaml
  go:
    runs-on: ${{ fromJSON(vars.CI_RUNS_ON || '["self-hosted","linux"]') }}
    steps:
      - uses: actions/checkout@<PINNED_SHA>
      - uses: actions/setup-go@<PINNED_SHA>
        with:
          go-version-file: go.mod
          cache: true
      - run: test -z "$(gofmt -l .)" || (gofmt -l . && exit 1)
      - run: go vet ./...
      - run: go test -race -count=1 ./...
      - run: go run golang.org/x/vuln/cmd/govulncheck@latest ./...
```

### Python
```yaml
  python:
    runs-on: ${{ fromJSON(vars.CI_RUNS_ON || '["self-hosted","linux"]') }}
    steps:
      - uses: actions/checkout@<PINNED_SHA>
      - uses: actions/setup-python@<PINNED_SHA>
        with:
          python-version: "3.12"
      - run: |
          set -euo pipefail
          python3 -m venv .venv
          .venv/bin/pip install --quiet -e ".[dev]" pip-audit
          .venv/bin/python -m py_compile $(git ls-files '*.py')
          .venv/bin/pytest
          .venv/bin/pip-audit
```

### TypeScript / Web
```yaml
  web:
    runs-on: ${{ fromJSON(vars.CI_RUNS_ON || '["self-hosted","linux"]') }}
    steps:
      - uses: actions/checkout@<PINNED_SHA>
      - uses: actions/setup-node@<PINNED_SHA>
        with:
          node-version: "22"
          cache: npm
      - run: npm ci
      - run: npx tsc --noEmit
      - run: npm run build
      - run: npm audit --audit-level=moderate
```

---

## 4. Hardened Container Smoke Test (`PORT-3`)

```bash
docker run -d --name app-smoke \
  --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,mode=1777,size=64m \
  --cap-drop=ALL \
  --security-opt=no-new-privileges:true \
  --user 65532:65532 \
  app:ci-smoke
trap 'docker rm -f app-smoke >/dev/null 2>&1 || true' EXIT

# Wait for /healthz, then verify graceful SIGTERM exit 0
docker stop -t 10 app-smoke
[ "$(docker inspect app-smoke --format '{{.State.ExitCode}}')" = "0" ]
```
