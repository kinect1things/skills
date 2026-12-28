#!/usr/bin/env bash
# standards-gate.sh — Deterministic, zero-dependency verification gate for Universal Coding Standards.
# Exit codes: 0 = PASS (optional unobservables allowed unless --strict-tools), 1 = FAIL, 2 = usage/repo error.
set -euo pipefail

SCRIPT_SELF="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/$(basename "${BASH_SOURCE[0]}")"

usage() {
  cat <<'EOF'
Usage: standards-gate.sh [MODE...] [OPTIONS]

Modes:
  --all            Run --hygiene, --portability, --visual, and --security with scorecard
  --hygiene        Check for stubs, suppressions, empty catches, error swallowing, and Rust prod panics
  --portability    Sweep tracked files for local paths, private IPs, MACs, and internal TLDs
  --visual         Flag unintended diff touches to protected 3D/glass/HUD/shader primitives
  --security       Check fail-open patterns, container non-root USER, unpinned CI refs, and gitleaks
  --stack          Auto-detect Cargo/Go/Python/TS/Shell/YAML/Container/CI/AST stacks and run OSS linters
  --binary <path>  Verify ELF binary hardening (PIE, NX stack, Full RELRO, no RPATH/RUNPATH)
  --http <url>     Verify HTTP security headers and TRACE rejection against a running endpoint
  --selftest       Run positive and negative-control self-tests in an isolated temp git repo

Options:
  --base <ref>     Diff against <ref>...HEAD instead of working tree (e.g., --base main)
  --staged         Inspect only staged git index changes (fast pre-commit hook mode)
  --all-files      Sweep all tracked files instead of only diff hunks (for --hygiene / --security)
  --strict-csp     Enforce zero inline style=/on*=/<style>/<script> in HTML/template files
  --strict-tools   Fail with exit code 1 if any checked tool or scanner reports UNOBSERVABLE
  -h, --help       Show this help
EOF
}

BASE_REF=""
STAGED=0
ALL_FILES=0
STRICT_CSP=0
STRICT_TOOLS=0
RUN_HYGIENE=0
RUN_PORTABILITY=0
RUN_VISUAL=0
RUN_SECURITY=0
RUN_STACK=0
RUN_SELFTEST=0
BINARY_PATH=""
HTTP_URL=""
ANY_MODE=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --all)
      RUN_HYGIENE=1; RUN_PORTABILITY=1; RUN_VISUAL=1; RUN_SECURITY=1; ANY_MODE=1; shift ;;
    --hygiene) RUN_HYGIENE=1; ANY_MODE=1; shift ;;
    --portability) RUN_PORTABILITY=1; ANY_MODE=1; shift ;;
    --visual) RUN_VISUAL=1; ANY_MODE=1; shift ;;
    --security) RUN_SECURITY=1; ANY_MODE=1; shift ;;
    --stack) RUN_STACK=1; ANY_MODE=1; shift ;;
    --selftest) RUN_SELFTEST=1; ANY_MODE=1; shift ;;
    --binary)
      BINARY_PATH="${2:-}"
      [[ -z "$BINARY_PATH" ]] && { echo "Missing path for --binary" >&2; exit 2; }
      ANY_MODE=1; shift 2 ;;
    --http)
      HTTP_URL="${2:-}"
      [[ -z "$HTTP_URL" ]] && { echo "Missing URL for --http" >&2; exit 2; }
      ANY_MODE=1; shift 2 ;;
    --base)
      BASE_REF="${2:-}"
      [[ -z "$BASE_REF" ]] && { echo "Missing ref for --base" >&2; exit 2; }
      shift 2 ;;
    --staged) STAGED=1; shift ;;
    --all-files) ALL_FILES=1; shift ;;
    --strict-csp) STRICT_CSP=1; shift ;;
    --strict-tools) STRICT_TOOLS=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown argument: $1" >&2; usage; exit 2 ;;
  esac
done

if [[ "$STAGED" -eq 1 && -n "$BASE_REF" ]]; then
  echo "Cannot combine --staged with --base" >&2
  exit 2
fi

if [[ "$ANY_MODE" -eq 0 ]]; then
  RUN_HYGIENE=1; RUN_PORTABILITY=1; RUN_VISUAL=1; RUN_SECURITY=1
fi

MET_COUNT=0
UNMET_COUNT=0
UNOBS_COUNT=0

record_pass() {
  MET_COUNT=$((MET_COUNT + 1))
  echo "$1"
}

record_fail() {
  UNMET_COUNT=$((UNMET_COUNT + 1))
  echo "$1" >&2
}

record_unobs() {
  UNOBS_COUNT=$((UNOBS_COUNT + 1))
  echo "$1"
}

require_git_repo() {
  if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    echo "UNOBSERVABLE: not inside a git worktree" >&2
    exit 2
  fi
}

