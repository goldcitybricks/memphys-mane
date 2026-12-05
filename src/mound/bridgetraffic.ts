// Traffic on the I-40 bridge: 18-wheelers, box trucks, vans and cars running both ways. With Arkansas closed, every
// lane loops: west up the bridge, round through the crossover in the median short of the work zone, back east on the
// other side, and round again at the Memphis foot of the ramp. Trucks keep right, everyone keeps their distance and
// stops for you if you're in the way. Also the work zone's cones, which go flying when you drive through them.
import * as THREE from 'three';
import { DX, DZ, PW, QX, QZ, STOP, TURN, deckY, toSU } from './bridge';
import { makeVehicle } from './vehicles';
import type { CarModel } from './models';

const S0 = 40; // the east turnaround, at the foot of the ramp
// a lane loop at half-width L: one point along it (d meters from the start) as s, u
function loopAt(L: number, d: number): [number, number] {
  const run = TURN - S0, arc = Math.PI * L, tot = 2 * run + 2 * arc;
  d = ((d % tot) + tot) % tot;
  if (d < run) return [S0 + d, L]; // westbound (north side)
  d -= run;
  if (d < arc) { const a = d / L; return [TURN + L * Math.sin(a), L * Math.cos(a)]; }
  d -= arc;
  if (d < run) return [TURN - d, -L]; // eastbound
  d -= run;
  const a = d / L; return [S0 - L * Math.sin(a), -L * Math.cos(a)];
}
const loopLen = (L: number) => 2 * (TURN - S0) + 2 * Math.PI * L;

// one rigid piece of a vehicle (a car, a tractor, a trailer): where it is and its half length and width
interface Body { x: number; z: number; y: number; yaw: number; hl: number; hw: number }
interface Veh {
  L: number; d: number; v: number; max: number; len: number;
  nose: number; rear: number; // how far its front bumper is ahead of d, and its tail behind it (a semi's trailer runs well past its axles)
  model?: CarModel; liv?: Livery; // a car or a box truck (a ride as it is), or an 18-wheeler's livery
  parts: { o: THREE.Object3D; back: number; front: number; hl: number; hw: number }[]; // each piece spans path d-back .. d+front
  bodies: Body[];
}

