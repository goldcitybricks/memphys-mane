// Traffic and people on the real Memphis street graph (the ?real map). Cars drive the right-hand lane of the real
// streets, follow one-ways, turn at real junctions and slow for them; people walk the real sidewalks. The city is
// far too big to fill, so a fixed crowd of cars and walkers is kept busy around Mane: anyone who falls far behind
// is moved to a street up ahead (out past the fog), so the blocks you're on always feel alive.
import * as THREE from 'three';
import { ROADS } from './layout';
import { animateWalk, type CarModel, type Rig } from './models';
import { addRider, isTwo, makeVehicle } from './vehicles';
import { rng } from './textures';
import { jostle, jostleStep, kickStep, paceTo, pickStyle, rideBoard, skateRide, Traffic, turnTo, type Car, type Ped, type PedKind } from './traffic';
import { REAL_ZONES, type RealData } from './real';
import { nearestZone, SPEC, specOf, styleOf } from './roster';
import type { Pt, StreetNav } from './nav';
import type { Colliders } from './collide';
import { boltSemi, hitchReset, hitchStep, makeSemi, type Hitch } from './semis';

const R = rng(901);
const SW = 2.6; // sidewalk width, as drawn by the real map
// how fast each class of street drives (m/s): main roads, secondary, tertiary, residential, service
const VMAX = [0, 15, 13.5, 12, 10, 6, 0];

interface Lane { ri: number; dr: 1 | -1; s: number } // a road, which way along it, and how far along
type RCar = Car & Lane & { off: number; wild?: number; crashT?: number; rig?: Hitch; nap?: boolean; rk?: Reckless };
// the freight corridor the 18-wheelers run: Lamar Avenue (US-78) and Crump Boulevard, which it runs into
const CORRIDOR = /^Lamar Avenue$|E\. H\. Crump Boulevard$/;
// the paper-tag cars (roster `reckless`): always too fast, glued to your bumper, weaving, diving across lanes and
// out into the oncoming one to get round you, rolling every stop sign and running most red lights
interface Reckless { ph: number; swapT: number; lane: number; pass: number; stuck: number; node: number; run: boolean }
const RECKLESS_MAX = [4, 2]; // how many are out at once (desktop, phone)
// NPCs going wild: now and then a driver near you floors it, runs the lights and doesn't yield, and if it hits
// somebody, that's a wreck (both cars knocked spinning, a crunch, the drivers sitting there shaken)
export interface Wreck { x: number; z: number; sp: number; a: Car; b: Car }
type RPed = Ped & Lane & { lat?: number; waitT?: number };
// something solid people walk around: a car's footprint (center, heading, half length, half width)
export interface Solid { x: number; z: number; yaw: number; hl: number; hw: number }
const PED_R = 0.32; // how much room one person takes up

export class RealTraffic extends Traffic implements StreetNav {
  fx = 0; fz = 0; // where Mane is: the crowd is kept around here
  private len: Float32Array[] = []; // cumulative length along each road's polyline
  private drive: number[][] = []; // node → roads a car can take from it
  // traffic lights and stop signs (set on the real map): cars stop on red, and halt at stop signs before going on
  ctl: { light(node: number, fx: number, fz: number): 'g' | 'y' | 'r' | null; stopAt(ri: number, end: 'a' | 'b'): boolean } | null = null;
  private walk: number[][] = [];
  private drivable: Uint8Array; private walkable: Uint8Array;
  private grid = new Map<number, Lane[]>(); // 100 m cells → spots on drivable streets
  private pgrid = new Map<number, Lane[]>(); // the same for sidewalks
  private carR: [number, number]; private pedR: [number, number];
  // the cars that aren't traffic (yours, the parked ones, the police), set each frame so people walk around them
  solids: Solid[] = [];
  private rkMax = 4;
  // the 18-wheelers (semis.ts): all of them, the ones in traffic and the ones asleep while Mane is away from the corridor
  private semis: RCar[] = [];
  private corridor: Lane[] = []; private onCorridor: Uint8Array;
  private semiT = 0;
  /** the trailers out on the street now (solid for Mane and your car: main.ts) */
  trailers: { x: number; z: number; yaw: number; hl: number; hw: number; car: Car }[] = [];

