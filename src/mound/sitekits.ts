// Site kits: the second layer on top of the district facades (kit.ts, kitcity.ts). The district decides how a building
// looks; the OpenStreetMap registry (registry.ts, tools/mound/osm_registry.py) decides what it is, and the site kit for
// that category dresses the lot around it: a gas station gets its canopy, pump islands, bollards, an ice chest and a
// price sign; a church a steeple and a letter board; a warehouse its dock doors and a parked trailer.
//
// Everything a kit adds is generated to suit the category, never real-world data: the pumps are where pumps would
// go, not where the real ones stand. The inspector (?inspect) says so next to the building's OSM record.
//
// Cost. The plans (where each piece goes, which colliders it adds) are worked out once when the world is built, and
// only the near chunks draw them, into the same per-material meshes as the kit buildings (one draw call a material
// per chunk). Far chunks draw nothing but a plain canopy slab, so a gas station doesn't read as a solid box from afar.
// Hero landmarks, the hand-surveyed kit blocks and the dressed Downtown facades are skipped entirely.
import * as THREE from 'three';
import { orientedRect, frame, W, rng, centroid, col, type Fr, type P2 } from './orangemound';
import { Tiles, site, type SignAtlas, type District } from './kit';
import type { RealData } from './real';
import type { Registry } from './registry';
import type { Colliders } from './collide';
import { brandOf, brandColors, brandSign, type BrandFont } from './brands';

export type Kit = 'gas' | 'church' | 'food' | 'store' | 'school' | 'warehouse' | 'auto' | 'parking' | 'brand';
export const KIT_NAMES: Record<Kit, string> = {
  gas: 'Gas station', church: 'Church', food: 'Restaurant / fast food', store: 'Corner store', school: 'School',
  warehouse: 'Warehouse / industrial', auto: 'Auto shop', parking: 'Parking lot', brand: 'Branded business',
};
// which kit a category gets
const KIT_OF: Record<string, Kit> = {
  gas_station: 'gas', church: 'church', fast_food: 'food', restaurant: 'food', cafe: 'food', bar: 'food', convenience: 'store',
  liquor: 'store', school: 'school', childcare: 'school', college: 'school', warehouse: 'warehouse', industrial: 'warehouse',
  storage: 'warehouse', auto: 'auto', car_wash: 'auto',
};
// what each kit adds, for the inspector: all of it generated
export const KIT_PIECES: Record<Kit, string> = {
  gas: 'canopy (mapped outline), pump islands, dispensers, bollards, under-canopy lights, ice chest, propane cage, air and water machine, price sign, parking stripes, light poles, dumpster',
  church: 'steeple and cross (Christian or unstated), letter-board sign with the mapped name',
  food: 'pylon sign with a trade word, drive-thru menu board and lane (fast food), patio tables, dumpster',
  store: 'bollards, ice chest, propane cage, trash can, security lights, pylon sign when set back, dumpster',
  school: 'flagpole, monument sign with the mapped name, bike rack, school bus when there is room',
  warehouse: 'loading dock doors, dock bumpers, dock lights, parked trailer when there is room, pallet stacks, dumpster',
  auto: 'roll-up service bay doors, tire stacks, oil drums',
  parking: 'stall stripes and light poles inside the mapped lot',
  brand: 'roadside sign in the brand bible style (pylon or monument, colors, lettering, slogan) when the building sits back from the street',
};
// a brand's look for the site pieces (brand bible: fictional design)
interface BK { bg: string; fg: string; accent: string; font: BrandFont; slogan: string; road: string }

// ---------------------------------------------------------------- district styling (Phase 4: the same kit, local look)
// fascia: the canopy band and pylon cabinets; base: what pylons and monument signs stand on; spire: steeple finish;
// bollard: the safety posts; age: older districts get duller, dirtier paint (a multiplier on the colors)
interface Style { fascia: string[]; base: 'brick' | 'stone' | 'block' | 'metal'; spire: string[]; bollard: string; age: number }
const STYLE: Record<District, Style> = {
  orangeMound: { fascia: ['#b8282e', '#1e4a8a', '#2f6a4a'], base: 'block', spire: ['#f2f0ea', '#5a5a5e'], bollard: '#e8c030', age: 0.86 },
  southMemphis: { fascia: ['#b8282e', '#1e2c50', '#e86a1a'], base: 'block', spire: ['#f2f0ea', '#5a5a5e'], bollard: '#e8c030', age: 0.84 },
  fairgrounds: { fascia: ['#1e4a8a', '#b8282e'], base: 'block', spire: ['#f2f0ea'], bollard: '#e8c030', age: 0.9 },
  cooperYoung: { fascia: ['#2a7a7a', '#8a3a6a', '#2f6a4a'], base: 'brick', spire: ['#f2f0ea', '#3a3a3e'], bollard: '#2a2c30', age: 0.95 },
  midtown: { fascia: ['#2f6a4a', '#1e2c50', '#5a1a1a'], base: 'brick', spire: ['#f2f0ea', '#3a3a3e'], bollard: '#2a2c30', age: 0.95 },
  overtonSquare: { fascia: ['#1e2c50', '#5a1a1a'], base: 'brick', spire: ['#f2f0ea', '#3a3a3e'], bollard: '#2a2c30', age: 1 },
  overtonPark: { fascia: ['#2f6a4a', '#1e2c50'], base: 'stone', spire: ['#3a3a3e', '#f2f0ea'], bollard: '#2a2c30', age: 1 },
  crosstown: { fascia: ['#1e2c50', '#b8282e'], base: 'brick', spire: ['#f2f0ea'], bollard: '#e8c030', age: 0.92 },
  medical: { fascia: ['#1e4a8a', '#3a3e42'], base: 'metal', spire: ['#f2f0ea'], bollard: '#9aa0a4', age: 1 },
  downtown: { fascia: ['#1a1a1c', '#3a3e42', '#1e2c50'], base: 'stone', spire: ['#3a3a3e'], bollard: '#2a2c30', age: 1 },
  beale: { fascia: ['#1a1a1c', '#5a1a1a'], base: 'brick', spire: ['#3a3a3e'], bollard: '#2a2c30', age: 0.95 },
  southMain: { fascia: ['#1a1a1c', '#2f6a4a'], base: 'brick', spire: ['#3a3a3e'], bollard: '#2a2c30', age: 0.95 },
  riverfront: { fascia: ['#1e2c50', '#3a3e42'], base: 'stone', spire: ['#f2f0ea'], bollard: '#2a2c30', age: 1 },
  mudIsland: { fascia: ['#1e4a8a', '#f4f0e4'], base: 'stone', spire: ['#f2f0ea'], bollard: '#9aa0a4', age: 1 },
  uptown: { fascia: ['#1e2c50', '#b8282e'], base: 'brick', spire: ['#f2f0ea'], bollard: '#e8c030', age: 0.92 },
};

const SW = 2.6; // the sidewalk (real.ts)
const area = (p: number[]) => { let s = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1]; return s / 2; };
const inside = (p: number[], x: number, z: number) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < p[j] + ((z - p[j + 1]) * (p[i] - p[j])) / (p[i + 1] - p[j + 1])) c = !c; return c; };
const v3 = (p: P2, y: number) => [p[0], y, p[1]];

// trade words for signs, for businesses with no brand; a brand shows its approved game name (brands.ts), never the
// real one
const signW = (word: string, min: number) => Math.max(min, Math.min(4.4, word.length * 0.3));
function tradeWord(cat: string, cuisine = '') {
  const c = cuisine.toLowerCase();
  if (cat === 'fast_food' || cat === 'restaurant') {
    if (/bbq|barbecue/.test(c)) return 'BAR-B-Q';
    if (/chicken|wings/.test(c)) return 'CHICKEN';
    if (/pizza/.test(c)) return 'PIZZA';
    if (/mexican|taco/.test(c)) return 'TACOS';
    if (/sandwich|sub/.test(c)) return 'SUBS';
    if (/seafood|fish/.test(c)) return 'FISH';
    if (/donut|coffee/.test(c)) return 'DONUTS';
    if (/ice_cream/.test(c)) return 'ICE CREAM';
    return cat === 'fast_food' ? 'BURGERS' : 'GRILL';
  }
  return ({ cafe: 'COFFEE', bar: 'BAR', convenience: 'MARKET', liquor: 'LIQUOR', gas_station: 'GAS' } as Record<string, string>)[cat] ?? 'OPEN';
}