// ---------- an 18-wheeler: a long-nose tractor and a 53-foot trailer, built here (original livery)
const lam = (c: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, ...o });
export interface Livery { cab: string; box: string; band: string; word: string; reefer?: boolean; can?: boolean }
export const LIVERIES: Livery[] = [
  { cab: '#b8202a', box: '#f2f2ee', band: '#b8202a', word: 'DELTA FREIGHT' },
  { cab: '#1c3f7a', box: '#e8e8e4', band: '#1c3f7a', word: 'BLUFF CITY LINES' },
  { cab: '#f2f2ee', box: '#f2f2ee', band: '#2a8a4a', word: 'RIVERLINE' },
  { cab: '#2a2a30', box: '#c8ccd0', band: '#e07030', word: 'MIDSOUTH HAUL' },
  { cab: '#e8b41c', box: '#f2f2ee', band: '#141418', word: 'BIG RIVER TRUCKING' },
];
const tireG = new THREE.CylinderGeometry(0.52, 0.52, 0.32, 14).rotateZ(Math.PI / 2), tireM = lam('#18181a', { roughness: 0.9 });
const hubM = lam('#c8ccd0', { metalness: 0.7, roughness: 0.3 }), hubG = new THREE.CylinderGeometry(0.24, 0.24, 0.34, 10).rotateZ(Math.PI / 2);
/** one of the rig's tires (for spinning them) */
export const isTire = (o: THREE.Object3D) => (o as THREE.Mesh).geometry === tireG;
function axle(g: THREE.Group, z: number, dual: boolean) {
  for (const sd of [-1, 1]) for (const k of dual ? [0, 1] : [0]) {
    const t = new THREE.Mesh(tireG, tireM); t.position.set(sd * (1.05 - k * 0.34), 0.52, z); g.add(t);
    if (k === 0) { const h = new THREE.Mesh(hubG, hubM); h.position.x = sd * 0.01; t.add(h); }
  }
}
const texCache = new Map<string, THREE.CanvasTexture>();
function trailerTex(word: string, band: string, box: string, can = false) {
  const key = `${word}|${band}|${box}|${can}`, hit = texCache.get(key); if (hit) return hit;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d')!;
  g.fillStyle = box; g.fillRect(0, 0, 1024, 128);
  g.fillStyle = band; g.fillRect(0, 98, 1024, 16);
  g.font = '900 64px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(word, 512, 52, 960);
  if (can) for (let x = 0; x < 1024; x += 10) { g.fillStyle = x % 20 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.16)'; g.fillRect(x, 0, 5, 128); } // a shipping container's corrugation
  else { g.fillStyle = 'rgba(0,0,0,0.08)'; for (let x = 0; x < 1024; x += 20) g.fillRect(x, 0, 2, 128); } // the box's ribs
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache.set(key, t); return t;
}
// the tractor: origin at the fifth wheel, nose toward +z. The cab sits CAB m ahead of the hitch, clear of the trailer's
// nose (a trailer's front runs a meter past its kingpin): it used to sit right on the hitch, so every trailer's front end
// was buried in its own tractor's sleeper, and swung through the cab in the turns
export const CAB = 2.0, NOSE = 5.75 + CAB;
export function makeTractor(cab: string, lit: THREE.MeshStandardMaterial[]) {
  const g = new THREE.Group(), cm = lam(cab, { metalness: 0.3, roughness: 0.35 }), dk = lam('#1a1a1e', { roughness: 0.8 }), chrome = lam('#e0e0e8', { metalness: 1, roughness: 0.2 });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z + CAB); b.castShadow = true; g.add(b); return b; };
  box(1.0, 0.25, 7.0 + CAB, 0, 0.95, 1.6 - CAB / 2, dk); // the frame, back to the drive axles
  box(2.45, 1.25, 2.1, 0, 1.75, 4.55, cm); // the hood
  box(2.5, 2.2, 2.3, 0, 2.55, 2.45, cm); // the cab
  box(2.5, 2.5, 1.6, 0, 2.7, 0.65, cm); // the sleeper
  box(2.3, 0.85, 0.12, 0, 3.05, 3.6, lam('#1c2a36', { metalness: 0.6, roughness: 0.15 })); // the windshield
  box(2.1, 0.95, 0.1, 0, 1.75, 5.62, chrome); // the grille
  box(2.6, 0.35, 0.3, 0, 0.85, 5.7, chrome); // the bumper
  for (const sd of [-1, 1]) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.6, 8), chrome); st.position.set(sd * 1.22, 3.6, 1.45 + CAB); g.add(st); // the stacks
    box(0.5, 0.5, 1.3, sd * 1.05, 1.0, 2.2, chrome); // the fuel tanks
    const hl = lam('#fff8e0', { emissive: '#fff4d0', emissiveIntensity: 0 }); lit.push(hl); box(0.42, 0.22, 0.06, sd * 0.95, 1.55, 5.62, hl).userData.head = true;
  }
  box(2.2, 0.12, 0.25, 0, 3.92, 2.3, lam('#ffb020', { emissive: '#ffb020', emissiveIntensity: 0.4 })); // the cab marker lights
  axle(g, 4.3 + CAB, false); axle(g, 0.4, true); axle(g, -0.95, true); // the drive axles stay under the hitch
  return g;
}
// the trailer: origin at the kingpin, running back toward -z
export function makeTrailer(L: Livery, lit: THREE.MeshStandardMaterial[]) {
  const g = new THREE.Group(), side = lam(L.box), word = new THREE.MeshStandardMaterial({ map: trailerTex(L.word, L.band, L.box, L.can), roughness: L.can ? 0.75 : 0.55 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.0, 16.0), [word, word, side, side, side, side]); b.position.set(0, 2.75, -7.0); b.castShadow = true; g.add(b);
  if (L.reefer) { const u = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.4, 0.55), lam('#d8dade', { roughness: 0.6 })); u.position.set(0, 3.2, 1.25); g.add(u); } // the reefer's cooling unit, up on the nose
  if (L.can) { const r = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.14, 16.02), lam('#2a2a30')); r.position.set(0, 4.2, -7.0); g.add(r); } // the container's top rails
  const rail = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.3, 15.6), lam('#2a2a30')); rail.position.set(0, 1.1, -7.0); g.add(rail);
  axle(g, -12.6, true); axle(g, -13.9, true);
  const tl = lam('#ff2a20', { emissive: '#ff2a20', emissiveIntensity: 0.2 }); lit.push(tl);
  for (const sd of [-1, 1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.06), tl); t.position.set(sd * 1.0, 1.25, -15.03); g.add(t); }
  g.userData.tail = tl;
  return g;
}
// an 18-wheeler pulled off the bridge to drive: tractor and trailer bolted straight into one ride, centered (the nose
// sits NOSE m ahead of the hitch, the trailer's tail 15 m behind it). Only the steer axle and the trailer's tires go
// in the wheel list: the ride code steers every wheel ahead of the middle
export const TAIL = 15.05, RIG_MID = (TAIL - NOSE) / 2, RIG_L = NOSE + TAIL;
/** where the cab door is on a semi taken off the bridge (from the middle of the rig) */
export const SEMI_DOOR_Z = RIG_MID + 2.45 + CAB + 0.9;
export function rigModel(tr: THREE.Object3D, tl: THREE.Object3D, L: Livery): CarModel {
  const root = new THREE.Group(), wheels: THREE.Object3D[] = [], front: THREE.Object3D[] = [];
  const brake = tl.userData.tail as THREE.MeshStandardMaterial;
  for (const g of [tr, tl]) for (const c of [...g.children]) {
    c.position.z += RIG_MID; root.add(c);
    const m = c as THREE.Mesh;
    if (m.geometry === tireG && (c.position.z > RIG_MID + 3 || c.position.z < 0)) wheels.push(c);
    if (c.userData.head) front.push(c);
  }
  wheels.sort((a, b) => b.position.z - a.position.z); // the front ones first
  root.userData.seat = 2.3; root.userData.doorZ = RIG_MID + 2.45 + CAB; // the cab, up front
  return { root, wheels, front, brake, length: RIG_L, width: 2.6, style: { kind: 'truck', body: L.cab, name: `18-WHEELER · ${L.word}` }, top: 22, accel: 4.2 };
}

