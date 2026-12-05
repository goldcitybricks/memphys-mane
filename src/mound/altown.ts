// Al Town DIY Skatepark, 849 Roland St (Jack's photos, aerial and walk-around video, 5 Dec 2026). A park the skaters
// built themselves on the slab of a torn-down building, modeled in our own style:
//
//  - the old foundation: a concrete slab a step above the lot, cracked, tagged all over
//  - short broken walls and pillars round it, covered in graffiti and murals (all our own pieces: bubble letters,
//    a heron, a water-drop character, tags; no real writer's name or portrait), and the street face on Roland with
//    the orange "Al town est. 2015" panel
//  - what they poured by hand: the long quarter pipe down the street side that swells at the south end, low quarters
//    at the foot of the west wall, the big bank on the north edge, the curving hip in the middle, pyramid humps, a
//    kicker, manual boxes, a long flat bar and a bent, kinked rail that dives into the slab
//  - weeds all round the edges, the white house with the green roof across Roland, and the freight line to the
//    north with a string of boxcars parked on a siding
//
// The slab sits on the ground as it is (nothing dug). Its surface goes to the board and to Mane through skate.ts
// SKATE_GROUNDS (main.ts groundAt), every grindable to skatespots.ts addEdges, and the park to addPark('altown').
import * as THREE from 'three';
import { lean } from './lean';
import { G, canvas, col, frame, orientedRect, rng, tex, type P2 } from './orangemound';
import { groundY, levelPad } from './terrain';
import { SKATE_GROUNDS, RAILS, type Rail } from './skate';
import { addEdges, addPark, type Edge } from './skatespots';
import type { Colliders } from './collide';
import type { RealData } from './real';
import type { Assets } from './assets';

// ---------- the plan, in the park's own meters: s runs west to east (Roland St is on the east), t north to south
const SLAB = 0.2; // the old foundation stands this far above the lot
const NORTH = -11.2; // the slab starts here; north of it is the weedy end of the lot
const smooth = (a: number, b: number, v: number) => { const x = Math.max(0, Math.min(1, (v - a) / (b - a))); return x * x * (3 - 2 * x); };
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
// a transition: flat floor, then a curve that steepens toward the lip (about 64 degrees at the coping, as at Tobey)
const K = 0.87, KN = 1 - Math.sqrt(1 - K * K);
const qpCurve = (H: number, x: number) => (x <= 0 ? 0 : H * (1 - Math.sqrt(1 - K * K * Math.min(1, x) ** 2)) / KN);

// quarter pipes against a wall: the back line at s = back (or t), facing `dir`, its height and transition along it
interface QP { axis: 's' | 't'; back: number; dir: 1 | -1; a0: number; a1: number; H: (a: number) => number; tr: (a: number) => number; deck: number; taper: number }
const QPS: QP[] = [
  // the street side: low and tight up north, swelling into a big wide one at the south end
  { axis: 's', back: 18.0, dir: -1, a0: -6.4, a1: 12.6, H: (a) => 1.05 + 0.65 * smooth(-3, 3, a), tr: (a) => 1.6 + 1.1 * smooth(-3, 3, a), deck: 0.7, taper: 1.8 },
  // the west wall: three low ones at its foot
  { axis: 's', back: -18.3, dir: 1, a0: -10.8, a1: -5.4, H: () => 0.95, tr: () => 1.5, deck: 0.5, taper: 1.2 },
  { axis: 's', back: -18.3, dir: 1, a0: 0.8, a1: 6.6, H: () => 1.1, tr: () => 1.7, deck: 0.5, taper: 1.2 },
  { axis: 's', back: -18.3, dir: 1, a0: 7.6, a1: 11.8, H: () => 0.8, tr: () => 1.4, deck: 0.5, taper: 1.2 },
];
function qpY(q: QP, s: number, t: number) {
  const across = q.axis === 's' ? s : t, along = q.axis === 's' ? t : s;
  if (along < q.a0 || along > q.a1) return 0;
  const d = (across - q.back) * q.dir; // distance out from the wall
  const H = q.H(along) * Math.min(smooth(q.a0, q.a0 + q.taper, along), 1 - smooth(q.a1 - q.taper, q.a1, along));
  const tr = q.tr(along);
  if (d < -0.05) return 0;
  if (d <= q.deck) return H;
  return qpCurve(H, 1 - (d - q.deck) / tr);
}
// the hip: a long ridge that curls round, both sides banked
const HIP: P2[] = [[-4.6, -0.4], [-6.4, 1.4], [-8.6, 3.4], [-10.0, 5.4], [-9.2, 6.9], [-6.6, 7.4], [-5.0, 7.0]];
const HIP_H = 0.85, HIP_W = 2.1;
let hipLen = 0; const hipAcc: number[] = [0];
for (let k = 1; k < HIP.length; k++) { hipLen += Math.hypot(HIP[k][0] - HIP[k - 1][0], HIP[k][1] - HIP[k - 1][1]); hipAcc.push(hipLen); }
function hipY(s: number, t: number) {
  let best = 1e9, at = 0;
  for (let k = 0; k + 1 < HIP.length; k++) {
    const [ax, az] = HIP[k], [bx, bz] = HIP[k + 1], dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
    const u = clamp01(((s - ax) * dx + (t - az) * dz) / L), d = Math.hypot(s - ax - dx * u, t - az - dz * u);
    if (d < best) { best = d; at = hipAcc[k] + Math.sqrt(L) * u; }
  }
  if (best >= HIP_W) return 0;
  const end = Math.min(smooth(0, 1.6, at), 1 - smooth(hipLen - 1.6, hipLen, at));
  const x = Math.max(0, best - 0.25) / (HIP_W - 0.25);
  return HIP_H * end * Math.cos((x * Math.PI) / 2) ** 1.6;
}
// pyramid humps (square, flat topped) and a round one
interface Hump { s: number; t: number; a: number; b: number; H: number; top: number; round?: boolean }
const HUMPS: Hump[] = [
  { s: 6.6, t: -5.4, a: 1.2, b: 1.8, H: 0.45, top: 0.3 },
  { s: 11.2, t: -5.8, a: 1.8, b: 1.5, H: 0.6, top: 0.35 },
  { s: -11.6, t: 1.2, a: 1.7, b: 1.6, H: 0.4, top: 0.2, round: true },
];
function humpY(h: Hump, s: number, t: number) {
  const m = h.round ? Math.hypot((s - h.s) / h.a, (t - h.t) / h.b) : Math.max(Math.abs(s - h.s) / h.a, Math.abs(t - h.t) / h.b);
  if (m >= 1) return 0;
  const u = clamp01((1 - m) / (1 - h.top));
  return h.H * (h.round ? Math.sin((u * Math.PI) / 2) : u);
}
// wedges: a slope that rises along one axis inside a rectangle (the big north bank, a kicker, the box's bank)
interface Wedge { s0: number; s1: number; t0: number; t1: number; axis: 's' | 't'; h0: number; h1: number }
const WEDGES: Wedge[] = [
  // the big bank on the north edge: up toward the north, a deck along the top
  { s0: -3.8, s1: 4.6, t0: -8.8, t1: -3.3, axis: 't', h0: 1.4, h1: 0 },
  { s0: -3.8, s1: 4.6, t0: -10.3, t1: -8.8, axis: 't', h0: 1.4, h1: 1.4 },
  // the kicker by the rail, launching east
  { s0: 2.5, s1: 6.4, t0: 5.7, t1: 8.3, axis: 's', h0: 0, h1: 0.7 },
  // the bank down off the south box
  { s0: -2.5, s1: 1.9, t0: 11.5, t1: 13.6, axis: 't', h0: 0.5, h1: 0 },
];
function wedgeY(w: Wedge, s: number, t: number) {
  if (s < w.s0 || s > w.s1 || t < w.t0 || t > w.t1) return 0;
  const u = w.axis === 's' ? (s - w.s0) / (w.s1 - w.s0) : (t - w.t0) / (w.t1 - w.t0);
  return w.h0 + (w.h1 - w.h0) * u;
}
// boxes: manual pads and ledges, crisp edges (tops above the slab)
interface Bx { s0: number; s1: number; t0: number; t1: number; top: number }
const BOXES: Bx[] = [
  { s0: 2.5, s1: 6.6, t0: 2.1, t1: 4.1, top: 0.42 },
  { s0: -2.5, s1: 1.9, t0: 9.8, t1: 11.5, top: 0.5 },
];
// the smooth stuff (what the poured surface follows)
function poured(s: number, t: number) {
  let h = 0;
  for (const q of QPS) h = Math.max(h, qpY(q, s, t));
  h = Math.max(h, hipY(s, t));
  for (const u of HUMPS) h = Math.max(h, humpY(u, s, t));
  for (const w of WEDGES) h = Math.max(h, wedgeY(w, s, t));
  return h;
}
function phys(s: number, t: number) {
  let h = poured(s, t);
  for (const b of BOXES) if (s >= b.s0 && s <= b.s1 && t >= b.t0 && t <= b.t1) h = Math.max(h, b.top);
  return h;
}

