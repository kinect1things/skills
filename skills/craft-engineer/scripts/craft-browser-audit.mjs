#!/usr/bin/env node
// craft-browser-audit.mjs — Zero-dependency, strict-CSP-safe headless browser UI,
// accessibility, WCAG 2.1 AA contrast, and responsive viewport auditor for craft-engineer.
// Requires Node >= 22 (built-in WebSocket + fetch) and a local Chromium/Chrome/headless_shell.
// Exit codes: 0 = PASS, 1 = FAIL (violations detected), 2 = UNOBSERVABLE (cannot run).

import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const USAGE = `Usage: craft-browser-audit.mjs [options]

Options:
  --url <url>                  Base URL to audit (required unless --selftest)
  --routes <csv>               Comma-separated routes/hashes appended to --url
  --viewports <csv>            Comma-separated WxH list (default: 1440x900,390x844)
  --desktop-no-scroll          Fail on vertical overflow when viewport width >= 1041
  --min-font-px <n>            Minimum font size in px for visible text (default: 10)
  --baseline <path>            Write JSON findings baseline snapshot to <path>
  --verify <path>              Compare current findings against baseline JSON at <path>
  --fail-on-regression-only    With --verify, exit 1 only if new findings appear
  --out <path>                 Write full JSON report to <path>
  --chrome <path>              Path to chromium/google-chrome/headless_shell binary
  --selftest                   Run positive, negative, and baseline/verify self-tests
  -h, --help                   Show this help text
`;

function parseArgs(argv) {
  const opts = {
    url: "",
    routes: [],
    viewports: [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ],
    desktopNoScroll: false,
    minFontPx: 10,
    baseline: "",
    verify: "",
    failOnRegressionOnly: false,
    out: "",
    chrome: "",
    selftest: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      opts.help = true;
    } else if (arg === "--selftest") {
      opts.selftest = true;
    } else if (arg === "--desktop-no-scroll") {
      opts.desktopNoScroll = true;
    } else if (arg === "--fail-on-regression-only") {
      opts.failOnRegressionOnly = true;
    } else if (arg === "--url") {
      opts.url = requireValue(argv, ++i, "--url");
    } else if (arg === "--routes") {
      const raw = requireValue(argv, ++i, "--routes");
      opts.routes = raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (arg === "--viewports") {
      const raw = requireValue(argv, ++i, "--viewports");
      const parsed = raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((token) => {
          const m = /^(\d+)x(\d+)$/i.exec(token);
          if (!m) {
            throw new Error(`Invalid viewport '${token}'; expected WxH (e.g., 1440x900)`);
          }
          return { width: Number(m[1]), height: Number(m[2]) };
        });
      if (parsed.length === 0) {
        throw new Error("--viewports must contain at least one WxH entry");
      }
      opts.viewports = parsed;
    } else if (arg === "--min-font-px") {
      const num = Number(requireValue(argv, ++i, "--min-font-px"));
      if (!Number.isFinite(num) || num <= 0) {
        throw new Error("--min-font-px must be a positive number");
      }
      opts.minFontPx = num;
    } else if (arg === "--baseline") {
      opts.baseline = requireValue(argv, ++i, "--baseline");
    } else if (arg === "--verify") {
      opts.verify = requireValue(argv, ++i, "--verify");
    } else if (arg === "--out") {
      opts.out = requireValue(argv, ++i, "--out");
    } else if (arg === "--chrome") {
      opts.chrome = requireValue(argv, ++i, "--chrome");
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return opts;
}

function requireValue(argv, idx, flag) {
  if (idx >= argv.length || argv[idx] === undefined) {
    throw new Error(`Missing value for ${flag}`);
  }
  return argv[idx];
}

function checkNodeVersion() {
  const major = Number(process.versions.node.split(".")[0]);
  if (!Number.isFinite(major) || major < 22 || typeof WebSocket !== "function") {
    console.log(
      `BROWSER_AUDIT: UNOBSERVABLE (Node >= 22 with built-in WebSocket required, found v${process.versions.node})`
    );
    process.exit(2);
  }
}

function isExecutable(filePath) {
  try {
    fs.accessSync(filePath, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function findChromeBin(explicitPath) {
  const envCandidates = [explicitPath, process.env.CRAFT_CHROME_BIN, process.env.PQDNS_CHROME_BIN].filter(Boolean);
  for (const p of envCandidates) {
    if (isExecutable(p)) return p;
  }
  const candidates = [
    "chromium",
    "chromium-browser",
    "google-chrome",
    "google-chrome-stable",
    "/usr/lib64/chromium-browser/headless_shell",
    "/usr/lib/chromium-browser/headless_shell",
    "/usr/lib/chromium/headless_shell",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
  ];
  for (const c of candidates) {
    if (c.startsWith("/")) {
      if (isExecutable(c)) return c;
    } else {
      const probe = spawnSync("which", [c], { encoding: "utf8" });
      if (probe.status === 0) {
        const resolved = probe.stdout.trim().split(/\r?\n/)[0];
        if (resolved && isExecutable(resolved)) return resolved;
      }
    }
  }
  return "";
}

function pickFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      server.close(() => resolve(port));
    });
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener("open", () => resolve(), { once: true });
      this.ws.addEventListener(
        "error",
        (ev) => reject(new Error(`CDP WebSocket error: ${ev.message || "unknown"}`)),
        { once: true }
      );
    });
    this.ws.addEventListener("message", (ev) => {
      let msg;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) {
          reject(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
        } else {
          resolve(msg.result);
        }
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`CDP timeout waiting for ${method}`));
        }
      }, 15000);
      this.pending.set(id, {
        resolve: (res) => {
          clearTimeout(timer);
          resolve(res);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  drainEvents() {
    const copy = this.events.slice();
    this.events.length = 0;
    return copy;
  }

  close() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.close();
    }
  }
}

