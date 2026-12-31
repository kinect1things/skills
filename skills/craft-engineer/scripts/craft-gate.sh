#!/usr/bin/env bash
# craft-gate.sh — Deterministic, zero-dependency verification gates for craft-engineer.
# Exit codes: 0 = PASS, 1 = FAIL (violation detected), 2 = UNOBSERVABLE (cannot run).
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: craft-gate.sh [--visual | --portability | --cheapness | --viewport | --wiring-record | --wiring-check | --browser | --all | --selftest] [--base <ref>] [--wiring-file <path>] [browser options]

  --visual         Flag non-visual diff touches to protected 3D/glass/HUD/shader primitives.
  --portability    Sweep tracked files for private IPs, local paths, MACs, and internal TLDs.
  --cheapness      Flag newly added TODO/FIXME/HACK, lint/type suppressions, or empty catches.
  --viewport       Flag root overflow:hidden paired with non-scrollable full-screen/flex views.
  --wiring-record  Snapshot interactive controls (href, action, name, data-testid, hx-*, on* handlers) before a refactor.
  --wiring-check   Verify no recorded interactive controls disappeared after a refactor (moving files is allowed).
  --browser        Run strict-CSP-safe headless browser audit (craft-browser-audit.mjs) for desktop+mobile overflow, WCAG AA contrast, accessible names, labels, images, and baseline/verify diffs.
  --all            Run --visual, --portability, --cheapness, and --viewport in sequence.
  --selftest       Run positive & negative-control self-tests in an isolated temp git repo.
  --base <ref>     Diff against <ref> instead of working tree (e.g., --base main).
  --wiring-file    Custom snapshot path for --wiring-record / --wiring-check (default: <git-dir>/.craft-wiring.snapshot).
EOF
}

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BASE_REF=""
WIRING_FILE=""
MODE=""
BROWSER_ARGS=()

while [[ $# -gt 0 ]]; do
  case "$1" in
    --visual|--portability|--cheapness|--viewport|--wiring-record|--wiring-check|--browser|--all|--selftest) MODE="$1"; shift ;;
    --base) BASE_REF="${2:-}"; shift 2 ;;
    --wiring-file) WIRING_FILE="${2:-}"; shift 2 ;;
    --url|--routes|--viewports|--min-font-px|--baseline|--verify|--out|--chrome)
      BROWSER_ARGS+=("$1" "${2:-}"); shift 2 ;;
    --desktop-no-scroll|--fail-on-regression-only)
      BROWSER_ARGS+=("$1"); shift ;;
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

run_viewport_gate() {
  require_git_repo
  local locked_files
  locked_files="$(git ls-files --cached --others --exclude-standard -- '*.css' '*.scss' '*.html' '*.tsx' '*.jsx' '*.vue' '*.svelte' \
    | while IFS= read -r f; do
        [[ -f "$f" ]] || continue
        awk '
          BEGIN { in_root = 0; found = 0 }
          /(^|[[:space:],<])(html|body|#root|id=["'\'']root["'\''])([[:space:],{:#\[>]|$)/ {
            if ($0 ~ /overflow(-y)?[[:space:]]*:[[:space:]]*hidden/ || $0 ~ /overflow-hidden/) {
              found = 1; exit
            }
            if ($0 ~ /\{/ && $0 !~ /\}/) in_root = 1
            else if ($0 !~ /\{/ && $0 !~ /\}/ && $0 !~ /</) in_root = 2
            next
          }
          in_root == 2 {
            if ($0 ~ /\{/) {
              in_root = 1
              if ($0 ~ /overflow(-y)?[[:space:]]*:[[:space:]]*hidden/) { found = 1; exit }
              if ($0 ~ /\}/) in_root = 0
            } else if ($0 !~ /(html|body|#root|,)/) {
              in_root = 0
            }
            next
          }
          in_root == 1 {
            if ($0 ~ /overflow(-y)?[[:space:]]*:[[:space:]]*hidden/) { found = 1; exit }
            if ($0 ~ /\}/) in_root = 0
          }
          END { exit (found ? 0 : 1) }
        ' "$f" && echo "$f"
      done || true)"

  if [[ -z "$locked_files" ]]; then
    echo "VIEWPORT_GATE: PASS (no root viewport overflow:hidden lock detected)"
    return 0
  fi

  local violations
  violations="$(git ls-files --cached --others --exclude-standard -- '*.tsx' '*.jsx' '*.vue' '*.svelte' '*.html' \
    | while IFS= read -r f; do
        [[ -f "$f" ]] || continue
        local has_hscreen has_hscreen_scroll has_flex1 has_flex_scroll
        has_hscreen="$(grep -nE '\bh-screen\b|height:[[:space:]]*100vh' "$f" || true)"
        has_hscreen_scroll="$(grep -E '(h-screen[^"'\''`]*overflow-y-auto|overflow-y-auto[^"'\''`]*h-screen|overflow-y:[[:space:]]*auto)' "$f" || true)"
        has_flex1="$(grep -nE '\bflex-1\b' "$f" || true)"
        has_flex_scroll="$(grep -E '(min-h-0[^"'\''`]*overflow-y-auto|overflow-y-auto[^"'\''`]*min-h-0)' "$f" || true)"
        if [[ -n "$has_hscreen" && -z "$has_hscreen_scroll" && -z "$has_flex_scroll" ]]; then
          echo "$f: full-screen view (h-screen/100vh) under root overflow:hidden lacks overflow-y-auto"
        fi
        if [[ -n "$has_flex1" && -z "$has_flex_scroll" ]]; then
          echo "$f: flex-1 child under root overflow:hidden lacks min-h-0 overflow-y-auto"
        fi
      done || true)"

  if [[ -n "$violations" ]]; then
    echo "VIEWPORT_GATE: FAIL (root overflow:hidden paired with non-scrollable full-screen/flex views)"
    echo "Locked root files: $(echo "$locked_files" | tr '\n' ' ')"
    echo "$violations"
    return 1
  fi
  echo "VIEWPORT_GATE: PASS (root overflow:hidden paired with scrollable viewport/flex containers)"
  return 0
}