const CONE_N = 28;
export interface BridgeRide { semi: boolean; d: number }
export interface BridgeTraffic {
  root: THREE.Group;
  /** one frame: drive the loop. `who` is the player's ride or Mane up on the deck (null when off the bridge); `stop`:
   * the traffic stops short for it (your ride, or Mane down on the deck). Mane on his feet gets no such courtesy */
  step(dt: number, who: { x: number; z: number; y: number; stop: boolean } | null, parked?: { x: number; z: number; y: number; yaw: number; hl: number; hw: number }[]): void;
  /** the nearest truck or car with its side within `reach` of (x, z) at deck height y */
  near(x: number, z: number, y: number, reach: number): BridgeRide | null;
  /** pull that one out of the traffic to drive: its model (now loose, for the scene), where it sits and the deck height */
  take(r: BridgeRide): { model: CarModel; x: number; z: number; yaw: number; y: number };
  /** a truck or car rolling at speed into a circle at (x, z), deck height y: its velocity, or null */
  strike(x: number, z: number, r: number, y: number): { vx: number; vz: number; sp: number } | null;
  /** push a circle (at deck height y) out of the bridge traffic; returns the push normal, or null */
  push(p: { x: number; z: number }, r: number, y: number): { nx: number; nz: number } | null;
  /** something moving through the work zone at (x, z), speed (vx, vz): any cone it touches goes flying. Returns how many */
  kick(x: number, z: number, r: number, vx: number, vz: number, y: number): number;
  setNight(n: number): void;
  /** for testing: every vehicle's bodies, and whether it's a semi */
  bodies(): { semi: boolean; L: number; v: number; bodies: { x: number; z: number; y: number; yaw: number; hl: number; hw: number }[] }[];
}

