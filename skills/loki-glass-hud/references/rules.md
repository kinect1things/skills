# Loki Glass HUD — Incorrect / Correct Rule Cards

Fast scannable guardrails for spatial optical glass HUDs.

---

## 1. Never Stack Blurred Glass Inside Blurred Glass

Nesting `backdrop-filter` turns crisp optical glass into muddy grey planes and drops 3D frame rate. Keep `backdrop-filter` on outer `.hud-glass` panels and use `.hud-inner` solid translucent wells inside.

**Incorrect:**
```html
<aside class="hud-glass hud-wing">
  <div class="hud-glass">Nested blur degrades contrast and GPU frame time</div>
</aside>
```

**Correct:**
```html
<aside class="hud-glass hud-wing">
  <div class="hud-inner">Crisp stepped tonal well with zero extra blur</div>
</aside>
```

---

## 2. Ship All Four Glass Accessibility Fallbacks Together

Optical transparency must stay readable for every user and browser (including Safari where OS reduced-transparency toggles differ):

- `@media (prefers-reduced-transparency: reduce)` → solid `--hud-glass-bg-solid`, blur off
- `@media (prefers-contrast: more)` → high-contrast ink & accent borders, blur off
- `@media (prefers-reduced-motion: reduce)` → freeze CSS transitions/animations + static 3D frame
- `:root[data-glass="solid"]` → explicit in-app fallback toggle in Settings

**Incorrect:** Only adding `prefers-reduced-motion` inside `HudStage3D` JS while leaving blurred CSS panels unguarded.

**Correct:** Declaring all three media queries plus `:root[data-glass="solid"]` in `hud-tokens.css` so every surface degrades cleanly even before JS runs.

---

## 3. Use `overflow-x: clip`, Never `overflow-x: hidden`

`overflow-x: hidden` forces `overflow-y: auto` under CSS rules and breaks `position: sticky` headers inside slide-over drawers and settings cards.

**Incorrect:**
```css
.hud-inspector { overflow-y: auto; overflow-x: hidden; }
```

**Correct:**
```css
.hud-inspector { overflow-y: auto; overflow-x: clip; }
```

---

## 4. Position 3D-Projected Callouts via `translate3d`, Never `left`/`top`

Updating `style.left` / `style.top` inside `requestAnimationFrame` forces layout reflow every frame.

**Incorrect:**
```js
el.style.left = `${x}px`;
el.style.top = `${y}px`;
```

**Correct:**
```js
el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
```

---

## 5. Name Every Icon, Close, and Swatch Control

Color swatches, gear icons, and `×` close buttons carry no visible text for screen readers.

**Incorrect:**
```html
<button id="settings-close" type="button" class="settings-close">&times;</button>
<button class="hud-swatch" data-preset="cyan" aria-pressed="false"></button>
```

**Correct:**
```html
<button id="settings-close" type="button" class="settings-close" aria-label="Close settings">&times;</button>
<button type="button" class="hud-swatch" data-preset="cyan" aria-label="Cyan theme" aria-pressed="false"></button>
```

---

## 6. Real Telemetry Only — Zero Decorative Sci-Fi Fluff

Every HUD element must bind to real `HudDataAdapter` state (`series[]`, `offshoots[]`, environment badge, live UTC clock). Never render decorative sine waves, fake mouse `AZ/EL` numbers, or hardcoded `LOADING...` filler.

---

## 7. Non-Destructive Redesigns Preserve Wiring

When reskinning an existing app into `loki-glass-hud`, never drop existing routes, form actions, inputs, or action handlers — keep data/transport strictly inside `HudDataAdapter` and verify zero controls went missing before closing.
