#!/usr/bin/env bash
# init-standards.sh — Idempotent repository bootstrapper for Universal Coding Standards.
# Installs standards-gate.sh, stack-matched linter configs, git hooks, and fail-loud CI workflows.
set -euo pipefail

SCRIPT_SELF="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/$(basename "${BASH_SOURCE[0]}")"
SKILLS_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

usage() {
  cat <<'EOF'
Usage: init-standards.sh [MODE...] [OPTIONS] [TARGET_DIR]

Modes (defaults to --all if none specified):
  --all            Install gate script, matched linter configs, and git hooks (local-only; no CI)
  --linters        Install scripts/standards-gate.sh and stack-matched OSS linter configs
  --hooks          Install .githooks/pre-commit and .githooks/pre-push and set core.hooksPath
  --ci             Opt-in: generate .github/workflows/standards-gate.yml (self-hosted default)
  --selftest       Verify dry-run, local-first --all, opt-in --ci, idempotence, and hooks

Options:
  --dry-run        Preview actions without writing files or changing git config
  --force          Overwrite existing files instead of skipping them
  --symlink        Symlink static config/script files back to the skills repo instead of copying
  --hosted-runner  With --ci, emit runs-on: ubuntu-latest instead of self-hosted runner expression
  -h, --help       Show this help
EOF
}

DO_LINTERS=0
DO_HOOKS=0
DO_CI=0
DO_SELFTEST=0
ANY_MODE=0
DRY_RUN=0
FORCE=0
SYMLINK=0
HOSTED_RUNNER=0
TARGET_DIR=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --all) DO_LINTERS=1; DO_HOOKS=1; ANY_MODE=1; shift ;;
    --linters) DO_LINTERS=1; ANY_MODE=1; shift ;;
    --hooks) DO_HOOKS=1; ANY_MODE=1; shift ;;
    --ci) DO_CI=1; ANY_MODE=1; shift ;;
    --selftest) DO_SELFTEST=1; ANY_MODE=1; shift ;;
    --dry-run) DRY_RUN=1; shift ;;
    --force) FORCE=1; shift ;;
    --symlink) SYMLINK=1; shift ;;
    --hosted-runner) HOSTED_RUNNER=1; shift ;;
    -h|--help) usage; exit 0 ;;
    -*) echo "Unknown option: $1" >&2; usage; exit 2 ;;
    *)
      if [[ -n "$TARGET_DIR" ]]; then
        echo "Unexpected extra argument: $1" >&2
        usage
        exit 2
      fi
      TARGET_DIR="$1"
      shift
      ;;
  esac
done

if [[ "$ANY_MODE" -eq 0 ]]; then
  DO_LINTERS=1; DO_HOOKS=1
fi

INSTALLED_COUNT=0
SKIPPED_COUNT=0
WOULD_CHANGE_COUNT=0

install_file() {
  local src="$1"
  local dst="$2"
  local rel="${dst#"$TARGET_DIR"/}"

  if [[ ! -f "$src" ]]; then
    echo "ERROR: missing template source: $src" >&2
    exit 1
  fi

  if [[ ( -e "$dst" || -L "$dst" ) && "$FORCE" -eq 0 ]]; then
    echo "[SKIP] ${rel} (already exists; pass --force to overwrite)"
    SKIPPED_COUNT=$((SKIPPED_COUNT + 1))
    return 0
  fi

  if [[ "$DRY_RUN" -eq 1 ]]; then
    echo "[DRY-RUN] would install ${rel}"
    WOULD_CHANGE_COUNT=$((WOULD_CHANGE_COUNT + 1))
    return 0
  fi

  mkdir -p "$(dirname "$dst")"
  if [[ "$SYMLINK" -eq 1 ]]; then
    ln -sfn "$src" "$dst"
    echo "[SYMLINK] ${rel} -> ${src}"
  else
    cp "$src" "$dst"
    if [[ -x "$src" ]]; then
      chmod +x "$dst"
    fi
    echo "[INSTALL] ${rel}"
  fi
  INSTALLED_COUNT=$((INSTALLED_COUNT + 1))
}

