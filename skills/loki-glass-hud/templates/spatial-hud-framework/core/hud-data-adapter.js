/**
 * Universal Live Data Adapter (Mock | REST Polling | WebSocket / SSE)
 * Swap the transport without touching any UI or 3D stage code.
 */
export class HudDataAdapter {
  constructor(config, { transport = 'mock', url = null, pollMs = 5000 } = {}) {
    this.config = structuredClone(config);
    this.transport = transport;
    this.url = url;
    this.pollMs = pollMs;
    this.listeners = new Set();
    this.ws = null;
    this.timer = null;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(event) {
    this.listeners.forEach((fn) => fn(event));
  }

  connect() {
    this.disconnect();
    if (this.transport === 'websocket' && this.url) {
      this.ws = new WebSocket(this.url);
      this.ws.onmessage = (msg) => {
        try {
          const payload = JSON.parse(msg.data);
          this.applyPatch(payload);
        } catch { /* ignore malformed frame */ }
      };
    } else if (this.transport === 'rest' && this.url) {
      const poll = async () => {
        try {
          const res = await fetch(this.url);
          if (res.ok) this.applyPatch(await res.json());
        } catch { /* retry next interval */ }
      };
      poll();
      this.timer = setInterval(poll, this.pollMs);
    }
  }

  disconnect() {
    if (this.ws) { this.ws.close(); this.ws = null; }
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  }

  applyPatch(patch) {
    if (Array.isArray(patch.entities)) this.config.entities = patch.entities;
    if (Array.isArray(patch.ledger)) this.config.ledger = patch.ledger;
    if (Array.isArray(patch.workers)) this.config.workers = patch.workers;
    this.emit({ type: 'state', config: this.config, burst: Boolean(patch.burst) });
  }

  dispatchAction(actionId, entityIdx = 0) {
    const entity = this.config.entities[entityIdx];
    const now = new Date().toISOString().slice(11, 19);

    if (actionId === 'cycle-health' && entity) {
      const cycle = {
        ok:    { status: 'warn',  statusLabel: 'Elevated', health: '84.2', primaryMetric: '+0.312' },
        warn:  { status: 'alert', statusLabel: 'Alert',    health: '58.4', primaryMetric: '+1.890' },
        alert: { status: 'ok',    statusLabel: 'Nominal',  health: '99.9', primaryMetric: '+0.004' },
      };
      Object.assign(entity, cycle[entity.status] || cycle.alert);
      this.config.ledger.unshift({
        time: now,
        title: `${entity.name} transitioned to ${entity.statusLabel}`,
        desc: `3D node ring halo and telemetry updated (${entity.health}% health).`,
        tag: entity.status === 'alert' ? 'ALERT' : 'HEALTH',
      });
      this.emit({ type: 'state', config: this.config, burst: true, tone: 'chime' });
      return;
    }

    if (actionId === 'pulse') {
      this.emit({ type: 'pulse', tone: 'chime' });
      return;
    }

    if (actionId === 'spawn-event') {
      this.config.ledger.unshift({
        time: now,
        title: `New live activity dispatched on ${entity ? entity.name : this.config.brand.name}`,
        desc: `Telemetry stream burst recorded via ${this.transport.toUpperCase()} adapter.`,
        tag: 'ACTIVITY',
      });
      this.emit({ type: 'spawn', config: this.config, burst: true, tone: 'tick' });
    }
  }
}