resolve_wiring_file() {
  if [[ -n "$WIRING_FILE" ]]; then
    echo "$WIRING_FILE"
  else
    echo "$(git rev-parse --git-dir)/.craft-wiring.snapshot"
  fi
}

extract_wiring_tokens() {
  git ls-files --cached --others --exclude-standard -- \
    '*.tsx' '*.jsx' '*.vue' '*.svelte' '*.html' '*.hbs' '*.jinja' '*.j2' '*.ejs' '*.erb' '*.heex' \
    | while IFS= read -r f; do
        [[ -f "$f" ]] || continue
        grep -oE '(href|action|name|data-testid|hx-(get|post|put|patch|delete))="[^"]+"|on(Click|Submit|Change|Input|KeyDown)=\{[A-Za-z0-9_$.]+\}' "$f" || true
      done | grep -vE '^href="(#|javascript:)' | LC_ALL=C sort
}

run_wiring_record() {
  require_git_repo
  local snap count
  snap="$(resolve_wiring_file)"
  extract_wiring_tokens > "$snap"
  count="$(wc -l < "$snap" | tr -d ' ')"
  echo "WIRING_RECORD: PASS (${count} interactive controls recorded -> ${snap})"
  return 0
}

run_wiring_check() {
  require_git_repo
  local snap current_tmp missing
  snap="$(resolve_wiring_file)"
  if [[ ! -f "$snap" ]]; then
    echo "WIRING_GATE: UNOBSERVABLE (no snapshot at ${snap}; run --wiring-record before refactoring)"
    return 2
  fi
  current_tmp="$(mktemp)"
  extract_wiring_tokens > "$current_tmp"
  # comm -23 on sorted multiset lines reports any recorded control whose count decreased
  missing="$(LC_ALL=C comm -23 "$snap" "$current_tmp" || true)"
  rm -f "$current_tmp"
  if [[ -n "$missing" ]]; then
    echo "WIRING_GATE: FAIL (interactive controls went missing — restore or obtain explicit user sign-off)"
    echo "$missing" | LC_ALL=C uniq -c
    return 1
  fi
  echo "WIRING_GATE: PASS (all recorded interactive controls preserved)"
  return 0
}

SELFTEST_TMP=""
cleanup_selftest() {
  if [[ -n "$SELFTEST_TMP" && -d "$SELFTEST_TMP" ]]; then
    rm -rf "$SELFTEST_TMP"
  fi
}

