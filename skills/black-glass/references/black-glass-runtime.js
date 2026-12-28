/* SPDX-License-Identifier: MIT */
/* Black Glass Console — Strict-CSP Zero-Dep Interactive & SVG Chart Runtime */
(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var VALID_GLASS = { dark: true, light: true };
  var VALID_BG = {
    'topology-horizon': true,
    blueprint: true,
    matte: true,
    dots: true,
    horizon: true,
    topology: true
  };

  var TONE_MAP = {
    violet: 'var(--violet-text)',
    cyan: 'var(--cyan)',
    emerald: 'var(--emerald)',
    gold: 'var(--gold)',
    crimson: 'var(--crimson)',
    muted: 'var(--text-muted)',
    primary: 'var(--text-primary)'
  };

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (attrs[k] !== null && attrs[k] !== undefined) {
          node.setAttribute(k, String(attrs[k]));
        }
      });
    }
    if (text !== undefined && text !== null) {
      node.textContent = String(text);
    }
    return node;
  }

  function svgEl(tag, attrs, text) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (attrs[k] !== null && attrs[k] !== undefined) {
          node.setAttribute(k, String(attrs[k]));
        }
      });
    }
    if (text !== undefined && text !== null) {
      node.textContent = String(text);
    }
    return node;
  }

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function toneColor(name) {
    return TONE_MAP[name] || TONE_MAP.cyan;
  }

  function smoothPath(points) {
    if (!points.length) return '';
    if (points.length === 1) return 'M ' + points[0].x + ' ' + points[0].y;
    var d = 'M ' + points[0].x.toFixed(1) + ' ' + points[0].y.toFixed(1);
    for (var i = 0; i < points.length - 1; i++) {
      var p0 = points[i === 0 ? i : i - 1];
      var p1 = points[i];
      var p2 = points[i + 1];
      var p3 = points[i + 2 < points.length ? i + 2 : i + 1];
      var cp1x = p1.x + (p2.x - p0.x) / 6;
      var cp1y = p1.y + (p2.y - p0.y) / 6;
      var cp2x = p2.x - (p3.x - p1.x) / 6;
      var cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ' C ' + cp1x.toFixed(1) + ' ' + cp1y.toFixed(1) + ', ' +
        cp2x.toFixed(1) + ' ' + cp2y.toFixed(1) + ', ' +
        p2.x.toFixed(1) + ' ' + p2.y.toFixed(1);
    }
    return d;
  }

  /* ================================================================
     THEME & BACKDROP STATE (URL params -> localStorage -> postMessage)
     ================================================================ */
  function getAppRoot() {
    return document.getElementById('app') || document.documentElement;
  }

  function applyTheme(glass, bg, persist) {
    var root = getAppRoot();
    if (glass && VALID_GLASS[glass]) {
      root.setAttribute('data-glass', glass);
      document.documentElement.setAttribute('data-glass', glass);
    }
    if (bg && VALID_BG[bg]) {
      root.setAttribute('data-bg', bg);
      document.documentElement.setAttribute('data-bg', bg);
    }
    if (persist) {
      try {
        if (glass && VALID_GLASS[glass]) localStorage.setItem('bgc-glass', glass);
        if (bg && VALID_BG[bg]) localStorage.setItem('bgc-bg', bg);
      } catch (_err) {
        /* ignore storage restrictions in sandboxed views */
      }
    }
    syncThemeButtons();
  }

  function syncThemeButtons() {
    var root = getAppRoot();
    var g = root.getAttribute('data-glass') || 'dark';
    var b = root.getAttribute('data-bg') || 'topology-horizon';
    document.querySelectorAll('[data-set-glass]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-set-glass') === g);
    });
    document.querySelectorAll('[data-set-bg]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-set-bg') === b);
    });
  }

  function initTheme() {
    var params = new URLSearchParams(window.location.search);
    var glass = params.get('glass');
    var bg = params.get('bg');
    try {
      if (!glass) glass = localStorage.getItem('bgc-glass');
      if (!bg) bg = localStorage.getItem('bgc-bg');
    } catch (_err) {
      /* ignore */
    }
    var root = getAppRoot();
    applyTheme(
      VALID_GLASS[glass] ? glass : (root.getAttribute('data-glass') || 'dark'),
      VALID_BG[bg] ? bg : (root.getAttribute('data-bg') || 'topology-horizon'),
      false
    );

    window.addEventListener('message', function (ev) {
      var data = ev.data;
      if (!data || typeof data !== 'object' || data.type !== 'bgc-theme') return;
      applyTheme(data.glass, data.bg, false);
    });
  }

  /* ================================================================
     SVG CHART RENDERERS (STRICT-CSP, ZERO INLINE STYLE ATTRIBUTES)
     ================================================================ */
  var chartSeq = 0;

  function renderDualArea(host, cfg) {
    clearNode(host);
    var w = 680;
    var h = 220;
    var pad = { t: 18, r: 16, b: 28, l: 38 };
    var pw = w - pad.l - pad.r;
    var ph = h - pad.t - pad.b;
    var labels = cfg.labels || [];
    var curr = cfg.current || [];
    var prev = cfg.previous || [];
    var maxVal = Math.max.apply(null, curr.concat(prev).concat([1])) * 1.16;
    var uid = 'da-' + (++chartSeq);
    var color = toneColor(cfg.tone || 'violet');

    var svg = svgEl('svg', { class: 'bgc-chart-svg', viewBox: '0 0 ' + w + ' ' + h, role: 'img', 'aria-label': cfg.title || 'Comparison trend' });
    var defs = svgEl('defs');
    var grad = svgEl('linearGradient', { id: uid, x1: '0', y1: '0', x2: '0', y2: '1' });
    grad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': color, 'stop-opacity': '0.32' }));
    grad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': color, 'stop-opacity': '0.01' }));
    defs.appendChild(grad);
    svg.appendChild(defs);

    for (var g = 0; g <= 4; g++) {
      var gy = pad.t + (ph / 4) * g;
      var tickVal = Math.round(maxVal - (maxVal / 4) * g);
      svg.appendChild(svgEl('line', { x1: pad.l, y1: gy, x2: w - pad.r, y2: gy, stroke: 'var(--grid-line)', 'stroke-width': '1' }));
      svg.appendChild(svgEl('text', { x: pad.l - 8, y: gy + 3, 'text-anchor': 'end', fill: 'var(--text-muted)', 'font-size': '10', 'font-family': 'var(--font-mono)' }, tickVal));
    }

    function toPts(arr) {
      return arr.map(function (v, idx) {
        var x = pad.l + (arr.length > 1 ? (idx / (arr.length - 1)) * pw : pw / 2);
        var y = pad.t + ph - (v / maxVal) * ph;
        return { x: x, y: y, v: v };
      });
    }

    var currPts = toPts(curr);
    var prevPts = toPts(prev);

    if (prevPts.length) {
      svg.appendChild(svgEl('path', {
        d: smoothPath(prevPts),
        fill: 'none',
        stroke: 'var(--text-muted)',
        'stroke-width': '1.6',
        'stroke-dasharray': '3 4',
        opacity: '0.8'
      }));
    }

    if (currPts.length) {
      var lineD = smoothPath(currPts);
      var areaD = lineD + ' L ' + currPts[currPts.length - 1].x.toFixed(1) + ' ' + (pad.t + ph) +
        ' L ' + currPts[0].x.toFixed(1) + ' ' + (pad.t + ph) + ' Z';
      svg.appendChild(svgEl('path', { d: areaD, fill: 'url(#' + uid + ')' }));
      svg.appendChild(svgEl('path', { d: lineD, fill: 'none', stroke: color, 'stroke-width': '2.2' }));
    }

    labels.forEach(function (lbl, idx) {
      if (idx === 0 || idx === labels.length - 1 || idx === Math.floor(labels.length / 2)) {
        var x = pad.l + (labels.length > 1 ? (idx / (labels.length - 1)) * pw : pw / 2);
        svg.appendChild(svgEl('text', { x: x, y: h - 6, 'text-anchor': 'middle', fill: 'var(--text-muted)', 'font-size': '10', 'font-family': 'var(--font-mono)' }, lbl));
      }
    });

    var focusIdx = typeof cfg.focusIndex === 'number' ? cfg.focusIndex : Math.floor(currPts.length * 0.45);
    var guideLine = svgEl('line', { x1: 0, y1: pad.t, x2: 0, y2: pad.t + ph, stroke: color, 'stroke-width': '1', opacity: '0.65' });
    var currDot = svgEl('circle', { r: '4.5', fill: 'var(--bg-canvas)', stroke: color, 'stroke-width': '2.2' });
    var prevDot = svgEl('circle', { r: '3.5', fill: 'var(--bg-canvas)', stroke: 'var(--text-secondary)', 'stroke-width': '1.8' });
    svg.appendChild(guideLine);
    svg.appendChild(currDot);
    if (prevPts.length) svg.appendChild(prevDot);

    var tooltip = el('div', { class: 'bgc-chart-tooltip is-visible' });
    host.appendChild(svg);
    host.appendChild(tooltip);

    function setFocus(idx) {
      if (!currPts[idx]) return;
      var cp = currPts[idx];
      var pp = prevPts[idx];
      guideLine.setAttribute('x1', cp.x.toFixed(1));
      guideLine.setAttribute('x2', cp.x.toFixed(1));
      currDot.setAttribute('cx', cp.x.toFixed(1));
      currDot.setAttribute('cy', cp.y.toFixed(1));
      if (pp) {
        prevDot.setAttribute('cx', pp.x.toFixed(1));
        prevDot.setAttribute('cy', pp.y.toFixed(1));
      }
      clearNode(tooltip);
      tooltip.appendChild(el('div', { class: 'bgc-h3' }, (cfg.metricLabel || 'Total') + ' · ' + (labels[idx] || '')));
      var cRow = el('div', { class: 'bgc-row-between mono-data' });
      cRow.appendChild(el('span', { class: 'bgc-secondary' }, cfg.currentLabel || 'Current'));
      cRow.appendChild(el('strong', null, String(cp.v) + (cfg.unit || '')));
      tooltip.appendChild(cRow);
      if (pp) {
        var pRow = el('div', { class: 'bgc-row-between mono-data' });
        pRow.appendChild(el('span', { class: 'bgc-muted' }, cfg.previousLabel || 'Prior'));
        pRow.appendChild(el('span', { class: 'bgc-muted' }, String(pp.v) + (cfg.unit || '')));
        tooltip.appendChild(pRow);
        var pct = pp.v ? (((cp.v - pp.v) / pp.v) * 100).toFixed(1) : '0.0';
        var sign = Number(pct) >= 0 ? '+' : '';
        tooltip.appendChild(el('div', { class: Number(pct) >= 0 ? 'bgc-text-emerald mono-data' : 'bgc-text-crimson mono-data' }, sign + pct + '% vs prior period'));
      }
    }

    currPts.forEach(function (pt, idx) {
      var bandW = pw / Math.max(currPts.length, 1);
      var hit = svgEl('rect', { x: pt.x - bandW / 2, y: pad.t, width: bandW, height: ph, fill: 'transparent', cursor: 'crosshair' });
      hit.addEventListener('mouseenter', function () { setFocus(idx); });
      hit.addEventListener('click', function () { setFocus(idx); });
      svg.appendChild(hit);
    });

    setFocus(focusIdx);
  }

  function renderHatchedFunnel(host, cfg) {
    clearNode(host);
    var w = 960;
    var h = 230;
    var pad = { t: 20, r: 16, b: 32, l: 38 };
    var pw = w - pad.l - pad.r;
    var ph = h - pad.t - pad.b;
    var stages = cfg.stages || [];
    var uid = 'hf-' + (++chartSeq);
    var color = toneColor(cfg.tone || 'violet');

    var svg = svgEl('svg', { class: 'bgc-chart-svg', viewBox: '0 0 ' + w + ' ' + h, role: 'img', 'aria-label': cfg.title || 'Stage comparison funnel' });
    var defs = svgEl('defs');
    var pat = svgEl('pattern', { id: uid, width: '7', height: '7', patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(-45)' });
    pat.appendChild(svgEl('rect', { width: '7', height: '7', fill: 'var(--violet-soft)' }));
    pat.appendChild(svgEl('line', { x1: '0', y1: '0', x2: '0', y2: '7', stroke: color, 'stroke-width': '2.4', opacity: '0.72' }));
    defs.appendChild(pat);
    svg.appendChild(defs);

    [100, 75, 50, 25, 0].forEach(function (pct) {
      var gy = pad.t + ph - (pct / 100) * ph;
      svg.appendChild(svgEl('line', { x1: pad.l, y1: gy, x2: w - pad.r, y2: gy, stroke: 'var(--grid-line)', 'stroke-width': '1' }));
      svg.appendChild(svgEl('text', { x: pad.l - 8, y: gy + 3, 'text-anchor': 'end', fill: 'var(--text-muted)', 'font-size': '10', 'font-family': 'var(--font-mono)' }, pct + '%'));
    });

    var slotW = pw / Math.max(stages.length, 1);
    var barW = Math.min(54, slotW * 0.34);
    var gap = 8;

    stages.forEach(function (st, idx) {
      var cx = pad.l + slotW * idx + slotW / 2;
      var xPrev = cx - barW - gap / 2;
      var xCurr = cx + gap / 2;
      var trackHPrev = (Math.max(st.track || st.prev, st.prev) / 100) * ph;
      var trackHCurr = (Math.max(st.track || st.curr, st.curr) / 100) * ph;
      var hPrev = (st.prev / 100) * ph;
      var hCurr = (st.curr / 100) * ph;

      svg.appendChild(svgEl('rect', { x: xPrev, y: pad.t + ph - trackHPrev, width: barW, height: trackHPrev, rx: '6', fill: 'var(--track-bg)' }));
      svg.appendChild(svgEl('rect', { x: xCurr, y: pad.t + ph - trackHCurr, width: barW, height: trackHCurr, rx: '6', fill: 'var(--track-bg)' }));

      svg.appendChild(svgEl('rect', { x: xPrev, y: pad.t + ph - hPrev, width: barW, height: hPrev, rx: '6', fill: 'url(#' + uid + ')' }));
      svg.appendChild(svgEl('rect', { x: xCurr, y: pad.t + ph - hCurr, width: barW, height: hCurr, rx: '6', fill: color, opacity: '0.88' }));

      function addPill(x, topY, pctText, countText) {
        var pillW = barW - 4;
        var pillY = Math.max(pad.t + 2, Math.min(pad.t + ph - 32, topY - 12));
        svg.appendChild(svgEl('rect', { x: x + 2, y: pillY, width: pillW, height: 28, rx: '5', fill: 'var(--tooltip-bg)', stroke: 'var(--border-card)', 'stroke-width': '1' }));
        svg.appendChild(svgEl('text', { x: x + barW / 2, y: pillY + 12, 'text-anchor': 'middle', fill: 'var(--text-primary)', 'font-size': '10', 'font-weight': '600', 'font-family': 'var(--font-mono)' }, pctText));
        svg.appendChild(svgEl('text', { x: x + barW / 2, y: pillY + 23, 'text-anchor': 'middle', fill: 'var(--text-muted)', 'font-size': '9', 'font-family': 'var(--font-mono)' }, countText));
      }

      addPill(xPrev, pad.t + ph - hPrev, st.prev + '%', st.prevCount || '');
      addPill(xCurr, pad.t + ph - hCurr, st.curr + '%', st.currCount || '');

      svg.appendChild(svgEl('text', { x: cx, y: h - 8, 'text-anchor': 'middle', fill: 'var(--text-secondary)', 'font-size': '11' }, st.label));
    });

    host.appendChild(svg);
  }

  function renderArcGauge(host, cfg) {
    clearNode(host);
    var value = Number(cfg.value || 0);
    var max = Number(cfg.max || 100);
    var pct = Math.max(0, Math.min(1, value / max));
    var uid = 'ag-' + (++chartSeq);
    var svg = svgEl('svg', { class: 'bgc-chart-svg', viewBox: '0 0 200 124', role: 'img', 'aria-label': (cfg.label || 'Gauge') + ' ' + value });
    var defs = svgEl('defs');
    var grad = svgEl('linearGradient', { id: uid, x1: '0', y1: '0', x2: '1', y2: '0' });
    grad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': toneColor(cfg.startTone || 'cyan') }));
    grad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': toneColor(cfg.endTone || cfg.tone || 'violet') }));
    defs.appendChild(grad);
    svg.appendChild(defs);

    var cx = 100;
    var cy = 100;
    var r = 74;
    var arcLen = Math.PI * r;
    var d = 'M ' + (cx - r) + ' ' + cy + ' A ' + r + ' ' + r + ' 0 0 1 ' + (cx + r) + ' ' + cy;

    svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--track-bg)', 'stroke-width': '11', 'stroke-linecap': 'round' }));
    svg.appendChild(svgEl('path', {
      d: d,
      fill: 'none',
      stroke: 'url(#' + uid + ')',
      'stroke-width': '11',
      'stroke-linecap': 'round',
      'stroke-dasharray': arcLen.toFixed(1),
      'stroke-dashoffset': (arcLen * (1 - pct)).toFixed(1)
    }));

    if (cfg.needle) {
      var ang = Math.PI + pct * Math.PI;
      var nx = cx + Math.cos(ang) * (r - 18);
      var ny = cy + Math.sin(ang) * (r - 18);
      svg.appendChild(svgEl('line', { x1: cx, y1: cy, x2: nx.toFixed(1), y2: ny.toFixed(1), stroke: 'var(--text-primary)', 'stroke-width': '2', 'stroke-linecap': 'round' }));
      svg.appendChild(svgEl('circle', { cx: cx, cy: cy, r: '4', fill: 'var(--text-primary)' }));
    }

    svg.appendChild(svgEl('text', { x: cx, y: cy - 16, 'text-anchor': 'middle', fill: 'var(--text-primary)', 'font-size': '28', 'font-weight': '600', 'font-family': 'var(--font-mono)' }, cfg.display || (value + (cfg.suffix || ''))));
    svg.appendChild(svgEl('text', { x: cx, y: cy + 6, 'text-anchor': 'middle', fill: 'var(--text-muted)', 'font-size': '11' }, cfg.sublabel || ''));
    host.appendChild(svg);
  }

  function renderRingGauge(host, cfg) {
    clearNode(host);
    var value = Number(cfg.value || 0);
    var max = Number(cfg.max || 100);
    var pct = Math.max(0, Math.min(1, value / max));
    var r = 34;
    var circ = 2 * Math.PI * r;
    var svg = svgEl('svg', { class: 'bgc-chart-svg', viewBox: '0 0 92 92', role: 'img', 'aria-label': (cfg.label || 'Score') + ' ' + value });
    svg.appendChild(svgEl('circle', { cx: '46', cy: '46', r: r, fill: 'none', stroke: 'var(--track-bg)', 'stroke-width': '7' }));
    svg.appendChild(svgEl('circle', {
      cx: '46',
      cy: '46',
      r: r,
      fill: 'none',
      stroke: toneColor(cfg.tone || 'emerald'),
      'stroke-width': '7',
      'stroke-linecap': 'round',
      'stroke-dasharray': circ.toFixed(1),
      'stroke-dashoffset': (circ * (1 - pct)).toFixed(1),
      transform: 'rotate(-90 46 46)'
    }));
    svg.appendChild(svgEl('text', { x: '46', y: '48', 'text-anchor': 'middle', fill: 'var(--text-primary)', 'font-size': '17', 'font-weight': '600', 'font-family': 'var(--font-mono)' }, cfg.display || (value + '%')));
    if (cfg.sublabel) {
      svg.appendChild(svgEl('text', { x: '46', y: '61', 'text-anchor': 'middle', fill: 'var(--text-muted)', 'font-size': '9', 'font-family': 'var(--font-mono)' }, cfg.sublabel));
    }
    host.appendChild(svg);
  }

  function renderDivergingBars(host, cfg) {
    clearNode(host);
    var w = 360;
    var h = 150;
    var pad = { t: 12, r: 8, b: 22, l: 8 };
    var pw = w - pad.l - pad.r;
    var ph = h - pad.t - pad.b;
    var midY = pad.t + ph / 2;
    var up = cfg.up || [];
    var down = cfg.down || [];
    var n = Math.max(up.length, down.length, 1);
    var maxV = Math.max.apply(null, up.concat(down).concat([1]));
    var svg = svgEl('svg', { class: 'bgc-chart-svg', viewBox: '0 0 ' + w + ' ' + h, role: 'img', 'aria-label': cfg.title || 'Diverging activity' });

    svg.appendChild(svgEl('line', { x1: pad.l, y1: midY, x2: w - pad.r, y2: midY, stroke: 'var(--border-subtle)', 'stroke-width': '1' }));

    var step = pw / n;
    var barW = Math.max(4, step * 0.56);
    for (var i = 0; i < n; i++) {
      var x = pad.l + i * step + (step - barW) / 2;
      var uh = ((up[i] || 0) / maxV) * (ph / 2 - 4);
      var dh = ((down[i] || 0) / maxV) * (ph / 2 - 4);
      svg.appendChild(svgEl('rect', { x: x, y: midY - uh, width: barW, height: uh, rx: '2', fill: toneColor(cfg.upTone || 'cyan'), opacity: '0.88' }));
      svg.appendChild(svgEl('rect', { x: x, y: midY + 1, width: barW, height: dh, rx: '2', fill: toneColor(cfg.downTone || 'violet'), opacity: '0.82' }));
    }
    (cfg.axisLabels || []).forEach(function (lbl, idx, arr) {
      var lx = pad.l + (arr.length > 1 ? (idx / (arr.length - 1)) * pw : pw / 2);
      svg.appendChild(svgEl('text', { x: lx, y: h - 4, 'text-anchor': 'middle', fill: 'var(--text-muted)', 'font-size': '9.5', 'font-family': 'var(--font-mono)' }, lbl));
    });
    host.appendChild(svg);
  }

  function renderCapsuleBars(host, cfg) {
    clearNode(host);
    var w = 440;
    var h = 180;
    var pad = { t: 18, r: 10, b: 26, l: 34 };
    var pw = w - pad.l - pad.r;
    var ph = h - pad.t - pad.b;
    var values = cfg.values || [];
    var labels = cfg.labels || [];
    var maxV = Math.max.apply(null, values.concat([1])) * 1.15;
    var peakIdx = values.indexOf(Math.max.apply(null, values));
    var svg = svgEl('svg', { class: 'bgc-chart-svg', viewBox: '0 0 ' + w + ' ' + h, role: 'img', 'aria-label': cfg.title || 'Bar chart' });

    for (var g = 0; g <= 3; g++) {
      var gy = pad.t + (ph / 3) * g;
      svg.appendChild(svgEl('line', { x1: pad.l, y1: gy, x2: w - pad.r, y2: gy, stroke: 'var(--grid-line)', 'stroke-width': '1' }));
      svg.appendChild(svgEl('text', { x: pad.l - 6, y: gy + 3, 'text-anchor': 'end', fill: 'var(--text-muted)', 'font-size': '9.5', 'font-family': 'var(--font-mono)' }, Math.round(maxV - (maxV / 3) * g)));
    }

    var step = pw / Math.max(values.length, 1);
    var bw = Math.min(20, step * 0.48);
    values.forEach(function (v, idx) {
      var x = pad.l + idx * step + (step - bw) / 2;
      var bh = (v / maxV) * ph;
      var isPeak = idx === peakIdx;
      svg.appendChild(svgEl('rect', { x: x, y: pad.t, width: bw, height: ph, rx: bw / 2, fill: 'var(--track-bg)' }));
      svg.appendChild(svgEl('rect', {
        x: x,
        y: pad.t + ph - bh,
        width: bw,
        height: bh,
        rx: bw / 2,
        fill: isPeak ? toneColor(cfg.peakTone || 'emerald') : toneColor(cfg.tone || 'cyan'),
        opacity: isPeak ? '1' : '0.68'
      }));
      if (labels[idx]) {
        svg.appendChild(svgEl('text', {
          x: x + bw / 2,
          y: h - 6,
          'text-anchor': 'middle',
          fill: isPeak ? 'var(--text-primary)' : 'var(--text-muted)',
          'font-size': '9.5',
          'font-weight': isPeak ? '600' : '400',
          'font-family': 'var(--font-mono)'
        }, labels[idx]));
      }
    });
    host.appendChild(svg);
  }

  function renderMilestoneSpline(host, cfg) {
    clearNode(host);
    var w = 640;
    var h = 210;
    var pad = { t: 24, r: 16, b: 28, l: 38 };
    var pw = w - pad.l - pad.r;
    var ph = h - pad.t - pad.b;
    var curr = cfg.values || [];
    var ghost = cfg.ghost || [];
    var labels = cfg.labels || [];
    var maxV = Math.max.apply(null, curr.concat(ghost).concat([1])) * 1.15;
    var uid = 'ms-' + (++chartSeq);
    var svg = svgEl('svg', { class: 'bgc-chart-svg', viewBox: '0 0 ' + w + ' ' + h, role: 'img', 'aria-label': cfg.title || 'Milestone series' });
    var defs = svgEl('defs');
    var grad = svgEl('linearGradient', { id: uid, x1: '0', y1: '0', x2: '1', y2: '0' });
    grad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': 'var(--violet-text)' }));
    grad.appendChild(svgEl('stop', { offset: '55%', 'stop-color': 'var(--crimson)' }));
    grad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': 'var(--gold)' }));
    defs.appendChild(grad);
    svg.appendChild(defs);

    for (var g = 0; g <= 3; g++) {
      var gy = pad.t + (ph / 3) * g;
      svg.appendChild(svgEl('line', { x1: pad.l, y1: gy, x2: w - pad.r, y2: gy, stroke: 'var(--grid-line)', 'stroke-width': '1' }));
      svg.appendChild(svgEl('text', { x: pad.l - 8, y: gy + 3, 'text-anchor': 'end', fill: 'var(--text-muted)', 'font-size': '10', 'font-family': 'var(--font-mono)' }, Math.round(maxV - (maxV / 3) * g)));
    }

    function pts(arr) {
      return arr.map(function (v, idx) {
        return {
          x: pad.l + (arr.length > 1 ? (idx / (arr.length - 1)) * pw : pw / 2),
          y: pad.t + ph - (v / maxV) * ph
        };
      });
    }

    var gPts = pts(ghost);
    var cPts = pts(curr);
    if (gPts.length) {
      svg.appendChild(svgEl('path', { d: smoothPath(gPts), fill: 'none', stroke: 'var(--text-muted)', 'stroke-width': '1.4', opacity: '0.35' }));
    }
    if (cPts.length) {
      svg.appendChild(svgEl('path', { d: smoothPath(cPts), fill: 'none', stroke: 'url(#' + uid + ')', 'stroke-width': '2.8', 'stroke-linecap': 'round' }));
    }

    var mIdx = typeof cfg.milestoneIndex === 'number' ? cfg.milestoneIndex : Math.floor(cPts.length * 0.35);
    if (cPts[mIdx] && cfg.milestoneLabel) {
      var mp = cPts[mIdx];
      svg.appendChild(svgEl('line', { x1: mp.x, y1: pad.t + 16, x2: mp.x, y2: pad.t + ph, stroke: 'var(--gold)', 'stroke-width': '1', 'stroke-dasharray': '3 3', opacity: '0.75' }));
      svg.appendChild(svgEl('circle', { cx: mp.x, cy: mp.y, r: '4.5', fill: 'var(--bg-canvas)', stroke: 'var(--gold)', 'stroke-width': '2' }));
      var pillW = Math.max(92, cfg.milestoneLabel.length * 6.8 + 16);
      svg.appendChild(svgEl('rect', { x: mp.x - pillW / 2, y: 4, width: pillW, height: 22, rx: '6', fill: 'var(--tooltip-bg)', stroke: 'var(--border-card)', 'stroke-width': '1' }));
      svg.appendChild(svgEl('text', { x: mp.x, y: 18, 'text-anchor': 'middle', fill: 'var(--text-primary)', 'font-size': '10', 'font-family': 'var(--font-mono)' }, cfg.milestoneLabel));
    }

    labels.forEach(function (lbl, idx) {
      var lx = pad.l + (labels.length > 1 ? (idx / (labels.length - 1)) * pw : pw / 2);
      svg.appendChild(svgEl('text', { x: lx, y: h - 6, 'text-anchor': 'middle', fill: idx === mIdx ? 'var(--text-primary)' : 'var(--text-muted)', 'font-size': '10', 'font-family': 'var(--font-mono)' }, lbl));
    });
    host.appendChild(svg);
  }

  function renderSparkline(host, cfg) {
    clearNode(host);
    var w = 136;
    var h = 38;
    var vals = cfg.values || [10, 14, 12, 18, 16, 22];
    var minV = Math.min.apply(null, vals);
    var maxV = Math.max.apply(null, vals);
    var span = maxV - minV || 1;
    var uid = 'sp-' + (++chartSeq);
    var color = toneColor(cfg.tone || 'cyan');
    var pts = vals.map(function (v, idx) {
      return {
        x: 3 + (idx / Math.max(vals.length - 1, 1)) * (w - 6),
        y: 5 + (1 - (v - minV) / span) * (h - 10)
      };
    });
    var svg = svgEl('svg', { class: 'bgc-chart-svg', viewBox: '0 0 ' + w + ' ' + h, role: 'img', 'aria-label': cfg.title || 'Sparkline' });
    var defs = svgEl('defs');
    var grad = svgEl('linearGradient', { id: uid, x1: '0', y1: '0', x2: '0', y2: '1' });
    grad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': color, 'stop-opacity': '0.32' }));
    grad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': color, 'stop-opacity': '0' }));
    defs.appendChild(grad);
    svg.appendChild(defs);
    var lineD = smoothPath(pts);
    svg.appendChild(svgEl('path', { d: lineD + ' L ' + (w - 3) + ' ' + h + ' L 3 ' + h + ' Z', fill: 'url(#' + uid + ')' }));
    svg.appendChild(svgEl('path', { d: lineD, fill: 'none', stroke: color, 'stroke-width': '1.8' }));
    host.appendChild(svg);
  }

  function renderSegmentedBar(host, cfg) {
    clearNode(host);
    var w = 480;
    var h = 38;
    var segments = cfg.segments || [];
    var total = segments.reduce(function (acc, s) { return acc + Number(s.value || 0); }, 0) || 1;
    var svg = svgEl('svg', { class: 'bgc-chart-svg', viewBox: '0 0 ' + w + ' ' + h, role: 'img', 'aria-label': cfg.title || 'Allocation bar' });
    var x = 0;
    var gap = 4;
    var avail = w - gap * Math.max(segments.length - 1, 0);
    segments.forEach(function (s) {
      var sw = Math.max(8, (Number(s.value || 0) / total) * avail);
      svg.appendChild(svgEl('rect', { x: x.toFixed(1), y: 4, width: sw.toFixed(1), height: 10, rx: '5', fill: toneColor(s.tone || 'cyan') }));
      if (sw > 46) {
        svg.appendChild(svgEl('text', { x: (x + 2).toFixed(1), y: 29, fill: 'var(--text-secondary)', 'font-size': '10', 'font-family': 'var(--font-mono)' }, s.label));
      }
      x += sw + gap;
    });
    host.appendChild(svg);
  }

  function renderCapacityCells(host, cfg) {
    clearNode(host);
    var count = Number(cfg.cells || 10);
    var filled = Math.round((Number(cfg.percent || 0) / 100) * count);
    var w = 220;
    var h = 52;
    var svg = svgEl('svg', { class: 'bgc-chart-svg', viewBox: '0 0 ' + w + ' ' + h, role: 'img', 'aria-label': (cfg.percent || 0) + '% capacity' });
    svg.appendChild(svgEl('rect', { x: '2', y: '6', width: '202', height: '40', rx: '8', fill: 'var(--surface-well)', stroke: 'var(--border-card)', 'stroke-width': '1.2' }));
    svg.appendChild(svgEl('rect', { x: '206', y: '18', width: '8', height: '16', rx: '3', fill: 'var(--border-hover)' }));
    var gap = 5;
    var cw = (188 - gap * (count - 1)) / count;
    for (var i = 0; i < count; i++) {
      var active = i < filled;
      svg.appendChild(svgEl('rect', {
        x: (9 + i * (cw + gap)).toFixed(1),
        y: '13',
        width: cw.toFixed(1),
        height: '26',
        rx: '3',
        fill: active ? toneColor(cfg.tone || 'emerald') : 'var(--track-bg)',
        opacity: active ? '0.92' : '1'
      }));
    }
    host.appendChild(svg);
  }

  function renderRadar(host, cfg) {
    clearNode(host);
    var size = 210;
    var cx = size / 2;
    var cy = size / 2;
    var r = 68;
    var axes = cfg.axes || [];
    var n = Math.max(axes.length, 3);
    var svg = svgEl('svg', { class: 'bgc-chart-svg', viewBox: '0 0 ' + size + ' ' + size, role: 'img', 'aria-label': cfg.title || 'Distribution radar' });

    [0.33, 0.66, 1].forEach(function (scale) {
      svg.appendChild(svgEl('circle', { cx: cx, cy: cy, r: (r * scale).toFixed(1), fill: 'none', stroke: 'var(--grid-line)', 'stroke-width': '1' }));
    });

    var polyPts = [];
    axes.forEach(function (ax, idx) {
      var ang = -Math.PI / 2 + (idx / n) * Math.PI * 2;
      var ox = cx + Math.cos(ang) * r;
      var oy = cy + Math.sin(ang) * r;
      svg.appendChild(svgEl('line', { x1: cx, y1: cy, x2: ox.toFixed(1), y2: oy.toFixed(1), stroke: 'var(--grid-line)', 'stroke-width': '1' }));
      var lx = cx + Math.cos(ang) * (r + 18);
      var ly = cy + Math.sin(ang) * (r + 14);
      svg.appendChild(svgEl('text', { x: lx.toFixed(1), y: ly.toFixed(1), 'text-anchor': 'middle', fill: 'var(--text-muted)', 'font-size': '9.5', 'font-family': 'var(--font-mono)' }, ax.label));
      var vr = (Math.max(0, Math.min(100, Number(ax.value || 0))) / 100) * r;
      polyPts.push((cx + Math.cos(ang) * vr).toFixed(1) + ',' + (cy + Math.sin(ang) * vr).toFixed(1));
    });

    svg.appendChild(svgEl('polygon', { points: polyPts.join(' '), fill: 'var(--cyan-soft)', stroke: 'var(--cyan)', 'stroke-width': '1.8' }));
    host.appendChild(svg);
  }

  function renderChartHost(host) {
    var kind = host.getAttribute('data-chart');
    var raw = host.getAttribute('data-chart-config');
    if (!kind || !raw) return;
    var cfg;
    try {
      cfg = JSON.parse(raw);
    } catch (_err) {
      return;
    }
    if (kind === 'dual-area') renderDualArea(host, cfg);
    else if (kind === 'hatched-funnel') renderHatchedFunnel(host, cfg);
    else if (kind === 'arc-gauge') renderArcGauge(host, cfg);
    else if (kind === 'ring-gauge') renderRingGauge(host, cfg);
    else if (kind === 'diverging-bars') renderDivergingBars(host, cfg);
    else if (kind === 'capsule-bars') renderCapsuleBars(host, cfg);
    else if (kind === 'milestone-spline') renderMilestoneSpline(host, cfg);
    else if (kind === 'sparkline') renderSparkline(host, cfg);
    else if (kind === 'segmented-bar') renderSegmentedBar(host, cfg);
    else if (kind === 'capacity-cells') renderCapacityCells(host, cfg);
    else if (kind === 'radar') renderRadar(host, cfg);
  }

  function initCharts() {
    document.querySelectorAll('[data-chart]').forEach(renderChartHost);
  }

  /* ================================================================
     3D OPTICAL TILT ON .hud-module TILES
     ================================================================ */
  function initTilt() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelectorAll('[data-tilt="true"]').forEach(function (card) {
      card.addEventListener('mousemove', function (e) {
        var rect = card.getBoundingClientRect();
        var x = e.clientX - rect.left;
        var y = e.clientY - rect.top;
        var rx = ((y / rect.height) - 0.5) * -7;
        var ry = ((x / rect.width) - 0.5) * 7;
        card.style.setProperty('--mx', x.toFixed(0) + 'px');
        card.style.setProperty('--my', y.toFixed(0) + 'px');
        card.style.transform = 'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) translateY(-3px)';
      });
      card.addEventListener('mouseleave', function () {
        card.style.transform = '';
      });
    });
  }

  /* ================================================================
     LIVE CLOCKS, MENUS, TABS, FILTERS, SEARCH, DRAWERS, SWITCHES
     ================================================================ */
  function initClocks() {
    var nodes = document.querySelectorAll('[data-live-clock]');
    if (!nodes.length) return;
    function tick() {
      var now = new Date();
      var txt = now.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
      nodes.forEach(function (n) { n.textContent = txt; });
    }
    tick();
    window.setInterval(tick, 1000);
  }

  function closeAllMenus(exceptId) {
    document.querySelectorAll('[data-menu-panel]').forEach(function (panel) {
      if (panel.id !== exceptId) panel.classList.add('bgc-hidden');
    });
  }

  function initInteractions() {
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-menu-toggle]');
      if (btn) {
        e.stopPropagation();
        var targetId = btn.getAttribute('data-menu-toggle');
        var panel = document.getElementById(targetId);
        if (panel) {
          var willOpen = panel.classList.contains('bgc-hidden');
          closeAllMenus(targetId);
          panel.classList.toggle('bgc-hidden', !willOpen);
        }
        return;
      }

      if (!e.target.closest('[data-menu-panel]')) {
        closeAllMenus(null);
      }

      var glassBtn = e.target.closest('[data-set-glass]');
      if (glassBtn) {
        applyTheme(glassBtn.getAttribute('data-set-glass'), null, true);
        return;
      }

      var bgBtn = e.target.closest('[data-set-bg]');
      if (bgBtn) {
        applyTheme(null, bgBtn.getAttribute('data-set-bg'), true);
        return;
      }

      var siteOpt = e.target.closest('[data-select-site]');
      if (siteOpt) {
        var site = siteOpt.getAttribute('data-select-site');
        document.querySelectorAll('[data-active-site]').forEach(function (n) { n.textContent = site; });
        closeAllMenus(null);
        return;
      }

      var tabBtn = e.target.closest('[data-tab-target]');
      if (tabBtn) {
        var grp = tabBtn.getAttribute('data-tab-group');
        var tgt = tabBtn.getAttribute('data-tab-target');
        document.querySelectorAll('[data-tab-group="' + grp + '"]').forEach(function (b) {
          b.classList.toggle('is-active', b === tabBtn);
        });
        document.querySelectorAll('[data-tab-panel="' + grp + '"]').forEach(function (p) {
          p.classList.toggle('bgc-hidden', p.getAttribute('data-tab-id') !== tgt);
        });
        return;
      }

      var rangeBtn = e.target.closest('[data-chart-preset]');
      if (rangeBtn) {
        var chartId = rangeBtn.getAttribute('data-chart-target');
        var presetRaw = rangeBtn.getAttribute('data-chart-preset');
        var rGrp = rangeBtn.getAttribute('data-range-group');
        if (rGrp) {
          document.querySelectorAll('[data-range-group="' + rGrp + '"]').forEach(function (b) {
            b.classList.toggle('is-active', b === rangeBtn);
          });
        }
        var chartHost = document.getElementById(chartId);
        if (chartHost && presetRaw) {
          chartHost.setAttribute('data-chart-config', presetRaw);
          renderChartHost(chartHost);
        }
        return;
      }

      var filterBtn = e.target.closest('[data-filter-value]');
      if (filterBtn) {
        var fGroup = filterBtn.getAttribute('data-filter-group');
        var fVal = filterBtn.getAttribute('data-filter-value');
        document.querySelectorAll('[data-filter-group="' + fGroup + '"]').forEach(function (b) {
          b.classList.toggle('is-active', b === filterBtn);
        });
        document.querySelectorAll('[data-filter-item="' + fGroup + '"]').forEach(function (item) {
          var tags = (item.getAttribute('data-filter-tags') || '').split(',');
          var show = fVal === 'all' || tags.indexOf(fVal) !== -1;
          item.classList.toggle('bgc-hidden', !show);
        });
        return;
      }

      var selectRow = e.target.closest('[data-select-payload]');
      if (selectRow) {
        var sGrp = selectRow.getAttribute('data-select-group');
        document.querySelectorAll('[data-select-group="' + sGrp + '"]').forEach(function (r) {
          r.classList.toggle('is-selected', r === selectRow);
        });
        try {
          var payload = JSON.parse(selectRow.getAttribute('data-select-payload'));
          Object.keys(payload).forEach(function (key) {
            if (key === 'stateTone') {
              document.querySelectorAll('[data-bind-tone="' + sGrp + '.state"]').forEach(function (badge) {
                badge.classList.remove('bgc-delta-up', 'bgc-delta-warn', 'bgc-delta-down', 'bgc-delta-info');
                badge.classList.add('bgc-delta-' + payload.stateTone);
              });
              return;
            }
            document.querySelectorAll('[data-bind="' + sGrp + '.' + key + '"]').forEach(function (target) {
              target.textContent = String(payload[key]);
            });
          });
        } catch (_err) {
          /* ignore invalid payload */
        }
        var chartMapRaw = selectRow.getAttribute('data-select-charts');
        if (chartMapRaw) {
          try {
            var chartMap = JSON.parse(chartMapRaw);
            Object.keys(chartMap).forEach(function (cid) {
              var ch = document.getElementById(cid);
              if (ch) {
                ch.setAttribute('data-chart-config', JSON.stringify(chartMap[cid]));
                renderChartHost(ch);
              }
            });
          } catch (_err) {
            /* ignore invalid chart map */
          }
        }
        return;
      }

      var dayBtn = e.target.closest('[data-day-pill]');
      if (dayBtn) {
        var dGrp = dayBtn.getAttribute('data-day-group');
        document.querySelectorAll('[data-day-group="' + dGrp + '"]').forEach(function (b) {
          b.classList.toggle('is-active', b === dayBtn);
        });
        var dDelta = dayBtn.getAttribute('data-day-delta');
        if (dDelta) {
          document.querySelectorAll('[data-bind="day.delta"]').forEach(function (n) { n.textContent = dDelta; });
        }
        var dFocus = dayBtn.getAttribute('data-day-focus');
        var dChart = document.getElementById(dayBtn.getAttribute('data-day-chart') || '');
        if (dChart && dFocus !== null) {
          try {
            var cfg = JSON.parse(dChart.getAttribute('data-chart-config') || '{}');
            cfg.focusIndex = Number(dFocus);
            dChart.setAttribute('data-chart-config', JSON.stringify(cfg));
            renderChartHost(dChart);
          } catch (_err) {
            /* ignore */
          }
        }
        return;
      }

      var calDay = e.target.closest('[data-cal-day]');
      if (calDay) {
        var calHost = calDay.closest('.bgc-cal-grid');
        if (calHost) {
          calHost.querySelectorAll('[data-cal-day]').forEach(function (d) { d.classList.toggle('is-today', d === calDay); });
        }
        var calLabel = calDay.getAttribute('data-cal-day');
        document.querySelectorAll('[data-bind="cal.selected"]').forEach(function (n) { n.textContent = calLabel; });
        return;
      }

      var pinBtn = e.target.closest('[data-map-pin]');
      if (pinBtn) {
        var zone = pinBtn.getAttribute('data-map-pin');
        var wasActive = pinBtn.classList.contains('is-active');
        var stage = pinBtn.closest('.bgc-zone-stage');
        if (stage) {
          stage.querySelectorAll('[data-map-pin]').forEach(function (p) { p.classList.remove('is-active'); });
        }
        if (!wasActive) pinBtn.classList.add('is-active');
        var filterTarget = pinBtn.getAttribute('data-map-filter');
        if (filterTarget) {
          document.querySelectorAll('[data-search-item="' + filterTarget + '"]').forEach(function (row) {
            var hay = (row.getAttribute('data-search-text') || '').toLowerCase();
            var match = wasActive || hay.indexOf(zone.toLowerCase()) !== -1;
            row.classList.toggle('bgc-hidden', !match);
          });
        }
        return;
      }

      var expandBtn = e.target.closest('[data-expand-card]');
      if (expandBtn) {
        var card = expandBtn.closest('article, section');
        if (card) openFocusModal(card);
        return;
      }

      if (e.target.closest('[data-focus-close]') || e.target.classList.contains('bgc-focus-backdrop')) {
        closeFocusModal();
        return;
      }

      var kanbanMove = e.target.closest('[data-kanban-move]');
      if (kanbanMove) {
        var dir = kanbanMove.getAttribute('data-kanban-move');
        var kCard = kanbanMove.closest('.bgc-task-card');
        var kCol = kanbanMove.closest('.bgc-kanban-col');
        var kBoard = kanbanMove.closest('.bgc-kanban');
        if (kCard && kCol && kBoard) {
          var cols = Array.prototype.slice.call(kBoard.querySelectorAll('.bgc-kanban-col'));
          var idx = cols.indexOf(kCol);
          var nextIdx = dir === 'next' ? idx + 1 : idx - 1;
          if (nextIdx >= 0 && nextIdx < cols.length) {
            cols[nextIdx].appendChild(kCard);
            cols.forEach(function (c) {
              var badge = c.querySelector('.bgc-count');
              if (badge) badge.textContent = String(c.querySelectorAll('.bgc-task-card').length);
            });
          }
        }
        return;
      }

      var sortBtn = e.target.closest('[data-sort-col]');
      if (sortBtn) {
        var colIdx = Number(sortBtn.getAttribute('data-sort-col'));
        var table = sortBtn.closest('table');
        if (table && table.tBodies[0]) {
          var tbody = table.tBodies[0];
          var asc = sortBtn.getAttribute('data-sort-dir') !== 'asc';
          table.querySelectorAll('[data-sort-col]').forEach(function (b) {
            b.removeAttribute('data-sort-dir');
            var arr = b.querySelector('.bgc-sort-arrow');
            if (arr) arr.textContent = '↕';
          });
          sortBtn.setAttribute('data-sort-dir', asc ? 'asc' : 'desc');
          var activeArr = sortBtn.querySelector('.bgc-sort-arrow');
          if (activeArr) activeArr.textContent = asc ? '↑' : '↓';
          var rows = Array.prototype.slice.call(tbody.rows);
          rows.sort(function (a, b) {
            var av = (a.cells[colIdx] ? a.cells[colIdx].textContent : '').trim();
            var bv = (b.cells[colIdx] ? b.cells[colIdx].textContent : '').trim();
            var an = Number(av);
            var bn = Number(bv);
            var cmp = (!isNaN(an) && !isNaN(bn) && av !== '' && bv !== '') ? (an - bn) : av.localeCompare(bv);
            return asc ? cmp : -cmp;
          });
          rows.forEach(function (r) { tbody.appendChild(r); });
        }
        return;
      }

      var createSubmit = e.target.closest('[data-create-submit]');
      if (createSubmit) {
        var kind = createSubmit.getAttribute('data-create-submit');
        handleLiveCreate(kind, createSubmit.closest('.bgc-drawer'));
        return;
      }

      var sw = e.target.closest('[data-switch]');
      if (sw) {
        var cur = sw.getAttribute('aria-checked') === 'true';
        var nextState = !cur;
        sw.setAttribute('aria-checked', nextState ? 'true' : 'false');
        var statusTarget = sw.getAttribute('data-switch-label');
        if (statusTarget) {
          var labelNode = document.getElementById(statusTarget);
          if (labelNode) labelNode.textContent = nextState ? 'Active' : 'Standby';
        }
        var spokeId = sw.getAttribute('data-switch-spoke');
        if (spokeId) {
          var spokeEl = document.getElementById(spokeId);
          if (spokeEl) spokeEl.classList.toggle('is-off', !nextState);
        }
        return;
      }

      var drawerOpen = e.target.closest('[data-drawer-open]');
      if (drawerOpen) {
        var dId = drawerOpen.getAttribute('data-drawer-open');
        var drawer = document.getElementById(dId);
        if (drawer) {
          var title = drawerOpen.getAttribute('data-drawer-title');
          var sub = drawerOpen.getAttribute('data-drawer-sub');
          if (title) {
            var tNode = drawer.querySelector('[data-drawer-bind="title"]');
            if (tNode) tNode.textContent = title;
          }
          if (sub) {
            var sNode = drawer.querySelector('[data-drawer-bind="sub"]');
            if (sNode) sNode.textContent = sub;
          }
          drawer.classList.remove('bgc-hidden');
        }
        closeAllMenus(null);
        return;
      }

      if (e.target.closest('[data-drawer-close]') || e.target.classList.contains('bgc-drawer-backdrop')) {
        document.querySelectorAll('.bgc-drawer-backdrop').forEach(function (d) { d.classList.add('bgc-hidden'); });
        return;
      }

      var viewBtn = e.target.closest('[data-view-switch]');
      if (viewBtn) {
        var targetView = viewBtn.getAttribute('data-view-switch');
        var viewTitle = viewBtn.getAttribute('data-view-title');
        document.querySelectorAll('[data-view-panel]').forEach(function (vp) {
          vp.classList.toggle('bgc-hidden', vp.getAttribute('data-view-panel') !== targetView);
        });
        if (viewTitle) {
          document.querySelectorAll('[data-console-label]').forEach(function (n) { n.textContent = viewTitle; });
        }
        if (targetView === 'topology') {
          startTopologyCanvas();
        }
        closeAllMenus(null);
        return;
      }

      var cmdTrigger = e.target.closest('[data-cmdk-open]');
      if (cmdTrigger) {
        openCmdk();
        return;
      }

      if (e.target.classList.contains('bgc-cmdk-backdrop')) {
        closeCmdk();
      }
    });

    document.addEventListener('input', function (e) {
      var search = e.target.closest('[data-search-group]');
      if (search) {
        var grp = search.getAttribute('data-search-group');
        var q = search.value.trim().toLowerCase();
        document.querySelectorAll('[data-search-item="' + grp + '"]').forEach(function (item) {
          var hay = (item.getAttribute('data-search-text') || item.textContent || '').toLowerCase();
          item.classList.toggle('bgc-hidden', q.length > 0 && hay.indexOf(q) === -1);
        });
      }

      var confirmInp = e.target.closest('[data-confirm-target]');
      if (confirmInp) {
        var btnId = confirmInp.getAttribute('data-confirm-btn');
        var expected = (confirmInp.getAttribute('data-confirm-target') || '').trim().toLowerCase();
        var btn = btnId ? document.getElementById(btnId) : null;
        if (btn) {
          btn.disabled = confirmInp.value.trim().toLowerCase() !== expected;
        }
      }
    });

    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        toggleCmdk();
      } else if (e.key === 'Escape') {
        closeAllMenus(null);
        closeCmdk();
        closeFocusModal();
        document.querySelectorAll('.bgc-drawer-backdrop').forEach(function (d) { d.classList.add('bgc-hidden'); });
      }
    });
  }

  /* ================================================================
     BENTO FOCUS ZOOM MODAL & LIVE CREATE HELPERS (ZERO innerHTML)
     ================================================================ */
  var focusBackdrop = null;

  function closeFocusModal() {
    if (focusBackdrop && focusBackdrop.parentNode) {
      focusBackdrop.parentNode.removeChild(focusBackdrop);
    }
    focusBackdrop = null;
  }

  function openFocusModal(card) {
    closeFocusModal();
    focusBackdrop = el('div', { class: 'bgc-focus-backdrop', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Focused module' });
    var modal = el('div', { class: 'bgc-focus-modal glass-lit-violet' });
    var bar = el('div', { class: 'bgc-row-between' });
    bar.appendChild(el('span', { class: 'bgc-label' }, 'Focused Module Inspection'));
    var closeBtn = el('button', { type: 'button', class: 'bgc-btn bgc-btn-sm', 'data-focus-close': 'true' }, 'Close (Esc)');
    bar.appendChild(closeBtn);
    var cloned = card.cloneNode(true);
    cloned.querySelectorAll('[data-expand-card]').forEach(function (b) { b.remove(); });
    modal.appendChild(bar);
    modal.appendChild(cloned);
    focusBackdrop.appendChild(modal);
    document.body.appendChild(focusBackdrop);
  }

  function handleLiveCreate(kind, drawer) {
    if (!drawer) return;
    if (kind === 'initiative') {
      var titleInp = drawer.querySelector('[data-field="title"]');
      var crewInp = drawer.querySelector('[data-field="crew"]');
      var titleVal = titleInp && titleInp.value.trim() ? titleInp.value.trim() : 'New Rollout Item';
      var crewVal = crewInp && crewInp.value.trim() ? crewInp.value.trim() : 'Core Platform Crew';
      var rootScope = drawer.closest('.studio-pane') || document;
      var queuedCol = rootScope.querySelector('.bgc-kanban-col-backlog');
      if (queuedCol) {
        var newTask = el('div', { class: 'bgc-task-card' });
        newTask.appendChild(el('strong', null, titleVal));
        newTask.appendChild(el('span', { class: 'bgc-muted' }, crewVal));
        var act = el('div', { class: 'bgc-kanban-actions' });
        act.appendChild(el('button', { type: 'button', class: 'bgc-kanban-step', 'data-kanban-move': 'prev', 'aria-label': 'Move card to previous stage' }, '←'));
        act.appendChild(el('button', { type: 'button', class: 'bgc-kanban-step', 'data-kanban-move': 'next' }, 'Move →'));
        newTask.appendChild(act);
        queuedCol.appendChild(newTask);
        var qCnt = queuedCol.querySelector('.bgc-count');
        if (qCnt) qCnt.textContent = String(queuedCol.querySelectorAll('.bgc-task-card').length);
      }
      if (titleInp) titleInp.value = '';
    } else if (kind === 'member') {
      var nameInp = drawer.querySelector('[data-field="name"]');
      var emailInp = drawer.querySelector('[data-field="email"]');
      var roleInp = drawer.querySelector('[data-field="role"]');
      var nameVal = nameInp && nameInp.value.trim() ? nameInp.value.trim() : 'New Operator';
      var emailVal = emailInp && emailInp.value.trim() ? emailInp.value.trim() : 'new.operator@example.local';
      var roleVal = roleInp && roleInp.value.trim() ? roleInp.value.trim() : 'Operator';
      var dScope = drawer.closest('.studio-pane') || document;
      var tbody = dScope.querySelector('[data-directory-body]');
      if (tbody) {
        var initials = nameVal.split(/\s+/).slice(0, 2).map(function (s) { return s.charAt(0).toUpperCase(); }).join('') || 'OP';
        var tr = el('tr', { 'data-filter-item': 'dir', 'data-filter-tags': 'operator,pending', 'data-search-item': 'dir-rows' });
        var td1 = el('td');
        var rowDiv = el('div', { class: 'bgc-row' });
        rowDiv.appendChild(el('span', { class: 'bgc-avatar' }, initials));
        var infoDiv = el('div');
        infoDiv.appendChild(el('strong', null, nameVal));
        infoDiv.appendChild(el('div', { class: 'mono-data bgc-muted' }, emailVal));
        rowDiv.appendChild(infoDiv);
        td1.appendChild(rowDiv);
        tr.appendChild(td1);
        tr.appendChild(el('td', null, roleVal));
        tr.appendChild(el('td', { class: 'mono-data bgc-secondary' }, 'site-primary'));
        tr.appendChild(el('td', { class: 'bgc-num-col' }, '0'));
        var td5 = el('td');
        td5.appendChild(el('span', { class: 'bgc-delta bgc-delta-warn' }, 'Setup Pending'));
        tr.appendChild(td5);
        var td6 = el('td', { class: 'bgc-num-col' });
        td6.appendChild(el('span', { class: 'mono-data bgc-muted' }, 'Added'));
        tr.appendChild(td6);
        tbody.insertBefore(tr, tbody.firstChild);
      }
      if (nameInp) nameInp.value = '';
      if (emailInp) emailInp.value = '';
    }
    var backdrop = drawer.closest('.bgc-drawer-backdrop');
    if (backdrop) backdrop.classList.add('bgc-hidden');
  }

  /* ================================================================
     GLOBAL CMD+K COMMAND PALETTE (AUTO-MOUNTED ON EVERY TEMPLATE)
     ================================================================ */
  var cmdkBackdrop = null;
  var cmdkInput = null;
  var cmdkList = null;

  function buildCmdkCommands() {
    var items = [
      { label: 'Switch Surface: Black Transparent Glass', hint: 'Theme', run: function () { applyTheme('dark', null, true); } },
      { label: 'Switch Surface: White Transparent Glass', hint: 'Theme', run: function () { applyTheme('light', null, true); } },
      { label: 'Backdrop: Topology + Horizon', hint: 'Backdrop', run: function () { applyTheme(null, 'topology-horizon', true); } },
      { label: 'Backdrop: Blueprint Grid', hint: 'Backdrop', run: function () { applyTheme(null, 'blueprint', true); } },
      { label: 'Backdrop: Matte', hint: 'Backdrop', run: function () { applyTheme(null, 'matte', true); } },
      { label: 'Backdrop: Calibration Dots', hint: 'Backdrop', run: function () { applyTheme(null, 'dots', true); } },
      { label: 'Backdrop: Horizon Glow', hint: 'Backdrop', run: function () { applyTheme(null, 'horizon', true); } }
    ];
    document.querySelectorAll('[data-cmdk-action]').forEach(function (node) {
      items.push({
        label: node.getAttribute('data-cmdk-action'),
        hint: node.getAttribute('data-cmdk-hint') || 'Jump',
        run: function () { node.click(); }
      });
    });
    return items;
  }

  function renderCmdkList(query) {
    if (!cmdkList) return;
    clearNode(cmdkList);
    var q = (query || '').trim().toLowerCase();
    var matches = buildCmdkCommands().filter(function (c) {
      return !q || c.label.toLowerCase().indexOf(q) !== -1 || c.hint.toLowerCase().indexOf(q) !== -1;
    });
    if (!matches.length) {
      cmdkList.appendChild(el('div', { class: 'bgc-menu-item bgc-muted' }, 'No matching commands'));
      return;
    }
    matches.forEach(function (cmd, idx) {
      var btn = el('button', { type: 'button', class: 'bgc-cmdk-item' + (idx === 0 ? ' is-selected' : '') });
      btn.appendChild(el('span', null, cmd.label));
      btn.appendChild(el('span', { class: 'bgc-kbd' }, cmd.hint));
      btn.addEventListener('click', function () {
        cmd.run();
        closeCmdk();
      });
      cmdkList.appendChild(btn);
    });
  }

  function ensureCmdk() {
    if (cmdkBackdrop) return;
    cmdkBackdrop = el('div', { class: 'bgc-cmdk-backdrop bgc-hidden', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Command palette' });
    var panel = el('div', { class: 'bgc-cmdk-panel glass-lit-ice' });
    var row = el('div', { class: 'bgc-cmdk-input-row' });
    row.appendChild(el('span', { class: 'bgc-kbd' }, '⌘K'));
    cmdkInput = el('input', { type: 'text', class: 'bgc-input', placeholder: 'Search views, actions, or switch glass / backdrop...' });
    cmdkInput.addEventListener('input', function () { renderCmdkList(cmdkInput.value); });
    cmdkInput.addEventListener('keydown', function (e) {
      var items = Array.prototype.slice.call(cmdkList.querySelectorAll('.bgc-cmdk-item'));
      var curIdx = items.findIndex(function (it) { return it.classList.contains('is-selected'); });
      if (e.key === 'ArrowDown' && items.length) {
        e.preventDefault();
        var nextIdx = (curIdx + 1) % items.length;
        items.forEach(function (it, i) { it.classList.toggle('is-selected', i === nextIdx); });
        items[nextIdx].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'ArrowUp' && items.length) {
        e.preventDefault();
        var prevIdx = (curIdx - 1 + items.length) % items.length;
        items.forEach(function (it, i) { it.classList.toggle('is-selected', i === prevIdx); });
        items[prevIdx].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter') {
        var active = cmdkList.querySelector('.is-selected');
        if (active) active.click();
      }
    });
    row.appendChild(cmdkInput);
    row.appendChild(el('span', { class: 'bgc-kbd' }, 'Esc'));
    cmdkList = el('div', { class: 'bgc-cmdk-list bgc-scroll' });
    var foot = el('div', { class: 'bgc-cmdk-foot' });
    foot.appendChild(el('span', null, '↑↓ Navigate · ↵ Select · Esc Close'));
    foot.appendChild(el('span', { class: 'mono-data' }, 'Black Glass ⌘K'));
    panel.appendChild(row);
    panel.appendChild(cmdkList);
    panel.appendChild(foot);
    cmdkBackdrop.appendChild(panel);
    document.body.appendChild(cmdkBackdrop);
  }

  function openCmdk() {
    ensureCmdk();
    cmdkBackdrop.classList.remove('bgc-hidden');
    cmdkInput.value = '';
    renderCmdkList('');
    cmdkInput.focus();
  }

  function closeCmdk() {
    if (cmdkBackdrop) cmdkBackdrop.classList.add('bgc-hidden');
  }

  function toggleCmdk() {
    ensureCmdk();
    if (cmdkBackdrop.classList.contains('bgc-hidden')) openCmdk();
    else closeCmdk();
  }

  /* ================================================================
     CONCENTRIC TOPOLOGY CANVAS (FOR TEMPLATE 01)
     ================================================================ */
  var topoStarted = false;
  function startTopologyCanvas() {
    var canvas = document.getElementById('bg-topology-canvas');
    if (!canvas || topoStarted) return;
    topoStarted = true;
    var ctx = canvas.getContext('2d');
    var nodes = [
      { id: 'core', label: 'Control Core', ring: 0, angle: 0, group: 'fabric', status: 'emerald', detail: 'Primary HA Control Plane · 2/2 Healthy' },
      { id: 'vlan-10', label: 'VLAN 10 Core', ring: 1, angle: -2.4, group: 'fabric', status: 'emerald', detail: '192.0.2.0/24 · 62% utilized' },
      { id: 'dns-core', label: 'DNS', ring: 1, angle: -0.6, group: 'fabric', status: 'cyan', detail: '142.8k/24h · 28.4% blocked' },
      { id: 'ntp-s2', label: 'NTP Stratum 2', ring: 1, angle: 0.7, group: 'fabric', status: 'emerald', detail: 'Locked ±0.42ms · NTS-KE :4460' },
      { id: 'idp-oidc', label: 'Identity', ring: 1, angle: 2.0, group: 'fabric', status: 'cyan', detail: '14 Apps · OIDC PKCE + Passkeys' },
      { id: 'hv-01', label: 'hv-01.example.local', ring: 2, angle: -2.7, group: 'metal', status: 'gold', detail: 'Hypervisor · Rack 1 U4 · 192.0.2.10' },
      { id: 'hv-02', label: 'hv-02.example.local', ring: 2, angle: -1.8, group: 'metal', status: 'emerald', detail: 'Hypervisor · Rack 1 U6 · 192.0.2.11' },
      { id: 'nas-01', label: 'nas-01.example.local', ring: 2, angle: 2.6, group: 'metal', status: 'emerald', detail: 'ZFS Pool · Rack 1 U8 · 192.0.2.20' },
      { id: 'edge-gw', label: 'edge-gw-01', ring: 2, angle: -0.9, group: 'metal', status: 'emerald', detail: 'Edge Router · 192.0.2.1' },
      { id: 'pg-01', label: 'pg-primary', ring: 3, angle: -2.9, group: 'workload', status: 'gold', detail: 'PostgreSQL · Pending service reload' },
      { id: 'git-01', label: 'Git Forge', ring: 3, angle: 1.7, group: 'workload', status: 'cyan', detail: 'OIDC App · Runs on hv-01' },
      { id: 'iot-04', label: 'sensor-04', ring: 3, angle: -1.4, group: 'signal', status: 'gold', detail: 'DHCP IP drifted .41 -> .44' }
    ];
    var edges = [
      ['core', 'vlan-10', 38], ['core', 'dns-core', 62], ['core', 'ntp-s2', 8], ['core', 'idp-oidc', 6],
      ['edge-gw', 'vlan-10', 44], ['edge-gw', 'dns-core', 51], ['vlan-10', 'hv-01', 28], ['vlan-10', 'hv-02', 22],
      ['vlan-10', 'nas-01', 14], ['hv-01', 'pg-01', 34], ['hv-01', 'git-01', 12], ['idp-oidc', 'git-01', 4], ['vlan-10', 'iot-04', 9]
    ];
    var radii = [0, 96, 180, 255];
    var filter = 'all';
    var mode = 'hide';
    var selected = nodes[0];
    var tick = 0;

    function resize() {
      var rect = canvas.parentElement.getBoundingClientRect();
      var dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(300, rect.width) * dpr;
      canvas.height = Math.max(420, rect.height) * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    function showNode(n) {
      selected = n;
      var t = document.getElementById('topo-node-title');
      var d = document.getElementById('topo-node-detail');
      var g = document.getElementById('topo-node-group');
      if (t) t.textContent = n.label;
      if (d) d.textContent = n.detail;
      if (g) g.textContent = n.group.toUpperCase();
    }
    showNode(nodes[0]);

    document.querySelectorAll('[data-topo-filter]').forEach(function (b) {
      b.addEventListener('click', function () {
        filter = b.getAttribute('data-topo-filter');
        document.querySelectorAll('[data-topo-filter]').forEach(function (x) { x.classList.toggle('is-active', x === b); });
      });
    });
    document.querySelectorAll('[data-topo-mode]').forEach(function (b) {
      b.addEventListener('click', function () {
        mode = b.getAttribute('data-topo-mode');
        document.querySelectorAll('[data-topo-mode]').forEach(function (x) { x.classList.toggle('is-active', x === b); });
      });
    });

    canvas.addEventListener('click', function (e) {
      var rect = canvas.getBoundingClientRect();
      var mx = e.clientX - rect.left - rect.width / 2;
      var my = e.clientY - rect.top - rect.height / 2;
      nodes.forEach(function (n) {
        var nx = Math.cos(n.angle) * radii[n.ring];
        var ny = Math.sin(n.angle) * radii[n.ring];
        if (Math.hypot(mx - nx, my - ny) < 22) showNode(n);
      });
    });

    function draw() {
      var rect = canvas.getBoundingClientRect();
      var cx = rect.width / 2;
      var cy = rect.height / 2;
      var isLight = getAppRoot().getAttribute('data-glass') === 'light';
      ctx.clearRect(0, 0, rect.width, rect.height);

      radii.slice(1).forEach(function (r) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = isLight ? 'rgba(9,9,11,0.09)' : 'rgba(255,255,255,0.08)';
        ctx.setLineDash([4, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
      });

      var byId = {};
      nodes.forEach(function (n) {
        n.px = cx + Math.cos(n.angle) * radii[n.ring];
        n.py = cy + Math.sin(n.angle) * radii[n.ring];
        n.vis = filter === 'all' || n.group === filter;
        byId[n.id] = n;
      });

      edges.forEach(function (ed, idx) {
        var a = byId[ed[0]];
        var b = byId[ed[1]];
        if (!a || !b) return;
        if (mode === 'hide' && (!a.vis || !b.vis)) return;
        var dim = (!a.vis || !b.vis);
        ctx.beginPath();
        ctx.moveTo(a.px, a.py);
        ctx.lineTo(b.px, b.py);
        ctx.strokeStyle = isLight ? (dim ? 'rgba(9,9,11,0.05)' : 'rgba(9,9,11,0.18)') : (dim ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.16)');
        ctx.stroke();

        if (!dim && ed[2] > 0) {
          var t = ((tick * (0.004 + ed[2] * 0.00008)) + idx * 0.17) % 1;
          var sx = a.px + (b.px - a.px) * t;
          var sy = a.py + (b.py - a.py) * t;
          ctx.beginPath();
          ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
          ctx.fillStyle = '#38BDF8';
          ctx.fill();
        }
      });

      var statusHex = { emerald: '#22C55E', cyan: '#38BDF8', gold: '#F59E0B', crimson: '#EF4444' };
      nodes.forEach(function (n) {
        if (mode === 'hide' && !n.vis) return;
        ctx.globalAlpha = n.vis ? 1 : 0.2;
        ctx.beginPath();
        ctx.arc(n.px, n.py, n === selected ? 17 : 13, 0, Math.PI * 2);
        ctx.fillStyle = isLight ? 'rgba(255,255,255,0.92)' : 'rgba(12,13,18,0.92)';
        ctx.fill();
        ctx.lineWidth = n === selected ? 2 : 1.3;
        ctx.strokeStyle = statusHex[n.status] || '#38BDF8';
        ctx.stroke();
        ctx.font = '11px ui-monospace, monospace';
        ctx.fillStyle = isLight ? '#09090B' : '#E4E4E7';
        ctx.textAlign = 'center';
        ctx.fillText(n.label, n.px, n.py + 28);
        ctx.globalAlpha = 1;
      });

      tick += 1;
      window.requestAnimationFrame(draw);
    }
    window.requestAnimationFrame(draw);
  }

  document.addEventListener('DOMContentLoaded', function () {
    initTheme();
    initCharts();
    initTilt();
    initClocks();
    initInteractions();
  });

  window.BlackGlass = {
    applyTheme: applyTheme,
    renderCharts: initCharts,
    openCommandPalette: openCmdk
  };
})();
