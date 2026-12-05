// Tobey Skate Park, 2670 Avery Ave, in Frank Tobey Park (Jack's photos, 5 Dec 2026). Everything modeled in our own
// style from the aerial and the street photos:
//
//  - a fenced concrete park, long east to west: a flowing bowl run on the west side (a shallow snake lobe up top, a
//    channel, the deep bowl in the southwest corner) and the bigger kidney on the east with its deep pocket
//  - the street section between them along Avery: a sunken flat with banks, three orange-faced brick stairs down into
//    it, a hubba ledge and a flat bar on the deck
//  - the polished steel crescent "wave": a quarter pipe that keeps curling up past vertical and over, perforated in
//    the upper half, on its own pad by the lawn
//  - the lawn in the middle on the south side with its shade trees, the curved walk in from the south gate, the green
//    benches, the chain-link fence with the blue windscreen along the south side
//
// The bowls really are below grade: terrain.ts digPit lowers the ground under the concrete, the concrete surface is
// built at its true height (railGround, the ground before the dig), and the park's own ground goes to the board and
// to Mane through skate.ts PARKS, so the transitions are real curves you ride up and come back down.
import * as THREE from 'three';
import { lean } from './lean';
import { G, centroid, col, chainTex, nearestOn, orientedRect, rng, canvas, tex, type P2 } from './orangemound';
import { digPit, groundY, railGround } from './terrain';
import { SKATE_GROUNDS, RAILS, type Rail } from './skate';
import { addEdges, addPark, type Edge } from './skatespots';
import { makeTreeKit } from './trees';
import type { Colliders } from './collide';
import type { RealData } from './real';
import type { Assets } from './assets';

// ---------- the plan, in the park's own meters: s runs west to east along the long side, t north (Avery) to south
type Circle = [number, number, number]; // s, t, radius
interface Bowl { c: Circle[]; depth: number; tr: number }
const BOWLS: Bowl[] = [
  // west: the snake lobe under Avery, shallow
  { c: [[-27.5, -8.0, 4.4], [-21.2, -7.0, 4.0], [-16.6, -8.6, 3.4]], depth: 1.6, tr: 3.0 },
  // west: the channel from the lobe down to the deep bowl
  { c: [[-24.4, 1.4, 3.4], [-21.0, -2.2, 2.6]], depth: 2.0, tr: 3.0 },
  // west: the deep bowl in the southwest corner
  { c: [[-25.6, 8.8, 5.0], [-30.2, 10.0, 3.5], [-19.8, 8.6, 3.6]], depth: 2.6, tr: 3.4 },
  // east: the big kidney
  { c: [[16.8, -6.8, 5.0], [24.2, -8.2, 4.6], [29.8, -3.4, 4.0], [13.8, -2.6, 3.2]], depth: 2.2, tr: 3.2 },
  // east: the deep pocket off its south side
  { c: [[23.4, 2.2, 3.6], [28.4, 4.6, 3.0]], depth: 3.0, tr: 3.4 },
];
const SUNK = { s0: -5.4, s1: 9.0, t0: -15.0, t1: -6.6, depth: 1.2 }; // the street section's sunken flat (with banks)
const LAWN = { s0: -8.0, s1: 9.5, t0: -1.4 }; // the lawn: from here south to the fence
const WAVE = { s: -9.6, t: 0.4, R: 3.2, w: 3.1 }; // the steel wave: its back line, its radius and width; it faces west
const DIG = 3.4;