diff_cmd() {
  if [[ "$STAGED" -eq 1 ]]; then
    git diff --cached --unified=0 -- "$@"
  elif [[ -n "$BASE_REF" ]]; then
    git diff --unified=0 "${BASE_REF}...HEAD" -- "$@"
  else
    git diff --unified=0 HEAD -- "$@"
  fi
}

changed_files_cmd() {
  if [[ "$STAGED" -eq 1 ]]; then
    git diff --cached --name-only --diff-filter=ACMR -- "$@"
  elif [[ -n "$BASE_REF" ]]; then
    git diff --name-only --diff-filter=ACMR "${BASE_REF}...HEAD" -- "$@"
  else
    { git diff --name-only --diff-filter=ACMR HEAD -- "$@"; git ls-files --others --exclude-standard -- "$@"; } | sort -u
  fi
}

# Construct regex tokens cleanly via adjacent quotes so this script passes self-scans.
HYGIENE_RE="("
HYGIENE_RE+="TO""DO|FIX""ME|HA""CK|unimple""mented!|to""do!"
HYGIENE_RE+="|#\\[all""ow\\(|@ts-ig""nore|@ts-expect-er""ror|esl""int-disable|//\\s*nol""int"
HYGIENE_RE+="|#\\s*type:\\s*ig""nore|#\\s*no""qa"
HYGIENE_RE+="|catch\\s*\\([^)]*\\)\\s*\\{\\s*\\}"
HYGIENE_RE+="|\\|\\|\\s*tr""ue"
HYGIENE_RE+=")"

PORT_RE="("
PORT_RE+="/ho""me/[a-zA-Z0-9._-]+|/Use""rs/[a-zA-Z0-9._-]+"
PORT_RE+="|([0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}"
PORT_RE+="|\\.(la""n|in""ternal|co""rp|ho""me\\.arpa)\\b"
PORT_RE+="|\\b(192""\\.168\\.[0-9]{1,3}\\.[0-9]{1,3}|172\\.(1[6-9]|2[0-9]|3[0-1])\\.[0-9]{1,3}\\.[0-9]{1,3})\\b"
PORT_RE+=")"

run_hygiene_gate() {
  require_git_repo
  local matches="" rust_hits="" f hits rs_list
  if [[ "$ALL_FILES" -eq 1 ]]; then
    matches="$(git grep -nE "$HYGIENE_RE" -- ':!*.md' ':!*craft-gate.sh' ':!*standards-gate.sh' ':!*init-standards.sh' ':!*ast-grep/rules/*' || true)"
  else
    matches="$(diff_cmd ':!*.md' ':!*craft-gate.sh' ':!*standards-gate.sh' ':!*init-standards.sh' ':!*ast-grep/rules/*' | grep -E "^\+[^+].*${HYGIENE_RE}" || true)"
  fi

  if [[ "$ALL_FILES" -eq 1 ]]; then
    rs_list="$(git ls-files '*.rs' | grep -vE '/tests/|/src/tests\.rs$|/benches/' || true)"
  else
    rs_list="$(changed_files_cmd '*.rs' | grep -vE '/tests/|/src/tests\.rs$|/benches/' || true)"
  fi

  if [[ -n "$rs_list" ]]; then
    while IFS= read -r f; do
      [[ -f "$f" ]] || continue
      if [[ "$STAGED" -eq 1 ]]; then
        hits="$(git show ":$f" | awk -v F="$f" '/#\[cfg\(test\)\]/{exit} /\.unwrap\(\)|\.expect\(|panic!\(/{print F":"NR": "$0}' || true)"
      else
        hits="$(awk -v F="$f" '/#\[cfg\(test\)\]/{exit} /\.unwrap\(\)|\.expect\(|panic!\(/{print F":"NR": "$0}' "$f" || true)"
      fi
      if [[ -n "$hits" ]]; then
        rust_hits+="${hits}"$'\n'
      fi
    done <<< "$rs_list"
  fi

  if [[ -n "$matches" || -n "$rust_hits" ]]; then
    record_fail "HYGIENE_GATE [ARCH-7]: FAIL (shortcut, suppression, empty catch, error swallowing, or prod panic)"
    [[ -n "$matches" ]] && echo "$matches" >&2
    [[ -n "$rust_hits" ]] && printf '%s' "$rust_hits" >&2
    return 1
  fi
  record_pass "HYGIENE_GATE [ARCH-7]: PASS (zero shortcuts, suppressions, or prod Rust panics)"
  return 0
}