  // someone walking in again up ahead: main.ts recasts them for the district they're walking into (cast.ts)
  onWalkIn: (p: Ped) => void = () => {};
  constructor(scene: THREE.Scene, private D: RealData, nCars: number, nPeds: number, dress: (i: number) => { kind: PedKind; rig: Rig }, lowSpec: boolean, start: { x: number; z: number }, private C?: Colliders) {
    super(scene, 0, 0, dress);
    this.fx = start.x; this.fz = start.z;
    this.carR = lowSpec ? [40, 200] : [40, 260]; this.rkMax = RECKLESS_MAX[lowSpec ? 1 : 0];
    this.pedR = lowSpec ? [10, 110] : [10, 150];
    const nN = D.nodes.length / 2;
    this.drivable = new Uint8Array(D.roads.length); this.walkable = new Uint8Array(D.roads.length); this.onCorridor = new Uint8Array(D.roads.length);
    for (let i = 0; i < nN; i++) { this.drive.push([]); this.walk.push([]); }
    D.roads.forEach((r, i) => {
      const L = new Float32Array(r.p.length / 2);
      for (let k = 1; k < L.length; k++) L[k] = L[k - 1] + Math.hypot(r.p[k * 2] - r.p[k * 2 - 2], r.p[k * 2 + 1] - r.p[k * 2 - 1]);
      this.len.push(L);
      const total = L[L.length - 1];
      if (r.k >= 1 && r.k <= 5 && total > 1 && !(r.k === 5 && this.throughWall(r.p))) {
        this.drivable[i] = 1; this.drive[r.a].push(i); if (r.b !== r.a) this.drive[r.b].push(i);
        if (r.k <= 4) for (let s = 15; s < total - 10; s += 35) this.cell(this.grid, r, i, s);
        if (r.k <= 2 && CORRIDOR.test(r.n ?? '')) { this.onCorridor[i] = 1; for (let s = 22; s < total - 10; s += 30) this.corridor.push({ ri: i, dr: 1, s }); }
      }
      if (((r.k <= 4 && !r.b2) || r.k === 6) && total > 1) {
        this.walkable[i] = 1; this.walk[r.a].push(i); if (r.b !== r.a) this.walk[r.b].push(i);
        for (let s = 5; s < total - 5; s += 25) this.cell(this.pgrid, r, i, s);
      }
    });
    for (let i = 0; i < nCars; i++) this.spawn(NaN, NaN);
    for (let i = 0; i < (lowSpec ? 3 : 7); i++) this.addSemi(i);
    for (let i = 0; i < nPeds; i++) {
      const { kind, rig } = dress(i);
      scene.add(rig.root);
      const p = this.addPed(rig, ROADS[0], R() < 0.5 ? 1 : -1, NaN, NaN);
      p.kind = kind; if (kind === 'skater') p.speed = 3 + R();
    }
  }
  // a service drive whose middle runs into a building (OSM draws some through garages and loading docks): no cars on it
  private throughWall(p: number[]) {
    if (!this.C) return false;
    for (let k = 0; k + 3 < p.length; k += 2) {
      const x0 = p[k], z0 = p[k + 1], x1 = p[k + 2], z1 = p[k + 3], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 3));
      for (let i = 0; i <= n; i++) if (this.C.inWall(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, 0.9)) return true;
    }
    return false;
  }
  private cell(g: Map<number, Lane[]>, r: { p: number[] }, ri: number, s: number) {
    const q = this.at(ri, 1, s);
    const key = Math.floor(q.x / 100) * 1000 + Math.floor(q.z / 100);
    (g.get(key) ?? g.set(key, []).get(key)!).push({ ri, dr: 1, s });
  }
  // the point s meters along road ri (travelling dr), and the travel direction there
  private at(ri: number, dr: 1 | -1, s: number) {
    const L = this.len[ri], p = this.D.roads[ri].p, total = L[L.length - 1];
    const u = Math.max(0, Math.min(total, dr > 0 ? s : total - s));
    let lo = 0, hi = L.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= u) lo = m; else hi = m; }
    const seg = L[hi] - L[lo] || 1, f = (u - L[lo]) / seg;
    const ax = p[lo * 2], az = p[lo * 2 + 1], bx = p[hi * 2], bz = p[hi * 2 + 1];
    let dx = (bx - ax) / seg, dz = (bz - az) / seg; if (dr < 0) { dx = -dx; dz = -dz; }
    return { x: ax + (bx - ax) * f, z: az + (bz - az) * f, dx, dz, total };
  }
  // a random spot in the ring [r0, r1] around (cx, cz), on drivable streets or sidewalks
  private pick(g: Map<number, Lane[]>, cx: number, cz: number, r0: number, r1: number): Lane | null {
    for (let k = 0; k < 40; k++) {
      const a = R() * Math.PI * 2, d = r0 + R() * (r1 - r0); // even in radius, so more of them land close by
      const x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d;
      const list = g.get(Math.floor(x / 100) * 1000 + Math.floor(z / 100));
      if (!list?.length) continue;
      const l = list[Math.floor(R() * list.length)];
      const q = this.at(l.ri, 1, l.s); const dd = Math.hypot(q.x - cx, q.z - cz);
      if (dd < r0 * 0.8 || dd > r1 * 1.1) continue;
      const r = this.D.roads[l.ri];
      return { ri: l.ri, dr: r.o ? 1 : R() < 0.5 ? 1 : -1, s: r.o ? l.s : q.total - l.s };
    }
    return null;
  }
  private laneOff(ri: number, semi = false) {
    const r = this.D.roads[ri];
    if (semi && !r.o) return r.l >= 4 ? r.w * 0.36 : r.w / 4; // trucks keep right
    if (r.o) return r.l >= 2 ? r.w / 4 : 0;
    return r.l >= 4 ? (R() < 0.5 ? r.w * 0.36 : r.w * 0.14) : r.w / 4;
  }
  private place(c: RCar, l: Lane) {
    c.ri = l.ri; c.dr = l.dr; c.s = l.s; c.off = this.laneOff(l.ri, !!c.rig); c.lane = c.off;
    c.model.root.userData.standY = undefined; // a fresh spot: on the deck if it's a bridge it is heading along
    const q = this.at(c.ri, c.dr, c.s);
    c.yaw = Math.atan2(q.dx, q.dz); c.x = q.x - q.dz * c.lane; c.z = q.z + q.dx * c.lane;
    c.max = VMAX[this.D.roads[c.ri].k] * (0.8 + R() * 0.3) * (c.rig ? 0.85 : 1); c.speed = c.max * 0.7; c.t = c.s; c.dir = c.dr;
    c.model.root.position.set(c.x, 0, c.z); c.model.root.rotation.set(0, c.yaw, 0);
    if (c.rig) hitchReset(c.rig, c.x, c.z, c.yaw);
  }
  // ---------- the 18-wheelers on the Lamar / Crump corridor: a fixed few, each placed on the corridor out ahead of
  // Mane, and put to sleep (out of the traffic, out of the scene) when there's no corridor near him to put it on
  private addSemi(i: number) {
    const { model, hitch } = makeSemi(i);
    model.root.userData.tilt = [model.length, model.width];
    const c = { model, road: ROADS[0], dir: 1, t: 0, lane: 0, speed: 0, max: 10, x: 0, z: 0, yaw: 0, bump: 0, honkAt: 0, aether: false, hold: 0, pull: 0, ri: 0, dr: 1, s: 0, off: 0, rig: hitch, nap: true } as RCar;
    this.semis.push(c);
  }
  // a spot on the corridor in the ring [r0, r1] around Mane, clear of the traffic for a whole rig's length
  private semiSpot(self: RCar, r0: number, r1: number): Lane | null {
    if (!this.corridor.length) return null;
    for (let k = 0; k < 24; k++) {
      const l = this.corridor[Math.floor(R() * this.corridor.length)], q = this.at(l.ri, 1, l.s), d = Math.hypot(q.x - this.fx, q.z - this.fz);
      if (d < r0 || d > r1) continue;
      const r = this.D.roads[l.ri], dr: 1 | -1 = r.o ? 1 : R() < 0.5 ? 1 : -1, spot = { ri: l.ri, dr, s: dr > 0 ? l.s : q.total - l.s };
      if (spot.s < 18) continue; // room behind for the trailer on this same street
      if (!this.clearAt(spot, self) || !this.clearAt({ ...spot, s: spot.s - 12 }, self)) continue;
      if (this.semis.some((o) => o !== self && !o.nap && Math.hypot(o.x - q.x, o.z - q.z) < 40)) continue;
      return spot;
    }
    return null;
  }
  private semiNap(c: RCar, nap: boolean) {
    c.nap = nap;
    if (nap) { c.model.root.removeFromParent(); c.rig!.o.removeFromParent(); const i = this.cars.indexOf(c); if (i >= 0) this.cars.splice(i, 1); }
    else { this.scene.add(c.model.root, c.rig!.o); this.cars.push(c); }
  }
  // wake the sleeping ones when there's corridor around Mane (each second); the first ones can start in sight
  private semiWake(dt: number) {
    this.semiT -= dt; if (this.semiT > 0) return;
    this.semiT = 1;
    for (const c of this.semis) {
      if (!c.nap) continue;
      const l = this.semiSpot(c, this.started ? this.carR[1] * 0.42 : 25, this.carR[1]);
      if (!l) continue;
      this.place(c, l); this.semiNap(c, false);
    }
    this.started = true;
  }
  private started = false;
  /** is this one of the corridor's 18-wheelers */
  isSemi(c: Car) { return !!(c as RCar).rig; }
  /** Mane took this 18-wheeler: its tractor and trailer bolted into one ride (the car's model, place and heading are
   * that ride's from here on). Call before remove() */
  unhitch(c: Car) {
    const rc = c as RCar; if (!rc.rig) return;
    const b = boltSemi(c.model, rc.rig, c.x, c.z, c.yaw);
    b.model.root.position.set(b.x, 0, b.z); b.model.root.rotation.set(0, c.yaw, 0);
    this.scene.add(b.model.root);
    c.model = b.model; c.x = b.x; c.z = b.z;
    this.semis.splice(this.semis.indexOf(rc), 1); rc.rig = undefined;
  }
  override spawn(fx = NaN, fz = NaN): Car {
    const cx = Number.isNaN(fx) ? this.fx : fx, cz = Number.isNaN(fz) ? this.fz : fz;
    let l: Lane | null = null;
    for (let k = 0; k < 8 && !l; k++) { const t = this.pick(this.grid, cx, cz, Number.isNaN(fx) ? 20 : this.carR[1] * 0.42, this.carR[1]); if (t && (this.clearAt(t) || k === 7)) l = t; }
    l ??= { ri: this.firstDrivable(), dr: 1, s: 1 };
    // who's on this street: the district, the street's own name and the hour pick the ride
    const q = this.at(l.ri, l.dr, l.s);
    const zone = nearestZone(REAL_ZONES, q.x, q.z), road = this.D.roads[l.ri].n ?? '';
    let style = pickStyle(this.n++, zone, road, R);
    // only a few paper-tag cars out at a time (they're the joke; a whole street of them is a demolition derby)
    const rkN = (this.cars as RCar[]).filter((o) => o.rk).length;
    for (let k = 0; k < 6 && specOf(style)?.reckless && rkN >= this.rkMax; k++) style = pickStyle(this.n++, zone, road, R);
    // and always a few: every twelfth car is one until the cap is reached (left to chance, some days there were none)
    if (this.n % 12 === 6 && rkN < this.rkMax && !specOf(style)?.reckless) style = styleOf(SPEC.get(rkN % 3 === 1 ? 'unlimited' : 'ultima')!, R);
    const model = makeVehicle(style, this.n);
    if (isTwo(style.kind)) addRider(model, this.n * 17 + 3);
    model.root.userData.tilt = [model.length, model.width]; // tips to the slope (terrain.ts)
    this.scene.add(model.root);
    const c = { model, road: ROADS[0], dir: 1, t: 0, lane: 0, speed: 0, max: 10, x: 0, z: 0, yaw: 0, bump: 0, honkAt: 0, aether: style.kind === 'aether', hold: 0, pull: 0, ri: 0, dr: 1, s: 0, off: 0 } as RCar;
    if (specOf(style)?.reckless && rkN < this.rkMax) c.rk = { ph: R() * 6, swapT: 2 + R() * 4, lane: 0, pass: 0, stuck: 0, node: -1, run: false };
    this.place(c, l);
    this.cars.push(c);
    return c;
  }
  // ---------- StreetNav: routes on the real street graph, for the police units and the siren trucks
  private nodeGrid: Map<number, number[]> | null = null;
  private nearestNode(x: number, z: number) {
    if (!this.nodeGrid) {
      this.nodeGrid = new Map();
      for (let n = 0; n < this.drive.length; n++) if (this.drive[n].length) {
        const k = Math.floor(this.D.nodes[n * 2] / 100) * 1000 + Math.floor(this.D.nodes[n * 2 + 1] / 100);
        (this.nodeGrid.get(k) ?? this.nodeGrid.set(k, []).get(k)!).push(n);
      }
    }
    const ci = Math.floor(x / 100), cj = Math.floor(z / 100);
    let best = -1, bd = Infinity;
    for (let rad = 1; rad <= 6 && best < 0; rad++)
      for (let i = -rad; i <= rad; i++) for (let j = -rad; j <= rad; j++)
        for (const n of this.nodeGrid.get((ci + i) * 1000 + cj + j) ?? []) {
          const d = (this.D.nodes[n * 2] - x) ** 2 + (this.D.nodes[n * 2 + 1] - z) ** 2;
          if (d < bd) { bd = d; best = n; }
        }
    return best;
  }
  // the streets from junction s to junction g: the points to drive through, and how long the way is (or null)
  private astar(s: number, g: number, tx: number, tz: number): { pts: Pt[]; cost: number } | null {
    if (s < 0 || g < 0) return null;
    if (s === g) return { pts: [{ x: this.D.nodes[g * 2], z: this.D.nodes[g * 2 + 1] }], cost: 0 };
    const N = this.D.nodes, gx = N[g * 2], gz = N[g * 2 + 1];
    const dist = new Map<number, number>([[s, 0]]), prev = new Map<number, number>(); // node → road taken to get here
    const heap: [number, number][] = [[Math.hypot(N[s * 2] - gx, N[s * 2 + 1] - gz), s]];
    const push = (f: number, n: number) => { heap.push([f, n]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    let found = false, steps = 0;
    while (heap.length && steps++ < 30000) {
      const [, u] = pop();
      if (u === g) { found = true; break; }
      const du = dist.get(u)!;
      for (const ri of this.drive[u]) {
        const r = this.D.roads[ri], v = r.a === u ? r.b : r.a;
        const L = this.len[ri][this.len[ri].length - 1] * (r.k === 5 ? 1.6 : 1);
        const nd = du + L;
        if (nd < (dist.get(v) ?? Infinity)) { dist.set(v, nd); prev.set(v, ri); push(nd + Math.hypot(N[v * 2] - gx, N[v * 2 + 1] - gz), v); }
      }
    }
    if (!found) return null;
    const roads: [number, number][] = []; // [road, the node we left it from]
    for (let n = g; n !== s;) { const ri = prev.get(n)!; const r = this.D.roads[ri]; const from = r.a === n ? r.b : r.a; roads.unshift([ri, from]); n = from; }
    const out: Pt[] = [];
    for (const [ri, from] of roads) {
      const p = this.D.roads[ri].p, fwd = this.D.roads[ri].a === from, n = p.length / 2;
      for (let k = 1; k < n; k++) { const i = fwd ? k : n - 1 - k; out.push({ x: p[i * 2], z: p[i * 2 + 1] }); }
    }
    return { pts: out, cost: dist.get(g)! };
  }
  // the nearest drivable street to a spot: which road, which piece of it, how far along that piece, how far off it
  // the street under a spot. With a heading (hx, hz), a street running the way we're going wins over one crossing it
  // a few meters off: at a junction the cross street is often a hair nearer, and routing from it swung a siren truck
  // or a cruiser sideways for a second until the next plan swung it back (the back-and-forth)
  private nearestRoad(x: number, z: number, hx = 0, hz = 0): { ri: number; k: number; t: number; d: number } | null {
    let best: { ri: number; k: number; t: number; d: number } | null = null, bestS = Infinity;
    const seen = new Set<number>();
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const l of this.grid.get((Math.floor(x / 100) + i) * 1000 + Math.floor(z / 100) + j) ?? []) {
      if (seen.has(l.ri)) continue; seen.add(l.ri);
      const p = this.D.roads[l.ri].p;
      for (let k = 0; k + 3 < p.length; k += 2) {
        const ex = p[k + 2] - p[k], ez = p[k + 3] - p[k + 1], l2 = ex * ex + ez * ez || 1;
        const t = Math.max(0, Math.min(1, ((x - p[k]) * ex + (z - p[k + 1]) * ez) / l2)), d = Math.hypot(p[k] + ex * t - x, p[k + 1] + ez * t - z);
        const across = hx || hz ? 1 - Math.abs(ex * hx + ez * hz) / Math.sqrt(l2) : 0;
        const score = d + across * 8;
        if (score < bestS) { bestS = score; best = { ri: l.ri, k: k / 2, t, d }; }
      }
    }
    return best;
  }
  path(fx: number, fz: number, tx: number, tz: number, yaw?: number): Pt[] {
    const g = this.nearestNode(tx, tz);
    const hx = yaw === undefined ? 0 : Math.sin(yaw), hz = yaw === undefined ? 0 : Math.cos(yaw);
    // start on the street we're on, whichever way along it is shorter: from the nearest junction as the crow flies
    // the way could start across a building (a cruiser on a side street then drove into the wall, backed up, and
    // drove into it again)
    const near = this.nearestRoad(fx, fz, hx, hz);
    if (near && near.d < 30) {
      const r = this.D.roads[near.ri], p = r.p, n = p.length / 2, L = this.len[near.ri];
      const at = L[near.k] + (L[near.k + 1] - L[near.k]) * near.t;
      // which way along the street the vehicle is already rolling (+1 toward b, -1 toward a, 0 not moving)
      const sx = p[near.k * 2 + 2] - p[near.k * 2], sz = p[near.k * 2 + 3] - p[near.k * 2 + 1];
      const along = (sx * hx + sz * hz) / (Math.hypot(sx, sz) || 1);
      let bestPts: Pt[] | null = null, bestCost = Infinity;
      for (const toB of [true, false]) {
        if (r.o && !toB) continue; // one way
        const res = this.astar(toB ? r.b : r.a, g, tx, tz); if (!res) continue;
        // turning around costs a long way: re-planned every second from a moving truck, the two ways along a street
        // came out nearly even and swapped back and forth, and it swung its nose around each time
        const uturn = (toB ? along < -0.3 : along > 0.3) ? 150 : 0;
        const cost = (toB ? L[n - 1] - at : at) + res.cost + uturn;
        if (cost >= bestCost) continue;
        const lead: Pt[] = [];
        if (toB) for (let i = near.k + 1; i < n; i++) lead.push({ x: p[i * 2], z: p[i * 2 + 1] });
        else for (let i = near.k; i >= 0; i--) lead.push({ x: p[i * 2], z: p[i * 2 + 1] });
        bestCost = cost; bestPts = [...lead, ...res.pts];
      }
      if (bestPts) return bestPts.length ? bestPts : [{ x: tx, z: tz }];
    }
    const s0 = this.nearestNode(fx, fz), res = this.astar(s0, g, tx, tz);
    if (!res) return g < 0 || s0 < 0 ? [] : [{ x: tx, z: tz }];
    const out = res.pts;
    // start from the point after the closest one, so nobody turns back for a corner they've already passed
    let ci = 0, cd = Infinity;
    for (let i = 0; i < Math.min(out.length, 40); i++) { const d = (out[i].x - fx) ** 2 + (out[i].z - fz) ** 2; if (d < cd) { cd = d; ci = i; } }
    return out.length > ci + 1 ? out.slice(ci + 1) : out;
  }
  navSpawn(cx: number, cz: number, r0: number, r1: number, avoid?: { x: number; z: number; r: number }) {
    for (let k = 0; k < 12; k++) {
      const l = this.pick(this.grid, cx, cz, r0, r1); if (!l) continue;
      const q = this.at(l.ri, l.dr, l.s);
      if (avoid && Math.hypot(q.x - avoid.x, q.z - avoid.z) < avoid.r) continue;
      // face whichever way along the street heads toward (cx, cz)
      const toward = (cx - q.x) * q.dx + (cz - q.z) * q.dz >= 0 ? 1 : -1;
      return { x: q.x, z: q.z, yaw: Math.atan2(q.dx * toward, q.dz * toward) };
    }
    return null;
  }
  blockAhead(x: number, z: number, yaw: number, ahead: number) {
    const hx = Math.sin(yaw), hz = Math.cos(yaw);
    const near = this.nearestRoad(x, z, hx, hz);
    if (!near || near.d > 12 || !this.drivable[near.ri]) return null;
    let ri = near.ri;
    const p0 = this.D.roads[ri].p, L0 = this.len[ri];
    const sx = p0[near.k * 2 + 2] - p0[near.k * 2], sz = p0[near.k * 2 + 3] - p0[near.k * 2 + 1];
    let dr: 1 | -1 = sx * hx + sz * hz >= 0 ? 1 : -1;
    const at = L0[near.k] + (L0[near.k + 1] - L0[near.k]) * near.t;
    let s = dr > 0 ? at : L0[L0.length - 1] - at, left = ahead;
    for (let hop = 0; hop < 10; hop++) {
      const r = this.D.roads[ri], total = this.len[ri][this.len[ri].length - 1];
      // on the city streets (not up on a bridge deck, not down an alley or a drive), clear of the junctions
      if (r.b2 || r.k > 4) return null;
      if (total - s >= left) {
        const u = Math.max(Math.min(s + left, total - 12), Math.min(12, total / 2));
        const q = this.at(ri, dr, u);
        return { x: q.x, z: q.z, dx: q.dx, dz: q.dz, w: r.w };
      }
      left -= total - s;
      // through the junction: the street that carries on straightest
      const node = dr > 0 ? r.b : r.a, end = this.at(ri, dr, total);
      let best = -1, bdr: 1 | -1 = 1, bdot = 0.55;
      for (const n of this.drive[node]) {
        if (n === ri) continue;
        const ndr: 1 | -1 = this.D.roads[n].a === node ? 1 : -1;
        const q = this.at(n, ndr, Math.min(6, this.len[n][this.len[n].length - 1]));
        const dx = q.x - end.x, dz = q.z - end.z, l = Math.hypot(dx, dz) || 1;
        const dot = (dx * end.dx + dz * end.dz) / l;
        if (dot > bdot) { bdot = dot; best = n; bdr = ndr; }
      }
      if (best < 0) return null; // a T or a dead end: nowhere straight on to block
      ri = best; dr = bdr; s = 0;
    }
    return null;
  }
  curbSpot(cx: number, cz: number, r0: number, r1: number, setback: number) {
    for (let k = 0; k < 30; k++) {
      const l = this.pick(this.pgrid, cx, cz, r0, r1); if (!l) continue;
      const r = this.D.roads[l.ri]; if (r.k === 6) continue;
      const q = this.at(l.ri, l.dr, l.s);
      const side = R() < 0.5 ? 1 : -1, nx = -q.dz * side, nz = q.dx * side;
      const off = r.w / 2 + setback, co = r.w / 2 - 1.4;
      return { x: q.x + nx * off, z: q.z + nz * off, curb: { x: q.x + nx * co, z: q.z + nz * co } };
    }
    return null;
  }
  private firstDrivable() { const i = this.drivable.indexOf(1); return i < 0 ? 0 : i; }
  // a car pulled in right behind another (for the fender bender)
  placeBehind(b: Car, a: Car, dist: number) {
    const A = a as RCar, B = b as RCar;
    if (A.s < dist + 2) return false;
    this.place(B, { ri: A.ri, dr: A.dr, s: A.s - dist }); B.lane = B.off = A.off; B.speed = 0;
    const q = this.at(B.ri, B.dr, B.s); B.x = q.x - q.dz * B.lane; B.z = q.z + q.dx * B.lane;
    return true;
  }
  sameLane(a: Car, b: Car) { return (a as RCar).ri === (b as RCar).ri && (a as RCar).dr === (b as RCar).dr; }

  override addPed(rig: Rig, _road: unknown, side: 1 | -1, x: number, z: number): Ped {
    const p = { kind: 'resident', rig, road: ROADS[0], side, t: 0, dir: 1, speed: 1.1 + R() * 0.6, x, z, yaw: 0, hop: 0, hopX: 0, hopZ: 0, phase: R() * 6, say: 0, wet: 0, flee: 0, down: 0, knX: 0, knZ: 0, ri: 0, dr: 1, s: 0 } as RPed;
    const here = !Number.isNaN(x);
    const l = here ? this.nearestWalk(x, z) : this.pick(this.pgrid, this.fx, this.fz, this.pedR[0], this.pedR[1]);
    if (l) { p.ri = l.ri; p.dr = l.dr; p.s = l.s; }
    if (!here) { const q = this.pedSpot(p); p.x = q.x; p.z = q.z; rig.root.position.set(p.x, 0, p.z); }
    this.peds.push(p);
    return p;
  }
  // the sidewalk spot nearest (x, z), for placing things people walk up to
  // curb spots (a car's length of curb on the right-hand side, facing the way traffic goes) on the streets
  // between r0 and r1 meters of (cx, cz): for parking a bus, or picking its stops
  curbs(cx: number, cz: number, r0: number, r1: number) {
    const out: { x: number; z: number; yaw: number }[] = [];
    const n = Math.ceil(r1 / 100);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      for (const l of this.grid.get((Math.floor(cx / 100) + i) * 1000 + Math.floor(cz / 100) + j) ?? []) {
        const r = this.D.roads[l.ri]; if (r.k < 2 || r.k > 4) continue;
        const q = this.at(l.ri, 1, l.s), d = Math.hypot(q.x - cx, q.z - cz);
        if (d < r0 || d > r1) continue;
        const off = r.w / 2 - 1.4;
        out.push({ x: q.x - q.dz * off, z: q.z + q.dx * off, yaw: Math.atan2(q.dx, q.dz) });
      }
    }
    return out;
  }
  sidewalkAt(x: number, z: number) {
    const l = this.nearestWalk(x, z); if (!l) return { x, z };
    const r = this.D.roads[l.ri], q = this.at(l.ri, 1, l.s), off = r.k === 6 ? r.w / 4 : r.w / 2 + SW / 2;
    return { x: q.x - q.dz * off, z: q.z + q.dx * off };
  }
  // something that has to stand off the pavement (a historical marker): null when (x, z) is clear of every roadway,
  // otherwise the nearest sidewalk spot (the curb side it was already on, toward the back of the walk), clear of any
  // other street at a corner, with the heading that faces the street. Alleys and drives have no walk: just off the edge
  offRoad(x: number, z: number, r = 0.4): { x: number; z: number; yaw: number } | null {
    const segs = this.roadSegs ??= (() => {
      const g = new Map<number, number[][]>();
      this.D.roads.forEach((rd, ri) => {
        if (rd.k < 1 || rd.k > 5 || rd.b2) return; // the streets cars use, at ground level (bridge decks pass overhead)
        for (let k = 0; k + 3 < rd.p.length; k += 2) {
          const sg = [rd.p[k], rd.p[k + 1], rd.p[k + 2], rd.p[k + 3], rd.w / 2, ri];
          const pad = rd.w / 2 + 2;
          for (let i = Math.floor((Math.min(sg[0], sg[2]) - pad) / 50); i <= Math.floor((Math.max(sg[0], sg[2]) + pad) / 50); i++)
            for (let j = Math.floor((Math.min(sg[1], sg[3]) - pad) / 50); j <= Math.floor((Math.max(sg[1], sg[3]) + pad) / 50); j++) (g.get(i * 100003 + j) ?? g.set(i * 100003 + j, []).get(i * 100003 + j)!).push(sg);
        }
      });
      return g;
    })();
    // the street (x, z) is deepest into: how far in past the edge, the nearest point on its middle line, its direction
    const worst = (x: number, z: number) => {
      let best: { inside: number; px: number; pz: number; ux: number; uz: number; hw: number; ri: number } | null = null;
      for (const [ax, az, ex, ez, hw, ri] of segs.get(Math.floor(x / 50) * 100003 + Math.floor(z / 50)) ?? []) {
        const dx = ex - ax, dz = ez - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
        const px = ax + dx * t, pz = az + dz * t, inside = hw + r - Math.hypot(x - px, z - pz), l = Math.sqrt(L2);
        if (inside > 0 && (!best || inside > best.inside)) best = { inside, px, pz, ux: dx / l, uz: dz / l, hw, ri };
      }
      return best;
    };
    let w = worst(x, z); if (!w) return null;
    let px = x, pz = z, face = { x: w.px, z: w.pz };
    for (let n = 0; n < 6 && w; n++) {
      // out the side of this street it already leans to (the left of the line when it's dead center)
      const nx = -w.uz, nz = w.ux, side = (px - w.px) * nx + (pz - w.pz) * nz >= 0 ? 1 : -1;
      const out = w.hw + (this.D.roads[w.ri].k <= 4 ? SW * 0.65 : 1.0);
      if (n === 0) face = { x: w.px, z: w.pz };
      px = w.px + nx * side * out; pz = w.pz + nz * side * out;
      w = worst(px, pz);
    }
    if (w) return null; // boxed in by streets on every side: leave it to the caller
    return { x: px, z: pz, yaw: Math.atan2(face.x - px, face.z - pz) };
  }
  private roadSegs?: Map<number, number[][]>;
  // a spot on the sidewalk, the middle of the street beside it, and the street's heading there
  curbAt(x: number, z: number) {
    const l = this.nearestWalk(x, z); if (!l) return null;
    const r = this.D.roads[l.ri], q = this.at(l.ri, 1, l.s), off = r.k === 6 ? r.w / 4 : r.w / 2 + SW / 2;
    return { x: q.x - q.dz * off, z: q.z + q.dx * off, rx: q.x, rz: q.z, yaw: Math.atan2(q.dx, q.dz) };
  }
  private nearestWalk(x: number, z: number): Lane | null {
    let best: Lane | null = null, bd = Infinity;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const l of this.pgrid.get((Math.floor(x / 100) + i) * 1000 + Math.floor(z / 100) + j) ?? []) {
        const q = this.at(l.ri, 1, l.s), d = Math.hypot(q.x - x, q.z - z);
        if (d < bd) { bd = d; best = l; }
      }
    }
    return best ? { ri: best.ri, dr: R() < 0.5 ? 1 : -1, s: best.s } : null;
  }
  private pedSpot(p: RPed) {
    const r = this.D.roads[p.ri], q = this.at(p.ri, p.dr, p.s);
    const off = r.k === 6 ? r.w / 4 : r.w / 2 + SW / 2;
    // side is relative to the road's own a→b direction, so turning around keeps them on the same sidewalk
    const sgn = p.side * p.dr;
    return { x: q.x - q.dz * off * sgn, z: q.z + q.dx * off * sgn, dx: q.dx, dz: q.dz, total: q.total };
  }

  // reached the end of the road at this node: take another street from here
  private nextRoad(from: number, node: number, adj: number[][], car: boolean, semi = false): Lane | null {
    const opts = adj[node].filter((i) => i !== from && (!car || !this.D.roads[i].o || this.D.roads[i].a === node));
    if (!opts.length) return null;
    if (semi) {
      // an 18-wheeler keeps to the freight corridor, then to the big streets
      const on = opts.filter((i) => this.onCorridor[i]), big = opts.filter((i) => this.D.roads[i].k <= 2), from2 = on.length ? on : big.length ? big : opts;
      const pickS = from2[Math.floor(R() * from2.length)], rs = this.D.roads[pickS];
      return { ri: pickS, dr: rs.a === node ? 1 : -1, s: 0 };
    }
    // cars mostly keep to the bigger streets and rarely duck into service drives
    let pickI = opts[Math.floor(R() * opts.length)];
    if (car) {
      const w = opts.map((i) => { const k = this.D.roads[i].k; return k === 5 ? 0.15 : k <= 2 ? 2 : 1; });
      let t = R() * w.reduce((a, b) => a + b, 0);
      for (let k = 0; k < opts.length; k++) { t -= w[k]; if (t <= 0) { pickI = opts[k]; break; } }
    }
    const r = this.D.roads[pickI];
    return { ri: pickI, dr: r.a === node ? 1 : -1, s: 0 };
  }

  /** a wreck between two cars in traffic (main.ts plays it: the crunch, the smoke, the drivers yelling) */
  onWreck?: (w: Wreck) => void;
  /** a driver just went wild (main.ts can put a line over it) */
  onWild?: (c: Car) => void;
  private wildT = 12 + R() * 10;
  override update(dt: number, others: { x: number; z: number; r: number }[], onHonk: (c: Car) => void, onDodge: (p: Ped) => void, threat: { x: number; z: number; vx: number; vz: number } | null, sirens: { x: number; z: number; yaw: number }[] = []) {
    const now = performance.now();
    const far2 = (this.carR[1] + 40) ** 2;
    // every so often one driver in sight loses it for a while
    this.wildT -= dt;
    if (this.wildT <= 0) {
      this.wildT = 22 + R() * 25;
      const cand = (this.cars as RCar[]).filter((c) => !c.wild && !c.rig && !c.kick && !(c.spill ?? 0) && c.hold <= 0 && !isTwo(c.model.style.kind) && c.speed > 4 && (c.x - this.fx) ** 2 + (c.z - this.fz) ** 2 < 140 * 140 && (c.x - this.fx) ** 2 + (c.z - this.fz) ** 2 > 25 * 25);
      // (a paper-tag car in sight is the one that loses it, most of the time)
      const rks = cand.filter((c) => c.rk), pool = rks.length && R() < 0.7 ? rks : cand;
      if (pool.length) { const c = pool[Math.floor(R() * pool.length)]; c.wild = 14 + R() * 8; this.onWild?.(c); }
    }
    for (const c0 of this.cars) {
      const c = c0 as RCar;
      if (c.wild) { c.wild = Math.max(0, c.wild - dt); if (c.kick) c.wild = 0; }
      if (c.crashT) c.crashT = Math.max(0, c.crashT - dt);
      // fell far behind Mane: move it to a street up ahead
      if (c.hold <= 0 && !(c.spill ?? 0) && (c.x - this.fx) ** 2 + (c.z - this.fz) ** 2 > far2) {
        if (c.rig) { const l = this.semiSpot(c, this.carR[1] * 0.42, this.carR[1]); if (l) this.place(c, l); else c.nap = true; continue; }
        const l = this.pick(this.grid, this.fx, this.fz, this.carR[1] * 0.42, this.carR[1]);
        if (l && this.clearAt(l, c)) { this.place(c, l); continue; }
      }
      for (const s of sirens) {
        const dx = c.x - s.x, dz = c.z - s.z;
        if (dx * dx + dz * dz < 40 * 40 && dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw) > -6) c.pull = 2.5;
      }
      c.pull = Math.max(0, c.pull - dt); c.hold = Math.max(0, c.hold - dt);
      const road = this.D.roads[c.ri];
      const rk = c.rk;
      let baseLane = c.pull > 0 ? road.w / 2 - 1.1 : c.off;
      if (rk && c.pull <= 0 && c.hold <= 0 && !c.kick) baseLane = this.recklessLane(c, rk, road, dt);
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      let blocked = false;
      const [cl, cw] = footprint(c.model);
      // a parked car (or yours, or a cruiser) poking into the lane: ease over and go around it if there's room in
      // the street, otherwise stop behind it like any other car (check below)
      const qn = this.at(c.ri, c.dr, c.s);
      let nudge = 0;
      for (const o of this.solids) {
        const dx = o.x - c.x, dz = o.z - c.z;
        if (dx * dx + dz * dz > 900) continue;
        const ox = Math.sin(o.yaw), oz = Math.cos(o.yaw), ca = Math.abs(fx * ox + fz * oz), sa = Math.abs(fx * oz - fz * ox);
        const along = o.hl * ca + o.hw * sa, across = o.hl * sa + o.hw * ca, ahead = dx * fx + dz * fz;
        if (ahead < -(cl + along) || ahead - cl - along > 5 + c.speed * 1.2) continue;
        const lat = (o.x - qn.x) * -qn.dz + (o.z - qn.z) * qn.dx, clear = cw + across + 0.35, me = baseLane + nudge;
        if (Math.abs(lat - me) >= clear) continue;
        const n = (lat > me ? lat - clear : lat + clear) - baseLane;
        if (Math.abs(n) < 1.6 && Math.abs(baseLane + n) < road.w / 2 - cw * 0.5) nudge = n;
      }
      const wantLane = baseLane + nudge;
      c.lane += (wantLane - c.lane) * Math.min(1, dt * (rk ? 4.5 : 2.5)); // (a paper tag jerks the wheel over)
      // bumper to bumper: hold back a couple of meters plus a bit more the faster we're going
      const check = (x: number, z: number, r: number, ol: number) => {
        const dx = x - c.x, dz = z - c.z;
        if (dx * dx + dz * dz > 900) return;
        const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
        // (a wild driver tailgates: it leaves itself no room, so when the car ahead stops it's into its trunk)
        // (a paper tag rides your bumper all the time)
        if (ahead > 0 && ahead - cl - ol < ((c as RCar).wild ? 0.3 + c.speed * 0.08 : rk ? 0.6 + c.speed * 0.14 : 2.2 + c.speed * 0.55) && side < cw + r + 0.25) blocked = true;
      };
      const rc0 = c as RCar & { wait?: number };
      for (const o of others) check(o.x, o.z, Math.max(0.3, o.r), Math.max(0.3, o.r));
      const free = blocked;
      for (const o of this.solids) {
        const ox = Math.sin(o.yaw), oz = Math.cos(o.yaw), ca = Math.abs(fx * ox + fz * oz), sa = Math.abs(fx * oz - fz * ox);
        check(o.x, o.z, o.hl * sa + o.hw * ca, o.hl * ca + o.hw * sa);
      }
      // a car left square in the street, no way around: after a while, turn around and find another way
      if (blocked && !free && (rc0.wait ?? 0) > 6) {
        const total = this.len[c.ri][this.len[c.ri].length - 1];
        c.dr = (-c.dr) as 1 | -1; c.s = Math.max(0, total - c.s); c.off = this.laneOff(c.ri); c.lane = c.off; rc0.wait = 0; blocked = false;
      }
      // an 18-wheeler's trailer, swinging round a corner or just sitting there at the light: wait behind it
      for (const t of this.trailers) {
        if (t.car === c) continue;
        const dx = t.x - c.x, dz = t.z - c.z; if (dx * dx + dz * dz > 30 * 30) continue;
        const ox = Math.sin(t.yaw), oz = Math.cos(t.yaw), dot = fx * ox + fz * oz;
        if (dot < -0.5) continue; // oncoming
        const ca = Math.abs(dot), sa = Math.abs(fx * oz - fz * ox);
        check(t.x, t.z, t.hl * sa + t.hw * ca, t.hl * ca + t.hw * sa);
      }
      for (const o of this.cars) {
        if (o === c) continue;
        const ox = Math.sin(o.yaw), oz = Math.cos(o.yaw), dot = fx * ox + fz * oz;
        if (dot < -0.5) continue; // oncoming: it's in the other lane, not in our way
        if ((o.x - c.x) ** 2 + (o.z - c.z) ** 2 > 900) continue;
        // the other car's real extent along our heading and across it (a car side-on takes its whole length across our lane)
        const [ol, ow] = footprint(o.model), ca = Math.abs(dot), sa = Math.abs(fx * oz - fz * ox);
        // jammed in a junction too long (three or four cars each waiting on the next): nose on through the cross
        // traffic; anything it touches is backed off by unstack
        if ((rc0.wait ?? 0) > 7 && dot < 0.85) continue;
        if ((rc0.wild || (rk?.run && rk.node === (c.dr > 0 ? road.b : road.a))) && dot < 0.5) continue; // gone wild (or running this light): cross traffic can get out of the way
        if (dot < 0.5) {
          // crossing paths: if each is in the other's way, the one that's waited longer goes first (then the lower
          // number) and the other holds; if they touch anyway, the one holding is the one backed off (unstack)
          const dx = c.x - o.x, dz = c.z - o.z, ah = dx * ox + dz * oz, sd = Math.abs(dx * oz - dz * ox);
          const theySee = ah > 0 && ah - ol - (cl * ca + cw * sa) < 2.2 + o.speed * 0.55 && sd < ow + cl * sa + cw * ca + 0.25;
          if (theySee && this.first(c, o)) continue;
        }
        check(o.x, o.z, ol * sa + ow * ca, ol * ca + ow * sa);
      }
      // slow down coming into a junction
      const q0 = this.at(c.ri, c.dr, c.s), left = q0.total - c.s;
      const endNode = c.dr > 0 ? road.b : road.a;
      let limit = c.max;
      if (rk) {
        // a paper tag: a third over the limit, barely lifts for the corners, and decides once per junction whether the
        // light or the stop sign applies to it today (mostly not)
        limit = c.max * 1.35;
        if (this.drive[endNode].length >= 3 && left < 25) limit = Math.min(limit, 8.5 + left * 0.55);
        if (rk.node !== endNode) { rk.node = endNode; rk.run = R() < 0.65; }
      } else if (this.drive[endNode].length >= 3 && left < 25) limit = Math.min(limit, 5 + left * 0.35);
      if (rc0.wild) limit = c.max * 1.55; // and the lights, the stop signs and the corners mean nothing to it
      else if (this.ctl && left < 45 && !rk?.run) {
        // hold the line a few meters back from the middle of the junction (behind the crosswalk)
        const line = Math.max(5, ...this.drive[endNode].filter((q) => q !== c.ri).map((q) => this.D.roads[q].w / 2)) + 2.5, toLine = left - line;
        const st = this.ctl.light(endNode, fx, fz);
        const rc = c as RCar & { stopped?: number; waitT?: number };
        if (st && toLine > -1.5 && (st === 'r' || (st === 'y' && toLine > c.speed * 1.2))) limit = Math.min(limit, Math.max(0, toLine * 0.9));
        else if (!st && rc.stopped !== endNode && toLine > -1.5 && this.ctl.stopAt(c.ri, c.dr > 0 ? 'b' : 'a')) {
          limit = Math.min(limit, Math.max(0, toLine * 0.9));
          if (toLine < 1.2 && c.speed < 0.4) { rc.waitT = (rc.waitT ?? 0) + dt; if (rc.waitT > 1.2) { rc.stopped = endNode; rc.waitT = 0; } }
        }
      }
      rc0.wait = blocked && c.speed < 0.5 ? (rc0.wait ?? 0) + dt : 0;
      const target = blocked || c.hold > 0 || c.pull > 0 || (c.spill ?? 0) > 0 ? 0 : limit;
      c.speed += Math.sign(target - c.speed) * Math.min(Math.abs(target - c.speed), (blocked ? 22 : c.rig && target > c.speed ? 2.4 : rk ? 9 : 5) * dt); // a loaded rig pulls away slow
      if (rk) rk.stuck = blocked && c.hold <= 0 ? rk.stuck + dt : 0;
      if (blocked && !c.pull && c.speed < 0.5 && now > c.honkAt) { c.honkAt = now + 4000 + Math.random() * 4000; onHonk(c); }

      c.s += c.speed * dt;
      let guard = 0;
      while (guard++ < 4) {
        const total = this.len[c.ri][this.len[c.ri].length - 1];
        if (c.s < total) break;
        const node = c.dr > 0 ? this.D.roads[c.ri].b : this.D.roads[c.ri].a;
        const nx = this.nextRoad(c.ri, node, this.drive, true, !!c.rig);
        if (nx) { const extra = c.s - total; c.ri = nx.ri; c.dr = nx.dr; c.s = extra; c.off = this.laneOff(c.ri, !!c.rig); c.max = VMAX[this.D.roads[c.ri].k] * (0.8 + R() * 0.3) * (c.rig ? 0.85 : 1); }
        else { c.dr = (-c.dr) as 1 | -1; c.s = 0; } // a dead end: turn around
      }
      c.t = c.s; c.dir = c.dr;
      const q = this.at(c.ri, c.dr, c.s);
      let px = q.x - q.dz * c.lane, pz = q.z + q.dx * c.lane;
      const pyaw = Math.atan2(q.dx, q.dz);
      const two = isTwo(c.model.style.kind);
      if (this.C) {
        // keep the whole body out of the buildings: nose, middle and tail each pushed clear of any wall
        const [L, W] = footprint(c.model), hw = W + 0.05, hl = Math.max(0, L - hw);
        for (let pass = 0; pass < 2; pass++) for (const a of [hl, 0, -hl]) {
          const t = { x: px + q.dx * a, z: pz + q.dz * a }, ox = t.x, oz = t.z;
          if (this.C.resolve(t, hw, 0, true).hit) { px += t.x - ox; pz += t.z - oz; }
        }
      }
      if (!kickStep(c, dt, this.C ? (p) => { const r = this.C!.resolve(p, 1.0, 0, true); return r.hit ? r : null; } : undefined)) {
        const k = 1 - Math.exp(-dt * (c.rejoin ? 1.4 : 5));
        c.x += (px - c.x) * k; c.z += (pz - c.z) * k;
        let dy = pyaw - c.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
        c.yaw += dy * (1 - Math.exp(-dt * (c.rejoin ? 1.6 : 6)));
        if (c.rejoin && Math.hypot(px - c.x, pz - c.z) < 0.3 && Math.abs(dy) < 0.05) c.rejoin = undefined;
      }
      c.bump = Math.max(0, c.bump - dt);
      c.model.root.position.set(c.x, 0, c.z);
      if ((c.spill ?? 0) > 0) { c.spill = Math.max(0, c.spill! - dt); const kk = Math.min(1, c.spill! * 2, (6 - c.spill!) * 4); c.model.root.rotation.set(0, c.yaw, 1.3 * kk); c.model.root.position.y = -0.05 * kk; }
      else c.model.root.rotation.set(0, c.yaw, c.bump > 0 ? Math.sin(c.bump * (two ? 14 : 40)) * (two ? 0.2 : 0.05) : 0);
      for (const w of c.model.wheels) w.rotation.x += c.speed * dt / 0.38;
      c.model.brake.color.set(blocked ? '#ff2020' : '#8a1010');
      if (c.rig) hitchStep(c.rig, c.x, c.z, c.yaw, c.speed * dt);
    }
    // the 18-wheelers that ran off the end of the corridor around Mane: asleep until there's corridor again
    for (const c of this.semis) if (c.nap && this.cars.includes(c)) this.semiNap(c, true);
    this.semiWake(dt);
    this.trailers.length = 0;
    for (const c of this.semis) if (!c.nap) { const b = c.rig!.body; this.trailers.push({ x: b.x, z: b.z, yaw: b.yaw, hl: b.hl, hw: b.hw, car: c }); }

    this.unstack();
    // nobody sits inside an 18-wheeler's trailer (a car easing over round a parked one, a bike filtering past): slid
    // out of it the shortest way, and held a moment so it doesn't nose straight back in
    for (const t of this.trailers) for (const c of this.cars as RCar[]) {
      if (c === t.car || (c.x - t.x) ** 2 + (c.z - t.z) ** 2 > 14 * 14) continue;
      const pen = overlap(t, c); if (pen <= 0) continue;
      const [ux, uz] = sepAxis(t, c), sg = (c.x - t.x) * ux + (c.z - t.z) * uz >= 0 ? 1 : -1;
      c.x += ux * sg * (pen + 0.05); c.z += uz * sg * (pen + 0.05); c.lane += (uz * Math.sin(c.yaw) - ux * Math.cos(c.yaw)) * sg * (pen + 0.05); c.speed = Math.min(c.speed, 2); c.hold = Math.max(c.hold, 0.3);
      c.model.root.position.set(c.x, c.model.root.position.y, c.z);
    }
    const pfar2 = (this.pedR[1] + 40) ** 2;
    for (const p0 of this.peds) {
      const p = p0 as RPed;
      if (p.down > 0) { p.down = Math.max(0, p.down - dt); this.tumble(p, dt); continue; }
      if (p.hop > 0) {
        p.hop = Math.max(0, p.hop - dt);
        const u = 1 - p.hop / 0.6;
        p.x += p.hopX * dt; p.z += p.hopZ * dt;
        p.rig.root.position.set(p.x, Math.sin(u * Math.PI) * 1.0, p.z);
        p.rig.armL.rotation.x = p.rig.armR.rotation.x = -2.6;
        if (p.hop === 0) { p.rig.root.position.y = 0; jostle(p, p.x - p.hopX, p.z - p.hopZ, 0.9); } // lands off balance
        continue;
      }
      if (p.wet > 0) { this.wetStep(p, dt); continue; }
      // fell far behind: walk on in somewhere up ahead
      if ((p.x - this.fx) ** 2 + (p.z - this.fz) ** 2 > pfar2) {
        const l = this.pick(this.pgrid, this.fx, this.fz, this.pedR[1] * 0.45, this.pedR[1]);
        if (l) { p.ri = l.ri; p.dr = l.dr; p.s = l.s; const q = this.pedSpot(p); p.x = q.x; p.z = q.z; this.onWalkIn(p); }
      }
      p.flee = Math.max(0, p.flee - dt);
      // look ahead along the sidewalk: step aside for people coming the other way (or lying there), fall in behind
      // slower ones, and wait for a car in the way (then turn back if it doesn't move)
      const h = this.pedSpot(p), hx = h.dx, hz = h.dz, nx0 = -hz, nz0 = hx;
      let go = 1, latT = 0;
      if (p.flee <= 0) {
        for (const o of this.peds) {
          if (o === p0 || !o.rig.root.visible || o.hop > 0) continue;
          const dx = o.x - p.x, dz = o.z - p.z; if (dx * dx + dz * dz > 9) continue;
          const ahead = dx * hx + dz * hz, side = dx * nx0 + dz * nz0;
          if (ahead <= 0 || ahead > 2.6 || Math.abs(side) > 0.95) continue;
          const dot = Math.sin(o.yaw) * hx + Math.cos(o.yaw) * hz;
          // both keep to their own side; if they're already over there, go round the other way (it works out the same for both)
          if (o.down > 0 || dot < 0.3) latT = side > 0.15 ? -0.6 : 0.6;
          else if (ahead < 1.5) go = Math.min(go, Math.max(0, (ahead - 0.8) / 0.7));
        }
        const ax = p.x + hx * 0.75, az = p.z + hz * 0.75;
        let car = false;
        for (const c of this.cars) if (!car && (c.x - ax) ** 2 + (c.z - az) ** 2 < 49 && inside(ax, az, c.x, c.z, c.yaw, ...carSize(c), PED_R)) car = true;
        for (const o of this.solids) if (!car && (o.x - ax) ** 2 + (o.z - az) ** 2 < (7 + o.hl) ** 2 && inside(ax, az, o.x, o.z, o.yaw, o.hl, o.hw, PED_R)) car = true;
        if (car) {
          go = 0; p.waitT = (p.waitT ?? 0) + dt;
          if (p.waitT > 1.6) { p.waitT = 0; p.dr = (-p.dr) as 1 | -1; p.s = Math.max(0, this.len[p.ri][this.len[p.ri].length - 1] - p.s); }
        } else p.waitT = 0;
      }
      p.lat = (p.lat ?? 0) + (latT - (p.lat ?? 0)) * Math.min(1, dt * 3);
      const pace = paceTo(p, (p.flee > 0 ? 3 : 1) * go, dt);
      p.s += p.speed * pace * dt;
      let guard = 0;
      while (guard++ < 4) {
        const total = this.len[p.ri][this.len[p.ri].length - 1];
        if (p.s < total) break;
        const node = p.dr > 0 ? this.D.roads[p.ri].b : this.D.roads[p.ri].a;
        const nx = R() < 0.15 ? null : this.nextRoad(p.ri, node, this.walk, false);
        const oldDr = p.dr;
        if (nx) { p.s -= total; p.ri = nx.ri; p.dr = nx.dr; p.side = (Math.sign(p.side * oldDr * nx.dr) || 1) as 1 | -1; }
        else { p.dr = (-p.dr) as 1 | -1; p.s = 0; } // turn around and head back
      }
      const q = this.pedSpot(p), tx = q.x - q.dz * p.lat, tz = q.z + q.dx * p.lat;
      p.x += (tx - p.x) * Math.min(1, dt * 3); p.z += (tz - p.z) * Math.min(1, dt * 3);
      turnTo(p, Math.atan2(q.dx, q.dz), dt, 6);
      p.phase += dt * p.speed * (pace > 0.05 ? 3 + pace * 2.7 : 0);
      if (p.kind === 'skater') { if (skateRide(p, dt) && go) p.s += p.speed * 0.5 * dt; } // a kick gives a little shove
      else animateWalk(p.rig, p.phase, pace > 0.05 ? 0.7 + pace * 0.23 : 0, 0.04);
      jostleStep(p, dt);
      p.rig.root.position.set(p.x, 0, p.z);
      p.rig.root.rotation.y = p.yaw;
      if (threat) {
        const dx = p.x - threat.x, dz = p.z - threat.z;
        const v = Math.hypot(threat.vx, threat.vz);
        if (v > 4 && dx * dx + dz * dz < 36 && dx * threat.vx + dz * threat.vz > 0 && this.sees(p, now)) {
          const nx = -threat.vz / v, nz = threat.vx / v;
          const s = dx * nx + dz * nz >= 0 ? 1 : -1;
          p.hop = 0.6; p.hopX = nx * s * 7; p.hopZ = nz * s * 7;
          onDodge(p);
        }
      }
    }
    this.separate();
  }

  // where a paper tag wants to be across its street this frame: a constant weave, a sudden dive to the other lane
  // every few seconds on a street with two lanes its way, and stuck behind somebody, out into the oncoming lane to
  // get round them (a couple of seconds, then it cuts back in)
  private recklessLane(c: RCar, rk: Reckless, road: RealData['roads'][number], dt: number) {
    rk.ph += dt; rk.swapT -= dt; rk.pass = Math.max(0, rk.pass - dt);
    const room = road.w / 2 - 1.1; // the farthest from the middle it can go and still be on the street
    const wide = road.o ? road.l >= 2 : road.l >= 4;
    if (rk.swapT <= 0) {
      rk.swapT = 2.5 + R() * 4;
      // two lanes its way: swap between them; a one-way: anywhere across it
      rk.lane = wide ? (road.o ? (R() < 0.5 ? -1 : 1) * road.w / 4 - c.off : (Math.abs(c.off - road.w * 0.36) < 0.1 ? road.w * 0.14 : road.w * 0.36) - c.off) : 0;
    }
    if (rk.stuck > 0.5 && !rk.pass && !road.o && road.l < 4 && road.w > 5) { rk.pass = 1.8 + R() * 1.2; rk.stuck = 0; }
    let want = c.off + rk.lane;
    if (rk.pass > 0) want = -c.off * 0.9; // over the line
    want += Math.sin(rk.ph * 1.9) * 0.35 + Math.sin(rk.ph * 4.3) * 0.12; // never quite straight
    const lo = road.o ? -room : -Math.max(room, c.off), hi = room;
    return Math.max(lo, Math.min(hi, want));
  }
  // which of two cars in each other's way goes first: the one that's been waiting longer, then the lower number
  private first(c: Car, o: Car) {
    const wc = (c as { wait?: number }).wait ?? 0, wo = (o as { wait?: number }).wait ?? 0;
    if (Math.abs(wc - wo) > 0.5) return wc > wo;
    return this.cars.indexOf(c) < this.cars.indexOf(o);
  }
  // is there room for a car at this spot on the street
  private clearAt(l: Lane, self?: Car) {
    const q = this.at(l.ri, l.dr, l.s);
    return !this.cars.some((o) => o !== self && (o.x - q.x) ** 2 + (o.z - q.z) ** 2 < 14 * 14) && !this.solids.some((o) => (o.x - q.x) ** 2 + (o.z - q.z) ** 2 < 8 * 8);
  }
  // no two cars ever sit inside each other: any pair still overlapping (a pile-up, a merge, a turn into a queue)
  // has the one behind backed off along its street until there's daylight between them
  private unstack() {
    const cs = this.cars as RCar[];
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
      const a = cs[i], b = cs[j];
      if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > 100) continue;
      const pen = overlap(a, b); if (pen <= 0) continue;
      // a wild driver into somebody at speed: a wreck. Each car takes a shove from the other's momentum and spins
      // off its lane, then the two sit there a few seconds before limping on
      // (a paper tag too: when it really hits somebody, not just kisses a bumper in a queue)
      const avx = Math.sin(a.yaw) * a.speed, avz = Math.cos(a.yaw) * a.speed, bvx = Math.sin(b.yaw) * b.speed, bvz = Math.cos(b.yaw) * b.speed;
      const rvx = avx - bvx, rvz = avz - bvz, sp = Math.hypot(rvx, rvz);
      if ((a.wild || b.wild || ((a.rk || b.rk) && sp > 6)) && !a.crashT && !b.crashT && !a.kick && !b.kick && a.speed + b.speed > 5) {
        const [ux, uz] = sepAxis(a, b), sg = (b.x - a.x) * ux + (b.z - a.z) * uz >= 0 ? 1 : -1;
        const hitA = { vx: (avx + bvx) * 0.5 - ux * sg * (2 + sp * 0.15), vz: (avz + bvz) * 0.5 - uz * sg * (2 + sp * 0.15) };
        const hitB = { vx: (avx + bvx) * 0.5 + ux * sg * (2 + sp * 0.15), vz: (avz + bvz) * 0.5 + uz * sg * (2 + sp * 0.15) };
        const spin = () => (R() < 0.5 ? -1 : 1) * (1.2 + Math.min(3, sp * 0.18));
        a.kick = { ...hitA, w: spin(), t: 1.4 }; b.kick = { ...hitB, w: spin(), t: 1.4 };
        for (const c of [a, b]) { c.speed = 0; c.hold = 3.5 + R() * 2.5; c.crashT = 10; c.wild = 0; c.bump = 0.6; }
        this.onWreck?.({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, sp, a, b });
      }
      // the one behind is the one that has the other in front of it (if both or neither, the later one gives way)
      const aSees = (b.x - a.x) * Math.sin(a.yaw) + (b.z - a.z) * Math.cos(a.yaw) > 0, bSees = (a.x - b.x) * Math.sin(b.yaw) + (a.z - b.z) * Math.cos(b.yaw) > 0;
      // two cars right on top of each other (a turn into the same spot, a shove): pulling them apart one way and the
      // lane pulling them back each frame shook them in place. Out of sight, one goes to a street up ahead; in sight,
      // neither holds, and they drive off each other
      const [al] = footprint(a.model), [bl] = footprint(b.model);
      if (Math.hypot(a.x - b.x, a.z - b.z) < (al + bl) * 0.35 && !a.kick && !b.kick) {
        const far = (c: RCar) => (c.x - this.fx) ** 2 + (c.z - this.fz) ** 2 > 70 * 70;
        const mv = far(b) ? b : far(a) ? a : null;
        const l = mv && (mv.rig ? this.semiSpot(mv, this.carR[1] * 0.42, this.carR[1]) : this.pick(this.grid, this.fx, this.fz, this.carR[1] * 0.42, this.carR[1]));
        if (mv && l && this.clearAt(l, mv)) { this.place(mv, l); continue; }
        a.hold = Math.min(a.hold, 0); b.hold = Math.min(b.hold, 0);
        continue;
      }
      let back = aSees && !bSees ? a : bSees && !aSees ? b : this.first(a, b) ? b : a;
      // a car just round a corner (at the very start of its street) has no street behind it to back into: moved back
      // anyway, it slid forward to its spot on the street again next frame and shook there. The other one backs off
      if (back.s < 0.5 && (back === a ? b : a).s >= 0.5) back = back === a ? b : a;
      const other = back === a ? b : a;
      // in short steps (a 0.4 m step overshot, and a car shoved back and nosing in again every frame shook in place:
      // the drive-around sweep counted hundreds of back-and-forths in a jam), then a moment's pause before it creeps on
      let moved = 0;
      for (; moved < 64 && overlap(a, b) > 0 && back.s >= 0.1; moved++) {
        const fx = Math.sin(back.yaw), fz = Math.cos(back.yaw);
        back.x -= fx * 0.1; back.z -= fz * 0.1; back.s -= 0.1;
      }
      if (moved) back.hold = Math.max(back.hold, 0.8);
      // still touching (it had nowhere to back into): slide the two apart sideways on the shortest way out. Not two
      // cars both right at the corner with no street behind either: each frame's slide was undone by the lane they
      // keep to and the pair shook there for good; they nose past each other instead
      const left = overlap(a, b);
      if (left > 0 && (moved || back.s >= 0.1)) {
        const [ux, uz] = sepAxis(a, b), sg = (b.x - a.x) * ux + (b.z - a.z) * uz >= 0 ? 1 : -1;
        a.x -= ux * sg * (left / 2 + 0.05); a.z -= uz * sg * (left / 2 + 0.05); b.x += ux * sg * (left / 2 + 0.05); b.z += uz * sg * (left / 2 + 0.05);
        other.model.root.position.set(other.x, other.model.root.position.y, other.z);
      }
      back.speed = 0;
      back.model.root.position.set(back.x, back.model.root.position.y, back.z);
    }
    // nor inside a parked car, yours or a cruiser: back off the same way, then slide clear
    for (const c of cs) for (const o of this.solids) {
      if ((c.x - o.x) ** 2 + (c.z - o.z) ** 2 > 100 || overlap(c, o) <= 0) continue;
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), back = (o.x - c.x) * fx + (o.z - c.z) * fz > 0;
      if (back) for (let k = 0; k < 16 && overlap(c, o) > 0; k++) { c.x -= fx * 0.4; c.z -= fz * 0.4; c.s = Math.max(0, c.s - 0.4); }
      const left = overlap(c, o);
      if (left > 0) { const [ux, uz] = sepAxis(o, c), sg = (c.x - o.x) * ux + (c.z - o.z) * uz >= 0 ? 1 : -1; c.x += ux * sg * (left + 0.05); c.z += uz * sg * (left + 0.05); }
      c.speed = 0;
      c.model.root.position.set(c.x, c.model.root.position.y, c.z);
    }
  }
  // nobody ends up inside anybody: any two people still overlapping are pushed apart, and anyone standing in a
  // car's footprint or a wall is pushed out of it
  private separate() {
    const ps = this.peds.filter((p) => p.rig.root.visible && p.hop <= 0 && p.down <= 0);
    const D2 = (PED_R * 2) ** 2;
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j], dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz;
      if (d2 >= D2) continue;
      const d = Math.sqrt(d2) || 1e-3, k = (PED_R * 2 - d) / 2, ux = d2 > 1e-6 ? dx / d : 1, uz = d2 > 1e-6 ? dz / d : 0;
      a.x -= ux * k; a.z -= uz * k; b.x += ux * k; b.z += uz * k;
    }
    // the people on the ground or mid-dodge too: a knockdown or a dive never lands anybody inside a car
    for (const p of this.peds) {
      if (!p.rig.root.visible) continue;
      for (const c of this.cars) if ((c.x - p.x) ** 2 + (c.z - p.z) ** 2 < 49) { const [hl, hw] = carSize(c); pushOutBox(p, c.x, c.z, c.yaw, hl, hw, PED_R); }
      for (const o of this.solids) if ((o.x - p.x) ** 2 + (o.z - p.z) ** 2 < (7 + o.hl) ** 2) pushOutBox(p, o.x, o.z, o.yaw, o.hl, o.hw, PED_R);
      this.C?.resolve(p, PED_R, 0, true);
      p.rig.root.position.x = p.x; p.rig.root.position.z = p.z;
    }
  }
}

