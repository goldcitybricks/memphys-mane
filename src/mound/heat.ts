// HEAT: soak enough of the city and the Bluff City Patrol comes looking. Six levels, from one patrol car up to
// roadblocks, the Splash Squad's hose vans and the Hydro Guard's tankers. Nobody gets hurt: if they catch you,
// you get written up, pay a fine and get a long talk about water conservation. Shake them by staying out of
// sight, driving through a car wash, or changing your fit.
import * as THREE from 'three';
import type { StreetNav } from './nav';
import { BOUNDS, ROADS, crossings, type Road } from './layout';
import { animateWalk, makeCar, makeOfficer, optimizeCar, type CarModel, type Rig } from './models';
import { clearReaction, poseFling, startFling, type Fling } from './reactions';
import type { Colliders } from './collide';
import { makeBastion, makeReserveHauler, makeSlateInterceptor } from './roster';

export const HEAT_MAX = 6;
// points needed for each level
const NEED = [0, 2, 7, 16, 32, 56, 90];
export const HEAT_TITLES = ['', 'BLOCK PATROL IS CURIOUS', 'BLOCK PATROL WANTS A WORD', 'PATROL BACKUP ROLLING', 'ROADBLOCKS GOING UP', 'SPLASH SQUAD DEPLOYED', 'THE HYDRO GUARD IS HERE'];

// patrol = Metro Patrol, interceptor = Slate Interceptor, squad = Shield Van, hauler = Reserve Hauler, guard = the
// Hydro Guard's tanker, bastion = the Bastion (the MEMPHYS roster names, roster.ts)
type Kind = 'patrol' | 'squad' | 'guard' | 'interceptor' | 'hauler' | 'bastion';
// down: seconds left lying on the ground (knocked over: a slap, a big splash, a car, enough of the stream)
export interface Officer { rig: Rig; x: number; z: number; yaw: number; phase: number; back: boolean; said: number; down: number; fall: number; fl?: Fling }
export interface Unit {
  kind: Kind; model: CarModel; x: number; z: number; yaw: number; v: number;
  road: Road; stuck: number; reverse: number;
  lights: THREE.MeshBasicMaterial[]; officer: Officer | null; parked: boolean; born: number; spray: number; leave: boolean;
  path: { x: number; z: number }[]; pathAt: number;
  near?: boolean;
  bumpT?: number; // when your car last knocked its speed down (a hit, not every frame of a touch)
  seeT?: number; // how long the line to you has been clear (+) or blocked (-): a pole or a corner flicking it doesn't flip the plan
  revN?: number; // times it's had to back up and try again // close enough to drive straight at you (with some give, so it doesn't flip back and forth)
}
export interface HeatHooks {
  say(who: string, line: string, x: number, z: number, ms?: number): void;
  shoot(x: number, y: number, z: number, dx: number, dy: number, dz: number, speed: number, opts: { size?: number; spread?: number; npc?: boolean }): void;
  hosed(ux: number, uz: number, k: number): void;
  sfx(name: string, vol: number, rate?: number): void;
}
export interface Suspect { x: number; z: number; inCar: boolean; v: number; yaw: number; obstacles: { x: number; z: number }[] }

// every intersection, for finding a way through the streets
interface Node { x: number; z: number; roads: Road[] }
const NODES: Node[] = [];
for (const r of ROADS) if (r.axis === 'x') for (const o of ROADS) if (o.axis === 'z' && o.c >= r.a - 1 && o.c <= r.b + 1 && r.c >= o.a - 1 && r.c <= o.b + 1) NODES.push({ x: o.c, z: r.c, roads: [r, o] });
void crossings;
// the shortest way along the streets from a spot on one road to a spot on another: the corners to drive through
export function route(fr: Road, fx: number, fz: number, tr: Road, tx: number, tz: number): { x: number; z: number }[] {
  const S: Node = { x: fr.axis === 'x' ? fx : fr.c, z: fr.axis === 'x' ? fr.c : fz, roads: [fr] };
  const G: Node = { x: tr.axis === 'x' ? tx : tr.c, z: tr.axis === 'x' ? tr.c : tz, roads: [tr] };
  const all = [...NODES, S, G], n = all.length, si = n - 2, gi = n - 1;
  const adj: [number, number][][] = all.map(() => []);
  for (const r of ROADS) {
    const on = all.map((nd, i) => [i, along(r, nd.x, nd.z)] as const).filter(([i]) => all[i].roads.includes(r)).sort((a, b) => a[1] - b[1]);
    for (let k = 1; k < on.length; k++) { const w = on[k][1] - on[k - 1][1]; adj[on[k][0]].push([on[k - 1][0], w]); adj[on[k - 1][0]].push([on[k][0], w]); }
  }
  const dist = new Array(n).fill(Infinity), prev = new Array(n).fill(-1), done = new Array(n).fill(false);
  dist[si] = 0;
  for (;;) {
    let u = -1; for (let i = 0; i < n; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || u === gi) break;
    done[u] = true;
    for (const [v, w] of adj[u]) if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; }
  }
  const out: { x: number; z: number }[] = [];
  for (let i = gi; i >= 0 && i !== si; i = prev[i]) out.unshift({ x: all[i].x, z: all[i].z });
  return out;
}
const wrap = (a: number) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const onRoad = (r: Road, t: number) => (r.axis === 'x' ? { x: t, z: r.c } : { x: r.c, z: t });
const along = (r: Road, x: number, z: number) => (r.axis === 'x' ? x : z);
export function nearestRoad(x: number, z: number) {
  let best = ROADS[0], bd = Infinity;
  for (const r of ROADS) {
    const t = Math.max(r.a, Math.min(r.b, along(r, x, z)));
    const p = onRoad(r, t); const d = Math.hypot(p.x - x, p.z - z);
    if (d < bd) { bd = d; best = r; }
  }
  return { road: best, d: bd };
}