run_portability_gate() {
  require_git_repo
  local matches=""
  if [[ "$STAGED" -eq 1 ]]; then
    matches="$(git diff --cached --unified=0 -- ':!*.lock' ':!*package-lock.json' ':!*craft-gate.sh' ':!*standards-gate.sh' ':!*init-standards.sh' ':!*deepen-and-hygiene.md' \
      | grep -EI "^\+[^+].*${PORT_RE}" || true)"
  else
    matches="$(git grep --untracked -nEI "$PORT_RE" \
      -- ':!*.lock' ':!*package-lock.json' ':!*craft-gate.sh' ':!*standards-gate.sh' ':!*init-standards.sh' ':!*deepen-and-hygiene.md' || true)"
  fi
  if [[ -n "$matches" ]]; then
    record_fail "PORTABILITY_GATE [PORT-1]: FAIL (deployment/environment PII detected)"
    echo "$matches" >&2
    return 1
  fi
  record_pass "PORTABILITY_GATE [PORT-1]: PASS (zero host/deployment PII leaks)"
  return 0
}

run_visual_gate() {
  require_git_repo
  local matches=""
  matches="$(diff_cmd \
      '*.css' '*.scss' '*.html' '*.tsx' '*.jsx' '*.vue' '*.svelte' '*.glsl' '*.js' '*.ts' \
      ':(exclude)skills/*/templates/**' \
      ':(exclude)skills/*/examples/**' \
      ':(exclude)skills/*/references/**' \
    | grep -E '^[+-][^+-].*(backdrop-filter|z-index|perspective|rotateX|rotateY|data-glass|data-bg|data-hud-|@keyframes|ShaderMaterial|FogExp2|AdditiveBlending|\.brk)' || true)"
  if [[ -n "$matches" ]]; then
    record_fail "VISUAL_GATE [UI-1]: FAIL (protected visual/spatial primitives altered)"
    echo "$matches" >&2
    return 1
  fi
  record_pass "VISUAL_GATE [UI-1]: PASS (no protected visual primitives altered)"
  return 0
}

run_security_gate() {
  require_git_repo
  local sec_fail=0
  local sec_re='(0\.0\.0\.0|Access-Control-Allow-Origin.*\*|innerHTML\s*=|dangerouslySetInnerHTML|\beval\s*\()'
  local matches="" wf_matches="" csp_matches=""

  if [[ "$ALL_FILES" -eq 1 ]]; then
    matches="$(git grep -nE "$sec_re" -- ':!*.md' ':!*craft-gate.sh' ':!*standards-gate.sh' ':!*init-standards.sh' ':!*ast-grep/rules/*' || true)"
    wf_matches="$(git grep -nE 'uses:\s*[^@]+@(main|master)\b' -- '.github/workflows/*.yml' '.github/workflows/*.yaml' || true)"
  else
    matches="$(diff_cmd ':!*.md' ':!*craft-gate.sh' ':!*standards-gate.sh' ':!*init-standards.sh' ':!*ast-grep/rules/*' | grep -E "^\+[^+].*${sec_re}" || true)"
    wf_matches="$(diff_cmd '.github/workflows/*.yml' '.github/workflows/*.yaml' | grep -E '^\+[^+].*uses:\s*[^@]+@(main|master)\b' || true)"
  fi

  if [[ -n "$matches" || -n "$wf_matches" ]]; then
    record_fail "SECURITY_PATTERNS [SEC-1/7/9]: FAIL (fail-open bind/CORS, unsafe DOM/eval, or unpinned workflow ref)"
    [[ -n "$matches" ]] && echo "$matches" >&2
    [[ -n "$wf_matches" ]] && echo "$wf_matches" >&2
    sec_fail=1
  else
    record_pass "SECURITY_PATTERNS [SEC-1/7/9]: PASS"
  fi

  # Container non-root USER check
  local df_list="" df="" last_user="" df_fail=0
  df_list="$(git ls-files '*Dockerfile*' '*Containerfile*' | grep -v '\.dockerignore$\|\.containerignore$' || true)"
  if [[ -n "$df_list" ]]; then
    while IFS= read -r df; do
      [[ -f "$df" ]] || continue
      last_user="$(awk '/^[[:space:]]*USER[[:space:]]+/ {u=$2} END {print u}' "$df")"
      if [[ -z "$last_user" || "$last_user" == "root" || "$last_user" == "0" || "$last_user" == "0:0" ]]; then
        echo "Container missing non-root USER (found '${last_user:-none}'): $df" >&2
        df_fail=1
      fi
    done <<< "$df_list"
    if [[ "$df_fail" -ne 0 ]]; then
      record_fail "CONTAINER_USER [PORT-3]: FAIL (Dockerfile/Containerfile must end with non-root USER)"
      sec_fail=1
    else
      record_pass "CONTAINER_USER [PORT-3]: PASS"
    fi
  fi

  # Optional Strict-CSP check
  if [[ "$STRICT_CSP" -eq 1 ]]; then
    if [[ "$STAGED" -eq 1 ]]; then
      csp_matches="$(diff_cmd '*.html' '*.askama' '*.tera' '*.jinja' '*.j2' \
        | grep -E '^\+[^+].*(style=|onclick=|onchange=|onsubmit=|<style[ >]|<script[^>]*>[^<])' || true)"
    else
      csp_matches="$(git grep --untracked -nE '(style=|onclick=|onchange=|onsubmit=|<style[ >]|<script[^>]*>[^<])' \
        -- '*.html' '*.askama' '*.tera' '*.jinja' '*.j2' || true)"
    fi
    if [[ -n "$csp_matches" ]]; then
      record_fail "STRICT_CSP [UI-2]: FAIL (inline style/script/event handler detected)"
      echo "$csp_matches" >&2
      sec_fail=1
    else
      record_pass "STRICT_CSP [UI-2]: PASS"
    fi
  fi

  # Secret scan (optional binary -> UNOBSERVABLE if missing)
  if command -v gitleaks >/dev/null 2>&1; then
    if [[ "$STAGED" -eq 1 ]]; then
      if gitleaks protect --staged --redact >/dev/null 2>&1; then
        record_pass "SECRET_SCAN [SEC-5/9]: PASS (gitleaks staged)"
      else
        record_fail "SECRET_SCAN [SEC-5/9]: FAIL (gitleaks detected staged secret)"
        sec_fail=1
      fi
    else
      if gitleaks detect --no-git --source . --redact >/dev/null 2>&1; then
        record_pass "SECRET_SCAN [SEC-5/9]: PASS (gitleaks)"
      else
        record_fail "SECRET_SCAN [SEC-5/9]: FAIL (gitleaks detected potential secret)"
        sec_fail=1
      fi
    fi
  else
    record_unobs "SECRET_SCAN [SEC-5/9]: UNOBSERVABLE (gitleaks not installed)"
  fi

  return "$sec_fail"
}

