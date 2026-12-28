#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Black Glass Craft Linter & Redesign Wiring Guard (Zero-Dep, Strict-CSP).

Tiers:
  FLOOR  — Non-waivable correctness, accessibility, optical, and CSP rules (exit 1).
  REFLEX — Model-default pitfalls reported as warnings (exit 1 with --strict-reflex).
  FINISH — Craft advisories, never blocking.

Modes:
  black-glass-lint.py <path> [--strict-csp] [--strict-reflex]
  black-glass-lint.py --snapshot-before <path> --out <snapshot.json>
  black-glass-lint.py --check-wiring <snapshot.json> <path>
  black-glass-lint.py --selftest
"""

from __future__ import annotations

import argparse
import dataclasses
import html.parser
import json
import pathlib
import re
import sys
import tempfile


@dataclasses.dataclass
class Finding:
    tier: str  # FLOOR | REFLEX | FINISH
    code: str
    path: str
    line: int
    message: str


CSP_RE = re.compile(r"(style=|onclick=|onchange=|onsubmit=|<style[ >]|<script[^>]*>[^<])")
CDN_RE = re.compile(r'https?://[^\s"\']*?(cdn|gstatic|unpkg|jsdelivr|googleapis)', re.I)
LAYOUT_TRANS_RE = re.compile(
    r"transition\s*:[^;]*(?:\ball\b|\bwidth\b|\bheight\b|\btop\b|\bleft\b)", re.I
)
OVERFLOW_HIDDEN_RE = re.compile(r"overflow-x\s*:\s*hidden\b", re.I)
HUNDRED_VW_RE = re.compile(r"\b100vw\b", re.I)
HEX_COLOR_RE = re.compile(r"#[0-9a-fA-F]{3,8}\b")
HEADING_AMP_RE = re.compile(r"<(?:h[1-3]|title)\b[^>]*>([^<]*?(?:&amp;|&)[^<]*?)</(?:h[1-3]|title)>", re.I)


@dataclasses.dataclass
class OpenControl:
    tag: str
    line: int
    has_name: bool
    text: list[str]


class HtmlControlAuditor(html.parser.HTMLParser):
    """Checks interactive button/switch labels and extracts redesign wiring hooks."""

    def __init__(self) -> None:
        super().__init__()
        self.missing_labels: list[tuple[int, str]] = []
        self._open_ctrl: list[OpenControl] = []
        self.routes: set[str] = set()
        self.forms: set[str] = set()
        self.fields: set[str] = set()
        self.hooks: set[str] = set()

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        d = {k: (v or "") for k, v in attrs}
        line = self.getpos()[0]

        if tag == "a" and d.get("href"):
            self.routes.add(d["href"])
        if tag == "form":
            self.forms.add(f"{d.get('method', 'GET').upper()}:{d.get('action', '')}")
        if tag in ("input", "select", "textarea") and d.get("name"):
            self.fields.add(f"{tag}:{d['name']}")
        for hk in ("hx-get", "hx-post", "hx-put", "hx-patch", "hx-delete", "data-action", "data-view-switch", "data-drawer-open"):
            if d.get(hk):
                self.hooks.add(f"{hk}={d[hk]}")

        is_switch = d.get("role") == "switch"
        if tag == "button" or is_switch:
            self._open_ctrl.append(
                OpenControl(
                    tag="switch" if is_switch else "button",
                    line=line,
                    has_name=bool(d.get("aria-label") or d.get("aria-labelledby") or d.get("title")),
                    text=[],
                )
            )

    def handle_data(self, data: str) -> None:
        if self._open_ctrl:
            txt = data.strip()
            if txt:
                self._open_ctrl[-1].text.append(txt)

    def handle_endtag(self, tag: str) -> None:
        if self._open_ctrl and tag == "button":
            rec = self._open_ctrl.pop()
            joined = "".join(rec.text).strip()
            # Icon-only, symbol-only (e.g. ··· / ← / ⌘), or empty control without aria-label/title fails accessibility floor
            has_word = any(ch.isalnum() for ch in joined)
            if not rec.has_name and (not joined or not has_word or (len(joined) <= 2 and not joined.isalnum())):
                self.missing_labels.append((rec.line, rec.tag))


def iter_files(target: pathlib.Path, suffixes: tuple[str, ...]) -> list[pathlib.Path]:
    if target.is_file():
        return [target] if target.suffix.lower() in suffixes else []
    files = [
        p
        for p in sorted(target.rglob("*"))
        if p.is_file()
        and p.suffix.lower() in suffixes
        and ".git" not in p.parts
        and "node_modules" not in p.parts
    ]
    return files


def lint_css_file(path: pathlib.Path, findings: list[Finding], root: pathlib.Path) -> None:
    rel = str(path.relative_to(root)) if path.is_relative_to(root) else str(path)
    text = path.read_text(encoding="utf-8", errors="replace")
    lines = text.splitlines()

    brace_depth = 0
    in_token_block = False
    in_droste_block = False

    for idx, raw in enumerate(lines, 1):
        line = re.sub(r"/\*.*?\*/", "", raw)
        stripped = line.strip()

        if brace_depth == 0:
            if any(
                tok in stripped
                for tok in (":root", "[data-glass=", "[data-bg=", "prefers-reduced-transparency", "prefers-contrast", "prefers-color-scheme")
            ):
                in_token_block = True
            if ".bgc-droste-frame" in stripped or ".bgc-well" in stripped:
                in_droste_block = True

        if LAYOUT_TRANS_RE.search(line):
            findings.append(Finding("FLOOR", "BG-01", rel, idx, f"Avoid transition:all or layout animation: {stripped[:90]}"))
        if OVERFLOW_HIDDEN_RE.search(line):
            findings.append(Finding("FLOOR", "BG-02", rel, idx, "Use overflow-x: clip instead of overflow-x: hidden (preserves position: sticky)"))
        if HUNDRED_VW_RE.search(line):
            findings.append(Finding("REFLEX", "BG-12", rel, idx, "Avoid 100vw (causes horizontal scrollbar overflow); use 100%"))
        if in_droste_block and "backdrop-filter" in line:
            findings.append(Finding("FLOOR", "BG-05", rel, idx, "Do not apply backdrop-filter inside Droste nested frame/well (no double-blur mud)"))
        if not in_token_block and not stripped.startswith("--") and HEX_COLOR_RE.search(line):
            findings.append(Finding("REFLEX", "BG-10", rel, idx, f"Literal hex color outside token block: {stripped[:80]}"))

        brace_depth += line.count("{") - line.count("}")
        if brace_depth <= 0:
            brace_depth = 0
            in_token_block = False
            in_droste_block = False

    if "tokens" in path.name or ":root" in text:
        for req, desc in (
            (":focus-visible", "Missing :focus-visible outline rule"),
            ("prefers-reduced-motion", "Missing prefers-reduced-motion fallback"),
            ("prefers-reduced-transparency", "Missing prefers-reduced-transparency solid-glass fallback"),
            ("prefers-contrast", "Missing prefers-contrast: more fallback"),
        ):
            if req not in text:
                findings.append(Finding("FLOOR", "BG-04", rel, 1, desc))

        if '[data-glass="dark"]' not in text or '[data-glass="light"]' not in text:
            findings.append(Finding("FINISH", "BG-21", rel, 1, "Expected both dark and light glass token blocks"))
        if "overflow-wrap: break-word" not in text:
            findings.append(Finding("FINISH", "BG-20", rel, 1, "Add overflow-wrap: break-word to display headings"))


def lint_html_file(path: pathlib.Path, findings: list[Finding], root: pathlib.Path, strict_csp: bool) -> None:
    rel = str(path.relative_to(root)) if path.is_relative_to(root) else str(path)
    text = path.read_text(encoding="utf-8", errors="replace")

    for idx, line in enumerate(text.splitlines(), 1):
        if strict_csp and CSP_RE.search(line):
            findings.append(Finding("FLOOR", "BG-03", rel, idx, f"Strict-CSP violation: {line.strip()[:90]}"))
        if CDN_RE.search(line):
            findings.append(Finding("FLOOR", "BG-03", rel, idx, f"External CDN URL forbidden: {line.strip()[:90]}"))

    for match in HEADING_AMP_RE.finditer(text):
        line_no = text[: match.start()].count("\n") + 1
        findings.append(Finding("REFLEX", "BG-11", rel, line_no, f"Compound 'A & B' heading detected: {match.group(1).strip()[:60]}"))

    auditor = HtmlControlAuditor()
    auditor.feed(text)
    for line_no, kind in auditor.missing_labels:
        findings.append(Finding("FLOOR", "BG-06", rel, line_no, f"Unlabelled icon-only {kind}: add aria-label or visible text"))


def take_wiring_snapshot(target: pathlib.Path) -> dict[str, list[str]]:
    routes: set[str] = set()
    forms: set[str] = set()
    fields: set[str] = set()
    hooks: set[str] = set()

    for p in iter_files(target, (".html", ".htm", ".jinja", ".j2", ".tsx", ".jsx")):
        auditor = HtmlControlAuditor()
        auditor.feed(p.read_text(encoding="utf-8", errors="replace"))
        routes.update(auditor.routes)
        forms.update(auditor.forms)
        fields.update(auditor.fields)
        hooks.update(auditor.hooks)

    return {
        "routes": sorted(routes),
        "forms": sorted(forms),
        "fields": sorted(fields),
        "hooks": sorted(hooks),
    }


def check_wiring(before_path: pathlib.Path, target: pathlib.Path) -> list[str]:
    before = json.loads(before_path.read_text(encoding="utf-8"))
    after = take_wiring_snapshot(target)
    dropped: list[str] = []
    for key in ("routes", "forms", "fields", "hooks"):
        missing = sorted(set(before.get(key, [])) - set(after.get(key, [])))
        for item in missing:
            dropped.append(f"DROPPED {key[:-1]}: {item}")
    return dropped


def run_lint(target: pathlib.Path, strict_csp: bool) -> list[Finding]:
    findings: list[Finding] = []
    root = target if target.is_dir() else target.parent
    for css_file in iter_files(target, (".css",)):
        lint_css_file(css_file, findings, root)
    for html_file in iter_files(target, (".html", ".htm")):
        # Auto-enforce strict-CSP on templates/, optional elsewhere via flag
        enforce = strict_csp or ("templates" in html_file.parts)
        lint_html_file(html_file, findings, root, enforce)
    return findings


def run_selftest() -> int:
    with tempfile.TemporaryDirectory() as tmp:
        root = pathlib.Path(tmp)
        (root / "templates").mkdir()
        (root / "references").mkdir()

        # Positive control
        (root / "references" / "tokens.css").write_text(
            ':root,[data-glass="dark"]{--bg:#050507;--cyan:#38bdf8}\n'
            '[data-glass="light"]{--bg:#f4f4f5}\n'
            'html,body{overflow-x:clip}\n'
            '.bgc-h1{overflow-wrap:break-word}\n'
            'button:focus-visible{outline-color:var(--cyan)}\n'
            '@media (prefers-reduced-motion:reduce){*{transition-duration:0.01ms}}\n'
            '@media (prefers-reduced-transparency:reduce){:root{--bg:#0b0c10}}\n'
            '@media (prefers-contrast:more){:root{--bg:#07080b}}\n',
            encoding="utf-8",
        )
        (root / "templates" / "clean.html").write_text(
            '<!doctype html><html><head><title>Inventory</title></head><body>'
            '<h1>Inventory</h1>'
            '<form method="POST" action="/assets"><input name="hostname" /><button type="submit">Save</button></form>'
            '<button type="button" aria-label="Menu">···</button>'
            '</body></html>\n',
            encoding="utf-8",
        )
        pos = [f for f in run_lint(root, strict_csp=True) if f.tier in ("FLOOR", "REFLEX")]
        if pos:
            print(f"SELFTEST FAIL: positive control flagged: {pos}", file=sys.stderr)
            return 1

        # Negative controls 1-6
        bad_css = root / "references" / "bad.css"
        bad_css.write_text(
            ".box { transition: all 200ms; overflow-x: hidden; color: #ff00aa; width: 100vw; }\n"
            ".bgc-droste-frame { backdrop-filter: blur(12px); }\n",
            encoding="utf-8",
        )
        bad_html = root / "templates" / "bad.html"
        bad_html.write_text(
            '<!doctype html><html><head><title>DNS &amp; Adblock</title></head><body>'
            '<button onclick="go()">Go</button><button type="button">⚙</button></body></html>\n',
            encoding="utf-8",
        )
        codes = {f.code for f in run_lint(root, strict_csp=True)}
        expected = {"BG-01", "BG-02", "BG-03", "BG-05", "BG-06", "BG-10", "BG-11", "BG-12"}
        missing_codes = expected - codes
        if missing_codes:
            print(f"SELFTEST FAIL: missed rules {sorted(missing_codes)}", file=sys.stderr)
            return 1

        # Negative control 7: Redesign wiring snapshot catches dropped form field
        snap_file = root / "before.json"
        snap_file.write_text(json.dumps(take_wiring_snapshot(root / "templates" / "clean.html")), encoding="utf-8")
        (root / "templates" / "clean.html").write_text(
            '<!doctype html><html><body><h1>Inventory</h1><form method="POST" action="/assets"></form></body></html>\n',
            encoding="utf-8",
        )
        dropped = check_wiring(snap_file, root / "templates" / "clean.html")
        if not dropped or "input:hostname" not in dropped[0]:
            print(f"SELFTEST FAIL: wiring check missed dropped input field: {dropped}", file=sys.stderr)
            return 1

    print("BLACK_GLASS_LINT SELFTEST: PASS (positive control + 7 negative controls + wiring guard)")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Black Glass craft linter and redesign wiring guard.")
    parser.add_argument("target", nargs="?", help="File or directory to lint")
    parser.add_argument("--strict-csp", action="store_true", help="Enforce strict-CSP on all HTML files")
    parser.add_argument("--strict-reflex", action="store_true", help="Fail exit code on REFLEX warnings")
    parser.add_argument("--snapshot-before", metavar="PATH", help="Write interactive wiring snapshot JSON")
    parser.add_argument("--out", metavar="JSON", help="Output path for --snapshot-before")
    parser.add_argument("--check-wiring", nargs=2, metavar=("SNAPSHOT", "TARGET"), help="Compare current wiring against snapshot")
    parser.add_argument("--selftest", action="store_true", help="Run built-in positive and negative tests")
    args = parser.parse_args()

    if args.selftest:
        return run_selftest()

    if args.snapshot_before:
        if not args.out:
            print("ERROR: --snapshot-before requires --out <file.json>", file=sys.stderr)
            return 2
        snap = take_wiring_snapshot(pathlib.Path(args.snapshot_before))
        pathlib.Path(args.out).write_text(json.dumps(snap, indent=2) + "\n", encoding="utf-8")
        print(f"WIRING_SNAPSHOT: wrote {args.out} ({sum(len(v) for v in snap.values())} hooks)")
        return 0

    if args.check_wiring:
        dropped = check_wiring(pathlib.Path(args.check_wiring[0]), pathlib.Path(args.check_wiring[1]))
        if dropped:
            for item in dropped:
                print(f"FLOOR [BG-WIRE] {item}", file=sys.stderr)
            return 1
        print("WIRING_CHECK: PASS (zero routes, forms, inputs, or hooks dropped)")
        return 0

    if not args.target:
        parser.print_help()
        return 2

    findings = run_lint(pathlib.Path(args.target), strict_csp=args.strict_csp)
    floors = [f for f in findings if f.tier == "FLOOR"]
    reflexes = [f for f in findings if f.tier == "REFLEX"]
    finishes = [f for f in findings if f.tier == "FINISH"]

    for f in findings:
        print(f"{f.tier:<6} [{f.code}] {f.path}:{f.line} — {f.message}")

    print(f"BLACK_GLASS_LINT: FLOOR={len(floors)} REFLEX={len(reflexes)} FINISH={len(finishes)}")
    if floors or (args.strict_reflex and reflexes):
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