const smin = (a: number, b: number, k: number) => { const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k)); return b + (a - b) * h - k * h * (1 - h); };
function bowlSd(b: Bowl, s: number, t: number) { let d = 1e9; for (const [cs, ct, r] of b.c) { const e = Math.hypot(s - cs, t - ct) - r; d = d > 1e8 ? e : smin(d, e, 1.6); } return d; }
// a wall: flat floor, then a curve that steepens toward the lip (about 64 degrees at the coping, so the board stays on)
const K = 0.87, KN = 1 - Math.sqrt(1 - K * K);
function wallY(depth: number, tr: number, d: number) {
  if (d >= 0) return 0;
  const w = d + tr; if (w <= 0) return -depth;
  const x = w / tr;
  return -depth + depth * (1 - Math.sqrt(1 - K * K * x * x)) / KN;
}
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
// the concrete surface (what's drawn): bowls, the sunken street flat with its banks
function surf(s: number, t: number) {
  let h = 0;
  for (const b of BOWLS) h = Math.min(h, wallY(b.depth, b.tr, bowlSd(b, s, t)));
  if (s > SUNK.s0 && s < SUNK.s1 + 0.01 && t > SUNK.t0 && t < SUNK.t1) {
    const m = Math.min(clamp01((t - SUNK.t0) / 2), clamp01((SUNK.t1 - t) / 1.9), clamp01((SUNK.s1 - s) / 3));
    h = Math.min(h, -SUNK.depth * m);
  }
  return h;
}
// boxes on top of it: the stairs, the ledge, the benches (top heights, park meters)
interface Box { s0: number; s1: number; t0: number; t1: number; top: number; base: number; face: 'brick' | 'stone' }
const STAIR_T0 = -13.0, STAIR_T1 = -8.6;
const BOXES: Box[] = [
  { s0: -5.4, s1: -4.73, t0: STAIR_T0, t1: STAIR_T1, top: -0.4, base: -1.2, face: 'brick' },
  { s0: -4.73, s1: -4.06, t0: STAIR_T0, t1: STAIR_T1, top: -0.8, base: -1.2, face: 'brick' },
  // the hubba: an orange-brick ledge with a steel edge, on the deck south of the sunken flat
  { s0: -3.0, s1: 5.0, t0: -5.7, t1: -4.9, top: 0.45, base: 0, face: 'brick' },
  // a low manual pad on the sunken flat
  { s0: 0.5, s1: 5.5, t0: -12.0, t1: -10.4, top: -0.95, base: -1.2, face: 'stone' },
];

export interface Tobey { root: THREE.Group; spot: { x: number; z: number; yaw: number } }
let dug: { p: number[][]; frame: { cx: number; cz: number; ax: number; az: number; nx: number; nz: number; L: number; Wd: number } } | null = null;

// the park's outline from the map, its frame, and the pit under the concrete (before the ground is drawn)
export function tobeyDig(D: RealData) {
  const a = D.areas.find((q) => q.n === 'Memphis Skate Park' && q.s === 'skateboard');
  if (!a) return;
  const o = orientedRect(a.p);
  let ax = Math.cos(o.yaw), az = Math.sin(o.yaw), L = o.w, Wd = o.d;
  if (Wd > L) { [ax, az] = [-az, ax]; [L, Wd] = [Wd, L]; }
  if (ax < 0) { ax = -ax; az = -az; }
  let nx = -az, nz = ax; if (nz < 0) { nx = -nx; nz = -nz; }
  const f = { cx: o.cx, cz: o.cz, ax, az, nx, nz, L, Wd };
  const P = (s: number, t: number) => [f.cx + ax * s + nx * t, f.cz + az * s + nz * t];
  const rect = (s0: number, s1: number, t0: number, t1: number) => [...P(s0, t0), ...P(s1, t0), ...P(s1, t1), ...P(s0, t1)];
  const hs = L / 2 - 1.0, ht = Wd / 2 - 1.0;
  const polys = [rect(-hs, LAWN.s0 - 2.2, -ht, ht), rect(LAWN.s1 + 2.2, hs, -ht, ht), rect(LAWN.s0 - 2.4, LAWN.s1 + 2.4, -ht, LAWN.t0 - 2.2)];
  for (const p of polys) digPit(p, DIG);
  dug = { p: polys, frame: f };
}

