// Memphis potholes: a few busted-up spots in the lanes all over town. Roll over one and the car bangs down into it:
// a jolt, a little speed lost and some damage, more the faster you hit it (and a flat now and then at speed). It all
// adds up with the crash damage, so a car that hits enough of them starts smoking and finally blows its radiator.
import * as THREE from 'three';
import type { RealData } from './real';
import type { Road } from './layout';
import { rng } from './textures';
import { surfaceY } from './terrain';

export interface Pothole { x: number; z: number; r: number; yaw: number }
export interface PotCar { x: number; z: number; yaw: number; v: number; air: boolean; model: { root: THREE.Object3D; length: number; width: number; style: { kind: string } } }

// a cracked, broken-edged hole in the asphalt
function holeTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const R = rng(91);
  const ring = (r0: number, jitter: number) => { const pts: [number, number][] = []; for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, r = r0 * (1 - jitter / 2 + R() * jitter); pts.push([64 + Math.cos(a) * r, 64 + Math.sin(a) * r]); } return pts; };
  const fill = (pts: [number, number][], style: string | CanvasGradient) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = style; g.fill(); };
  // broken asphalt around the rim, then the hole, dark at the bottom
  fill(ring(60, 0.25), 'rgba(58,54,50,0.85)');
  const gr = g.createRadialGradient(60, 66, 4, 64, 64, 48);
  gr.addColorStop(0, '#0c0b0a'); gr.addColorStop(0.65, '#1c1a18'); gr.addColorStop(1, '#2e2b28');
  fill(ring(46, 0.3), gr);
  // loose gravel in the bottom and cracks running out
  for (let i = 0; i < 40; i++) { const a = R() * Math.PI * 2, r = R() * 36; g.fillStyle = R() < 0.5 ? '#4a4640' : '#24221f'; g.fillRect(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 2 + R() * 3, 2 + R() * 2); }
  g.strokeStyle = 'rgba(20,18,16,0.9)'; g.lineWidth = 2;
  for (let i = 0; i < 7; i++) { const a = R() * Math.PI * 2; let x = 64 + Math.cos(a) * 44, y = 64 + Math.sin(a) * 44; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { x += Math.cos(a + (R() - 0.5)) * 6; y += Math.sin(a + (R() - 0.5)) * 6; g.lineTo(x, y); } g.stroke(); }
  // a lighter lip where the edge broke off
  g.strokeStyle = 'rgba(120,114,106,0.6)'; g.lineWidth = 2.5;
  g.beginPath(); ring(46, 0.3).forEach(([x, y], i) => (i ? g.lineTo(x, y - 1) : g.moveTo(x, y - 1))); g.closePath(); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// where they go on the real map: in the lanes of the city streets, away from the corners, plus one just up the
// street from where you start so you find out what they are
export function realPotholes(D: RealData, start: { x: number; z: number; yaw: number }, n: number): Pothole[] {
  const R = rng(4242);
  const segs: { ax: number; az: number; ux: number; uz: number; len: number; h: number }[] = [];
  for (const r of D.roads) {
    if (r.k > 4 || r.b2 || !r.n) continue;
    for (let k = 0; k + 3 < r.p.length; k += 2) {
      const ax = r.p[k], az = r.p[k + 1], ex = r.p[k + 2], ez = r.p[k + 3], len = Math.hypot(ex - ax, ez - az);
      if (len < 40) continue;
      segs.push({ ax, az, ux: (ex - ax) / len, uz: (ez - az) / len, len, h: r.w / 2 });
    }
  }
  const out: Pothole[] = [];
  const at = (s: (typeof segs)[number], t: number, off: number) => {
    const x = s.ax + s.ux * t - s.uz * off, z = s.az + s.uz * t + s.ux * off;
    if (out.some((p) => Math.hypot(p.x - x, p.z - z) < 60)) return;
    out.push({ x, z, r: 0.8 + R() * 0.4, yaw: R() * Math.PI * 2 });
  };
  // the first one: up the street ahead of the start, in a lane
  const want = { x: start.x + Math.sin(start.yaw) * 70, z: start.z + Math.cos(start.yaw) * 70 };
  let best: (typeof segs)[number] | null = null, bt = 0, bd = 40;
  for (const s of segs) {
    const t = Math.max(12, Math.min(s.len - 12, (want.x - s.ax) * s.ux + (want.z - s.az) * s.uz));
    const d = Math.hypot(s.ax + s.ux * t - want.x, s.az + s.uz * t - want.z);
    if (d < bd) { bd = d; best = s; bt = t; }
  }
  if (best) at(best, bt, best.h * 0.35);
  for (let tries = 0; out.length < n && tries < n * 20 && segs.length; tries++) {
    const s = segs[Math.floor(R() * segs.length)];
    at(s, 15 + R() * (s.len - 30), (R() < 0.5 ? 1 : -1) * s.h * (0.2 + R() * 0.4));
  }
  return out;
}
// the made-up map (?classic): its straight streets
export function classicPotholes(roads: Road[], n: number): Pothole[] {
  const R = rng(777);
  const out: Pothole[] = [];
  for (let tries = 0; out.length < n && tries < n * 30; tries++) {
    const r = roads[Math.floor(R() * roads.length)];
    const t = r.a + 15 + R() * (r.b - r.a - 30), off = (R() < 0.5 ? 1 : -1) * r.w * (0.1 + R() * 0.2);
    const x = r.axis === 'x' ? t : r.c + off, z = r.axis === 'x' ? r.c + off : t;
    // away from the cross streets
    if (roads.some((o) => o !== r && o.axis !== r.axis && Math.abs((r.axis === 'x' ? x : z) - o.c) < o.w / 2 + 6 && (r.axis === 'x' ? z : x) > o.a && (r.axis === 'x' ? z : x) < o.b)) continue;
    if (out.some((p) => Math.hypot(p.x - x, p.z - z) < 40)) continue;
    out.push({ x, z, r: 0.8 + R() * 0.4, yaw: R() * Math.PI * 2 });
  }
  return out;
}

