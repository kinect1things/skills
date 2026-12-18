#!/usr/bin/env bash
# craft-gate.sh — Deterministic, zero-dependency verification gates for craft-engineer.
# Exit codes: 0 = PASS, 1 = FAIL (violation detected), 2 = UNOBSERVABLE (cannot run).
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: craft-gate.sh [--visual | --portability | --cheapness | --all | --selftest] [--base <ref>]

  --visual       Flag non-visual diff touches to protected 3D/glass/HUD/shader primitives.
  --portability  Sweep tracked files for private IPs, local paths, MACs, and internal TLDs.
  --cheapness    Flag newly added TODO/FIXME/HACK, lint/type suppressions, or empty catches.
  --all          Run --visual, --portability, and --cheapness in sequence.
  --selftest     Run positive & negative-control self-tests in an isolated temp git repo.
  --base <ref>   Diff against <ref> instead of working tree (e.g., --base main).
EOF
}

BASE_REF=""
MODE=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --visual|--portability|--cheapness|--all|--selftest) MODE="$1"; shift ;;
    --base) BASE_REF="${2:-}"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown argument: $1" >&2; usage; exit 2 ;;
  esac
done

[[ -z "$MODE" ]] && MODE="--all"

diff_cmd() {
  if [[ -n "$BASE_REF" ]]; then
    git diff --unified=0 "${BASE_REF}...HEAD" -- "$@"
  else
    git diff --unified=0 HEAD -- "$@"
  fi
}

require_git_repo() {
  if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    echo "UNOBSERVABLE: not inside a git worktree"
    exit 2
  fi
}

run_visual_gate() {
  require_git_repo
  local matches
  matches="$(diff_cmd '*.css' '*.scss' '*.html' '*.tsx' '*.jsx' '*.vue' '*.svelte' '*.glsl' '*.js' '*.ts' \
    | grep -E '^[+-][^+-].*(backdrop-filter|z-index|perspective|rotateX|rotateY|data-glass|data-bg|data-hud-|@keyframes|ShaderMaterial|FogExp2|AdditiveBlending|\.brk)' || true)"
  if [[ -n "$matches" ]]; then
    echo "VISUAL_GATE: FAIL (protected visual/spatial primitives altered — revert or get explicit user sign-off)"
    echo "$matches"
    return 1
  fi
  echo "VISUAL_GATE: PASS (no protected visual primitives altered)"
  return 0
}

run_portability_gate() {
  require_git_repo
  local matches
  matches="$(git grep -nEI '(/home/[a-zA-Z0-9._-]+|/Users/[a-zA-Z0-9._-]+|([0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}|\.(lan|internal|corp|home\.arpa)\b|\b(192\.168\.[0-9]{1,3}\.[0-9]{1,3}|172\.(1[6-9]|2[0-9]|3[0-1])\.[0-9]{1,3}\.[0-9]{1,3})\b)' \
    -- ':!*.lock' ':!*package-lock.json' ':!*craft-gate.sh' ':!*deepen-and-hygiene.md' || true)"
  if [[ -n "$matches" ]]; then
    echo "PORTABILITY_GATE: FAIL (deployment/lab PII or host-specific paths detected)"
    echo "$matches"
    return 1
  fi
  echo "PORTABILITY_GATE: PASS (zero host/lab PII leaks)"
  return 0
}

run_cheapness_gate() {
  require_git_repo
  local stat matches
  stat="$(if [[ -n "$BASE_REF" ]]; then git diff --shortstat "${BASE_REF}...HEAD"; else git diff --shortstat HEAD; fi)"
  echo "DIFF_BUDGET: ${stat:-0 files changed}"
  matches="$(diff_cmd ':!*.md' ':!*craft-gate.sh' \
    | grep -E '^\+[^+].*(TODO|FIXME|HACK|unimplemented!|todo!|#\[allow\(|@ts-ignore|@ts-expect-error|eslint-disable|//\s*nolint|#\s*type:\s*ignore|#\s*noqa|catch\s*\([^)]*\)\s*\{\s*\})' || true)"
  if [[ -n "$matches" ]]; then
    echo "ANTI_CHEAPNESS_GATE: FAIL (shortcut, stub, suppression, or empty catch introduced)"
    echo "$matches"
    return 1
  fi
  echo "ANTI_CHEAPNESS_GATE: PASS (zero shortcuts or suppressions added)"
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
    printf 'body { color: #fff; }\n' > style.css
    printf 'export const ok = true;\n' > app.ts
    git add -A && git commit -q -m "init"

    # Positive control: clean repo passes all 3 gates
    run_visual_gate >/dev/null
    run_portability_gate >/dev/null
    run_cheapness_gate >/dev/null

    # Negative control 1: visual gate catches backdrop-filter change
    printf '.card { backdrop-filter: none; }\n' >> style.css
    if run_visual_gate >/dev/null; then echo "SELFTEST FAIL: visual gate missed regression" >&2; exit 1; fi
    git checkout -q -- style.css

    # Negative control 2: portability gate catches RFC1918 IP + local path
    printf 'const host = "192.168.10.5";\n' >> app.ts
    git add app.ts
    if run_portability_gate >/dev/null; then echo "SELFTEST FAIL: portability gate missed RFC1918 IP" >&2; exit 1; fi
    git reset -q HEAD app.ts && git checkout -q -- app.ts

    # Negative control 3: cheapness gate catches @ts-ignore
    printf '// @ts-ignore\nexport const x = 1;\n' >> app.ts
    if run_cheapness_gate >/dev/null; then echo "SELFTEST FAIL: cheapness gate missed @ts-ignore" >&2; exit 1; fi
    git checkout -q -- app.ts
  )
  echo "SELFTEST: PASS (all 3 gates verified on positive and negative controls)"
}

case "$MODE" in
  --visual) run_visual_gate ;;
  --portability) run_portability_gate ;;
  --cheapness) run_cheapness_gate ;;
  --selftest) run_selftest ;;
  --all)
    status=0
    run_visual_gate || status=1
    run_portability_gate || status=1
    run_cheapness_gate || status=1
    exit "$status"
    ;;
esac