write_generated_file() {
  local gen_fn="$1"
  local dst="$2"
  local make_exec="$3"
  local rel="${dst#"$TARGET_DIR"/}"

  if [[ ( -e "$dst" || -L "$dst" ) && "$FORCE" -eq 0 ]]; then
    echo "[SKIP] ${rel} (already exists; pass --force to overwrite)"
    SKIPPED_COUNT=$((SKIPPED_COUNT + 1))
    return 0
  fi

  if [[ "$DRY_RUN" -eq 1 ]]; then
    echo "[DRY-RUN] would generate ${rel}"
    WOULD_CHANGE_COUNT=$((WOULD_CHANGE_COUNT + 1))
    return 0
  fi

  mkdir -p "$(dirname "$dst")"
  "$gen_fn" > "$dst"
  if [[ "$make_exec" -eq 1 ]]; then
    chmod +x "$dst"
  fi
  echo "[GENERATE] ${rel}"
  INSTALLED_COUNT=$((INSTALLED_COUNT + 1))
}

HAS_RUST=0
HAS_GO=0
HAS_PYTHON=0
HAS_NODE=0
HAS_CONTAINER=0
HAS_YAML=0

detect_stacks() {
  HAS_RUST=0; HAS_GO=0; HAS_PYTHON=0; HAS_NODE=0; HAS_CONTAINER=0; HAS_YAML=0

  [[ -f "$TARGET_DIR/Cargo.toml" ]] && HAS_RUST=1
  [[ -f "$TARGET_DIR/go.mod" ]] && HAS_GO=1

  if [[ -f "$TARGET_DIR/pyproject.toml" || -f "$TARGET_DIR/requirements.txt" ]]; then
    HAS_PYTHON=1
  elif [[ -n "$(find "$TARGET_DIR" -maxdepth 3 -name '*.py' -not -path '*/.*' -print -quit 2>/dev/null)" ]]; then
    HAS_PYTHON=1
  fi

  [[ -f "$TARGET_DIR/package.json" ]] && HAS_NODE=1

  if [[ -f "$TARGET_DIR/Dockerfile" || -f "$TARGET_DIR/Containerfile" ]]; then
    HAS_CONTAINER=1
  fi

  if [[ "$DO_CI" -eq 1 || -d "$TARGET_DIR/.github/workflows" || "$HAS_RUST" -eq 1 || "$HAS_GO" -eq 1 || "$HAS_PYTHON" -eq 1 || "$HAS_NODE" -eq 1 ]]; then
    HAS_YAML=1
  elif [[ -n "$(find "$TARGET_DIR" -maxdepth 3 \( -name '*.yml' -o -name '*.yaml' \) -not -path '*/.git/*' -print -quit 2>/dev/null)" ]]; then
    HAS_YAML=1
  fi
}

emit_pre_commit_hook() {
  cat <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
exec bash scripts/standards-gate.sh --staged --hygiene --portability --visual --security
EOF
}

emit_pre_push_hook() {
  cat <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
exec bash scripts/standards-gate.sh --all --stack
EOF
}

emit_ci_workflow() {
  local need_jobs=("standards")
  [[ "$HAS_RUST" -eq 1 ]] && need_jobs+=("rust")
  [[ "$HAS_GO" -eq 1 ]] && need_jobs+=("go")
  [[ "$HAS_PYTHON" -eq 1 ]] && need_jobs+=("python")
  [[ "$HAS_NODE" -eq 1 ]] && need_jobs+=("web")

  local runner_expr='${{ fromJSON(vars.CI_RUNS_ON || '\''["self-hosted","linux"]'\'') }}'
  if [[ "$HOSTED_RUNNER" -eq 1 ]]; then
    runner_expr="ubuntu-latest"
  fi

  cat <<'EOF'
name: Standards Gate

on:
  push:
    branches:
      - main
      - dev
  pull_request:

permissions:
  contents: read

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  standards:
    name: Hygiene, Portability, Security & Linters
EOF
  printf '    runs-on: %s\n' "$runner_expr"
  cat <<'EOF'
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683  # v4.2.2
        with:
          fetch-depth: 0
      - name: Run Standards Gate
        run: bash scripts/standards-gate.sh --all --all-files --stack
EOF

  if [[ "$HAS_RUST" -eq 1 ]]; then
    cat <<'EOF'

  rust:
    name: Rust Lint & Test
EOF
    printf '    runs-on: %s\n' "$runner_expr"
    cat <<'EOF'
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683  # v4.2.2
      - uses: dtolnay/rust-toolchain@e97f53c48bd32b2048676419da3a1c1aa86bb24c  # stable
        with:
          components: rustfmt, clippy
      - run: cargo fmt --all -- --check
      - run: cargo clippy --workspace --all-targets -- -D warnings
      - run: cargo test --workspace --locked
