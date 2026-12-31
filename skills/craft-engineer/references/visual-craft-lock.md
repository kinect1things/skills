# Visual & Spatial Craft Lock (Protected Surface Invariant)

Generic architecture and code-quality skills frequently destroy bespoke UI craft. When an agent hunts for "duplication", "complex components", or "inconsistent styles", it defaults to generic flat Tailwind/SaaS primitives—turning film-grade 3D optical glass, beveled consoles, and spatial stages into rigid, flat boxes.

**This lock is active in every mode (`deepen`, `quality`, `fix`, `security`, `orchestrate`, `benchmark`, `ship`).**

---

## 1. Protected Surfaces (Do Not Flatten or Simplify)

Before touching any file in a repository that has a frontend or UI, inventory and lock the following surfaces:

1. **Glass & Optical Depth Tokens:**
   - CSS custom properties controlling glass opacity, `backdrop-filter`, rim highlights, top/bottom physical bevels, luminous hairline dividers, inner shadows, and ambient glow.
   - Root theme/mode contracts (`data-glass`, `data-bg`, `data-hud-style`, `data-hud-archetype`, `data-hud-theme`, custom hue variables).
2. **Spatial Geometry & Stacking Strata:**
   - Explicit `z-index` layering scales (3D stage → atmosphere → canopy/callouts → app shell → docks → inspector/overlays → command palette).
   - 3D perspective tilt (`transform: perspective(...) rotateX/Y`), cursor-tracking sheen, sculpted bezels, corner registration brackets (`.brk`), and chamfered/45° connector geometry.
   - The **no-glass-on-glass** invariant (never nesting `backdrop-filter` inside another blurred container, or removing the intentional `.hud-inner` translucent solid layer).
3. **3D Stages, Canvas & Shaders:**
   - Three.js / WebGL / HTML5 Canvas scenes, GLSL Fresnel shaders, additive blending, radial-glow sprites, depth fog (`FogExp2`), concentric topology rings, seen-traffic sprites, and fly-to camera rigs.
4. **Diegetic & Functional Instruments:**
   - Custom SVG sparklines, radial arc dials, circular SLA gauges, LED segment bars, interactive time-range scrubbers, slide-over glass inspectors, and right-click radial menus.
5. **Strict-CSP & Zero-CDN Constraints:**
   - Never introduce inline `style="..."` attributes or external CDN `<script>`/`<link>` tags into strict-CSP apps (e.g., server-rendered or air-gapped consoles).

---

## 2. Allowed vs. Forbidden Refactors on UI Files

| Action | Status | Why |
|---|---|---|
| Extract data fetching, WebSocket/SSE adapters, or state reducers out of UI views into a clean adapter module | **ALLOWED** | Deepens architecture without altering pixels, DOM structure, or CSS cascade. |
| Collapse duplicate API serialization, validation, or routing boilerplate behind UI endpoints | **ALLOWED** | High-leverage backend/seam deepening with zero visual regression risk. |
| Replace bespoke glass/3D components with generic flat cards, default border boxes, or off-the-shelf UI kit wrappers | **FORBIDDEN** | Destroys intentional spatial depth and aesthetic identity. |
| Rewrite custom CSS tokens or hand-tuned shadows/bevels into generic utility classes "for consistency" | **FORBIDDEN** | Causes silent flattening, broken `backdrop-filter` contexts, and contrast regressions. |
| Split a tightly coupled CSS/DOM visual unit across multiple wrapper `<div>`s | **FORBIDDEN** | Extra wrappers frequently break `position: sticky`, `flex-1 min-h-0`, `overflow`, `perspective`, and `backdrop-filter` compositing. |
| Delete "unused" visual CSS classes or keyframes without verifying dynamic JS/HTMX/template class toggles | **FORBIDDEN** | Runtime theme switches (`data-bg`, `data-glass`), hover tilts, and alert cascades often toggle classes dynamically. |

---

## 3. Refactoring Rule: Seam-Only UI Touches

When a hotspot includes frontend/UI code:
1. **Refactor the seam, not the skin.** Move data shaping, polling, error normalization, and transport logic into a clean headless module (`*Adapter`, `*Store`, `*Client`), leaving the component's rendered DOM hierarchy, class names, CSS tokens, and shader/canvas math intact.
2. **Never "clean up" aesthetics as a side effect.** If you notice a real visual defect (e.g., broken contrast, overlapping labels, overflow clipping), report it as a separate finding—do not silently restyle the page during an architecture or bug-fix pass.
3. **Visual & Wiring Parity Check (Mandatory if any UI/CSS/template file changed):**
   - Before refactoring any UI/template seam, snapshot existing interactive controls (links, forms, handlers, `data-testid`) so none disappear silently:
     ```bash
     bash <skill_dir>/scripts/craft-gate.sh --wiring-record
     ```
   - After editing, run both the **Pre-Commit Visual Diff Gate** and the **Wiring Check Gate**:
     ```bash
     bash <skill_dir>/scripts/craft-gate.sh --visual
     bash <skill_dir>/scripts/craft-gate.sh --wiring-check
     ```
   - If either gate exits non-zero during a non-visual `deepen`, `fix`, or `security` pass, restore the missing control / revert those visual hunks, or explicitly justify them to the user and obtain sign-off before finishing.
   - Verify DOM structure, root `data-*` attributes, CSS token definitions, and `z-index` strata are preserved.
   - When a dev server + Chromium/Chrome/`headless_shell` is available, run the zero-dependency, strict-CSP-safe browser audit across desktop (`1440x900`) and mobile (`390x844`) with before/after diffing:
     ```bash
     node <skill_dir>/scripts/craft-browser-audit.mjs --url http://127.0.0.1:<port> --viewports 1440x900,390x844 --baseline /tmp/ui-baseline.json
     node <skill_dir>/scripts/craft-browser-audit.mjs --url http://127.0.0.1:<port> --viewports 1440x900,390x844 --verify /tmp/ui-baseline.json
     ```
     If Chromium or Node ≥22 is absent (exit code `2`), report visual/a11y parity as `UNOBSERVABLE`—never `PASS`.