const HALT = ['HOLD UP, MANE!', 'STOP RIGHT THERE!', 'PUT THE BLASTER DOWN!', 'YOU\'RE SOAKING THE WHOLE BLOCK!', 'WE GOT A WET ONE ON FOOT!', 'SLOW DOWN, SON!'];
const LOST = ['WHERE\'D HE GO?!', 'I LOST HIM. I LOST THE CAN.', 'DISPATCH, SUSPECT IS... GONE.', 'MY HAT! WHERE\'S MY HAT?'];
const RADIO = ['ALL UNITS: SOAKED CITIZENS REPORTED.', 'SUSPECT IS A CAN. REPEAT, A CAN.', 'HE\'S HEADED YOUR WAY.', 'CHECK THE CAR WASHES.'];

// a point `look` m further down a route from where a vehicle is now (the route's passed points are dropped). Aiming
// here follows the line of the street; aiming at each corner point in turn swung the nose across as each one came up
export function alongPath(P: { x: number; z: number }[], x: number, z: number, look: number): { x: number; z: number } | null {
  if (!P.length) return null;
  const pts = [{ x, z }, ...P];
  let best = Infinity, bi = 0, bt = 0;
  for (let i = 1; i < Math.min(pts.length - 1, 12); i++) {
    const a = pts[i], b = pts[i + 1], ex = b.x - a.x, ez = b.z - a.z, l2 = ex * ex + ez * ez || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / l2)), d = Math.hypot(a.x + ex * t - x, a.z + ez * t - z);
    if (d < best) { best = d; bi = i; bt = t; }
  }
  if (P.length === 1) return Math.hypot(P[0].x - x, P[0].z - z) > 4 ? P[0] : null;
  // drop the points already passed
  for (let k = 1; k < bi; k++) P.shift();
  let rem = look, a = P[0], b = P[1], t = bt;
  if (best > 10) return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
  for (let i = 0; i < P.length - 1; i++) {
    a = P[i]; b = P[i + 1];
    const L = Math.hypot(b.x - a.x, b.z - a.z), left = L * (1 - t);
    if (rem <= left) { const f = t + rem / (L || 1); return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f }; }
    rem -= left; t = 0;
  }
  return P[P.length - 1];
}

// a siren vehicle (a unit, a fire engine, an ambulance) and the cars around it. It brakes for one in its own lane
// ahead and eases out of one it's really touching. Measured against its own length and width: the old check was a
// circle 3.2 m around its middle, and since these drive the middle of the street it caught every car going by in
// the lanes either side, shoving the vehicle sideways and bleeding its speed a frame at a time (the jitter)
// Returns 'touch' when it's touching one, 'wait' when it's held up behind one, else null
export function giveWay(u: { x: number; z: number; yaw: number; v: number }, len: number, wid: number, cars: { x: number; z: number }[], dt: number): 'touch' | 'wait' | null {
  const fx = Math.sin(u.yaw), fz = Math.cos(u.yaw), sg = Math.sign(u.v) || 1, hl = len / 2, hw = wid / 2;
  const CL = 2.3, CW = 1.0; // a car's half length and half width
  let hit = false, wait = false;
  for (const o of cars) {
    const dx = o.x - u.x, dz = o.z - u.z;
    const a = dx * fx + dz * fz, side = dx * fz - dz * fx;
    if (Math.abs(a) > hl + 16 || Math.abs(side) > 4) continue;
    // dead ahead the way we're rolling: no faster than will stop short of it. One off to the side (pulled over for
    // the siren) is squeezed past, eased aside below, so a narrow street doesn't hold it up for good
    if (a * sg > 0 && Math.abs(side) < 1) {
      const gap = a * sg - hl - CL - 1;
      const lim = Math.max(0, gap) * 1.6;
      if (lim < 3) wait = true;
      if (Math.abs(u.v) > lim) u.v = sg * Math.max(lim, Math.abs(u.v) - 24 * dt);
    }
    // overlapping: ease apart along the shallower way out, a little each frame
    const ox = hl + CL - Math.abs(a), oz = hw + CW - Math.abs(side);
    if (ox > 0 && oz > 0) {
      hit = true;
      if (oz < ox) { const k = Math.min(oz, dt * 4) * Math.sign(side); u.x -= fz * k; u.z += fx * k; }
      else { const k = Math.min(ox, dt * 4) * Math.sign(a); u.x -= fx * k; u.z -= fz * k; }
    }
  }
  return hit ? 'touch' : wait ? 'wait' : null;
}

