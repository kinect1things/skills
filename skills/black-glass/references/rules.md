# Black Glass — Incorrect / Correct Rule Cards

Fast scannable guardrails for AI coding agents and reviewers. Every rule maps to a check in [black-glass-lint.py](../scripts/black-glass-lint.py).

---

## 1. Never Nest Blurred Glass Inside Blurred Glass (`BG-05`)

Double `backdrop-filter` stacking creates grey compositing mud and kills GPU frame rate. Use frosted blur on the outer container and **Droste stepped tonal wells** (`.bgc-droste-frame`, `.bgc-well`) inside.

**Incorrect:**
```html
<section class="bgc-card">
  <div class="console-strip">Nested blurred glass creates grey mud</div>
</section>
```

**Correct:**
```html
<section class="bgc-card">
  <div class="bgc-droste-frame">
    <div class="bgc-droste-head"><span>Summary</span><span>Live</span></div>
    <div class="bgc-droste-body">Crisp stepped surface with zero extra blur</div>
  </div>
</section>
```

---

## 2. Use `overflow-x: clip`, Never `overflow-x: hidden` (`BG-02`)

`overflow-x: hidden` forces `overflow-y: auto` under the CSS spec and silently breaks `position: sticky` topbars and table headers.

**Incorrect:**
```css
html, body, .app { overflow-x: hidden; width: 100vw; }
```

**Correct:**
```css
html, body, .bgc-app { overflow-x: clip; width: 100%; }
```

---

## 3. Never Animate Layout Properties or Use `transition: all` (`BG-01`)

Animating `width`, `height`, `top`, or `left` causes layout thrash; `transition: all` accidentally animates focus rings and theme switches.

**Incorrect:**
```css
.panel { transition: all 200ms ease; }
.frame { transition: width 200ms ease; }
```

**Correct:**
```css
.panel { transition: background-color 140ms ease, border-color 140ms ease, transform 140ms ease; }
```

---

## 4. Tune Optics Through `--glass-*` Tokens, Not Hardcoded Overrides (`BG-10`)

Never override `background`, `backdrop-filter`, or literal hex colors inside component CSS. Adjust optical tokens on `:root` or a scoped ancestor so dark/light parity and `prefers-reduced-transparency` fallbacks keep working automatically.

**Incorrect:**
```css
.custom-card { background: rgba(15, 18, 28, 0.8); border: 1px solid #334155; }
```

**Correct:**
```css
.spatial-overlay { --glass-blur: 16px; }
```
```html
<div class="bgc-glass-clear">Floats cleanly over spatial maps and topologies</div>
```

---

## 5. Name Every Icon-Only Button & Switch (`BG-06`)

Screen readers cannot infer meaning from glyph-only buttons (`···`, `⚙`, `⤢`) or empty switch controls.

**Incorrect:**
```html
<button type="button" class="bgc-btn">···</button>
<button type="button" class="bgc-switch" role="switch" aria-checked="true"></button>
```

**Correct:**
```html
<button type="button" class="bgc-btn" aria-label="Row actions">···</button>
<button type="button" class="bgc-switch" role="switch" aria-checked="true" aria-label="Toggle DNS filter"></button>
```

---

## 6. Strict-CSP Declarative Charts — Zero Inline Code (`BG-03`)

Templates in `templates/` must stay 100% compatible with `script-src 'self'; style-src 'self'`. Pass chart payloads via `data-chart-config` attributes, never inline `<script>` or `style="..."`.

**Incorrect:**
```html
<div id="c1" style="width: 62%;"></div>
<script>drawChart("c1", [10, 20, 30]);</script>
```

**Correct:**
```html
<div data-chart="sparkline" data-chart-config='{"tone":"cyan","values":[10,20,30]}'></div>
```

---

## 7. Data-Viz Form First — One Focal Series, Zero Dual Axes

Pick the simplest visual form that answers the operator's question:

| Data Shape | Preferred Form | Avoid |
|---|---|---|
| Single value | Metric tile + worded qualifier | Single-bar chart or decorative gauge |
| 2–5 categories compared | Horizontal segmented bars or capsule bars | Pie / donut wall |
| Time series (or baseline vs. current) | `dual-area` or `milestone-spline` | Dual Y-axes (fakes correlation) |
| Parts of a whole | `segmented-bar` or `hatched-funnel` | Cluttered rainbow slices |
| > 7 categories | Sortable `.bgc-table` (`10-faceted-directory`) | 12-color legend soup |

---

## 8. Non-Destructive `redesign` Safety (`--snapshot-before` → `--check-wiring`)

When reskinning an existing app into Black Glass, snapshot its routes, forms, inputs, and HTMX/action hooks first, and verify zero wiring was dropped after the redesign:

```bash
python3 scripts/black-glass-lint.py --snapshot-before ./app/templates --out /tmp/wiring-before.json
# ... apply Black Glass redesign ...
python3 scripts/black-glass-lint.py --check-wiring /tmp/wiring-before.json ./app/templates
python3 scripts/black-glass-lint.py ./app/templates --strict-csp
```
