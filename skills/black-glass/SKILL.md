---
name: black-glass
description: >-
  Build sleek, strict-CSP infrastructure consoles and operational web apps on a
  matte obsidian glass architecture with a matching White Transparent Glass
  counterpart. Ships 10 generic drop-in templates (3x2 Product Hub, Comparison
  Analytics with diagonal-hatched funnels, 12-column Droste Bento Telemetry
  Wall, Asset Command, Telemetry Workbench, Master-Detail Fleet, Spatial
  Control Stage, Operations Schedule with Live Sync Inbox, Execution Board
  Cards/Kanban/Gantt switcher, and Faceted Directory), an interactive
  point-and-click Template Studio gallery, a one-command apply scaffolder,
  5 selectable backdrops (Topology+Horizon, Blueprint, Matte, Dots, Horizon),
  Droste self-similar widget frames, and zero-CDN pure CSS + inline SVG charts
  ready for Rust Askama/HTMX or React/Vite apps.
---

# Black Glass — 10-Template Obsidian & White Glass UI System

A reusable, strict-CSP design system and **10-template library** for infrastructure consoles, analytics cockpits, fleet inspectors, approval workbenches, and operational tools that need **executive clarity without dashboard bloat or neon noise**.

## Progressive Disclosure Map

| Need | File |
|---|---|
| **Instant Single-File Click-To-Preview Studio (works inside IDE Preview)** | [examples/studio-preview.html](examples/studio-preview.html) |
| **Individual Single-File Previews (click any file in IDE Preview)** | `examples/01-product-hub.html` … `examples/10-faceted-directory.html` |
| **Strict-CSP Multi-File Studio Gallery (for HTTP server / static hosting)** | [templates/index.html](templates/index.html) |
| **One-Command Template Scaffolder (`--list`, `--selftest`)** | [scripts/apply-template.sh](scripts/apply-template.sh) |
| **Single-File Preview Compiler (rebuilds `examples/` from `templates/`)** | [scripts/build-previews.py](scripts/build-previews.py) |
| **Core Black/White Glass tokens, 3-step depth, 5 backdrops, light-spill** | [references/tokens-and-themes.css](references/tokens-and-themes.css) |
| **Droste self-similar frames, Bento, Kanban/Gantt, Spatial & Chart CSS** | [references/widgets.css](references/widgets.css) |
| **Strict-CSP zero-dep SVG chart engine, 3D tilt, drawers & `⌘K` palette** | [references/black-glass-runtime.js](references/black-glass-runtime.js) |
| **Classic landing alias (strict-CSP synced mirror of `01`)** | [templates/console-starter.html](templates/console-starter.html) |

---

## 1. Point-and-Click Template Picker (10 Generic Layouts)

Open [templates/index.html](templates/index.html) in a browser to preview all 10 templates, flip **Black Glass / White Glass** and all **5 Backdrops** live, toggle Desktop/Tablet width, and copy the apply command or agent prompt in one click.