async function resolvePageWsUrl(cdpHttpBase) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${cdpHttpBase}/json/list`);
      if (res.ok) {
        const targets = await res.json();
        const page = targets.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
        if (page) return page.webSocketDebuggerUrl;
      }
    } catch {
      // Retry while browser finishes starting its CDP endpoint.
    }
    await sleep(120);
  }
  throw new Error(`Timed out waiting for CDP page target at ${cdpHttpBase}/json/list`);
}

function buildAuditExpression(minFontPx, checkDesktopNoScroll, targetWidth, targetHeight) {
  return `(() => {
    const MIN_FONT_PX = ${JSON.stringify(minFontPx)};
    const CHECK_DESKTOP_NO_SCROLL = ${JSON.stringify(checkDesktopNoScroll)};
    const TARGET_W = ${JSON.stringify(targetWidth)};
    const TARGET_H = ${JSON.stringify(targetHeight)};
    const docEl = document.documentElement;
    const vw = TARGET_W || window.innerWidth;
    const vh = TARGET_H || window.innerHeight;
    const findings = [];
    const seen = new Set();

    function addFinding(f) {
      const key = [f.kind, f.selector || "", f.fg || "", f.bg || "", f.detail || ""].join("|");
      if (seen.has(key)) return;
      seen.add(key);
      findings.push(f);
    }

    function shortSelector(el) {
      if (!el || el.nodeType !== 1) return "document";
      const tag = el.tagName.toLowerCase();
      if (el.id) return tag + "#" + el.id;
      const cls = typeof el.className === "string"
        ? el.className.trim().split(/\\s+/).filter(Boolean).slice(0, 2).join(".")
        : "";
      return cls ? tag + "." + cls : tag;
    }

    function parseRgba(str) {
      if (!str || str === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
      const m = /^rgba?\\(\\s*([\\d.]+)[,\\s]+([\\d.]+)[,\\s]+([\\d.]+)(?:[,\\s/]+([\\d.]+))?\\s*\\)$/i.exec(str.trim());
      if (!m) return null;
      return {
        r: Math.max(0, Math.min(255, Number(m[1]))),
        g: Math.max(0, Math.min(255, Number(m[2]))),
        b: Math.max(0, Math.min(255, Number(m[3]))),
        a: m[4] === undefined ? 1 : Math.max(0, Math.min(1, Number(m[4]))),
      };
    }

    function blendOver(fg, bg) {
      const a = fg.a;
      const outA = a + bg.a * (1 - a);
      if (outA <= 0) return { r: 0, g: 0, b: 0, a: 0 };
      return {
        r: (fg.r * a + bg.r * bg.a * (1 - a)) / outA,
        g: (fg.g * a + bg.g * bg.a * (1 - a)) / outA,
        b: (fg.b * a + bg.b * bg.a * (1 - a)) / outA,
        a: outA,
      };
    }

    function luminance(c) {
      const ch = [c.r, c.g, c.b].map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
    }

    function contrastRatio(c1, c2) {
      const l1 = luminance(c1);
      const l2 = luminance(c2);
      const hi = Math.max(l1, l2);
      const lo = Math.min(l1, l2);
      return (hi + 0.05) / (lo + 0.05);
    }

    function fmtRgb(c) {
      return "rgb(" + Math.round(c.r) + ", " + Math.round(c.g) + ", " + Math.round(c.b) + ")";
    }

    function isSkipOrSrOnly(el) {
      let cur = el;
      while (cur && cur.nodeType === 1) {
        const cls = typeof cur.className === "string" ? cur.className : "";
        if (/(^|\\s)(sr-only|visually-hidden)(\\s|$)/.test(cls)) return true;
        if (/(^|\\s)skip-link(\\s|$)/.test(cls) && document.activeElement !== cur) {
          const r = cur.getBoundingClientRect();
          if (r.bottom <= 0 || r.right <= 0 || r.top < -2 || r.left < -2) return true;
        }
        cur = cur.parentElement;
      }
      return false;
    }

    function isAriaHidden(el) {
      let cur = el;
      while (cur && cur.nodeType === 1) {
        if (cur.getAttribute("aria-hidden") === "true") return true;
        cur = cur.parentElement;
      }
      return false;
    }

    function isDisabled(el) {
      if (el.disabled) return true;
      if (el.getAttribute("aria-disabled") === "true") return true;
      return Boolean(el.closest("[disabled], fieldset[disabled]"));
    }

    function isVisible(el) {
      if (!el || el.nodeType !== 1) return false;
      if (isSkipOrSrOnly(el)) return false;
      let cur = el;
      while (cur && cur.nodeType === 1) {
        const s = window.getComputedStyle(cur);
        if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) {
          return false;
        }
        cur = cur.parentElement;
      }
      const r = el.getBoundingClientRect();
      return r.width >= 2 && r.height >= 2;
    }

    function effectiveRootBg() {
      const htmlBg = parseRgba(window.getComputedStyle(docEl).backgroundColor);
      const bodyBg = document.body ? parseRgba(window.getComputedStyle(document.body).backgroundColor) : null;
      const rootScheme = (
        docEl.getAttribute("data-theme") ||
        (window.getComputedStyle(docEl).colorScheme || "")
      ).toLowerCase();
      const baseFallback = rootScheme.includes("dark") && !rootScheme.startsWith("light")
        ? { r: 5, g: 6, b: 8, a: 1 }
        : { r: 255, g: 255, b: 255, a: 1 };
      let bg = baseFallback;
      if (htmlBg && htmlBg.a > 0) bg = blendOver(htmlBg, bg);
      if (bodyBg && bodyBg.a > 0) bg = blendOver(bodyBg, bg);
      return bg;
    }

    const rootBg = effectiveRootBg();

    function effectiveBg(el) {
      const chain = [];
      let cur = el;
      while (cur && cur.nodeType === 1 && cur !== docEl && cur !== document.body) {
        const s = window.getComputedStyle(cur);
        const bg = parseRgba(s.backgroundColor);
        const op = Number(s.opacity);
        if (bg && bg.a > 0) {
          chain.push({ r: bg.r, g: bg.g, b: bg.b, a: bg.a * (Number.isFinite(op) ? op : 1) });
        }
        cur = cur.parentElement;
      }
      let out = rootBg;
      for (let i = chain.length - 1; i >= 0; i -= 1) {
        out = blendOver(chain[i], out);
      }
      return out;
    }

    function effectiveOpacity(el) {
      let op = 1;
      let cur = el;
      while (cur && cur.nodeType === 1) {
        const v = Number(window.getComputedStyle(cur).opacity);
        if (Number.isFinite(v)) op *= v;
        cur = cur.parentElement;
      }
      return op;
    }

    function resolvedAriaLabelledBy(el) {
      const ids = (el.getAttribute("aria-labelledby") || "").trim().split(/\\s+/).filter(Boolean);
      const parts = [];
      for (const id of ids) {
        const target = document.getElementById(id);
        if (target) {
          const t = (target.textContent || "").trim();
          if (t) parts.push(t);
        }
      }
      return parts.join(" ").trim();
    }

    function accessibleName(el) {
      const ariaLabel = (el.getAttribute("aria-label") || "").trim();
      if (ariaLabel) return ariaLabel;
      const labelledBy = resolvedAriaLabelledBy(el);
      if (labelledBy) return labelledBy;
      const text = (el.textContent || "").trim();
      if (text) return text;
      const img = el.querySelector("img[alt]");
      if (img && (img.getAttribute("alt") || "").trim()) return img.getAttribute("alt").trim();
      const svgAria = el.querySelector("svg[aria-label]");
      if (svgAria && (svgAria.getAttribute("aria-label") || "").trim()) return svgAria.getAttribute("aria-label").trim();
      const svgTitle = el.querySelector("svg title");
      if (svgTitle && (svgTitle.textContent || "").trim()) return svgTitle.textContent.trim();
      const title = (el.getAttribute("title") || "").trim();
      if (title) return title;
      return "";
    }

    function hasFormLabel(el) {
      if ((el.getAttribute("aria-label") || "").trim()) return true;
      if (resolvedAriaLabelledBy(el)) return true;
      if ((el.getAttribute("title") || "").trim()) return true;
      if (el.id) {
        const esc = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(el.id) : el.id;
        if (document.querySelector('label[for="' + esc + '"]')) return true;
      }
      const parentLabel = el.closest("label");
      if (parentLabel && (parentLabel.textContent || "").trim()) return true;
      return false;
    }

    // 1. Overflow checks (compare against requested viewport width so mobile auto-zoom cannot mask overflow)
    const contentWidth = Math.max(
      docEl.scrollWidth || 0,
      document.body ? document.body.scrollWidth || 0 : 0,
      window.innerWidth || 0
    );
    const docOverflowX = Math.max(0, Math.round(contentWidth - vw));
    const docOverflowY = Math.max(0, Math.round(docEl.scrollHeight - vh));
    if (docOverflowX > 1) {
      addFinding({
        kind: "horizontal-overflow",
        selector: "document",
        detail: "horizontal overflow " + docOverflowX + "px at " + vw + "x" + vh,
      });
    }
    if (CHECK_DESKTOP_NO_SCROLL && vw >= 1041 && docOverflowY > 1) {
      addFinding({
        kind: "vertical-overflow",
        selector: "document",
        detail: "vertical overflow " + docOverflowY + "px at " + vw + "x" + vh,
      });
    }

    // 2. Edge clipping on headings & nav controls
    const edgeCandidates = document.querySelectorAll("h1, h2, .page-title, nav a, nav button, .nav-link");
    for (const el of edgeCandidates) {
      if (!isVisible(el) || isAriaHidden(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.left < -1 || r.right > vw + 1) {
        addFinding({
          kind: "edge-clip",
          selector: shortSelector(el),
          detail: "rect [" + Math.round(r.left) + ", " + Math.round(r.right) + "] outside viewport [0, " + vw + "]",
        });
      }
    }

    // 3. Contrast & tiny text on visible direct text nodes
    const skipTags = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "SVG", "CANVAS", "OPTION"]);
    const allEls = document.querySelectorAll("*");
    for (const el of allEls) {
      if (skipTags.has(el.tagName)) continue;
      if (el.closest("svg, canvas")) continue;
      if (isAriaHidden(el) || isDisabled(el) || !isVisible(el)) continue;

      let directText = "";
      for (const child of el.childNodes) {
        if (child.nodeType === 3) {
          const t = (child.nodeValue || "").trim();
          if (t) directText += (directText ? " " : "") + t;
        }
      }
      if (!directText) continue;

      const s = window.getComputedStyle(el);
      const fontSize = parseFloat(s.fontSize) || 16;
      const fontWeight = parseInt(s.fontWeight, 10) || 400;

      if (fontSize < MIN_FONT_PX) {
        addFinding({
          kind: "tiny-text",
          selector: shortSelector(el),
          detail: fontSize.toFixed(1) + "px < " + MIN_FONT_PX + "px (" + directText.slice(0, 32) + ")",
        });
      }

      const fgRaw = parseRgba(s.color);
      if (!fgRaw) continue;
      const bg = effectiveBg(el);
      const fg = blendOver({ r: fgRaw.r, g: fgRaw.g, b: fgRaw.b, a: fgRaw.a * effectiveOpacity(el) }, bg);
      const ratio = contrastRatio(fg, bg);
      const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
      const required = isLarge ? 3.0 : 4.5;
      if (ratio < required) {
        addFinding({
          kind: "contrast",
          selector: shortSelector(el),
          fg: fmtRgb(fg),
          bg: fmtRgb(bg),
          ratio: Number(ratio.toFixed(2)),
          required,
          fontSize: Number(fontSize.toFixed(1)),
          detail: "ratio " + ratio.toFixed(2) + ":1 < " + required.toFixed(1) + ":1 (" + directText.slice(0, 32) + ")",
        });
      }
    }

    // 4. Interactive accessible names
    const interactives = document.querySelectorAll('button, a[href], [role="button"], [role="link"], [role="tab"]');
    for (const el of interactives) {
      if (!isVisible(el) || isAriaHidden(el)) continue;
      if (!accessibleName(el)) {
        addFinding({
          kind: "accessible-name",
          selector: shortSelector(el),
          detail: "interactive element has empty accessible name",
        });
      }
    }

    // 5. Form control labels (placeholder alone does not count)
    const controls = document.querySelectorAll("input, select, textarea");
    for (const el of controls) {
      if (el.tagName === "INPUT") {
        const t = (el.getAttribute("type") || "text").toLowerCase();
        if (t === "hidden" || t === "submit" || t === "button" || t === "reset") continue;
      }
      if (!isVisible(el) || isAriaHidden(el)) continue;
      if (!hasFormLabel(el)) {
        addFinding({
          kind: "unlabeled-input",
          selector: shortSelector(el),
          detail: "form control lacks label/aria-label/aria-labelledby/title",
        });
      }
    }

    // 6. Broken images & missing alt text
    const imgs = document.querySelectorAll("img");
    for (const img of imgs) {
      if (!isVisible(img)) continue;
      const src = (img.getAttribute("src") || "").slice(0, 80);
      if (img.complete && img.naturalWidth === 0) {
        addFinding({
          kind: "broken-image",
          selector: shortSelector(img),
          detail: "image failed to load: " + (src || "<empty src>"),
        });
      }
      const role = (img.getAttribute("role") || "").toLowerCase();
      if (!isAriaHidden(img) && role !== "presentation" && role !== "none" && !img.hasAttribute("alt")) {
        addFinding({
          kind: "missing-alt",
          selector: shortSelector(img),
          detail: "img missing alt attribute: " + (src || "<empty src>"),
        });
      }
    }

    return {
      url: window.location.href,
      title: document.title,
      viewport: vw + "x" + vh,
      docOverflowX,
      docOverflowY,
      findings,
    };
  })()`;
}

function findingKey(f) {
  return [f.viewport || "", f.route || "", f.kind || "", f.selector || "", f.fg || "", f.bg || ""].join("|");
}

function compareWithBaseline(currentFindings, baselineFindings) {
  const baseMap = new Map(baselineFindings.map((f) => [findingKey(f), f]));
  const currMap = new Map(currentFindings.map((f) => [findingKey(f), f]));

  const persistent = [];
  const added = [];
  const resolved = [];

  for (const [k, f] of currMap.entries()) {
    if (baseMap.has(k)) persistent.push(f);
    else added.push(f);
  }
  for (const [k, f] of baseMap.entries()) {
    if (!currMap.has(k)) resolved.push(f);
  }
  return { persistent, new: added, resolved };
}

function joinUrlAndRoute(baseUrl, route) {
  if (!route) return baseUrl;
  if (route.startsWith("#")) {
    const clean = baseUrl.replace(/#.*$/, "");
    return `${clean}${route}`;
  }
  if (/^https?:\/\//i.test(route)) return route;
  return new URL(route, baseUrl).toString();
}

async function launchChrome(chromeBin, width, height) {
  const cdpPort = await pickFreePort();
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), "craft-browser-audit-"));
  const args = [
    "--disable-gpu",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-extensions",
    `--window-size=${width},${height}`,
    "--remote-debugging-address=127.0.0.1",
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${profileDir}`,
    "about:blank",
  ];
  if (path.basename(chromeBin) !== "headless_shell") {
    args.unshift("--headless=new");
  }
  const proc = spawn(chromeBin, args, { stdio: "ignore" });
  return { proc, cdpPort, profileDir };
}

