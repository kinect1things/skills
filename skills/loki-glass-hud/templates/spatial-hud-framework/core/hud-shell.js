/**
 * Jarvis Spatial Glass HUD — Config-Driven Universal Shell Engine
 * Zero hardcoded domain strings. Pass any domain config to morph the entire app.
 */
import { HudStage3D } from './hud-stage-3d.js';
import { HudDataAdapter } from './hud-data-adapter.js';

function hslToRgb(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return { r: Math.round(255 * f(0)), g: Math.round(255 * f(8)), b: Math.round(255 * f(4)) };
}
const rgbToHex = ({ r, g, b }) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');

export class SpatialHudApp {
  constructor({ domainConfigs, initialDomainKey }) {
    this.domainConfigs = domainConfigs;
    this.domainKey = initialDomainKey || Object.keys(domainConfigs)[0];
    this.activeRouteId = 'overview';
    this.activeEntityIdx = 0;
    this.tableFilter = 'all';
    this.tableQuery = '';
    this.timeWindow = 'live';
    this.audioEnabled = false;
    this.audioCtx = null;
    this.radialTargetIdx = 0;

    this.stage = new HudStage3D({
      canvas: document.getElementById('three-canvas'),
      labelsLayer: document.getElementById('node-labels-layer'),
      onSelectEntity: (idx, opts) => this.selectEntity(idx, opts),
      onContextEntity: (x, y, idx) => this.openRadialMenu(x, y, idx),
    });

    this._bindGlobalControls();
    this.loadDomain(this.domainKey);
    this._startClock();
  }

  playTone(kind = 'tick') {
    if (!this.audioEnabled) return;
    try {
      if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = kind === 'chime' ? 'sine' : 'triangle';
      if (kind === 'chime') {
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(510, now + 0.14);
        gain.gain.setValueAtTime(0.03, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
        osc.connect(gain); gain.connect(this.audioCtx.destination);
        osc.start(now); osc.stop(now + 0.23);
      } else {
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.exponentialRampToValueAtTime(840, now + 0.045);
        gain.gain.setValueAtTime(0.02, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
        osc.connect(gain); gain.connect(this.audioCtx.destination);
        osc.start(now); osc.stop(now + 0.065);
      }
    } catch { /* audio blocked */ }
  }

  /**
   * Hot-swap the entire domain configuration at runtime (brand, routes, 3D archetype,
   * color theme, entities, intentional offshoots, workers, ledger, and commands).
   */
  loadDomain(key) {
    const raw = this.domainConfigs[key];
    if (!raw) return;
    this.domainKey = key;
    this.adapter?.disconnect();
    this.adapter = new HudDataAdapter(raw, raw.transportOptions || { transport: 'mock' });
    this.adapter.subscribe((ev) => {
      this.config = ev.config || this.adapter.config;
      if (ev.tone) this.playTone(ev.tone);
      if (ev.burst || ev.type === 'pulse') this.stage.pulse(1.4);
      this.renderAll();
    });
    this.adapter.connect();
    this.config = this.adapter.config;
    this.activeEntityIdx = 0;
    this.tableFilter = 'all';

    // Apply domain defaults (theme & 3D archetype)
    this.applyThemePreset(this.config.defaults?.theme || 'gold');
    this.setArchetype(this.config.defaults?.archetype || 'temporal-loom');
    document.title = `${this.config.brand.name} // ${this.config.brand.subtitle}`;
    document.getElementById('brand-name').textContent = this.config.brand.name;

    // Sync domain selector pills in Settings Card
    document.querySelectorAll('[data-domain-opt]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.domainOpt === key));
    });

    this.renderNav();
    this.renderDockActions();
    this.renderAll();
    this.updateEnvReadout();
    this.navigate(this.config.routes[0].id, { silent: true });
    this.setInspectorOpen(false);
  }

  renderDockActions() {
    const host = document.getElementById('dock-actions');
    const actions = this.config.globalActions || [];
    host.innerHTML = '';
    actions.forEach((act) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `hud-btn ${act.primary ? 'hud-btn--primary' : 'hud-btn--ghost'}`;
      btn.textContent = act.label;
      btn.addEventListener('click', () => this.adapter.dispatchAction(act.id, this.activeEntityIdx));
      host.appendChild(btn);
    });
  }

  updateEnvReadout() {
    const el = document.getElementById('hud-env-readout');
    if (!el || !this.config) return;
    const env = this.config.brand.env || 'PROD';
    const transport = (this.adapter?.transport || 'mock').toUpperCase();
    el.innerHTML = `${env} · ${transport}<br />WINDOW: ${this.timeWindow.toUpperCase()} · ${this.config.entities.length} NODES`;
  }

  renderNav() {
    const nav = document.getElementById('nav-pills');
    nav.innerHTML = '';
    this.config.routes.forEach((r, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nav-link';
      btn.dataset.nav = r.id;
      btn.innerHTML = `<span class="nav-link__idx">0${idx + 1}</span><span>${r.label}</span>`;
      btn.addEventListener('click', () => this.navigate(r.id));
      nav.appendChild(btn);
    });
  }