| ID | File | Layout Shape & Signature Widgets | Use When Building |
|---|---|---|---|
| **01** | [01-product-hub.html](templates/01-product-hub.html) | Zero-left-pane 3-band front door: 5-card top strip → 3×2 machined 3D frosted squares → 3 live signal cards + scrollable activity table + concentric topology view + top-right user menu | Multi-module platform front door (CMDB, DNS, DHCP, Identity, Mail, Incidents) |
| **02** | [02-comparison-analytics.html](templates/02-comparison-analytics.html) | Slim icon rail + 70/30 dual-period spline (solid current vs. dotted baseline + crosshair glass tooltip) & 3 stacked delta cards + full-width **diagonal-hatched vs. solid comparison funnel** | Traffic/query comparisons, search hit-rate trends, conversion or ingest pipelines |
| **03** | [03-obsidian-bento-wall.html](templates/03-obsidian-bento-wall.html) | 12-column interlocking Droste bento wall: semicircle arc gauge, horizontal segmented allocation bar, diverging `+/-` bars, popover histogram, `1d/30d/90d` strip, live pulse bars | Executive health wall, storage/capacity posture, or real-time network overview |
| **04** | [04-asset-command.html](templates/04-asset-command.html) | Edge-notched nav rail + hero balance/quota header + compact action cards beside a **dashed `View All` slot** + milestone-pinned spline (`1D/1W/1M/1Y`) + day-strip flow wave & pinned Entity Detail Spec Card | Vault/key quota console, signing approvals, billing/usage balances |
| **05** | [05-telemetry-workbench.html](templates/05-telemetry-workbench.html) | Slim tool rail + modular gauge canvas (tachometer needle arc, segmented UPS/battery capacity cells, host spec card, thermal history) + collapsible right **Object Browser & Property Inspector** | Bare-metal host telemetry, hypervisor/ZFS/UPS monitoring, sensor tuning |
| **06** | [06-master-detail-fleet.html](templates/06-master-detail-fleet.html) | Searchable left entity list syncing a selected-node hero (status, specs, 3 sparklines) over a spatial zone map with floating Droste pins + right workload radar & tier bars | Multi-site node explorer, rack/VLAN inspector, edge fleet management |
| **07** | [07-spatial-control-stage.html](templates/07-spatial-control-stage.html) | 55/45 interactive hub-and-spoke spatial stage (pinned callout cards, live toggle switches, corner alert toast) + peak-highlighted capsule bar chart & depth-fading **Connected Bridges** stack | Interactive room/rack/service topology with direct toggles and connector health |
| **08** | [08-schedule-and-inbox.html](templates/08-schedule-and-inbox.html) | 60/40 coordinated 3-hue bento cards + count-badged **Live Sync Inbox** (`All / Crew / System`) paired with monthly calendar grid & hourly runbook timeline | Maintenance windows, backup/cron calendars, live deploy & handoff feeds |
| **09** | [09-board-and-roadmap.html](templates/09-board-and-roadmap.html) | Live **`Cards \| Board \| Timeline`** view switcher + count-badged status tabs (`All / Active / Review / Done`) covering 4×2 uniform project cards, 4-lane Kanban, and horizontal Gantt roadmap | Crew task queues, incident triage boards, patching or rollout tracking |
| **10** | [10-faceted-directory.html](templates/10-faceted-directory.html) | Left faceted filter sidebar (scope, role, auth posture with counts + `+ New Group`) + sortable enterprise table with frosted `···` row menus & slide-over detail/type-to-confirm drawer | Identity user/passkey directories, policy catalogs, inventory lists, card browsers |

---

## 2. Core Architectural & Visual Grammar

1. **Droste Self-Similarity (Recursive Scale Grammar):**
   - Repeat the same hairline architectural language from outer viewport → glass panel → nested micro-frame (`.bgc-droste-frame`, `.bgc-droste-head`, `.bgc-droste-stack`, `.bgc-droste-bridge`).
   - **No Glass-on-Glass Mud:** Never nest `backdrop-filter` blur inside another blurred container. Achieve recursive depth with stepped tonal surfaces (`--surface-base` → `--surface-panel` → `--surface-well`), hairline borders, subtle receding stacked lips, and top specular edges.
2. **3-Step Obsidian & White Glass Depth + Directional Light-Spill:**
   - Use `--surface-base`, `--surface-panel`, `--surface-well`, and `--surface-elevated` consistently across both dark and light modes.
   - Use `.glass-lit-amber`, `.glass-lit-ice`, `.glass-lit-violet`, or `.glass-lit-emerald` sparingly on focal cards to cast a razor-thin top-edge specular light beam without loud neon button glows.