// rails: [s0, t0, s1, t1, h at a, h at b]
const FLAT_BAR: [number, number, number, number, number, number] = [-16.0, -5.2, -9.6, -5.2, 0.32, 0.32];
const KICK_RAIL: [number, number, number, number, number, number] = [7.6, 7.0, 12.6, 7.0, 0.38, 0.38];
// the bent one: flat for a while, then kinked down where somebody's truck ran over the end of it
const KINK_A: [number, number, number, number, number, number] = [8.8, -0.6, 13.4, -0.6, 0.44, 0.44];
const KINK_B: [number, number, number, number, number, number] = [13.4, -0.6, 15.0, -0.2, 0.44, 0.08];

// walls: [s0, t0, s1, t1, height, graffiti cell]; broken walls, so short runs with gaps
const WALLS: [number, number, number, number, number, number][] = [
  // the west wall, the long mural wall, in pieces
  [-19.0, -11.0, -19.0, -7.8, 2.4, 1], [-19.0, -7.8, -19.0, -4.6, 2.7, 3], [-19.0, -3.6, -19.0, -0.4, 2.2, 6], [-19.0, -0.4, -19.0, 2.8, 2.8, 1],
  [-19.0, 2.8, -19.0, 6.0, 2.6, 4], [-19.0, 7.0, -19.0, 10.2, 2.3, 5], [-19.0, 10.2, -19.0, 13.0, 2.0, 2], [-19.0, 13.0, -19.0, 15.3, 1.6, 6],
  // the south wall, low, broken
  [-18.4, 15.3, -15.2, 15.3, 1.5, 7], [-14.0, 15.3, -10.8, 15.3, 1.2, 6], [-6.0, 15.3, -2.8, 15.3, 1.6, 2], [3.4, 15.3, 6.6, 15.3, 1.3, 5], [12.4, 15.3, 15.4, 15.3, 1.4, 6],
  // stubs along the north edge
  [-19.0, -11.6, -16.2, -11.6, 1.5, 7], [-13.8, -11.6, -11.4, -11.6, 1.1, 2], [8.0, -11.6, 10.6, -11.6, 1.3, 4],
  // the street face on Roland: freestanding pieces with gaps to walk in through (north to south)
  [18.7, -11.0, 18.7, -8.8, 2.3, 4], [18.7, -5.0, 18.7, -2.8, 2.2, 7], [18.7, -0.2, 18.7, 2.6, 2.4, 2], [18.7, 4.6, 18.7, 7.8, 2.4, 0], [18.7, 10.8, 18.7, 14.8, 1.5, 3],
];
const PILLARS: [number, number, number][] = [[-19.0, -4.1, 3.1], [-19.0, 6.5, 3.0], [18.7, 9.3, 3.2], [18.7, -10.4, 2.9], [-8.4, 15.3, 2.6], [0.6, 15.3, 2.5], [9.6, 15.3, 2.8], [-15.0, -11.6, 2.4]];

export interface AlTown { root: THREE.Group; skip: Set<number>; spot: { x: number; z: number; yaw: number } }

// the park's frame from its map outline: s east along the long side, t south
function frameOf(D: RealData) {
  const area = D.areas.find((q) => q.n === 'Al Town Skate Park' && q.s === 'skateboard');
  if (!area) return null;
  const o = orientedRect(area.p);
  let ax = Math.cos(o.yaw), az = Math.sin(o.yaw), L = o.w, Wd = o.d;
  if (Math.abs(az) > Math.abs(ax)) { [ax, az] = [-az, ax]; [L, Wd] = [Wd, L]; }
  if (ax < 0) { ax = -ax; az = -az; }
  return { cx: o.cx, cz: o.cz, ax, az, nx: -az, nz: ax, hs: L / 2, ht: Wd / 2 };
}
// the survey has the lot dipping two meters across (west high, the middle low); the real slab is level with the
// sidewalk on Roland. Level the ground under the whole lot to the street side's height, easing back out round it.
// Call after setupDecks, before the ground is drawn (as Tobey's dig)
export function alTownPad(D: RealData) {
  const f = frameOf(D); if (!f) return;
  const P = (s: number, t: number): P2 => [f.cx + f.ax * s + f.nx * t, f.cz + f.az * s + f.nz * t];
  let y = 0, n = 0;
  for (let t = NORTH; t <= f.ht; t += 2) { const [x, z] = P(f.hs + 1.5, t); y += groundY(x, z); n++; }
  levelPad([...P(-f.hs - 1, -f.ht - 1), ...P(f.hs + 1, -f.ht - 1), ...P(f.hs + 1, f.ht + 1), ...P(-f.hs - 1, f.ht + 1)], y / n, 6);
}