  navigate(routeId, { silent = false } = {}) {
    const route = this.config.routes.find((r) => r.id === routeId) || this.config.routes[0];
    this.activeRouteId = route.id;
    this.closeRadialMenu();
    if (!silent) this.playTone('tick');

    document.body.setAttribute('data-route', route.kind);
    this.stage.setRouteKind(route.kind);

    document.querySelectorAll('.nav-link').forEach((l) => {
      if (l.dataset.nav === route.id) l.setAttribute('aria-current', 'page');
      else l.removeAttribute('aria-current');
    });

    document.querySelectorAll('.view').forEach((v) => {
      v.setAttribute('data-active', String(v.id === `view-${route.kind}`));
    });

    this._renderRouteHeaders(route);
  }

  _renderRouteHeaders(route) {
    const brand = this.config.brand.name;
    if (route.kind === 'table') {
      document.getElementById('table-bc').innerHTML = `<button type="button" class="breadcrumb-link" id="bc-home-t">${brand}</button> / ${route.label.toUpperCase()}`;
      document.getElementById('bc-home-t').addEventListener('click', () => this.navigate(this.config.routes[0].id));
      document.getElementById('table-title').textContent = route.title || route.label;
      document.getElementById('table-sub').textContent = route.description || '';
    } else if (route.kind === 'ledger') {
      document.getElementById('ledger-bc').innerHTML = `<button type="button" class="breadcrumb-link" id="bc-home-l">${brand}</button> / ${route.label.toUpperCase()}`;
      document.getElementById('bc-home-l').addEventListener('click', () => this.navigate(this.config.routes[0].id));
      document.getElementById('ledger-title').textContent = route.title || route.label;
      document.getElementById('ledger-sub').textContent = route.description || '';
    } else if (route.kind === 'grid') {
      document.getElementById('grid-bc').innerHTML = `<button type="button" class="breadcrumb-link" id="bc-home-g">${brand}</button> / ${route.label.toUpperCase()}`;
      document.getElementById('bc-home-g').addEventListener('click', () => this.navigate(this.config.routes[0].id));
      document.getElementById('grid-title').textContent = route.title || route.label;
      document.getElementById('grid-sub').textContent = route.description || '';
    }
  }

  selectEntity(idx, { flyTo = false, openDrawer = false } = {}) {
    if (!this.config.entities[idx]) return;
    this.activeEntityIdx = idx;
    this.stage.selectEntity(idx, { flyTo });
    this.playTone('tick');
    this.renderOverview();
    this.updateMicroHud();
    if (openDrawer) this.openEntityInspector(idx);
  }

  renderAll() {
    this.stage.setEntities(this.config.entities, this.activeEntityIdx);
    this.renderOverview();
    this.renderTable();
    this.renderLedger();
    this.renderGrid();
    this.updateMicroHud();
    const curRoute = this.config.routes.find((r) => r.id === this.activeRouteId) || this.config.routes[0];
    this._renderRouteHeaders(curRoute);
  }

