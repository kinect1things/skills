---
name: black-glass-landing
description: >-
  Build sleek, topic-isolated infrastructure and platform consoles built on a
  matte obsidian glass architecture with a matching White Transparent
  Glass counterpart. Features a zero-left-pane landing page of compact 3x2
  frosted-glass product squares (corner registration brackets, single-line
  posture strip, direct footer quick-jumps), topic-isolated inner workspaces
  whose left rail appears only inside a selected product, 4 clean selectable
  backdrops (Matte, Dots, Horizon, Topology), and strict-CSP zero-CDN CSS
  ready for Rust Askama/HTMX or React/Vite apps.
---

# Black Glass Landing — Topic-Isolated Product-Squares Skill

A reusable design system and starter template for multi-module infrastructure consoles (CMDB, DNS/DHCP/NTP, Identity/SSO, Alert Mail, KMS/PKI, Storage, Cluster Ops) that need **executive clarity without dashboard bloat**.

## Progressive Disclosure Map

| Need | File |
|---|---|
| **Drop-in CSS tokens, Black/White Glass & 4 backdrops** | [references/tokens-and-themes.css](references/tokens-and-themes.css) |
| **Config-driven interactive starter template** | [templates/console-starter.html](templates/console-starter.html) |

---

## 1. Core Architectural Rules

1. **Zero Left Pane + Balanced 3-Band Landing Page (`/`):**
   - The landing page uses a clean 3-band vertical rhythm separated by luminous hairline `.band-divider` labels (`TOPICS` and `LIVE SIGNALS`):
     1. **Top Utility Bar (`44px`):** Clean brand mark + clickable **`⊞ Platform Console ▾`** dropdown popover (`All Topics (/)` + 2×3 topic grid + `Activity` / `Topology`), right-aligned **`Site: <name> ▾`** scope selector, `Downloads`, `</> API`, `Settings` *(global appliance settings)*, and a clickable **Top-Right User Profile Dropdown (`<operator> ▾`)** housing **all user-relevant personal settings** (`Profile`, `Passkeys`, `Sessions`, `Tokens`, `Appearance`, `Sign Out`).
     2. **Band 1 — 5-Card Executive KPI Header:** High-signal summary cards (`Assets`, `Agents`, centered live-ticking `Time` card with subtle emerald top rim, `Tickets`, `Incidents`) that naturally drop the 6 topic squares into the visual center.
     3. **Band 2 — `TOPICS` (3×2 Machined 3D Glass Squares):** Compact `248px` `.hud-module` cards with physical top/bottom bevel depth, subtle pointer-driven 3D perspective tilt (`±3.5°`), cursor-tracking optical glass sheen, and `inset-2` corner registration brackets.
     4. **Band 3 — `LIVE SIGNALS` (Complimentary Bottom Telemetry + Scrollable Activity):** Compact 3-card telemetry row (including circular SVG SLA gauge) + full-width internally scrollable **Recent Activity** table (`flex-1 min-h-0`, whisper-soft row hairlines) filling the exact viewport down to a slim operational **Footer** (`Version · Node` on left; `Docs · API · System Status · License` on right—zero marketing taglines).
2. **Topic-Isolated Inner Workspaces:**
   - Clicking a tile (or one of its bottom quick-jump links) enters **only that product's workspace**.
   - **Breadcrumbs:** Standardize every inner workspace header to `Org (Site) > Topic (Subject)` (or `Org (Global) > Topic (Subject)` for org-wide topics).
   - **1-Word Left Rail Subjects:** The left navigation rail (`224–248px`) appears *only* inside a workspace and lists strictly that topic's sub-pages as grammatically parallel **1-word subjects** (`Physical / Virtual / Network`)—never cross-domain clutter. Keep `Profile` and every user-relevant personal setting strictly inside the **top-right User Profile dropdown**, never duplicated in workspace left rails.
   - **4-Part Subject Page Cadence:**
     1. **Header:** `24px` title + plain-English subtitle (zero storage/DB jargon like `"SQLite-backed"`, zero `"Signed & Verified"` badges) + **1** primary CTA *(prerequisite-aware: steers to missing prerequisite when empty)*.
     2. **At-a-Glance Strip:** Compact live posture metrics (`0` on clean boot, never hardcoded demo counts).
     3. **Visual (Optional):** Simple chart or diagram *only* when it adds real operational signal.
     4. **Data Table:** `13px` sans-serif table with frosted-glass **`⋮` / `...` row action menus** and **Object-Graph Cross-Linking** (every entity name/count links to its detail page—never dead plain text).
   - **Page vs. Tab vs. Section vs. Drawer:**
     - **Page (Left Rail):** Distinct operator workflow with its own primary table, canvas, or workspace.
     - **Tab (Horizontal Underline Bar):** Closely related views of the same subject (no pill clutter).
     - **Section (2-Column Glass Card):** Groups 4–8 related fields inside detail/edit views so forms never become flat scrolling walls.
     - **Drawer:** One-off create/edit/export actions (`+ Add`, `Export`) and **type-to-confirm impact drawers** on critical deletes (showing downstream blast radius, verified server-side).
   - Global platform settings (`Appliance Admin`) live in the top bar so all 6 landing tiles stay pure operational products.