export function buildAlTown(D: RealData, C: Colliders, lowSpec: boolean, A: Assets | null): AlTown | null {
  const f = frameOf(D); if (!f) return null;
  const { cx, cz, ax, az, nx, nz, hs, ht } = f;
  const P = (s: number, t: number): P2 => [cx + ax * s + nx * t, cz + az * s + nz * t];
  const toS = (x: number, z: number) => (x - cx) * ax + (z - cz) * az, toT = (x: number, z: number) => (x - cx) * nx + (z - cz) * nz;
  // the slab is level: at the highest corner of the lot, so it stands clear of the ground everywhere
  let level = -Infinity;
  for (const [s, t] of [[-hs, NORTH], [hs, NORTH], [hs, ht], [-hs, ht], [0, 0]]) { const [x, z] = P(s, t); level = Math.max(level, groundY(x, z)); }
  const top = level + SLAB;
  const Y = (s: number, t: number, h: number) => { const [x, z] = P(s, t); return [x, top + h, z]; };
  const rel = (s: number, t: number, h: number) => { const [x, z] = P(s, t); return top + h - groundY(x, z); };
  const onSlab = (s: number, t: number) => s >= -hs && s <= hs && t >= NORTH && t <= ht;
  const root = new THREE.Group(); root.name = 'al-town-diy';
  root.userData.plan = { cx, cz, ax, az, nx, nz, hs, ht, north: NORTH, top }; // the park's frame, for tools/mound/check-altown.mjs
  const shadow = !lowSpec;

  // ---- the ground the board and Mane ride on
  const xs = [P(-hs, NORTH), P(hs, NORTH), P(hs, ht), P(-hs, ht)];
  SKATE_GROUNDS.push({
    x0: Math.min(...xs.map((q) => q[0])), x1: Math.max(...xs.map((q) => q[0])), z0: Math.min(...xs.map((q) => q[1])), z1: Math.max(...xs.map((q) => q[1])),
    at(x, z) {
      const s = toS(x, z), t = toT(x, z);
      if (!onSlab(s, t)) return 0;
      return Math.max(0, top + phys(s, t) - groundY(x, z));
    },
  });

  // ---- materials
  void A; const concTex = slabTex();
  const atlas = wallAtlas(), paintT = paintTile(), floorT = floorTags(), weedT = weedTex();
  const M = {
    conc: new THREE.MeshStandardMaterial({ map: concTex, vertexColors: true, roughness: 0.95 }),
    paint: new THREE.MeshStandardMaterial({ map: paintT, vertexColors: true, roughness: 0.8 }),
    wall: new THREE.MeshStandardMaterial({ map: atlas, vertexColors: true, roughness: 0.88 }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.65 }),
    plain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
    tags: new THREE.MeshStandardMaterial({ map: floorT, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    weed: new THREE.MeshStandardMaterial({ map: weedT, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1, vertexColors: true }),
  };
  const gs: Partial<Record<keyof typeof M, G>> = {};
  const g = (k: keyof typeof M) => (gs[k] ??= new G());
  const WHITE = col('#ffffff'), SLABK = col('#c4beb2'), STAINK = col('#a89f8c'), PAINTK = col('#d6d6d6');

  // ---- the slab and everything poured on it: one surface, painted where it rises
  {
    const st = lowSpec ? 0.4 : 0.25, s0 = -hs, s1 = hs, t0 = NORTH, t1 = ht;
    const ns = Math.ceil((s1 - s0) / st), nt = Math.ceil((t1 - t0) / st);
    const sAt = (i: number) => s0 + ((s1 - s0) * i) / ns, tAt = (j: number) => t0 + ((t1 - t0) * j) / nt;
    const H = new Float32Array((ns + 1) * (nt + 1));
    for (let j = 0; j <= nt; j++) for (let i = 0; i <= ns; i++) H[j * (ns + 1) + i] = poured(sAt(i), tAt(j));
    const bufs = { conc: { pos: [] as number[], col: [] as number[], uv: [] as number[] }, paint: { pos: [] as number[], col: [] as number[], uv: [] as number[] } };
    const R = rng(849);
    // stains and patches in the old slab: a few dark blotches by vertex color
    const blot: [number, number, number][] = []; for (let k = 0; k < 18; k++) blot.push([s0 + R() * (s1 - s0), t0 + R() * (t1 - t0), 0.8 + R() * 2.2]);
    const shade = (s: number, t: number) => { let k = 0; for (const [bs, bt, r] of blot) k = Math.max(k, 1 - Math.hypot(s - bs, t - bt) / r); return k; };
    for (let j = 0; j < nt; j++) for (let i = 0; i < ns; i++) {
      const hh = [H[j * (ns + 1) + i], H[j * (ns + 1) + i + 1], H[(j + 1) * (ns + 1) + i + 1], H[(j + 1) * (ns + 1) + i]];
      const raised = Math.max(...hh) > 0.015;
      const b = raised ? bufs.paint : bufs.conc;
      const cs = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      const v = cs.map(([I, J], k) => Y(sAt(I), tAt(J), hh[k]));
      // two triangles, wound to face up (the frame is right-handed in s, t, so check the first)
      const tri = (a: number, bb: number, c: number) => {
        for (const k of [a, bb, c]) {
          const [x, y, z] = v[k]; b.pos.push(x, y, z);
          if (raised) { b.uv.push(x / 5, (z + y * 1.4) / 5); b.col.push(0.84, 0.84, 0.84); }
          else { b.uv.push(x / 3, z / 3); const sh = shade(sAt(cs[k][0]), tAt(cs[k][1])), c2 = SLABK.clone().lerp(STAINK, sh); b.col.push(c2.r, c2.g, c2.b); }
        }
      };
      tri(0, 3, 1); tri(1, 3, 2);
    }
    for (const k of ['conc', 'paint'] as const) {
      const b = bufs[k];
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      faceUp(geo); lean(geo);
      const me = new THREE.Mesh(geo, M[k]); me.receiveShadow = true; me.castShadow = shadow && k === 'paint'; me.userData.abs = true; me.matrixAutoUpdate = false; me.updateMatrix(); root.add(me);
    }
    // the slab's edge, down to the lot all round
    const edge = [P(-hs, NORTH), P(hs, NORTH), P(hs, ht), P(-hs, ht)], outs: P2[] = [[-nx, -nz], [ax, az], [nx, nz], [-ax, -az]];
    for (let e = 0; e < 4; e++) {
      const a = edge[e], b2 = edge[(e + 1) % 4], n = Math.max(2, Math.round(Math.hypot(b2[0] - a[0], b2[1] - a[1]) / 2));
      for (let k = 0; k < n; k++) {
        const p0: P2 = [a[0] + ((b2[0] - a[0]) * k) / n, a[1] + ((b2[1] - a[1]) * k) / n], p1: P2 = [a[0] + ((b2[0] - a[0]) * (k + 1)) / n, a[1] + ((b2[1] - a[1]) * (k + 1)) / n];
        g('conc').quad([p0[0], groundY(p0[0], p0[1]) - 0.1, p0[1]], [p1[0], groundY(p1[0], p1[1]) - 0.1, p1[1]], [p1[0], top, p1[1]], [p0[0], top, p0[1]], [0, 0], [0.3, 0], [0.3, 0.1], [0, 0.1], [outs[e][0], 0, outs[e][1]], STAINK);
      }
    }
  }

  // ---- grind edges (and the RAILS the board grinds today)
  const rails: Rail[] = [];
  const named: { r: Rail; name?: string; hb?: number }[] = [];
  const addRail = (s0: number, t0: number, s1: number, t1: number, h: number, kind: Rail['kind'], name?: string, hb?: number) => {
    const [x0, z0] = P(s0, t0), [x1, z1] = P(s1, t1);
    const ha = rel(s0, t0, h), hbb = hb === undefined ? undefined : rel(s1, t1, hb);
    const r: Rail = { ax: x0, az: z0, bx: x1, bz: z1, h: hbb === undefined ? ha : (ha + hbb) / 2, kind };
    rails.push(r); named.push({ r: { ...r, h: ha }, name, hb: hbb });
  };
  const pipe = (s0: number, t0: number, s1: number, t1: number, h0: number, h1: number, r: number, k: THREE.Color) => {
    const a = Y(s0, t0, h0), b = Y(s1, t1, h1), dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz); if (len < 0.01) return;
    const px = (-dz / len) * r, pz = (dx / len) * r;
    for (const sd of [1, -1]) g('metal').quad([a[0] + px * sd, a[1] - r, a[2] + pz * sd], [b[0] + px * sd, b[1] - r, b[2] + pz * sd], [b[0], b[1] + r * 0.4, b[2]], [a[0], a[1] + r * 0.4, a[2]], [0, 0], [1, 0], [1, 1], [0, 1], [px * sd, r, pz * sd], k);
  };

  // copings along the quarter pipes' lips (in runs, the lip height changes along the street-side one)
  const COPE = col('#8d9296');
  for (const q of QPS) {
    const n = Math.max(2, Math.round((q.a1 - q.a0 - 2 * q.taper) / 1.6));
    for (let k = 0; k < n; k++) {
      const a0 = q.a0 + q.taper + ((q.a1 - q.a0 - 2 * q.taper) * k) / n, a1 = q.a0 + q.taper + ((q.a1 - q.a0 - 2 * q.taper) * (k + 1)) / n;
      const lip = q.back + q.dir * q.deck;
      const [sa, ta, sb, tb] = q.axis === 's' ? [lip, a0, lip, a1] : [a0, lip, a1, lip];
      const h0 = qpY(q, sa + (q.axis === 's' ? -q.dir * 0.02 : 0), ta), h1 = qpY(q, sb + (q.axis === 's' ? -q.dir * 0.02 : 0), tb);
      pipe(sa, ta, sb, tb, h0 + 0.03, h1 + 0.03, 0.05, COPE);
      addRail(sa, ta, sb, tb, (h0 + h1) / 2 + 0.03, 'coping', q.back > 0 ? 'ROLAND QUARTER' : 'WEST WALL QUARTER');
    }
    // the deck behind the lip is concrete too; the wall behind it closes the back. The quarter's ends are tapered
  }
  // the north bank's deck edge (its lip) and the box ledges
  addRail(-3.6, -8.8, 4.4, -8.8, 1.42, 'ledge', 'NORTH BANK');
  for (const b of BOXES) {
    addRail(b.s0, b.t0, b.s1, b.t0, b.top, 'ledge'); addRail(b.s0, b.t1, b.s1, b.t1, b.top, 'ledge');
    pipe(b.s0, b.t0, b.s1, b.t0, b.top, b.top, 0.03, COPE); pipe(b.s0, b.t1, b.s1, b.t1, b.top, b.top, 0.03, COPE);
  }

  // ---- the boxes: painted all over, an angle iron on each long edge
  for (const b of BOXES) {
    const c = [Y(b.s0, b.t0, 0), Y(b.s1, b.t0, 0), Y(b.s1, b.t1, 0), Y(b.s0, b.t1, 0)];
    const tp = c.map((q) => [q[0], q[1] + b.top, q[2]]), bt = c.map((q) => [q[0], q[1] - 0.02, q[2]]);
    const uv = (p: number[]) => [p[0] / 5, (p[2] + p[1] * 1.4) / 5];
    g('paint').quad(tp[0], tp[1], tp[2], tp[3], uv(tp[0]), uv(tp[1]), uv(tp[2]), uv(tp[3]), [0, 1, 0], PAINTK);
    for (let e = 0; e < 4; e++) {
      const e1 = (e + 1) % 4, mx = (c[e][0] + c[e1][0]) / 2 - (c[0][0] + c[2][0]) / 2, mz = (c[e][2] + c[e1][2]) / 2 - (c[0][2] + c[2][2]) / 2;
      const ue = Math.hypot(c[e1][0] - c[e][0], c[e1][2] - c[e][2]) / 5;
      g('paint').quad(bt[e], bt[e1], tp[e1], tp[e], [0, 0], [ue, 0], [ue, b.top / 3], [0, b.top / 3], [mx, 0, mz], col('#d8d0c8'));
    }
  }

  // ---- rails: the long flat bar, the one by the kicker, the bent one
  const RAILK = col('#3c4044'), RUST = col('#6e4a34');
  const bar = (r: [number, number, number, number, number, number], k: THREE.Color, posts: number[], name?: string) => {
    const [s0, t0, s1, t1, h0, h1] = r;
    pipe(s0, t0, s1, t1, h0, h1, 0.045, k);
    for (const u of posts) {
      const s = s0 + (s1 - s0) * u, t = t0 + (t1 - t0) * u, h = h0 + (h1 - h0) * u, [x, y, z] = Y(s, t, 0);
      if (h > 0.12) g('metal').cyl(x, y, z, 0.035, 0.035, h, 6, k);
    }
    addRail(s0, t0, s1, t1, h0, 'rail', name, h1 !== h0 ? h1 : undefined);
  };
  bar(FLAT_BAR, RAILK, [0.06, 0.5, 0.94], 'THE LONG BAR');
  bar(KICK_RAIL, RAILK, [0.08, 0.92]);
  bar(KINK_A, RUST, [0.1, 0.6], 'THE BENT RAIL');
  bar(KINK_B, RUST, [], 'THE BENT RAIL');
  // its end dives into the slab: a stub of pipe going down
  { const [x, y, z] = Y(KINK_B[2], KINK_B[3], 0); g('metal').cyl(x, y - 0.05, z, 0.045, 0.045, KINK_B[5] + 0.05, 6, RUST); }

  // ---- broken walls and pillars, graffiti on both faces (cells of the atlas), jagged tops
  const WALLK = col('#ffffff'), CAPK = col('#a9a398');
  const cellUV = (cell: number, u: number, v: number) => [((cell % 4) + clamp01(u)) / 4, 1 - (Math.floor(cell / 4) + 1 - clamp01(v)) / 2];
  const R = rng(2015);
  const wallH = (s0: number, t0: number, s1: number, t1: number, h: number) => Math.max(rel(s0, t0, h), rel(s1, t1, h), 0);
  for (const [s0, t0, s1, t1, h, cell] of WALLS) {
    const len = Math.hypot(s1 - s0, t1 - t0), us = (s1 - s0) / len, ut = (t1 - t0) / len, th = 0.32;
    const ns_ = -ut, nt_ = us; // the wall's normal in plan
    const n = Math.max(2, Math.round(len / 0.4));
    const tops: number[] = [];
    for (let k = 0; k <= n; k++) {
      const edge = k === 0 || k === n;
      tops.push(h - (edge ? 0.25 + R() * 0.5 : R() * 0.18 + (R() < 0.12 ? 0.3 + R() * 0.4 : 0)));
    }
    const at = (k: number, sd: number) => { const a = (len * k) / n; return [s0 + us * a + ns_ * sd * th / 2, t0 + ut * a + nt_ * sd * th / 2] as P2; };
    const onS = onSlab(s0 + ns_ * 0.5, t0 + nt_ * 0.5) || onSlab(s0 - ns_ * 0.5, t0 - nt_ * 0.5);
    const footY = (s: number, t: number) => (onSlab(s, t) ? 0 : (() => { const [x, z] = P(s, t); return groundY(x, z) - top - 0.05; })());
    // the main piece faces into the park; on the street face it faces Roland St, for the people driving by
    const mid: P2 = [(s0 + s1) / 2, (t0 + t1) / 2], inward = -(ns_ * mid[0] + nt_ * mid[1]) > 0, front = s0 > hs - 1 ? !inward : inward;
    for (const sd of [1, -1]) {
      const [nwx, nwz] = [ax * ns_ * sd + nx * nt_ * sd, az * ns_ * sd + nz * nt_ * sd];
      const c2 = (sd > 0) === front ? cell : (cell + 3) % 8; // the back face gets another piece
      for (let k = 0; k < n; k++) {
        const [sa, ta] = at(k, sd), [sb, tb] = at(k + 1, sd);
        const ya = Math.min(0, onS ? 0 : footY(sa, ta)), yb = Math.min(0, onS ? 0 : footY(sb, tb));
        const u0 = sd > 0 ? k / n : 1 - k / n, u1 = sd > 0 ? (k + 1) / n : 1 - (k + 1) / n;
        const va = Y(sa, ta, ya - 0.05), vb = Y(sb, tb, yb - 0.05), wa = Y(sa, ta, tops[k]), wb = Y(sb, tb, tops[k + 1]);
        g('wall').quad(va, vb, wb, wa, cellUV(c2, u0, 0), cellUV(c2, u1, 0), cellUV(c2, u1, tops[k + 1] / 3), cellUV(c2, u0, tops[k] / 3), [nwx, 0, nwz], WALLK);
      }
    }
    // the broken top and the two ends
    for (let k = 0; k < n; k++) {
      const a1 = at(k, 1), b1 = at(k + 1, 1), a2 = at(k, -1), b2 = at(k + 1, -1);
      g('plain').quad(Y(a1[0], a1[1], tops[k]), Y(b1[0], b1[1], tops[k + 1]), Y(b2[0], b2[1], tops[k + 1]), Y(a2[0], a2[1], tops[k]), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], CAPK);
    }
    for (const k of [0, n]) {
      const a1 = at(k, 1), a2 = at(k, -1), dir = k === 0 ? -1 : 1;
      g('plain').quad(Y(a1[0], a1[1], -0.1), Y(a2[0], a2[1], -0.1), Y(a2[0], a2[1], tops[k]), Y(a1[0], a1[1], tops[k]), [0, 0], [1, 0], [1, 1], [0, 1], [(ax * us + nx * ut) * dir, 0, (az * us + nz * ut) * dir], CAPK);
    }
    // solid to Mane, the board and the cars
    const q = [at(0, 1), at(n, 1), at(n, -1), at(0, -1)].map(([s, t]) => P(s, t));
    C.addPoly(q.flat(), wallH(s0, t0, s1, t1, h - 0.1));
  }
  for (const [s, t, h] of PILLARS) {
    const [x, z] = P(s, t), F = frame(x, z, ax, az);
    const cell = Math.floor(R() * 8), w = 0.55;
    for (let e = 0; e < 4; e++) {
      const ang = (e * Math.PI) / 2, dx = Math.cos(ang), dz = Math.sin(ang);
      const ca = [dx * w / 2 - dz * w / 2, dz * w / 2 + dx * w / 2], cb = [dx * w / 2 + dz * w / 2, dz * w / 2 - dx * w / 2];
      const pa = Y(s + ca[0], t + ca[1], -0.1), pb = Y(s + cb[0], t + cb[1], -0.1);
      const n2 = [ax * dx + nx * dz, 0, az * dx + nz * dz];
      g('wall').quad(pa, pb, [pb[0], top + h, pb[2]], [pa[0], top + h, pa[2]], cellUV((cell + e) % 8, 0.3, 0), cellUV((cell + e) % 8, 0.5, 0), cellUV((cell + e) % 8, 0.5, h / 3), cellUV((cell + e) % 8, 0.3, h / 3), n2, WALLK);
    }
    g('plain').box(F, 0, 0, top + h, w + 0.04, 0.06, w + 0.04, CAPK);
    C.addCircle(x, z, 0.42);
  }

  // ---- the floor tags: sprayed straight onto the slab
  {
    const T = rng(38114);
    for (let k = 0; k < (lowSpec ? 10 : 22); k++) {
      const s = -16 + T() * 32, t = NORTH + 1 + T() * (ht - NORTH - 2);
      if (phys(s, t) > 0.01 || phys(s + 1.5, t) > 0.01 || phys(s - 1.5, t) > 0.01 || phys(s, t + 1.5) > 0.01 || phys(s, t - 1.5) > 0.01) continue;
      const w = 1.8 + T() * 1.8, d = w, a = T() * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), cell = Math.floor(T() * 4);
      const cr = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([u, v]) => Y(s + u * ca - v * sa, t + u * sa + v * ca, 0.012));
      const u0 = (cell % 2) / 2, v0 = Math.floor(cell / 2) / 2;
      g('tags').quad(cr[0], cr[1], cr[2], cr[3], [u0, v0], [u0 + 0.5, v0], [u0 + 0.5, v0 + 0.5], [u0, v0 + 0.5], [0, 1, 0], WHITE);
    }
  }

  // ---- weeds: thick along the walls, the lot's north end and the street verge, a few out of the cracks
  {
    const W2 = rng(1992), clumps: [number, number, number][] = [];
    const add = (s: number, t: number, sc: number) => clumps.push([s, t, sc]);
    for (let k = 0; k < 70; k++) add(-hs + W2() * 2 * hs, NORTH - 0.6 - W2() * (ht + NORTH + 3.6), 0.8 + W2() * 0.7);
    for (let k = 0; k < 40; k++) add(-hs - 0.2 - W2() * 3, NORTH + W2() * (ht - NORTH), 0.7 + W2() * 0.7);
    for (let k = 0; k < 30; k++) add(-hs + W2() * 2 * hs, ht + 0.3 + W2() * 2.5, 0.6 + W2() * 0.6);
    for (let k = 0; k < 26; k++) add(hs + 0.2 + W2() * 0.9, NORTH + W2() * (ht - NORTH), 0.55 + W2() * 0.45);
    for (let k = 0; k < 24; k++) { const s = -hs + 0.5 + W2() * (2 * hs - 1), t = NORTH + 0.4 + W2() * (ht - NORTH - 0.8); if (phys(s, t) < 0.01 && (Math.abs(s) > hs - 2.4 || t > ht - 1.4 || t < NORTH + 1.2)) add(s, t, 0.35 + W2() * 0.3); }
    const n = lowSpec ? Math.ceil(clumps.length * 0.5) : clumps.length;
    for (let k = 0; k < n; k++) {
      const [s, t, sc] = clumps[k], [x, z] = P(s, t), y = onSlab(s, t) ? top : groundY(x, z) - 0.03;
      const tint = col(W2() < 0.3 ? '#a8a060' : W2() < 0.6 ? '#7c9850' : '#5e8a3c');
      for (let c = 0; c < 2; c++) {
        const a = W2() * Math.PI + (c * Math.PI) / 2, dx = Math.cos(a) * sc * 0.7, dz = Math.sin(a) * sc * 0.7, h = sc * (0.7 + W2() * 0.5), u = Math.floor(W2() * 2) / 2;
        g('weed').quad([x - dx, y, z - dz], [x + dx, y, z + dz], [x + dx, y + h, z + dz], [x - dx, y + h, z - dz], [u, 0], [u + 0.5, 0], [u + 0.5, 1], [u, 1], [-dz, 0, dx], tint);
      }
    }
  }

  // ---- the street face: two utility poles by the sidewalk, tagged up to head height
  for (const t of [-9.0, 8.6]) {
    const [x, z] = P(hs + 0.6, t), y = groundY(x, z) - 0.2;
    g('plain').cyl(x, y, z, 0.15, 0.12, 9.5, 8, col('#6a5640'));
    g('plain').box(frame(x, z, ax, az), 0, 0, y + 8.6, 0.12, 0.12, 2.0, col('#5a4834'));
    g('wall').cyl(x, y + 0.3, z, 0.155, 0.152, 2.2, 8, WHITE);
    C.addCircle(x, z, 0.3);
  }

  // ---- the white house with the green roof across Roland (its real footprint, porch to the street)
  const skip = new Set<number>();
  {
    const [hx, hz] = P(hs + 22, 5.4);
    let bi = -1;
    D.buildings.forEach((b, i) => { if (bi < 0 && inPoly(b.p, hx, hz)) bi = i; });
    if (bi >= 0) {
      skip.add(bi);
      const b = D.buildings[bi], ho = orientedRect(b.p);
      let ux = Math.cos(ho.yaw), uz = Math.sin(ho.yaw), w = ho.w, d = ho.d;
      if (Math.abs(ux) > Math.abs(uz)) { [ux, uz] = [-uz, ux]; [w, d] = [d, w]; } // u runs north-south, along the street
      // the porch faces the park: n points west
      let fnx = -uz, fnz = ux; if (fnx * ax + fnz * az > 0) { fnx = -fnx; fnz = -fnz; }
      const F = frame(ho.cx, ho.cz, fnx, fnz), gy = Math.min(...[0, 1, 2, 3].map((k) => groundY(b.p[k * 2], b.p[k * 2 + 1])));
      buildHouse(F, w, d, gy, g('plain'), C);
    }
  }

  // ---- the freight line to the north: a siding with boxcars parked on it, tagged down their sides
  {
    let best: { d: number; x: number; z: number; ux: number; uz: number } | null = null;
    const [px, pz] = P(0, NORTH);
    for (const r of D.rails) for (let k = 0; k + 3 < r.p.length; k += 2) {
      const x0 = r.p[k], z0 = r.p[k + 1], x1 = r.p[k + 2], z1 = r.p[k + 3], dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz; if (l2 < 1) continue;
      const u = clamp01(((px - x0) * dx + (pz - z0) * dz) / l2), qx = x0 + dx * u, qz = z0 + dz * u, d = Math.hypot(px - qx, pz - qz);
      if (d < 120 && (!best || d < best.d)) { const l = Math.sqrt(l2); best = { d, x: qx, z: qz, ux: dx / l, uz: dz / l }; }
    }
    if (best) {
      // the siding runs alongside, on the park's side of the main line
      let snx = -best.uz, snz = best.ux; if ((px - best.x) * snx + (pz - best.z) * snz < 0) { snx = -snx; snz = -snz; }
      const off = Math.min(6, best.d - 8);
      if (off > 4) {
        const ox = best.x + snx * off, oz = best.z + snz * off, LEN = 15.5, GAP = 1.3, N = lowSpec ? 3 : 4;
        const BODY = ['#8a4a32', '#d8d4cc', '#7a3a2c', '#5a6470'];
        for (let c = 0; c < N; c++) {
          const a = (c - (N - 1) / 2) * (LEN + GAP), x = ox + best.ux * a, z = oz + best.uz * a, y = groundY(x, z);
          const F = frame(x, z, snx, snz);
          g('plain').box(F, 0, 0, y + 1.15, LEN, 2.9, 3.0, col(BODY[c % 4]));
          g('plain').box(F, 0, 0, y + 4.05, LEN + 0.1, 0.12, 3.1, col('#6c6a66'));
          for (const sd of [-1, 1]) { g('metal').box(F, sd * (LEN / 2 - 2.2), 0, y + 0.35, 2.6, 0.8, 2.5, col('#2c2a28')); g('plain').box(F, 0, sd * 1.52, y + 1.3, 3.4, 2.5, 0.04, col('#4a4440')); }
          // graffiti panels along both sides, low, where a writer can reach from the ballast
          for (const sd of [-1, 1]) for (let p = 0; p < 3; p++) {
            const cell = (c * 3 + p + (sd > 0 ? 0 : 4)) % 8, a0 = -LEN / 2 + 0.6 + p * 4.9, a1 = a0 + 4.4;
            const p0 = [F.ox + F.ux * a0 + F.nx * sd * 1.53, y + 1.25, F.oz + F.uz * a0 + F.nz * sd * 1.53], p1 = [F.ox + F.ux * a1 + F.nx * sd * 1.53, y + 1.25, F.oz + F.uz * a1 + F.nz * sd * 1.53];
            g('wall').quad(p0, p1, [p1[0], y + 3.1, p1[2]], [p0[0], y + 3.1, p0[2]], cellUV(cell, 0, 0.05), cellUV(cell, 1, 0.05), cellUV(cell, 1, 0.65), cellUV(cell, 0, 0.65), [F.nx * sd, 0, F.nz * sd], WHITE);
          }
          const q = [[-LEN / 2, -1.6], [LEN / 2, -1.6], [LEN / 2, 1.6], [-LEN / 2, 1.6]].map(([u, v]) => [x + best!.ux * u + snx * v, z + best!.uz * u + snz * v]);
          C.addPoly(q.flat(), 4.2);
        }
        // the siding's own track: ballast and two rails, a bit past the cars at each end
        const span = (N * (LEN + GAP)) / 2 + 6;
        for (let k = -span; k < span; k += 3) {
          const x0 = ox + best.ux * k, z0 = oz + best.uz * k, x1 = ox + best.ux * (k + 3), z1 = oz + best.uz * (k + 3), y0 = groundY(x0, z0), y1 = groundY(x1, z1);
          g('plain').quad([x0 - snx * 1.7, y0 + 0.05, z0 - snz * 1.7], [x1 - snx * 1.7, y1 + 0.05, z1 - snz * 1.7], [x1 + snx * 1.7, y1 + 0.05, z1 + snz * 1.7], [x0 + snx * 1.7, y0 + 0.05, z0 + snz * 1.7], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#6a645c'));
          for (const sd of [-0.72, 0.72]) g('metal').quad([x0 + snx * (sd - 0.05), y0 + 0.2, z0 + snz * (sd - 0.05)], [x1 + snx * (sd - 0.05), y1 + 0.2, z1 + snz * (sd - 0.05)], [x1 + snx * (sd + 0.05), y1 + 0.2, z1 + snz * (sd + 0.05)], [x0 + snx * (sd + 0.05), y0 + 0.2, z0 + snz * (sd + 0.05)], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#6c6660'));
        }
      }
    }
  }

  for (const [k, gg] of Object.entries(gs) as [keyof typeof M, G][]) {
    if (gg.empty) continue;
    const me = gg.build(M[k], shadow && k !== 'tags' && k !== 'weed');
    me.userData.abs = true; root.add(me);
  }

  // ---- the skate registry: every grindable, and the park for Skate Jam sessions
  RAILS.push(...rails);
  addEdges(named.map(({ r, name, hb }): Edge => ({ ax: r.ax, az: r.az, bx: r.bx, bz: r.bz, h: r.h, hb, kind: r.kind, name })));
  const box = (s0: number, t0: number, s1: number, t1: number): [number, number, number, number] => { const a = P(s0, t0), b = P(s1, t1); return [a[0], a[1], b[0], b[1]]; };
  const [jx, jz] = P(14.2, 3.2), [pcx, pcz] = P(0, (NORTH + ht) / 2);
  const spot = { x: jx, z: jz, yaw: Math.atan2(-ax, -az) }; // facing west, into the park
  addPark({
    id: 'altown', name: 'AL TOWN DIY', x: pcx, z: pcz, r: Math.hypot(hs, (ht - NORTH) / 2) + 1, start: spot,
    gaps: [
      { name: 'OVER THE HIP', pts: 350, from: box(-6.0, 1.0, -3.0, 6.5), to: box(-14.5, 0.5, -10.5, 7.0) },
      { name: 'BANK TO BOX', pts: 450, from: box(-3.8, -10.3, 4.6, -8.8), to: box(2.5, 2.1, 6.6, 4.1) },
      { name: 'KINK TO QUARTER', pts: 500, from: box(13.4, -1.2, 15.0, 0.4), to: box(15.6, -4.0, 18.0, 12.6) },
    ],
  });
  return { root, skip, spot };
}

// ---------- helpers
function inPoly(p: number[], x: number, z: number) {
  let c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < p[j] + ((z - p[j + 1]) * (p[i] - p[j])) / (p[i + 1] - p[j + 1])) c = !c;
  return c;
}
// flip any triangle that came out facing down, then normals
function faceUp(geo: THREE.BufferGeometry) {
  const p = geo.getAttribute('position') as THREE.BufferAttribute, a = p.array as Float32Array;
  const c = geo.getAttribute('color') as THREE.BufferAttribute, u = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let k = 0; k < p.count; k += 3) {
    const ux = a[k * 3 + 3] - a[k * 3], uz = a[k * 3 + 5] - a[k * 3 + 2], vx = a[k * 3 + 6] - a[k * 3], vz = a[k * 3 + 8] - a[k * 3 + 2];
    if (uz * vx - ux * vz < 0) {
      for (const at of [p, c, u]) { const n = at.itemSize, arr = at.array as Float32Array; for (let i = 0; i < n; i++) { const t = arr[(k + 1) * n + i]; arr[(k + 1) * n + i] = arr[(k + 2) * n + i]; arr[(k + 2) * n + i] = t; } }
    }
  }
  geo.computeVertexNormals(); geo.computeBoundingSphere();
}