// a car's half length and half width
const carSize = (c: Car): [number, number] => footprint(c.model);
// a vehicle's half length and half width
export const footprint = (m: CarModel): [number, number] => [Math.max(0.8, m.length / 2), Math.max(0.35, m.width / 2)];
// how far two cars' footprints overlap (0 or less when they don't): the smallest push on any of the four axes
type Box = { x: number; z: number; yaw: number; hl?: number; hw?: number; model?: CarModel };
const ext = (a: Box): [number, number] => (a.model ? footprint(a.model) : [a.hl!, a.hw!]);
function overlap(a: Box, b: Box) {
  const [al, aw] = ext(a), [bl, bw] = ext(b);
  const ax = [Math.sin(a.yaw), Math.cos(a.yaw)], bx = [Math.sin(b.yaw), Math.cos(b.yaw)];
  const dx = b.x - a.x, dz = b.z - a.z;
  let best = Infinity;
  for (const [ux, uz] of [ax, [ax[1], -ax[0]], bx, [bx[1], -bx[0]]]) {
    const ra = al * Math.abs(ux * ax[0] + uz * ax[1]) + aw * Math.abs(ux * ax[1] - uz * ax[0]);
    const rb = bl * Math.abs(ux * bx[0] + uz * bx[1]) + bw * Math.abs(ux * bx[1] - uz * bx[0]);
    best = Math.min(best, ra + rb - Math.abs(dx * ux + dz * uz));
    if (best <= 0) return best;
  }
  return best;
}
// the axis two overlapping cars are pushed apart along (the one with the least overlap)
function sepAxis(a: Box, b: Box): [number, number] {
  const [al, aw] = ext(a), [bl, bw] = ext(b);
  const ax = [Math.sin(a.yaw), Math.cos(a.yaw)], bx = [Math.sin(b.yaw), Math.cos(b.yaw)];
  let best = Infinity, out: [number, number] = [1, 0];
  for (const [ux, uz] of [ax, [ax[1], -ax[0]], bx, [bx[1], -bx[0]]]) {
    const ra = al * Math.abs(ux * ax[0] + uz * ax[1]) + aw * Math.abs(ux * ax[1] - uz * ax[0]);
    const rb = bl * Math.abs(ux * bx[0] + uz * bx[1]) + bw * Math.abs(ux * bx[1] - uz * bx[0]);
    const p = ra + rb - Math.abs((b.x - a.x) * ux + (b.z - a.z) * uz);
    if (p < best) { best = p; out = [ux, uz]; }
  }
  return out;
}
// is (x, z) within r of a box centered at (cx, cz) heading yaw
function inside(x: number, z: number, cx: number, cz: number, yaw: number, hl: number, hw: number, r: number) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw), dx = x - cx, dz = z - cz;
  return Math.abs(dx * fx + dz * fz) < hl + r && Math.abs(dx * fz - dz * fx) < hw + r;
}
// push a circle out of a box through its nearest side
export function pushOutBox(p: { x: number; z: number }, cx: number, cz: number, yaw: number, hl0: number, hw0: number, r: number) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw), dx = p.x - cx, dz = p.z - cz;
  const lf = dx * fx + dz * fz, ls = dx * fz - dz * fx, hl = hl0 + r, hw = hw0 + r;
  if (Math.abs(lf) >= hl || Math.abs(ls) >= hw) return false;
  const pf = hl - Math.abs(lf), pw = hw - Math.abs(ls);
  if (pf < pw) { p.x += fx * pf * Math.sign(lf || 1); p.z += fz * pf * Math.sign(lf || 1); }
  else { p.x += fz * pw * Math.sign(ls || 1); p.z += -fx * pw * Math.sign(ls || 1); }
  return true;
}
