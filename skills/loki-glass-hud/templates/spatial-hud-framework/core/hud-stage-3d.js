/**
 * Jarvis Spatial Glass HUD — Pluggable 3D Stage Engine
 * Archetypes: 'temporal-loom' | 'neural-lattice' | 'orbital-cluster' | 'ambient-css'
 * Every 3D element is data-driven:
 *   - Moving photons = live activity / throughput
 *   - Structural 3D rings = server nodes / entities with health halos & raycasting
 *   - Diverging 3D offshoot branches = intentional per-node offshoots (incidents,
 *     pending approvals, backup streams, or spawned jobs) anchored directly to their parent ring.
 */
import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

const HEALTH_HEX = { ok: 0x52D6B8, warn: 0xEFC26A, alert: 0xE85D63 };
const RING_LAYOUT = [
  { x: -1.95, radius: 0.80 },
  { x: -0.62, radius: 1.04 },
  { x:  0.74, radius: 0.94 },
  { x:  2.02, radius: 0.78 },
];

const CAMERA_POSES = {
  overview: { x: 0,    y: 0.15, z: 11.2 },
  table:    { x: 0.5,  y: 1.5,  z: 13.8 },
  ledger:   { x: -1.1, y: -0.2, z: 9.8 },
  grid:     { x: 0,    y: -0.8, z: 13.2 },
};

