# Integrated Background Modes (`data-hud-bg`)

All three modes mount inside a fixed, non-interactive layer behind the HUD shell so transparent glass panels always have rich, theme-coordinated depth to refract:

```html
<div class="hud-backdrop" aria-hidden="true">
  <!-- Mode 1: mesh-grid (always available as CSS fallback) -->
  <div class="hud-bg-mesh"></div>
  <div class="hud-bg-grid"></div>

  <!-- Mode 2: canvas-live (active when data-hud-bg="canvas-live") -->
  <canvas id="hud-canvas" class="hud-bg-canvas"></canvas>

  <!-- Mode 3: scene-depth (active when data-hud-bg="scene-depth") -->
  <div class="hud-bg-scene" style="--hud-scene-url: url('/assets/backdrop.webp')"></div>
  <div class="hud-bg-scrim"></div>
</div>
```

---

## Shared Layer CSS

```css
.hud-backdrop {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
  background: var(--hud-bg);
}

.hud-backdrop > * {
  position: absolute;
  inset: 0;
  transition: opacity 280ms var(--hud-ease);
}

.hud-shell {
  position: relative;
  z-index: 1;
  min-height: 100dvh;
}
```

---

## Mode 1: `mesh-grid` (Default — Pure CSS/SVG, Zero JS)

A deep obsidian base with two subtle theme-synced radial light pools and a masked 32px technical coordinate grid that fades gracefully toward the edges.

```css
.hud-bg-mesh {
  background:
    radial-gradient(60% 48% at 18% 12%, rgba(var(--hud-accent-rgb), 0.16), transparent 70%),
    radial-gradient(50% 45% at 84% 82%, rgba(var(--hud-accent-rgb), 0.11), transparent 72%),
    radial-gradient(80% 60% at 50% 50%, rgba(12, 22, 38, 0.72), var(--hud-bg) 100%);
}

.hud-bg-grid {
  background-image:
    linear-gradient(to right, var(--hud-grid-line) 1px, transparent 1px),
    linear-gradient(to bottom, var(--hud-grid-line) 1px, transparent 1px);
  background-size: 32px 32px;
  -webkit-mask-image: radial-gradient(ellipse 85% 80% at 50% 45%, #000 35%, transparent 100%);
  mask-image: radial-gradient(ellipse 85% 80% at 50% 45%, #000 35%, transparent 100%);
}

/* Visibility switching */
:root[data-hud-bg="mesh-grid"] .hud-bg-canvas,
:root[data-hud-bg="mesh-grid"] .hud-bg-scene,
:root[data-hud-bg="mesh-grid"] .hud-bg-scrim {
  opacity: 0;
}
```

---

## Mode 2: `canvas-live` (Interactive Theme-Synced Canvas / WebGL)

Renders a smooth ambient energy core + drifting telemetry nodes that automatically re-tint when `hud-theme-change` fires, pause when the tab is hidden (`visibilitychange`), and draw a single static frame under `prefers-reduced-motion: reduce`.

```css
.hud-bg-canvas {
  width: 100%;
  height: 100%;
  opacity: 0;
}

:root[data-hud-bg="canvas-live"] .hud-bg-canvas {
  opacity: 1;
}

:root[data-hud-bg="canvas-live"] .hud-bg-scene,
:root[data-hud-bg="canvas-live"] .hud-bg-scrim {
  opacity: 0;
}
```