export class Heat {
  nav: StreetNav | null = null; // the real map's streets, when on it
  level = 0;
  pts = 0;
  units: Unit[] = [];
  // officers on foot with no car to go back to (theirs got taken): they chase until they lose you
  strays: Officer[] = [];
  strips: { x: number; z: number; hx: number; hz: number; yaw: number; mesh: THREE.Object3D; born: number }[] = [];
  unseen = 0; // seconds since a unit last had eyes on you
  spotted = false; // Metro Air has its light on you (set from main.ts each frame): seen, whatever's on the ground
  seen = false;
  caught = 0;
  private spawnT = 0;
  private blockT = 6;
  private seed = 1;
  private sayT = 0;
  constructor(private scene: THREE.Scene, private C: Colliders, private low: boolean) {}

  get cooling() { return this.level > 0 && !this.seen; }
  // how long you have to stay out of sight before a level drops
  get coolTime() { return 7 + this.level * 3; }

  add(p: number) {
    if (p <= 0) return 0;
    this.pts = Math.min(NEED[HEAT_MAX] + 20, this.pts + p);
    let lv = this.level;
    while (lv < HEAT_MAX && this.pts >= NEED[lv + 1]) lv++;
    const up = lv > this.level;
    if (up) { this.level = lv; this.unseen = 0; this.spawnT = Math.min(this.spawnT, 1.5); if (lv >= 4) this.blockT = Math.min(this.blockT, 4); }
    return up ? lv : 0;
  }
  drop(n: number) {
    this.level = Math.max(0, this.level - n);
    this.pts = NEED[this.level];
    this.unseen = 0;
    if (this.level === 0) for (const u of this.units) u.leave = true;
  }
  clear() {
    for (const u of this.units) this.dispose(u);
    for (const st of this.strips) this.scene.remove(st.mesh);
    for (const o of this.strays) this.scene.remove(o.rig.root);
    this.units = []; this.strips = []; this.strays = []; this.level = 0; this.pts = 0; this.unseen = 0; this.caught = 0;
  }
  // things for traffic to stop for and the player to bump into
  get solids() { return this.units; }

  dispose(u: Unit) {
    this.scene.remove(u.model.root);
    if (u.officer) this.scene.remove(u.officer.rig.root);
  }