export function buildTobey(D: RealData, C: Colliders, lowSpec: boolean, A: Assets | null): Tobey | null {
  if (!dug) return null;
  const f = dug.frame, { ax, az, nx, nz, L, Wd } = f;
  const root = new THREE.Group(); root.name = 'tobey-skate-park';
  const shadow = !lowSpec;
  const P = (s: number, t: number): P2 => [f.cx + ax * s + nx * t, f.cz + az * s + nz * t];
  const toS = (x: number, z: number) => (x - f.cx) * ax + (z - f.cz) * az, toT = (x: number, z: number) => (x - f.cx) * nx + (z - f.cz) * nz;
  const base = (x: number, z: number) => railGround(x, z); // the ground as it was, before the pit
  const Y = (s: number, t: number, h: number) => { const [x, z] = P(s, t); return [x, base(x, z) + h, z]; };
  const hs = L / 2, ht = Wd / 2;
  const inLawn = (s: number, t: number) => s > LAWN.s0 && s < LAWN.s1 && t > LAWN.t0;
  const inside = (s: number, t: number) => Math.abs(s) < hs - 0.35 && Math.abs(t) < ht - 0.35;

  // the wave's ground: up its face, and solid behind it
  const R = WAVE.R, faceTop = 0.15 * R;
  const waveY = (s: number, t: number) => {
    if (Math.abs(t - WAVE.t) > WAVE.w / 2) return -1;
    const b = WAVE.s - s; // in front of its back line, toward the west
    if (b < -0.85 || b > R) return -1;
    if (b < faceTop) return 9;
    return R - Math.sqrt(Math.max(0, R * R - (R - b) * (R - b)));
  };
  // everything the board and Mane stand on, in park meters (relative to the street's grade)
  const phys = (s: number, t: number) => {
    let h = inLawn(s, t) ? 0 : surf(s, t);
    for (const b of BOXES) if (s >= b.s0 && s <= b.s1 && t >= b.t0 && t <= b.t1) h = Math.max(h, b.top);
    const w = waveY(s, t); if (w >= 0) h = Math.max(h, w);
    return h;
  };
  // the game's ground is measured from the dug ground under it
  const xs = [P(-hs, -ht), P(hs, -ht), P(hs, ht), P(-hs, ht)];
  SKATE_GROUNDS.push({
    x0: Math.min(...xs.map((q) => q[0])), x1: Math.max(...xs.map((q) => q[0])), z0: Math.min(...xs.map((q) => q[1])), z1: Math.max(...xs.map((q) => q[1])),
    at(x, z) {
      const s = toS(x, z), t = toT(x, z);
      if (Math.abs(s) > hs || Math.abs(t) > ht) return 0;
      return Math.max(0, base(x, z) - groundY(x, z) + phys(s, t));
    },
  });
  const rel = (s: number, t: number, h: number) => { const [x, z] = P(s, t); return base(x, z) - groundY(x, z) + h; };

  // ---- materials
  const conc = (() => {
    const img = A?.surf.sidewalk?.color ?? null;
    if (!img) return null;
    const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t;
  })();
  const M = {
    conc: new THREE.MeshStandardMaterial({ map: conc, vertexColors: true, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.7 }),
    steel: new THREE.MeshStandardMaterial({ map: waveTex(), color: '#e4e8ec', roughness: 0.22, metalness: 0.92, side: THREE.DoubleSide }),
    chain: new THREE.MeshStandardMaterial({ map: chainTex(), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6 }),
    wind: new THREE.MeshStandardMaterial({ color: '#2f6fc8', roughness: 0.85, side: THREE.DoubleSide }),
    walk: new THREE.MeshStandardMaterial({ color: '#cfcbc2', roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
  const gs: Record<string, G> = {};
  const g = (k: keyof typeof M) => (gs[k] ??= new G());
  const DECK = col('#d2cbbd'), BOWLK = col('#b8bfbc'), SUNKK = col('#c6bfb0'), BRICK = col('#c8632e'), STONE = col('#cfc8ba');

  // ---- the concrete: one surface over the whole park but the lawn, finer than the curves need
  {
    const st = lowSpec ? 0.8 : 0.5, ns = Math.ceil((2 * hs - 0.8) / st), nt = Math.ceil((2 * ht - 0.8) / st);
    const pos: number[] = [], colr: number[] = [], uv: number[] = [], idx: number[] = [];
    const vid = new Int32Array((ns + 1) * (nt + 1)).fill(-1);
    const sAt = (i: number) => -hs + 0.4 + (i * (2 * hs - 0.8)) / ns, tAt = (j: number) => -ht + 0.4 + (j * (2 * ht - 0.8)) / nt;
    const v = (i: number, j: number) => {
      const k = j * (ns + 1) + i; if (vid[k] >= 0) return vid[k];
      const s = sAt(i), t = tAt(j), h = inLawn(s, t) ? 0 : surf(s, t), [x, y, z] = Y(s, t, h + 0.03);
      pos.push(x, y, z); uv.push(x / 3, z / 3);
      const c = h < -0.05 ? (s > SUNK.s0 && s < SUNK.s1 && t < SUNK.t1 ? SUNKK : BOWLK) : DECK;
      const n = 0.94 + ((Math.sin(x * 1.7) * Math.cos(z * 1.3) + 1) * 0.03);
      colr.push(c.r * n, c.g * n, c.b * n);
      return (vid[k] = pos.length / 3 - 1);
    };
    for (let j = 0; j < nt; j++) for (let i = 0; i < ns; i++) {
      const sm = (sAt(i) + sAt(i + 1)) / 2, tm = (tAt(j) + tAt(j + 1)) / 2;
      if (inLawn(sm, tm)) continue;
      const a = v(i, j), b = v(i + 1, j), c = v(i + 1, j + 1), d = v(i, j + 1);
      idx.push(a, d, b, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    // a face could come out turned down; the plan's s/t frame may be mirrored in the world
    { const n = geo.getAttribute('normal'); let up = 0; for (let k = 0; k < n.count; k++) up += n.getY(k); if (up < 0) { for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]]; geo.setIndex(idx); geo.computeVertexNormals(); } }
    geo.computeBoundingSphere(); lean(geo);
    const me = new THREE.Mesh(geo, M.conc); me.receiveShadow = true; me.userData.abs = true; me.matrixAutoUpdate = false; me.updateMatrix(); root.add(me);
  }

  // ---- copings: steel pipe along every bowl lip (and a grind rail for each run of it)
  const rails: Rail[] = [];
  const pipe = (s0: number, t0: number, s1: number, t1: number, h: number, r: number, k: THREE.Color) => {
    const a = Y(s0, t0, h), b = Y(s1, t1, h), dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz); if (len < 0.01) return;
    const px = -dz / len * r, pz = dx / len * r;
    g('metal').quad([a[0] + px, a[1], a[2] + pz], [b[0] + px, b[1], b[2] + pz], [b[0], b[1] + r, b[2]], [a[0], a[1] + r, a[2]], [0, 0], [1, 0], [1, 1], [0, 1], [px, r, pz], k);
    g('metal').quad([a[0] - px, a[1], a[2] - pz], [b[0] - px, b[1], b[2] - pz], [b[0], b[1] + r, b[2]], [a[0], a[1] + r, a[2]], [0, 0], [1, 0], [1, 1], [0, 1], [-px, r, -pz], k);
  };
  const addRail = (s0: number, t0: number, s1: number, t1: number, h: number, kind: Rail['kind']) => {
    const [x0, z0] = P(s0, t0), [x1, z1] = P(s1, t1), hm = rel((s0 + s1) / 2, (t0 + t1) / 2, h);
    rails.push({ ax: x0, az: z0, bx: x1, bz: z1, h: hm, kind });
  };
  {
    const pipeK = col('#9aa0a4');
    const lip = (s: number, t: number) => { for (const b of BOWLS) if (bowlSd(b, s, t) < -0.25) return false; return true; };
    for (const b of BOWLS) for (const [cs, ct, r] of b.c) {
      const n = Math.max(12, Math.round(r * 5));
      let run: P2[] = [];
      const flush = () => {
        for (let k = 0; k + 1 < run.length; k++) pipe(run[k][0], run[k][1], run[k + 1][0], run[k + 1][1], 0.02, 0.05, pipeK);
        for (let k = 0; k + 1 < run.length; k += 2) { const e = run[Math.min(k + 2, run.length - 1)]; addRail(run[k][0], run[k][1], e[0], e[1], 0.04, 'coping'); }
        run = [];
      };
      for (let k = 0; k <= n; k++) {
        const a = (k / n) * Math.PI * 2;
        // step out onto the union's edge from this circle's own edge
        let s = cs + Math.cos(a) * r, t = ct + Math.sin(a) * r;
        for (let it = 0; it < 4; it++) { const d = bowlSd(b, s, t); s += Math.cos(a) * d; t += Math.sin(a) * d; }
        const ok = Math.abs(bowlSd(b, s, t)) < 0.15 && lip(s, t) && inside(s, t) && !inLawn(s, t);
        if (ok) run.push([s, t]); else flush();
      }
      flush();
    }
  }

  // ---- the stairs, ledges and pads: orange brick faces, a concrete top, a steel edge on the ledge
  for (const b of BOXES) {
    const c = [Y(b.s0, b.t0, 0), Y(b.s1, b.t0, 0), Y(b.s1, b.t1, 0), Y(b.s0, b.t1, 0)];
    const top = c.map((q) => [q[0], q[1] + b.top + 0.03, q[2]]), bot = c.map((q) => [q[0], q[1] + b.base, q[2]]);
    const face = b.face === 'brick' ? BRICK : STONE;
    g('paint').quad(top[0], top[1], top[2], top[3], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], STONE);
    for (let e = 0; e < 4; e++) {
      const e1 = (e + 1) % 4, mx = (c[e][0] + c[e1][0]) / 2 - (c[0][0] + c[2][0]) / 2, mz = (c[e][2] + c[e1][2]) / 2 - (c[0][2] + c[2][2]) / 2;
      g('paint').quad(bot[e], bot[e1], top[e1], top[e], [0, 0], [1, 0], [1, 1], [0, 1], [mx, 0, mz], face);
    }
  }
  // the hubba's grind edges, the stair lip, the manual pad
  addRail(-3.0, -5.7, 5.0, -5.7, 0.45, 'ledge'); addRail(-3.0, -4.9, 5.0, -4.9, 0.45, 'ledge');
  pipe(-3.0, -5.7, 5.0, -5.7, 0.43, 0.04, col('#8a9094')); pipe(-3.0, -4.9, 5.0, -4.9, 0.43, 0.04, col('#8a9094'));
  addRail(0.5, -12.0, 5.5, -12.0, -0.95, 'ledge'); addRail(0.5, -10.4, 5.5, -10.4, -0.95, 'ledge');
  // a flat bar on the deck, and one down on the sunken flat
  const flatBar = (s0: number, s1: number, t: number, h: number, hb: number) => {
    pipe(s0, t, s1, t, hb + h - 0.05, 0.05, col('#5a5e62'));
    for (const s of [s0 + 0.3, s1 - 0.3]) { const [x, y, z] = Y(s, t, hb); g('metal').cyl(x, y, z, 0.035, 0.035, h, 6, col('#5a5e62')); }
    addRail(s0, t, s1, t, hb + h, 'rail');
  };
  flatBar(-2.0, 6.0, -3.2, 0.42, 0);
  flatBar(1.0, 6.5, -8.0, 0.36, -SUNK.depth * 0.0); // along the top of the south bank
  // the brick retaining faces where the deck drops to the stairs' sides
  for (const t of [STAIR_T0, STAIR_T1]) {
    const a = Y(-5.4, t, 0), b = Y(-4.06, t, 0);
    g('paint').quad([a[0], a[1] - 1.2, a[2]], [b[0], b[1] - 1.2, b[2]], [b[0], b[1] + 0.05, b[2]], [a[0], a[1] + 0.05, a[2]], [0, 0], [1, 0], [1, 1], [0, 1], [nx * (t < -10 ? 1 : -1), 0, nz * (t < -10 ? 1 : -1)], BRICK);
  }

  // ---- the wave: a quarter pipe that keeps on curling, up past vertical and over the rider, polished steel
  {
    const segs = 34, thMax = Math.PI * 1.1;
    const fx = -ax, fz = -az; // it faces west
    const Q = (b: number, y: number, t: number) => { const [x, z] = P(WAVE.s, WAVE.t + t); return [x + fx * b, base(x, z) + y, z + fz * b]; };
    const inner: number[][][] = [], outer: number[][][] = [];
    for (let k = 0; k <= segs; k++) {
      const th = (k / segs) * thMax, u = th / thMax, thick = 0.04 + 0.62 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.05)), 0.8);
      const hw = (WAVE.w / 2) * (1 - 0.5 * u * u);
      const ib = R - R * Math.sin(th), iy = R - R * Math.cos(th);
      const ob = R - (R + thick) * Math.sin(th), oy = R - (R + thick) * Math.cos(th);
      inner.push([Q(ib, Math.max(0, iy) + 0.02, -hw), Q(ib, Math.max(0, iy) + 0.02, hw)]);
      outer.push([Q(ob, Math.max(0, oy), -hw), Q(ob, Math.max(0, oy), hw)]);
    }
    const st = g('steel');
    for (let k = 0; k < segs; k++) {
      const v0 = k / segs, v1 = (k + 1) / segs, th = ((k + 0.5) / segs) * thMax;
      const dirIn = [fx * Math.sin(th), Math.cos(th), fz * Math.sin(th)]; // the face looks in, toward the center
      st.quad(inner[k][0], inner[k][1], inner[k + 1][1], inner[k + 1][0], [0, v0], [1, v0], [1, v1], [0, v1], dirIn);
      st.quad(outer[k][0], outer[k][1], outer[k + 1][1], outer[k + 1][0], [0, v0], [1, v0], [1, v1], [0, v1], [-dirIn[0], -dirIn[1], -dirIn[2]]);
      for (const sd of [0, 1]) { const tx = Wd > 0 ? (sd ? 1 : -1) : 1; st.quad(inner[k][sd], inner[k + 1][sd], outer[k + 1][sd], outer[k][sd], [0, v0], [0.05, v0], [0.05, v1], [0, v1], [nx * tx, 0, nz * tx]); }
    }
    // the tip and the foot
    st.quad(inner[segs][0], inner[segs][1], outer[segs][1], outer[segs][0], [0, 1], [1, 1], [1, 1], [0, 1], [fx, -1, fz]);
    // the concrete pad it stands on
    const pad = [Y(WAVE.s - R - 1.2, WAVE.t - WAVE.w / 2 - 1.2, 0.05), Y(WAVE.s + 1.4, WAVE.t - WAVE.w / 2 - 1.2, 0.05), Y(WAVE.s + 1.4, WAVE.t + WAVE.w / 2 + 1.2, 0.05), Y(WAVE.s - R - 1.2, WAVE.t + WAVE.w / 2 + 1.2, 0.05)];
    g('paint').quad(pad[0], pad[1], pad[2], pad[3], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#bdb8ae'));
    addRail(WAVE.s - faceTop, WAVE.t - WAVE.w / 2 + 0.2, WAVE.s - faceTop, WAVE.t + WAVE.w / 2 - 0.2, waveY(WAVE.s - faceTop - 0.01, WAVE.t), 'coping');
  }

  // ---- the fence: chain-link round the park, the blue windscreen on the south side, two gates
  {
    const H = 1.9, postK = col('#a8acb0');
    const gates: [number, number, number][] = [[0, 1.0, 3.4], [2, -16.5, -14.0]]; // [side, from, to] along s: 0 south (by the lawn walk), 2 north (Avery)
    const corners: [number, number][] = [[-hs, ht], [hs, ht], [hs, -ht], [-hs, -ht]];
    for (let e = 0; e < 4; e++) {
      const [s0, t0] = corners[e], [s1, t1] = corners[(e + 1) % 4];
      const len = Math.hypot(s1 - s0, t1 - t0), us = (s1 - s0) / len, ut = (t1 - t0) / len;
      const gaps = gates.filter((q) => q[0] === e).map((q) => [Math.min(Math.abs(q[1] - s0), Math.abs(q[2] - s0)), Math.max(Math.abs(q[1] - s0), Math.abs(q[2] - s0))]);
      let d = 0; const runs: [number, number][] = [];
      for (const [a, b] of gaps.sort((p, q) => p[0] - q[0])) { runs.push([d, a]); d = b; }
      runs.push([d, len]);
      for (const [a, b] of runs) {
        if (b - a < 0.3) continue;
        const pa = P(s0 + us * a, t0 + ut * a), pb = P(s0 + us * b, t0 + ut * b), ya = base(pa[0], pa[1]), yb = base(pb[0], pb[1]);
        const n: P2 = [-(pb[1] - pa[1]), pb[0] - pa[0]];
        g('chain').quad([pa[0], ya + 0.05, pa[1]], [pb[0], yb + 0.05, pb[1]], [pb[0], yb + H, pb[1]], [pa[0], ya + H, pa[1]], [0, 0.1], [(b - a) / 0.5, 0.1], [(b - a) / 0.5, H / 0.5], [0, H / 0.5], [n[0], 0, n[1]]);
        if (e === 0) g('wind').quad([pa[0], ya + 0.1, pa[1]], [pb[0], yb + 0.1, pb[1]], [pb[0], yb + 1.5, pb[1]], [pa[0], ya + 1.5, pa[1]], [0, 0], [1, 0], [1, 1], [0, 1], [n[0], 0, n[1]]);
        const posts = Math.max(1, Math.round((b - a) / 3));
        for (let k = 0; k <= posts; k++) {
          const q = a + ((b - a) * k) / posts, [x, z] = P(s0 + us * q, t0 + ut * q), y = base(x, z);
          g('metal').cyl(x, y, z, 0.04, 0.04, H + 0.05, 6, postK); C.addCircle(x, z, 0.2);
        }
        for (let q = a + 0.5; q < b - 0.3; q += 0.5) { const [x, z] = P(s0 + us * q, t0 + ut * q); C.addCircle(x, z, 0.22); }
        // the top rail
        const ra = [pa[0], ya + H, pa[1]], rb = [pb[0], yb + H, pb[1]];
        g('metal').quad(ra, rb, [rb[0], rb[1] + 0.05, rb[2]], [ra[0], ra[1] + 0.05, ra[2]], [0, 0], [1, 0], [1, 1], [0, 1], [n[0], 0.3, n[1]], postK);
      }
    }
  }

  // ---- the lawn: the curved walk in from the south gate to the wave, the green benches, the shade trees
  {
    const walk = new G();
    const path: P2[] = [];
    for (let k = 0; k <= 16; k++) { const u = k / 16; path.push([2.2 + (WAVE.s - R - 0.2 - 2.2) * (1 - (1 - u) * (1 - u)) * 0.0 + (2.2 * (1 - u) + (LAWN.s0 + 0.9) * u) + Math.sin(u * Math.PI) * 2.4, ht - 0.2 + (LAWN.t0 + 0.4 - ht + 0.2) * u]); }
    for (let k = 0; k + 1 < path.length; k++) {
      const [s0, t0] = path[k], [s1, t1] = path[k + 1], l = Math.hypot(s1 - s0, t1 - t0), os = (-(t1 - t0) / l) * 1.1, ot = ((s1 - s0) / l) * 1.1;
      const q = [P(s0 - os, t0 - ot), P(s0 + os, t0 + ot), P(s1 + os, t1 + ot), P(s1 - os, t1 - ot)];
      walk.quad([q[0][0], 0.04, q[0][1]], [q[1][0], 0.04, q[1][1]], [q[2][0], 0.04, q[2][1]], [q[3][0], 0.04, q[3][1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0]);
    }
    const wm = walk.build(M.walk, false); root.add(wm); // draped (the lawn isn't dug)
    // green benches: two by the wave's pad, two on the lawn edge by the street section
    const bench = new G(), bk = col('#1e7a52');
    const benches: [number, number, number][] = [[LAWN.s0 + 1.6, LAWN.t0 + 1.4, 0], [LAWN.s0 + 5.6, LAWN.t0 + 1.4, 0], [4.0, LAWN.t0 + 1.2, 0]];
    for (const [s, t] of benches) {
      const [x, z] = P(s, t), F = { ox: x, oz: z, nx, nz, ux: -nz, uz: nx };
      bench.box(F, 0, 0, 0.42, 1.8, 0.06, 0.5, bk); bench.box(F, 0, 0.28, 0.5, 1.8, 0.4, 0.05, bk);
      for (const sd of [-1, 1]) bench.box(F, sd * 0.8, 0, 0, 0.06, 0.42, 0.5, col('#145a3c'));
      C.addCircle(x, z, 0.55); C.addCircle(x + ax * 0.6, z + az * 0.6, 0.45); C.addCircle(x - ax * 0.6, z - az * 0.6, 0.45);
    }
    const bm = bench.build(M.metal, shadow); root.add(bm);
    const kit = makeTreeKit(lowSpec);
    const trees = [[2.5, 6.5], [-3.6, 10.6], [6.4, 12.0]].map(([s, t], i) => { const [x, z] = P(s, t); C.addCircle(x, z, 0.4); return { x, z, kind: 'oak' as const, scale: 1.05 + i * 0.1, yaw: i * 2.1, tint: (i * 0.37) % 1 }; });
    for (const t of kit.bake(trees, shadow)) root.add(t);
  }

  for (const [k, gg] of Object.entries(gs)) {
    const me = gg.build(M[k as keyof typeof M], shadow && k !== 'chain' && k !== 'wind');
    me.userData.abs = true; root.add(me);
  }
  // every grindable to the board now (RAILS), and to the skate sessions' registry with the park itself
  RAILS.push(...rails);
  addEdges(rails.map((r): Edge => ({ ax: r.ax, az: r.az, bx: r.bx, bz: r.bz, h: r.h, kind: r.kind })));
  const [jx, jz] = P(LAWN.s0 + 3.0, LAWN.t0 - 1.6), [cx0, cz0] = P(0, 0);
  const box = (s0: number, t0: number, s1: number, t1: number): [number, number, number, number] => { const a = P(s0, t0), b = P(s1, t1); return [a[0], a[1], b[0], b[1]]; };
  addPark({
    id: 'tobey', name: 'TOBEY SKATE PARK', x: cx0, z: cz0, r: Math.hypot(hs, ht) + 1, start: { x: jx, z: jz, yaw: Math.atan2(-ax, -az) },
    gaps: [
      { name: 'TOBEY STAIRS', pts: 400, from: box(-8, STAIR_T0, -5.4, STAIR_T1), to: box(-4.06, STAIR_T0, 0, STAIR_T1) },
      { name: 'SNAKE TO DEEP END', pts: 600, from: box(-31, -12, -14, -4), to: box(-31, 5, -16, 14) },
    ],
  });
  const [sx, sz] = P(2.2, ht + 6);
  void centroid; void nearestOn; void rng; void canvas; void tex;
  return { root, spot: { x: sx, z: sz, yaw: Math.atan2(-nx, -nz) } };
}

// polished steel, scuffed and stickered low down, perforated in a scatter of round holes up high
function waveTex() {
  const [c, g] = canvas(256, 512);
  const gr = g.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, '#c8ccd2'); gr.addColorStop(0.5, '#f4f6f8'); gr.addColorStop(1, '#b8bec4');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 512);
  const R = rng(2670);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(90,96,104,${0.05 + R() * 0.08})`; g.fillRect(R() * 256, 380 + R() * 132, 8 + R() * 30, 1 + R() * 2); }
  for (let i = 0; i < 14; i++) { g.fillStyle = ['#e04040', '#f0c020', '#3060d0', '#ffffff', '#20a060'][i % 5]; g.fillRect(30 + R() * 190, 300 + R() * 150, 8 + R() * 10, 6 + R() * 8); }
  // the holes: clustered toward the top of the curl
  for (let i = 0; i < 200; i++) {
    const y = Math.pow(R(), 1.8) * 300, x = 10 + R() * 236, r = 1.5 + R() * 3;
    g.fillStyle = 'rgba(70,76,84,0.7)'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.arc(x - 0.6, y - 0.6, r * 0.45, 0, Math.PI * 2); g.fill();
  }
  return tex(c, false);
}