function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0.0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.65)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.14)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class HudStage3D {
  constructor({ canvas, labelsLayer, onSelectEntity, onContextEntity }) {
    this.canvas = canvas;
    this.labelsLayer = labelsLayer;
    this.onSelectEntity = onSelectEntity;
    this.onContextEntity = onContextEntity;

    this.archetype = 'temporal-loom';
    this.routeKind = 'overview';
    this.entities = [];
    this.selectedIdx = 0;
    this.flyToIdx = -1;
    this.hoveredIdx = -1;
    this.activityBoost = 0;
    this.timeRate = 1.0;
    this.tick = 0;

    this.colorPrimary = new THREE.Color('#EFC26A');
    this.colorSecondary = new THREE.Color('#52D6B8');
    this.colorHot = new THREE.Color('#FFF7E0');
    this.primaryMats = [];
    this.secondaryMats = [];

    this._initRenderer();
    this._buildTemporalLoom();
    this._buildNeuralLattice();
    this._buildOrbitalCluster();
    this._buildAmbientDust();
    this._bindPointer();
    this._lastFrame = performance.now();
    this._animate = this._animate.bind(this);
    this._onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      } else if (!this.rafId) {
        this._lastFrame = performance.now();
        this.rafId = requestAnimationFrame(this._animate);
      }
    };
    document.addEventListener('visibilitychange', this._onVisibility);
    this.rafId = requestAnimationFrame(this._animate);
  }

  _initRenderer() {
    this.vw = window.innerWidth;
    this.vh = window.innerHeight;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.vw, this.vh);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x040507, 0.05);
    this.camera = new THREE.PerspectiveCamera(42, this.vw / this.vh, 0.1, 100);
    this.camera.position.set(0, 0.15, 11.2);
    this.camLookTarget = new THREE.Vector3();
    this.camLookCurr = new THREE.Vector3();
    this._tmpVec = new THREE.Vector3();
    this._projVec = new THREE.Vector3();
    this._scaleVec = new THREE.Vector3();

    this.rootGroup = new THREE.Group();
    this.scene.add(this.rootGroup);
    this.glowTex = makeGlowTexture();
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  _buildTemporalLoom() {
    this.temporalGroup = new THREE.Group();
    this.rootGroup.add(this.temporalGroup);

    this.strandCurves = [];
    for (let s = 0; s < 10; s++) {
      const pts = [];
      const phase = (s / 10) * Math.PI * 2;
      const radius = 0.20 + (s % 4) * 0.12;
      for (let i = 0; i <= 110; i++) {
        const u = (i / 110) * 2 - 1;
        const x = u * 8.4;
        const twist = u * 5.4 + phase;
        const waist = 0.36 + 0.64 * Math.pow(Math.abs(u), 1.45);
        pts.push(new THREE.Vector3(x, Math.sin(twist) * radius * waist + Math.sin(u * 2.0) * 0.16, Math.cos(twist) * radius * waist));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      this.strandCurves.push(curve);

      const isSec = s % 3 === 0;
      const coreMat = new THREE.MeshBasicMaterial({
        color: s === 0 ? this.colorHot : (isSec ? this.colorSecondary : this.colorPrimary),
        transparent: true, opacity: s === 0 ? 0.60 : 0.24, blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const auraMat = new THREE.MeshBasicMaterial({
        color: isSec ? this.colorSecondary : this.colorPrimary,
        transparent: true, opacity: s === 0 ? 0.09 : 0.04, blending: THREE.AdditiveBlending, depthWrite: false,
      });
      if (s !== 0) (isSec ? this.secondaryMats : this.primaryMats).push(coreMat);
      (isSec ? this.secondaryMats : this.primaryMats).push(auraMat);

      this.temporalGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 110, s === 0 ? 0.012 : 0.0055, 6, false), coreMat));
      this.temporalGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 80,  s === 0 ? 0.058 : 0.026, 6, false), auraMat));
    }

    // Streaming activity photons
    this.photonCount = 240;
    const pPos = new Float32Array(this.photonCount * 3);
    this.photonMeta = Array.from({ length: this.photonCount }, (_, i) => ({
      curveIdx: i % this.strandCurves.length,
      t: Math.random(),
      speed: 0.0006 + Math.random() * 0.0014,
    }));
    this.photonGeo = new THREE.BufferGeometry();
    this.photonGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: this.colorPrimary, map: this.glowTex, size: 0.16, transparent: true, opacity: 0.64,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.primaryMats.push(pMat);
    this.temporalGroup.add(new THREE.Points(this.photonGeo, pMat));

    // Container for intentional, entity-anchored offshoot branches
    this.offshootsGroup = new THREE.Group();
    this.temporalGroup.add(this.offshootsGroup);

    // 4 Structural Server Node Ring Assemblies
    this.nodeAssemblies = [];
    this.hitTargets = [];
    RING_LAYOUT.forEach((slot, idx) => {
      const asm = this._createStructuralRing(slot, idx);
      this.nodeAssemblies.push(asm);
    });
  }

  _createStructuralRing(slot, idx) {
    const group = new THREE.Group();
    group.position.x = slot.x;
    group.rotation.y = Math.PI / 2;
    const r = slot.radius;
    const hCol = new THREE.Color(HEALTH_HEX.ok);

    // 1. Titanium chassis flange
    const chassis = new THREE.Mesh(
      new THREE.RingGeometry(r - 0.055, r + 0.03, 72),
      new THREE.MeshBasicMaterial({ color: 0x161922, transparent: true, opacity: 0.52, side: THREE.DoubleSide })
    );
    group.add(chassis);

    // 2. Machined outer & health-tinted inner bezels
    const outerEdgeMat = new THREE.MeshBasicMaterial({ color: this.colorPrimary, transparent: true, opacity: 0.34 });
    const innerEdgeMat = new THREE.MeshBasicMaterial({ color: hCol, transparent: true, opacity: 0.56, blending: THREE.AdditiveBlending, depthWrite: false });
    this.primaryMats.push(outerEdgeMat);
    group.add(new THREE.Mesh(new THREE.TorusGeometry(r + 0.03, 0.005, 8, 96), outerEdgeMat));
    group.add(new THREE.Mesh(new THREE.TorusGeometry(r - 0.055, 0.007, 8, 96), innerEdgeMat));

    // 3. 4 Rotating segmented caliper brackets
    const caliperGroup = new THREE.Group();
    const caliperMat = new THREE.MeshBasicMaterial({ color: this.colorPrimary, transparent: true, opacity: 0.48 });
    this.primaryMats.push(caliperMat);
    for (let a = 0; a < 4; a++) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(r + 0.085, 0.011, 8, 28, Math.PI * 0.26), caliperMat);
      arc.rotation.z = (a * Math.PI) / 2 + 0.14;
      caliperGroup.add(arc);
    }
    group.add(caliperGroup);

    // 4. 24 Radial chronometer ticks
    const tickVerts = [];
    for (let t = 0; t < 24; t++) {
      const ang = (t / 24) * Math.PI * 2;
      const innerR = r - 0.05;
      const outerR = t % 6 === 0 ? r + 0.075 : r + 0.02;
      tickVerts.push(Math.cos(ang) * innerR, Math.sin(ang) * innerR, 0.008, Math.cos(ang) * outerR, Math.sin(ang) * outerR, 0.008);
    }
    const tickGeo = new THREE.BufferGeometry();
    tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(tickVerts, 3));
    const tickMat = new THREE.LineBasicMaterial({ color: hCol, transparent: true, opacity: 0.34 });
    group.add(new THREE.LineSegments(tickGeo, tickMat));

    // 5. Additive health aura halo
    const healthAuraMat = new THREE.MeshBasicMaterial({ color: hCol, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false });
    group.add(new THREE.Mesh(new THREE.TorusGeometry(r - 0.01, 0.028, 8, 84), healthAuraMat));

    // 6. Invisible raycast target
    const hitMesh = new THREE.Mesh(new THREE.TorusGeometry(r, 0.18, 8, 32), new THREE.MeshBasicMaterial({ visible: false }));
    hitMesh.userData.entityIdx = idx;
    group.add(hitMesh);
    this.hitTargets.push(hitMesh);

    this.temporalGroup.add(group);

    // Floating screen-space callout badge
    const calloutEl = document.createElement('button');
    calloutEl.type = 'button';
    calloutEl.className = 'node-callout';
    calloutEl.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return;
      e.stopPropagation();
      this.onSelectEntity?.(idx, { flyTo: true, openDrawer: true });
    });
    calloutEl.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.onContextEntity?.(e.clientX, e.clientY, idx);
    });
    this.labelsLayer.appendChild(calloutEl);

    return { idx, slot, group, caliperGroup, innerEdgeMat, tickMat, healthAuraMat, calloutEl, anchorLocal: new THREE.Vector3(0, r + 0.18, 0) };
  }

  /**
   * Rebuild intentional offshoot branches directly anchored to each parent Server Node Ring.
   * Each branch represents a real configured offshoot (incident, pending approval, backup job, etc.).
   */
  _rebuildIntentionalOffshoots() {
    while (this.offshootsGroup.children.length > 0) {
      const child = this.offshootsGroup.children.pop();
      child.geometry?.dispose();
      child.material?.dispose();
    }

    this.entities.slice(0, 4).forEach((entity, idx) => {
      const slot = RING_LAYOUT[idx];
      if (!slot) return;

      // Build list of intentional offshoots: explicit config offshoots + automatic alert/warn incident branch
      const offshoots = [...(entity.offshoots || [])];
      if (entity.status === 'alert' && !offshoots.some((o) => o.severity === 'alert')) {
        offshoots.push({ label: 'Threshold Fault', severity: 'alert', dir: idx % 2 ? -1 : 1 });
      }

      offshoots.forEach((off, oIdx) => {
        const dirY = off.dir || (oIdx % 2 === 0 ? 1 : -1);
        const dirZ = (idx % 2 === 0 ? 0.55 : -0.55);
        const pts = [];
        for (let i = 0; i <= 40; i++) {
          const t = i / 40;
          const x = slot.x + t * 2.55;
          const bend = Math.pow(t, 1.65);
          pts.push(new THREE.Vector3(x, dirY * bend * 1.75, dirZ * bend * 1.25));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const col = new THREE.Color(HEALTH_HEX[off.severity || entity.status] || HEALTH_HEX.ok);
        const isAlert = (off.severity || entity.status) === 'alert';

        const core = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 40, isAlert ? 0.009 : 0.006, 6, false),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: isAlert ? 0.68 : 0.34, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        const aura = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 32, isAlert ? 0.032 : 0.022, 6, false),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: isAlert ? 0.14 : 0.07, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        this.offshootsGroup.add(core, aura);
      });
    });
  }

  _buildNeuralLattice() {
    this.latticeGroup = new THREE.Group();
    this.latticeGroup.visible = false;
    this.rootGroup.add(this.latticeGroup);

    this.fresnelUniforms = { uColor: { value: this.colorPrimary.clone() }, uTime: { value: 0 } };
    const fresnelMat = new THREE.ShaderMaterial({
      uniforms: this.fresnelUniforms,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      vertexShader: `varying vec3 vN, vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 uColor; uniform float uTime; varying vec3 vN, vV; void main() { float f = pow(1.0 - abs(dot(vN, vV)), 2.4); float p = 0.8 + 0.2 * sin(uTime * 2.2); gl_FragColor = vec4(uColor * (0.35 + f * 1.3), (0.12 + f * 0.72) * p); }`,
    });
    this.mindCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.96, 1), fresnelMat);
    const wireMat = new THREE.MeshBasicMaterial({ color: this.colorPrimary, wireframe: true, transparent: true, opacity: 0.30, blending: THREE.AdditiveBlending, depthWrite: false });
    this.primaryMats.push(wireMat);
    this.mindHalo = new THREE.Mesh(new THREE.OctahedronGeometry(1.04, 1), wireMat);
    this.latticeGroup.add(this.mindCrystal, this.mindHalo);

    const nodes = Array.from({ length: 44 }, () => {
      const r = 1.6 + Math.random() * 1.4;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      return new THREE.Vector3(r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th), r * Math.cos(ph));
    });
    const verts = [];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        if (nodes[i].distanceTo(nodes[j]) < 1.38) verts.push(nodes[i].x, nodes[i].y, nodes[i].z, nodes[j].x, nodes[j].y, nodes[j].z);
      }
    }
    const lineMat = new THREE.LineBasicMaterial({ color: this.colorPrimary, transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false });
    this.primaryMats.push(lineMat);
    this.synLines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)), lineMat);
    const ptMat = new THREE.PointsMaterial({ color: this.colorSecondary, map: this.glowTex, size: 0.22, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    this.secondaryMats.push(ptMat);
    this.latticeGroup.add(this.synLines, new THREE.Points(new THREE.BufferGeometry().setFromPoints(nodes), ptMat));
  }

  _buildOrbitalCluster() {
    this.orbitalGroup = new THREE.Group();
    this.orbitalGroup.visible = false;
    this.rootGroup.add(this.orbitalGroup);

    [1.35, 2.05, 2.75].forEach((rad, i) => {
      const m = new THREE.MeshBasicMaterial({ color: i === 1 ? this.colorSecondary : this.colorPrimary, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false });
      (i === 1 ? this.secondaryMats : this.primaryMats).push(m);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.008, 8, 128), m);
      ring.rotation.x = Math.PI / 2.3 + i * 0.22;
      ring.rotation.y = i * 0.45;
      this.orbitalGroup.add(ring);
    });
  }

  _buildAmbientDust() {
    const pos = new Float32Array(220 * 3);
    for (let i = 0; i < 220; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 16;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 9;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 8;
    }
    const mat = new THREE.PointsMaterial({ color: this.colorPrimary, map: this.glowTex, size: 0.12, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false });
    this.primaryMats.push(mat);
    this.dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), mat);
    this.scene.add(this.dust);
  }

  _bindPointer() {
    this.targetRotX = 0.05; this.targetRotY = -0.09;
    this.userRotX = 0; this.userRotY = 0;
    let drag = false, lx = 0, ly = 0, downX = 0, downY = 0;

    window.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.hud-glass, .cmd-backdrop, .node-callout, .radial-menu')) return;
      drag = true; lx = downX = e.clientX; ly = downY = e.clientY;
    });
    window.addEventListener('pointerup', (e) => {
      if (drag && Math.hypot(e.clientX - downX, e.clientY - downY) < 6 && this.routeKind === 'overview' && this.archetype === 'temporal-loom') {
        this.ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
        this.raycaster.setFromCamera(this.ndc, this.camera);
        const hits = this.raycaster.intersectObjects(this.hitTargets, false);
        if (hits.length > 0) this.onSelectEntity?.(hits[0].object.userData.entityIdx, { flyTo: true, openDrawer: true });
        else this.flyToIdx = -1;
      }
      drag = false;
    });
    window.addEventListener('contextmenu', (e) => {
      if (this.routeKind !== 'overview' || this.archetype !== 'temporal-loom' || e.target.closest('.hud-glass, .node-callout')) return;
      this.ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      this.raycaster.setFromCamera(this.ndc, this.camera);
      const hits = this.raycaster.intersectObjects(this.hitTargets, false);
      if (hits.length > 0) {
        e.preventDefault();
        this.onContextEntity?.(e.clientX, e.clientY, hits[0].object.userData.entityIdx);
      }
    });
    window.addEventListener('pointermove', (e) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      document.documentElement.style.setProperty('--px', nx.toFixed(3));
      document.documentElement.style.setProperty('--py', ny.toFixed(3));
      this.targetRotY = -0.09 + nx * 0.24;
      this.targetRotX = 0.05 + ny * 0.16;
      if (drag) {
        this.userRotY += (e.clientX - lx) * 0.007;
        this.userRotX += (e.clientY - ly) * 0.007;
        lx = e.clientX; ly = e.clientY;
      } else if (this.routeKind === 'overview' && this.archetype === 'temporal-loom' && !e.target.closest('.hud-glass')) {
        this.ndc.set(nx, -ny);
        this.raycaster.setFromCamera(this.ndc, this.camera);
        const hits = this.raycaster.intersectObjects(this.hitTargets, false);
        this.hoveredIdx = hits.length > 0 ? hits[0].object.userData.entityIdx : -1;
        this.canvas.style.cursor = this.hoveredIdx >= 0 ? 'pointer' : 'grab';
      }
    });
    window.addEventListener('resize', () => {
      this.vw = window.innerWidth;
      this.vh = window.innerHeight;
      this.camera.aspect = this.vw / this.vh;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(this.vw, this.vh);
    });
  }

  setArchetype(mode) {
    this.archetype = mode;
    document.documentElement.setAttribute('data-hud-archetype', mode);
    this.temporalGroup.visible = mode === 'temporal-loom';
    this.latticeGroup.visible = mode === 'neural-lattice';
    this.orbitalGroup.visible = mode === 'orbital-cluster';
    this.canvas.style.opacity = mode === 'ambient-css' ? '0' : '';
  }

  setRouteKind(kind) {
    this.routeKind = kind;
    if (kind === 'overview') this.flyToIdx = -1;
  }

  setEntities(entities, selectedIdx = 0) {
    this.entities = entities;
    this.selectedIdx = selectedIdx;
    this.nodeAssemblies.forEach((asm, idx) => {
      const ent = entities[idx];
      if (!ent) { asm.group.visible = false; asm.calloutEl.style.display = 'none'; return; }
      asm.group.visible = true;
      asm.calloutEl.style.display = 'flex';
      const col = new THREE.Color(HEALTH_HEX[ent.status] || HEALTH_HEX.ok);
      asm.innerEdgeMat.color.copy(col);
      asm.tickMat.color.copy(col);
      asm.healthAuraMat.color.copy(col);
      const dotClass = ent.status === 'warn' ? 'status-dot--warn' : ent.status === 'alert' ? 'status-dot--alert' : '';
      asm.calloutEl.setAttribute('data-selected', String(idx === selectedIdx));
      asm.calloutEl.innerHTML = `<span class="status-dot ${dotClass}"></span><span class="node-callout__name">${ent.name}</span><span class="node-callout__meta">${ent.health}%</span>`;
    });
    this._rebuildIntentionalOffshoots();
  }

  selectEntity(idx, { flyTo = false } = {}) {
    this.selectedIdx = idx;
    if (flyTo) this.flyToIdx = idx;
    this.activityBoost = Math.max(this.activityBoost, 0.7);
    this.nodeAssemblies.forEach((asm, i) => asm.calloutEl.setAttribute('data-selected', String(i === idx)));
  }

  resetCamera() { this.flyToIdx = -1; }
  pulse(amount = 1.4) { this.activityBoost = Math.max(this.activityBoost, amount); }
  setTimeWindow(win) {
    const rates = { live: 1.0, '15m': 0.72, '1h': 0.50, '6h': 0.34, '24h': 0.22 };
    this.timeRate = rates[win] ?? 1.0;
  }

  setThemeFromCSS() {
    const cs = getComputedStyle(document.documentElement);
    this.colorPrimary.set(cs.getPropertyValue('--hud-accent').trim() || '#EFC26A');
    this.colorSecondary.set(cs.getPropertyValue('--hud-accent-2').trim() || '#52D6B8');
    this.primaryMats.forEach((m) => m.color.copy(this.colorPrimary));
    this.secondaryMats.forEach((m) => m.color.copy(this.colorSecondary));
    this.fresnelUniforms.uColor.value.copy(this.colorPrimary);
  }

  _animate(now = performance.now()) {
    const dt = Math.min(Math.max((now - this._lastFrame) / 1000, 0), 0.05);
    this._lastFrame = now;
    const step60 = dt * 60;
    const camDamp = 1 - Math.exp(-3.4 * dt);
    const lookDamp = 1 - Math.exp(-3.7 * dt);
    const scaleDamp = 1 - Math.exp(-6.3 * dt);
    const rotDamp = 1 - Math.exp(-3.1 * dt);

    const spd = (1 + this.activityBoost * 2.8) * this.timeRate;
    const pose = CAMERA_POSES[this.routeKind] || CAMERA_POSES.overview;
    let tx = pose.x, ty = pose.y, tz = pose.z, lxT = 0;

    if (this.routeKind === 'overview' && this.archetype === 'temporal-loom' && this.flyToIdx >= 0 && RING_LAYOUT[this.flyToIdx]) {
      const nx = RING_LAYOUT[this.flyToIdx].x;
      tx = nx * 0.52; ty = 0.08; tz = 9.2; lxT = nx * 0.45;
    }

    this.camera.position.x += (tx - this.camera.position.x) * camDamp;
    this.camera.position.y += (ty - this.camera.position.y) * camDamp;
    this.camera.position.z += (tz - this.camera.position.z) * camDamp;
    this.camLookTarget.set(lxT, 0, 0);
    this.camLookCurr.lerp(this.camLookTarget, lookDamp);
    this.camera.lookAt(this.camLookCurr);

    if (!this.reducedMotion) {
      this.tick += 0.015 * spd * step60;
      this.fresnelUniforms.uTime.value = this.tick;

      // Move activity photons along strands (zero per-frame allocations)
      const tmp = this._tmpVec;
      const attr = this.photonGeo.attributes.position;
      for (let i = 0; i < this.photonCount; i++) {
        const pm = this.photonMeta[i];
        pm.t = (pm.t + pm.speed * spd * step60) % 1;
        this.strandCurves[pm.curveIdx].getPointAt(pm.t, tmp);
        attr.setXYZ(i, tmp.x, tmp.y, tmp.z);
      }
      attr.needsUpdate = true;

      // Animate structural server rings & project floating callouts via compositor transform
      const proj = this._projVec;
      const scaleVec = this._scaleVec;
      this.nodeAssemblies.forEach((asm, idx) => {
        const ent = this.entities[idx];
        if (!ent) return;
        const isSel = idx === this.selectedIdx;
        const isHov = idx === this.hoveredIdx;
        const hSpd = ent.status === 'alert' ? 2.4 : ent.status === 'warn' ? 1.45 : 0.85;
        asm.caliperGroup.rotation.z += (idx % 2 ? -0.006 : 0.008) * hSpd * spd * step60;
        asm.group.rotation.x = Math.sin(this.tick * 0.5 + idx) * 0.09;

        const targetScale = isSel ? 1.09 : isHov ? 1.04 : 1.0;
        scaleVec.set(targetScale, targetScale, targetScale);
        asm.group.scale.lerp(scaleVec, scaleDamp);

        const dim = (this.flyToIdx >= 0 && !isSel) ? 0.48 : 1.0;
        const pulse = (ent.status === 'alert'
          ? 0.14 + 0.16 * Math.abs(Math.sin(this.tick * 4.2))
          : ent.status === 'warn' ? 0.11 + 0.08 * Math.abs(Math.sin(this.tick * 2.2))
          : isSel ? 0.22 : 0.08) * dim;
        asm.healthAuraMat.opacity = pulse;
        asm.innerEdgeMat.opacity = (isSel ? 0.85 : 0.50) * dim;

        if (this.routeKind === 'overview' && this.archetype === 'temporal-loom') {
          proj.copy(asm.anchorLocal);
          asm.group.localToWorld(proj);
          proj.project(this.camera);
          const sx = (proj.x * 0.5 + 0.5) * this.vw;
          const sy = (-proj.y * 0.5 + 0.5) * this.vh - 14;
          asm.calloutEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
          // Safe-zone auto-fade so zoomed outer callouts never collide with side wings
          const inSafeZone = sx > 335 && sx < this.vw - 345;
          asm.calloutEl.style.opacity = inSafeZone ? '1' : '0';
          asm.calloutEl.style.pointerEvents = inSafeZone ? 'auto' : 'none';
        }
      });

      this.mindCrystal.rotation.y += 0.008 * spd * step60;
      this.mindHalo.rotation.y -= 0.005 * spd * step60;
      this.synLines.rotation.y -= 0.002 * spd * step60;
      this.orbitalGroup.rotation.y += 0.004 * spd * step60;
      this.dust.rotation.y += 0.0007 * spd * step60;

      this.rootGroup.rotation.y += (this.targetRotY + this.userRotY - this.rootGroup.rotation.y) * rotDamp;
      this.rootGroup.rotation.x += (this.targetRotX + this.userRotX - this.rootGroup.rotation.x) * rotDamp;

      if (this.activityBoost > 0) this.activityBoost = Math.max(0, this.activityBoost - 0.012 * step60);
    }

    if (this.archetype !== 'ambient-css') {
      this.renderer.render(this.scene, this.camera);
    }
    this.rafId = requestAnimationFrame(this._animate);
  }
}