run_stack_gate() {
  require_git_repo
  local stack_fail=0 found_any=0

  # 1. Rust
  if [[ -f Cargo.toml ]]; then
    found_any=1
    if command -v cargo >/dev/null 2>&1; then
      if cargo fmt --all -- --check && cargo clippy --workspace --all-targets -- -D warnings; then
        record_pass "STACK_RUST [VER-5]: PASS (fmt + clippy)"
      else
        record_fail "STACK_RUST [VER-5]: FAIL (fmt or clippy)"
        stack_fail=1
      fi
    else
      record_unobs "STACK_RUST [VER-5]: UNOBSERVABLE (cargo not installed)"
    fi

    if [[ -f Cargo.lock ]]; then
      if command -v cargo-audit >/dev/null 2>&1; then
        if cargo audit >/dev/null; then
          record_pass "STACK_RUST_AUDIT [SEC-9]: PASS (cargo-audit)"
        else
          record_fail "STACK_RUST_AUDIT [SEC-9]: FAIL (cargo-audit)"
          stack_fail=1
        fi
      else
        record_unobs "STACK_RUST_AUDIT [SEC-9]: UNOBSERVABLE (cargo-audit not installed)"
      fi
    fi

    if [[ -f deny.toml ]]; then
      if command -v cargo-deny >/dev/null 2>&1; then
        if cargo deny check advisories bans sources; then
          record_pass "STACK_RUST_DENY [SEC-9]: PASS (cargo-deny)"
        else
          record_fail "STACK_RUST_DENY [SEC-9]: FAIL (cargo-deny)"
          stack_fail=1
        fi
      else
        record_unobs "STACK_RUST_DENY [SEC-9]: UNOBSERVABLE (cargo-deny not installed)"
      fi
    fi
  fi

  # 2. Go
  if [[ -f go.mod ]]; then
    found_any=1
    if command -v go >/dev/null 2>&1 && command -v gofmt >/dev/null 2>&1; then
      local bad_fmt
      bad_fmt="$(gofmt -l .)"
      if [[ -z "$bad_fmt" ]] && go vet ./...; then
        record_pass "STACK_GO [VER-5]: PASS (gofmt + go vet)"
      else
        [[ -n "$bad_fmt" ]] && echo "Unformatted Go files: $bad_fmt" >&2
        record_fail "STACK_GO [VER-5]: FAIL (gofmt or go vet)"
        stack_fail=1
      fi
    else
      record_unobs "STACK_GO [VER-5]: UNOBSERVABLE (go/gofmt not installed)"
    fi

    if command -v golangci-lint >/dev/null 2>&1; then
      if golangci-lint run; then
        record_pass "STACK_GO_LINT [VER-5]: PASS (golangci-lint)"
      else
        record_fail "STACK_GO_LINT [VER-5]: FAIL (golangci-lint)"
        stack_fail=1
      fi
    else
      record_unobs "STACK_GO_LINT [VER-5]: UNOBSERVABLE (golangci-lint not installed)"
    fi
  fi

  # 3. Python
  local -a py_files=()
  mapfile -d '' -t py_files < <(git ls-files -z --cached --others --exclude-standard -- '*.py' || true)
  if [[ -f pyproject.toml || -f requirements.txt || "${#py_files[@]}" -gt 0 ]]; then
    found_any=1
    if command -v python3 >/dev/null 2>&1; then
      if [[ "${#py_files[@]}" -eq 0 ]] || python3 -m py_compile "${py_files[@]}"; then
        record_pass "STACK_PYTHON [VER-5]: PASS (py_compile)"
      else
        record_fail "STACK_PYTHON [VER-5]: FAIL (py_compile)"
        stack_fail=1
      fi
    else
      record_unobs "STACK_PYTHON [VER-5]: UNOBSERVABLE (python3 not installed)"
    fi

    if command -v ruff >/dev/null 2>&1; then
      if ruff check .; then
        record_pass "STACK_PYTHON_RUFF [VER-5]: PASS (ruff)"
      else
        record_fail "STACK_PYTHON_RUFF [VER-5]: FAIL (ruff)"
        stack_fail=1
      fi
    else
      record_unobs "STACK_PYTHON_RUFF [VER-5]: UNOBSERVABLE (ruff not installed)"
    fi

    if [[ -f pyproject.toml || -f mypy.ini ]]; then
      if command -v mypy >/dev/null 2>&1; then
        if mypy .; then
          record_pass "STACK_PYTHON_MYPY [ARCH-4]: PASS (mypy)"
        else
          record_fail "STACK_PYTHON_MYPY [ARCH-4]: FAIL (mypy)"
          stack_fail=1
        fi
      else
        record_unobs "STACK_PYTHON_MYPY [ARCH-4]: UNOBSERVABLE (mypy not installed)"
      fi
    fi
  fi

  # 4. TypeScript / Web
  if [[ -f package.json ]]; then
    found_any=1
    if [[ -f tsconfig.json ]]; then
      if command -v npx >/dev/null 2>&1; then
        if npx --no-install tsc --noEmit; then
          record_pass "STACK_TS [VER-5]: PASS (tsc --noEmit)"
        else
          record_fail "STACK_TS [VER-5]: FAIL (tsc --noEmit)"
          stack_fail=1
        fi
      else
        record_unobs "STACK_TS [VER-5]: UNOBSERVABLE (npx/tsc unavailable)"
      fi
    fi

    if [[ -f biome.json || -f biome.jsonc ]]; then
      if command -v biome >/dev/null 2>&1; then
        if biome check .; then
          record_pass "STACK_WEB_BIOME [VER-5]: PASS (biome)"
        else
          record_fail "STACK_WEB_BIOME [VER-5]: FAIL (biome)"
          stack_fail=1
        fi
      else
        record_unobs "STACK_WEB_BIOME [VER-5]: UNOBSERVABLE (biome not installed)"
      fi
    fi
  fi

  # 5. Shell scripts
  local -a sh_files=()
  mapfile -d '' -t sh_files < <(git ls-files -z --cached --others --exclude-standard -- '*.sh' || true)
  if [[ "${#sh_files[@]}" -gt 0 ]]; then
    found_any=1
    if command -v shellcheck >/dev/null 2>&1; then
      if shellcheck -S warning "${sh_files[@]}"; then
        record_pass "STACK_SHELL [VER-5]: PASS (shellcheck on ${#sh_files[@]} script(s))"
      else
        record_fail "STACK_SHELL [VER-5]: FAIL (shellcheck)"
        stack_fail=1
      fi
    else
      record_unobs "STACK_SHELL [VER-5]: UNOBSERVABLE (shellcheck not installed)"
    fi
  fi

  # 6. YAML files
  local -a yaml_files=()
  mapfile -d '' -t yaml_files < <(git ls-files -z --cached --others --exclude-standard -- '*.yml' '*.yaml' || true)
  if [[ "${#yaml_files[@]}" -gt 0 ]]; then
    found_any=1
    if command -v yamllint >/dev/null 2>&1; then
      local yaml_ok=0
      if [[ -f .yamllint.yml ]]; then
        yamllint -c .yamllint.yml "${yaml_files[@]}" && yaml_ok=1
      elif [[ -f .yamllint ]]; then
        yamllint -c .yamllint "${yaml_files[@]}" && yaml_ok=1
      else
        yamllint -d '{extends: default, rules: {document-start: disable, line-length: {max: 140, level: warning}, truthy: {check-keys: false}}}' "${yaml_files[@]}" && yaml_ok=1
      fi
      if [[ "$yaml_ok" -eq 1 ]]; then
        record_pass "STACK_YAML [VER-5]: PASS (yamllint on ${#yaml_files[@]} file(s))"
      else
        record_fail "STACK_YAML [VER-5]: FAIL (yamllint)"
        stack_fail=1
      fi
    else
      record_unobs "STACK_YAML [VER-5]: UNOBSERVABLE (yamllint not installed)"
    fi
  fi

  # 7. Containers
  local -a df_files=()
  mapfile -d '' -t df_files < <(git ls-files -z --cached --others --exclude-standard -- '*Dockerfile*' '*Containerfile*' | tr '\0' '\n' | grep -vE '\.(docker|container)ignore$' | tr '\n' '\0' || true)
  if [[ "${#df_files[@]}" -gt 0 ]]; then
    found_any=1
    if command -v hadolint >/dev/null 2>&1; then
      if hadolint "${df_files[@]}"; then
        record_pass "STACK_CONTAINER [PORT-3]: PASS (hadolint)"
      else
        record_fail "STACK_CONTAINER [PORT-3]: FAIL (hadolint)"
        stack_fail=1
      fi
    else
      record_unobs "STACK_CONTAINER [PORT-3]: UNOBSERVABLE (hadolint not installed)"
    fi
  fi

  # 8. GitHub Actions workflows
  local -a wf_files=()
  mapfile -d '' -t wf_files < <(git ls-files -z --cached --others --exclude-standard -- '.github/workflows/*.yml' '.github/workflows/*.yaml' || true)
  if [[ "${#wf_files[@]}" -gt 0 ]]; then
    found_any=1
    if command -v actionlint >/dev/null 2>&1; then
      if actionlint "${wf_files[@]}"; then
        record_pass "STACK_CI_ACTIONLINT [VER-5]: PASS (actionlint)"
      else
        record_fail "STACK_CI_ACTIONLINT [VER-5]: FAIL (actionlint)"
        stack_fail=1
      fi
    else
      record_unobs "STACK_CI_ACTIONLINT [VER-5]: UNOBSERVABLE (actionlint not installed)"
    fi

    if command -v zizmor >/dev/null 2>&1; then
      if zizmor "${wf_files[@]}"; then
        record_pass "STACK_CI_ZIZMOR [SEC-9]: PASS (zizmor)"
      else
        record_fail "STACK_CI_ZIZMOR [SEC-9]: FAIL (zizmor)"
        stack_fail=1
      fi
    else
      record_unobs "STACK_CI_ZIZMOR [SEC-9]: UNOBSERVABLE (zizmor not installed)"
    fi
  fi

  # 9. Cross-language AST policy rules (never invoke bare `sg`, which is shadow-utils on Linux)
  local sg_cfg=""
  if [[ -f sgconfig.yml ]]; then
    sg_cfg="sgconfig.yml"
  elif [[ -f ast-grep/sgconfig.yml ]]; then
    sg_cfg="ast-grep/sgconfig.yml"
  fi
  if [[ -n "$sg_cfg" ]]; then
    found_any=1
    if command -v ast-grep >/dev/null 2>&1; then
      if ast-grep scan -c "$sg_cfg" .; then
        record_pass "STACK_AST_POLICY [SEC-1/7]: PASS (ast-grep)"
      else
        record_fail "STACK_AST_POLICY [SEC-1/7]: FAIL (ast-grep)"
        stack_fail=1
      fi
    else
      record_unobs "STACK_AST_POLICY [SEC-1/7]: UNOBSERVABLE (ast-grep not installed)"
    fi
  fi

  if [[ "$found_any" -eq 0 ]]; then
    record_unobs "STACK_DETECT [VER-5]: UNOBSERVABLE (no supported manifests or source files found)"
  fi

  return "$stack_fail"
}

