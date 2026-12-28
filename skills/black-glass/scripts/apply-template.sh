#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# Black Glass Template Scaffolder — Point-and-Click / CLI Apply Helper

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
TPL_DIR="${SKILL_ROOT}/templates"
REF_DIR="${SKILL_ROOT}/references"

TEMPLATES=(
  "01-product-hub"
  "02-comparison-analytics"
  "03-obsidian-bento-wall"
  "04-asset-command"
  "05-telemetry-workbench"
  "06-master-detail-fleet"
  "07-spatial-control-stage"
  "08-schedule-and-inbox"
  "09-board-and-roadmap"
  "10-faceted-directory"
)

usage() {
  cat <<'EOF'
Usage:
  apply-template.sh --list
  apply-template.sh --selftest
  apply-template.sh <template-id|all> <target-dir> [--glass dark|light] [--bg <backdrop>] [--force]

Template IDs:
  01 / 01-product-hub             06 / 06-master-detail-fleet
  02 / 02-comparison-analytics    07 / 07-spatial-control-stage
  03 / 03-obsidian-bento-wall     08 / 08-schedule-and-inbox
  04 / 04-asset-command           09 / 09-board-and-roadmap
  05 / 05-telemetry-workbench     10 / 10-faceted-directory
  all                             Copy all 10 templates + interactive gallery (index.html)

Backdrops:
  topology-horizon | blueprint | matte | dots | horizon | topology
EOF
}

list_templates() {
  local t
  for t in "${TEMPLATES[@]}"; do
    printf '%s\n' "$t"
  done
}

resolve_template() {
  local raw="$1"
  local t
  if [[ "$raw" == "all" ]]; then
    printf 'all\n'
    return 0
  fi
  for t in "${TEMPLATES[@]}"; do
    if [[ "$raw" == "$t" || "$raw" == "${t%%-*}" || "$raw" == "${t#*-}" ]]; then
      printf '%s\n' "$t"
      return 0
    fi
  done
  printf 'ERROR: Unknown template "%s". Run --list to view valid IDs.\n' "$raw" >&2
  return 1
}

validate_glass() {
  case "$1" in
    dark|light) return 0 ;;
    *) printf 'ERROR: Invalid --glass "%s" (expected dark or light).\n' "$1" >&2; return 1 ;;
  esac
}

validate_bg() {
  case "$1" in
    topology-horizon|blueprint|matte|dots|horizon|topology) return 0 ;;
    *) printf 'ERROR: Invalid --bg "%s" (expected topology-horizon|blueprint|matte|dots|horizon|topology).\n' "$1" >&2; return 1 ;;
  esac
}

install_html() {
  local src="$1"
  local dst="$2"
  local glass="$3"
  local bg="$4"
  local force="$5"

  if [[ -e "$dst" && "$force" -ne 1 ]]; then
    printf 'ERROR: Destination exists: %s (pass --force to overwrite).\n' "$dst" >&2
    return 1
  fi

  local content
  content="$(sed \
    -e 's|\.\./references/|./assets/|g' \
    -e "s|data-glass=\"[^\"]*\"|data-glass=\"${glass}\"|g" \
    -e "s|data-bg=\"[^\"]*\"|data-bg=\"${bg}\"|g" \
    "$src")"

  printf '%s\n' "$content" > "$dst"
}