type Draw = (T: Tiles) => void;
export interface SiteKits {
  canopies: Set<number>; // buildings this layer draws itself (pump canopies): no box, no footprint collider
  drawCanopy(T: Tiles, bi: number): void;
  farCanopy(box: (x: number, y: number, z: number, w: number, h: number, d: number, yaw: number, k: THREE.Color) => void, bi: number): void;
  dress(T: Tiles, bi: number): void;
  lots(T: Tiles, i: number, j: number): void;
  kitOf(bi: number): Kit | null;
  generated(bi: number): string[]; // what the kit actually placed here, for the inspector
  stats: Record<Kit, number>;
}

export function makeSiteKits(D: RealData, reg: Registry | null, o: {
  C: Colliders; skip: (bi: number) => boolean; districtAt: (x: number, z: number) => District; signs: SignAtlas; lowSpec: boolean; CH: number;
}): SiteKits {
  const { C, signs, lowSpec } = o;
  const stats = { gas: 0, church: 0, food: 0, store: 0, school: 0, warehouse: 0, auto: 0, parking: 0, brand: 0 } as Record<Kit, number>;
  const empty: SiteKits = { canopies: new Set(), drawCanopy() {}, farCanopy() {}, dress() {}, lots() {}, kitOf: () => null, generated: () => [], stats };
  if (!reg || reg.c.length !== D.buildings.length) return empty; // no registry, or one built for another map file

  // ---- lookups: roads (to find a building's front and keep props off the street) and building outlines
  const CELL = 50, gk = (a: number, b: number) => a * 100003 + b;
  const roadGrid = new Map<number, number[][]>();
  for (const r of D.roads) for (let i = 0; i + 3 < r.p.length; i += 2) {
    const s = [r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3], r.w / 2, r.k];
    const i0 = Math.floor((Math.min(s[0], s[2]) - 20) / CELL), i1 = Math.floor((Math.max(s[0], s[2]) + 20) / CELL), j0 = Math.floor((Math.min(s[1], s[3]) - 20) / CELL), j1 = Math.floor((Math.max(s[1], s[3]) + 20) / CELL);
    for (let a = i0; a <= i1; a++) for (let b = j0; b <= j1; b++) { const k = gk(a, b); (roadGrid.get(k) ?? roadGrid.set(k, []).get(k)!).push(s); }
  }
  const bldGrid = new Map<number, number[]>();
  D.buildings.forEach((b, bi) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = 0; k < b.p.length; k += 2) { x0 = Math.min(x0, b.p[k]); x1 = Math.max(x1, b.p[k]); z0 = Math.min(z0, b.p[k + 1]); z1 = Math.max(z1, b.p[k + 1]); }
    for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let c = Math.floor(z0 / CELL); c <= Math.floor(z1 / CELL); c++) { const k = gk(a, c); (bldGrid.get(k) ?? bldGrid.set(k, []).get(k)!).push(bi); }
  });
  // the nearest street edge to a point: distance past the curb, the segment, and the class
  const street = (x: number, z: number, maxK = 4) => {
    let best = { d: Infinity, x: 0, z: 0, k: 9, hw: 0 };
    for (const [ax, az, ex, ez, hw, k] of roadGrid.get(gk(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
      if (k > maxK) continue;
      const dx = ex - ax, dz = ez - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz) - hw;
      if (d < best.d) best = { d, x: px, z: pz, k, hw };
    }
    return best;
  };
  const inBuilding = (x: number, z: number, except = -1) => {
    for (const bi of bldGrid.get(gk(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) if (bi !== except && inside(D.buildings[bi].p, x, z)) return true;
    return false;
  };
  // is a disc of radius r at (x, z) clear: off the street and its sidewalk, out of every building, and clear of the
  // pieces placed so far (so they never stack). C.free can't be used here: it counts a building's whole bounding box
  // as taken, and the outline test is the real one
  const mine = new Map<number, number[][]>();
  const clear = (x: number, z: number, r: number, self = -1) => {
    if (street(x, z, 6).d < SW + r) return false;
    for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (inBuilding(x + dx, z + dz, self)) return false;
    for (let a = Math.floor((x - r) / 10) - 1; a <= Math.floor((x + r) / 10) + 1; a++) for (let c = Math.floor((z - r) / 10) - 1; c <= Math.floor((z + r) / 10) + 1; c++)
      for (const [x0, z0, x1, z1] of mine.get(gk(a, c)) ?? []) if (x - r < x1 && x + r > x0 && z - r < z1 && z + r > z0) return false;
    return true;
  };
  const claim = (x0: number, z0: number, x1: number, z1: number) => {
    for (let a = Math.floor(x0 / 10); a <= Math.floor(x1 / 10); a++) for (let c = Math.floor(z0 / 10); c <= Math.floor(z1 / 10); c++) { const k = gk(a, c); (mine.get(k) ?? mine.set(k, []).get(k)!).push([x0, z0, x1, z1]); }
  };
  const solid = (x: number, z: number, r: number, h = 1.2) => { claim(x - r, z - r, x + r, z + r); return C.addBox(x - r, z - r, x + r, z + r, h); };
  const post = (x: number, z: number, r: number) => { claim(x - r, z - r, x + r, z + r); return C.addCircle(x, z, r); };
  const box4 = (c4: P2[], h: number) => { const b = [Math.min(...c4.map((q) => q[0])), Math.min(...c4.map((q) => q[1])), Math.max(...c4.map((q) => q[0])), Math.max(...c4.map((q) => q[1]))]; claim(b[0], b[1], b[2], b[3]); C.addBox(b[0], b[1], b[2], b[3], h); };

  // a building's front: the side of its smallest rectangle facing the nearest street
  function front(bi: number, toward?: P2) {
    const bd = D.buildings[bi], r = orientedRect(bd.p);
    const q = street(r.cx, r.cz); if (!isFinite(q.d)) return null;
    if (toward) { q.x = toward[0]; q.z = toward[1]; } // a gas station's store faces its pumps, not the street
    const ux = (q.x - r.cx) / (Math.hypot(q.x - r.cx, q.z - r.cz) || 1), uz = (q.z - r.cz) / (Math.hypot(q.x - r.cx, q.z - r.cz) || 1);
    const e1: P2 = [Math.cos(r.yaw), Math.sin(r.yaw)], e2: P2 = [-Math.sin(r.yaw), Math.cos(r.yaw)];
    const d1 = e1[0] * ux + e1[1] * uz, d2 = e2[0] * ux + e2[1] * uz;
    let n: P2, Wf: number, Dp: number;
    if (Math.abs(d1) > Math.abs(d2)) { n = [e1[0] * Math.sign(d1), e1[1] * Math.sign(d1)]; Wf = r.d; Dp = r.w; } else { n = [e2[0] * Math.sign(d2), e2[1] * Math.sign(d2)]; Wf = r.w; Dp = r.d; }
    const F = frame(r.cx, r.cz, n[0], n[1]);
    // how deep the forecourt is: from the front wall to the back of the sidewalk, straight out
    let gap = 0; for (; gap < 40; gap += 0.5) { const [x, z] = W(F, 0, Dp / 2 + gap + 0.5); if (street(x, z, 6).d < SW) break; }
    return { F, Wf, Dp, gap, n, h: bd.h, cx: r.cx, cz: r.cz, k: q.k };
  }
  type Front = NonNullable<ReturnType<typeof front>>;
  // a spot in a building's own frame, if it's clear
  const spot = (f: Front, a: number, b: number, r: number, bi: number): P2 | null => { const p = W(f.F, a, b); return clear(p[0], p[1], r, bi) ? p : null; };

  // ---- pieces (each draws into a Tiles at world positions; y 0 is the ground, settle() bends it onto the terrain)
  const K = (h: string, age = 1) => col(h).multiplyScalar(age);
  const signQuad = (T: Tiles, c: P2, n: P2, y0: number, y1: number, w: number, text: string, bg: string, fg: string, font?: BrandFont) => {
    const u = signs.band(text, bg, fg, w / (y1 - y0), font), r: P2 = [n[1], -n[0]];
    const L: P2 = [c[0] - r[0] * w / 2, c[1] - r[1] * w / 2], Rr: P2 = [c[0] + r[0] * w / 2, c[1] + r[1] * w / 2];
    T.g('sign').quad(v3(L, y0), v3(Rr, y0), v3(Rr, y1), v3(L, y1), [u.u0, u.v0], [u.u1, u.v0], [u.u1, u.v1], [u.u0, u.v1], [n[0], 0, n[1]]);
  };
  const bollard = (T: Tiles, p: P2, k: string) => { T.g('paint').cyl(p[0], 0, p[1], 0.13, 0.13, 1.0, 8, col(k)); T.g('paint').cyl(p[0], 1.0, p[1], 0.13, 0.02, 0.08, 8, col(k)); };
  const dumpster = (T: Tiles, F: Fr, a: number, b: number, k: string) => {
    T.g('metal').box(F, a, b, 0.15, 1.9, 1.15, 1.25, col(k)); T.g('paint').box(F, a, b - 0.05, 1.3, 1.95, 0.08, 1.3, col('#2a2c30'));
    for (const s of [-1, 1]) T.g('metal').box(F, a + s * 0.8, b, 0, 0.12, 0.15, 1.1, col('#2a2c30'));
  };
  const iceChest = (T: Tiles, F: Fr, a: number, b: number, n: P2) => {
    T.g('paint').box(F, a, b, 0, 1.7, 1.15, 0.8, col('#f4f4f2'));
    T.g('paint').box(F, a, b, 0.75, 1.72, 0.32, 0.82, col('#1e5aa8'));
    signQuad(T, W(F, a, b + 0.41), n, 0.78, 1.04, 1.1, 'ICE', '#1e5aa8', '#ffffff');
  };
  const propane = (T: Tiles, F: Fr, a: number, b: number) => {
    T.g('metal').box(F, a, b, 0, 1.3, 1.5, 0.75, col('#a8aeb2'));
    for (let i = 0; i < 3; i++) { const [x, z] = W(F, a - 0.4 + i * 0.4, b + 0.42); T.g('paint').cyl(x, 0.1, z, 0.15, 0.15, 0.5, 6, col('#f0f0ec')); }
  };
  const trashCan = (T: Tiles, p: P2, k = '#3a4a3a') => T.g('metal').cyl(p[0], 0, p[1], 0.3, 0.27, 0.95, 8, col(k));
  // a pylon: one or two poles, a lit cabinet with a word, and an optional second panel (prices); faces both ways
  // along the street (t is the street direction), so it reads to traffic either way
  const pylon = (T: Tiles, p: P2, t: P2, h: number, w: number, word: string, s: Style, R: () => number, prices = false, bk: BK | null = null) => {
    const F = frame(p[0], p[1], t[0], t[1]);
    const baseK = s.base === 'brick' ? col('#b86a50').multiplyScalar(s.age) : s.base === 'stone' ? col('#d8d0c0') : s.base === 'block' ? col('#c8c4ba').multiplyScalar(s.age) : col('#5a5e62');
    T.g(s.base === 'metal' ? 'metal' : s.base === 'block' ? 'block' : s.base).box(F, 0, 0, 0, w * 0.6, 0.9, 0.9, baseK, 1.4);
    for (const sd of [-1, 1]) T.g('metal').box(F, sd * w * 0.22, 0, 0.9, 0.22, h - 0.9, 0.22, col('#5a5e62'));
    const fas = bk?.bg ?? s.fascia[Math.floor(R() * s.fascia.length)], ch = prices ? 1.6 : 1.3;
    T.g('paint').box(F, 0, 0, h, w + 0.2, ch + 0.2, 0.5, col(fas));
    for (const sd of [-1, 1]) {
      const n: P2 = [t[0] * sd, t[1] * sd], c = W(F, 0, sd * 0.26);
      signQuad(T, c, n, h + 0.1 + (prices ? 0.75 : 0), h + ch + 0.1, w, word, fas, bk?.fg ?? '#ffffff', bk?.font);
      if (prices) signQuad(T, c, n, h + 0.12, h + 0.72, w * 0.8, `${2 + Math.floor(R() * 2)}.${10 + Math.floor(R() * 89)}`, '#1a1a1c', '#ff4a3a');
    }
    if (prices) {
      // the regular / diesel price rows below
      T.g('paint').box(F, 0, 0, h - 1.0, w * 0.9, 0.95, 0.4, col('#1a1a1c'));
      for (const sd of [-1, 1]) signQuad(T, W(F, 0, sd * 0.21), [t[0] * sd, t[1] * sd], h - 0.95, h - 0.1, w * 0.85, `${3 + Math.floor(R() * 2)}.${10 + Math.floor(R() * 89)}`, '#1a1a1c', '#ffb030');
    } else if (bk?.slogan) {
      // the brand's slogan on a strip under the cabinet
      const sw = Math.max(w, Math.min(5.2, bk.slogan.length * 0.17));
      T.g('paint').box(F, 0, 0, h - 0.62, sw + 0.1, 0.56, 0.4, col(bk.accent));
      for (const sd of [-1, 1]) signQuad(T, W(F, 0, sd * 0.21), [t[0] * sd, t[1] * sd], h - 0.58, h - 0.1, sw, bk.slogan.toUpperCase(), bk.accent, bk.fg === bk.accent ? bk.bg : bk.fg === '#1a1a1a' ? '#1a1a1a' : '#ffffff');
    }
  };
  // a monument sign: a low base in the district's material and a panel in the brand's colors, name over slogan
  const monument = (T: Tiles, p: P2, n: P2, word: string, s: Style, bk: BK) => {
    const F = frame(p[0], p[1], n[0], n[1]), w = Math.max(signW(word, 2.8), Math.min(4.6, bk.slogan.length * 0.15)) + 0.4;
    const baseM = s.base === 'metal' ? 'block' : s.base, baseK = baseM === 'brick' ? col('#b86a50').multiplyScalar(s.age) : baseM === 'stone' ? col('#d8d0c0') : col('#c8c4ba').multiplyScalar(s.age);
    T.g(baseM).box(F, 0, 0, 0, w + 0.3, 0.6, 0.7, baseK, 1.4);
    T.g('paint').box(F, 0, 0, 0.6, w, 1.6, 0.45, col(bk.bg));
    for (const sd of [-1, 1]) {
      const nn: P2 = [n[0] * sd, n[1] * sd], c = W(F, 0, sd * 0.235);
      signQuad(T, c, nn, 1.3, 2.1, w - 0.2, word, bk.bg, bk.fg, bk.font);
      if (bk.slogan) signQuad(T, c, nn, 0.75, 1.2, w - 0.2, bk.slogan.toUpperCase(), bk.bg, bk.accent === bk.bg ? bk.fg : bk.accent);
    }
  };
  // a canopy over pump islands in its own frame (a along the long side); clearance 4.8 m like the real ones
  const canopyAt = (T: Tiles, F: Fr, L: number, S: number, s: Style, R: () => number, islands: boolean, bk: BK | null = null) => {
    const fas = bk?.bg ?? s.fascia[Math.floor(R() * s.fascia.length)], stripeK = bk?.accent ?? '#f4f2ec', age = bk ? 1 : s.age;
    // the concrete apron the pumps stand on (the map rarely has the lot itself)
    { const a = L / 2 + 3, b = S / 2 + 3, c = [W(F, -a, -b), W(F, a, -b), W(F, a, b), W(F, -a, b)]; T.g('drive').quad(v3(c[0], 0.02), v3(c[1], 0.02), v3(c[2], 0.02), v3(c[3], 0.02), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0]); }
    T.g('paint').box(F, 0, 0, 4.8, L, 0.9, S, K(fas, age));
    T.g('paint').box(F, 0, 0, 5.12, L + 0.06, 0.18, S + 0.06, col(stripeK)); // the stripe round the band (white, or the brand's accent)
    T.g('paint').box(F, 0, 0, 4.76, L - 0.1, 0.04, S - 0.1, col('#e8e8e4'), 1, true); // the underside
    for (let a = -L / 2 + 2; a <= L / 2 - 2; a += 3.6) for (let b = -S / 2 + 1.8; b <= S / 2 - 1.8; b += 3.4) T.g('lamp').box(F, a, b, 4.7, 1.1, 0.06, 0.6);
    if (!islands) return;
    const n = Math.max(1, Math.round(L / 7.5)), il = Math.max(2.6, Math.min(S - 2.4, 5.4));
    for (let i = 0; i < n; i++) {
      const a = -L / 2 + (L * (i + 0.5)) / n;
      T.g('paint').box(F, a, 0, 0, 1.3, 0.18, il, col('#c8c6c0'), 1);
      for (const sd of [-1, 1]) {
        // a dispenser each side of the middle, a column at each end, bollards past them
        T.g('paint').box(F, a, sd * il * 0.18, 0.18, 0.75, 1.7, 0.95, col('#ececea'));
        T.g('paint').box(F, a, sd * il * 0.18, 1.55, 0.78, 0.3, 0.98, K(fas, age));
        for (const fa of [-1, 1]) T.g('lamp').box(F, a + fa * 0.39, sd * il * 0.18, 1.0, 0.03, 0.32, 0.5);
        const hp = W(F, a + 0.38, sd * il * 0.18 + 0.25); T.g('metal').cyl(hp[0], 0.6, hp[1], 0.03, 0.03, 0.9, 4, col('#1a1a1a')); // a hose
        T.g('paint').box(F, a, sd * (il / 2 - 0.35), 0.18, 0.4, 4.62, 0.4, col('#f2f0ea'));
        const [bx, bz] = W(F, a, sd * (il / 2 + 0.25)); bollard(T, [bx, bz], s.bollard);
      }
    }
  };

  // ---- plans
  const plans = new Map<number, Draw>(), kitOf = new Map<number, Kit>(), placed = new Map<number, string[]>();
  const canopies = new Set<number>(), canopyStyle = new Map<number, { F: Fr; L: number; S: number; s: Style; seed: number; bk: BK | null }>();
  const add = (bi: number, kit: Kit, draw: Draw, pieces: string[]) => { plans.set(bi, draw); kitOf.set(bi, kit); placed.set(bi, pieces); stats[kit]++; };
  const styleAt = (x: number, z: number) => STYLE[o.districtAt(x, z)] ?? STYLE.midtown;
  const nameOf = (bi: number) => {
    const bd = D.buildings[bi]; if (bd.n) return bd.n;
    const [cx, cz] = centroid(bd.p);
    return D.pois.find((q) => Math.abs(q.x - cx) < 60 && Math.abs(q.z - cz) < 60 && inside(bd.p, q.x, q.z))?.n ?? null;
  };
  const cuisineOf = (bi: number) => { const bd = D.buildings[bi], [cx, cz] = centroid(bd.p); return D.pois.find((q) => q.c && Math.abs(q.x - cx) < 60 && Math.abs(q.z - cz) < 60 && inside(bd.p, q.x, q.z))?.c ?? ''; };
  const cat = (bi: number) => reg.cats[reg.c[bi]];
  // the brand bible's look for a building's brand, or null
  const bkOf = (bi: number): BK | null => { const b = brandOf(D, bi); if (!b) return null; return { ...brandColors(b), font: b.font, slogan: b.slogan, road: b.road }; };
  const signed = new Set<number>(); // buildings that got a roadside sign

  // the canopy's own frame: a along its long side
  const canopyFrame = (bi: number) => {
    const r = orientedRect(D.buildings[bi].p), long = r.w >= r.d, L = Math.max(r.w, r.d), S = Math.min(r.w, r.d);
    const lx = long ? Math.cos(r.yaw) : -Math.sin(r.yaw), lz = long ? Math.sin(r.yaw) : Math.cos(r.yaw);
    return { F: frame(r.cx, r.cz, lz, -lx), L, S, cx: r.cx, cz: r.cz };
  };

  // 1. gas stations (the registry's sites: a store, its canopies)
  for (const st of reg.sites) {
    if (st.k !== 'gas') continue;
    if ((st.s >= 0 && o.skip(st.s)) || st.c.some((c) => o.skip(c))) continue;
    for (const cb of st.c) {
      const cf = canopyFrame(cb); if (cf.S < 4 || cf.L < 5) continue;
      canopies.add(cb); kitOf.set(cb, 'gas');
      const cbk = bkOf(st.s >= 0 ? st.s : cb) ?? bkOf(cb);
      canopyStyle.set(cb, { F: cf.F, L: cf.L, S: cf.S, s: styleAt(cf.cx, cf.cz), seed: cb * 13 + 7, bk: cbk });
      placed.set(cb, [cbk ? 'canopy in the brand bible colors (mapped outline, height generated)' : 'canopy (mapped outline, height generated)', 'pump islands and dispensers', 'bollards', 'under-canopy lights']);
      // islands are solid; the canopy itself isn't (you drive under it)
      const n = Math.max(1, Math.round(cf.L / 7.5)), il = Math.max(2.6, Math.min(cf.S - 2.4, 5.4));
      for (let i = 0; i < n; i++) { const a = -cf.L / 2 + (cf.L * (i + 0.5)) / n; for (const b of [-il / 4, il / 4]) { const [x, z] = W(cf.F, a, b); solid(x, z, 0.7, 1.8); } for (const sd of [-1, 1]) { const [x, z] = W(cf.F, a, sd * (il / 2 + 0.25)); post(x, z, 0.2); } }
    }
    if (st.s < 0) continue;
    const cc = st.c.length ? orientedRect(D.buildings[st.c[0]].p) : null;
    const f = front(st.s, cc ? [cc.cx, cc.cz] : undefined); if (!f) continue;
    const bi = st.s, R = rng(bi * 13 + 7), s = styleAt(f.cx, f.cz), pieces: string[] = [], ops: Draw[] = [];
    // a fuel POI with no canopy mapped: a generated one out front, if the forecourt is deep enough
    if (!st.c.length && f.gap >= 13) {
      const L = Math.min(Math.max(f.Wf, 10), 20), S = 7.5, b = f.Dp / 2 + Math.min(f.gap - 4.5, 9);
      const ok = [-L / 2, 0, L / 2].every((a) => spot(f, a, b, 1, bi));
      if (ok) {
        const [x, z] = W(f.F, 0, b), Fc = frame(x, z, f.n[0], f.n[1]);
        const gbk = bkOf(bi); ops.push((T) => canopyAt(T, Fc, L, S, s, rng(bi), true, gbk));
        const n = Math.max(1, Math.round(L / 7.5)); for (let i = 0; i < n; i++) { const [ix, iz] = W(Fc, -L / 2 + (L * (i + 0.5)) / n, 0); solid(ix, iz, 0.8, 1.8); }
        pieces.push('canopy and pump islands (generated: no canopy is mapped here)');
      }
    }
    storeProps(bi, f, R, s, true, ops, pieces);
    add(bi, 'gas', (T) => ops.forEach((d) => d(T)), pieces);
  }

  // the shop front pieces shared by gas station stores and corner stores
  function storeProps(bi: number, f: Front, R: () => number, s: Style, gas: boolean, ops: Draw[], pieces: string[]) {
    const fb = f.Dp / 2;
    if (f.gap >= 1.6) {
      const ice = spot(f, -f.Wf / 2 + 1.2, fb + 0.55, 0.7, bi); if (ice) { ops.push((T) => iceChest(T, f.F, -f.Wf / 2 + 1.2, fb + 0.45, f.n)); solid(ice[0], ice[1], 0.8); pieces.push('ice chest'); }
      const pr = spot(f, f.Wf / 2 - 1.0, fb + 0.5, 0.6, bi); if (pr) { ops.push((T) => propane(T, f.F, f.Wf / 2 - 1.0, fb + 0.45)); solid(pr[0], pr[1], 0.7); pieces.push('propane cage'); }
      const bl: P2[] = [];
      for (let a = -f.Wf / 2 + 2.6; a <= f.Wf / 2 - 2.4; a += 1.6) { const p = spot(f, a, fb + 1.1, 0.2, bi); if (p) bl.push(p); }
      if (bl.length) { ops.push((T) => bl.forEach((p) => bollard(T, p, s.bollard))); bl.forEach((p) => post(p[0], p[1], 0.18)); pieces.push(`${bl.length} bollards`); }
      const tc = spot(f, R() < 0.5 ? -1.6 : 1.6, fb + 0.5, 0.35, bi); if (tc) { ops.push((T) => trashCan(T, tc)); post(tc[0], tc[1], 0.32); }
    }
    // security lights on the front wall
    ops.push((T) => { for (const a of [-f.Wf / 2 + 1, f.Wf / 2 - 1]) T.g('lamp').box(f.F, a, f.Dp / 2 + 0.12, Math.min(f.h - 0.4, 3.6), 0.35, 0.18, 0.22); });
    if (gas) {
      for (const sd of [-1, 1]) {
        const p = spot(f, sd * (f.Wf / 2 + 0.9), fb - 1.2, 0.5, bi);
        if (p) { ops.push((T) => { T.g('paint').box(f.F, sd * (f.Wf / 2 + 0.9), fb - 1.2, 0, 0.6, 1.35, 0.5, col('#c8282e')); T.g('paint').box(f.F, sd * (f.Wf / 2 + 0.9), fb - 1.2, 1.35, 0.62, 0.2, 0.52, col('#1e5aa8')); }); solid(p[0], p[1], 0.4); pieces.push('air and water machine'); break; }
      }
    }
    // stalls along the front, if the forecourt is a parking strip
    if (f.gap >= 6.5) {
      const lines: [P2, P2][] = [];
      for (let a = -f.Wf / 2 + 0.5; a <= f.Wf / 2 - 0.5; a += 2.75) { const p0 = W(f.F, a, fb + 1.6), p1 = W(f.F, a, fb + 6.4); if (clear(p0[0], p0[1], 0.1, bi) && clear(p1[0], p1[1], 0.1, bi)) lines.push([p0, p1]); }
      if (lines.length >= 2) { ops.push((T) => lines.forEach(([a, b]) => stripe(T, a, b, 0.12))); pieces.push(`${lines.length - 1} parking stalls`); }
    }
    // the pylon at the street, by the corner with room
    if (f.gap >= 3) {
      for (const sd of [1, -1]) {
        const a = sd * (f.Wf / 2 + 1.5), b = f.Dp / 2 + f.gap - 1.3, p = spot(f, a, b, 0.9, bi);
        if (!p) continue;
        const t: P2 = [-f.n[1], f.n[0]];
        const word = (brandSign(D, bi) ?? (gas ? 'GAS' : tradeWord(cat(bi)))).toUpperCase();
        const bk = bkOf(bi); signed.add(bi);
        ops.push((T) => pylon(T, p, t, gas ? 5.4 : 4.6, signW(word, 2.6), word, s, rng(bi * 3 + 1), gas, bk)); solid(p[0], p[1], 0.8, 6);
        pieces.push(gas ? `price sign "${word}" (prices made up)` : `pylon sign "${word}"`); break;
      }
    }
    // a dumpster out back
    for (const a of [f.Wf / 2 - 1.5, -f.Wf / 2 + 1.5, 0]) {
      const p = spot(f, a, -f.Dp / 2 - 1.6, 1.1, bi);
      if (p) { const k = R() < 0.5 ? '#2f5a3a' : '#2a4a7a'; ops.push((T) => dumpster(T, frame(p[0], p[1], -f.n[0], -f.n[1]), 0, 0, k)); solid(p[0], p[1], 1.0, 1.4); pieces.push('dumpster'); break; }
    }
    // lot lights
    if (f.gap >= 8) for (const sd of [-1, 1]) { const p = spot(f, sd * (f.Wf / 2 + 0.5), f.Dp / 2 + f.gap - 1, 0.3, bi); if (p) { ops.push((T) => site.lightPole(T, p[0], p[1], 7.5, Math.atan2(-f.n[1], -f.n[0]))); post(p[0], p[1], 0.2); } }
  }
  function stripe(T: Tiles, a: P2, b: P2, w: number) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / len * w / 2, nz = (b[0] - a[0]) / len * w / 2;
    T.g('stripe').quad([a[0] + nx, 0.03, a[1] + nz], [a[0] - nx, 0.03, a[1] - nz], [b[0] - nx, 0.03, b[1] - nz], [b[0] + nx, 0.03, b[1] + nz], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0]);
  }

  // 2. every other building, by its category
  D.buildings.forEach((bd, bi) => {
    if (plans.has(bi) || canopies.has(bi) || o.skip(bi)) return;
    const c = cat(bi), kit = KIT_OF[c]; if (!kit || kit === 'gas') return;
    const ar = Math.abs(area(bd.p)); if (ar < 30) return;
    const f = front(bi); if (!f) return;
    const R = rng(bi * 13 + 7), s = styleAt(f.cx, f.cz), ops: Draw[] = [], pieces: string[] = [];
    switch (kit) {
      case 'church': church(bi, f, R, s, ops, pieces); break;
      case 'food': food(bi, c, f, R, s, ops, pieces); break;
      case 'store': storeProps(bi, f, R, s, false, ops, pieces); break;
      case 'school': school(bi, c, f, R, s, ops, pieces); break;
      case 'warehouse': if (ar < 250 && c !== 'storage') return; warehouse(bi, f, R, s, ops, pieces); break;
      case 'auto': auto(bi, f, R, s, ops, pieces); break;
    }
    if (ops.length) add(bi, kit, (T) => ops.forEach((d) => d(T)), pieces);
  });

  // 3. a branded business with no kit sign yet: its roadside sign from the brand bible (pylon or monument) when the
  // building sits back from the street; walls and footprint stay as mapped
  D.buildings.forEach((bd, bi) => {
    if (signed.has(bi) || canopies.has(bi) || o.skip(bi)) return;
    const bk = bkOf(bi); if (!bk) return;
    const f = front(bi); if (!f || f.gap < 2.5) return;
    const word = brandSign(D, bi)!.toUpperCase(), s = styleAt(f.cx, f.cz), ops: Draw[] = [], pieces: string[] = [];
    const tall = bk.road === 'pylon' && f.gap >= 4;
    for (const a of tall ? [f.Wf / 2 + 1.5, -f.Wf / 2 - 1.5] : [f.Wf / 2 - 2.5, 0, -f.Wf / 2 + 2.5]) {
      const p = spot(f, a, f.Dp / 2 + f.gap - (tall ? 1.3 : 1.0), tall ? 0.9 : 2.0, bi); if (!p) continue;
      if (tall) { ops.push((T) => pylon(T, p, [-f.n[1], f.n[0]], 5.0, signW(word, 2.8), word, s, rng(bi * 3 + 1), false, bk)); solid(p[0], p[1], 0.8, 6); pieces.push(`brand pylon "${word}" with slogan`); }
      else { ops.push((T) => monument(T, p, f.n, word, s, bk)); solid(p[0], p[1], 2.2, 2.2); pieces.push(`brand monument sign "${word}" with slogan`); }
      signed.add(bi); break;
    }
    if (!ops.length) return;
    const prev = plans.get(bi);
    if (prev) { plans.set(bi, (T) => { prev(T); ops.forEach((d) => d(T)); }); placed.get(bi)?.push(...pieces); }
    else add(bi, 'brand', (T) => ops.forEach((d) => d(T)), pieces);
  });

  function church(bi: number, f: Front, R: () => number, s: Style, ops: Draw[], pieces: string[]) {
    const bd = D.buildings[bi], name = nameOf(bi);
    // a steeple: not on the big domed or towered ones (they're tagged with their own tiers), not on tall blocks
    const rel = (name ?? '').toLowerCase();
    const christian = !/mosque|masjid|islamic|synagogue|temple|kingdom hall/.test(rel);
    if (christian && !bd.t && bd.r !== 4 && bd.r !== 5 && f.Wf >= 7 && f.Dp >= 9 && bd.h <= 18) {
      const tw = Math.max(2.6, Math.min(4.4, f.Wf * 0.24)), a = f.Wf > 22 ? (R() < 0.5 ? -1 : 1) * (f.Wf / 2 - tw / 2 - 0.3) : 0, b = f.Dp / 2 - tw / 2 + 0.4;
      const H = bd.h + 3.2 + R() * 2, spireH = tw * (1.6 + R() * 0.8), brick = R() < 0.55;
      const wallK = brick ? col('#c08a70').multiplyScalar(s.age) : col('#f2f0ea'), spireK = col(s.spire[Math.floor(R() * s.spire.length)]);
      ops.push((T) => {
        T.g(brick ? 'brick' : 'paint').box(f.F, a, b, 0, tw, H, tw, wallK, 1.4);
        T.g('paint').box(f.F, a, b, H - 0.05, tw + 0.3, 0.25, tw + 0.3, col('#f2f0ea'));
        // the belfry: a dark louvered opening each side
        for (const [da, db] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) T.g('paint').box(f.F, a + da * (tw / 2 + 0.01), b + db * (tw / 2 + 0.01), H - 2.6, da ? 0.04 : tw * 0.45, 1.8, db ? 0.04 : tw * 0.45, col('#2a2420'));
        // the spire: four faces to a point
        const c = [W(f.F, a - tw / 2, b - tw / 2), W(f.F, a + tw / 2, b - tw / 2), W(f.F, a + tw / 2, b + tw / 2), W(f.F, a - tw / 2, b + tw / 2)], tip = W(f.F, a, b), y0 = H + 0.2;
        for (let e = 0; e < 4; e++) { const p = c[e], q = c[(e + 1) % 4], m: P2 = [(p[0] + q[0]) / 2 - tip[0], (p[1] + q[1]) / 2 - tip[1]]; T.g('paint').tri(v3(p, y0), v3(q, y0), v3(tip, y0 + spireH), [0, 0], [1, 0], [0.5, 1], [m[0], 0.4, m[1]], spireK); }
        // the cross
        T.g('paint').box(f.F, a, b, y0 + spireH - 0.1, 0.14, 1.6, 0.14, col('#e8d8a0'));
        T.g('paint').box(f.F, a, b, y0 + spireH + 0.85, 0.8, 0.14, 0.14, col('#e8d8a0'));
      });
      pieces.push('steeple and cross');
    }
    // the letter board at the street with the church's mapped name (churches keep their real names)
    if (f.gap >= 2 && name) {
      const sd = R() < 0.5 ? -1 : 1;
      for (const a of [sd * (f.Wf / 2 - 2), 0, -sd * (f.Wf / 2 - 2)]) {
        const p = spot(f, a, f.Dp / 2 + f.gap - 0.9, 1.6, bi); if (!p) continue;
        const F = frame(p[0], p[1], f.n[0], f.n[1]);
        ops.push((T) => {
          const baseM = s.base === 'metal' ? 'brick' : s.base;
          T.g(baseM).box(F, 0, 0, 0, 3.4, 0.6, 0.5, baseM === 'brick' ? col('#b86a50').multiplyScalar(s.age) : col('#d8d0c0'), 1.4);
          T.g('paint').box(F, 0, 0, 0.6, 3.2, 1.5, 0.3, col('#f4f2ec'));
          signQuad(T, W(F, 0, 0.16), f.n, 1.4, 1.95, 3.0, name.toUpperCase(), '#f4f2ec', '#1e2c50');
          signQuad(T, W(F, 0, 0.16), f.n, 0.75, 1.3, 3.0, 'ALL ARE WELCOME', '#f4f2ec', '#5a1a1a');
        });
        solid(p[0], p[1], 1.6, 2.1); pieces.push('letter-board sign (mapped name)'); break;
      }
    }
  }

  function food(bi: number, c: string, f: Front, R: () => number, s: Style, ops: Draw[], pieces: string[]) {
    const word = (brandSign(D, bi) ?? tradeWord(c, cuisineOf(bi))).toUpperCase(), fb = f.Dp / 2;
    if (c === 'fast_food') {
      // the drive-thru: a lane down the side with room, a menu board and speaker, arrows on the pavement
      for (const sd of [1, -1]) {
        const a = sd * (f.Wf / 2 + 2.2), ok = [-f.Dp / 2 + 1, 0, f.Dp / 2 - 1].every((b) => spot(f, a, b, 1.2, bi));
        if (!ok) continue;
        const mb = spot(f, sd * (f.Wf / 2 + 4.0), -f.Dp / 4, 0.5, bi);
        ops.push((T) => {
          for (const b of [-f.Dp / 4, f.Dp / 4]) { const p0 = W(f.F, a, b - 1.2), p1 = W(f.F, a, b + 0.6); stripe(T, p0, p1, 0.18); const tip = W(f.F, a, b + 1.3), l = W(f.F, a - 0.5, b + 0.6), r = W(f.F, a + 0.5, b + 0.6); T.g('stripe').tri(v3(l, 0.03), v3(r, 0.03), v3(tip, 0.03), [0, 0], [1, 0], [0.5, 1], [0, 1, 0]); }
          if (mb) {
            const F = frame(mb[0], mb[1], -sd * f.F.ux, -sd * f.F.uz);
            T.g('metal').box(F, 0, 0, 0, 0.3, 0.6, 0.3, col('#3a3e42'));
            T.g('paint').box(F, 0, 0, 0.6, 2.2, 1.7, 0.25, col('#1a1a1c'));
            T.g('lamp').box(F, 0, 0.13, 0.75, 1.9, 1.4, 0.02);
            const [sx, sz] = W(f.F, sd * (f.Wf / 2 + 3.4), -f.Dp / 4 + 2); T.g('metal').cyl(sx, 0, sz, 0.08, 0.08, 1.3, 6, col('#3a3e42')); T.g('paint').box(frame(sx, sz, 1, 0), 0, 0, 1.3, 0.4, 0.5, 0.25, col('#1a1a1c'));
          }
        });
        if (mb) solid(mb[0], mb[1], 1.0, 2.4);
        pieces.push('drive-thru lane' + (mb ? ', menu board and speaker' : '')); break;
      }
    }
    // patio tables out front (umbrellas, except at bars)
    if (f.gap >= 3) {
      const tabs: P2[] = [];
      for (let a = -f.Wf / 2 + 2; a <= f.Wf / 2 - 2 && tabs.length < (c === 'fast_food' ? 2 : 3); a += 3.2) { const p = spot(f, a, fb + 1.5, 1.0, bi); if (p) tabs.push(p); }
      const umbK = col(s.fascia[Math.floor(R() * s.fascia.length)]);
      if (tabs.length) {
        ops.push((T) => tabs.forEach((p) => {
          T.g('metal').cyl(p[0], 0, p[1], 0.06, 0.06, 0.74, 5, col('#3a3e42')); T.g('metal').cyl(p[0], 0.72, p[1], 0.45, 0.45, 0.05, 8, col('#4a4e52'));
          for (const [dx, dz] of [[0.8, 0], [-0.8, 0]]) T.g('metal').box(frame(p[0] + dx * f.F.ux, p[1] + dx * f.F.uz, f.n[0], f.n[1]), 0, 0, 0, 0.4, 0.45, 0.4, col('#4a4e52'));
          if (c !== 'bar') { T.g('metal').cyl(p[0], 0.77, p[1], 0.025, 0.025, 1.5, 4, col('#d8d8d4')); T.g('awning').cyl(p[0], 2.0, p[1], 1.25, 0.05, 0.4, 8, umbK); }
        }));
        tabs.forEach((p) => post(p[0], p[1], 0.5)); pieces.push(`${tabs.length} patio tables`);
      }
    }
    // a pylon sign where the building sits back from a big street
    if (f.gap >= 7 || (c === 'fast_food' && f.gap >= 3)) {
      for (const sd of [1, -1]) {
        const p = spot(f, sd * (f.Wf / 2 + 1.2), fb + f.gap - 1.3, 0.9, bi); if (!p) continue;
        const bk = bkOf(bi); signed.add(bi);
        ops.push((T) => pylon(T, p, [-f.n[1], f.n[0]], c === 'fast_food' ? 6.5 : 4.5, signW(word, 3.0), word, s, rng(bi * 3 + 1), false, bk)); solid(p[0], p[1], 0.8, 7);
        pieces.push(`pylon sign "${word}"`); break;
      }
    }
    for (const a of [f.Wf / 2 - 1.5, -f.Wf / 2 + 1.5]) {
      const p = spot(f, a, -f.Dp / 2 - 1.6, 1.1, bi);
      if (p) { ops.push((T) => dumpster(T, frame(p[0], p[1], -f.n[0], -f.n[1]), 0, 0, '#2a4a7a')); solid(p[0], p[1], 1.0, 1.4); pieces.push('dumpster'); break; }
    }
  }

  function school(bi: number, c: string, f: Front, R: () => number, s: Style, ops: Draw[], pieces: string[]) {
    const name = nameOf(bi), fb = f.Dp / 2;
    if (f.gap >= 2.5 && c !== 'college') {
      const p = spot(f, -f.Wf / 2 + 3, fb + Math.min(f.gap * 0.5, 6), 0.5, bi);
      if (p) {
        ops.push((T) => {
          T.g('paint').box(frame(p[0], p[1], 1, 0), 0, 0, 0, 0.9, 0.3, 0.9, col('#c8c4ba'));
          T.g('metal').cyl(p[0], 0.3, p[1], 0.08, 0.05, 9, 6, col('#d8dcdc'));
          const F = frame(p[0], p[1], f.n[0], f.n[1]);
          // the flag: stripes and a blue canton, flying off to the side
          for (let k = 0; k < 7; k++) T.g('paint').box(F, 0.85, 0, 8.4 - k * 0.14, 1.6, 0.14, 0.03, col(k % 2 ? '#f4f2ec' : '#b22234'));
          T.g('paint').box(F, 0.42, 0.01, 7.9, 0.7, 0.56, 0.035, col('#3c3b6e'));
        });
        post(p[0], p[1], 0.45); pieces.push('flagpole');
      }
    }
    if (f.gap >= 2 && name) {
      const p = spot(f, f.Wf / 4, fb + f.gap - 1.0, 1.8, bi);
      if (p) {
        const F = frame(p[0], p[1], f.n[0], f.n[1]), baseM = s.base === 'metal' ? 'brick' : s.base;
        ops.push((T) => {
          T.g(baseM).box(F, 0, 0, 0, 4.0, 1.6, 0.6, baseM === 'brick' ? col('#b86a50').multiplyScalar(s.age) : col('#d8d0c0'), 1.4);
          T.g('paint').box(F, 0, 0, 1.6, 4.2, 0.15, 0.7, col('#e8e4da'));
          signQuad(T, W(F, 0, 0.31), f.n, 0.55, 1.35, 3.6, name.toUpperCase(), '#1e2c50', '#f4f0e4');
        });
        solid(p[0], p[1], 2.0, 1.8); pieces.push('monument sign (mapped name)');
      }
    }
    if (c === 'college') return;
    const rack = spot(f, f.Wf / 2 - 2, fb + 1.2, 1.0, bi);
    if (rack) { ops.push((T) => { for (let k = -2; k <= 2; k++) T.g('metal').box(frame(rack[0] + k * 0.5 * f.F.ux, rack[1] + k * 0.5 * f.F.uz, f.F.ux, f.F.uz), 0, 0, 0, 0.05, 0.8, 0.7, col('#5a5e62')); }); solid(rack[0], rack[1], 1.0, 0.9); pieces.push('bike rack'); }
    // a school bus, parked along the front where there's a clear strip
    if (f.gap >= 6 && !lowSpec) {
      const b = fb + f.gap - 2.6, ok = [-5.5, -2.75, 0, 2.75, 5.5].every((a) => spot(f, a, b, 1.4, bi));
      if (ok) {
        const [x, z] = W(f.F, 0, b), F = frame(x, z, f.n[0], f.n[1]);
        ops.push((T) => {
          T.g('paint').box(F, 0, 0, 0.55, 11, 2.35, 2.4, col('#f0b020'));
          T.g('paint').box(F, 0, 0, 1.55, 11.02, 0.75, 2.42, col('#2a2c30'));
          T.g('paint').box(F, 0, 0, 1.2, 11.04, 0.12, 2.44, col('#1a1a1a'));
          T.g('paint').box(F, 5.9, 0, 0.55, 0.8, 1.6, 2.3, col('#f0b020'));
          for (const a of [-3.6, 4.2]) for (const sd of [-1, 1]) T.g('paint').box(F, a, sd * 1.05, 0, 1.0, 1.0, 0.35, col('#1a1a1a'));
          signQuad(T, W(F, 0, 1.22), f.n, 2.45, 2.85, 4.0, 'SCHOOL BUS', '#f0b020', '#1a1a1a');
        });
        box4([W(F, -6.3, -1.2), W(F, 6.3, -1.2), W(F, 6.3, 1.2), W(F, -6.3, 1.2)], 3);
        pieces.push('school bus');
      }
    }
  }

  function warehouse(bi: number, f: Front, R: () => number, s: Style, ops: Draw[], pieces: string[]) {
    const bd = D.buildings[bi], p = bd.p, n = p.length / 2, ccw = area(p) > 0;
    // the dock wall: the longest wall with a clear apron in front of it, best facing away from the main street
    let best: { a: P2; b: P2; nx: number; nz: number; len: number; deep: number } | null = null, score = -Infinity;
    for (let i = 0; i < n; i++) {
      const ax = p[i * 2], az = p[i * 2 + 1], ex = p[((i + 1) % n) * 2], ez = p[((i + 1) % n) * 2 + 1], len = Math.hypot(ex - ax, ez - az); if (len < 6) continue;
      let nx = (ez - az) / len, nz = -(ex - ax) / len; if (!ccw) { nx = -nx; nz = -nz; }
      const mx = (ax + ex) / 2, mz = (az + ez) / 2;
      let deep = 0; for (; deep < 18; deep += 1) if (!clear(mx + nx * (deep + 1), mz + nz * (deep + 1), 1.2, bi)) break;
      if (deep < 5) continue;
      const away = -(nx * f.n[0] + nz * f.n[1]), sc = len + deep * 0.6 + away * 6;
      if (sc > score) { score = sc; best = { a: [ax, az], b: [ex, ez], nx, nz, len, deep }; }
    }
    if (!best) return;
    const { a: A, b: B, nx, nz, len, deep } = best;
    const doors = Math.max(1, Math.min(5, Math.floor((len - 2) / 4.6))), raised = bd.h >= 6, y0 = raised ? 1.2 : 0, dh = Math.min(3.2, bd.h - y0 - 0.6);
    if (dh < 2.4) return;
    const F = frame((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, nx, nz), span = (doors - 1) * 4.6;
    const trailer = deep >= 15 && !lowSpec && R() < 0.75;
    ops.push((T) => {
      if (raised) T.g('paint').box(F, 0, 0.35, 0, span + 4, 1.2, 0.7, col('#b8b4ac'));
      for (let k = 0; k < doors; k++) {
        const a = -span / 2 + k * 4.6;
        T.g('paint').box(F, a, 0.03, y0, 3.3, dh + 0.25, 0.06, col('#2a2c30'));
        T.g('seam').box(F, a, 0.07, y0, 3.0, dh, 0.05, col(R() < 0.7 ? '#d8dcdc' : '#c8d0d8').multiplyScalar(s.age), 0.6);
        if (raised) for (const sd of [-1, 1]) T.g('paint').box(F, a + sd * 1.25, 0.75, 0.75, 0.3, 0.45, 0.2, col('#1a1a1a'));
        T.g('lamp').box(F, a, 0.15, y0 + dh + 0.5, 0.4, 0.2, 0.25);
      }
      if (trailer) {
        const a = -span / 2;
        T.g('paint').box(F, a, 0.9 + 6.2, 1.15, 2.55, 2.75, 12.2, col('#ecebe6'));
        T.g('paint').box(F, a, 0.9 + 6.2, 1.5, 2.57, 0.25, 12.22, col(s.fascia[0]));
        for (const sd of [-1, 1]) for (const b of [1.4, 2.6]) T.g('paint').box(F, a + sd * 1.0, 0.9 + b, 0, 0.35, 1.0, 1.0, col('#1a1a1a'));
        T.g('metal').box(F, a, 0.9 + 9.5, 0, 0.2, 1.15, 0.2, col('#5a5e62'));
      }
      // pallets stacked beside the doors
      const pa = span / 2 + 3.2;
      for (let k = 0; k < 2; k++) { const hh = 0.15 * (2 + Math.floor(R() * 5)); T.g('paint').box(F, pa + k * 1.4, 1.2, 0, 1.2, hh, 1.0, col('#b08a5a').multiplyScalar(s.age)); }
    });
    pieces.push(`${doors} ${raised ? 'loading dock' : 'roll-up'} door${doors > 1 ? 's' : ''}`, 'dock lights', 'pallet stacks');
    if (trailer) {
      box4([W(F, -span / 2 - 1.3, 1.0), W(F, -span / 2 + 1.3, 1.0), W(F, -span / 2 + 1.3, 13.2), W(F, -span / 2 - 1.3, 13.2)], 4);
      pieces.push('parked trailer');
    }
    const [px, pz] = W(F, span / 2 + 3.9, 1.2); solid(px, pz, 1.2, 1.2);
  }

  function auto(bi: number, f: Front, R: () => number, s: Style, ops: Draw[], pieces: string[]) {
    const bd = D.buildings[bi], bays = Math.min(3, Math.floor((f.Wf - 3) / 4.2));
    if (bays < 1 || bd.h < 3.6) return;
    const dh = Math.min(3.4, bd.h - 0.6), span = (bays - 1) * 4.2, a0 = f.Wf / 2 - span / 2 - 2.6;
    ops.push((T) => {
      for (let k = 0; k < bays; k++) {
        const a = a0 - span / 2 + k * 4.2;
        T.g('paint').box(f.F, a, f.Dp / 2 + 0.02, 0, 3.6, dh + 0.25, 0.06, col('#2a2c30'));
        T.g('seam').box(f.F, a, f.Dp / 2 + 0.06, 0, 3.3, dh, 0.05, col('#d8dcdc').multiplyScalar(s.age), 0.6);
      }
    });
    pieces.push(`${bays} service bay door${bays > 1 ? 's' : ''}`);
    const tp = spot(f, -f.Wf / 2 + 0.9, f.Dp / 2 + 0.7, 0.5, bi);
    if (tp) {
      const stacks = 1 + Math.floor(R() * 2);
      ops.push((T) => { for (let k = 0; k < stacks; k++) { const [x, z] = W(f.F, -f.Wf / 2 + 0.9 + k * 0.85, f.Dp / 2 + 0.7); const nn = 3 + Math.floor(rng(bi + k)() * 4); for (let t = 0; t < nn; t++) T.g('paint').cyl(x, t * 0.23, z, 0.36, 0.36, 0.22, 10, col('#1c1c1e')); } const [ox, oz] = W(f.F, -f.Wf / 2 + 0.9, f.Dp / 2 + 1.7); T.g('metal').cyl(ox, 0, oz, 0.3, 0.3, 0.9, 8, col(R() < 0.5 ? '#2a4a8a' : '#8a2a2a')); });
      solid(tp[0], tp[1], 0.7, 1.2); pieces.push('tire stacks', 'oil drum');
    }
  }

  // 3. parking lots: stall stripes and light poles inside the mapped lot, bucketed by chunk
  const lotBits = new Map<number, Draw[]>();
  const ck = (x: number, z: number) => Math.floor(x / o.CH) * 10000 + Math.floor(z / o.CH);
  let lotCount = 0;
  if (!lowSpec) for (const ar of D.areas) {
    if (ar.t !== 'k') continue;
    const A = Math.abs(area(ar.p)); if (A < 250 || A > 25000) continue;
    const r = orientedRect(ar.p), long = r.w >= r.d, L = Math.max(r.w, r.d), S = Math.min(r.w, r.d);
    if (S < 11) continue;
    const lx = long ? Math.cos(r.yaw) : -Math.sin(r.yaw), lz = long ? Math.sin(r.yaw) : Math.cos(r.yaw), F = frame(r.cx, r.cz, lz, -lx);
    const ok = (p: P2) => inside(ar.p, p[0], p[1]) && !inBuilding(p[0], p[1]) && street(p[0], p[1], 6).d > 0.5;
    let any = false;
    // double rows: 5.5 m stalls either side of a 7 m aisle, 18 m a module
    for (let b0 = -S / 2 + 0.5; b0 + 5.5 <= S / 2; b0 += 18) {
      for (const [s0, s1] of [[b0, b0 + 5.4], [b0 + 12.6, b0 + 18]]) {
        if (s1 > S / 2) continue;
        for (let a = -L / 2 + 0.5; a <= L / 2 - 0.5; a += 2.75) {
          const p0 = W(F, a, s0), p1 = W(F, a, s1);
          if (!ok(p0) || !ok(p1)) continue;
          (lotBits.get(ck((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2)) ?? lotBits.set(ck((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2), []).get(ck((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2))!).push((T) => stripe(T, p0, p1, 0.12));
          any = true;
        }
      }
      // light poles down the aisle
      for (let a = -L / 2 + 8; a <= L / 2 - 8; a += 28) {
        const p = W(F, a, b0 + 9); if (!ok(p) || !clear(p[0], p[1], 0.3)) continue;
        post(p[0], p[1], 0.25);
        (lotBits.get(ck(p[0], p[1])) ?? lotBits.set(ck(p[0], p[1]), []).get(ck(p[0], p[1]))!).push((T) => { site.lightPole(T, p[0], p[1], 8, Math.atan2(lz, lx)); site.lightPole(T, p[0], p[1], 8, Math.atan2(-lz, -lx)); });
      }
    }
    if (any) lotCount++;
  }
  stats.parking = lotCount;

  return {
    canopies, stats,
    drawCanopy(T, bi) { const c = canopyStyle.get(bi); if (c) canopyAt(T, c.F, c.L, c.S, c.s, rng(c.seed), true, c.bk); },
    farCanopy(box, bi) {
      const c = canopyStyle.get(bi); if (!c) return;
      const yaw = Math.atan2(c.F.uz, c.F.ux), [x, z] = W(c.F, 0, 0);
      box(x, 4.8, z, c.L, 0.9, c.S, yaw, col(c.bk?.bg ?? c.s.fascia[0]));
      for (const sd of [-1, 1]) { const [px, pz] = W(c.F, sd * c.L / 4, 0); box(px, 0, pz, 0.5, 4.8, 0.5, yaw, col('#f2f0ea')); }
    },
    dress(T, bi) { plans.get(bi)?.(T); },
    lots(T, i, j) { for (const d of lotBits.get(i * 10000 + j) ?? []) d(T); },
    kitOf: (bi) => kitOf.get(bi) ?? null,
    generated: (bi) => placed.get(bi) ?? [],
  };
}
