#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Build self-contained click-to-preview HTML bundles in examples/.

Why this exists:
  - templates/*.html + references/* stay 100% strict-CSP (zero inline <style>,
    zero inline <script>, zero style=/onclick=, zero external CDNs).
  - IDE HTML preview panes (e.g. Antigravity Preview tab) isolate a single HTML
    file and do not resolve ../references/* relative assets.
  - This script compiles examples/01..10.html and examples/studio-preview.html
    straight from templates/ and references/, embedding CSS, pre-rendered crisp
    SVG charts (so charts show even if a viewer restricts JS), and the runtime.
"""

from __future__ import annotations

import html
import json
import math
import pathlib
import re
import sys

SKILL_ROOT = pathlib.Path(__file__).resolve().parent.parent
TPL_DIR = SKILL_ROOT / "templates"
REF_DIR = SKILL_ROOT / "references"
EX_DIR = SKILL_ROOT / "examples"

TEMPLATES = [
    ("01-product-hub", "01 · Product Hub", "3×2 Hub", "topology-horizon", "Zero-left-pane 3×2 frosted 3D squares, 5-card top strip, live signals, activity table, and topology canvas."),
    ("02-comparison-analytics", "02 · Comparison Analytics", "Funnel", "blueprint", "70/30 dual-period spline (solid vs dotted baseline + crosshair tooltip), 3 delta cards, and diagonal-hatched comparison funnel."),
    ("03-obsidian-bento-wall", "03 · Obsidian Bento Wall", "Bento", "blueprint", "12-column Droste bento wall with arc gauge, segmented allocation, diverging +/- bars, live pulse, and 1d/30d/90d strip."),
    ("04-asset-command", "04 · Asset Command", "Vault", "horizon", "Edge-notched rail, hero balance header, entity cards beside dashed View All slot, milestone-pinned spline, and pinned detail spec."),
    ("05-telemetry-workbench", "05 · Telemetry Workbench", "Gauges", "matte", "Slim tool rail, tachometer needle gauge, segmented UPS capacity cells, thermal curve, and live Object Browser + Inspector."),
    ("06-master-detail-fleet", "06 · Master-Detail Fleet", "Fleet", "topology-horizon", "Searchable fleet list syncing a selected-node hero (3 sparklines), spatial zone map pins, workload radar, and tier bars."),
    ("07-spatial-control-stage", "07 · Spatial Control Stage", "Spatial", "blueprint", "55/45 hub-and-spoke spatial canvas with inline toggle switches, alert toast, peak capsule bars, and depth-fade integrations."),
    ("08-schedule-and-inbox", "08 · Operations Schedule", "Inbox", "dots", "60/40 coordinated 3-hue bento cards + count-badged Live Sync Inbox paired with calendar grid and hourly runbook timeline."),
    ("09-board-and-roadmap", "09 · Execution Board", "3 Views", "matte", "Live Cards / Board / Timeline switcher covering 4×2 uniform project cards, 4-lane Kanban, and horizontal Gantt roadmap."),
    ("10-faceted-directory", "10 · Faceted Directory", "Table", "blueprint", "Left faceted filter rail with live counts, sortable enterprise table, frosted ellipsis action menus, and slide-over drawer."),
]

TONE_MAP = {
    "violet": "var(--violet-text)",
    "cyan": "var(--cyan)",
    "emerald": "var(--emerald)",
    "gold": "var(--gold)",
    "crimson": "var(--crimson)",
    "muted": "var(--text-muted)",
    "primary": "var(--text-primary)",
}

_uid = 0


def next_uid(prefix: str) -> str:
    global _uid
    _uid += 1
    return f"{prefix}-{_uid}"


def tone(name: str, default: str = "cyan") -> str:
    return TONE_MAP.get(name, TONE_MAP[default])


def smooth_path(pts: list[tuple[float, float]]) -> str:
    if not pts:
        return ""
    if len(pts) == 1:
        return f"M {pts[0][0]:.1f} {pts[0][1]:.1f}"
    parts = [f"M {pts[0][0]:.1f} {pts[0][1]:.1f}"]
    for i in range(len(pts) - 1):
        p0 = pts[i - 1 if i > 0 else i]
        p1 = pts[i]
        p2 = pts[i + 1]
        p3 = pts[i + 2 if i + 2 < len(pts) else i + 1]
        cp1x = p1[0] + (p2[0] - p0[0]) / 6.0
        cp1y = p1[1] + (p2[1] - p0[1]) / 6.0
        cp2x = p2[0] - (p3[0] - p1[0]) / 6.0
        cp2y = p2[1] - (p3[1] - p1[1]) / 6.0
        parts.append(f"C {cp1x:.1f} {cp1y:.1f}, {cp2x:.1f} {cp2y:.1f}, {p2[0]:.1f} {p2[1]:.1f}")
    return " ".join(parts)


def render_svg_static(kind: str, cfg: dict) -> str:
    if kind == "dual-area":
        w, h = 680, 220
        pl, pr, pt, pb = 38, 16, 18, 28
        pw, ph = w - pl - pr, h - pt - pb
        curr = [float(x) for x in cfg.get("current", [])]
        prev = [float(x) for x in cfg.get("previous", [])]
        labels = cfg.get("labels", [])
        max_v = max(curr + prev + [1.0]) * 1.16
        c = tone(cfg.get("tone", "violet"), "violet")
        uid = next_uid("da")

        def to_pts(arr: list[float]) -> list[tuple[float, float]]:
            n = len(arr)
            return [
                (pl + (i / (n - 1) * pw if n > 1 else pw / 2), pt + ph - (v / max_v) * ph)
                for i, v in enumerate(arr)
            ]

        c_pts = to_pts(curr)
        p_pts = to_pts(prev)
        out = [
            f'<svg class="bgc-chart-svg" viewBox="0 0 {w} {h}" role="img">',
            f'<defs><linearGradient id="{uid}" x1="0" y1="0" x2="0" y2="1">'
            f'<stop offset="0%" stop-color="{c}" stop-opacity="0.32"/>'
            f'<stop offset="100%" stop-color="{c}" stop-opacity="0.01"/>'
            f"</linearGradient></defs>",
        ]
        for g in range(5):
            gy = pt + (ph / 4) * g
            tv = round(max_v - (max_v / 4) * g)
            out.append(f'<line x1="{pl}" y1="{gy:.1f}" x2="{w-pr}" y2="{gy:.1f}" stroke="var(--grid-line)" stroke-width="1"/>')
            out.append(f'<text x="{pl-8}" y="{gy+3:.1f}" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="var(--font-mono)">{tv}</text>')
        if p_pts:
            out.append(f'<path d="{smooth_path(p_pts)}" fill="none" stroke="var(--text-muted)" stroke-width="1.6" stroke-dasharray="3 4" opacity="0.8"/>')
        if c_pts:
            ld = smooth_path(c_pts)
            ad = f"{ld} L {c_pts[-1][0]:.1f} {pt+ph} L {c_pts[0][0]:.1f} {pt+ph} Z"
            out.append(f'<path d="{ad}" fill="url(#{uid})"/>')
            out.append(f'<path d="{ld}" fill="none" stroke="{c}" stroke-width="2.2"/>')
        for idx, lbl in enumerate(labels):
            if idx in (0, len(labels) - 1, len(labels) // 2):
                lx = pl + (idx / (len(labels) - 1) * pw if len(labels) > 1 else pw / 2)
                out.append(f'<text x="{lx:.1f}" y="{h-6}" text-anchor="middle" fill="var(--text-muted)" font-size="10" font-family="var(--font-mono)">{html.escape(str(lbl))}</text>')
        fi = cfg.get("focusIndex", len(c_pts) // 2)
        if 0 <= fi < len(c_pts):
            fx, fy = c_pts[fi]
            out.append(f'<line x1="{fx:.1f}" y1="{pt}" x2="{fx:.1f}" y2="{pt+ph}" stroke="{c}" stroke-width="1" opacity="0.65"/>')
            out.append(f'<circle cx="{fx:.1f}" cy="{fy:.1f}" r="4.5" fill="var(--bg-canvas)" stroke="{c}" stroke-width="2.2"/>')
            if fi < len(p_pts):
                out.append(f'<circle cx="{p_pts[fi][0]:.1f}" cy="{p_pts[fi][1]:.1f}" r="3.5" fill="var(--bg-canvas)" stroke="var(--text-secondary)" stroke-width="1.8"/>')
        out.append("</svg>")
        if 0 <= fi < len(curr):
            lbl = html.escape(str(labels[fi])) if fi < len(labels) else ""
            unit = html.escape(str(cfg.get("unit", "")))
            cv = curr[fi]
            pv = prev[fi] if fi < len(prev) else None
            diff_html = ""
            if pv:
                pct = ((cv - pv) / pv) * 100.0
                sign = "+" if pct >= 0 else ""
                cls = "bgc-text-emerald" if pct >= 0 else "bgc-text-crimson"
                diff_html = (
                    f'<div class="bgc-row-between mono-data"><span class="bgc-muted">{html.escape(cfg.get("previousLabel","Prior"))}</span>'
                    f'<span class="bgc-muted">{pv:g}{unit}</span></div>'
                    f'<div class="{cls} mono-data">{sign}{pct:.1f}% vs prior</div>'
                )
            out.append(
                '<div class="bgc-chart-tooltip is-visible">'
                f'<div class="bgc-h3">{html.escape(cfg.get("metricLabel","Total"))} · {lbl}</div>'
                f'<div class="bgc-row-between mono-data"><span class="bgc-secondary">{html.escape(cfg.get("currentLabel","Current"))}</span><strong>{cv:g}{unit}</strong></div>'
                f"{diff_html}</div>"
            )
        return "".join(out)

    if kind == "hatched-funnel":
        w, h = 960, 230
        pl, pr, pt, pb = 38, 16, 20, 32
        pw, ph = w - pl - pr, h - pt - pb
        stages = cfg.get("stages", [])
        c = tone(cfg.get("tone", "violet"), "violet")
        uid = next_uid("hf")
        out = [
            f'<svg class="bgc-chart-svg" viewBox="0 0 {w} {h}" role="img">',
            f'<defs><pattern id="{uid}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">'
            f'<rect width="7" height="7" fill="var(--violet-soft)"/>'
            f'<line x1="0" y1="0" x2="0" y2="7" stroke="{c}" stroke-width="2.4" opacity="0.72"/>'
            f"</pattern></defs>",
        ]
        for pct in (100, 75, 50, 25, 0):
            gy = pt + ph - (pct / 100.0) * ph
            out.append(f'<line x1="{pl}" y1="{gy:.1f}" x2="{w-pr}" y2="{gy:.1f}" stroke="var(--grid-line)" stroke-width="1"/>')
            out.append(f'<text x="{pl-8}" y="{gy+3:.1f}" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="var(--font-mono)">{pct}%</text>')
        slot_w = pw / max(len(stages), 1)
        bw = min(54.0, slot_w * 0.34)
        gap = 8.0
        for idx, st in enumerate(stages):
            cx = pl + slot_w * idx + slot_w / 2
            xp = cx - bw - gap / 2
            xc = cx + gap / 2
            tr = float(st.get("track", max(st["prev"], st["curr"])))
            hp = (float(st["prev"]) / 100.0) * ph
            hc = (float(st["curr"]) / 100.0) * ph
            ht = (tr / 100.0) * ph
            out.append(f'<rect x="{xp:.1f}" y="{pt+ph-ht:.1f}" width="{bw:.1f}" height="{ht:.1f}" rx="6" fill="var(--track-bg)"/>')
            out.append(f'<rect x="{xc:.1f}" y="{pt+ph-ht:.1f}" width="{bw:.1f}" height="{ht:.1f}" rx="6" fill="var(--track-bg)"/>')
            out.append(f'<rect x="{xp:.1f}" y="{pt+ph-hp:.1f}" width="{bw:.1f}" height="{hp:.1f}" rx="6" fill="url(#{uid})"/>')
            out.append(f'<rect x="{xc:.1f}" y="{pt+ph-hc:.1f}" width="{bw:.1f}" height="{hc:.1f}" rx="6" fill="{c}" opacity="0.88"/>')
            for bx, top_y, pv_t, cnt_t in (
                (xp, pt + ph - hp, f'{st["prev"]}%', st.get("prevCount", "")),
                (xc, pt + ph - hc, f'{st["curr"]}%', st.get("currCount", "")),
            ):
                py = max(pt + 2, min(pt + ph - 32, top_y - 12))
                out.append(f'<rect x="{bx+2:.1f}" y="{py:.1f}" width="{bw-4:.1f}" height="28" rx="5" fill="var(--tooltip-bg)" stroke="var(--border-card)" stroke-width="1"/>')
                out.append(f'<text x="{bx+bw/2:.1f}" y="{py+12:.1f}" text-anchor="middle" fill="var(--text-primary)" font-size="10" font-weight="600" font-family="var(--font-mono)">{pv_t}</text>')
                out.append(f'<text x="{bx+bw/2:.1f}" y="{py+23:.1f}" text-anchor="middle" fill="var(--text-muted)" font-size="9" font-family="var(--font-mono)">{html.escape(str(cnt_t))}</text>')
            out.append(f'<text x="{cx:.1f}" y="{h-8}" text-anchor="middle" fill="var(--text-secondary)" font-size="11">{html.escape(str(st["label"]))}</text>')
        out.append("</svg>")
        return "".join(out)

    if kind == "arc-gauge":
        val = float(cfg.get("value", 0))
        mx = float(cfg.get("max", 100))
        pct = max(0.0, min(1.0, val / mx))
        uid = next_uid("ag")
        s_c = tone(cfg.get("startTone", "cyan"))
        e_c = tone(cfg.get("endTone", cfg.get("tone", "violet")), "violet")
        cx, cy, r = 100, 100, 74
        arc_len = math.pi * r
        d = f"M {cx-r} {cy} A {r} {r} 0 0 1 {cx+r} {cy}"
        needle = ""
        if cfg.get("needle"):
            ang = math.pi + pct * math.pi
            nx = cx + math.cos(ang) * (r - 18)
            ny = cy + math.sin(ang) * (r - 18)
            needle = f'<line x1="{cx}" y1="{cy}" x2="{nx:.1f}" y2="{ny:.1f}" stroke="var(--text-primary)" stroke-width="2" stroke-linecap="round"/><circle cx="{cx}" cy="{cy}" r="4" fill="var(--text-primary)"/>'
        disp = html.escape(str(cfg.get("display", f"{val:g}")))
        sub = html.escape(str(cfg.get("sublabel", "")))
        return (
            f'<svg class="bgc-chart-svg" viewBox="0 0 200 124" role="img">'
            f'<defs><linearGradient id="{uid}" x1="0" y1="0" x2="1" y2="0">'
            f'<stop offset="0%" stop-color="{s_c}"/><stop offset="100%" stop-color="{e_c}"/></linearGradient></defs>'
            f'<path d="{d}" fill="none" stroke="var(--track-bg)" stroke-width="11" stroke-linecap="round"/>'
            f'<path d="{d}" fill="none" stroke="url(#{uid})" stroke-width="11" stroke-linecap="round" stroke-dasharray="{arc_len:.1f}" stroke-dashoffset="{arc_len*(1-pct):.1f}"/>'
            f"{needle}"
            f'<text x="{cx}" y="{cy-16}" text-anchor="middle" fill="var(--text-primary)" font-size="28" font-weight="600" font-family="var(--font-mono)">{disp}</text>'
            f'<text x="{cx}" y="{cy+6}" text-anchor="middle" fill="var(--text-muted)" font-size="11">{sub}</text>'
            f"</svg>"
        )

    if kind == "ring-gauge":
        val = float(cfg.get("value", 0))
        mx = float(cfg.get("max", 100))
        pct = max(0.0, min(1.0, val / mx))
        r = 34
        circ = 2 * math.pi * r
        c = tone(cfg.get("tone", "emerald"), "emerald")
        disp = html.escape(str(cfg.get("display", f"{val:g}%")))
        sub = html.escape(str(cfg.get("sublabel", "")))
        sub_el = f'<text x="46" y="61" text-anchor="middle" fill="var(--text-muted)" font-size="9" font-family="var(--font-mono)">{sub}</text>' if sub else ""
        return (
            f'<svg class="bgc-chart-svg" viewBox="0 0 92 92" role="img">'
            f'<circle cx="46" cy="46" r="{r}" fill="none" stroke="var(--track-bg)" stroke-width="7"/>'
            f'<circle cx="46" cy="46" r="{r}" fill="none" stroke="{c}" stroke-width="7" stroke-linecap="round" stroke-dasharray="{circ:.1f}" stroke-dashoffset="{circ*(1-pct):.1f}" transform="rotate(-90 46 46)"/>'
            f'<text x="46" y="48" text-anchor="middle" fill="var(--text-primary)" font-size="17" font-weight="600" font-family="var(--font-mono)">{disp}</text>'
            f"{sub_el}</svg>"
        )

    if kind == "diverging-bars":
        w, h = 360, 150
        pl, pr, pt, pb = 8, 8, 12, 22
        pw, ph = w - pl - pr, h - pt - pb
        mid_y = pt + ph / 2
        up = [float(x) for x in cfg.get("up", [])]
        down = [float(x) for x in cfg.get("down", [])]
        n = max(len(up), len(down), 1)
        mv = max(up + down + [1.0])
        uc = tone(cfg.get("upTone", "cyan"))
        dc = tone(cfg.get("downTone", "violet"), "violet")
        out = [f'<svg class="bgc-chart-svg" viewBox="0 0 {w} {h}" role="img">', f'<line x1="{pl}" y1="{mid_y:.1f}" x2="{w-pr}" y2="{mid_y:.1f}" stroke="var(--border-subtle)" stroke-width="1"/>']
        step = pw / n
        bw = max(4.0, step * 0.56)
        for i in range(n):
            x = pl + i * step + (step - bw) / 2
            uh = ((up[i] if i < len(up) else 0) / mv) * (ph / 2 - 4)
            dh = ((down[i] if i < len(down) else 0) / mv) * (ph / 2 - 4)
            out.append(f'<rect x="{x:.1f}" y="{mid_y-uh:.1f}" width="{bw:.1f}" height="{uh:.1f}" rx="2" fill="{uc}" opacity="0.88"/>')
            out.append(f'<rect x="{x:.1f}" y="{mid_y+1:.1f}" width="{bw:.1f}" height="{dh:.1f}" rx="2" fill="{dc}" opacity="0.82"/>')
        al = cfg.get("axisLabels", [])
        for idx, lbl in enumerate(al):
            lx = pl + (idx / (len(al) - 1) * pw if len(al) > 1 else pw / 2)
            out.append(f'<text x="{lx:.1f}" y="{h-4}" text-anchor="middle" fill="var(--text-muted)" font-size="9.5" font-family="var(--font-mono)">{html.escape(str(lbl))}</text>')
        out.append("</svg>")
        return "".join(out)

    if kind == "capsule-bars":
        w, h = 440, 180
        pl, pr, pt, pb = 34, 10, 18, 26
        pw, ph = w - pl - pr, h - pt - pb
        vals = [float(x) for x in cfg.get("values", [])]
        labels = cfg.get("labels", [])
        mv = max(vals + [1.0]) * 1.15
        peak = vals.index(max(vals)) if vals else -1
        c = tone(cfg.get("tone", "cyan"))
        pc = tone(cfg.get("peakTone", "emerald"), "emerald")
        out = [f'<svg class="bgc-chart-svg" viewBox="0 0 {w} {h}" role="img">']
        for g in range(4):
            gy = pt + (ph / 3) * g
            out.append(f'<line x1="{pl}" y1="{gy:.1f}" x2="{w-pr}" y2="{gy:.1f}" stroke="var(--grid-line)" stroke-width="1"/>')
            out.append(f'<text x="{pl-6}" y="{gy+3:.1f}" text-anchor="end" fill="var(--text-muted)" font-size="9.5" font-family="var(--font-mono)">{round(mv - (mv/3)*g)}</text>')
        step = pw / max(len(vals), 1)
        bw = min(20.0, step * 0.48)
        for idx, v in enumerate(vals):
            x = pl + idx * step + (step - bw) / 2
            bh = (v / mv) * ph
            is_p = idx == peak
            out.append(f'<rect x="{x:.1f}" y="{pt}" width="{bw:.1f}" height="{ph:.1f}" rx="{bw/2:.1f}" fill="var(--track-bg)"/>')
            out.append(f'<rect x="{x:.1f}" y="{pt+ph-bh:.1f}" width="{bw:.1f}" height="{bh:.1f}" rx="{bw/2:.1f}" fill="{pc if is_p else c}" opacity="{1 if is_p else 0.68}"/>')
            if idx < len(labels):
                out.append(f'<text x="{x+bw/2:.1f}" y="{h-6}" text-anchor="middle" fill="{"var(--text-primary)" if is_p else "var(--text-muted)"}" font-size="9.5" font-family="var(--font-mono)">{html.escape(str(labels[idx]))}</text>')
        out.append("</svg>")
        return "".join(out)

    if kind == "milestone-spline":
        w, h = 640, 210
        pl, pr, pt, pb = 38, 16, 24, 28
        pw, ph = w - pl - pr, h - pt - pb
        vals = [float(x) for x in cfg.get("values", [])]
        ghost = [float(x) for x in cfg.get("ghost", [])]
        labels = cfg.get("labels", [])
        mv = max(vals + ghost + [1.0]) * 1.15
        uid = next_uid("ms")

        def pts(arr: list[float]) -> list[tuple[float, float]]:
            n = len(arr)
            return [(pl + (i / (n - 1) * pw if n > 1 else pw / 2), pt + ph - (v / mv) * ph) for i, v in enumerate(arr)]

        cp = pts(vals)
        gp = pts(ghost)
        out = [
            f'<svg class="bgc-chart-svg" viewBox="0 0 {w} {h}" role="img">',
            f'<defs><linearGradient id="{uid}" x1="0" y1="0" x2="1" y2="0">'
            '<stop offset="0%" stop-color="var(--violet-text)"/><stop offset="55%" stop-color="var(--crimson)"/><stop offset="100%" stop-color="var(--gold)"/>'
            "</linearGradient></defs>",
        ]
        for g in range(4):
            gy = pt + (ph / 3) * g
            out.append(f'<line x1="{pl}" y1="{gy:.1f}" x2="{w-pr}" y2="{gy:.1f}" stroke="var(--grid-line)" stroke-width="1"/>')
            out.append(f'<text x="{pl-8}" y="{gy+3:.1f}" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="var(--font-mono)">{round(mv - (mv/3)*g)}</text>')
        if gp:
            out.append(f'<path d="{smooth_path(gp)}" fill="none" stroke="var(--text-muted)" stroke-width="1.4" opacity="0.35"/>')
        if cp:
            out.append(f'<path d="{smooth_path(cp)}" fill="none" stroke="url(#{uid})" stroke-width="2.8" stroke-linecap="round"/>')
        mi = cfg.get("milestoneIndex", len(cp) // 3)
        ml = cfg.get("milestoneLabel", "")
        if 0 <= mi < len(cp) and ml:
            mx, my = cp[mi]
            pw_pill = max(92, len(ml) * 7 + 16)
            out.append(f'<line x1="{mx:.1f}" y1="{pt+16}" x2="{mx:.1f}" y2="{pt+ph}" stroke="var(--gold)" stroke-width="1" stroke-dasharray="3 3" opacity="0.75"/>')
            out.append(f'<circle cx="{mx:.1f}" cy="{my:.1f}" r="4.5" fill="var(--bg-canvas)" stroke="var(--gold)" stroke-width="2"/>')
            out.append(f'<rect x="{mx-pw_pill/2:.1f}" y="4" width="{pw_pill}" height="22" rx="6" fill="var(--tooltip-bg)" stroke="var(--border-card)" stroke-width="1"/>')
            out.append(f'<text x="{mx:.1f}" y="18" text-anchor="middle" fill="var(--text-primary)" font-size="10" font-family="var(--font-mono)">{html.escape(ml)}</text>')
        for idx, lbl in enumerate(labels):
            lx = pl + (idx / (len(labels) - 1) * pw if len(labels) > 1 else pw / 2)
            out.append(f'<text x="{lx:.1f}" y="{h-6}" text-anchor="middle" fill="{"var(--text-primary)" if idx == mi else "var(--text-muted)"}" font-size="10" font-family="var(--font-mono)">{html.escape(str(lbl))}</text>')
        out.append("</svg>")
        return "".join(out)

    if kind == "sparkline":
        w, h = 136, 38
        vals = [float(x) for x in cfg.get("values", [10, 14, 12, 18, 16, 22])]
        mn, mx = min(vals), max(vals)
        sp = (mx - mn) or 1.0
        c = tone(cfg.get("tone", "cyan"))
        uid = next_uid("sp")
        pts = [(3 + (i / max(len(vals) - 1, 1)) * (w - 6), 5 + (1 - (v - mn) / sp) * (h - 10)) for i, v in enumerate(vals)]
        ld = smooth_path(pts)
        return (
            f'<svg class="bgc-chart-svg" viewBox="0 0 {w} {h}" role="img">'
            f'<defs><linearGradient id="{uid}" x1="0" y1="0" x2="0" y2="1">'
            f'<stop offset="0%" stop-color="{c}" stop-opacity="0.32"/><stop offset="100%" stop-color="{c}" stop-opacity="0"/></linearGradient></defs>'
            f'<path d="{ld} L {w-3} {h} L 3 {h} Z" fill="url(#{uid})"/>'
            f'<path d="{ld}" fill="none" stroke="{c}" stroke-width="1.8"/></svg>'
        )

    if kind == "segmented-bar":
        w = 480
        segs = cfg.get("segments", [])
        has_labels = any(bool(s.get("label")) for s in segs)
        h = 34 if has_labels else 16
        tot = sum(float(s.get("value", 0)) for s in segs) or 1.0
        gap = 4.0
        avail = w - gap * max(len(segs) - 1, 0)
        x = 0.0
        out = [f'<svg class="bgc-chart-svg" viewBox="0 0 {w} {h}" role="img">']
        for s in segs:
            sw = max(8.0, (float(s.get("value", 0)) / tot) * avail)
            out.append(f'<rect x="{x:.1f}" y="3" width="{sw:.1f}" height="9" rx="4.5" fill="{tone(s.get("tone","cyan"))}"/>')
            if has_labels and s.get("label") and sw > 42:
                out.append(f'<text x="{x+2:.1f}" y="27" fill="var(--text-secondary)" font-size="10" font-family="var(--font-mono)">{html.escape(str(s["label"]))}</text>')
            x += sw + gap
        out.append("</svg>")
        return "".join(out)

    if kind == "capacity-cells":
        count = int(cfg.get("cells", 10))
        filled = round((float(cfg.get("percent", 0)) / 100.0) * count)
        c = tone(cfg.get("tone", "emerald"), "emerald")
        gap = 5.0
        cw = (188.0 - gap * (count - 1)) / count
        out = [
            '<svg class="bgc-chart-svg" viewBox="0 0 220 52" role="img">',
            '<rect x="2" y="6" width="202" height="40" rx="8" fill="var(--surface-well)" stroke="var(--border-card)" stroke-width="1.2"/>',
            '<rect x="206" y="18" width="8" height="16" rx="3" fill="var(--border-hover)"/>',
        ]
        for i in range(count):
            act = i < filled
            out.append(f'<rect x="{9+i*(cw+gap):.1f}" y="13" width="{cw:.1f}" height="26" rx="3" fill="{c if act else "var(--track-bg)"}" opacity="{0.92 if act else 1}"/>')
        out.append("</svg>")
        return "".join(out)

    if kind == "radar":
        size, r = 210, 68
        cx = cy = size / 2
        axes = cfg.get("axes", [])
        n = max(len(axes), 3)
        out = [f'<svg class="bgc-chart-svg" viewBox="0 0 {size} {size}" role="img">']
        for sc in (0.33, 0.66, 1.0):
            out.append(f'<circle cx="{cx}" cy="{cy}" r="{r*sc:.1f}" fill="none" stroke="var(--grid-line)" stroke-width="1"/>')
        poly = []
        for idx, ax in enumerate(axes):
            ang = -math.pi / 2 + (idx / n) * math.pi * 2
            ox, oy = cx + math.cos(ang) * r, cy + math.sin(ang) * r
            out.append(f'<line x1="{cx}" y1="{cy}" x2="{ox:.1f}" y2="{oy:.1f}" stroke="var(--grid-line)" stroke-width="1"/>')
            lx, ly = cx + math.cos(ang) * (r + 18), cy + math.sin(ang) * (r + 14)
            out.append(f'<text x="{lx:.1f}" y="{ly:.1f}" text-anchor="middle" fill="var(--text-muted)" font-size="9.5" font-family="var(--font-mono)">{html.escape(str(ax["label"]))}</text>')
            vr = (max(0.0, min(100.0, float(ax.get("value", 0)))) / 100.0) * r
            poly.append(f"{cx+math.cos(ang)*vr:.1f},{cy+math.sin(ang)*vr:.1f}")
        out.append(f'<polygon points="{" ".join(poly)}" fill="var(--cyan-soft)" stroke="var(--cyan)" stroke-width="1.8"/>')
        out.append("</svg>")
        return "".join(out)

    return ""


CHART_TAG_RE = re.compile(
    r'(<div\b[^>]*\bdata-chart="([^"]+)"[^>]*\bdata-chart-config=\'([^\']+)\'[^>]*>)(</div>)',
    re.S,
)


def hydrate_static_charts(markup: str) -> str:
    def repl(match: re.Match[str]) -> str:
        open_tag, kind, raw_cfg, close_tag = match.groups()
        try:
            cfg = json.loads(html.unescape(raw_cfg))
        except json.JSONDecodeError:
            return match.group(0)
        return f"{open_tag}{render_svg_static(kind, cfg)}{close_tag}"

    return CHART_TAG_RE.sub(repl, markup)


def build_all() -> None:
    EX_DIR.mkdir(parents=True, exist_ok=True)
    tokens_css = (REF_DIR / "tokens-and-themes.css").read_text(encoding="utf-8")
    widgets_css = (REF_DIR / "widgets.css").read_text(encoding="utf-8")
    runtime_js = (REF_DIR / "black-glass-runtime.js").read_text(encoding="utf-8")
    combined_css = f"{tokens_css}\n\n{widgets_css}"

    studio_nav_items = []
    studio_panes = []

    for idx, (slug, title, tag, def_bg, desc) in enumerate(TEMPLATES):
        src_html = (TPL_DIR / f"{slug}.html").read_text(encoding="utf-8")
        hydrated = hydrate_static_charts(src_html)

        # Build standalone single-file preview in examples/<slug>.html
        style_block = f"\n  <style>\n{combined_css}\n  </style>"
        standalone = re.sub(
            r'\s*<link rel="stylesheet" href="\.\./references/tokens-and-themes\.css" />\s*'
            r'<link rel="stylesheet" href="\.\./references/widgets\.css" />\s*'
            r'<script defer src="\.\./references/black-glass-runtime\.js"></script>',
            lambda _m: style_block,
            hydrated,
        )
        standalone = standalone.replace("</body>", f"  <script>\n{runtime_js}\n  </script>\n</body>")
        (EX_DIR / f"{slug}.html").write_text(standalone, encoding="utf-8")

        # Extract inner <div id="app" ...>...</div> body for unified studio-preview.html
        body_match = re.search(r'<div id="app"[^>]*>(.*)</div>\s*</body>', hydrated, re.S)
        inner = body_match.group(1) if body_match else ""
        # Scope pane-specific IDs to avoid collisions in combined studio (keep unique topology IDs intact)
        inner = re.sub(r'id="(hub-|cmp-|asset-|wb-|fleet-|sw-|spoke-|board-|dir-|row-menu-)', rf'id="s{idx}-\1', inner)
        inner = re.sub(r'(data-menu-toggle|data-drawer-open|data-chart-target|data-day-chart|data-switch-label|data-switch-spoke|data-confirm-btn)="(hub-|cmp-|asset-|wb-|fleet-|sw-|spoke-|board-|dir-|row-menu-)', rf'\1="s{idx}-\2', inner)
        inner = re.sub(r'"(fleet-sp-[123])"', rf'"s{idx}-\1"', inner)

        active_cls = " is-active" if idx == 0 else ""
        hidden_cls = "" if idx == 0 else " bgc-hidden"
        studio_nav_items.append(
            f'<button type="button" class="gallery-card{active_cls}" data-studio-tpl="{slug}" '
            f'data-studio-title="{html.escape(title)}" data-studio-desc="{html.escape(desc)}" data-studio-bg="{def_bg}">'
            f'<div class="bgc-row-between"><strong class="bgc-h3">{html.escape(title)}</strong><span class="bgc-count">{html.escape(tag)}</span></div>'
            f'<span class="bgc-muted">{html.escape(desc[:56])}…</span></button>'
        )
        studio_panes.append(
            f'<div class="studio-pane bgc-app{hidden_cls}" data-studio-pane="{slug}" data-glass="dark" data-bg="{def_bg}">{inner}</div>'
        )

    studio_css = """
.studio-pane { position: relative; min-height: 100%; width: 100%; border-radius: 0; overflow: hidden; }
.studio-pane > .bgc-backdrop,
.studio-pane > .bgc-topo-svg { position: absolute; }
.gallery-frame-wrap.is-tablet .studio-pane {
  width: 980px;
  max-width: 100%;
  margin: 16px auto;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-card);
  box-shadow: var(--shadow-popover);
}
"""

    studio_js = """
(function () {
  'use strict';
  var st = { tpl: '01-product-hub', glass: 'dark', bg: 'topology-horizon', vp: 'desktop' };
  function sync() {
    var root = document.getElementById('studio-root');
    if (root) { root.setAttribute('data-glass', st.glass); root.setAttribute('data-bg', st.bg); }
    document.querySelectorAll('[data-studio-pane]').forEach(function (p) {
      var active = p.getAttribute('data-studio-pane') === st.tpl;
      p.classList.toggle('bgc-hidden', !active);
      p.setAttribute('data-glass', st.glass);
      p.setAttribute('data-bg', st.bg);
    });
    document.querySelectorAll('[data-studio-tpl]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-studio-tpl') === st.tpl);
    });
    document.querySelectorAll('[data-st-glass]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-st-glass') === st.glass);
    });
    document.querySelectorAll('[data-st-bg]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-st-bg') === st.bg);
    });
    document.querySelectorAll('[data-st-vp]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-st-vp') === st.vp);
    });
    var wrap = document.getElementById('studio-stage-wrap');
    if (wrap) wrap.classList.toggle('is-tablet', st.vp === 'tablet');
    var cmd = document.getElementById('studio-cmd');
    if (cmd) cmd.textContent = 'bash scripts/apply-template.sh ' + st.tpl + ' ./my-app --glass ' + st.glass + ' --bg ' + st.bg;
  }
  function copyTxt(btn, txt) {
    var orig = btn.textContent;
    function flash(msg) { btn.textContent = msg; window.setTimeout(function () { btn.textContent = orig; }, 1400); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { flash('Copied'); }, function () { flash('Copy from box'); });
    } else { flash('Copy from box'); }
  }
  document.addEventListener('click', function (e) {
    var copyCmd = e.target.closest('#studio-copy-cmd');
    if (copyCmd) {
      copyTxt(copyCmd, 'bash scripts/apply-template.sh ' + st.tpl + ' ./my-app --glass ' + st.glass + ' --bg ' + st.bg);
      return;
    }
    var copyPrompt = e.target.closest('#studio-copy-prompt');
    if (copyPrompt) {
      copyTxt(copyPrompt, 'Use the black-glass skill template ' + st.tpl + ' (' + st.glass + ' glass, ' + st.bg + ' backdrop, strict-CSP zero-CDN CSS) for this view.');
      return;
    }
    var tb = e.target.closest('[data-studio-tpl]');
    if (tb) {
      st.tpl = tb.getAttribute('data-studio-tpl');
      st.bg = tb.getAttribute('data-studio-bg') || st.bg;
      var tEl = document.getElementById('studio-title');
      var dEl = document.getElementById('studio-desc');
      if (tEl) tEl.textContent = tb.getAttribute('data-studio-title') || st.tpl;
      if (dEl) dEl.textContent = tb.getAttribute('data-studio-desc') || '';
      sync();
      return;
    }
    var gb = e.target.closest('[data-st-glass]');
    if (gb) { st.glass = gb.getAttribute('data-st-glass'); sync(); return; }
    var bb = e.target.closest('[data-st-bg]');
    if (bb) { st.bg = bb.getAttribute('data-st-bg'); sync(); return; }
    var vb = e.target.closest('[data-st-vp]');
    if (vb) { st.vp = vb.getAttribute('data-st-vp'); sync(); }
  });
  document.addEventListener('DOMContentLoaded', sync);
})();
"""

    studio_html = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Black Glass · All 10 Templates (Self-Contained Studio Preview)</title>
  <style>
{combined_css}
{studio_css}
  </style>
</head>
<body>
  <div id="studio-root" data-glass="dark" data-bg="topology-horizon" class="bgc-app gallery-shell">
    <header class="console-topbar gallery-bar">
      <div class="bgc-topbar-group">
        <span class="bgc-brand">BLACK GLASS STUDIO</span>
        <span class="bgc-count">Self-Contained Preview · 10 Templates</span>
      </div>
      <div class="bgc-topbar-group bgc-wrap">
        <div class="bgc-seg">
          <button type="button" class="bgc-seg-btn is-active" data-st-glass="dark">Black Glass</button>
          <button type="button" class="bgc-seg-btn" data-st-glass="light">White Glass</button>
        </div>
        <div class="bgc-seg">
          <button type="button" class="bgc-seg-btn is-active" data-st-bg="topology-horizon">Topology</button>
          <button type="button" class="bgc-seg-btn" data-st-bg="blueprint">Blueprint</button>
          <button type="button" class="bgc-seg-btn" data-st-bg="matte">Matte</button>
          <button type="button" class="bgc-seg-btn" data-st-bg="dots">Dots</button>
          <button type="button" class="bgc-seg-btn" data-st-bg="horizon">Horizon</button>
        </div>
        <div class="bgc-seg">
          <button type="button" class="bgc-seg-btn is-active" data-st-vp="desktop">Desktop</button>
          <button type="button" class="bgc-seg-btn" data-st-vp="tablet">Tablet</button>
        </div>
      </div>
    </header>
    <div class="gallery-body">
      <aside class="console-rail gallery-sidebar bgc-scroll">
        <span class="bgc-label">10 Templates</span>
        {"".join(studio_nav_items)}
      </aside>
      <section class="gallery-stage">
        <div class="console-topbar gallery-meta-strip">
          <div class="bgc-col">
            <strong id="studio-title" class="bgc-h3">01 · Product Hub</strong>
            <span id="studio-desc" class="bgc-muted">{html.escape(TEMPLATES[0][4])}</span>
          </div>
          <div class="bgc-row bgc-wrap">
            <code id="studio-cmd" class="gallery-cmd-box">bash scripts/apply-template.sh 01-product-hub ./my-app --glass dark --bg topology-horizon</code>
            <button type="button" id="studio-copy-cmd" class="bgc-btn bgc-btn-primary bgc-btn-sm">Copy Apply CLI</button>
            <button type="button" id="studio-copy-prompt" class="bgc-btn bgc-btn-sm">Copy Agent Prompt</button>
          </div>
        </div>
        <div id="studio-stage-wrap" class="gallery-frame-wrap bgc-scroll">
          {"".join(studio_panes)}
        </div>
      </section>
    </div>
  </div>
  <script>
{runtime_js}
{studio_js}
  </script>
</body>
</html>
"""
    (EX_DIR / "studio-preview.html").write_text(studio_html, encoding="utf-8")
    print(f"Built {len(TEMPLATES)} standalone previews + studio-preview.html in {EX_DIR}")


if __name__ == "__main__":
    build_all()
    sys.exit(0)
