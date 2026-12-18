#!/usr/bin/env python3
"""Zero-dependency structural, routing, and gate eval runner for craft-engineer."""
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parent.parent
SKILL_MD = SKILL_DIR / "SKILL.md"
EVALS_JSON = SKILL_DIR / "evals" / "eval-cases.json"
GATE_SH = SKILL_DIR / "scripts" / "craft-gate.sh"

STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "in",
    "into", "is", "it", "my", "of", "on", "or", "that", "the", "this", "to",
    "with", "what", "when", "why", "all", "new", "brand", "where", "does",
}


def tokenize(text: str) -> set[str]:
    words = re.findall(r"[a-z0-9][a-z0-9_-]*", text.lower())
    return {w for w in words if len(w) > 2 and w not in STOPWORDS}


def parse_frontmatter(md_text: str) -> tuple[dict[str, str], str]:
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", md_text, re.DOTALL)
    if not m:
        raise ValueError("SKILL.md missing YAML frontmatter")
    raw_fm, body = m.group(1), m.group(2)
    fm: dict[str, str] = {}
    name_m = re.search(r"^name:\s*(.+)$", raw_fm, re.MULTILINE)
    if name_m:
        fm["name"] = name_m.group(1).strip()
    desc_m = re.search(r"^description:\s*>-\n((?:\s+.+\n?)+)", raw_fm, re.MULTILINE)
    if desc_m:
        fm["description"] = " ".join(line.strip() for line in desc_m.group(1).splitlines())
    return fm, body


def check_links(body: str) -> list[str]:
    missing = []
    for rel in re.findall(r"\]\(([^)#\s]+)\)", body):
        if rel.startswith(("http://", "https://", "file://")):
            continue
        if not (SKILL_DIR / rel).exists():
            missing.append(rel)
    return missing


def score_trigger(prompt: str, corpus_tokens: set[str], anti_tokens: set[str]) -> tuple[int, int]:
    p_toks = tokenize(prompt)
    pos = len(p_toks & corpus_tokens)
    neg = len(p_toks & anti_tokens)
    return pos, neg


def main() -> int:
    parser = argparse.ArgumentParser(description="Run craft-engineer evals.")
    parser.add_argument("--export-prompts", action="store_true", help="Print live A/B eval prompt cards.")
    args = parser.parse_args()

    md_text = SKILL_MD.read_text(encoding="utf-8")
    fm, body = parse_frontmatter(md_text)
    evals = json.loads(EVALS_JSON.read_text(encoding="utf-8"))

    if args.export_prompts:
        for case in evals["behavioral_evals"]:
            print(f"=== [{case['id']}] (mode={case['mode']}) ===")
            print(f"Prompt: {case['prompt']}")
            for a in case["assertions"]:
                print(f"  - [ ] {a}")
            print()
        return 0

    failures: list[str] = []

    # 1. Frontmatter & budget check
    desc = fm.get("description", "")
    line_count = len(md_text.splitlines())
    if fm.get("name") != "craft-engineer":
        failures.append(f"unexpected frontmatter name: {fm.get('name')!r}")
    if not (80 <= len(desc) <= 600):
        failures.append(f"frontmatter description length out of budget: {len(desc)} chars")
    if line_count > 120:
        failures.append(f"SKILL.md line budget exceeded: {line_count} > 120 lines")
    print(f"FRONTMATTER_BUDGET: {'PASS' if not failures else 'FAIL'} ({line_count} lines, {len(desc)} desc chars)")

    # 2. Relative link integrity
    missing_links = check_links(body)
    if missing_links:
        failures.append(f"broken SKILL.md links: {missing_links}")
    print(f"LINK_INTEGRITY: {'PASS' if not missing_links else 'FAIL'}")

    # 3. Trigger routing separation (should_trigger vs should_not_trigger)
    # Extract routing surface: frontmatter description + Progressive Disclosure table triggers
    table_lines = [ln for ln in body.splitlines() if ln.startswith("| **")]
    routing_corpus = tokenize(desc + " " + " ".join(table_lines))
    anti_section = re.search(r"When NOT to use.*?(?=\n- \*\*Mode Handoff|\n---)", body, re.DOTALL)
    anti_tokens = tokenize(anti_section.group(0)) if anti_section else set()

    pos_hits = 0
    for p in evals["trigger_tests"]["should_trigger"]:
        pos, _ = score_trigger(p, routing_corpus, anti_tokens)
        if pos >= 2:
            pos_hits += 1
        else:
            failures.append(f"should_trigger weak match ({pos} tokens): {p!r}")

    neg_clean = 0
    for p in evals["trigger_tests"]["should_not_trigger"]:
        pos, neg = score_trigger(p, routing_corpus, anti_tokens)
        # Cleanly bypassed if anti-scope matches at least as strongly or <2 positive tokens
        if neg >= 1 or pos < 2:
            neg_clean += 1
        else:
            failures.append(f"should_not_trigger false positive (pos={pos}, neg={neg}): {p!r}")

    total_pos = len(evals["trigger_tests"]["should_trigger"])
    total_neg = len(evals["trigger_tests"]["should_not_trigger"])
    routing_ok = (pos_hits == total_pos) and (neg_clean == total_neg)
    print(f"TRIGGER_ROUTING: {'PASS' if routing_ok else 'FAIL'} (recall={pos_hits}/{total_pos}, non-trigger={neg_clean}/{total_neg})")

    # 4. Behavioral eval mode coverage
    valid_modes = {"deepen", "quality", "fix", "security", "orchestrate", "benchmark", "ship"}
    bad_modes = [c["id"] for c in evals["behavioral_evals"] if c.get("mode") not in valid_modes or not c.get("assertions")]
    if bad_modes:
        failures.append(f"invalid behavioral eval cases: {bad_modes}")
    print(f"BEHAVIORAL_SPECS: {'PASS' if not bad_modes else 'FAIL'} ({len(evals['behavioral_evals'])} cases)")

    # 5. Deterministic gate script selftest
    res = subprocess.run(
        ["bash", str(GATE_SH), "--selftest"],
        check=False,
        capture_output=True,
        text=True,
    )
    if res.returncode != 0:
        failures.append(f"craft-gate.sh --selftest failed: {res.stderr.strip() or res.stdout.strip()}")
    print(f"GATE_SELFTEST: {'PASS' if res.returncode == 0 else 'FAIL'}")

    if failures:
        print("\nFAILURES:", file=sys.stderr)
        for f in failures:
            print(f"  - {f}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