function stopChrome(handle) {
  if (!handle) return;
  try {
    if (handle.proc && handle.proc.pid && handle.proc.exitCode === null) {
      handle.proc.kill("SIGTERM");
    }
  } catch {
    // Ignore if already exited.
  }
  try {
    if (handle.profileDir && fs.existsSync(handle.profileDir)) {
      fs.rmSync(handle.profileDir, { recursive: true, force: true });
    }
  } catch {
    // Best-effort cleanup of ephemeral browser profile.
  }
}

async function runAudit({ url, routes, viewports, desktopNoScroll, minFontPx, chromeBin }) {
  const routeList = routes.length > 0 ? routes : [""];
  const firstVp = viewports[0] || { width: 1440, height: 900 };
  const handle = await launchChrome(chromeBin, firstVp.width, firstVp.height);
  let cdp = null;

  try {
    const wsUrl = await resolvePageWsUrl(`http://127.0.0.1:${handle.cdpPort}`);
    cdp = new CdpClient(wsUrl);
    await cdp.connect();
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Network.enable");
    await cdp.send("Log.enable");

    const runs = [];
    const allFindings = [];

    for (const vp of viewports) {
      const isMobile = vp.width < 1041;
      const auditExpr = buildAuditExpression(minFontPx, desktopNoScroll, vp.width, vp.height);
      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 1,
        mobile: isMobile,
      });

      for (const route of routeList) {
        const targetUrl = joinUrlAndRoute(url, route);
        cdp.drainEvents();
        await cdp.send("Page.navigate", { url: targetUrl });
        await sleep(350);

        // Wait briefly for network-loaded images/fonts to settle.
        await cdp.send("Runtime.evaluate", {
          expression: `new Promise((resolve) => {
            if (document.readyState === "complete") { setTimeout(resolve, 120); return; }
            window.addEventListener("load", () => setTimeout(resolve, 120), { once: true });
            setTimeout(resolve, 1500);
          })`,
          awaitPromise: true,
        });

        const evalRes = await cdp.send("Runtime.evaluate", {
          expression: auditExpr,
          returnByValue: true,
          awaitPromise: true,
        });
        if (evalRes.exceptionDetails) {
          throw new Error(`Audit evaluation failed on ${targetUrl}: ${evalRes.exceptionDetails.text}`);
        }
        const page = evalRes.result ? evalRes.result.value : { findings: [], docOverflowX: 0, docOverflowY: 0 };
        const events = cdp.drainEvents();
        const routeLabel = route || "/";
        const vpLabel = `${vp.width}x${vp.height}`;

        const runtimeFindings = [];
        for (const ev of events) {
          if (ev.method === "Runtime.exceptionThrown") {
            const desc =
              ev.params?.exceptionDetails?.exception?.description ||
              ev.params?.exceptionDetails?.text ||
              "uncaught exception";
            runtimeFindings.push({
              kind: "js-error",
              selector: "window",
              detail: String(desc).slice(0, 160),
            });
          } else if (ev.method === "Runtime.consoleAPICalled" && ev.params?.type === "error") {
            const text = (ev.params.args || []).map((a) => a.value ?? a.description ?? "").join(" ");
            runtimeFindings.push({
              kind: "js-error",
              selector: "console",
              detail: text.slice(0, 160),
            });
          } else if (ev.method === "Log.entryAdded" && ev.params?.entry?.level === "error") {
            runtimeFindings.push({
              kind: "js-error",
              selector: "browser-log",
              detail: String(ev.params.entry.text || "").slice(0, 160),
            });
          } else if (ev.method === "Network.responseReceived") {
            const resp = ev.params?.response;
            if (resp && resp.status >= 400) {
              runtimeFindings.push({
                kind: "http-error",
                selector: "network",
                detail: `${resp.status} ${resp.url}`,
              });
            }
          }
        }

        const tagged = [...(page.findings || []), ...runtimeFindings].map((f) => ({
          ...f,
          route: routeLabel,
          viewport: vpLabel,
        }));
        allFindings.push(...tagged);
        runs.push({
          route: routeLabel,
          viewport: vpLabel,
          docOverflowX: page.docOverflowX || 0,
          docOverflowY: page.docOverflowY || 0,
          findingsCount: tagged.length,
        });
      }
    }

    return {
      url,
      routes: routeList.map((r) => r || "/"),
      viewports: viewports.map((v) => `${v.width}x${v.height}`),
      runs,
      findings: allFindings,
    };
  } finally {
    if (cdp) cdp.close();
    stopChrome(handle);
    // Ensure child process actually exited before returning.
    if (handle.proc && handle.proc.pid && handle.proc.exitCode === null) {
      await sleep(100);
      try {
        if (handle.proc.exitCode === null) handle.proc.kill("SIGKILL");
      } catch {
        // Already gone.
      }
    }
  }
}