run_binary_gate() {
  local bin="$1"
  if [[ ! -f "$bin" ]]; then
    record_fail "BINARY_HARDENING [SEC-8]: FAIL (file not found: $bin)"
    return 1
  fi
  if ! command -v readelf >/dev/null 2>&1; then
    record_unobs "BINARY_HARDENING [SEC-8]: UNOBSERVABLE (readelf not installed)"
    return 0
  fi

  local hdr prog dyn fail=0 stack_line
  hdr="$(readelf -W -h "$bin")"
  prog="$(readelf -W -l "$bin")"
  dyn="$(readelf -W -d "$bin" 2>&1 || true)"

  echo "$hdr" | grep -Eq '^[[:space:]]*Type:[[:space:]]*DYN\b' || { echo "Missing PIE (ET_DYN)" >&2; fail=1; }
  stack_line="$(echo "$prog" | awk '/^[[:space:]]*GNU_STACK([[:space:]]|$)/ {print; exit}')"
  if [[ -z "$stack_line" ]] || echo "$stack_line" | grep -Eq '\bRWE\b|[[:space:]]E([[:space:]]|$)'; then
    echo "Missing NX stack (GNU_STACK executable or absent)" >&2; fail=1
  fi
  if echo "$prog" | grep -Eq '^[[:space:]]*GNU_RELRO\b'; then
    if echo "$prog" | grep -Eq '^[[:space:]]*DYNAMIC\b' && ! echo "$dyn" | grep -Eq '\(BIND_NOW\)|Flags:.*\bNOW\b'; then
      echo "Partial RELRO only (BIND_NOW missing)" >&2; fail=1
    fi
  else
    echo "Missing GNU_RELRO" >&2; fail=1
  fi
  if echo "$dyn" | grep -Eq '\((RPATH|RUNPATH)\)'; then
    echo "Forbidden RPATH/RUNPATH embedded" >&2; fail=1
  fi

  if [[ "$fail" -ne 0 ]]; then
    record_fail "BINARY_HARDENING [SEC-8]: FAIL ($bin)"
    return 1
  fi
  record_pass "BINARY_HARDENING [SEC-8]: PASS ($bin: PIE + NX + Full RELRO + no RPATH)"
  return 0
}