  private makeUnit(kind: Kind, x: number, z: number, yaw: number, road: Road, parked = false): Unit {
    const style = kind === 'patrol' ? { body: '#f4f4f6', roof: '#1d2f66', kind: 'sedan' as const, name: 'METRO PATROL', id: 'metro-patrol' } : kind === 'squad' ? { body: '#1d2f66', roof: '#f4f4f6', kind: 'van' as const, name: 'SHIELD VAN', id: 'shield-van' } : { body: '#2a8ad4', kind: 'pickup' as const, name: 'HYDRO GUARD TANKER' };
    const special = kind === 'interceptor' ? makeSlateInterceptor() : kind === 'hauler' ? makeReserveHauler() : kind === 'bastion' ? makeBastion() : null;
    const model = special ?? optimizeCar(makeCar(style));
    const P = kind === 'interceptor' ? 1.45 : kind === 'hauler' ? 2.6 : kind === 'bastion' ? 2.38 : { sedan: 1.45, van: 2.1, pickup: 1.85 }[style.kind];
    const lam = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 });
    // a band down each side, the city's colors
    if (!special) { const band = new THREE.Mesh(new THREE.BoxGeometry(model.width + 0.03, 0.14, model.length * 0.7), lam(kind === 'patrol' ? '#1d2f66' : '#f5c542')); band.position.y = 0.72; model.root.add(band); }
    // the light bar: red and blue (amber and blue on the tankers), flashed from update()
    const bar = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.26), lam('#1a1a22')); bar.add(base);
    const lights: THREE.MeshBasicMaterial[] = [];
    for (const [sx, c] of [[-0.32, kind === 'guard' ? '#ffb020' : '#ff2a2a'], [0.32, '#2a6aff']] as const) {
      // (userData.c is its lit color: city.ts flash() needs it once Mane takes the car and runs the sirens himself)
      const m = new THREE.MeshBasicMaterial({ color: c, toneMapped: false }); m.userData.c = c;
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.22), m); l.position.set(sx, 0.09, 0); bar.add(l); lights.push(m);
    }
    bar.position.set(0, P + 0.06, kind === 'hauler' ? model.length / 2 - 1.1 : 0);
    // the unmarked car's lights hide behind the grille
    if (kind === 'interceptor') { base.visible = false; bar.scale.setScalar(0.55); bar.position.set(0, 0.72, model.length / 2 + 0.06); }
    model.root.add(bar);
    if (kind === 'squad' || kind === 'guard' || kind === 'bastion') {
      // the water cannon on the roof (and a tank in the tanker's bed)
      const cannon = new THREE.Group();
      const tur = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.22, 12), lam('#c8c8d0')); cannon.add(tur);
      const nz = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.9, 8), lam('#e0e0e8')); nz.rotation.x = Math.PI / 2 - 0.2; nz.position.set(0, 0.1, 0.4); cannon.add(nz);
      cannon.position.set(0, P + 0.16, kind === 'squad' ? -0.9 : 1.0);
      bar.position.z = kind === 'squad' ? 0.9 : 0.2;
      model.root.add(cannon);
      if (kind === 'bastion') { cannon.scale.setScalar(1.8); cannon.position.set(0, 2.5, 0.2); bar.position.set(0, P + 0.02, -1.1); }
      if (kind === 'guard') {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.1, 16), new THREE.MeshStandardMaterial({ color: '#d8dce4', metalness: 0.8, roughness: 0.25 }));
        tank.rotation.x = Math.PI / 2; tank.position.set(0, 1.45, -1.55); tank.castShadow = true; model.root.add(tank);
        cannon.position.set(0, 2.3, -1.2);
      }
    }
    model.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    model.root.position.set(x, 0, z); model.root.rotation.y = yaw; model.root.userData.tilt = [model.length, model.width];
    this.scene.add(model.root);
    const u: Unit = { kind, model, x, z, yaw, v: 0, road, stuck: 0, reverse: 0, lights, officer: null, parked, born: performance.now(), spray: 0, leave: false, path: [], pathAt: 0 };
    this.units.push(u);
    return u;
  }

  private R() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  // a unit shows up on a street 90 to 150 m away
  private spawn(s: Suspect) {
    const chasing = this.units.filter((u) => !u.parked && !u.leave).length;
    // the response grows with the heat: Metro Patrol, then Slate Interceptors, Shield Vans, and at the top the Hydro
    // Guard's tankers, a Reserve Hauler and (one at a time) the Bastion
    const has = (k: Kind) => this.units.some((u) => u.kind === k && !u.leave);
    const kind: Kind = this.level >= 6 && chasing % 3 === 0 ? (has('bastion') || this.R() > 0.4 ? 'guard' : 'bastion')
      : this.level >= 6 && chasing % 4 === 1 && !has('hauler') ? 'hauler'
      : this.level >= 5 && chasing % 2 === 0 ? 'squad'
      : this.level >= 3 && chasing % 3 === 1 ? 'interceptor' : 'patrol';
    if (this.nav) { const p = this.nav.navSpawn(s.x, s.z, 90, 160); if (p) this.makeUnit(kind, p.x, p.z, p.yaw, ROADS[0]); return; }
    for (let k = 0; k < 30; k++) {
      const road = ROADS[Math.floor(this.R() * ROADS.length)];
      const t = road.a + 15 + this.R() * (road.b - road.a - 30);
      const p = onRoad(road, t);
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      if (d < 90 || d > 160) continue;
      const toward = along(road, s.x, s.z) > t ? 1 : -1;
      const yaw = road.axis === 'x' ? (toward > 0 ? Math.PI / 2 : -Math.PI / 2) : toward > 0 ? 0 : Math.PI;
      this.makeUnit(kind, p.x, p.z, yaw, road);
      return;
    }
  }

  // a roadblock across the street you're driving down, a block or so ahead: patrol cars parked nose to tail across it
  // (a Shield Van in the middle from heat 5, a Hydro Guard tanker at 6: they hose you as you come up) and a spike strip
  // across the lanes just before it. On the real map the spot is found down the street you're on, straight on through
  // the junctions (realtraffic.ts blockAhead); on the old map along the grid street
  private roadblock(s: Suspect) {
    let spot: { x: number; z: number; dx: number; dz: number; w: number } | null = null;
    if (this.nav) {
      if (!this.nav.blockAhead) return;
      spot = this.nav.blockAhead(s.x, s.z, s.yaw, 95);
      // a winding street can bring it round to right beside you: only one well up the road ahead
      if (spot && (Math.hypot(spot.x - s.x, spot.z - s.z) < 55 || (spot.x - s.x) * Math.sin(s.yaw) + (spot.z - s.z) * Math.cos(s.yaw) < 40)) spot = null;
    } else {
      const { road, d } = nearestRoad(s.x, s.z);
      if (d > road.w / 2 + 2) return;
      const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
      const dir = road.axis === 'x' ? Math.sign(fx) : Math.sign(fz);
      if (Math.abs(road.axis === 'x' ? fx : fz) < 0.8 || !dir) return;
      const t = along(road, s.x, s.z) + dir * 85;
      if (t < road.a + 10 || t > road.b - 10) return;
      const p = onRoad(road, t);
      spot = { x: p.x, z: p.z, dx: road.axis === 'x' ? dir : 0, dz: road.axis === 'x' ? 0 : dir, w: road.w };
    }
    if (!spot) return;
    if (this.units.some((u) => u.parked && Math.hypot(u.x - spot!.x, u.z - spot!.z) < 30)) return;
    const road = nearestRoad(spot.x, spot.z).road;
    // across the street: (nx, nz). A car parked across it faces that way
    const nx = spot.dz, nz = -spot.dx, cross = Math.atan2(nx, nz);
    const n = spot.w > 13 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * (spot.w / n);
      const mid = n === 3 ? i === 1 : i === 0;
      const kind: Kind = mid && this.level >= 6 ? 'guard' : mid && this.level >= 5 ? 'squad' : 'patrol';
      this.makeUnit(kind, spot.x + nx * off, spot.z + nz * off, cross + (i % 2 ? 0.12 : -0.12), road, true);
    }
    // the spike strip, 10 m before the cars (cartoon: it lets the air out, nothing worse)
    const sx = spot.x - spot.dx * 10, sz = spot.z - spot.dz * 10, yaw = Math.atan2(spot.dx, spot.dz);
    const hx = spot.w / 2 - 0.5, hz = 0.4;
    const strip = new THREE.Group();
    // (it sits up off the ground a little: the real streets are draped over the slopes, and a strip flat at the
    // street's middle height sank under the asphalt toward one side)
    const base = new THREE.Mesh(new THREE.BoxGeometry(hx * 2, 0.1, hz * 2), new THREE.MeshStandardMaterial({ color: '#f5c542', roughness: 0.6 })); base.position.y = 0.07; strip.add(base);
    // yellow and black bands, so it reads from a car coming at it
    const band = new THREE.MeshStandardMaterial({ color: '#1a1a20', roughness: 0.6 });
    for (let f = -hx + 0.5; f < hx; f += 1.2) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.11, hz * 2 + 0.02), band); b.position.set(f, 0.075, 0); strip.add(b); }
    const spikeM = new THREE.MeshStandardMaterial({ color: '#d8d8e0', metalness: 0.9, roughness: 0.3 });
    const k = Math.round(spot.w / 0.6);
    for (let i = 0; i < k; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 4), spikeM); c.position.set((i / (k - 1) - 0.5) * (spot.w - 1.2), 0.18, 0); strip.add(c); }
    strip.position.set(sx, 0, sz); strip.rotation.y = yaw; this.scene.add(strip);
    this.strips.push({ x: sx, z: sz, hx, hz, yaw, mesh: strip, born: performance.now() });
  }
  // is (x, z) on a spike strip (pad = how far round it counts)
  onStrip(x: number, z: number, pad: number) {
    for (const st of this.strips) {
      const dx = x - st.x, dz = z - st.z, c = Math.cos(st.yaw), sn = Math.sin(st.yaw);
      if (Math.abs(dx * c - dz * sn) < st.hx + pad && Math.abs(dx * sn + dz * c) < st.hz + pad) return true;
    }
    return false;
  }

  private wantUnits() { return Math.min(this.low ? 4 : 6, this.level); }

  update(dt: number, s: Suspect, hooks: HeatHooks): 'caught' | null {
    const now = performance.now();
    const flash = Math.floor(now / 160) % 2 === 0;
    // eyes on you?
    this.seen = false;
    for (const u of this.units) {
      if (u.leave) continue;
      const d = Math.hypot(u.x - s.x, u.z - s.z);
      if (!u.officer && d < (u.parked ? 45 : 60)) this.seen = true; // an empty car sees nobody
      if (u.officer && u.officer.down <= 0 && Math.hypot(u.officer.x - s.x, u.officer.z - s.z) < 30) this.seen = true;
    }
    if (this.spotted && this.level >= 4) this.seen = true;
    if (this.level > 0) {
      this.unseen = this.seen ? 0 : this.unseen + dt;
      if (this.unseen > this.coolTime) { this.drop(1); hooks.sfx('blip', 0.4, 0.8); }
      // more units roll in as the level climbs
      this.spawnT -= dt;
      const chasing = this.units.filter((u) => !u.parked && !u.leave).length;
      if (chasing < this.wantUnits() && this.spawnT <= 0) { this.spawn(s); this.spawnT = 3.5 - this.level * 0.3; }
      if (this.level >= 4 && s.inCar && Math.abs(s.v) > 9) {
        this.blockT -= dt;
        if (this.blockT <= 0 && this.units.filter((u) => u.parked).length < 4) { this.roadblock(s); this.blockT = this.level >= 6 ? 11 : this.level >= 5 ? 14 : 19; }
      }
      this.sayT -= dt;
      if (this.sayT <= 0 && this.units.length) { this.sayT = 9 + this.R() * 6; const u = this.units[0]; hooks.say('RADIO', RADIO[Math.floor(this.R() * RADIO.length)], u.x, u.z, 2000); }
    }

    for (let i = this.strips.length - 1; i >= 0; i--) {
      const st = this.strips[i];
      if (now - st.born > 45000 || Math.hypot(st.x - s.x, st.z - s.z) > 200) { this.scene.remove(st.mesh); this.strips.splice(i, 1); }
    }
    let busted: 'caught' | null = null;
    let close = false;
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      const dx = s.x - u.x, dz = s.z - u.z, d = Math.hypot(dx, dz);
      // lights
      u.lights[0].color.set(flash ? (u.kind === 'guard' ? '#ffb020' : '#ff2a2a') : '#300808');
      u.lights[1].color.set(flash ? '#081030' : '#2a6aff');
      // gone: far away, or parked too long, or they gave up and drove off
      const age = (now - u.born) / 1000;
      if (d > 260 || (u.parked && (age > 45 || (d > 130 && age > 8))) || (u.leave && (d > 110 || age > 90))) { this.dispose(u); this.units.splice(i, 1); continue; }
      if (u.leave && u.officer) u.officer.back = true;
      if (!u.parked) this.drive(u, s, d, dt);
      u.model.root.position.set(u.x, 0, u.z); u.model.root.rotation.y = u.yaw;
      for (const w of u.model.wheels) w.rotation.x += (u.v * dt) / 0.38;
      if (u.leave) continue;

      // on foot near a unit: an officer hops out and gives chase
      if (!s.inCar && (d < 22 || (d < 32 && Math.abs(u.v) < 1.5)) && !u.officer && !u.parked && Math.abs(u.v) < 4) {
        u.officer = this.officerAt(u);
      }
      const o = u.officer;
      if (o) {
        if (s.inCar || d > 45) o.back = true;
        const r = this.stepOfficer(o, s, dt, hooks, u, now);
        if (r === 'gone') { this.scene.remove(o.rig.root); u.officer = null; }
        else if (r === 'close') close = true;
      }
      // boxed in: you're stopped with a unit right on you
      if (s.inCar && Math.abs(s.v) < 1.6 && d < 6) close = true;

      // the hose vans and tankers spray you down when they're close
      if ((u.kind === 'squad' || u.kind === 'guard' || u.kind === 'bastion') && d < 24 && d > 3) {
        u.spray -= dt;
        const k = u.kind === 'bastion' ? 1.9 : u.kind === 'guard' ? 1.6 : 1;
        const nx = dx / d, nz = dz / d;
        const y0 = u.kind === 'bastion' ? 2.7 : u.kind === 'guard' ? 2.6 : 2.4;
        if (u.spray <= 0) {
          u.spray = 0.04;
          // aimed to land on him (the drop worked out), not over his head
          const sp = 24 + d * 0.2, up = (1.0 - y0) / d + 4.9 * d / (sp * sp);
          hooks.shoot(u.x + nx * 1.2, y0, u.z + nz * 1.2, nx, up, nz, sp, { size: 0.055 * k, spread: 0.06, npc: true });
          if (this.R() < 0.06) hooks.sfx('spray', 0.25, 0.8);
        }
        hooks.hosed(u.x, u.z, k * dt * Math.max(0, 1 - d / 24));
      }
    }
    for (let i = this.strays.length - 1; i >= 0; i--) {
      const o = this.strays[i];
      if (Math.hypot(o.x - s.x, o.z - s.z) > 70 || this.level === 0) o.back = true;
      const r = this.stepOfficer(o, s, dt, hooks, null, now);
      if (r === 'gone') { this.scene.remove(o.rig.root); this.strays.splice(i, 1); }
      else if (r === 'close') close = true;
      if (!o.back && o.down <= 0 && Math.hypot(o.x - s.x, o.z - s.z) < 30) this.seen = true;
    }
    if (close) { this.caught += dt; if (this.caught > (s.inCar ? 2.4 : 2.2)) busted = 'caught'; }
    else this.caught = Math.max(0, this.caught - dt * 2);
    if (this.level === 0) this.caught = 0;
    return busted;
  }

  // a patrol officer stepping out of a unit's driver door
  private officerAt(u: { x: number; z: number; yaw: number }): Officer {
    const rig = makeOfficer(Math.floor(this.R() * 9999));
    const ox = u.x + Math.cos(u.yaw) * 1.4, oz = u.z - Math.sin(u.yaw) * 1.4;
    rig.root.position.set(ox, 0, oz); this.scene.add(rig.root);
    return { rig, x: ox, z: oz, yaw: u.yaw, phase: 0, back: false, said: 0, down: 0, fall: 0 };
  }
  // knock an officer flat for a few seconds: whatever grip they had on you is gone
  knock(o: Officer, fromX: number, fromZ: number, secs: number) {
    if (o.down <= 0) o.fall = Math.atan2(o.x - fromX, o.z - fromZ);
    o.down = Math.max(o.down, secs);
    this.caught = 0;
  }
  // run down by Mane's ride (velocity vx, vz): thrown for real (reactions.ts startFling), down until they're back up
  fling(o: Officer, cx: number, cz: number, vx: number, vz: number) {
    clearReaction(o.rig);
    o.fl = startFling(o.x, o.z, cx, cz, vx, vz, 2.2);
    o.down = o.fl.dur; this.caught = 0;
  }
  // every officer out on foot, with or without a car
  get officers(): Officer[] { const out: Officer[] = []; for (const u of this.units) if (u.officer) out.push(u.officer); return out.concat(this.strays); }
  // you took a unit: it's yours now (heat.ts stops driving it). Whoever was in it is out on foot and mad about it
  steal(u: Unit): Officer {
    this.units.splice(this.units.indexOf(u), 1);
    let o = u.officer;
    if (!o) { o = this.officerAt(u); this.knock(o, u.x, u.z, 1.6); }
    u.officer = null; o.back = false;
    this.strays.push(o);
    return o;
  }
  // a whole level, right now (taking a cruiser)
  bump() {
    if (this.level >= HEAT_MAX) { this.pts = NEED[HEAT_MAX] + 20; this.unseen = 0; return 0; }
    return this.add(Math.max(0.01, NEED[this.level + 1] - this.pts + 0.01));
  }
  // one officer on foot: after you, or back to their car (or gone, with no car), or flat on the ground
  private stepOfficer(o: Officer, s: Suspect, dt: number, hooks: HeatHooks, u: Unit | null, now: number): 'close' | 'gone' | null {
    const r = o.rig.root;
    if (o.down > 0) {
      o.down -= dt;
      if (o.fl) {
        o.fl.t += dt; o.fl.dur = Math.max(o.fl.dur, o.fl.t + o.down); // (knocked again on the ground: stays down longer)
        r.rotation.set(0, poseFling(o.rig, o.fl, o, dt), 0); r.position.x = o.x; r.position.z = o.z;
        if (o.down <= 0) { o.fl = undefined; clearReaction(o.rig); }
        return null;
      }
      // flat on their back, then up again; by the time they're up, if you're long gone they give it up
      const k = Math.min(1, (o.down) / 0.5);
      r.rotation.set(0, o.fall, 0); o.rig.body.rotation.x = (-Math.PI / 2) * k; o.rig.body.position.y = 0.18 * k;
      r.position.set(o.x, 0, o.z);
      if (o.down <= 0) { o.rig.body.rotation.x = 0; o.rig.body.position.y = 0; if (Math.hypot(s.x - o.x, s.z - o.z) > 28) { o.back = true; hooks.say('OFFICER', LOST[Math.floor(this.R() * LOST.length)], o.x, o.z, 1800); } }
      return null;
    }
    const home = u && !u.leave ? u : null;
    const tx = o.back ? (home ? home.x : o.x + (o.x - s.x)) : s.x, tz = o.back ? (home ? home.z : o.z + (o.z - s.z)) : s.z;
    const ddx = tx - o.x, ddz = tz - o.z, dd = Math.hypot(ddx, ddz);
    const sp = o.back ? 5 : 6.6 + this.level * 0.15;
    // soaked hard enough, an officer is busy wiping their face for a moment: you can fight back and get away
    const dazed = (r.userData.dazedUntil ?? 0) > now;
    if (dazed) { r.rotation.z = Math.sin(now / 60) * 0.08; animateWalk(o.rig, o.phase, 0, 0.04); r.position.set(o.x, 0, o.z); return null; }
    r.rotation.z = 0;
    if (dd > 0.9) { o.x += (ddx / dd) * sp * dt; o.z += (ddz / dd) * sp * dt; o.yaw = Math.atan2(ddx, ddz); o.phase += dt * sp * 1.9; }
    this.C.resolve(o, 0.4);
    animateWalk(o.rig, o.phase, dd > 0.9 ? 1.3 : 0, 0.04);
    r.position.set(o.x, 0, o.z); r.rotation.y = o.yaw;
    if (o.back) {
      if (home ? dd < 2 : Math.hypot(o.x - s.x, o.z - s.z) > 80) return 'gone';
      return null;
    }
    if (now > o.said) { o.said = now + 5000 + this.R() * 3000; hooks.say('OFFICER', HALT[Math.floor(this.R() * HALT.length)], o.x, o.z, 1800); }
    return !s.inCar && Math.hypot(s.x - o.x, s.z - o.z) < 1.25 ? 'close' : null;
  }

  // a point `look` m along the unit's path past the nearest point on it (dropping what's behind); off the road it
  // heads for the nearest point on the path first
  // drive a unit after you: along the streets when you're far, straight at you when you're close
  private drive(u: Unit, s: Suspect, d: number, dt: number) {
    let hit = false;
    const top = u.kind === 'bastion' ? 13 : u.kind === 'hauler' ? 19 : u.kind === 'interceptor' ? 31 : u.kind === 'guard' ? 27 : u.kind === 'squad' ? 24 : 20 + Math.min(4, this.level) * 2.5;
    let tx = s.x, tz = s.z;
    if (u.leave) { tx = u.x + (u.x - s.x) * 4; tz = u.z + (u.z - s.z) * 4; }
    let want = 1;
    // straight at you once they're close, back to the streets once you've pulled away: two thresholds, so a unit
    // sitting right at the line doesn't swap targets every frame (that was the back-and-forth shudder)
    // and only with a clear run at you: with a building in between they keep to the streets, instead of nosing
    // into the wall, backing up and trying again (that was the other back-and-forth)
    // (the line of sight is held for a beat before the plan changes: a car or a corner flicking it on and off every
    // other frame swung the unit between the street and straight at you, the side-to-side shimmy in a chase)
    const clear = d < 40 && this.C.ray(u.x, 1, u.z, s.x, 1, s.z, 0.6) >= 1;
    u.seeT = clear ? Math.max(0, u.seeT ?? 0) + dt : Math.min(0, u.seeT ?? 0) - dt;
    u.near = !u.leave && d < (u.near ? 38 : 28) && (u.near ? (u.seeT ?? 0) > -0.6 : (u.seeT ?? 0) > 0.3);
    if (!u.near) {
      // follow the streets: work out the corners to go through every so often, then drive corner to corner
      const now = performance.now();
      if (now > u.pathAt || !u.path.length) {
        u.pathAt = now + 800;
        if (this.nav) u.path = this.nav.path(u.x, u.z, tx, tz, Math.abs(u.v) > 2 && u.reverse <= 0 ? u.yaw : undefined);
        else {
          const fr = nearestRoad(u.x, u.z).road, tr = nearestRoad(tx, tz).road;
          u.road = fr;
          u.path = route(fr, u.x, u.z, tr, tx, tz);
        }
      }
      // follow the line of the street, not corner to corner: find where we are along the path and aim a little way
      // further down it (further the faster we go). Aiming at each corner point in turn swung the nose across as each
      // one came up (and at one behind a building, into the wall over and over)
      const pt = alongPath(u.path, u.x, u.z, 7 + Math.abs(u.v) * 0.45);
      if (pt) { tx = pt.x; tz = pt.z; }
    } else if (!s.inCar) {
      // close to you on foot: ease down and pull up so the officer can get out
      want = Math.min(0.4, Math.max(0, (d - 14) / 6) * 0.4);
    } else {
      // on your bumper: ease off and box you in instead of ramming into you over and over. It eases all the way down
      // (a floor of 15% kept it creeping into your car: your bumper stopped it dead, it pulled up again, stopped dead,
      // the pulsing in a chase)
      want = Math.min(1, Math.max(0, (d - 5.5) / 6));
    }
    // another unit right ahead going the same way: fall in behind it instead of driving into it and getting
    // shoved back every frame (a shudder in place)
    const hx = Math.sin(u.yaw), hz = Math.cos(u.yaw);
    for (const o of this.units) {
      if (o === u) continue;
      const ax = o.x - u.x, az = o.z - u.z, ahead = ax * hx + az * hz;
      if (ahead > 0 && ahead < 10 && Math.abs(ax * hz - az * hx) < 2.6) want = Math.min(want, Math.max(0, (ahead - 4.5) / 5.5));
    }
    const desired = Math.atan2(tx - u.x, tz - u.z);
    let diff = wrap(desired - u.yaw);
    if (u.reverse > 0) {
      u.reverse -= dt;
      u.v += (-7 - u.v) * Math.min(1, dt * 4);
      u.yaw -= Math.sign(diff || 1) * 1.2 * dt;
    } else {
      const sharp = Math.abs(diff);
      // slow for a turn by how sharp it is (smoothly, not in steps)
      const target = top * want * (1 - Math.min(0.7, Math.max(0, (sharp - 0.4) / 1.1) * 0.7));
      u.v += Math.sign(target - u.v) * Math.min(Math.abs(target - u.v), (target > u.v ? 11 : 20) * dt);
      // the wheel turns at a rate, and eases off as it lines up instead of snapping across the line
      const rate = 2.4 * Math.min(1, 0.35 + Math.abs(u.v) / 8);
      u.yaw += Math.max(-rate * dt, Math.min(rate * dt, diff * Math.min(1, dt * 6)));
    }
    const ox = u.x, oz = u.z;
    u.x += Math.sin(u.yaw) * u.v * dt; u.z += Math.cos(u.yaw) * u.v * dt;
    const fx = Math.sin(u.yaw), fz = Math.cos(u.yaw), half = u.model.length / 2 - 0.95;
    for (const sgn of [half, -half]) {
      const p = { x: u.x + fx * sgn, z: u.z + fz * sgn };
      const r = this.C.resolve(p, 1.05);
      if (r.hit) { u.x += p.x - (u.x + fx * sgn); u.z += p.z - (u.z + fz * sgn); hit = true; }
    }
    // keep apart from each other
    for (const o of this.units) {
      if (o === u) continue;
      const ddx = u.x - o.x, ddz = u.z - o.z, dd = Math.hypot(ddx, ddz);
      if (dd < 3.6 && dd > 0.01) {
        u.x += (ddx / dd) * (3.6 - dd) * 0.5; u.z += (ddz / dd) * (3.6 - dd) * 0.5;
        if ((ddx * fx + ddz * fz) * Math.sign(u.v || 1) < 0) u.v *= Math.exp(-dt * 10); // pushed back: it gives way
      }
    }
    // and out of the traffic: a car in our lane ahead is braked for, not driven into; one that's touching is eased off
    // your car counts as traffic too: braked for dead ahead, eased off when touching, never driven into
    const way = giveWay(u, u.model.length, u.model.width, s.inCar ? [...s.obstacles, { x: s.x, z: s.z }] : s.obstacles, dt);
    if (way === 'touch') hit = true;
    u.x = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, u.x)); u.z = Math.max(BOUNDS.z0, Math.min(BOUNDS.z1, u.z));
    if (hit) u.v *= Math.exp(-dt * 10); // contact bleeds speed off over time, not 40% a frame (a stop-go stutter)
    const moved = Math.hypot(u.x - ox, u.z - oz) / Math.max(dt, 1e-3);
    // stuck close to you on foot: just stop there (the officer gets out) rather than shuffle back and forth
    if (u.reverse <= 0 && want > 0.2 && moved < 1.2 && !s.inCar && d < 32) { u.v *= Math.exp(-dt * 8); u.stuck = 0; }
    else if (u.reverse <= 0 && want > 0.2 && moved < 1.2) {
      // held up behind a car that's pulling over for the siren: wait for it (backing up and pulling forward again
      // behind traffic was a back-and-forth), unless it's been a good while
      u.stuck += way === 'wait' ? dt * 0.25 : dt;
      if (u.stuck > 1.3) {
        u.reverse = 1.1; u.stuck = 0; u.revN = (u.revN ?? 0) + 1; u.pathAt = 0; // and work out a new way from where it ends up
        // wedged for good somewhere out of sight: it gives up (another one rolls in) instead of rocking there
        if (u.revN >= 3 && d > 60) u.leave = true;
      }
    } else if (u.near) u.revN = 0;
    else u.stuck = Math.max(0, u.stuck - dt);
  }
}
