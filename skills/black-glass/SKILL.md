---
name: black-glass
description: >-
  Build, redesign, or audit sleek, strict-CSP infrastructure consoles and
  operational web apps on a matte obsidian glass architecture with a matching
  White Transparent Glass counterpart. Ships 10 generic drop-in templates
  (3x2 Product Hub, Comparison Analytics with diagonal-hatched funnels,
  12-column Droste Bento Telemetry Wall, Asset Command, Telemetry Workbench,
  Master-Detail Fleet, Spatial Control Stage, Operations Schedule with Live
  Sync Inbox, Execution Board Cards/Kanban/Gantt switcher, and Faceted
  Directory), an interactive point-and-click Template Studio gallery, a
  one-command apply scaffolder, a deterministic craft linter with redesign
  wiring safety, Incorrect/Correct rule cards, 5 selectable backdrops
  (Topology+Horizon, Blueprint, Matte, Dots, Horizon), optical accessibility
  fallbacks (prefers-reduced-transparency & prefers-contrast), and zero-CDN
  pure CSS + inline SVG charts ready for Rust Askama/HTMX or React/Vite apps.
---

# Black Glass — 10-Template Obsidian & White Glass UI System

A reusable, strict-CSP design system, **10-template library**, and mechanical craft gate for infrastructure consoles, analytics cockpits, fleet inspectors, approval workbenches, and operational tools that need **executive clarity without dashboard bloat or neon noise**.

## Progressive Disclosure Map

| Need | File |
|---|---|
| **Instant Single-File Click-To-Preview Studio (works inside IDE Preview)** | [examples/studio-preview.html](examples/studio-preview.html) |
| **Individual Single-File Previews (click any file in IDE Preview)** | `examples/01-product-hub.html` … `examples/10-faceted-directory.html` |
| **Strict-CSP Multi-File Studio Gallery (for HTTP server / static hosting)** | [templates/index.html](templates/index.html) |
| **One-Command Template Scaffolder (`--list`, `--selftest`)** | [scripts/apply-template.sh](scripts/apply-template.sh) |
| **Craft Linter & Redesign Wiring Guard (`--strict-csp`, `--check-wiring`, `--selftest`)** | [scripts/black-glass-lint.py](scripts/black-glass-lint.py) |
| **Single-File Preview Compiler (rebuilds `examples/` from `templates/`)** | [scripts/build-previews.py](scripts/build-previews.py) |
| **Incorrect / Correct Rule Cards (fast guardrail reference)** | [references/rules.md](references/rules.md) |
| **Skill Verification Eval Suite** | [evals/evals.json](evals/evals.json) |
| **Core Black/White Glass tokens, optics, 5 backdrops, accessibility fallbacks** | [references/tokens-and-themes.css](references/tokens-and-themes.css) |
| **Droste self-similar frames, Bento, Kanban/Gantt, Spatial & Chart CSS** | [references/widgets.css](references/widgets.css) |
| **Strict-CSP zero-dep SVG chart engine, 3D tilt, drawers & `⌘K` palette** | [references/black-glass-runtime.js](references/black-glass-runtime.js) |

---

## 1. Explicit Operating Modes (`build` · `redesign` · `audit`)

Never restyle an existing codebase unprompted. Pick the mode that matches the user's request:

1. **`build` (Default — Greenfield Screens & Apps):**
   - Pick the closest page shape from the **10-Template Picker** below, scaffold with `scripts/apply-template.sh`, customize domain copy/data, and finish by running `python3 scripts/black-glass-lint.py <target> --strict-csp` until `FLOOR=0`.
2. **`redesign <target>` (Non-Destructive Reskin of an Existing App):**
   - Preserve every route, `<form action>`, `<input name>`, button action, and `hx-*` / event hook.
   - **Mandatory Safety Flow:**
     1. Snapshot existing wiring first: `python3 scripts/black-glass-lint.py --snapshot-before <target> --out /tmp/bg-before.json`
     2. Apply Black Glass tokens, layout, and Droste micro-frames without dropping functional controls or faking backend states.
     3. Verify zero wiring loss + clean craft: `python3 scripts/black-glass-lint.py --check-wiring /tmp/bg-before.json <target>` and `python3 scripts/black-glass-lint.py <target> --strict-csp`.
3. **`audit <target>` (Read-Only Diagnostic Review):**
   - Do **not** edit files. Run `python3 scripts/black-glass-lint.py <target> --strict-csp` and report `FLOOR`, `REFLEX`, and `FINISH` findings with exact `path:line` fixes.

---

## 2. Point-and-Click Template Picker (10 Generic Layouts)