  renderOverview() {
    const cfg = this.config;
    document.getElementById('ov-list-title').textContent = cfg.labels.entitiesPlural;
    const isLoom = this.stage.archetype === 'temporal-loom';
    document.getElementById('ov-list-count').textContent = isLoom
      ? `${Math.min(4, cfg.entities.length)} RINGS LIVE`
      : `${cfg.entities.length} ACTIVE`;

    const list = document.getElementById('overview-entities');
    list.innerHTML = '';
    cfg.entities.slice(0, 4).forEach((ent, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `hud-inner hud-inner--interactive list-row ${i === this.activeEntityIdx ? 'hud-inner--active' : ''}`;
      const dot = ent.status === 'warn' ? 'status-dot--warn' : ent.status === 'alert' ? 'status-dot--alert' : '';
      const offCount = (ent.offshoots || []).length + (ent.status === 'alert' && !(ent.offshoots || []).some((o) => o.severity === 'alert') ? 1 : 0);
      btn.innerHTML = `
        <div>
          <div class="list-row__name hud-mono">${ent.name}</div>
          <div class="list-row__sub">${ent.group} · ${ent.latency}${offCount ? ` · ${offCount} offshoot` : ''}</div>
        </div>
        <span class="status-dot ${dot}" title="${ent.statusLabel}"></span>
      `;
      btn.addEventListener('click', () => this.selectEntity(i, { flyTo: true }));
      list.appendChild(btn);
    });

    // Scaling link: "View all N →" when more than 4 entities exist
    const viewAllBtn = document.getElementById('ov-view-all');
    const tableRoute = cfg.routes.find((r) => r.kind === 'table');
    if (cfg.entities.length > 4 && tableRoute) {
      viewAllBtn.style.display = 'flex';
      viewAllBtn.firstElementChild.textContent = `View all ${cfg.entities.length} ${cfg.labels.entitiesPlural}`;
      viewAllBtn.onclick = () => this.navigate(tableRoute.id);
    } else {
      viewAllBtn.style.display = 'none';
    }

    const cur = cfg.entities[this.activeEntityIdx] || cfg.entities[0];
    document.getElementById('ov-node-label').textContent = `${cur.name}`;
    const st = document.getElementById('ov-status-text');
    st.textContent = cur.statusLabel.toUpperCase();
    st.style.color = cur.status === 'ok' ? 'var(--hud-ok)' : cur.status === 'warn' ? 'var(--hud-warn)' : 'var(--hud-alert)';

    // Fleet Health Mini Circular Dial
    const avgHealth = Math.round(cfg.entities.reduce((acc, e) => acc + parseFloat(e.health || 95), 0) / cfg.entities.length);
    const fCirc = 2 * Math.PI * 17;
    const fOff = fCirc * (1 - avgHealth / 100);
    document.getElementById('fleet-health-dial').innerHTML = `
      <circle cx="22" cy="22" r="17" fill="none" stroke="rgba(var(--hud-accent-rgb), 0.16)" stroke-width="3" />
      <circle cx="22" cy="22" r="17" fill="none" stroke="var(--hud-accent)" stroke-width="3" stroke-dasharray="${fCirc.toFixed(1)}" stroke-dashoffset="${fOff.toFixed(1)}" transform="rotate(-90 22 22)" />
      <text x="22" y="25" text-anchor="middle" fill="var(--hud-text)" font-size="9.5" font-family="JetBrains Mono, monospace">${avgHealth}</text>
    `;

    // Segmented 14-LED Telemetry Bar Meters
    const makeLedBar = (pct, tone) => {
      const lit = Math.max(1, Math.min(14, Math.round((pct / 100) * 14)));
      const cls = tone === 'alert' ? 'led-seg--alert' : tone === 'warn' ? 'led-seg--warn' : 'led-seg--on';
      return `<div class="led-bar">${Array.from({ length: 14 }, (_, idx) => `<span class="led-seg ${idx < lit ? cls : ''}"></span>`).join('')}</div>`;
    };
    const healthNum = parseFloat(cur.health) || 95;
    const tpNum = Math.min(100, Math.round((parseFloat(cur.throughput) || 1) * 28));
    const latNum = Math.min(100, Math.max(8, Math.round((parseFloat(cur.latency) || 5) * 2.2)));
    document.getElementById('ov-kv').innerHTML = `
      <div class="led-row">
        <div class="led-row__top hud-mono"><span style="color:var(--hud-text-secondary);">Health Score</span><span>${cur.health}%</span></div>
        ${makeLedBar(healthNum, cur.status)}
      </div>
      <div class="led-row">
        <div class="led-row__top hud-mono"><span style="color:var(--hud-text-secondary);">${cfg.labels.throughput}</span><span>${cur.throughput} ${cfg.labels.throughputUnit}</span></div>
        ${makeLedBar(tpNum, 'ok')}
      </div>
      <div class="led-row">
        <div class="led-row__top hud-mono"><span style="color:var(--hud-text-secondary);">${cfg.labels.primaryMetric}</span><span>${cur.primaryMetric}${cfg.labels.primaryUnit}</span></div>
        ${makeLedBar(latNum, cur.status)}
      </div>
    `;

    // Dual Concentric Radial Dials (Health % & Load/Flux)
    const makeRadialDial = (pct, valueText, label, colorVar) => {
      const c = 2 * Math.PI * 24;
      const off = c * (1 - Math.max(0, Math.min(100, pct)) / 100);
      return `
        <div class="hud-inner fui-dial-card">
          <svg class="fui-dial-svg" viewBox="0 0 64 64">
            <circle cx="32" cy="32" r="28" fill="none" stroke="rgba(var(--hud-accent-rgb), 0.14)" stroke-width="1" stroke-dasharray="3 4" />
            <circle cx="32" cy="32" r="24" fill="none" stroke="rgba(var(--hud-accent-rgb), 0.14)" stroke-width="4" />
            <circle cx="32" cy="32" r="24" fill="none" stroke="${colorVar}" stroke-width="4" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 32 32)" />
            <text x="32" y="35" text-anchor="middle" fill="var(--hud-text)" font-size="10.5" font-family="JetBrains Mono, monospace">${valueText}</text>
          </svg>
          <span class="fui-dial-label">${label}</span>
        </div>
      `;
    };
    const hColor = cur.status === 'alert' ? 'var(--hud-alert)' : cur.status === 'warn' ? 'var(--hud-warn)' : 'var(--hud-ok)';
    document.getElementById('node-radial-dials').innerHTML =
      makeRadialDial(healthNum, `${Math.round(healthNum)}%`, 'NODE HEALTH', hColor) +
      makeRadialDial(tpNum, `${cur.throughput}`, cfg.labels.throughput.toUpperCase(), 'var(--hud-accent)');

    // Real Dotted-Matrix Wave Plot
    this._renderSparkline(cur);

    // Indexed Square Channel Switches (01 02 03 04) + Live Activity & Alerts Stream
    const chanHost = document.getElementById('channel-switches');
    chanHost.innerHTML = '';
    cfg.entities.slice(0, 4).forEach((ent, i) => {
      const cb = document.createElement('button');
      cb.type = 'button';
      cb.className = 'chan-btn';
      cb.textContent = `0${i + 1}`;
      cb.title = `Select ${ent.name}`;
      cb.setAttribute('aria-pressed', String(i === this.activeEntityIdx));
      cb.addEventListener('click', () => this.selectEntity(i, { flyTo: true }));
      chanHost.appendChild(cb);
    });

    const feed = document.getElementById('ov-alerts-feed');
    const ledgerRoute = cfg.routes.find((r) => r.kind === 'ledger');
    document.getElementById('alerts-count').textContent = `Open full ledger (${cfg.ledger.length})`;
    feed.innerHTML = cfg.ledger.slice(0, 3).map((ev) => `
      <button type="button" class="hud-inner hud-inner--interactive alert-item">
        <div class="alert-item__top"><span>${ev.tag}</span><span style="color:var(--hud-text-muted);">${ev.time}</span></div>
        <div class="alert-item__title">${ev.title}</div>
      </button>
    `).join('');
    feed.querySelectorAll('.alert-item').forEach((item) => {
      item.addEventListener('click', () => { if (ledgerRoute) this.navigate(ledgerRoute.id); });
    });
    const viewLedgerBtn = document.getElementById('ov-view-ledger');
    viewLedgerBtn.onclick = () => { if (ledgerRoute) this.navigate(ledgerRoute.id); };
  }