3. **Concentric Topology View (`/topology`):**
   - Accessible from the `Platform Console ▾` popover footer (`Topology`), keeping the top bar uncluttered.
   - **Concentric Calibration Rings:** `Core → Fabric → Metal → Workloads` on an interactive zoom/pan/drag HTML5 canvas with a right-hand frosted-glass Node Inspector.
   - **Inventory-Driven `AssetKind` Icons:** Every node medallion renders a crisp vector glyph matching its Inventory asset type (Hypervisor, Storage, Network, UPS, DNS, NTP, Identity, Mail, Service/VM, Appliance, Case) rather than generic dots.
   - **`Hide | Fade` Filter Mode:** Topic filters (`All`, `Metal`, `Fabric`, `Workloads`, `Signals`) default to **Hide** (non-matching nodes disappear from view) with a `Hide | Fade` toggle for operators who prefer dimmed context.
   - **Seen-Traffic Sprites:** Edge sprites animate *only* on links with observed traffic (`seenRps > 0`), scaling pulse count and speed to observed rate; idle structural links (`seenRps === 0`) stay quiet. Clicking **Simulate Outage Cascade** ripples crimson blast-radius waves across all multi-hop downstream dependents.
4. **Surgical Copy:**
   - **No `Thing & Thing` Titles:** Use single, crisp nouns for page titles, left-rail subjects, tabs, and menu items (`Activity`, `Security`, `Passkeys`, `Sessions`, `Tokens`, `Appearance`)—never compound `A & B` titles. Spell out asset/entity names on primary chips instead of opaque codes.
   - Inside each tile: top-left `38px` rounded-xl icon + top-right `↗` cue; middle `20px` title + **1 single-line** plain description + **1 single monospace status line** with a `6px` dot; bottom hairline divider with 3–4 quiet quick-jump links + `Open →`.
   - **Monochrome Frosted-Glass Controls (Zero Neon Glow):** Unify primary, secondary, and inline buttons in crisp frosted-glass monochrome. Never use loud colored pill stickers (`bg-red-500/20`, bright red theme buttons), neon button glows, or 3-line paragraphs inside tiles.
   - **Clean Enterprise Tables:** Use sans-serif body text for tables (reserve monospace + `tabular-nums` for IDs, IPs, hashes, timestamps, and counts) and standardized frosted-glass **`...` ellipsis row action menus** instead of cluttered inline button rows.
   - **Empty by Default:** Fresh installs start empty with clear, quiet empty states—demo/fixture data is strictly opt-in (e.g., `--demo`).
   - Keep `p-6` inner padding so `inset-2` corner registration brackets (`9px × 9px`) never collide with text.

---

## 2. Two Frosted Glass Themes + Four Clean Backdrops

Toggle orthogonally via HTML attributes on the root container (`data-glass` and `data-bg`):

| Attribute | Values | Notes |
|---|---|---|
| `data-glass` | `dark` *(default)* · `light` | `dark` = matte obsidian (`#000000` canvas, `rgba(8,8,10,0.70)` glass, `#FAFAFA`/`#A1A1AA`/`#71717A` zinc scale). `light` = inverted zinc White Transparent Glass (`#F4F4F5` canvas, `rgba(255,255,255,0.72)` glass, `#09090B`/`#52525B` ink). |
| `data-bg` | `topology-horizon` *(default — combined Topology arcs + Horizon glow)* · `matte` · `dots` · `horizon` · `topology` | Configured inside `Settings → Themes` (never cluttering the top bar). Replace generic names with domain-relevant theme names when adapting to a product. |

---

## 3. Quick Adoption

- **Static / Prototype / Demo:** Copy [templates/console-starter.html](templates/console-starter.html) and edit the `WORKSPACES` object.
- **Rust `Askama + HTMX + SSE` (Strict CSP `style-src 'self'`):** Copy [references/tokens-and-themes.css](references/tokens-and-themes.css) into `static/`—zero inline `style="..."` or external CDNs required.
- **React / Vite / Tailwind:** Import [references/tokens-and-themes.css](references/tokens-and-themes.css) in `src/index.css` and wrap landing tiles with `.hud-module` + `.brk` corner spans.
