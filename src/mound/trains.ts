// FREIGHT TRAINS on the real map's railroad tracks. A train shows up out in the haze on a stretch of track near you,
// rolls through on the real rails (up on the trestles and bridges where the track is, down in the cuts where it
// isn't), blows its horn at the crossings, and is gone again past the other side of the fog. Never more than two at
// once. Mane gets bumped off the rails, cars get shoved, and street traffic waits at the crossing.
import * as THREE from 'three';
import { groundY, railDeck, railGround } from './terrain';

type Pt = { x: number; z: number; y: number; deck?: boolean };
export interface TrainCar { root: THREE.Group; len: number; w: number; x: number; z: number; y: number; yaw: number; low: boolean }
interface Train { pts: Pt[]; acc: number[]; L: number; s: number; v: number; top: number; cars: TrainCar[]; len: number; hornAt: number; done: boolean; wait: number }

const lam = (c: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...o });
const box = (g: THREE.Group, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; };
function label(text: string, bg: string, fg: string, w = 512, h = 64) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = `900 ${Math.round(h * 0.62)}px ui-monospace, Menlo, monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const truckM = lam('#1a1a1e', { metalness: 0.5 }), wheelM = lam('#2a2a2e', { metalness: 0.7, roughness: 0.4 });
// two trucks (bogies) under a car, four wheels each
function trucks(g: THREE.Group, L: number) {
  for (const z of [-L * 0.36, L * 0.36]) {
    box(g, 2.2, 0.35, 2.6, truckM, 0, 0.75, z);
    for (const dz of [-0.8, 0.8]) for (const x of [-0.78, 0.78]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.16, 12), wheelM); wh.rotation.z = Math.PI / 2; wh.position.set(x, 0.46, z + dz); g.add(wh); }
  }
  box(g, 2.9, 0.3, L - 0.4, truckM, 0, 1.15, 0); // the frame
  box(g, 0.4, 0.4, 0.8, truckM, 0, 1.0, L / 2 - 0.1); box(g, 0.4, 0.4, 0.8, truckM, 0, 1.0, -L / 2 + 0.1); // couplers
}
// BLUFF CITY & DELTA: navy and gold road switcher, the cab up front, the long hood behind
function loco(): TrainCar {
  const g = new THREE.Group(), L = 21;
  trucks(g, L);
  const navy = lam('#1d2f66', { roughness: 0.5 }), gold = lam('#f5c542', { roughness: 0.5 }), dark = lam('#1a1a22');
  box(g, 2.6, 2.4, L - 6.5, navy, 0, 2.5, -2.2); // the long hood
  box(g, 3.1, 3.0, 4.2, navy, 0, 2.8, L / 2 - 4.3); // the cab
  box(g, 3.2, 0.2, 4.4, dark, 0, 4.35, L / 2 - 4.3);
  box(g, 2.6, 1.5, 2.2, navy, 0, 2.05, L / 2 - 1.2); // the short nose
  box(g, 3.12, 0.35, L - 1.2, gold, 0, 1.45, 0); // the gold stripe down the side
  const glass = lam('#1a2230', { metalness: 0.9, roughness: 0.08 });
  box(g, 2.7, 0.9, 0.06, glass, 0, 3.6, L / 2 - 2.18);
  for (const x of [-1.56, 1.56]) box(g, 0.06, 0.8, 2.6, glass, x, 3.5, L / 2 - 4.3);
  const head = new THREE.MeshBasicMaterial({ color: '#fff6d0' });
  for (const x of [-0.5, 0.5]) { const h = new THREE.Mesh(new THREE.CircleGeometry(0.16, 10), head); h.position.set(x, 2.55, L / 2 - 0.09); g.add(h); }
  for (const x of [-0.6, 0.6]) box(g, 0.35, 0.5, 0.35, dark, x, 3.9, -5); // the exhaust stacks
  const name = label('BLUFF CITY & DELTA', '#1d2f66', '#f5c542', 1024, 80);
  for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(11, 0.85), new THREE.MeshBasicMaterial({ map: name })); p.position.set(sd * 1.32, 2.75, -2.4); p.rotation.y = sd * Math.PI / 2; g.add(p); }
  return { root: g, len: L, w: 3.1, x: 0, z: 0, y: 0, yaw: 0, low: true };
}
const BOX_COLORS = ['#7a2a1e', '#5a3a2a', '#2a4a6a', '#3a5a3a', '#6a6a70', '#8a5a2a'];
let wTex: THREE.Texture | null = null;
function freight(i: number): TrainCar {
  const g = new THREE.Group(), kind = i % 7 === 3 ? 'tank' : i % 3 === 1 ? 'hopper' : 'box';
  const L = kind === 'tank' ? 17 : kind === 'hopper' ? 16 : 18;
  trucks(g, L);
  if (kind === 'tank') {
    // the MEMPHYS WATER tank car: white, the logo in blue down the barrel
    const t = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, L - 1.4, 18), lam('#f0f0f4', { roughness: 0.35, metalness: 0.3 }));
    t.rotation.x = Math.PI / 2; t.position.y = 2.75; t.castShadow = true; g.add(t);
    box(g, 0.7, 0.4, 0.7, lam('#c8c8d0'), 0, 4.35, 0);
    wTex ??= label('MEMPHYS WATER', '#f0f0f4', '#2a5bb8', 1024, 96);
    for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(10, 0.95), new THREE.MeshBasicMaterial({ map: wTex })); p.position.set(sd * 1.47, 2.75, 0); p.rotation.y = sd * Math.PI / 2; g.add(p); }
  } else if (kind === 'hopper') {
    const m = lam(['#6a6a70', '#3a3a40', '#8a7a5a'][i % 3]);
    box(g, 3.0, 2.6, L - 1.2, m, 0, 2.6, 0);
    for (const z of [-L / 4, L / 4]) { const h = new THREE.Mesh(new THREE.ConeGeometry(1.3, 1.0, 4), m); h.rotation.y = Math.PI / 4; h.rotation.x = Math.PI; h.position.set(0, 1.1, z); g.add(h); }
  } else {
    const m = lam(BOX_COLORS[i % BOX_COLORS.length]);
    box(g, 3.0, 3.4, L - 1.0, m, 0, 3.0, 0);
    box(g, 3.1, 0.12, L - 0.8, lam('#2a2a2e'), 0, 4.75, 0);
    for (const sd of [-1, 1]) box(g, 0.08, 2.8, 2.4, lam('#3a3a3e'), sd * 1.52, 2.8, 0); // the sliding door
  }
  return { root: g, len: L, w: 3.0, x: 0, z: 0, y: 0, yaw: 0, low: true };
}

interface Rail { t: 0 | 1; p: number[]; b?: 1 }
export class Trains {
  trains: Train[] = [];
  private spawnT = 4;
  private ends = new Map<string, { ri: number; end: 0 | 1 }[]>();
  private pts: { ri: number; k: number; x: number; z: number }[] = [];
  constructor(private scene: THREE.Scene, private rails: Rail[], private max: number) {
    const key = (x: number, z: number) => `${Math.round(x / 4)},${Math.round(z / 4)}`;
    rails.forEach((r, ri) => {
      if (r.t !== 0 || r.p.length < 4) return;
      const n = r.p.length;
      for (const [end, x, z] of [[0, r.p[0], r.p[1]], [1, r.p[n - 2], r.p[n - 1]]] as const) {
        const k = key(x, z); (this.ends.get(k) ?? this.ends.set(k, []).get(k)!).push({ ri, end });
      }
      for (let k = 0; k < n; k += 2) this.pts.push({ ri, k, x: r.p[k], z: r.p[k + 1] });
    });
  }
  // the pieces that meet this end of piece `ri`
  private joins(ri: number, x: number, z: number) {
    const out: { ri: number; end: 0 | 1 }[] = [];
    const i0 = Math.round(x / 4), j0 = Math.round(z / 4);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) for (const e of this.ends.get(`${i},${j}`) ?? []) {
      if (e.ri === ri) continue;
      const p = this.rails[e.ri].p, n = p.length, ex = e.end ? p[n - 2] : p[0], ez = e.end ? p[n - 1] : p[1];
      if (Math.hypot(ex - x, ez - z) < 3) out.push(e);
    }
    return out;
  }
  // a run of track from vertex k of piece ri, heading dir (+1 up the piece's points, -1 down), always taking the
  // straightest way on at a switch; every point with the height the train rides at (the bridge deck, or the ground)
  private route(ri: number, k: number, dir: 1 | -1, max: number): Pt[] {
    const out: Pt[] = []; let L = 0, hx = 0, hz = 0;
    const used = new Set<number>();
    for (let guard = 0; guard < 200; guard++) {
      used.add(ri);
      const p = this.rails[ri].p, n = p.length / 2, deck = railDeck.get(ri);
      // (the joint onto a bridge counts as the deck's first point: a two-point bridge was ridden at ground height before,
      // under its own deck)
      for (let i = k; i >= 0 && i < n; i += dir) {
        const x = p[i * 2], z = p[i * 2 + 1];
        if (out.length) { const q = out[out.length - 1], d = Math.hypot(x - q.x, z - q.z); if (d < 0.05) { if (deck && !q.deck) { q.y = deck[i]; q.deck = true; } continue; } hx = (x - q.x) / d; hz = (z - q.z) / d; L += d; }
        out.push({ x, z, y: deck ? deck[i] : railGround(x, z), deck: !!deck });
        if (L > max) return out;
      }
      const ex = dir > 0 ? p[(n - 1) * 2] : p[0], ez = dir > 0 ? p[(n - 1) * 2 + 1] : p[1];
      let best: { ri: number; end: 0 | 1 } | null = null, bc = Math.cos(1.0);
      for (const e of this.joins(ri, ex, ez)) {
        if (used.has(e.ri)) continue;
        const q = this.rails[e.ri].p, m = q.length;
        const nx = e.end ? q[m - 4] : q[2], nz = e.end ? q[m - 3] : q[3];
        const sx = nx - ex, sz = nz - ez, sl = Math.hypot(sx, sz) || 1, c = (sx * hx + sz * hz) / sl;
        if (c > bc) { bc = c; best = e; }
      }
      if (!best) break;
      ri = best.ri; dir = best.end ? -1 : 1; k = best.end ? this.rails[ri].p.length / 2 - 1 : 0;
    }
    return out;
  }

  private spawn(px: number, pz: number, low: boolean) {
    // a point on the tracks out in the haze, and the way from it that comes past you
    const cand = this.pts.filter((q) => { const d = Math.hypot(q.x - px, q.z - pz); return d > 300 && d < 520; });
    if (!cand.length) return;
    for (let tries = 0; tries < 6; tries++) {
      const q = cand[Math.floor(Math.random() * cand.length)];
      let best: Pt[] | null = null, bd = 260;
      for (const dir of [1, -1] as const) {
        const r = this.route(q.ri, q.k / 2, dir, 1900);
        let md = Infinity; for (const p of r) md = Math.min(md, Math.hypot(p.x - px, p.z - pz));
        if (md < bd && r.length > 3) { bd = md; best = r; }
      }
      if (!best) continue;
      // even spacing, every 2 m, so the cars ride smooth
      const pts: Pt[] = [best[0]];
      for (let i = 1; i < best.length; i++) {
        const a = best[i - 1], b = best[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2));
        for (let s = 1; s <= n; s++) {
          // on plain track the rails lie on the ground: take its height here, not a straight line between far-apart
          // map points (that floated the train over every dip); on a bridge, the deck's own heights. Off the end of a
          // bridge is plain track too (a bridge's last point already sits on the ground); the stretch from there to
          // the next map point used to ramp through the air
          const x = a.x + (b.x - a.x) * s / n, z = a.z + (b.z - a.z) * s / n;
          pts.push({ x, z, y: s === n ? b.y : a.deck && b.deck ? a.y + (b.y - a.y) * s / n : railGround(x, z), deck: a.deck && b.deck }); // (over a street's underpass the track carries straight across)
        }
      }
      // never on track another train is on or still has ahead of it (two freights ran through each other): a route
      // that touches any other train's line, a crossing included, is passed over for another
      if (this.clash(pts)) continue;
      let L = 0; const acc = pts.map((p, i) => (i ? (L += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z)) : 0));
      const nCars = (low ? 4 : 6) + Math.floor(Math.random() * (low ? 4 : 9));
      const cars = [loco(), ...Array.from({ length: nCars }, (_, i) => freight(i + Math.floor(Math.random() * 7)))];
      if (Math.random() < 0.3) { const back = loco(); back.root.rotation.y = Math.PI; const g = new THREE.Group(); g.add(back.root); back.root = g; cars.push(back); }
      const len = cars.reduce((t, c) => t + c.len + 1.2, 0);
      if (L < len + 200) continue;
      for (const c of cars) { c.root.userData.abs = true; this.scene.add(c.root); }
      const top = 15 + Math.random() * 7;
      this.trains.push({ pts, acc, L, s: len + 2, v: top, top, cars, len, hornAt: 0, done: false, wait: 0 });
      return;
    }
  }
  // does this run of track come within 3 m of the line any train now running is on (parallel tracks are further apart)
  clash(pts: { x: number; z: number }[]) {
    if (!this.trains.length) return false;
    const g = new Map<string, { x: number; z: number }[]>(), C = 6;
    for (const T of this.trains) for (const p of T.pts) { const k = `${Math.floor(p.x / C)},${Math.floor(p.z / C)}`; (g.get(k) ?? g.set(k, []).get(k)!).push(p); }
    for (const p of pts) {
      const i0 = Math.floor(p.x / C), j0 = Math.floor(p.z / C);
      for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) for (const q of g.get(`${i},${j}`) ?? []) if ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 9) return true;
    }
    return false;
  }
  private at(T: Train, s: number) {
    const a = T.acc; s = Math.max(0, Math.min(T.L, s));
    let lo = 0, hi = a.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m] <= s) lo = m; else hi = m; }
    const p0 = T.pts[lo], p1 = T.pts[hi], t = (s - a[lo]) / Math.max(1e-6, a[hi] - a[lo]);
    return { x: p0.x + (p1.x - p0.x) * t, z: p0.z + (p1.z - p0.z) * t, y: p0.y + (p1.y - p0.y) * t };
  }
  get cars(): TrainCar[] { const out: TrainCar[] = []; for (const t of this.trains) out.push(...t.cars); return out; }

  // returns how close the nearest locomotive is (for the horn and the rumble)
  update(dt: number, px: number, pz: number, low: boolean, horn: (vol: number) => void) {
    this.spawnT -= dt;
    if (this.spawnT <= 0) { this.spawnT = 14 + Math.random() * 16; if (this.trains.length < this.max) this.spawn(px, pz, low); }
    for (let i = this.trains.length - 1; i >= 0; i--) {
      const T = this.trains[i];
      // at the end of the line: gone if you can't see it, otherwise it eases to a stop and waits
      const left = T.L - T.s, far = Math.hypot(this.at(T, T.s).x - px, this.at(T, T.s).z - pz);
      if (left < 2 && far > 330) T.done = true;
      const tail = this.at(T, T.s - T.len);
      if (far > 700 && Math.hypot(tail.x - px, tail.z - pz) > 700) T.done = true;
      if (T.done) { for (const c of T.cars) this.scene.remove(c.root); this.trains.splice(i, 1); continue; }
      const want = left < 60 ? Math.max(0, (left - 2) * 0.3) : T.top;
      T.v += Math.max(-3 * dt, Math.min(1.2 * dt, want - T.v));
      T.s = Math.min(T.L, T.s + T.v * dt);
      if (far < 220 && T.v > 3 && performance.now() > T.hornAt) { T.hornAt = performance.now() + 7000 + Math.random() * 5000; horn(Math.max(0.15, 1 - far / 220)); }
      // each car rides its two trucks along the track
      let s = T.s;
      for (const c of T.cars) {
        const mid = s - c.len / 2, f = this.at(T, mid + c.len * 0.36), b = this.at(T, mid - c.len * 0.36);
        c.x = (f.x + b.x) / 2; c.z = (f.z + b.z) / 2; c.y = (f.y + b.y) / 2 + 0.1; c.yaw = Math.atan2(f.x - b.x, f.z - b.z);
        c.low = c.y - groundY(c.x, c.z) < 1.5;
        c.root.position.set(c.x, c.y, c.z);
        c.root.rotation.set(-Math.atan2(f.y - b.y, Math.hypot(f.x - b.x, f.z - b.z)), c.yaw, 0, 'YXZ');
        s -= c.len + 1.2;
      }
    }
  }
}
