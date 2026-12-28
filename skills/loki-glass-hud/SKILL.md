---
name: loki-glass-hud
description: >-
  Build film-grade, transparent 3D spatial optical glass HUD and FUI command-center
  web applications for any domain (infrastructure/cluster ops, AI agent cockpits,
  security/signing vaults, telemetry, robotics, finance, or SaaS admin). Ships a
  config-driven starter framework with 3 glass canopy styles (FUI Canopy, Hybrid,
  Liquid), 4 pluggable 3D stage plugins (Time Loom, Vision Lattice, Orbital,
  Ambient CSS), 6 switchable color themes + live hue engine, structural health rings,
  intentional per-node offshoots, interactive time-range scrubber, ⌘K entity search,
  slide-over glass inspector, right-click radial menu, and bottom-right settings gear.
---

# Loki Glass HUD — Universal Spatial FUI Skill

A streamlined, application-universal system for building **next-gen optical glass HUDs** that behave like real software — not decorative sci-fi screensavers and not generic rounded SaaS dashboards.

Synthesizes proven craft from `JarvisOS`, `impeccable`, `frontend-ui-engineer`, `ui-ux-pro-max`, `ochrelle-futuristic-hud`, `apple-liquid-glass-design`, `openclaw-jarvis-ui`, and `nerv-ui`.

## Progressive Disclosure Map (Load Only What You Need)

| Need | File |
|---|---|
| **Scaffold a new app fast (recommended starting point)** | [templates/spatial-hud-framework/README.md](templates/spatial-hud-framework/README.md) |
| **Map a new domain (config schema, REST/WS adapter, 3D mapping)** | [references/domain-adaptation-guide.md](references/domain-adaptation-guide.md) |
| **CSS design tokens, 6 color themes & 3 glass geometries** | [references/tokens-and-themes.css](references/tokens-and-themes.css) |
| **Live hue & preference switcher engine (JS)** | [references/theme-engine.js](references/theme-engine.js) |
| **3 integrated background recipes** | [references/integrated-backgrounds.md](references/integrated-backgrounds.md) |
| **Glass HUD component snippets** | [references/hud-components.md](references/hud-components.md) |
| **Incorrect / Correct rule cards (glass, motion, a11y)** | [references/rules.md](references/rules.md) |
| **Skill verification eval suite** | [evals/evals.json](evals/evals.json) |
| **Priority-ranked ship gate & provenance** | [references/quality-checklist.md](references/quality-checklist.md) |

---

## 1. Streamlined 5-Step Build Pipeline

Follow the strict translation pipeline **`Domain Contract → Tokens → 3D Stage → Canopy & Views → Batched Browser Verification`**:

1. **Map the Domain First (Zero Code Yet).**
   Define one declarative `hud.config.js` (see [references/domain-adaptation-guide.md](references/domain-adaptation-guide.md)):
   - `brand`: App name, subtitle, environment badge (`PROD · US-EAST`).
   - `routes[]`: 3–6 top-level views (`overview`, `table`, `ledger`, `grid`, or custom).
   - `entities[]`: The 3–5 primary tiers/clusters/nodes rendered in 3D, plus the full list for the `table` view (with real `series[]` for sparklines and `offshoots[]` for active incidents/jobs).
   - `globalActions[]`: 1–3 real domain actions for the bottom dock (omit if none apply).
   - Keep transport/data fetching strictly inside `HudDataAdapter` (Mock / REST / WebSocket / SSE) — never mix fetch logic into pure UI components.

2. **Choose the 4 Orthogonal Axes (All Runtime-Switchable via Settings Gear).**
   - **`data-hud-style`**: `fui` *(default — sculpted perimeter canopy bezel, 45° elbow connector traces, radial arc dials, 14-segment LED bars, dotted-matrix wave plot)* · `hybrid` *(restrained optical glass)* · `liquid` *(smooth rounded translucent glass)*.
   - **`data-hud-archetype`**: `temporal-loom` *(braided streams + structural health rings + intentional offshoots)* · `neural-lattice` *(Vision Fresnel crystal + synaptic web)* · `orbital-cluster` *(multi-orbit clusters)* · `ambient-css` *(zero-WebGL mobile/low-GPU fallback)*.
   - **`data-hud-theme`**: `gold` · `emerald` · `cyan` · `crimson` · `cobalt` · `frost` — plus arbitrary `0–360°` live hue override.
   - **`data-hud-bg`**: `canvas-live` · `mesh-grid` · `scene-depth`.

3. **Scaffold from `templates/spatial-hud-framework/` (or Integrate Tokens).**
   - For greenfield apps, copy `templates/spatial-hud-framework/` and replace `configs/*.config.js` with the target domain config.
   - For React / Next.js / Vue / Svelte / Tauri apps, import `core/hud-tokens.css`, mount `HudStage3D` behind the router shell, and bind `HudDataAdapter` to your store or WebSocket stream.

