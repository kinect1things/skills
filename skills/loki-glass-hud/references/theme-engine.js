/**
 * Loki Glass HUD — Live Multi-Color, Style & Backdrop Engine
 * Zero dependencies. Persists preferences to localStorage and broadcasts
 * `hud-theme-change` so Canvas / WebGL backdrops stay in sync.
 */

export const HUD_THEME_PRESETS = [
  { id: 'cyan',    label: 'Arc Cyan',     hue: 192, swatch: '#5CE6FF' },
  { id: 'amber',   label: 'Stark Amber',  hue: 36,  swatch: '#FFB84D' },
  { id: 'emerald', label: 'Emerald Ops',  hue: 152, swatch: '#4ADE80' },
  { id: 'crimson', label: 'Crimson Core', hue: 4,   swatch: '#FF6B6B' },
  { id: 'cobalt',  label: 'Cobalt Deep',  hue: 218, swatch: '#60A5FA' },
  { id: 'frost',   label: 'Ghost Frost',  hue: 210, swatch: '#E2ECFF' },
];

export const HUD_STYLES = ['hybrid', 'liquid', 'tactical'];
export const HUD_BACKGROUNDS = ['mesh-grid', 'canvas-live', 'scene-depth'];
export const HUD_LEVELS = ['quiet', 'normal', 'loud'];

const STORAGE_KEY = 'loki-glass-hud:prefs';

function hslToRgb(h, s, l) {
  s /= 100;
  l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return {
    r: Math.round(255 * f(0)),
    g: Math.round(255 * f(8)),
    b: Math.round(255 * f(4)),
  };
}

function rgbToHex({ r, g, b }) {
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

function readPrefs() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

function writePrefs(patch) {
  try {
    const next = { ...readPrefs(), ...patch };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable (private mode / sandbox)
  }
}

function emitThemeEvent(detail) {
  window.dispatchEvent(new CustomEvent('hud-theme-change', { detail }));
}

/**
 * Apply one of the 6 curated color presets (clears any custom inline hue override).
 */
export function setHudTheme(presetId) {
  const root = document.documentElement;
  const preset = HUD_THEME_PRESETS.find((p) => p.id === presetId) || HUD_THEME_PRESETS[0];

  ['--hud-hue', '--hud-accent', '--hud-accent-rgb', '--hud-accent-strong', '--hud-accent-soft'].forEach(
    (prop) => root.style.removeProperty(prop)
  );
  root.setAttribute('data-hud-theme', preset.id);
  writePrefs({ theme: preset.id, customHue: null });

  const computed = getComputedStyle(root);
  emitThemeEvent({
    mode: 'preset',
    theme: preset.id,
    hue: preset.hue,
    accent: computed.getPropertyValue('--hud-accent').trim(),
    accentRgb: computed.getPropertyValue('--hud-accent-rgb').trim(),
  });
}

/**
 * Live Hue Switcher (0–360): derives WCAG-safe bright accent, strong fill,
 * soft highlight, and RGB triplet for glass borders & WebGL/Canvas backdrops.
 */
export function setHudHue(hue) {
  const normalized = ((Number(hue) % 360) + 360) % 360;
  const root = document.documentElement;

  const primary = hslToRgb(normalized, 92, 68); // high luminance -> >= 10:1 on #05080F
  const strong = hslToRgb(normalized, 84, 52);
  const soft = hslToRgb(normalized, 95, 84);
  const rgbStr = `${primary.r}, ${primary.g}, ${primary.b}`;

  root.setAttribute('data-hud-theme', 'custom');
  root.style.setProperty('--hud-hue', String(normalized));
  root.style.setProperty('--hud-accent', rgbToHex(primary));
  root.style.setProperty('--hud-accent-rgb', rgbStr);
  root.style.setProperty('--hud-accent-strong', rgbToHex(strong));
  root.style.setProperty('--hud-accent-soft', rgbToHex(soft));
  writePrefs({ theme: 'custom', customHue: normalized });

  emitThemeEvent({
    mode: 'custom',
    theme: 'custom',
    hue: normalized,
    accent: rgbToHex(primary),
    accentRgb: rgbStr,
  });
}

export function setHudStyle(style) {
  const valid = HUD_STYLES.includes(style) ? style : 'hybrid';
  document.documentElement.setAttribute('data-hud-style', valid);
  writePrefs({ style: valid });
  emitThemeEvent({ style: valid });
}

export function setHudBackground(bg) {
  const valid = HUD_BACKGROUNDS.includes(bg) ? bg : 'mesh-grid';
  document.documentElement.setAttribute('data-hud-bg', valid);
  writePrefs({ bg: valid });
  emitThemeEvent({ bg: valid });
}

export function setHudLevel(level) {
  const valid = HUD_LEVELS.includes(level) ? level : 'quiet';
  document.documentElement.setAttribute('data-hud-level', valid);
  writePrefs({ level: valid });
}

export function setGlassMode(mode) {
  const valid = mode === 'solid' ? 'solid' : 'glass';
  document.documentElement.setAttribute('data-glass', valid);
  writePrefs({ glass: valid });
}

/**
 * Initialize HUD state on page load with defaults or saved user preferences.
 */
export function initHud(defaults = {}) {
  const prefs = {
    theme: 'cyan',
    style: 'hybrid',
    bg: 'mesh-grid',
    level: 'quiet',
    glass: 'glass',
    ...defaults,
    ...readPrefs(),
  };

  setHudStyle(prefs.style);
  setHudBackground(prefs.bg);
  setHudLevel(prefs.level);
  setGlassMode(prefs.glass);

  if (prefs.theme === 'custom' && typeof prefs.customHue === 'number') {
    setHudHue(prefs.customHue);
  } else {
    setHudTheme(prefs.theme);
  }
}
