# Jarvis Spatial Glass HUD — Universal Web Framework Template

A zero-build, config-driven, film-grade **3D Spatial Glass HUD Framework** that adapts to any application domain (homelab ops, AI agent cockpits, hardware-signing vaults, DevOps pipelines, or SaaS admin consoles) by swapping a single declarative config file.

## Architecture

```text
spatial-hud-framework/
├── index.html                  # Clean semantic shell mount point (no hardcoded domain)
├── core/
│   ├── hud-tokens.css          # Beveled optical glass, 6 themes, 3 geometries, responsive tiers
│   ├── hud-stage-3d.js         # Pluggable 3D engine (Time Loom, Vision Lattice, Orbital, Ambient CSS)
│   ├── hud-shell.js            # Router, ⌘K Palette, Inspector Drawer, Radial Menu, Settings Gear, Shortcuts
│   └── hud-data-adapter.js     # Mock, REST polling, and WebSocket live data adapter
└── configs/
    ├── chronos.config.js       # Temporal & Spatial Telemetry OS
    ├── cluster.config.js       # Generic Distributed Cluster & Edge Ops Cockpit
    └── vault.config.js         # Hardware Signing & Policy Vault Console
```

## Diegetic 3D Data Mapping

- **Moving Photons along Streams** → Live application activity, throughput, or events.
- **Structural 3D Rings** → Server nodes, clusters, or hardware modules with health halos (`ok` emerald · `warn` gold · `alert` crimson), raycaster click-to-inspect, and 3D Fly-To camera focus.
- **Diverging 3D Offshoot Branches** → Intentional per-node offshoots (`entity.offshoots[]` such as incidents, backup streams, or pending approvals) anchored directly to their parent ring.

## Quickstart

1. Serve this folder with any static server (`python3 -m http.server 8788`).
2. Copy any file in `configs/` to create your own domain config (`my-app.config.js`).
3. To connect live backend telemetry, set `transportOptions: { transport: 'websocket', url: 'wss://...' }` or `{ transport: 'rest', url: '/api/telemetry', pollMs: 5000 }` on your config object.