  _renderSparkline(entity) {
    const cfg = this.config;
    const baseSeries = entity.series || [1.0, 1.1, 1.05, 1.2, 1.18, 1.25, 1.22, 1.3];
    const windowScale = { live: 1.0, '15m': 0.96, '1h': 0.91, '6h': 0.84, '24h': 0.78 }[this.timeWindow] || 1.0;
    const series = baseSeries.map((v, i) => Number((v * (windowScale + (i / baseSeries.length) * (1 - windowScale))).toFixed(2)));
    const maxV = Math.max(...series) * 1.12;
    const minV = Math.min(...series) * 0.85;
    const span = Math.max(0.01, maxV - minV);

    document.getElementById('spark-title').textContent = `${cfg.labels.throughput} (${this.timeWindow.toUpperCase()})`;
    document.getElementById('spark-peak').textContent = `PEAK ${Math.max(...series)} ${cfg.labels.throughputUnit}`;

    const w = 260, h = 68, px = 8, py = 8;
    const pts = series.map((val, i) => {
      const x = px + (i / (series.length - 1)) * (w - px * 2);
      const y = h - py - ((val - minV) / span) * (h - py * 2);
      return [x, y];
    });
    const poly = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const area = `${px},${h - py} ${poly} ${w - px},${h - py}`;

    // Dotted vertical matrix columns under the wave (FUI dotted-mesh style)
    let dots = '';
    pts.forEach(([x, y]) => {
      for (let dy = h - py; dy >= y; dy -= 6) {
        dots += `<circle cx="${x.toFixed(1)}" cy="${dy.toFixed(1)}" r="1.2" fill="var(--hud-accent)" opacity="0.45" />`;
      }
      dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.2" fill="var(--hud-accent)" />`;
    });

    document.getElementById('sparkline-svg').innerHTML = `
      <defs>
        <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--hud-accent)" stop-opacity="0.22" />
          <stop offset="100%" stop-color="var(--hud-accent)" stop-opacity="0.0" />
        </linearGradient>
      </defs>
      <line x1="${px}" y1="${h - py}" x2="${w - px}" y2="${h - py}" stroke="rgba(var(--hud-accent-rgb), 0.22)" stroke-width="1" />
      <polygon points="${area}" fill="url(#sparkFill)" />
      ${dots}
      <polyline points="${poly}" fill="none" stroke="var(--hud-accent)" stroke-width="1.4" />
    `;
  }