run_browser_gate() {
  local audit_script="${SCRIPT_DIR}/craft-browser-audit.mjs"
  if [[ ! -f "$audit_script" ]]; then
    echo "BROWSER_AUDIT: UNOBSERVABLE (missing ${audit_script})"
    return 2
  fi
  if ! command -v node >/dev/null 2>&1; then
    echo "BROWSER_AUDIT: UNOBSERVABLE (node >= 22 not found in PATH)"
    return 2
  fi
  node "$audit_script" "${BROWSER_ARGS[@]}"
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

    # Positive control: clean repo passes all 4 gates
    run_visual_gate >/dev/null
    run_portability_gate >/dev/null
    run_cheapness_gate >/dev/null
    run_viewport_gate >/dev/null

    # Negative control 1: visual gate catches backdrop-filter change
    printf '.card { backdrop-filter: none; }\n' >> style.css
    if run_visual_gate >/dev/null; then echo "SELFTEST FAIL: visual gate missed regression" >&2; exit 1; fi
    git checkout -q -- style.css

    # Negative control 2: portability gate catches RFC1918 IP + local path
    printf 'const host = "%s";\n' "192"".""168"".""10"".""5" >> app.ts
    git add app.ts
    if run_portability_gate >/dev/null; then echo "SELFTEST FAIL: portability gate missed RFC1918 IP" >&2; exit 1; fi
    git reset -q HEAD app.ts && git checkout -q -- app.ts

    # Negative control 3: cheapness gate catches @ts-ignore
    printf '// @ts-ignore\nexport const x = 1;\n' >> app.ts
    if run_cheapness_gate >/dev/null; then echo "SELFTEST FAIL: cheapness gate missed @ts-ignore" >&2; exit 1; fi
    git checkout -q -- app.ts

    # Negative control 4: viewport gate catches root overflow:hidden + non-scrollable h-screen/flex-1
    printf 'html, body, #root { overflow: hidden; }\n' >> style.css
    printf 'export const Page = () => <div className="h-screen flex flex-col"><main className="flex-1">hi</main></div>;\n' > page.tsx
    if run_viewport_gate >/dev/null; then echo "SELFTEST FAIL: viewport gate missed non-scrollable view" >&2; exit 1; fi
    # Positive control 4: adding min-h-0 overflow-y-auto passes viewport gate
    printf 'export const Page = () => <div className="h-screen flex flex-col"><main className="flex-1 min-h-0 overflow-y-auto">hi</main></div>;\n' > page.tsx
    run_viewport_gate >/dev/null
    rm -f page.tsx
    git checkout -q -- style.css

    # Control 5: wiring snapshot gate (move passes, silent deletion fails)
    printf 'export const Form = () => <form action="/save"><input name="title" /><a href="/back">Back</a><button data-testid="save-btn" onClick={save}>Save</button></form>;\n' > form.tsx
    run_wiring_record >/dev/null
    # Moving button to a sibling file still passes
    printf 'export const Form = () => <form action="/save"><input name="title" /><a href="/back">Back</a></form>;\n' > form.tsx
    printf 'export const Actions = () => <button data-testid="save-btn" onClick={save}>Save</button>;\n' > actions.tsx
    run_wiring_check >/dev/null
    # Deleting the button fails wiring check
    rm -f actions.tsx
    if run_wiring_check >/dev/null; then echo "SELFTEST FAIL: wiring gate missed deleted button" >&2; exit 1; fi
    rm -f form.tsx "$(resolve_wiring_file)"
  )
  # Control 6: headless browser audit selftest (exit 2 = UNOBSERVABLE on stripped CI)
  if command -v node >/dev/null 2>&1 && [[ -f "${SCRIPT_DIR}/craft-browser-audit.mjs" ]]; then
    local ba_rc=0
    node "${SCRIPT_DIR}/craft-browser-audit.mjs" --selftest || ba_rc=$?
    if [[ "$ba_rc" -eq 2 ]]; then
      echo "BROWSER_AUDIT_SELFTEST: UNOBSERVABLE (skipping browser control)"
    elif [[ "$ba_rc" -ne 0 ]]; then
      echo "SELFTEST FAIL: craft-browser-audit.mjs --selftest failed (exit ${ba_rc})" >&2
      exit 1
    fi
  else
    echo "BROWSER_AUDIT_SELFTEST: UNOBSERVABLE (node or script missing)"
  fi
  echo "SELFTEST: PASS (all 5 gates verified on positive and negative controls)"
}

case "$MODE" in
  --visual) run_visual_gate ;;
  --portability) run_portability_gate ;;
  --cheapness) run_cheapness_gate ;;
  --viewport) run_viewport_gate ;;
  --wiring-record) run_wiring_record ;;
  --wiring-check) run_wiring_check ;;
  --browser) run_browser_gate ;;
  --selftest) run_selftest ;;
  --all)
    status=0
    run_visual_gate || status=1
    run_portability_gate || status=1
    run_cheapness_gate || status=1
    run_viewport_gate || status=1
    exit "$status"
    ;;
esac