export interface PotHooks { damage(n: number): void; flat(): void; sfx(name: string, vol?: number, rate?: number): void; shake(n: number): void; toast(big: string, small: string, ms?: number): void }
// how hard a pothole hits each kind of ride
const TOUGH: Record<string, number> = { truck: 1.9, tow: 1.75, boxy: 1.5, van: 1.4, pickup: 1.35, suv: 1.3, sedan: 1, aether: 0.9, coupe: 0.85, dirt: 1.3, moto: 0.6, scooter: 0.5 };

export class Potholes {
  readonly holes: Pothole[];
  private grid = new Map<string, number[]>();
  private cool: number[];
  private seen = 0;
  private jolt: { root: THREE.Object3D; t: number; h: number } | null = null;
  hits = 0;
  constructor(scene: THREE.Scene, holes: Pothole[], private hooks: PotHooks) {
    this.holes = holes;
    this.cool = holes.map(() => 0);
    holes.forEach((h, i) => { const k = this.key(h.x, h.z); (this.grid.get(k) ?? this.grid.set(k, []).get(k)!).push(i); });
    const geo = new THREE.PlaneGeometry(2, 2); geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ map: holeTexture(), transparent: true, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 });
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, holes.length));
    const o = new THREE.Object3D();
    holes.forEach((h, i) => { o.position.set(h.x, 0.066, h.z); o.rotation.set(0, h.yaw, 0); o.scale.set(h.r * 1.25, 1, h.r * 1.05); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
    mesh.count = holes.length; mesh.receiveShadow = true; mesh.renderOrder = 1;
    scene.add(mesh);
  }
  private key(x: number, z: number) { return `${Math.floor(x / 40)},${Math.floor(z / 40)}`; }

  update(dt: number, car: PotCar | null) {
    for (let i = 0; i < this.cool.length; i++) if (this.cool[i] > 0) this.cool[i] -= dt;
    // the car drops into it and bounces back out
    if (this.jolt) {
      const j = this.jolt; j.t += dt;
      const k = j.t / 0.35;
      j.root.userData.hopY = k >= 1 ? 0 : k < 0.4 ? -Math.sin((k / 0.4) * Math.PI) * j.h : Math.sin(((k - 0.4) / 0.6) * Math.PI) * j.h * 0.5;
      if (k >= 1) this.jolt = null;
    }
    if (!car || car.air || car.model.style.kind === 'boat' || Math.abs(car.v) < 2.5) return;
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw), L = car.model.length / 2, W = car.model.width / 2;
    const cx = Math.floor(car.x / 40), cz = Math.floor(car.z / 40);
    // up on a bridge deck the holes in the street down under it aren't in your lanes (Island Drive's, under the I-40
    // bridge, jolted and slowed every car crossing Mud Island)
    const sy = car.model.root.userData.standY as number | undefined;
    if (sy !== undefined && sy - surfaceY(car.x, car.z) > 1.5) return;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      for (const i of this.grid.get(`${cx + a},${cz + b}`) ?? []) {
        if (this.cool[i] > 0) continue;
        const h = this.holes[i], dx = h.x - car.x, dz = h.z - car.z;
        const along = dx * fx + dz * fz, side = dx * fz - dz * fx;
        // a wheel track runs through it
        if (Math.abs(along) > L || Math.abs(Math.abs(side) - W * 0.8) > h.r * 0.9) continue;
        this.cool[i] = 1.2;
        this.hit(car, h);
      }
    }
  }
  private hit(car: PotCar, h: Pothole) {
    const H = this.hooks, sp = Math.abs(car.v);
    const tough = TOUGH[car.model.style.kind] ?? 1;
    const n = (2.5 + sp * 0.4) * h.r / tough;
    H.damage(n); this.hits++;
    car.v *= sp > 18 ? 0.86 : 0.92;
    H.sfx('crash', Math.min(0.55, 0.2 + sp / 60), 1.5); H.sfx('tonk', 0.4, 0.6);
    H.shake(Math.min(0.6, 0.15 + sp / 50));
    if (!this.jolt) this.jolt = { root: car.model.root, t: 0, h: Math.min(0.22, 0.06 + sp / 160) };
    if (sp > 20 && Math.random() < 0.18) H.flat();
    if (this.seen++ === 0) H.toast('POTHOLE!', 'MEMPHIS STREETS. EVERY ONE YOU HIT ADDS UP: SLOW DOWN OR STEER AROUND THEM', 2600);
    else if (sp > 24) H.toast('POTHOLE!', 'THAT ONE LEFT A MARK', 1200);
  }
}