Open [examples/studio-preview.html](examples/studio-preview.html) directly in the IDE `Preview` tab (or serve [templates/index.html](templates/index.html)) to click through all 10 templates, flip **Black Glass / White Glass** and all **5 Backdrops** live, toggle Desktop/Tablet width, and copy the apply command or agent prompt.

| ID | File | Layout Shape & Signature Widgets | Use When Building |
|---|---|---|---|
| **01** | [01-product-hub.html](templates/01-product-hub.html) | Zero-left-pane 3-band front door: 5-card top strip → 3×2 machined 3D frosted squares → 3 live signal cards + scrollable activity table + concentric topology view + top-right user menu | Multi-module platform front door (CMDB, DNS, DHCP, Identity, Mail, Incidents) |
| **02** | [02-comparison-analytics.html](templates/02-comparison-analytics.html) | Slim icon rail + 70/30 dual-period spline (solid current vs. dotted baseline + crosshair glass tooltip) & 3 stacked delta cards + full-width **diagonal-hatched vs. solid comparison funnel** | Traffic/query comparisons, search hit-rate trends, conversion or ingest pipelines |
| **03** | [03-obsidian-bento-wall.html](templates/03-obsidian-bento-wall.html) | 12-column interlocking Droste bento wall: semicircle arc gauge, horizontal segmented allocation bar, diverging `+/-` bars, popover histogram, `1d/30d/90d` strip, live pulse bars, clickable `⤢` focus modal | Executive health wall, storage/capacity posture, or real-time network overview |
| **04** | [04-asset-command.html](templates/04-asset-command.html) | Edge-notched nav rail + hero balance/quota header + compact action cards beside a **dashed `View All` slot** + milestone-pinned spline (`1D/1W/1M/1Y`) + clickable day-strip flow wave & pinned Entity Detail Spec Card | Vault/key quota console, signing approvals, billing/usage balances |
| **05** | [05-telemetry-workbench.html](templates/05-telemetry-workbench.html) | Slim tool rail + modular gauge canvas (tachometer needle arc, segmented UPS/battery capacity cells, host spec card, thermal history) + collapsible right **Object Browser & Property Inspector** | Bare-metal host telemetry, hypervisor/ZFS/UPS monitoring, sensor tuning |
| **06** | [06-master-detail-fleet.html](templates/06-master-detail-fleet.html) | Searchable left entity list syncing a selected-node hero (live tone pill + 3 sparklines) over clickable spatial zone map pins + right workload radar & tier bars | Multi-site node explorer, rack/VLAN inspector, edge fleet management |
| **07** | [07-spatial-control-stage.html](templates/07-spatial-control-stage.html) | 55/45 interactive hub-and-spoke spatial stage (clear optical callout cards, live toggle switches linked to radial spoke lines, corner alert toast) + peak-highlighted capsule bar chart & depth-fading **Connected Bridges** stack | Interactive room/rack/service topology with direct toggles and connector health |
| **08** | [08-schedule-and-inbox.html](templates/08-schedule-and-inbox.html) | 60/40 coordinated 3-hue bento cards (with Droste **Orbital Crew Ring**) + count-badged **Live Sync Inbox** (`All / Crew / System`) paired with clickable calendar grid & hourly runbook timeline | Maintenance windows, backup/cron calendars, live deploy & handoff feeds |
| **09** | [09-board-and-roadmap.html](templates/09-board-and-roadmap.html) | Live **`Cards \| Board \| Timeline`** view switcher + count-badged status tabs (`All / Active / Review / Done`) covering 4×2 uniform project cards, movable 4-lane Kanban, and horizontal Gantt roadmap | Crew task queues, incident triage boards, patching or rollout tracking |
| **10** | [10-faceted-directory.html](templates/10-faceted-directory.html) | Left faceted filter sidebar (scope, role, auth posture + Droste illuminated `⌘K` keycap card) + sortable enterprise table with frosted `···` row menus & slide-over detail/type-to-confirm drawer | Identity user/passkey directories, policy catalogs, inventory lists, card browsers |

---

## 3. Non-Waivable Craft Floor & Visual Grammar

See [references/rules.md](references/rules.md) for `Incorrect / Correct` code pairs.

1. **Droste Self-Similarity Without Double-Blur Mud (`BG-05`):**
   - Repeat hairline architecture from viewport → glass panel → nested micro-frame (`.bgc-droste-frame`, `.bgc-droste-head`, `.bgc-droste-stack`, `.bgc-droste-bridge`).
   - Never stack `backdrop-filter` inside another blurred container; nested wells use stepped tonal surfaces (`--surface-base` → `--surface-panel` → `--surface-well`).