  renderTable() {
    const cfg = this.config;
    document.getElementById('th-entity').textContent = cfg.labels.entitySingular;
    document.getElementById('th-group').textContent = cfg.labels.groupLabel;
    document.getElementById('th-primary').textContent = cfg.labels.primaryMetric;
    document.getElementById('th-throughput').textContent = cfg.labels.throughput;

    const tbody = document.getElementById('table-tbody');
    const q = this.tableQuery.toLowerCase().trim();
    const rows = cfg.entities
      .map((ent, origIdx) => ({ ent, origIdx }))
      .filter(({ ent }) => this.tableFilter === 'all' || (this.tableFilter === 'nominal' ? ent.status === 'ok' : ent.status !== 'ok'))
      .filter(({ ent }) => !q || ent.name.toLowerCase().includes(q) || ent.group.toLowerCase().includes(q) || ent.statusLabel.toLowerCase().includes(q));

    tbody.innerHTML = rows.map(({ ent, origIdx }) => {
      const dot = ent.status === 'warn' ? 'status-dot--warn' : ent.status === 'alert' ? 'status-dot--alert' : '';
      return `
        <tr data-orig-idx="${origIdx}">
          <td class="hud-mono" style="font-weight:500;">${ent.name}</td>
          <td style="color:var(--hud-text-secondary);">${ent.group}</td>
          <td><span class="status-dot ${dot}" style="margin-right:8px;"></span>${ent.statusLabel}</td>
          <td class="num hud-mono">${ent.primaryMetric}${cfg.labels.primaryUnit}</td>
          <td class="num hud-mono">${ent.throughput} ${cfg.labels.throughputUnit}</td>
          <td class="num hud-mono" style="color:var(--hud-accent);">${ent.latency}</td>
        </tr>`;
    }).join('');

    tbody.querySelectorAll('tr').forEach((tr) => {
      tr.addEventListener('click', () => {
        const idx = Number(tr.dataset.origIdx);
        if (idx < 4) this.activeEntityIdx = idx;
        this.updateMicroHud();
        this.openEntityInspector(idx);
      });
    });
  }

  renderLedger() {
    document.getElementById('ledger-list').innerHTML = this.config.ledger.map((e) => `
      <div class="tl-item">
        <div class="hud-mono" style="font-size:0.74rem;color:var(--hud-text-muted);">${e.time} UTC</div>
        <div class="tl-dot"></div>
        <div><div class="tl-title">${e.title}</div><div class="tl-desc">${e.desc}</div></div>
        <div class="hud-mono" style="font-size:0.64rem;letter-spacing:0.12em;color:var(--hud-accent);">${e.tag}</div>
      </div>
    `).join('');
  }

  renderGrid() {
    const grid = document.getElementById('cards-grid');
    grid.innerHTML = this.config.workers.map((w, idx) => `
      <article class="hud-glass entity-card" data-worker-idx="${idx}">
        <div class="entity-card__top">
          <div><div class="entity-card__name">${w.name}</div><div class="entity-card__role">${w.role}</div></div>
          <span class="status-dot ${w.status === 'warn' ? 'status-dot--warn' : ''}"></span>
        </div>
        <div class="entity-card__desc">${w.task}</div>
        <div>
          <div class="settings-label-row hud-mono" style="margin-bottom:6px;"><span>${this.config.labels.workerLoad}</span><strong>${w.load}%</strong></div>
          <div class="metric-bar"><div class="metric-bar__fill" style="width:${w.load}%"></div></div>
        </div>
      </article>
    `).join('');
    grid.querySelectorAll('[data-worker-idx]').forEach((el) => {
      el.addEventListener('click', () => this.openWorkerInspector(Number(el.dataset.workerIdx)));
    });
  }

  updateMicroHud() {
    const ent = this.config.entities[this.activeEntityIdx] || this.config.entities[0];
    document.getElementById('micro-node').textContent = ent.name;
    document.getElementById('micro-latency').textContent = ent.latency;
    const dot = document.getElementById('micro-dot');
    dot.className = `status-dot ${ent.status === 'warn' ? 'status-dot--warn' : ent.status === 'alert' ? 'status-dot--alert' : ''}`;
  }

  /* Slide-Over Inspector */
  setInspectorOpen(open) {
    document.getElementById('hud-inspector').setAttribute('data-open', String(open));
    document.body.setAttribute('data-inspector', open ? 'open' : 'closed');
  }

  openEntityInspector(idx) {
    const cfg = this.config;
    const ent = cfg.entities[idx] || cfg.entities[0];
    const offshoots = ent.offshoots || [];
    document.getElementById('insp-breadcrumb').textContent = `${cfg.labels.entitySingular.toUpperCase()} / ${ent.group.toUpperCase()}`;
    document.getElementById('insp-title').textContent = ent.name;
    document.getElementById('insp-sub').textContent = `${ent.statusLabel} · ${ent.latency} · ${ent.signal || ''}`;
    document.getElementById('insp-metrics').innerHTML = `
      <div class="kv-row"><span class="kv-row__k">Health Score</span><span class="kv-row__v hud-mono">${ent.health}%</span></div>
      <div class="kv-row"><span class="kv-row__k">${cfg.labels.primaryMetric}</span><span class="kv-row__v hud-mono">${ent.primaryMetric}${cfg.labels.primaryUnit}</span></div>
      <div class="kv-row"><span class="kv-row__k">${cfg.labels.throughput}</span><span class="kv-row__v hud-mono">${ent.throughput} ${cfg.labels.throughputUnit}</span></div>
      <div class="kv-row"><span class="kv-row__k">Active Offshoots</span><span class="kv-row__v hud-mono">${offshoots.length ? offshoots.map((o) => o.label).join(', ') : 'None'}</span></div>
    `;
    document.getElementById('insp-log').innerHTML = cfg.ledger.slice(0, 3).map((l) => `<div><span style="color:var(--hud-accent);">${l.time}</span> ${l.title}</div>`).join('');

    const tableRoute = cfg.routes.find((r) => r.kind === 'table')?.id || cfg.routes[0].id;
    const actions = document.getElementById('insp-actions');
    actions.innerHTML = `
      <button type="button" class="hud-btn hud-btn--primary" id="insp-cycle">Cycle Health</button>
      <button type="button" class="hud-btn hud-btn--ghost" id="insp-jump">${this.activeRouteId === tableRoute ? '3D Fly-To' : `Open ${cfg.routes.find((r) => r.id === tableRoute)?.label || 'Table'}`}</button>
    `;
    document.getElementById('insp-cycle').addEventListener('click', () => {
      if (idx < 4) this.activeEntityIdx = idx;
      this.adapter.dispatchAction('cycle-health', idx);
      this.openEntityInspector(idx);
    });
    document.getElementById('insp-jump').addEventListener('click', () => {
      if (this.activeRouteId === tableRoute) {
        this.navigate(cfg.routes[0].id);
        if (idx < 4) this.selectEntity(idx, { flyTo: true, openDrawer: true });
      } else {
        this.navigate(tableRoute);
      }
    });
    this.playTone('tick');
    this.setInspectorOpen(true);
  }