// how far a spot is from the sides of a body (0 inside it)
function boxGap(b: Body, x: number, z: number) {
  const dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz > (b.hl + 8) ** 2) return Infinity;
  const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), a = dx * fx + dz * fz, c = dx * fz - dz * fx;
  return Math.hypot(Math.max(0, Math.abs(a) - b.hl), Math.max(0, Math.abs(c) - b.hw));
}
export function buildBridgeTraffic(lowSpec: boolean): BridgeTraffic {
  const root = new THREE.Group(); root.userData.abs = true;
  const lit: THREE.MeshStandardMaterial[] = [];
  const vs: Veh[] = [];
  // the mix: trucks in the outside (right) lanes, box trucks and vans in the middle, cars in the inside lanes
  const LANES = [10.2, 6.6, 3.0];
  const plan: [number, string, number][] = lowSpec
    ? [[10.2, 'semi', 5], [6.6, 'box', 4], [3.0, 'car', 5]]
    : [[10.2, 'semi', 9], [6.6, 'box', 8], [3.0, 'car', 10]];
  void LANES;
  let li = 0, ci = 0, bi = 0;
  const CARS = ['sedan', 'suv', 'coupe', 'pickup', 'boxy', 'sedan', 'suv'] as const, CARC = ['#6a6a72', '#1a1a22', '#b8b8c0', '#8e2430', '#2e4a6e', '#d8d8dc', '#22365c'];
  for (const [L, kind, n] of plan) {
    const tot = loopLen(L);
    for (let k = 0; k < n; k++) {
      const d = (tot * (k + Math.random() * 0.4)) / n;
      if (kind === 'semi') {
        const liv = LIVERIES[li++ % LIVERIES.length];
        const tr = makeTractor(liv.cab, lit), tl = makeTrailer(liv, lit);
        root.add(tr, tl);
        vs.push({ L, d, v: 18, max: 20 + Math.random() * 2, len: NOSE + TAIL, nose: NOSE, rear: TAIL, liv, bodies: [], parts: [
          { o: tr, back: 1.2, front: NOSE, hl: (NOSE + 1.5) / 2, hw: 1.3 }, // the tractor: rear axle behind the hitch, nose ahead
          { o: tl, back: 13.2, front: 0, hl: 8.0, hw: 1.35 }, // the trailer: the hitch, back to its axles
        ] });
      } else if (kind === 'box') {
        const st = bi++ % 2 === 0
          ? { kind: 'truck' as const, body: ['#e8e8ee', '#f2e6b8', '#d8f0ff'][bi % 3], roof: ['#2a5bb8', '#8a4a2a', '#5ce1ff'][bi % 3] }
          : { kind: 'van' as const, body: ['#e8e8ee', '#d8d8dc', '#2a2a30'][bi % 3] };
        const m = makeVehicle(st); root.add(m.root);
        vs.push({ L, d, v: 20, max: 22 + Math.random() * 2, len: m.length, nose: m.length / 2, rear: m.length / 2, model: m, bodies: [], parts: [{ o: m.root, back: m.length / 2, front: m.length / 2, hl: m.length / 2, hw: m.width / 2 }] });
      } else {
        const m = makeVehicle({ kind: CARS[ci % CARS.length], body: CARC[ci++ % CARC.length] }); root.add(m.root);
        vs.push({ L, d, v: 24, max: 25 + Math.random() * 4, len: m.length, nose: m.length / 2, rear: m.length / 2, model: m, bodies: [], parts: [{ o: m.root, back: m.length / 2, front: m.length / 2, hl: m.length / 2, hw: m.width / 2 }] });
      }
    }
  }
  const at = (L: number, d: number) => { const [s, u] = loopAt(L, d); const [x, z] = PW(s, u); return [x, deckY(s), z]; };
  // place every piece from its two path points (rear, front): a trailer swings in behind its tractor through the turns
  const place = (v: Veh) => {
    v.bodies.length = 0;
    for (const p of v.parts) {
      const a = at(v.L, v.d - p.back), b = at(v.L, v.d + p.front);
      const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]), h = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      const pitch = -Math.atan2(b[1] - a[1], h);
      // the piece's origin: the center for a plain car, the hitch for the tractor and the trailer
      const o = p.back === p.front ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] : p.front === 0 ? b : at(v.L, v.d);
      p.o.position.set(o[0], o[1], o[2]); p.o.rotation.set(pitch, yaw, 0, 'YXZ');
      const mid = (p.front - p.back) / 2; // the piece's middle, along the path from the origin
      v.bodies.push({ x: o[0] + Math.sin(yaw) * (p.back === p.front ? 0 : mid), z: o[2] + Math.cos(yaw) * (p.back === p.front ? 0 : mid), y: o[1], yaw, hl: p.hl, hw: p.hw });
    }
  };
  vs.forEach(place);

  // ---------- the cones: tapering the lanes in toward the barricades, each one free to go flying
  const coneM = new THREE.MeshStandardMaterial({ color: '#f26a18', roughness: 0.6 });
  const cg = new THREE.ConeGeometry(0.28, 0.8, 10); cg.translate(0, 0.4, 0);
  { const band = new THREE.CylinderGeometry(0.17, 0.21, 0.12, 10); band.translate(0, 0.5, 0); void band; }
  const cones: { x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; rz: number; sx: number; sz: number; live: boolean; rest: boolean }[] = [];
  for (const sd of [-1, 1]) for (let k = 0; k < CONE_N / 2; k++) {
    const s = STOP - 8 - k * 6, [x, z] = PW(s, sd * (1.8 + k * 0.7));
    cones.push({ x, y: deckY(s), z, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, sx: 0, sz: 0, live: false, rest: true });
  }
  const ci2 = new THREE.InstancedMesh(cg, coneM, cones.length), mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3();
  const drawCone = (i: number) => { const c = cones[i]; e.set(c.rx, 0, c.rz); q.setFromEuler(e); mx.compose(pos.set(c.x, c.y, c.z), q, one); ci2.setMatrixAt(i, mx); };
  cones.forEach((_, i) => drawCone(i)); ci2.frustumCulled = false; root.add(ci2);
  let flying = 0;

  return {
    root,
    step(dt, who, parked = []) {
      dt = Math.min(dt, 0.1);
      // keep your distance: each lane in order, the one behind slows for the one ahead (bumper to tail)
      const blocks = (v: Veh, w: Veh, pad = 0.5) => {
        // anything of w's in the road just ahead of v's nose, whatever lane it's in: through the turnarounds a semi's
        // trailer cuts in across the inside lanes, and the box trucks and cars there have to wait for it to clear
        const b = v.bodies[0], fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
        let best = Infinity;
        for (const o of w.bodies) {
          if (Math.abs(o.y - b.y) > 3) continue;
          const ox = Math.sin(o.yaw), oz = Math.cos(o.yaw);
          for (let k = -1; k <= 1; k++) { // three points down the middle of that body, each a circle as wide as it is
            const ex = o.x + ox * k * Math.max(0, o.hl - o.hw), ez = o.z + oz * k * Math.max(0, o.hl - o.hw);
            const dx = ex - b.x, dz = ez - b.z, ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
            if (ahead > -b.hl && ahead < b.hl + 14 && side < b.hw + o.hw + pad) best = Math.min(best, ahead - b.hl - o.hw);
          }
        }
        return best;
      };
      for (const v of vs) {
        let gap = Infinity;
        const tot = loopLen(v.L);
        for (const w of vs) if (w !== v && w.L === v.L) { const g = (((w.d - v.d) % tot) + tot) % tot - (w.rear + v.nose); if (g < gap) gap = g; }
        let want = v.max;
        if (gap < 30) want = Math.min(want, Math.max(0, (gap - 3) * 0.9));
        // the other lanes, near the turnarounds (where the loops come close): yield to whatever is across the nose. Two
        // that see each other: the one further round the turn goes first, so they never both sit and wait
        const [sv] = loopAt(v.L, v.d);
        if (sv > TURN - 40 || sv < S0 + 40) for (const w of vs) {
          if (w === v || w.L === v.L) continue;
          // a semi's trailer swings in wide: give it a lane's width of room
          const g = blocks(v, w, w.liv && !v.liv ? 1.6 : 0.5); if (g > 12) continue;
          if (blocks(w, v) <= 12 && v.L > w.L) continue; // both: the outside lane (the semis) has the right of way
          want = Math.min(want, Math.max(0, (g - 1) * 1.2));
        }
        // you, in the way: it stops short (and leans on the horn in spirit)
        if (who && who.stop) {
          const b = v.bodies[0], fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), dx = who.x - b.x, dz = who.z - b.z;
          const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
          if (Math.abs(who.y - b.y) < 3 && ahead > 0 && ahead < b.hl + 16 && side < b.hw + 1.6) want = Math.min(want, Math.max(0, (ahead - b.hl - 3) * 0.8));
        }
        // a ride left standing on the deck (one you took out of this traffic, or just got out of): it waits behind it
        for (const o of parked) {
          const b = v.bodies[0], fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), dx = o.x - b.x, dz = o.z - b.z;
          if (Math.abs(o.y - b.y) > 3 || dx * dx + dz * dz > 50 * 50) continue;
          const ca = Math.abs(Math.sin(o.yaw) * fx + Math.cos(o.yaw) * fz), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
          const along = o.hl * ca + o.hw * sa, across = o.hl * sa + o.hw * ca;
          const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
          if (ahead > 0 && ahead - along < b.hl + 20 && side < b.hw + across + 0.4) want = Math.min(want, Math.max(0, (ahead - along - b.hl - 2.5) * 0.8));
        }
        v.v += Math.max(-9 * dt, Math.min(3 * dt, want - v.v));
        // slow through the turnarounds
        const [s] = loopAt(v.L, v.d); if ((s > TURN - 25 || s < S0 + 25) && v.v > 9) v.v -= 6 * dt;
        v.d += v.v * dt;
        place(v);
      }
      // the cones in the air
      if (flying) {
        flying = 0;
        cones.forEach((c, i) => {
          if (!c.live) return;
          c.vy -= 18 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += c.sx * dt; c.rz += c.sz * dt;
          const [s, u] = toSU(c.x, c.z), floor = Math.abs(u) < 13.5 ? deckY(s) : -40;
          if (c.y < floor) {
            c.y = floor; c.vy *= -0.3; c.vx *= 0.55; c.vz *= 0.55; c.sx *= 0.5; c.sz *= 0.5;
            if (Math.abs(c.vy) < 0.8 && Math.hypot(c.vx, c.vz) < 0.8) { c.live = false; c.rx = Math.PI / 2; c.rz = 0; c.y = floor + 0.28; } // down on its side
          }
          if (c.live) flying++;
          drawCone(i);
        });
        ci2.instanceMatrix.needsUpdate = true;
      }
    },
    near(x, z, y, reach) {
      let best: (BridgeRide & { v: Veh }) | null = null;
      for (const v of vs) for (const b of v.bodies) {
        if (Math.abs(y - b.y) > 3) continue;
        const d = boxGap(b, x, z);
        if (d < reach && (!best || d < best.d)) best = { semi: !!v.liv, d, v };
      }
      return best;
    },
    take(r) {
      const v = (r as BridgeRide & { v: Veh }).v, b = v.bodies[0];
      vs.splice(vs.indexOf(v), 1);
      const y = b.y, yaw = b.yaw;
      // its lights are yours now: the bridge's dusk switch lets go of them
      v.parts.forEach((p) => p.o.traverse((o) => { const m = (o as THREE.Mesh).material; const i = lit.indexOf(m as THREE.MeshStandardMaterial); if (i >= 0) lit.splice(i, 1); }));
      let model: CarModel, x: number, z: number;
      if (v.model) { model = v.model; x = b.x; z = b.z; }
      else {
        const [tr, tl] = [v.parts[0].o, v.parts[1].o];
        model = rigModel(tr, tl, v.liv!);
        x = tr.position.x - Math.sin(yaw) * RIG_MID; z = tr.position.z - Math.cos(yaw) * RIG_MID;
        tr.removeFromParent(); tl.removeFromParent();
      }
      model.root.removeFromParent();
      model.root.rotation.set(0, yaw, 0, 'XYZ'); model.root.position.set(x, 0, z);
      model.root.userData.standY = y;
      return { model, x, z, yaw, y };
    },
    strike(x, z, r, y) {
      for (const v of vs) {
        if (v.v < 3) continue;
        for (const b of v.bodies) {
          if (Math.abs(y - b.y) > 2.5 || boxGap(b, x, z) > r) continue;
          return { vx: Math.sin(b.yaw) * v.v, vz: Math.cos(b.yaw) * v.v, sp: v.v };
        }
      }
      return null;
    },
    push(p, r, y) {
      let hit: { nx: number; nz: number } | null = null;
      for (const v of vs) for (const b of v.bodies) {
        if (Math.abs(y - b.y) > 3) continue;
        const dx = p.x - b.x, dz = p.z - b.z; if (dx * dx + dz * dz > (b.hl + r + 1) ** 2) continue;
        const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
        const a = dx * fx + dz * fz, c = dx * fz - dz * fx; // along, across
        const ca = Math.max(-b.hl, Math.min(b.hl, a)), cc = Math.max(-b.hw, Math.min(b.hw, c));
        let ea = a - ca, ec = c - cc, d = Math.hypot(ea, ec);
        if (d >= r) continue;
        if (d < 1e-4) { // inside: out the nearer side
          if (b.hw - Math.abs(c) < b.hl - Math.abs(a)) { ec = Math.sign(c) || 1; ea = 0; d = 0; p.x += fz * ec * (b.hw - Math.abs(c) + r); p.z -= fx * ec * (b.hw - Math.abs(c) + r); }
          else { ea = Math.sign(a) || 1; ec = 0; d = 0; p.x += fx * ea * (b.hl - Math.abs(a) + r); p.z += fz * ea * (b.hl - Math.abs(a) + r); }
        } else { ea /= d; ec /= d; const k = r - d; p.x += (fx * ea + fz * ec) * k; p.z += (fz * ea - fx * ec) * k; }
        hit = { nx: fx * ea + fz * ec, nz: fz * ea - fx * ec };
      }
      return hit;
    },
    kick(x, z, r, vx, vz, y) {
      const [s] = toSU(x, z); if (s < STOP - 100 || s > STOP + 5) return 0;
      let n = 0;
      cones.forEach((c) => {
        if (Math.abs(c.y - y) > 2 || Math.hypot(c.x - x, c.z - z) > r + 0.35) return;
        const sp = Math.hypot(vx, vz); if (sp < 1.5) return;
        // off it goes: ahead of the bumper, up, and a bit to the side, tumbling
        const sd = (Math.random() - 0.5) * 2;
        c.vx = vx * (1.1 + Math.random() * 0.4) + vz * sd * 0.25; c.vz = vz * (1.1 + Math.random() * 0.4) - vx * sd * 0.25;
        c.vy = 4 + sp * (0.25 + Math.random() * 0.2); c.sx = (Math.random() - 0.5) * 18; c.sz = (Math.random() - 0.5) * 18;
        c.live = true; c.rest = false; n++;
      });
      if (n) flying = 1;
      return n;
    },
    bodies: () => vs.map((v) => ({ semi: !!v.liv, L: v.L, v: v.v, bodies: v.bodies })),
    setNight(n) { for (const m of lit) m.emissiveIntensity = Math.max(m.color.r > 0.9 && m.color.g < 0.3 ? 0.2 : 0, n * 2.5); },
  };
}
void DX; void DZ; void QX; void QZ;