EOF
  fi

  if [[ "$HAS_GO" -eq 1 ]]; then
    cat <<'EOF'

  go:
    name: Go Vet & Race Test
EOF
    printf '    runs-on: %s\n' "$runner_expr"
    cat <<'EOF'
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683  # v4.2.2
      - uses: actions/setup-go@0aaccfd150d50ccaeb58ebd88d36e91967a5f35b  # v5.4.0
        with:
          go-version-file: go.mod
          cache: true
      - run: test -z "$(gofmt -l .)" || (gofmt -l . && exit 1)
      - run: go vet ./...
      - run: go test -race -count=1 ./...
EOF
  fi

  if [[ "$HAS_PYTHON" -eq 1 ]]; then
    cat <<'EOF'

  python:
    name: Python Compile & Test
EOF
    printf '    runs-on: %s\n' "$runner_expr"
    cat <<'EOF'
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683  # v4.2.2
      - uses: actions/setup-python@a26af69be951a213d495a4c3e4e4022e16d87065  # v5.6.0
        with:
          python-version: "3.12"
      - run: |
          set -euo pipefail
          python3 -m pip install --quiet pytest ruff
          mapfile -d '' -t py_files < <(git ls-files -z '*.py')
          if [ "${#py_files[@]}" -gt 0 ]; then
            python3 -m py_compile "${py_files[@]}"
          fi
          ruff check .
          pytest
EOF
  fi

  if [[ "$HAS_NODE" -eq 1 ]]; then
    cat <<'EOF'

  web:
    name: TypeScript Typecheck & Build
EOF
    printf '    runs-on: %s\n' "$runner_expr"
    cat <<'EOF'
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683  # v4.2.2
      - uses: actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020  # v4.4.0
        with:
          node-version: "22"
          cache: npm
      - run: npm ci
      - run: npx tsc --noEmit
      - run: npm run build
      - run: npm audit --audit-level=moderate
EOF
  fi

  local needs_csv=""
  printf -v needs_csv '%s, ' "${need_jobs[@]}"
  needs_csv="${needs_csv%, }"
  cat <<EOF

  gate:
    name: Required Merge Gate
    if: always()
    needs: [${needs_csv}]
    runs-on: ${runner_expr}
    steps:
      - name: Verify all upstream checks succeeded
        run: |
          set -euo pipefail
EOF
  local j
  for j in "${need_jobs[@]}"; do
    printf '          if [ "${{ needs.%s.result }}" != "success" ]; then\n' "$j"
    printf '            echo "Gate failed: job %s result=${{ needs.%s.result }}" >&2\n' "$j" "$j"
    printf '            exit 1\n'
    printf '          fi\n'
  done
}

run_linters_install() {
  install_file "$SKILLS_ROOT/scripts/standards-gate.sh" "$TARGET_DIR/scripts/standards-gate.sh"

  if [[ "$HAS_YAML" -eq 1 ]]; then
    install_file "$SKILLS_ROOT/standards/linters/yamllint.yml" "$TARGET_DIR/.yamllint.yml"
  fi

  if [[ "$HAS_RUST" -eq 1 ]]; then
    install_file "$SKILLS_ROOT/standards/linters/clippy.toml" "$TARGET_DIR/clippy.toml"
    install_file "$SKILLS_ROOT/standards/linters/deny.toml" "$TARGET_DIR/deny.toml"
    echo "[NOTE] Rust detected: copy [workspace.lints] from ${SKILLS_ROOT}/standards/linters/rust-workspace-lints.toml into Cargo.toml."
  fi

  if [[ "$HAS_GO" -eq 1 ]]; then
    install_file "$SKILLS_ROOT/standards/linters/golangci.yml" "$TARGET_DIR/.golangci.yml"
  fi

  if [[ "$HAS_PYTHON" -eq 1 ]]; then
    install_file "$SKILLS_ROOT/standards/linters/ruff.toml" "$TARGET_DIR/ruff.toml"
  fi

  if [[ "$HAS_NODE" -eq 1 ]]; then
    install_file "$SKILLS_ROOT/standards/linters/biome.json" "$TARGET_DIR/biome.json"
    install_file "$SKILLS_ROOT/standards/linters/tsconfig.strict.json" "$TARGET_DIR/tsconfig.json"
  fi

  if [[ "$HAS_CONTAINER" -eq 1 ]]; then
    install_file "$SKILLS_ROOT/standards/linters/hadolint.yaml" "$TARGET_DIR/.hadolint.yaml"
  fi

  if [[ "$HAS_RUST" -eq 1 || "$HAS_GO" -eq 1 || "$HAS_PYTHON" -eq 1 || "$HAS_NODE" -eq 1 ]]; then
    install_file "$SKILLS_ROOT/standards/linters/ast-grep/sgconfig.yml" "$TARGET_DIR/ast-grep/sgconfig.yml"
    install_file "$SKILLS_ROOT/standards/linters/ast-grep/rules/no-wildcard-bind.yml" "$TARGET_DIR/ast-grep/rules/no-wildcard-bind.yml"
    install_file "$SKILLS_ROOT/standards/linters/ast-grep/rules/no-unsafe-dom.yml" "$TARGET_DIR/ast-grep/rules/no-unsafe-dom.yml"
    install_file "$SKILLS_ROOT/standards/linters/ast-grep/rules/no-shell-true-py.yml" "$TARGET_DIR/ast-grep/rules/no-shell-true-py.yml"
  fi
}