3. **Topic Isolation & Clean Workspace Cadence:**
   - Landing front doors (`01-product-hub`) use zero left rail; inner workspaces reveal a topic-isolated rail with parallel **1-word subjects** (`Physical / Virtual / Network`). Keep personal account controls (`Profile`, `Passkeys`, `Sessions`, `Tokens`, `Appearance`, `Sign Out`) inside the top-right user dropdown.
   - Standardize breadcrumbs to `Org (<Site>) > Topic (Subject)`.
4. **Surgical Plain Copy & Strict-CSP Hygiene:**
   - **No `Thing & Thing` Titles:** Use crisp single nouns (`DNS`, `DHCP`, `Activity`, `Timeline`, `Schedule`, `Directory`).
   - **Zero Inline Code/Styles & Zero CDNs:** Every template ships with zero external `<script>`/`<link>` tags, zero `<style>`, zero `style="..."`, zero `onclick="..."`, zero inline `<script>` bodies, and zero `innerHTML`. Pass chart data declaratively via `data-chart="..."` + `data-chart-config='...'`.
   - **Empty by Default:** Fresh production installs render calm empty states (`0` counts)—sample data belongs strictly in `--demo` or preview templates.

---

## 3. Two Glass Surfaces & Five Clean Backdrops

Toggle orthogonally on `#app` (or `<html>`) via `data-glass` and `data-bg`, or press **`⌘K` / `Ctrl+K`** inside any template to switch live:

| Attribute | Values | Notes |
|---|---|---|
| `data-glass` | `dark` *(default)* · `light` | `dark` = matte obsidian (`#050507` canvas, zinc ink). `light` = inverted White Transparent Glass (`#F4F4F5` canvas, `#09090B` ink). |
| `data-bg` | `topology-horizon` *(default)* · `blueprint` · `matte` · `dots` · `horizon` · `topology` | `blueprint` adds precision architectural gridlines with zenith glow; configure inside `Settings → Appearance`. |

---

## 4. Declarative Strict-CSP SVG Charts & Runtime Primitives

Attach `data-chart="<kind>"` and `data-chart-config='{...}'` to any container; [black-glass-runtime.js](references/black-glass-runtime.js) renders accessible inline SVG using `document.createElementNS` (zero `innerHTML`):

- `dual-area` — solid current spline + dotted baseline + interactive crosshair & dual-value glass tooltip
- `hatched-funnel` — paired diagonal-hatched vs. solid stage bars inside ghost capacity tracks with waterline pill badges
- `arc-gauge` — semicircle arc or needle tachometer (`"needle": true`)
- `ring-gauge` — circular compliance/score ring
- `diverging-bars` — bidirectional positive-up / negative-down bars from a center zero rule
- `capsule-bars` — vertical rounded bars with automatic peak-column highlight
- `milestone-spline` — multi-stop gradient spline with faint ghost baseline and vertical pinned milestone tag
- `sparkline` — compact inline metric trend curve
- `segmented-bar` — horizontal proportional allocation bar
- `capacity-cells` — segmented hardware/UPS block meter
- `radar` — multi-axis distribution polygon

---

## 5. Quick Adoption

```bash
# List available template IDs
bash scripts/apply-template.sh --list

# Apply one template into a target folder (rewrites asset paths & sets defaults)
bash scripts/apply-template.sh 02-comparison-analytics ./my-console --glass dark --bg blueprint

# Apply the full 10-template interactive studio into a local preview folder
bash scripts/apply-template.sh all ./preview-studio --glass dark --bg topology-horizon

# Verify scaffolder self-test
bash scripts/apply-template.sh --selftest
```

- **Rust `Askama + HTMX + SSE` (Strict CSP `script-src 'self'; style-src 'self'`):** Copy `references/tokens-and-themes.css`, `references/widgets.css`, and `references/black-glass-runtime.js` into `static/`, then bind server JSON into `data-chart-config="{{ chart_json }}"`.
- **React / Vite:** Import `tokens-and-themes.css` and `widgets.css` in `src/index.css` and preserve the `.hud-module`, `.brk`, `.bgc-droste-frame`, and `data-glass`/`data-bg` root contracts.