```js
/**
 * Lightweight 2D Canvas Orbital/Particle Backdrop (no Three.js required;
 * swap internals for Three.js/WebGL2 shader if full 3D orb is needed).
 */
export function mountHudCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let accentRgb = getComputedStyle(document.documentElement)
    .getPropertyValue('--hud-accent-rgb').trim() || '92, 230, 255';
  let rafId = 0;
  let t = 0;

  const nodes = Array.from({ length: 36 }, (_, i) => ({
    angle: (i / 36) * Math.PI * 2,
    radius: 110 + (i % 4) * 58,
    speed: (i % 2 === 0 ? 1 : -1) * (0.0012 + (i % 5) * 0.0003),
    size: 1.5 + (i % 3) * 0.8,
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const cx = w * 0.5;
    const cy = h * 0.46;

    ctx.clearRect(0, 0, w, h);

    // Soft core aura
    const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, Math.min(w, h) * 0.42);
    grad.addColorStop(0, `rgba(${accentRgb}, 0.20)`);
    grad.addColorStop(0.45, `rgba(${accentRgb}, 0.06)`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Concentric orbital rings
    [120, 190, 265].forEach((r, idx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, t * (idx % 2 ? -0.25 : 0.2), t * (idx % 2 ? -0.25 : 0.2) + Math.PI * 1.45);
      ctx.strokeStyle = `rgba(${accentRgb}, ${0.18 - idx * 0.04})`;
      ctx.lineWidth = idx === 0 ? 1.5 : 1;
      ctx.stroke();
    });

    // Orbiting telemetry nodes
    for (const n of nodes) {
      if (!reducedMotion) n.angle += n.speed;
      const x = cx + Math.cos(n.angle) * n.radius;
      const y = cy + Math.sin(n.angle) * (n.radius * 0.62);
      ctx.beginPath();
      ctx.arc(x, y, n.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${accentRgb}, 0.55)`;
      ctx.fill();
    }

    if (!reducedMotion && !document.hidden) {
      t += 0.012;
      rafId = requestAnimationFrame(draw);
    }
  }

  const onTheme = (e) => {
    if (e.detail?.accentRgb) accentRgb = e.detail.accentRgb;
    if (reducedMotion) draw();
  };

  window.addEventListener('resize', resize);
  window.addEventListener('hud-theme-change', onTheme);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !reducedMotion) rafId = requestAnimationFrame(draw);
  });

  resize();
  draw();

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
    window.removeEventListener('hud-theme-change', onTheme);
  };
}
```

> **Performance rule:** When `canvas-live` is active, keep simultaneous `backdrop-filter` panels to ≤6 and avoid full-page scrolling over rapidly rotating high-contrast shapes.

---

## Mode 3: `scene-depth` (Photo, Architecture, Map, or Video Backdrop)

Lets an atmospheric photograph, dark architectural scene, satellite map, or subtle ambient video show directly through clear or frosted glass panels while an automatic adaptive scrim guarantees ≥4.5:1 text legibility everywhere.

```css
.hud-bg-scene {
  background-image: var(--hud-scene-url);
  background-size: cover;
  background-position: center;
  filter: saturate(0.85) contrast(1.06);
  transform: scale(1.02); /* prevents blurred edge bleed */
  opacity: 0;
}

.hud-bg-scrim {
  background:
    radial-gradient(75% 70% at 50% 45%, rgba(4, 7, 14, 0.28), var(--hud-scene-scrim) 100%),
    linear-gradient(180deg, rgba(var(--hud-accent-rgb), 0.08), rgba(4, 7, 14, 0.52));
  opacity: 0;
}

:root[data-hud-bg="scene-depth"] .hud-bg-scene,
:root[data-hud-bg="scene-depth"] .hud-bg-scrim {
  opacity: 1;
}

:root[data-hud-bg="scene-depth"] .hud-bg-mesh,
:root[data-hud-bg="scene-depth"] .hud-bg-canvas {
  opacity: 0;
}
```

**Scene selection tips:**
- Prefer low-frequency, dark-key photography (night skylines, brushed titanium, orbital horizons, topographic maps, atmospheric fog).
- If a user uploads a bright custom wallpaper, increase `--hud-scene-scrim` to `rgba(4, 7, 14, 0.62)` or switch panels from `.hud-glass--clear` to `.hud-glass` so text contrast never dips below 4.5:1.
