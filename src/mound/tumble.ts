// Rollovers (Jack, 5 Dec 2026: "the car always somehow lands on its wheels... sometimes it can't roll all the way to
// land on its wheels, just like in GTA"). A car that comes down tipped over is a box rocking on its edges: gravity
// pulls it onto whichever face is nearest (wheels, a side, the roof, its nose or tail), every face it slaps loses some
// of the spin, and if there's not enough left to get over the next edge it stays there. Stuck on its side or roof,
// the player rocks it back over with the steering (or gets out).
//
// The car's frame: x = its +x side (positive roll lifts it), y up from the bottom of the tires, z = the nose (positive
// pitch drops the nose). Three.js 'YXZ': the roll is applied first, then the pitch, then the heading.
import * as THREE from 'three';

export interface Box { hw: number; hl: number; h: number; c: number; kr: number; kp: number }
export interface Tumble {
  rv: number; pv: number; // roll and pitch rates (rad/s)
  still: number;          // how long it has sat still on a face (s)
  stuck: boolean;         // settled on a side, the roof, the nose or the tail
  told: boolean;          // the player was told how to get it back over
}

const G = 15; // the game's gravity (driveCar: vy -= 15 dt)
const Q = Math.PI / 2;

// the body as a box: half width, half length, height (tires to roof), center of mass height, and the squared
// radius of gyration about the edge it rocks on, rolling and pitching
export function boxOf(root: THREE.Object3D, width: number, length: number): Box {
  const ud = root.userData;
  if (ud.tipBox) return ud.tipBox as Box;
  const p = root.position.clone(), r = root.rotation.clone();
  root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(root);
  root.position.copy(p); root.rotation.copy(r); root.updateMatrixWorld(true);
  const h = Math.max(1, Math.min(4.2, Number.isFinite(b.max.y) ? b.max.y : 1.5));
  const hw = width / 2, hl = length / 2, c = h * 0.42;
  const box: Box = { hw, hl, h, c, kr: (4 * hw * hw + h * h) / 12 + hw * hw + c * c, kp: (4 * hl * hl + h * h) / 12 + hl * hl + c * c };
  ud.tipBox = box;
  return box;
}

// the lowest corner's height with this roll and pitch (the body sits that far under its own origin)
function lowest(b: Box, r: number, p: number) {
  const cr = Math.cos(r), sr = Math.sin(r), cp = Math.cos(p), sp = Math.sin(p);
  let m = Infinity;
  for (const x of [-b.hw, b.hw]) for (const y of [0, b.h]) {
    const y1 = x * sr + y * cr;
    for (const z of [-b.hl, b.hl]) { const y2 = y1 * cp - z * sp; if (y2 < m) m = y2; }
  }
  return m;
}
// how high to lift the car's origin so its lowest corner is on the ground
export const tipLift = (b: Box, r: number, p: number) => Math.max(0, -lowest(b, r, p));
// how high its center of mass sits (the potential it rolls in)
const height = (b: Box, r: number, p: number) => b.c * Math.cos(r) * Math.cos(p) - lowest(b, r, p);
// which way is up for the body (1: on its wheels, -1: on its roof)
export const upY = (r: number, p: number) => Math.cos(r) * Math.cos(p);

export const wrapPi = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
const face = (a: number) => Math.round(a / Q) * Q;

export type Face = 'wheels' | 'side' | 'roof' | 'nose' | 'tail';
// which face is down: for a side, which one (+1: its +x side, -1: the other)
export function faceDown(r: number, p: number): { face: Face; side: number } {
  const u = upY(r, p);
  if (u > 0.7) return { face: 'wheels', side: 0 };
  if (u < -0.7) return { face: 'roof', side: 0 };
  // the body's +x and +z axes, in world y: whichever points most down is the face on the ground
  const xY = Math.sin(r) * Math.cos(p), zY = -Math.sin(p);
  if (Math.abs(zY) > Math.abs(xY)) return { face: zY < 0 ? 'nose' : 'tail', side: 0 };
  return { face: 'side', side: xY < 0 ? 1 : -1 };
}

export interface TipIn { rock: number; trip: number }
export interface TipOut { hits: { w: number; face: Face; side: number }[]; settled: 'wheels' | 'stuck' | null }
// one frame of rocking on the ground. car.roll and car.ap (the pitch the air left on it) move; returns the faces it
// slapped (w = how fast it was turning) and whether it came to rest
export function tipStep(car: { roll: number; ap?: number }, t: Tumble, b: Box, dt: number, inp: TipIn): TipOut {
  const out: TipOut = { hits: [], settled: null };
  let r = car.roll, p = car.ap ?? 0;
  const n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n, e = 0.004;
  for (let i = 0; i < n; i++) {
    const gr = (height(b, r + e, p) - height(b, r - e, p)) / (2 * e);
    const gp = (height(b, r, p + e) - height(b, r, p - e)) / (2 * e);
    t.rv += (-G * gr / b.kr + inp.rock + inp.trip) * h;
    // a car's nose and tail are rounded, not a face it can stand on: up on one end it falls off it, one way or the other
    const off = wrapPi(p - Q * Math.sign(p || 1));
    t.pv += (-G * gp / b.kp + (Math.abs(off) < 0.5 && Math.abs(p) > 0.3 && Math.abs(p) < Math.PI - 0.3 ? (off >= 0 ? 3 : -3) : 0)) * h;
    // the body scrubs on the ground a little as it rocks
    const d = Math.exp(-h * 0.6); t.rv *= d; t.pv *= d;
    const r2 = r + t.rv * h, p2 = p + t.pv * h;
    // a face slapped flat: it loses about half its turn (and carries on over the next edge if that's enough)
    if (Math.floor(r / Q) !== Math.floor(r2 / Q)) {
      const w = Math.abs(t.rv); t.rv *= 0.5;
      if (w > 0.8) out.hits.push({ w, ...faceDown(r2, p2) });
    }
    // flat on its wheels or its roof again after pitching (the nose and tail don't count as faces)
    if (Math.floor(p / Math.PI) !== Math.floor(p2 / Math.PI)) {
      const w = Math.abs(t.pv); t.pv *= 0.45;
      if (w > 0.8) out.hits.push({ w: w * b.hl / b.hw * 0.5, ...faceDown(r2, p2) });
    }
    r = r2; p = p2;
  }
  // at rest on a face: snap flat
  const fr = face(r), fp = Math.round(p / Math.PI) * Math.PI;
  if (Math.abs(t.rv) < 0.6 && Math.abs(t.pv) < 0.6 && Math.abs(r - fr) < 0.06 && Math.abs(p - fp) < 0.06 && Math.abs(inp.rock) < 0.01) {
    t.still += dt;
    if (t.still > 0.15) { r = fr; p = fp; t.rv = 0; t.pv = 0; out.settled = upY(r, p) > 0.7 ? 'wheels' : 'stuck'; }
  } else t.still = 0;
  car.roll = r; car.ap = p;
  return out;
}