4. **Enforce Functional HUD Architecture (Every Pixel Earns Its Space).**
   - **Top Optical Instrument Rail:** Full-width indexed tabs (`01 OVERVIEW · 02 ...`) with active glowing underline + `SEARCH // CMD ⌘K` (searches routes *and* individual entities). Never use generic rounded SaaS pill navbars.
   - **Diegetic 3D Data Mapping (Never Decorative Screensavers):**
     - **Moving photons** = live activity / throughput (soft radial-glow sprites + additive blending, never flat square pixels).
     - **Structural 3D rings** = top 3–5 server nodes / clusters (multi-layer chassis flange + machined bezels + 4 rotating calipers + 24 radial ticks + health halo `ok/warn/alert`), pulled back (`z ≈ 11`) for calm breathing room.
     - **Diverging 3D offshoots** = intentional per-node offshoots (`entity.offshoots[]` or active `alert` threshold) anchored directly to their parent ring — never random decorative curves.
     - **Safe-zone callout fade:** Auto-fade 3D-projected callouts near left/right wing edges during 3D Fly-To zoom so labels never collide with panels.
   - **Real Instruments Only:** Replace any decorative sine waves, fake mouse `AZ/EL` coords, or static rulers with real **SVG throughput sparklines**, **live environment/adapter readouts**, **interactive Time-Range Scrubbers** (`-24H · -6H · -1H · -15M · LIVE` with `«` / `»` steppers), **Live Activity & Alerts streams**, and `"View all N →"` links when `entities.length > 4`.
   - **Unified Drill-Down & Power Navigation:**
     - **Slide-Over Glass Inspector Drawer** (from 3D rings, table rows, or cards; dims right wing on Overview).
     - **Persistent Bottom-Left Micro-HUD Strip** + clickable breadcrumbs across deep pages.
     - **Bottom-Right Settings Gear** → Pop-up Glass Settings Card (keeps appearance, `Glass / Solid` fallback, 3D stage mode, and opt-in Web Audio out of the main nav).
     - **Right-Click Radial Action Menu** on 3D rings (power-user accelerator; every action also exists in the Inspector).
     - **Keyboard shortcuts:** `1–N` routes, `[` / `]` step rings, `I` toggle Inspector, `0` reset 3D camera, `⌘K` Command Palette, `Esc` dismiss overlays.

5. **Run Batched Browser Verification & Priority Ship Gate.**
   - Inspect the live rendered app at desktop (`≥1280px`) and mobile (`390px`) in a single batched pass; fix every visual/layout/contrast finding before re-capturing.
   - Pass all Priority 1–4 gates in [references/quality-checklist.md](references/quality-checklist.md).

---

## 2. Hard Craft Floor (Non-Negotiable Bans)

- **No glass-on-glass:** Never nest `backdrop-filter` inside another blurred element; inner controls use translucent solid fills (`.hud-inner`).
- **No glow-dependent legibility:** Every text/background pair passes WCAG AA (`≥4.5:1` body/labels, `≥3:1` large/UI) with glow switched off.
- **No color-alone status:** Always pair `ok / warn / alert` hues with a text label or shape (`Nominal`, `Elevated`, `Alert`).
- **No fake sci-fi fluff:** No `LOADING...` filler, fake hex dumps, meaningless `AZ/EL` coordinates, or decorative sine waves standing in for real telemetry.
- **No cheap flat 3D wireframes:** Always layer additive core + soft aura sheaths, soft radial-glow sprites, depth fog (`FogExp2`), or Fresnel GLSL shaders.
- **Theme browser-default surfaces:** Style `::selection`, thin dark scrollbars (`scrollbar-width: thin`), `:focus-visible` rings, and `font-variant-numeric: tabular-nums`.
- **Complete states & accessibility:** Handle `loading`, `empty`, `stale`, `error`, and `disabled` states; honor `prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-contrast: more`, plus the in-app `data-glass="solid"` toggle (required for Safari). Name every icon, close, and swatch control with `aria-label`, and use `overflow-x: clip` (never `overflow-x: hidden`) on scrollable panels so sticky headers stay intact.
- **Explicit operating modes:** Default to **`build`** for greenfield HUDs; on an existing app, only restyle when asked to **`redesign`** (preserving all routes, forms, and handlers) or run a read-only **`audit`** without editing files.
- **Compositor-grade 60/120Hz smoothness:** Use frame-rate-independent exponential damping (`1 - Math.exp(-lambda * dt)` with `dt` clamped at `50ms`), position 3D-projected DOM callouts strictly via `transform: translate3d(...)` (never `style.left`/`style.top` in `rAF`), pre-allocate scratch vectors outside the render loop (zero per-frame GC), and pause `requestAnimationFrame` on `visibilitychange` (`hidden`).
- **Explicit z-index scale:** `0` 3D stage · `1` atmosphere · `2` canopy/callouts · `3` app shell · `15–25` docks/micro-HUD · `38–45` inspector/settings · `55–60` radial/command palette.