  openWorkerInspector(idx) {
    const w = this.config.workers[idx];
    document.getElementById('insp-breadcrumb').textContent = `${this.config.labels.workerSingular.toUpperCase()} / ${w.role.toUpperCase()}`;
    document.getElementById('insp-title').textContent = w.name;
    document.getElementById('insp-sub').textContent = `${w.status === 'ok' ? 'Active' : 'Elevated'} · ${w.load}%`;
    document.getElementById('insp-metrics').innerHTML = `
      <div class="kv-row"><span class="kv-row__k">${this.config.labels.workerLoad}</span><span class="kv-row__v hud-mono">${w.load}%</span></div>
      <div class="kv-row"><span class="kv-row__k">Role</span><span class="kv-row__v">${w.role}</span></div>
    `;
    document.getElementById('insp-log').innerHTML = `<div>${w.task}</div>`;
    const ledgerRoute = this.config.routes.find((r) => r.kind === 'ledger')?.id || this.config.routes[0].id;
    document.getElementById('insp-actions').innerHTML = `
      <button type="button" class="hud-btn hud-btn--primary" id="insp-w-led">View Ledger</button>
      <button type="button" class="hud-btn hud-btn--ghost" id="insp-w-ov">3D Stage</button>
    `;
    document.getElementById('insp-w-led').addEventListener('click', () => { this.setInspectorOpen(false); this.navigate(ledgerRoute); });
    document.getElementById('insp-w-ov').addEventListener('click', () => { this.setInspectorOpen(false); this.navigate(this.config.routes[0].id); });
    this.playTone('tick');
    this.setInspectorOpen(true);
  }

  /* Radial Menu */
  openRadialMenu(x, y, idx) {
    this.radialTargetIdx = idx;
    const el = document.getElementById('radial-menu');
    el.style.left = `${Math.max(120, Math.min(window.innerWidth - 120, x))}px`;
    el.style.top = `${Math.max(120, Math.min(window.innerHeight - 120, y))}px`;
    el.setAttribute('data-open', 'true');
    this.playTone('tick');
  }
  closeRadialMenu() { document.getElementById('radial-menu').setAttribute('data-open', 'false'); }