async function runSelftest(chromeBin) {
  const goodSvg = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24'%3E%3Crect width='24' height='24' fill='%2334d399'/%3E%3C/svg%3E";
  const goodCss = `
    body { margin: 0; font-family: system-ui, sans-serif; font-size: 16px; background: #050608; color: #f4f6fa; }
    main { padding: 16px; max-width: 100%; box-sizing: border-box; }
    h1 { font-size: 24px; margin: 0 0 12px; }
    button { background: #1e293b; color: #f8fafc; border: 1px solid #475569; padding: 8px 12px; font-size: 14px; }
    label { display: block; margin-top: 12px; color: #e2e8f0; }
    input { background: #0f172a; color: #f8fafc; border: 1px solid #475569; padding: 6px 8px; }
  `;
  const badCss = `
    body { margin: 0; font-family: system-ui, sans-serif; font-size: 16px; background: #555555; color: #666666; }
    .wide { width: 900px; height: 24px; background: #555555; color: #666666; }
    button.icon-only { width: 24px; height: 24px; padding: 0; }
  `;
  const goodHtml = `<!DOCTYPE html><html lang="en" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Good</title><link rel="stylesheet" href="/good.css"></head><body><main><h1>Healthy Console</h1><p>High contrast readable text.</p><button type="button">Save changes</button><label for="q">Filter</label><input id="q" type="text" placeholder="Filter rows"><img src="${goodSvg}" alt="Status indicator" width="24" height="24"></main></body></html>`;
  const badHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Bad</title><link rel="stylesheet" href="/bad.css"></head><body><div class="wide">Low contrast wide block</div><button type="button" class="icon-only"></button><input type="text" placeholder="Search"><img src="/missing.png" width="24" height="24"></body></html>`;

  const server = http.createServer((req, res) => {
    const reqPath = (req.url || "/").split("?")[0];
    if (reqPath === "/good") {
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:",
      });
      res.end(goodHtml);
    } else if (reqPath === "/good.css") {
      res.writeHead(200, { "Content-Type": "text/css; charset=utf-8" });
      res.end(goodCss);
    } else if (reqPath === "/bad") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(badHtml);
    } else if (reqPath === "/bad.css") {
      res.writeHead(200, { "Content-Type": "text/css; charset=utf-8" });
      res.end(badCss);
    } else {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("not found");
    }
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "craft-browser-selftest-"));
  const baselinePath = path.join(tmpDir, "baseline.json");

  try {
    const viewports = [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ];

    // 1. Positive control: strict-CSP clean page passes both viewports.
    const goodReport = await runAudit({
      url: `${baseUrl}/good`,
      routes: [],
      viewports,
      desktopNoScroll: false,
      minFontPx: 10,
      chromeBin,
    });
    if (goodReport.findings.length > 0) {
      throw new Error(`Positive control unexpectedly failed: ${JSON.stringify(goodReport.findings)}`);
    }

    // 2. Negative control: catches contrast, accessible-name, unlabeled-input, broken-image/missing-alt, horizontal-overflow.
    const badReport = await runAudit({
      url: `${baseUrl}/bad`,
      routes: [],
      viewports,
      desktopNoScroll: false,
      minFontPx: 10,
      chromeBin,
    });
    const kinds = new Set(badReport.findings.map((f) => f.kind));
    for (const expected of ["contrast", "accessible-name", "unlabeled-input", "broken-image", "missing-alt", "horizontal-overflow"]) {
      if (!kinds.has(expected)) {
        throw new Error(`Negative control missed '${expected}' (saw: ${Array.from(kinds).join(", ")})`);
      }
    }

    // 3. Baseline -> Verify control: bad baseline vs good verify reports 0 new, 0 persistent, >=5 resolved.
    fs.writeFileSync(baselinePath, JSON.stringify(badReport, null, 2));
    const saved = JSON.parse(fs.readFileSync(baselinePath, "utf8"));
    const diff = compareWithBaseline(goodReport.findings, saved.findings || []);
    if (diff.new.length !== 0 || diff.persistent.length !== 0 || diff.resolved.length < 5) {
      throw new Error(
        `Baseline/verify diff mismatch: new=${diff.new.length} persistent=${diff.persistent.length} resolved=${diff.resolved.length}`
      );
    }

    console.log(
      `BROWSER_AUDIT_SELFTEST: PASS (strict-CSP positive=0, negative caught ${kinds.size} classes, resolved=${diff.resolved.length})`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    await new Promise((resolve) => server.close(resolve));
  }
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`Error: ${err.message}`);
    console.error(USAGE);
    process.exit(2);
  }

  if (opts.help) {
    process.stdout.write(USAGE);
    process.exit(0);
  }

  checkNodeVersion();

  const chromeBin = findChromeBin(opts.chrome);
  if (!chromeBin) {
    console.log("BROWSER_AUDIT: UNOBSERVABLE (no chromium/google-chrome/headless_shell binary found)");
    process.exit(2);
  }

  if (opts.selftest) {
    try {
      await runSelftest(chromeBin);
      process.exit(0);
    } catch (err) {
      console.error(`BROWSER_AUDIT_SELFTEST: FAIL (${err.message})`);
      process.exit(1);
    }
  }

  if (!opts.url) {
    console.error("Error: --url <url> is required (or pass --selftest)");
    console.error(USAGE);
    process.exit(2);
  }

  // Reachability probe so unreachable targets report UNOBSERVABLE (exit 2), not FAIL.
  try {
    const probeUrl = joinUrlAndRoute(opts.url, opts.routes[0] || "");
    await fetch(probeUrl.replace(/#.*$/, ""), { method: "GET" });
  } catch (err) {
    console.log(`BROWSER_AUDIT: UNOBSERVABLE (target unreachable: ${err.message})`);
    process.exit(2);
  }

  const report = await runAudit({
    url: opts.url,
    routes: opts.routes,
    viewports: opts.viewports,
    desktopNoScroll: opts.desktopNoScroll,
    minFontPx: opts.minFontPx,
    chromeBin,
  });

  if (opts.baseline) {
    fs.mkdirSync(path.dirname(path.resolve(opts.baseline)), { recursive: true });
    fs.writeFileSync(opts.baseline, JSON.stringify(report, null, 2));
    console.log(`BROWSER_AUDIT_BASELINE: SAVED (${report.findings.length} findings -> ${opts.baseline})`);
  }

  let diff = null;
  if (opts.verify) {
    if (!fs.existsSync(opts.verify)) {
      console.log(`BROWSER_AUDIT: UNOBSERVABLE (baseline file not found: ${opts.verify})`);
      process.exit(2);
    }
    const baseData = JSON.parse(fs.readFileSync(opts.verify, "utf8"));
    diff = compareWithBaseline(report.findings, baseData.findings || []);
    report.verify = {
      baseline: opts.verify,
      persistent: diff.persistent.length,
      new: diff.new.length,
      resolved: diff.resolved.length,
      newFindings: diff.new,
      persistentFindings: diff.persistent,
      resolvedFindings: diff.resolved,
    };
  }

  if (opts.out) {
    fs.mkdirSync(path.dirname(path.resolve(opts.out)), { recursive: true });
    fs.writeFileSync(opts.out, JSON.stringify(report, null, 2));
  }

  for (const r of report.runs) {
    console.log(
      `${r.findingsCount === 0 ? "PASS" : "FAIL"}: ${r.viewport.padEnd(10)} ${r.route.padEnd(28)} overflow=${r.docOverflowY}px/${r.docOverflowX}px findings=${r.findingsCount}`
    );
  }

  if (diff) {
    console.log(
      `VERIFY_DIFF: new=${diff.new.length} persistent=${diff.persistent.length} resolved=${diff.resolved.length}`
    );
  }

  if (report.findings.length > 0) {
    const sample = report.findings.slice(0, 25);
    for (const f of sample) {
      console.log(`  [${f.kind}] ${f.viewport} ${f.route} ${f.selector}: ${f.detail}`);
    }
    if (report.findings.length > sample.length) {
      console.log(`  ... and ${report.findings.length - sample.length} more finding(s)`);
    }
  }

  const failed = diff && opts.failOnRegressionOnly ? diff.new.length > 0 : report.findings.length > 0;
  console.log(`BROWSER_AUDIT: ${failed ? "FAIL" : "PASS"} (${report.findings.length} finding(s) across ${report.runs.length} run(s))`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(`BROWSER_AUDIT: FAIL (${err.message})`);
  process.exit(1);
});