run_hooks_install() {
  write_generated_file emit_pre_commit_hook "$TARGET_DIR/.githooks/pre-commit" 1
  write_generated_file emit_pre_push_hook "$TARGET_DIR/.githooks/pre-push" 1

  if git -C "$TARGET_DIR" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    local cur_hooks=""
    if git -C "$TARGET_DIR" config --get core.hooksPath >/dev/null 2>&1; then
      cur_hooks="$(git -C "$TARGET_DIR" config --get core.hooksPath)"
    fi
    if [[ "$cur_hooks" == ".githooks" ]]; then
      echo "[SKIP] git core.hooksPath already set to .githooks"
    elif [[ "$DRY_RUN" -eq 1 ]]; then
      echo "[DRY-RUN] would run: git config core.hooksPath .githooks"
      WOULD_CHANGE_COUNT=$((WOULD_CHANGE_COUNT + 1))
    else
      git -C "$TARGET_DIR" config core.hooksPath .githooks
      echo "[CONFIG] git core.hooksPath -> .githooks"
    fi
  fi
}

run_ci_install() {
  write_generated_file emit_ci_workflow "$TARGET_DIR/.github/workflows/standards-gate.yml" 0
}

run_bootstrap() {
  if [[ ! -d "$TARGET_DIR" ]]; then
    echo "ERROR: target directory does not exist: $TARGET_DIR" >&2
    exit 2
  fi
  TARGET_DIR="$(cd "$TARGET_DIR" && pwd)"

  detect_stacks
  echo "Detected stacks in ${TARGET_DIR}: rust=${HAS_RUST} go=${HAS_GO} python=${HAS_PYTHON} node=${HAS_NODE} container=${HAS_CONTAINER} yaml=${HAS_YAML}"

  [[ "$DO_LINTERS" -eq 1 ]] && run_linters_install
  [[ "$DO_HOOKS" -eq 1 ]] && run_hooks_install
  [[ "$DO_CI" -eq 1 ]] && run_ci_install

  echo "---"
  echo "INIT_STANDARDS_SUMMARY: installed=${INSTALLED_COUNT} skipped=${SKIPPED_COUNT} dry_run_pending=${WOULD_CHANGE_COUNT}"
}

INIT_SELFTEST_TMP=""
cleanup_init_selftest() {
  if [[ -n "$INIT_SELFTEST_TMP" && -d "$INIT_SELFTEST_TMP" ]]; then
    rm -rf "$INIT_SELFTEST_TMP"
  fi
}