apply_files() {
  local choice="$1"
  local target_dir="$2"
  local glass="$3"
  local bg="$4"
  local force="$5"

  mkdir -p "${target_dir}/assets"
  cp "${REF_DIR}/tokens-and-themes.css" "${target_dir}/assets/tokens-and-themes.css"
  cp "${REF_DIR}/widgets.css" "${target_dir}/assets/widgets.css"
  cp "${REF_DIR}/black-glass-runtime.js" "${target_dir}/assets/black-glass-runtime.js"

  if [[ "$choice" == "all" ]]; then
    cp "${REF_DIR}/gallery-controller.js" "${target_dir}/assets/gallery-controller.js"
    install_html "${TPL_DIR}/index.html" "${target_dir}/index.html" "$glass" "$bg" "$force"
    local t
    for t in "${TEMPLATES[@]}"; do
      install_html "${TPL_DIR}/${t}.html" "${target_dir}/${t}.html" "$glass" "$bg" "$force"
    done
    printf 'Applied all 10 Black Glass templates + gallery to %s (glass=%s, bg=%s)\n' "$target_dir" "$glass" "$bg"
  else
    install_html "${TPL_DIR}/${choice}.html" "${target_dir}/index.html" "$glass" "$bg" "$force"
    printf 'Applied template %s to %s/index.html (glass=%s, bg=%s)\n' "$choice" "$target_dir" "$glass" "$bg"
  fi
}

SELFTEST_TMP_DIR=""

cleanup_selftest() {
  if [[ -n "${SELFTEST_TMP_DIR:-}" && -d "${SELFTEST_TMP_DIR}" ]]; then
    rm -rf -- "${SELFTEST_TMP_DIR}"
  fi
}

run_selftest() {
  SELFTEST_TMP_DIR="$(mktemp -d)"
  trap cleanup_selftest EXIT

  apply_files "02-comparison-analytics" "${SELFTEST_TMP_DIR}/single" "light" "blueprint" 0 >/dev/null
  [[ -f "${SELFTEST_TMP_DIR}/single/index.html" ]]
  [[ -f "${SELFTEST_TMP_DIR}/single/assets/tokens-and-themes.css" ]]
  [[ -f "${SELFTEST_TMP_DIR}/single/assets/widgets.css" ]]
  [[ -f "${SELFTEST_TMP_DIR}/single/assets/black-glass-runtime.js" ]]
  if grep -q '\.\./references/' "${SELFTEST_TMP_DIR}/single/index.html"; then
    printf 'SELFTEST FAIL: unrewritten ../references/ path found\n' >&2
    return 1
  fi
  grep -q 'data-glass="light"' "${SELFTEST_TMP_DIR}/single/index.html"
  grep -q 'data-bg="blueprint"' "${SELFTEST_TMP_DIR}/single/index.html"

  apply_files "all" "${SELFTEST_TMP_DIR}/gallery" "dark" "dots" 0 >/dev/null
  [[ -f "${SELFTEST_TMP_DIR}/gallery/index.html" ]]
  [[ -f "${SELFTEST_TMP_DIR}/gallery/10-faceted-directory.html" ]]
  [[ -f "${SELFTEST_TMP_DIR}/gallery/assets/gallery-controller.js" ]]

  printf 'SELFTEST PASS: single-template and full-gallery apply verified\n'
}

main() {
  if [[ $# -eq 0 ]]; then
    usage
    exit 1
  fi

  case "$1" in
    -h|--help) usage; exit 0 ;;
    --list) list_templates; exit 0 ;;
    --selftest) run_selftest; exit 0 ;;
  esac

  if [[ $# -lt 2 ]]; then
    printf 'ERROR: Expected <template-id|all> and <target-dir>.\n' >&2
    usage >&2
    exit 1
  fi

  local choice
  choice="$(resolve_template "$1")"
  local target_dir="$2"
  shift 2

  local glass="dark"
  local bg="topology-horizon"
  local force=0

  while [[ $# -gt 0 ]]; do
    case "$1" in
      --glass)
        [[ $# -ge 2 ]] || { printf 'ERROR: --glass requires a value.\n' >&2; exit 1; }
        glass="$2"; shift 2 ;;
      --bg)
        [[ $# -ge 2 ]] || { printf 'ERROR: --bg requires a value.\n' >&2; exit 1; }
        bg="$2"; shift 2 ;;
      --force)
        force=1; shift ;;
      *)
        printf 'ERROR: Unknown option "%s".\n' "$1" >&2; exit 1 ;;
    esac
  done

  validate_glass "$glass"
  validate_bg "$bg"
  apply_files "$choice" "$target_dir" "$glass" "$bg" "$force"
}

main "$@"
