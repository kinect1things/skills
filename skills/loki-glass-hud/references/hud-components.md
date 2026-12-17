# Glass HUD Component Patterns

Every component automatically adapts across all 3 glass styles (`hybrid` / `liquid` / `tactical`) and all 6+ color themes without rewriting markup.

---

## 1. Glass Canopy Panel (with Style-Adaptive Corner Brackets)

```html
<section class="hud-glass hud-panel" aria-labelledby="panel-telemetry">
  <header class="hud-panel__header">
    <h2 id="panel-telemetry" class="hud-panel__title">System Telemetry</h2>
    <span class="hud-chip hud-chip--ok" role="status">NOMINAL</span>
  </header>
  <div class="hud-panel__body">
    <div class="hud-row hud-inner-surface">
      <span class="hud-row__label">CORE LATENCY</span>
      <span class="hud-row__value hud-metric">14.2 ms</span>
    </div>
    <div class="hud-row hud-inner-surface">
      <span class="hud-row__label">ACTIVE NODES</span>
      <span class="hud-row__value hud-metric">08 / 08</span>
    </div>
  </div>
</section>
```

```css
.hud-panel {
  padding: var(--hud-space-4);
}

/* Tactical L-brackets appear automatically in tactical mode (and subtle in hybrid) */
:root[data-hud-style="tactical"] .hud-panel::before,
:root[data-hud-style="tactical"] .hud-panel::after {
  content: "";
  position: absolute;
  width: 16px;
  height: 16px;
  pointer-events: none;
  border-color: var(--hud-accent);
  border-style: solid;
}

:root[data-hud-style="tactical"] .hud-panel::before {
  top: 6px;
  right: 6px;
  border-width: 1.5px 1.5px 0 0;
}

:root[data-hud-style="tactical"] .hud-panel::after {
  bottom: 6px;
  left: 6px;
  border-width: 0 0 1.5px 1.5px;
}

.hud-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--hud-space-3);
  padding-bottom: var(--hud-space-3);
  margin-bottom: var(--hud-space-3);
  border-bottom: 1px solid rgba(var(--hud-accent-rgb), 0.14);
}

.hud-panel__title {
  margin: 0;
  font-family: var(--hud-font-mono);
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--hud-accent);
  text-shadow: var(--hud-glow-text);
}

.hud-panel__body {
  display: grid;
  gap: var(--hud-space-2);
}

.hud-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--hud-space-3);
  padding: 10px 14px;
  min-height: 44px;
}

.hud-row__label {
  font-family: var(--hud-font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.08em;
  color: var(--hud-text-secondary);
}

.hud-row__value {
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--hud-text);
}
```

---

## 2. Primary & Ghost HUD Buttons

```css
.hud-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 18px;
  font-family: var(--hud-font-mono);
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  border-radius: var(--hud-radius-inner);
  cursor: pointer;
  transition: background var(--hud-fast) var(--hud-ease),
              border-color var(--hud-fast) var(--hud-ease),
              transform var(--hud-fast) var(--hud-ease);
}

.hud-btn--primary {
  background: var(--hud-accent-strong);
  color: var(--hud-accent-contrast);
  border: 1px solid var(--hud-accent);
}

.hud-btn--primary:hover {
  background: var(--hud-accent);
}

.hud-btn--ghost {
  background: rgba(var(--hud-accent-rgb), 0.08);
  color: var(--hud-accent);
  border: 1px solid rgba(var(--hud-accent-rgb), 0.34);
}

.hud-btn--ghost:hover {
  background: rgba(var(--hud-accent-rgb), 0.16);
  border-color: var(--hud-accent);
}

:root[data-hud-style="liquid"] .hud-btn {
  border-radius: 9999px;
}

:root[data-hud-style="tactical"] .hud-btn {
  border-radius: 0;
  clip-path: polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px);
}
```

---

## 3. Semantic Status Chips (Never Color Alone)

```css
.hud-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 9999px;
  font-family: var(--hud-font-mono);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}

.hud-chip::before {
  content: "";
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.hud-chip--ok    { color: var(--hud-ok);    background: rgba(var(--hud-ok-rgb), 0.14);    border: 1px solid rgba(var(--hud-ok-rgb), 0.34); }
.hud-chip--warn  { color: var(--hud-warn);  background: rgba(var(--hud-warn-rgb), 0.14);  border: 1px solid rgba(var(--hud-warn-rgb), 0.34); }
.hud-chip--alert { color: var(--hud-alert); background: rgba(var(--hud-alert-rgb), 0.14); border: 1px solid rgba(var(--hud-alert-rgb), 0.34); }
```

---

## 4. Compact HUD Controls Strip (Multi-Color + Style + Backdrop + Solid Toggle)

Drop this into the top system bar or a floating settings popover so the user can live-switch every preference axis:

```html
<div class="hud-controls" role="toolbar" aria-label="HUD appearance controls">
  <!-- 6 Color Preset Swatches -->
  <div class="hud-swatches" role="group" aria-label="Color theme">
    <button type="button" data-preset="cyan"    aria-label="Arc Cyan"     style="--swatch:#5CE6FF"></button>
    <button type="button" data-preset="amber"   aria-label="Stark Amber"  style="--swatch:#FFB84D"></button>
    <button type="button" data-preset="emerald" aria-label="Emerald Ops"  style="--swatch:#4ADE80"></button>
    <button type="button" data-preset="crimson" aria-label="Crimson Core" style="--swatch:#FF6B6B"></button>
    <button type="button" data-preset="cobalt"  aria-label="Cobalt Deep"  style="--swatch:#60A5FA"></button>
    <button type="button" data-preset="frost"   aria-label="Ghost Frost"  style="--swatch:#E2ECFF"></button>
  </div>

  <!-- Live Hue Slider (0-360) -->
  <label class="hud-hue-control">
    <span class="sr-only">Custom Hue</span>
    <input type="range" min="0" max="360" value="192" id="hud-hue-slider" />
  </label>

  <!-- Style & Backdrop Selectors -->
  <select id="hud-style-select" aria-label="Glass style">
    <option value="hybrid">Hybrid Canopy</option>
    <option value="liquid">Liquid Glass</option>
    <option value="tactical">Tactical HUD</option>
  </select>

  <select id="hud-bg-select" aria-label="Background mode">
    <option value="mesh-grid">Mesh + Grid</option>
    <option value="canvas-live">Live Canvas</option>
    <option value="scene-depth">Scene Depth</option>
  </select>

  <!-- In-app Reduced Transparency Toggle -->
  <button type="button" id="hud-glass-toggle" class="hud-btn hud-btn--ghost" aria-pressed="false">
    Glass
  </button>
</div>
```