  /* Theme & Archetype */
  applyThemePreset(id) {
    const root = document.documentElement;
    ['--hud-hue', '--hud-accent', '--hud-accent-rgb'].forEach((p) => root.style.removeProperty(p));
    root.setAttribute('data-hud-theme', id);
    document.querySelectorAll('.hud-swatch').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.preset === id)));
    const hue = getComputedStyle(root).getPropertyValue('--hud-hue').trim();
    document.getElementById('hue-slider').value = hue;
    document.getElementById('hue-readout').textContent = `${hue}° ${id.toUpperCase()}`;
    this.stage.setThemeFromCSS();
  }

  setArchetype(mode) {
    this.stage.setArchetype(mode);
    document.querySelectorAll('[data-archetype]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.archetype === mode)));
  }

  _bindGlobalControls() {
    document.getElementById('brand-home').addEventListener('click', () => this.navigate(this.config.routes[0].id));
    document.getElementById('insp-close').addEventListener('click', () => this.setInspectorOpen(false));
    document.getElementById('micro-lock-btn').addEventListener('click', () => {
      const open = document.getElementById('hud-inspector').getAttribute('data-open') === 'true';
      open ? this.setInspectorOpen(false) : this.openEntityInspector(this.activeEntityIdx);
    });

    // Settings Gear + Pop-Up Card
    const fab = document.getElementById('settings-fab');
    const card = document.getElementById('settings-card');
    const setSettings = (open) => { card.setAttribute('data-open', String(open)); fab.setAttribute('aria-expanded', String(open)); };
    fab.addEventListener('click', (e) => { e.stopPropagation(); setSettings(card.getAttribute('data-open') !== 'true'); });
    document.getElementById('settings-close').addEventListener('click', () => setSettings(false));
    window.addEventListener('click', (e) => {
      if (card.getAttribute('data-open') === 'true' && !card.contains(e.target) && !fab.contains(e.target)) setSettings(false);
      const rad = document.getElementById('radial-menu');
      if (rad.getAttribute('data-open') === 'true' && !rad.contains(e.target)) this.closeRadialMenu();
    });

    document.querySelectorAll('[data-domain-opt]').forEach((b) => b.addEventListener('click', () => this.loadDomain(b.dataset.domainOpt)));
    document.querySelectorAll('[data-archetype]').forEach((b) => b.addEventListener('click', () => this.setArchetype(b.dataset.archetype)));
    document.querySelectorAll('.hud-swatch').forEach((b) => b.addEventListener('click', () => this.applyThemePreset(b.dataset.preset)));
    document.getElementById('hue-slider').addEventListener('input', (e) => {
      const h = Number(e.target.value);
      const rgb = hslToRgb(h, 82, 66);
      const root = document.documentElement;
      root.setAttribute('data-hud-theme', 'custom');
      root.style.setProperty('--hud-hue', String(h));
      root.style.setProperty('--hud-accent', rgbToHex(rgb));
      root.style.setProperty('--hud-accent-rgb', `${rgb.r}, ${rgb.g}, ${rgb.b}`);
      document.querySelectorAll('.hud-swatch').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      document.getElementById('hue-readout').textContent = `${h}° CUSTOM`;
      this.stage.setThemeFromCSS();
    });

    document.querySelectorAll('[data-style-opt]').forEach((b) => b.addEventListener('click', () => {
      document.documentElement.setAttribute('data-hud-style', b.dataset.styleOpt);
      document.querySelectorAll('[data-style-opt]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    }));
    document.querySelectorAll('[data-bg-opt]').forEach((b) => b.addEventListener('click', () => {
      document.documentElement.setAttribute('data-hud-bg', b.dataset.bgOpt);
      document.querySelectorAll('[data-bg-opt]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    }));
    document.getElementById('tilt-slider').addEventListener('input', (e) => {
      document.documentElement.style.setProperty('--hud-wing-angle', `${e.target.value}deg`);
      document.getElementById('tilt-readout').textContent = `${e.target.value}°`;
    });
    document.getElementById('glass-toggle').addEventListener('click', (e) => {
      const solid = document.documentElement.getAttribute('data-glass') === 'solid';
      document.documentElement.setAttribute('data-glass', solid ? 'glass' : 'solid');
      e.currentTarget.setAttribute('aria-pressed', String(solid));
      e.currentTarget.textContent = solid ? 'FROSTED' : 'SOLID';
    });
    document.getElementById('optics-toggle').addEventListener('click', (e) => {
      const off = document.documentElement.getAttribute('data-hud-optics') === 'off';
      document.documentElement.setAttribute('data-hud-optics', off ? 'on' : 'off');
      e.currentTarget.setAttribute('aria-pressed', String(off));
      e.currentTarget.textContent = off ? 'VISIBLE' : 'HIDDEN';
    });
    document.getElementById('audio-toggle').addEventListener('click', (e) => {
      this.audioEnabled = !this.audioEnabled;
      e.currentTarget.setAttribute('aria-pressed', String(this.audioEnabled));
      e.currentTarget.textContent = this.audioEnabled ? 'ACTIVE' : 'MUTED';
      if (this.audioEnabled) this.playTone('chime');
    });

    // Interactive Time-Range Scrubber + << >> Chevron Steppers
    const WINDOWS = ['24h', '6h', '1h', '15m', 'live'];
    const setTimeWin = (win) => {
      this.timeWindow = win;
      document.querySelectorAll('.time-stop').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.window === win)));
      this.stage.setTimeWindow(win);
      this.playTone('tick');
      this.renderOverview();
      this.updateEnvReadout();
    };
    document.querySelectorAll('.time-stop').forEach((btn) => btn.addEventListener('click', () => setTimeWin(btn.dataset.window)));
    document.getElementById('time-prev').addEventListener('click', () => {
      const i = Math.max(0, WINDOWS.indexOf(this.timeWindow) - 1);
      setTimeWin(WINDOWS[i]);
    });
    document.getElementById('time-next').addEventListener('click', () => {
      const i = Math.min(WINDOWS.length - 1, WINDOWS.indexOf(this.timeWindow) + 1);
      setTimeWin(WINDOWS[i]);
    });

    // Table Search & Filter Actions
    document.getElementById('table-search').addEventListener('input', (e) => {
      this.tableQuery = e.target.value;
      this.renderTable();
    });
    document.querySelectorAll('[data-cmd]').forEach((b) => b.addEventListener('click', () => {
      this.adapter.dispatchAction(b.dataset.cmd, this.activeEntityIdx);
    }));
    document.querySelectorAll('[data-net-filter]').forEach((b) => b.addEventListener('click', () => {
      this.tableFilter = b.dataset.netFilter;
      document.querySelectorAll('[data-net-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      this.renderTable();
    }));

    // Radial Menu Actions
    document.querySelectorAll('[data-radial]').forEach((btn) => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const act = btn.dataset.radial;
      this.closeRadialMenu();
      const tableId = this.config.routes.find((r) => r.kind === 'table')?.id || this.config.routes[0].id;
      const ledgerId = this.config.routes.find((r) => r.kind === 'ledger')?.id || this.config.routes[0].id;
      if (act === 'inspect') this.selectEntity(this.radialTargetIdx, { flyTo: true, openDrawer: true });
      else if (act === 'network') this.navigate(tableId);
      else if (act === 'logs') this.navigate(ledgerId);
      else if (act === 'health') { this.activeEntityIdx = this.radialTargetIdx; this.adapter.dispatchAction('cycle-health', this.radialTargetIdx); }
    }));

    // ⌘K Command Palette
    const cmdBack = document.getElementById('cmd-backdrop');
    const cmdInput = document.getElementById('cmd-input');
    const cmdRes = document.getElementById('cmd-results');
    const renderCmds = (q = '') => {
      const cmds = [
        ...this.config.routes.map((r) => ({ label: `Go to ${r.label}`, hint: 'VIEW', run: () => this.navigate(r.id) })),
        ...this.config.entities.map((ent, idx) => ({ label: `Inspect ${ent.name} (${ent.group})`, hint: ent.statusLabel.toUpperCase(), run: () => { if (idx < 4) this.selectEntity(idx, { flyTo: true, openDrawer: true }); else this.openEntityInspector(idx); } })),
        ...Object.keys(this.domainConfigs).map((k) => ({ label: `Switch Domain: ${this.domainConfigs[k].brand.name}`, hint: 'DOMAIN', run: () => this.loadDomain(k) })),
        { label: '3D Stage: Temporal Loom', hint: '3D', run: () => this.setArchetype('temporal-loom') },
        { label: '3D Stage: Vision Neural Lattice', hint: '3D', run: () => this.setArchetype('neural-lattice') },
        { label: '3D Stage: Orbital Cluster', hint: '3D', run: () => this.setArchetype('orbital-cluster') },
        { label: '3D Stage: Ambient CSS (Zero WebGL)', hint: '3D', run: () => this.setArchetype('ambient-css') },
        { label: 'Open Appearance Settings', hint: 'CONFIG', run: () => setSettings(true) },
      ];
      const ql = q.toLowerCase().trim();
      cmdRes.innerHTML = '';
      cmds.filter((c) => !ql || c.label.toLowerCase().includes(ql) || c.hint.toLowerCase().includes(ql)).forEach((c) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cmd-item';
        btn.innerHTML = `<span>${c.label}</span><span class="cmd-item__hint">${c.hint}</span>`;
        btn.addEventListener('click', () => { c.run(); setCmd(false); });
        cmdRes.appendChild(btn);
      });
    };
    const setCmd = (open) => {
      cmdBack.setAttribute('data-open', String(open));
      if (open) { cmdInput.value = ''; renderCmds(); setTimeout(() => cmdInput.focus(), 40); }
    };
    document.getElementById('cmd-open').addEventListener('click', () => setCmd(true));
    cmdBack.addEventListener('click', (e) => { if (e.target === cmdBack) setCmd(false); });
    cmdInput.addEventListener('input', (e) => renderCmds(e.target.value));

    // Global Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setCmd(cmdBack.getAttribute('data-open') !== 'true'); return; }
      if (e.key === 'Escape') { setCmd(false); setSettings(false); this.setInspectorOpen(false); this.closeRadialMenu(); return; }
      if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;

      const num = Number(e.key);
      if (num >= 1 && num <= this.config.routes.length) this.navigate(this.config.routes[num - 1].id);
      else if (e.key === '0') { this.stage.resetCamera(); this.playTone('tick'); }
      else if (e.key === '[') this.selectEntity((this.activeEntityIdx + 3) % Math.min(4, this.config.entities.length), { flyTo: true });
      else if (e.key === ']') this.selectEntity((this.activeEntityIdx + 1) % Math.min(4, this.config.entities.length), { flyTo: true });
      else if (e.key.toLowerCase() === 'i') {
        const open = document.getElementById('hud-inspector').getAttribute('data-open') === 'true';
        open ? this.setInspectorOpen(false) : this.openEntityInspector(this.activeEntityIdx);
      }
    });
  }

  _startClock() {
    const clockEl = document.getElementById('utc-clock');
    const tick = () => {
      const d = new Date();
      const dec = Math.floor(d.getUTCMilliseconds() / 100);
      clockEl.textContent = `${d.toISOString().slice(11, 19)}.${dec} UTC`;
    };
    tick();
    setInterval(tick, 100);
  }
}