run_http_gate() {
  local url="${1%/}"
  if ! command -v curl >/dev/null 2>&1; then
    record_unobs "HTTP_DAST [SEC-8]: UNOBSERVABLE (curl not installed)"
    return 0
  fi

  local tmp hdr_file fail=0 trace_code
  tmp="$(mktemp -d)"
  hdr_file="${tmp}/headers.txt"
  if ! curl -fsS -D "$hdr_file" -o /dev/null "$url"; then
    rm -rf "$tmp"
    record_fail "HTTP_DAST [SEC-8]: FAIL (unreachable: $url)"
    return 1
  fi

  grep -Eiq '^X-Content-Type-Options:[[:space:]]*nosniff' "$hdr_file" || { echo "Missing X-Content-Type-Options: nosniff" >&2; fail=1; }
  grep -Eiq '^Referrer-Policy:' "$hdr_file" || { echo "Missing Referrer-Policy" >&2; fail=1; }
  grep -Eiq '^Content-Security-Policy:' "$hdr_file" || { echo "Missing Content-Security-Policy" >&2; fail=1; }
  if ! grep -Eiq '^X-Frame-Options:' "$hdr_file" && ! grep -Eiq '^Content-Security-Policy:.*frame-ancestors' "$hdr_file"; then
    echo "Missing X-Frame-Options or CSP frame-ancestors" >&2; fail=1
  fi

  trace_code="$(curl -s -X TRACE -o /dev/null -w '%{http_code}' "$url" || echo "000")"
  case "$trace_code" in
    400|403|405|501) ;;
    *) echo "HTTP TRACE not rejected (status=${trace_code})" >&2; fail=1 ;;
  esac

  rm -rf "$tmp"
  if [[ "$fail" -ne 0 ]]; then
    record_fail "HTTP_DAST [SEC-8]: FAIL ($url)"
    return 1
  fi
  record_pass "HTTP_DAST [SEC-8]: PASS ($url)"
  return 0
}