// a one-story white frame house with a green roof and a front porch on two posts
function buildHouse(F: ReturnType<typeof frame>, w: number, d: number, gy: number, g: G, C: Colliders) {
  const WH = col('#ecebe4'), TRIM = col('#f8f8f4'), ROOF = col('#2c6438'), DARK = col('#2a2c2e'), PORCH = col('#b8b2a6');
  const bw = Math.max(6, w), bd = Math.max(7, d - 1.6), y0 = gy, wallH = 3.0, base = 0.6;
  // F: a runs along the street (u), b out toward the park (n); the porch is on the +b side
  const b0 = -d / 2, b1 = b0 + bd;
  g.box(F, 0, (b0 + b1) / 2, y0 - 0.3, bw, base + 0.3, bd, col('#8c857a'));
  g.box(F, 0, (b0 + b1) / 2, y0 + base, bw, wallH, bd, WH, 1);
  // windows and the door on the porch side, windows down the sides
  const face = (a: number, bb: number, ww: number, hh: number, y: number, k: THREE.Color) => g.box(F, a, bb, y, ww, hh, 0.06, k);
  face(-bw / 4, b1 + 0.02, 1.0, 1.5, y0 + base + 0.9, DARK); face(bw / 4, b1 + 0.02, 1.0, 1.5, y0 + base + 0.9, DARK);
  face(0, b1 + 0.02, 0.95, 2.1, y0 + base, col('#4a4038'));
  for (const sd of [-1, 1]) for (const bb of [b0 + bd * 0.3, b0 + bd * 0.72]) g.box(F, sd * (bw / 2 + 0.02), bb, y0 + base + 0.9, 0.06, 1.4, 0.95, DARK);
  // the roof: a gable along the street with its ridge front to back, wide eaves, and a hip over the porch
  const ends = g.gable(F, -bw / 2, bw / 2, b0, b1, y0 + base + wallH, 2.0, 0.45, true, ROOF);
  for (const e of ends) g.tri(e.v[0], e.v[1], e.v[2], [0, 0], [1, 0], [0.5, 1], e.n, TRIM);
  // the porch: a deck, two square posts, its own low roof
  const pd = 1.9;
  g.box(F, 0, b1 + pd / 2, y0, bw * 0.7, base, pd, PORCH);
  for (const sd of [-1, 1]) g.box(F, sd * bw * 0.32, b1 + pd - 0.2, y0 + base, 0.22, 2.6, 0.22, TRIM);
  g.quad(
    [F.ox + F.ux * (-bw * 0.38) + F.nx * b1, y0 + base + 2.9, F.oz + F.uz * (-bw * 0.38) + F.nz * b1], [F.ox + F.ux * (bw * 0.38) + F.nx * b1, y0 + base + 2.9, F.oz + F.uz * (bw * 0.38) + F.nz * b1],
    [F.ox + F.ux * (bw * 0.38) + F.nx * (b1 + pd + 0.3), y0 + base + 2.5, F.oz + F.uz * (bw * 0.38) + F.nz * (b1 + pd + 0.3)], [F.ox + F.ux * (-bw * 0.38) + F.nx * (b1 + pd + 0.3), y0 + base + 2.5, F.oz + F.uz * (-bw * 0.38) + F.nz * (b1 + pd + 0.3)],
    [0, 0], [1, 0], [1, 1], [0, 1], [F.nx * 0.2, 1, F.nz * 0.2], ROOF);
  // steps down to the yard
  g.box(F, 0, b1 + pd + 0.3, y0, 1.4, 0.3, 0.6, PORCH);
  const q = [[-bw / 2, b0], [bw / 2, b0], [bw / 2, b1], [-bw / 2, b1]].map(([a, bb]) => [F.ox + F.ux * a + F.nx * bb, F.oz + F.uz * a + F.nz * bb]);
  C.addPoly(q.flat(), 10);
}