run_selftest() {
  INIT_SELFTEST_TMP="$(mktemp -d)"
  trap cleanup_init_selftest EXIT
  (
    cd "$INIT_SELFTEST_TMP"
    git init -q
    git config user.email "test@example.com"
    git config user.name "Test"
    mkdir -p src
    printf '[package]\nname = "demo"\nversion = "0.1.0"\nedition = "2021"\n' > Cargo.toml
    printf 'fn main() {}\n' > src/main.rs
    printf 'module example.com/demo\n\ngo 1.22\n' > go.mod
    printf '[project]\nname = "demo"\nversion = "0.1.0"\n' > pyproject.toml
    printf '{"name":"demo","version":"0.1.0"}\n' > package.json
    printf 'FROM cgr.dev/chainguard/static:latest\nUSER 65532:65532\n' > Dockerfile
    printf 'export const ok = true;\n' > app.ts
    git add -A && git commit -q -m "init"

    # 1. Dry-run creates zero files
    bash "$SCRIPT_SELF" --dry-run --all "$INIT_SELFTEST_TMP" >/dev/null
    if [[ -e scripts/standards-gate.sh || -e .githooks/pre-commit || -e .github/workflows/standards-gate.yml ]]; then
      echo "SELFTEST FAIL: --dry-run wrote files" >&2; exit 1
    fi

    # 2. Local-first --all installs linters + hooks and does NOT create CI workflow
    bash "$SCRIPT_SELF" --all "$INIT_SELFTEST_TMP" >/dev/null
    for req in \
      scripts/standards-gate.sh \
      .githooks/pre-commit \
      .githooks/pre-push \
      .yamllint.yml \
      clippy.toml \
      deny.toml \
      .golangci.yml \
      ruff.toml \
      biome.json \
      tsconfig.json \
      .hadolint.yaml \
      ast-grep/sgconfig.yml \
      ast-grep/rules/no-wildcard-bind.yml; do
      if [[ ! -f "$req" ]]; then
        echo "SELFTEST FAIL: missing bootstrapped file: $req" >&2; exit 1
      fi
    done
    if [[ -e .github/workflows/standards-gate.yml ]]; then
      echo "SELFTEST FAIL: --all should not create CI workflow without --ci" >&2; exit 1
    fi
    if [[ "$(git config --get core.hooksPath)" != ".githooks" ]]; then
      echo "SELFTEST FAIL: core.hooksPath not set to .githooks" >&2; exit 1
    fi

    # 3. Idempotent second run of --all installs 0 files
    local rerun_out
    rerun_out="$(bash "$SCRIPT_SELF" --all "$INIT_SELFTEST_TMP")"
    if ! echo "$rerun_out" | grep -q "installed=0 "; then
      echo "SELFTEST FAIL: second --all run was not idempotent: $rerun_out" >&2; exit 1
    fi

    # 4. Opt-in --ci generates self-hosted workflow by default (never ubuntu-latest) and passes linters
    bash "$SCRIPT_SELF" --ci "$INIT_SELFTEST_TMP" >/dev/null
    if [[ ! -f .github/workflows/standards-gate.yml ]]; then
      echo "SELFTEST FAIL: opt-in --ci failed to create workflow" >&2; exit 1
    fi
    if ! grep -q 'self-hosted' .github/workflows/standards-gate.yml || grep -q 'ubuntu-latest' .github/workflows/standards-gate.yml; then
      echo "SELFTEST FAIL: opt-in --ci did not default to self-hosted runner" >&2; exit 1
    fi
    local ci_rerun_out
    ci_rerun_out="$(bash "$SCRIPT_SELF" --ci "$INIT_SELFTEST_TMP")"
    if ! echo "$ci_rerun_out" | grep -q "installed=0 "; then
      echo "SELFTEST FAIL: second --ci run was not idempotent: $ci_rerun_out" >&2; exit 1
    fi
    if command -v actionlint >/dev/null 2>&1; then
      actionlint .github/workflows/standards-gate.yml
    fi
    if command -v yamllint >/dev/null 2>&1; then
      yamllint -c .yamllint.yml .github/workflows/standards-gate.yml
    fi

    # 5. Test real git pre-commit hook (clean commit passes; violation commit blocks)
    git add -A
    git commit -q -m "add standards bootstrap"

    printf '// %s\nexport const bad = 1;\n' "@ts-ig""nore" >> app.ts
    git add app.ts
    if git commit -q -m "should fail" >/dev/null 2>&1; then
      echo "SELFTEST FAIL: .githooks/pre-commit failed to block suppression" >&2; exit 1
    fi
    git reset -q HEAD app.ts && git checkout -q -- app.ts

    # 6. Bootstrapped repo passes standards-gate.sh --all cleanly
    bash scripts/standards-gate.sh --all >/dev/null
  )
  echo "SELFTEST: PASS (dry-run, bootstrap, idempotence, workflow lint, and pre-commit hook verified)"
}

if [[ "$DO_SELFTEST" -eq 1 ]]; then
  run_selftest
  exit 0
fi

TARGET_DIR="${TARGET_DIR:-.}"
run_bootstrap
