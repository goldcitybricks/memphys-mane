// Water on the street that tells a story: a pool spreading under anybody lying knocked out (it grows while you keep
// soaking them), wet footprints Mane leaves after stepping in water, fading a little more with every step, and damp
// tire tracks from any ride that rolls through a pool. All of it is water: dark, glossy and see-through, never red.
// Two InstancedMeshes (pools, prints); each print fades on its own through a per-copy alpha.
import * as THREE from 'three';

interface Pool { x: number; z: number; y: number; r: number; to: number; t: number; key: object | null; seed: number }
interface Print { x: number; y: number; z: number; yaw: number; w: number; l: number; a: number; t: number }

// a glossy dark film, see-through, with a per-copy alpha (aAlpha) so each print and pool fades on its own
function wetMaterial(opacity: number) {
  const m = new THREE.MeshStandardMaterial({ color: '#142a38', roughness: 0.04, metalness: 0.45, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aAlpha;\nvarying float vAlpha;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlpha = aAlpha;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlpha;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= vAlpha;');
  };
  m.customProgramCacheKey = () => 'wet-alpha';
  return m;
}
// a puddle's outline: a lumpy disc (it ran out over uneven pavement), radius 1
function blob() {
  const n = 18, pos = [0, 0, 0], idx: number[] = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = 0.82 + 0.18 * Math.sin(a * 3 + 1) * Math.cos(a * 2); pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
  for (let i = 0; i < n; i++) idx.push(0, 1 + ((i + 1) % n), 1 + i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// a footprint: a sole and a heel, along +z, 1 m long and 1 m wide (scaled per copy)
function sole() {
  const pts: number[] = [0, 0, 0], idx: number[] = [], n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, z = Math.sin(a) * 0.5, w = z > 0 ? 0.5 : z > -0.15 ? 0.34 : 0.42; // a waist in the arch
    pts.push(Math.cos(a) * w, 0, z);
  }
  for (let i = 0; i < n; i++) idx.push(0, 1 + ((i + 1) % n), 1 + i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export class WetPrints {
  private pools: Pool[] = [];
  private prints: Print[] = [];
  private poolMesh: THREE.InstancedMesh;
  private soleMesh: THREE.InstancedMesh;
  private tireMesh: THREE.InstancedMesh;
  private poolA: THREE.InstancedBufferAttribute;
  private soleA: THREE.InstancedBufferAttribute;
  private tireA: THREE.InstancedBufferAttribute;
  private tires: Print[] = [];
  private o = new THREE.Object3D();
  private PMAX: number; private FMAX: number; private TMAX: number;
  constructor(scene: THREE.Scene, low: boolean) {
    this.PMAX = low ? 10 : 24; this.FMAX = low ? 60 : 160; this.TMAX = low ? 80 : 200;
    const mk = (g: THREE.BufferGeometry, n: number, op: number) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('aAlpha', a);
      const m = new THREE.InstancedMesh(g, wetMaterial(op), n); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 1;
      scene.add(m); return [m, a] as const;
    };
    [this.poolMesh, this.poolA] = mk(blob(), this.PMAX, 0.62);
    [this.soleMesh, this.soleA] = mk(sole(), this.FMAX, 0.72);
    [this.tireMesh, this.tireA] = mk(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.TMAX, 0.45);
  }
  // the pool under someone lying there (key: who), or a new one; `grow`: how much bigger it gets (meters of radius)
  pool(key: object | null, x: number, z: number, y: number, grow: number, max = 1.3) {
    let p = key ? this.pools.find((q) => q.key === key) : undefined;
    if (p && Math.hypot(p.x - x, p.z - z) > 1.5) { p.key = null; p = undefined; } // they were moved: a new pool where they are now
    if (!p) {
      if (this.pools.length >= this.PMAX) this.pools.shift();
      p = { x, z, y, r: 0.05, to: 0.45, t: 45, key, seed: Math.random() * 6.28 };
      this.pools.push(p);
    }
    p.to = Math.min(max, p.to + grow); p.t = 45;
    return p;
  }
  // how wet the ground is here from a pool (0 = dry, 1 = standing in it)
  wetAt(x: number, z: number) {
    let w = 0;
    for (const p of this.pools) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r) w = Math.max(w, Math.min(1, p.t / 10)); }
    return w;
  }
  get poolCount() { return this.pools.length; }
  get printCount() { return this.prints.length + this.tires.length; }
  get stepList() { return this.prints.map((f) => [f.x, f.y, f.z, f.a]); }
  poolSize(key: object) { return this.pools.find((q) => q.key === key)?.r ?? 0; }
  // one wet footprint (a: how wet, 0..1)
  step(x: number, y: number, z: number, yaw: number, a: number, size = 1) {
    if (this.prints.length >= this.FMAX) this.prints.shift();
    this.prints.push({ x, y, z, yaw, w: 0.16 * size, l: 0.32 * size, a, t: 16 });
  }
  // a stretch of damp tire track (one wheel), centered at x, z along yaw
  track(x: number, y: number, z: number, yaw: number, w: number, l: number, a: number) {
    if (this.tires.length >= this.TMAX) this.tires.shift();
    this.tires.push({ x, y, z, yaw, w, l, a, t: 20 });
  }
  update(dt: number) {
    const o = this.o;
    let n = 0;
    for (let i = this.pools.length - 1; i >= 0; i--) {
      const p = this.pools[i]; p.t -= dt;
      if (p.t <= 0) { this.pools.splice(i, 1); continue; }
      p.r += (p.to - p.r) * Math.min(1, dt * 0.8); // spreading out
    }
    for (const p of this.pools) {
      const dry = Math.min(1, p.t / 12); // shrinks as it dries in the last seconds
      o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.seed, 0); o.scale.set(p.r * (0.6 + 0.4 * dry), 1, p.r * 0.8 * (0.6 + 0.4 * dry)); o.updateMatrix();
      this.poolMesh.setMatrixAt(n, o.matrix); this.poolA.setX(n, dry); n++;
    }
    this.poolMesh.count = n; this.poolMesh.instanceMatrix.needsUpdate = true; this.poolA.needsUpdate = true;
    for (const [list, mesh, attr] of [[this.prints, this.soleMesh, this.soleA], [this.tires, this.tireMesh, this.tireA]] as const) {
      let k = 0;
      for (let i = list.length - 1; i >= 0; i--) { list[i].t -= dt; if (list[i].t <= 0) list.splice(i, 1); }
      for (const f of list) {
        o.position.set(f.x, f.y, f.z); o.rotation.set(0, f.yaw, 0); o.scale.set(f.w, 1, f.l); o.updateMatrix();
        mesh.setMatrixAt(k, o.matrix); attr.setX(k, f.a * Math.min(1, f.t / 6)); k++;
      }
      mesh.count = k; mesh.instanceMatrix.needsUpdate = true; attr.needsUpdate = true;
    }
  }
}