// ---------- painted textures (all our own pieces)
const FONT = '"Arial Black", "Helvetica Neue", Impact, sans-serif';
function bubble(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, fill: string[], line: string, shade: string, R: () => number, drips = true) {
  const chars = [...text], step = size * 0.66, w = step * chars.length;
  const place = chars.map((ch, i) => ({ ch, x: x - w / 2 + step * (i + 0.5), y: y + (R() - 0.5) * size * 0.18, r: (R() - 0.5) * 0.35, s: 0.9 + R() * 0.25 }));
  g.save(); g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const each = (fn: (p: (typeof place)[number]) => void) => { for (const p of place) { g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(p.s, p.s); g.font = `900 ${size}px ${FONT}`; fn(p); g.restore(); } };
  // the 3-D block, the outline, the fill, the shine
  each((p) => { g.fillStyle = shade; g.strokeStyle = shade; g.lineWidth = size * 0.3; for (let k = 1; k <= 6; k++) { g.strokeText(p.ch, k * size * 0.018, k * size * 0.022); } });
  each((p) => { g.strokeStyle = line; g.lineWidth = size * 0.28; g.strokeText(p.ch, 0, 0); });
  each((p) => {
    const gr = g.createLinearGradient(0, -size / 2, 0, size / 2); fill.forEach((c, i) => gr.addColorStop(i / Math.max(1, fill.length - 1), c));
    g.fillStyle = gr; g.strokeStyle = gr; g.lineWidth = size * 0.12; g.strokeText(p.ch, 0, 0); g.fillText(p.ch, 0, 0);
  });
  each(() => { g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(-size * 0.12, -size * 0.22, size * 0.07, size * 0.035, -0.5, 0, Math.PI * 2); g.fill(); });
  g.restore();
  if (drips) for (let k = 0; k < chars.length * 1.4; k++) {
    const dx = x - w / 2 + R() * w, dy = y + size * 0.35, l = size * (0.15 + R() * 0.6);
    g.strokeStyle = fill[fill.length - 1]; g.lineWidth = 2 + R() * 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(dx, dy); g.lineTo(dx, dy + l); g.stroke();
    g.fillStyle = fill[fill.length - 1]; g.beginPath(); g.arc(dx, dy + l, g.lineWidth * 0.8, 0, Math.PI * 2); g.fill();
  }
}
const TAGS = ['MANE', 'SK8', 'BLUFF', '38114', 'ROLAND', 'DRIP', 'H2O', 'KICK', 'ORNG', 'SPLASH', 'NOLLIE', 'GRIND', 'MUD', 'SOAK', 'AL', 'DIY', 'RAD', 'ZOOM', 'FLY', 'SLAB'];
function tag(g: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, R: () => number) {
  const t = TAGS[Math.floor(R() * TAGS.length)];
  g.save(); g.translate(x, y); g.rotate((R() - 0.5) * 0.5); g.transform(1, 0, -0.35, 1, 0, 0);
  g.font = `italic 700 ${size}px "Brush Script MT", "Comic Sans MS", cursive, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.strokeStyle = color; g.lineWidth = Math.max(1.5, size * 0.07); g.lineJoin = 'round'; g.strokeText(t, 0, 0);
  if (R() < 0.5) { g.beginPath(); g.moveTo(-size, size * 0.45); g.quadraticCurveTo(0, size * 0.75, size * 1.3, size * 0.3); g.stroke(); }
  g.restore();
}
// eight wall pieces in a 4 x 2 atlas, each 512 square, painted in its lower 0..3 m (v = height / 3)
function wallAtlas() {
  const S = 512, [c, g] = canvas(S * 4, S * 2);
  const R = rng(2015);
  const cell = (i: number, fn: (x: number, y: number) => void) => { g.save(); g.translate((i % 4) * S, Math.floor(i / 4) * S); g.beginPath(); g.rect(0, 0, S, S); g.clip(); fn(0, 0); g.restore(); };
  const ground = (base: string) => { g.fillStyle = base; g.fillRect(0, 0, S, S); for (let k = 0; k < 400; k++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${0.03 + R() * 0.05})`; g.fillRect(R() * S, R() * S, 2 + R() * 10, 2 + R() * 10); } };
  const grime = () => { const gr = g.createLinearGradient(0, S, 0, S * 0.55); gr.addColorStop(0, 'rgba(60,50,40,0.45)'); gr.addColorStop(1, 'rgba(60,50,40,0)'); g.fillStyle = gr; g.fillRect(0, S * 0.55, S, S * 0.45); };
  const tagsOver = (n: number) => { for (let k = 0; k < n; k++) tag(g, R() * S, S * 0.25 + R() * S * 0.7, 16 + R() * 26, ['#111', '#fff', '#c22', '#24c', '#e6c400', '#1a8'][Math.floor(R() * 6)], R); };
  // 0: the street-face panel: orange, "Al town", est. 2015, a skater flying over it
  cell(0, () => {
    const gr = g.createLinearGradient(0, 0, S, S); gr.addColorStop(0, '#f39a2a'); gr.addColorStop(1, '#d4581a'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(255,220,120,0.35)'; for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(80 + k * 50, 180 + Math.sin(k) * 30, 30 + R() * 30, 0, Math.PI * 2); g.fill(); }
    g.save(); g.translate(S / 2, S * 0.5); g.rotate(-0.12);
    g.font = `italic 700 128px "Brush Script MT", "Segoe Script", cursive, ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.strokeStyle = '#4a1c08'; g.lineWidth = 16; g.strokeText('Al town', 0, 0); g.fillStyle = '#fffaf0'; g.fillText('Al town', 0, 0);
    g.font = `italic 700 46px "Brush Script MT", cursive, ${FONT}`; g.lineWidth = 8; g.strokeText('est. 2015', 70, 92); g.fillText('est. 2015', 70, 92);
    g.restore();
    // a little skater silhouette kicking over the lettering
    g.save(); g.translate(120, 120); g.rotate(-0.3); g.fillStyle = '#3a1404'; g.strokeStyle = '#3a1404'; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.arc(0, -40, 14, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(0, -24); g.lineTo(4, 12); g.moveTo(4, 12); g.lineTo(-18, 34); g.moveTo(4, 12); g.lineTo(26, 30); g.moveTo(0, -12); g.lineTo(-30, -24); g.moveTo(0, -12); g.lineTo(28, -2); g.stroke();
    g.fillRect(-36, 40, 76, 8); g.beginPath(); g.arc(-26, 52, 5, 0, Math.PI * 2); g.arc(30, 52, 5, 0, Math.PI * 2); g.fill(); g.restore();
    grime(); tagsOver(4);
  });
  // 1: a heron over the river at night, with a moon (the long west wall)
  cell(1, () => {
    ground('#1c2134'); const gr = g.createRadialGradient(380, 150, 10, 380, 150, 120); gr.addColorStop(0, '#f6e08a'); gr.addColorStop(1, 'rgba(246,224,138,0)'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.fillStyle = '#f6e08a'; g.beginPath(); g.arc(380, 150, 46, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2b5a8a'; for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(S / 2, 440 + k * 12, 300, 14, 0, 0, Math.PI * 2); g.fill(); }
    g.save(); g.translate(200, 300); g.strokeStyle = '#f4f4f0'; g.fillStyle = '#f4f4f0'; g.lineCap = 'round';
    g.beginPath(); g.ellipse(0, 0, 70, 34, -0.35, 0, Math.PI * 2); g.fill();
    g.lineWidth = 16; g.beginPath(); g.moveTo(50, -20); g.bezierCurveTo(90, -60, 40, -110, 80, -150); g.stroke();
    g.beginPath(); g.arc(84, -154, 13, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#e8b030'; g.lineWidth = 6; g.beginPath(); g.moveTo(94, -154); g.lineTo(150, -144); g.stroke();
    g.strokeStyle = '#c8c8c0'; g.lineWidth = 5; g.beginPath(); g.moveTo(-10, 28); g.lineTo(-14, 130); g.moveTo(14, 28); g.lineTo(22, 130); g.stroke();
    g.fillStyle = '#d0d4dc'; g.beginPath(); g.moveTo(-60, -6); g.quadraticCurveTo(-130, 10, -150, 50); g.quadraticCurveTo(-80, 30, -30, 20); g.fill();
    g.restore(); tagsOver(6); grime();
  });
  // 2: a black-and-white throw-up on a light wall
  cell(2, () => { ground('#d6d2ca'); bubble(g, 'DRIP', S / 2, 330, 120, ['#ffffff', '#e8e8e8'], '#111111', '#3050c0', R); tagsOver(10); grime(); });
  // 3: yellow chrome letters on pink and purple
  cell(3, () => {
    const gr = g.createLinearGradient(0, 0, S, 0); gr.addColorStop(0, '#e0609c'); gr.addColorStop(1, '#7a4ab0'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
    bubble(g, 'MANE', S / 2, 320, 118, ['#fff6a0', '#f2d020', '#d09a10'], '#151515', '#5a2a80', R); tagsOver(5); grime();
  });
  // 4: a water-drop character with shades and a crown, sparkles round it
  cell(4, () => {
    ground('#1e9a8c');
    for (let k = 0; k < 30; k++) { g.fillStyle = 'rgba(255,255,255,0.8)'; const x = R() * S, y = R() * S * 0.8; g.beginPath(); g.moveTo(x, y - 8); g.lineTo(x + 3, y); g.lineTo(x, y + 8); g.lineTo(x - 3, y); g.fill(); }
    g.save(); g.translate(S / 2, 320);
    const gr = g.createLinearGradient(0, -170, 0, 120); gr.addColorStop(0, '#9ad8ff'); gr.addColorStop(1, '#1f5fd0'); g.fillStyle = gr; g.strokeStyle = '#0b1a3a'; g.lineWidth = 10;
    g.beginPath(); g.moveTo(0, -170); g.bezierCurveTo(60, -80, 120, -10, 110, 40); g.bezierCurveTo(100, 120, -100, 120, -110, 40); g.bezierCurveTo(-120, -10, -60, -80, 0, -170); g.fill(); g.stroke();
    g.fillStyle = '#111'; g.fillRect(-80, -20, 160, 34); g.fillStyle = '#4aa0ff'; g.fillRect(-70, -14, 50, 10); g.fillRect(14, -14, 50, 10);
    g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.arc(0, 40, 40, 0.2, Math.PI - 0.2); g.stroke();
    g.fillStyle = '#f4c430'; g.beginPath(); g.moveTo(-40, -150); g.lineTo(-30, -190); g.lineTo(-12, -165); g.lineTo(0, -200); g.lineTo(12, -165); g.lineTo(30, -190); g.lineTo(40, -150); g.fill();
    g.restore(); tagsOver(4); grime();
  });
  // 5: purple wildstyle on a pink wash
  cell(5, () => { ground('#f0a6c4'); bubble(g, 'BLUFF', S / 2, 330, 98, ['#c9a8ff', '#7a48d8', '#3a1a80'], '#101010', '#202020', R); tagsOver(8); grime(); });
  // 6: tags on tags, the collage on the back of everything
  cell(6, () => { ground('#bfb9ae'); for (let k = 0; k < 8; k++) { g.fillStyle = ['#6a8ad0', '#d06a6a', '#e0d060', '#70c090', '#a070d0'][k % 5]; g.globalAlpha = 0.5; g.fillRect(R() * S, S * 0.3 + R() * S * 0.5, 60 + R() * 160, 40 + R() * 90); } g.globalAlpha = 1; tagsOver(40); grime(); });
  // 7: a red and white block, LUV 38114
  cell(7, () => { ground('#f2f0ea'); g.fillStyle = '#d82828'; g.beginPath(); g.moveTo(S / 2, 450); g.bezierCurveTo(60, 330, 120, 170, S / 2, 250); g.bezierCurveTo(S - 120, 170, S - 60, 330, S / 2, 450); g.fill(); bubble(g, 'LUV', S / 2, 320, 96, ['#ffffff', '#f4f4f4'], '#a01010', '#600808', R, false); g.font = `900 40px ${FONT}`; g.fillStyle = '#111'; g.textAlign = 'center'; g.fillText('38114', S / 2, 420); tagsOver(6); grime(); });
  return tex(c, false);
}
// the old slab: pale concrete, worn and blotchy, cracked, with a seam every so often (one tile = 4 m)
function slabTex() {
  const S = 512, [c, g] = canvas(S, S); const R = rng(1949);
  g.fillStyle = '#b3ac9e'; g.fillRect(0, 0, S, S);
  for (let k = 0; k < 5000; k++) { const v = R(); g.fillStyle = `rgba(${v < 0.5 ? '60,54,44' : '255,252,244'},${0.03 + R() * 0.07})`; g.fillRect(R() * S, R() * S, 1 + R() * 4, 1 + R() * 4); }
  for (let k = 0; k < 10; k++) { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, 'rgba(90,80,64,0.16)'); gr.addColorStop(1, 'rgba(90,80,64,0)'); g.save(); g.translate(R() * S, R() * S); g.scale(30 + R() * 60, 20 + R() * 40); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill(); g.restore(); }
  // the cracks: wandering dark lines, some branching
  const crack = (x: number, y: number, a: number, n: number, w: number) => {
    g.strokeStyle = 'rgba(52,46,38,0.7)'; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y);
    for (let i = 0; i < n; i++) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); if (R() < 0.06 && w > 0.8) { g.stroke(); crack(x, y, a + (R() < 0.5 ? 1 : -1), n / 2, w * 0.6); g.beginPath(); g.moveTo(x, y); } }
    g.stroke();
  };
  for (let k = 0; k < 7; k++) crack(R() * S, R() * S, R() * Math.PI * 2, 20 + R() * 30, 1.2 + R() * 1.2);
  // a saw-cut seam along two edges, so the tiles read as the slab's pours
  g.fillStyle = 'rgba(70,62,50,0.5)'; g.fillRect(0, 0, S, 2); g.fillRect(0, 0, 2, S);
  const t = tex(c, true); return t;
}
// the paint that covers every ramp: a tile of overlapping pieces, tags and splashes, seamless
function paintTile() {
  const S = 1024, [c, g] = canvas(S, S); const R = rng(77);
  g.fillStyle = '#bdb8ae'; g.fillRect(0, 0, S, S);
  for (let k = 0; k < 2500; k++) { g.fillStyle = `rgba(${R() < 0.5 ? '40,36,30' : '255,255,250'},${0.04 + R() * 0.06})`; g.fillRect(R() * S, R() * S, 2 + R() * 8, 2 + R() * 8); }
  const wrap = (fn: () => void, x: number, y: number) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { if (Math.abs(x + ox - S / 2) > S * 0.9 || Math.abs(y + oy - S / 2) > S * 0.9) continue; g.save(); g.translate(ox, oy); fn(); g.restore(); } };
  const PAL: [string[], string, string][] = [
    [['#fff6a0', '#f2d020'], '#111', '#3a3a3a'], [['#c9a8ff', '#7a48d8'], '#111', '#2a1a60'], [['#9ad8ff', '#2a70e0'], '#0a1a3a', '#0a1a3a'],
    [['#ffffff', '#e0e0e0'], '#111', '#d02828'], [['#ffb0d0', '#e04a8a'], '#111', '#3a1028'], [['#a8f0a0', '#30a050'], '#0a2a10', '#0a2a10'],
  ];
  for (let k = 0; k < 20; k++) {
    const x = R() * S, y = R() * S, a = R() * Math.PI * 2, r = 60 + R() * 140, cl = ['#f4f2ec', '#2a56c0', '#f4f2ec', '#d83a7a', '#e8c010', '#f4f2ec', '#1e8a48', '#6a38c0', '#e86a18', '#141414'][k % 10];
    wrap(() => { g.globalAlpha = 0.85; g.fillStyle = cl; g.beginPath(); g.ellipse(x, y, r, r * 0.5, a, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }, x, y);
  }
  for (let k = 0; k < 12; k++) {
    const x = R() * S, y = R() * S, w = TAGS[Math.floor(R() * TAGS.length)], p = PAL[k % PAL.length], sz = 60 + R() * 60, rot = (R() - 0.5) * 1.2;
    const seed = Math.floor(R() * 1e6);
    wrap(() => { g.save(); g.translate(x, y); g.rotate(rot); bubble(g, w, 0, 0, sz, p[0], p[1], p[2], rng(seed), false); g.restore(); }, x, y);
  }
  for (let k = 0; k < 90; k++) {
    const x = R() * S, y = R() * S, sz = 18 + R() * 30, cl = ['#111', '#111', '#fff', '#c22', '#24c', '#1a8'][Math.floor(R() * 6)], seed = Math.floor(R() * 1e6);
    wrap(() => tag(g, x, y, sz, cl, rng(seed)), x, y);
  }
  // spirals and webs (the swirls painted up the quarter pipes)
  for (let k = 0; k < 5; k++) {
    const x = R() * S, y = R() * S;
    wrap(() => { g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 4; g.beginPath(); for (let a = 0; a < 18; a += 0.15) g.lineTo(x + Math.cos(a) * a * 5, y + Math.sin(a) * a * 5); g.stroke(); }, x, y);
  }
  return tex(c, true);
}
// tags sprayed on the floor: four in a 2 x 2 sheet, on clear
function floorTags() {
  const S = 512, [c, g] = canvas(S, S); const R = rng(5);
  const words = ['WESLEY', 'SK8 OR DIE', 'ROLAND', 'MANE WAS HERE'];
  for (let i = 0; i < 4; i++) {
    const x = (i % 2) * 256 + 128, y = Math.floor(i / 2) * 256 + 128, cl = ['#2f50c0', '#1a1a1a', '#3a70e0', '#c02a2a'][i];
    g.save(); g.translate(x, y); g.rotate((R() - 0.5) * 0.3); g.transform(1, 0, -0.3, 1, 0, 0);
    g.font = `italic 700 ${i === 3 ? 34 : 44}px "Brush Script MT", cursive, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.strokeStyle = cl; g.lineWidth = 5; g.globalAlpha = 0.8; g.strokeText(words[i], 0, 0);
    g.lineWidth = 3; g.beginPath(); g.moveTo(-100, 30); g.quadraticCurveTo(0, 55, 110, 24); g.stroke();
    g.restore();
  }
  return tex(c, false);
}
// two clumps of weeds side by side: grass blades, a few seed heads and broad leaves
function weedTex() {
  const [c, g] = canvas(256, 128); const R = rng(11);
  for (let h = 0; h < 2; h++) {
    for (let k = 0; k < 70; k++) {
      const x0 = h * 128 + 20 + R() * 88, lean2 = (R() - 0.5) * 50, top = 8 + R() * 70;
      g.strokeStyle = ['#5a7a30', '#7a9a40', '#9aa858', '#4a6a28'][Math.floor(R() * 4)]; g.lineWidth = 1.5 + R() * 2.5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x0, 128); g.quadraticCurveTo(x0 + lean2 * 0.3, 70, x0 + lean2, top); g.stroke();
      if (R() < 0.15) { g.fillStyle = '#c8b878'; g.beginPath(); g.ellipse(x0 + lean2, top, 3, 9, lean2 / 100, 0, Math.PI * 2); g.fill(); }
    }
    for (let k = 0; k < 6; k++) { g.fillStyle = '#4a7a2c'; const x = h * 128 + 30 + R() * 70, y = 80 + R() * 40; g.beginPath(); g.ellipse(x, y, 14, 6, R() * 3, 0, Math.PI * 2); g.fill(); }
  }
  return tex(c, false);
}