SELFTEST_TMP=""
cleanup_selftest() {
  if [[ -n "$SELFTEST_TMP" && -d "$SELFTEST_TMP" ]]; then
    rm -rf "$SELFTEST_TMP"
  fi
}

run_selftest() {
  SELFTEST_TMP="$(mktemp -d)"
  trap cleanup_selftest EXIT
  (
    cd "$SELFTEST_TMP"
    git init -q
    git config user.email "test@example.com"
    git config user.name "Test"
    mkdir -p .github/workflows src templates
    printf 'body { color: #fff; }\n' > style.css
    printf 'export const ok = true;\n' > app.ts
    printf 'fn main() {}\n#[cfg(test)]\nmod tests { #[test] fn ok() { let _ = Some(1).unwrap(); } }\n' > src/main.rs
    printf 'FROM cgr.dev/chainguard/static:latest\nUSER 65532:65532\n' > Dockerfile
    printf 'jobs:\n  ci:\n    steps:\n      - uses: actions/checkout@b4ffde65f46336ab88eb53be808477a3936bae11\n' > .github/workflows/ci.yml
    printf '<!doctype html><html><body><h1>Home</h1></body></html>\n' > templates/index.html
    git add -A && git commit -q -m "init"

    # Positive control: clean repo passes all core gates
    ALL_FILES=1 STRICT_CSP=1
    run_hygiene_gate >/dev/null
    run_portability_gate >/dev/null
    run_visual_gate >/dev/null
    run_security_gate >/dev/null
    ALL_FILES=0 STRICT_CSP=0

    # Negative control 1: hygiene gate catches shortcut suppression
    printf '// %s\nexport const x = 1;\n' "@ts-ig""nore" >> app.ts
    if run_hygiene_gate >/dev/null 2>&1; then echo "SELFTEST FAIL: hygiene missed suppression" >&2; exit 1; fi
    git checkout -q -- app.ts

    # Negative control 2: hygiene gate catches Rust prod unwrap outside #[cfg(test)]
    printf 'fn bad() { let _ = Some(1).unwrap(); }\n' > src/lib.rs
    git add src/lib.rs
    if run_hygiene_gate >/dev/null 2>&1; then echo "SELFTEST FAIL: hygiene missed Rust prod unwrap" >&2; exit 1; fi
    git reset -q HEAD src/lib.rs && rm -f src/lib.rs

    # Negative control 3: portability gate catches RFC 1918 IP + private TLD
    printf 'const host = "%s"; const d = "box%s";\n' "192"".""168"".""10"".""5" ".in""ternal" >> app.ts
    if run_portability_gate >/dev/null 2>&1; then echo "SELFTEST FAIL: portability missed private IP/TLD" >&2; exit 1; fi
    git checkout -q -- app.ts

    # Negative control 4: visual gate catches backdrop-filter change
    printf '.card { backdrop-filter: none; }\n' >> style.css
    if run_visual_gate >/dev/null 2>&1; then echo "SELFTEST FAIL: visual missed backdrop-filter change" >&2; exit 1; fi
    git checkout -q -- style.css

    # Positive control 4b: visual gate allows design-system skill templates/examples/references
    mkdir -p skills/demo-ui/templates
    printf '<div data-glass="dark" data-bg="blueprint"></div>\n' > skills/demo-ui/templates/card.html
    git add skills/demo-ui/templates/card.html
    if ! run_visual_gate >/dev/null 2>&1; then echo "SELFTEST FAIL: visual gate blocked skills/*/templates/**" >&2; exit 1; fi
    git reset -q HEAD skills/demo-ui/templates/card.html && rm -rf skills

    # Negative control 5a: security gate catches 0.0.0.0 bind
    printf 'export const bind = "0.0.0.0:8080";\n' >> app.ts
    if run_security_gate >/dev/null 2>&1; then echo "SELFTEST FAIL: security missed 0.0.0.0 bind" >&2; exit 1; fi
    git checkout -q -- app.ts

    # Negative control 5b: security gate catches @main workflow action ref
    printf '      - uses: actions/setup-node@main\n' >> .github/workflows/ci.yml
    if run_security_gate >/dev/null 2>&1; then echo "SELFTEST FAIL: security missed @main action ref" >&2; exit 1; fi
    git checkout -q -- .github/workflows/ci.yml

    # Negative control 5c: security gate catches Dockerfile missing non-root USER
    printf 'FROM alpine:3.20\n' > Dockerfile
    if run_security_gate >/dev/null 2>&1; then echo "SELFTEST FAIL: security missed root Dockerfile" >&2; exit 1; fi
    git checkout -q -- Dockerfile

    # Negative control 6: strict-csp catches inline onclick=
    printf '<button onclick="doThing()">Go</button>\n' >> templates/index.html
    STRICT_CSP=1
    if run_security_gate >/dev/null 2>&1; then echo "SELFTEST FAIL: strict-csp missed onclick=" >&2; exit 1; fi
    STRICT_CSP=0
    git checkout -q -- templates/index.html

    # Negative control 7: --staged catches staged violation cleanly
    printf '// %s\nexport const stagedBad = 1;\n' "@ts-ig""nore" >> app.ts
    git add app.ts
    if bash "$SCRIPT_SELF" --staged --hygiene >/dev/null 2>&1; then
      echo "SELFTEST FAIL: --staged --hygiene missed staged suppression" >&2; exit 1
    fi
    git reset -q HEAD app.ts && git checkout -q -- app.ts

    # Negative control 8: --strict-tools fails when an optional scanner is UNOBSERVABLE
    if PATH="/usr/bin:/bin" bash "$SCRIPT_SELF" --security --strict-tools >/dev/null 2>&1; then
      echo "SELFTEST FAIL: --strict-tools did not fail on missing gitleaks" >&2; exit 1
    fi
  )
  echo "SELFTEST: PASS (positive control + 8 negative controls verified)"
}

