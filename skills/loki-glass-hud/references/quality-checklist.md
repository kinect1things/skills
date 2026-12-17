# Priority-Ranked Ship Gate & Provenance

Verify in priority order during a single batched browser pass (desktop `≥1280px` and mobile `390px`) before declaring any Loki Glass HUD screen complete.

---

## Priority 1 — Accessibility (CRITICAL)
- [ ] **Glow-off WCAG 2.2 AA contrast:** Every text/background pair passes `≥4.5:1` (body/labels/placeholders) and `≥3:1` (large text, icons, focus rings) with `text-shadow` and `box-shadow` disabled.
- [ ] **Not color-alone:** Every `ok / warn / alert` state pairs color with a text label or shape (`Nominal`, `Elevated`, `Alert`) and uses `role="status"` / `aria-live="polite"` where live.
- [ ] **Keyboard & focus:** Full Tab order, visible `:focus-visible` outline never clipped by `clip-path`, `Esc` closes every overlay (Inspector, Settings, Radial Menu, `⌘K`), and icon-only buttons carry `aria-label`.
- [ ] **Reduced-transparency & motion fallbacks:** Both `@media (prefers-reduced-transparency: reduce)` and in-app `data-glass="solid"` render crisp solid surfaces; `prefers-reduced-motion` halts animations.

## Priority 2 — Touch, Interaction & Complete States (CRITICAL)
- [ ] **Tap-first parity:** Every action inside the desktop right-click Radial Menu is also reachable via normal click/tap inside the Slide-Over Inspector Drawer.
- [ ] **All data states handled:** `default`, `loading`, `empty`, `stale`, `error`, and `disabled` states are honest and never invent fake numbers.
- [ ] **Zero decorative dead chrome:** Every visible control (time scrubber, channel switches, sparkline, env badge, dock buttons) does real work or displays real state.

## Priority 3 — Performance & 3D Restraint (HIGH)
- [ ] **No glass-on-glass:** Zero nested `backdrop-filter` layers.
- [ ] **Calm 3D framing:** 3D manifold sits inside the central open space with clear margin from side wings; outer 3D callouts auto-fade when outside the safe zone during Fly-To zoom.
- [ ] **Graceful degradation:** Mobile (`≤767px`) hides heavy WebGL and falls back cleanly to `ambient-css` mesh + bottom Inspector sheet with zero horizontal overflow.

## Priority 4 — Layout, Typography & Browser Surfaces (HIGH)
- [ ] **Explicit z-index scale:** `0` 3D stage · `1` atmosphere · `2` canopy/callouts · `3` shell · `15–25` docks/micro-HUD · `38–45` inspector/settings · `55–60` radial/`⌘K`.
- [ ] **Tabular numbers:** All metrics, timestamps, and table columns use `font-variant-numeric: tabular-nums` and right-align numeric columns.
- [ ] **Themed browser defaults:** Thin dark scrollbars, themed selection/focus rings, and consistent SVG stroke icons (no emoji icons).
- [ ] **Zero console / WebGL errors** across all routes, domain presets, and glass styles (`fui`, `hybrid`, `liquid`).

---

## Provenance (Mined GitHub & Local Sources)

Distilled in original words and unified architecture from:

| Source | Artifact Mined | Key Techniques Adopted |
|---|---|---|
| `AlbertoRacerro/JarvisOS` | `jarvis-studio-visual-design/SKILL.md` | Tokens-before-values, tabular scientific readability, honest data states, anti-generic-AI checklist, before/after verification |
| `pbakaus/impeccable` | `SKILL.md` & `reference/craft-floor.md` | Mode-scaled ambition (`Operate` precision/restraint), browser-default surface theming, batched visual verification, complete state matrix |
| `henilveira/axiom-forge` | `frontend-ui-engineer/SKILL.md` | Strict `Reference → Token → State → Pure UI` translation pipeline, transport/UI decoupling, no inline lint/a11y suppression |
| `coco-research/coco` | `ui-ux-pro-max/SKILL.md` | Priority-ranked UX ship gate (A11y → Touch → Perf → Layout → Type/Color → Motion → Charts), explicit z-index scale, no emoji icons |
| `izynu/ochrelle` | `ochrelle-futuristic-hud/SKILL.md` & `style-guide.md` | Canopy framing, chamfered polygons, glow-as-light-not-paint, avionics status chips |
| `curiositech/windags-skills` | `apple-liquid-glass-design/SKILL.md` & `glass-tokens.css` | Specular glass rims, no glass-on-glass, dimming scrims, Safari in-app `data-glass="solid"` fallback |
| `jincocodev/openclaw-jarvis-ui` | `src/config/theme.js` & `jarvis-ui` | Dynamic `--hue` HSL→RGB live color engine, presets, `theme-change` sync |
| `mdrbx/nerv-ui` & `hud-interface` | `nerv-ui/SKILL.md` & `hud-interface/SKILL.md` | 3-layer HUD separation, command-center taxonomy, task-flow-first composition |