2. **Optical Glass Tokens, Clear vs. Regular Density & Accessibility (`BG-04`, `BG-06`):**
   - Tune optics via `--glass-blur`, `--glass-blur-card`, `--glass-blur-heavy`, `--glass-saturate`, and `--glass-clear-bg` — never hardcode literal hex colors or blur overrides past `:root`.
   - Use **regular** glass (`.bgc-card`, `.console-strip`) over busy text/tables and **clear** glass (`.bgc-glass-clear`) for floating pins over spatial maps/topologies.
   - Built-in OS fallbacks automatically turn glass solid opaque under `prefers-reduced-transparency: reduce` and `prefers-contrast: more`, disable motion under `prefers-reduced-motion: reduce`, and follow `prefers-color-scheme: light` when `data-glass` is unset.
   - Opt in to native progressive squircle geometry with `data-corners="squircle"` (zero `clip-path` hacks) or disable tactile `:active` press scale with `data-press="none"`.
3. **Zero-Shift Interaction States & Consistent Control Heights (`BG-01`, `BG-02`):**
   - Controls share one height ladder: `--ctrl-h-sm` (`28px`), `--ctrl-h-md` (`32px`), `--ctrl-h-lg` (`40px`), and cover all 8 states (`default`, `hover`, `:focus-visible`, `:active`, `:disabled`, `.is-loading`, `.is-error`, `.is-success`).
   - Reserve transparent outlines at rest so `:focus-visible` pops instantly without changing `border-width`.
   - Always use `overflow-x: clip` (never `overflow-x: hidden`, never `100vw`) and never animate layout properties (`width`, `height`, `top`, `left`) or write `transition: all`.
4. **Surgical Copy, Data-Viz Form First & Strict-CSP (`BG-03`, `BG-11`):**
   - **No `Thing & Thing` Titles:** Use single nouns (`DNS`, `DHCP`, `Activity`, `Timeline`, `Schedule`, `Directory`).
   - **Data-Viz Form First:** 1 value → stat tile; 2–5 values → horizontal/capsule bars; time series → spline/sparkline with **one** focal accent series and **zero** dual Y-axes; >7 categories → sortable table.
   - **Zero Inline Code/Styles & Zero CDNs:** Production `templates/` carry zero external `<script>`/`<link>`, zero `<style>`, zero `style=`/`onclick=`, and zero `innerHTML`. Fresh production installs start empty (`0` counts); sample data is strictly `--demo` or preview-only.

---

## 4. Two Glass Surfaces & Five Clean Backdrops

Toggle orthogonally via `data-glass` and `data-bg` on `#app` (or press **`⌘K` / `Ctrl+K`** inside any template):

| Attribute | Values | Notes |
|---|---|---|
| `data-glass` | `dark` *(default)* · `light` *(or omit for OS auto-mode)* | `dark` = matte obsidian (`#050507` canvas, zinc ink). `light` = inverted White Transparent Glass (`#F4F4F5` canvas, `#09090B` ink). |
| `data-bg` | `topology-horizon` *(default)* · `blueprint` · `matte` · `dots` · `horizon` · `topology` | `blueprint` renders architectural gridlines + crosshair ticks; configure inside `Settings → Appearance`. |

---

## 5. Declarative Strict-CSP SVG Charts

Attach `data-chart="<kind>"` and `data-chart-config='{...}'` to any container; [black-glass-runtime.js](references/black-glass-runtime.js) renders accessible inline SVG using `document.createElementNS` (zero `innerHTML`):

- `dual-area` · `hatched-funnel` · `arc-gauge` *(optional `"needle": true`)* · `ring-gauge` · `diverging-bars` · `capsule-bars` · `milestone-spline` · `sparkline` · `segmented-bar` · `capacity-cells` · `radar`

---

## 6. Quick Adoption & Verification

```bash
# 1. List and scaffold a template (rewrites asset paths & sets glass/backdrop defaults)
bash scripts/apply-template.sh --list
bash scripts/apply-template.sh 02-comparison-analytics ./my-console --glass dark --bg blueprint

# 2. Run the craft linter + strict-CSP gate before handing back
python3 scripts/black-glass-lint.py ./my-console --strict-csp

# 3. Verify all built-in skill self-tests
bash scripts/apply-template.sh --selftest
python3 scripts/black-glass-lint.py --selftest
```

- **Rust `Askama + HTMX + SSE` (Strict CSP `script-src 'self'; style-src 'self'`):** Copy `references/tokens-and-themes.css`, `references/widgets.css`, and `references/black-glass-runtime.js` into `static/`, then bind server JSON into `data-chart-config="{{ chart_json }}"`.
- **React / Vite:** Import `tokens-and-themes.css` and `widgets.css` in `src/index.css` and preserve `.hud-module`, `.brk`, `.bgc-droste-frame`, and `data-glass`/`data-bg` root contracts.
