# Universal Domain-Adaptation Guide

How to adapt `templates/spatial-hud-framework/` to **any** web application in minutes without rewriting layout, navigation, or 3D code.

---

## 1. Domain Mapping Matrix (How Different Apps Map to the Framework)

| App Domain | Recommended 3D Stage | 3D Rings / Core Entities | Moving Photons | Intentional Offshoots | Sub-Views (`table` / `ledger` / `grid`) |
|---|---|---|---|---|---|
| **Cloud / DevOps / Homelab** | `temporal-loom` | Top 4 Clusters or Hosts | Requests/sec / Network I/O | Active backups, I/O spikes, rollbacks | Hosts Table · Deploy Audit · Active Services |
| **AI Agent Orchestrator** | `neural-lattice` or `temporal-loom` | Agent Pools / Pipelines | Live tool calls / Token flow | Escalations, retries, sub-agent forks | Sessions Table · Trace Ledger · Agent Roster |
| **Security / Key Vault** | `neural-lattice` | HSMs / Policy Enclaves | Attestations / Signed payloads | Pending multi-sig approvals, blocked txns | Signers Table · Cryptographic Audit · Policy Guards |
| **Finance / Trading Ops** | `orbital-cluster` or `temporal-loom` | Exchanges / Liquidity Pools | Order fills / Tick stream | Risk threshold alerts, margin calls | Venues Table · Execution Ledger · Strategies |
| **IoT / Robotics Fleet** | `orbital-cluster` | Sectors / Fleet Groups | Telemetry packets | Battery alerts, geofence breaches | Devices Table · Incident Log · Mission Profiles |
| **SaaS Admin / B2B Ops** | `ambient-css` or `hybrid` | Tenant Tiers / Regions | API traffic / Webhooks | Billing failures, webhook retries | Tenants Table · Activity Log · Integrations |

> **Scaling Rule (>5 entities):** Never render 20+ rings in 3D. Map the 3–5 3D rings to **aggregated tiers/clusters** (or the top 4 critical nodes), display `"View all N →"` in the left wing, and put the full searchable dataset in the `table` view and `⌘K` Command Palette.

---

## 2. Declarative `hud.config.js` Contract

Every app is defined by one plain object:

```js
export const appConfig = {
  brand: { name: 'APPNAME', subtitle: 'One-line purpose', env: 'PROD · REGION' },
  defaults: { theme: 'cyan', archetype: 'temporal-loom' }, // gold|emerald|cyan|crimson|cobalt|frost
  globalActions: [                                         // 0–3 primary dock actions
    { id: 'pulse', label: 'Run Health Check', primary: true },
  ],
  labels: {
    entitySingular: 'Node', entitiesPlural: 'Nodes', groupLabel: 'Region',
    primaryMetric: 'CPU Load', primaryUnit: '%',
    throughput: 'Throughput', throughputUnit: 'req/s',
    workerSingular: 'Worker', workerLoad: 'Utilization',
  },
  routes: [                                                // 3–6 routes; kinds: overview|table|ledger|grid
    { id: 'overview', label: 'Overview', kind: 'overview' },
    { id: 'nodes',    label: 'Nodes',    kind: 'table',  title: 'All Nodes', description: '...' },
    { id: 'events',   label: 'Events',   kind: 'ledger', title: 'Audit Log', description: '...' },
    { id: 'workers',  label: 'Workers',  kind: 'grid',   title: 'Workloads', description: '...' },
  ],
  entities: [
    {
      name: 'NODE-01', group: 'US-East', status: 'ok', statusLabel: 'Healthy',
      primaryMetric: '24.2', throughput: '1.42', health: '99.8', latency: '4.2 ms',
      series: [1.1, 1.2, 1.3, 1.25, 1.4, 1.42],            // Drives the real SVG sparkline
      offshoots: [{ label: 'Backup Sync', severity: 'warn', dir: 1 }], // Intentional 3D branch
    },
  ],
  workers: [{ name: 'Worker-1', role: 'Queue', status: 'ok', load: 54, task: '...' }],
  ledger:  [{ time: '16:12:08', title: '...', desc: '...', tag: 'DEPLOY' }],
};
```

---

## 3. Connecting Real Live Data (`HudDataAdapter`)

Keep all network/transport code inside `core/hud-data-adapter.js` (never inside pure UI rendering):

- **WebSocket / SSE:** Pass `{ transport: 'websocket', url: 'wss://api.example.com/telemetry' }`. Push JSON patches `{ entities, ledger, workers, burst: true }`; setting `burst: true` automatically triggers a live photon surge along the 3D streams.
- **REST Polling:** Pass `{ transport: 'rest', url: '/api/v1/hud-snapshot', pollMs: 5000 }`.
- **Action Dispatch:** Override `adapter.dispatchAction(actionId, entityIdx)` to send authenticated `POST` requests to your backend; treat UI state strictly as optimistic UX feedback, never as authorization.