if [[ "$RUN_SELFTEST" -eq 1 ]]; then
  run_selftest
  exit 0
fi

OVERALL=0
[[ "$RUN_HYGIENE" -eq 1 ]] && { run_hygiene_gate || OVERALL=1; }
[[ "$RUN_PORTABILITY" -eq 1 ]] && { run_portability_gate || OVERALL=1; }
[[ "$RUN_VISUAL" -eq 1 ]] && { run_visual_gate || OVERALL=1; }
[[ "$RUN_SECURITY" -eq 1 ]] && { run_security_gate || OVERALL=1; }
[[ "$RUN_STACK" -eq 1 ]] && { run_stack_gate || OVERALL=1; }
[[ -n "$BINARY_PATH" ]] && { run_binary_gate "$BINARY_PATH" || OVERALL=1; }
[[ -n "$HTTP_URL" ]] && { run_http_gate "$HTTP_URL" || OVERALL=1; }

if [[ "$STRICT_TOOLS" -eq 1 && "$UNOBS_COUNT" -gt 0 ]]; then
  echo "STRICT_TOOLS_ENFORCED: FAIL ($UNOBS_COUNT check(s) reported UNOBSERVABLE)" >&2
  OVERALL=1
fi

TOTAL_MEASURED=$((MET_COUNT + UNMET_COUNT))
echo "---"
echo "STANDARDS_GATE_SCORECARD: MET=${MET_COUNT} / ${TOTAL_MEASURED} (UNMET=${UNMET_COUNT}, UNOBSERVABLE=${UNOBS_COUNT})"
exit "$OVERALL"
