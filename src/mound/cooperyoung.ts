// Cooper-Young, from Jack's photos and aerials (5 Dec 2026). Modeled and painted in our own style; no photo pixels
// are used. Real businesses carry game names (proposed to Jack in the PR); the district keeps its real name.
//
//  the intersection, South Cooper Street at Young Avenue:
//    - the rainbow crosswalks on all four sides (red on the outside, violet toward the middle, white edge lines)
//    - the northeast corner: the round paved plaza, the white octagonal gazebo with its dark metal roof and finial,
//      the brick planters full of boxwoods, the ginkgo trees and the acorn lamp posts
//    - the corner buildings: southwest the red brick bar with the neon script signs (COPPER'S) and the deli west of
//      it with its round neon sign (YOUNG AT HEART DELI); northwest the pale stucco bank with the curved parapet and
//      the drive-through canopy (BANK OF MEMPHYS, from the brand bible); northeast the tan brick block wrapped around
//      the plaza with its columned, tile-roofed walk (RIVER SUDS SOAP CO.); southeast the dark brick strip with the
//      mustard pilasters (LOTUS LANE BISTRO) and the two billboards on its roof (MEMPHYS WATER ads)
//
//  the Cooper-Young Trestle, 772 S. Cooper St, where the tracks cross over Cooper at the north edge of the district:
//    - dark steel girder spans under each track, with the lattice side panels on the two faces
//    - the steel bent on the west curb holding up the middle, the deck resting on the abutments at the ends
//    - the whitewashed abutment walls along the street, with I LOVE YOU in red on the east wall
//    - along the top, both faces, the row of flat gray-and-white cutouts of the neighborhood: Victorian gabled houses,
//      a two-story house, the storefront with the mission parapet, the gazebo with its lamp post, the church steeple,
//      the turret house
//  The trestle is built at its real heights (the rail decks from terrain.ts, the street dug under it by PR 166), so
//  it is not settled; the trains still run on the same rails. real.ts asks `steelTrestle` before drawing its plain
//  concrete span under these tracks.
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import { G, col, canvas, tex, nearestOn, inside, rng, type P2 } from './orangemound';
import { groundY, railDeck, railGround, dipWalls } from './terrain';
import { makeTreeKit } from './trees';

// ---------- where things are
const CORNER: P2 = [811.5, 1144.2]; // Cooper & Young (the map's node)
const TRESTLE: P2 = [845.5, 365]; // where the tracks cross Cooper
const TR_R = 34; // the trestle's reach along the tracks from there

const isCooper = (n?: string) => n === 'South Cooper Street';
const isYoung = (n?: string) => n === 'Young Avenue';
const near = (p: number[], c: P2, r: number) => { for (let i = 0; i < p.length; i += 2) if (Math.hypot(p[i] - c[0], p[i + 1] - c[1]) < r) return true; return false; };

// the map buildings this file rebuilds, found by the spot they stand on
const SPOTS = {
  sw: [795, 1166] as P2, // the bar on the southwest corner
  deli: [770, 1172] as P2, // the deli west of it on Young
  se: [842, 1160] as P2, // the dark brick strip on the southeast corner
  ne: [845, 1110] as P2, // the tan brick block around the plaza
  nw: [780, 1118] as P2, // the bank
};
function buildingAt(D: RealData, x: number, z: number) {
  let bi = -1, ba = Infinity;
  D.buildings.forEach((b, i) => {
    if (Math.abs(b.p[0] - x) > 90 || Math.abs(b.p[1] - z) > 90) return;
    if (!inside(b.p, x, z)) return;
    let a = 0; for (let k = 0, j = b.p.length - 2; k < b.p.length; j = k, k += 2) a += b.p[j] * b.p[k + 1] - b.p[k] * b.p[j + 1];
    if (Math.abs(a) < ba) { ba = Math.abs(a); bi = i; }
  });
  return bi;
}
const has = (D: RealData) => D.roads.some((r) => isCooper(r.n) && near(r.p, CORNER, 3)) && D.roads.some((r) => isYoung(r.n) && near(r.p, CORNER, 3));
export function cooperYoungIds(D: RealData) {
  const out = new Map<keyof typeof SPOTS, number>();
  if (!has(D)) return out;
  for (const k of Object.keys(SPOTS) as (keyof typeof SPOTS)[]) { const i = buildingAt(D, SPOTS[k][0], SPOTS[k][1]); if (i >= 0) out.set(k, i); }
  return out;
}
// the bank's map outline takes in its drive-through: the canopy is open, so the outline isn't solid (this file adds
// the walls and the canopy posts)
export const cooperYoungNoCollide = (D: RealData) => { const i = cooperYoungIds(D).get('nw'); return new Set(i !== undefined ? [i] : []); };

// ---------- the trestle's tracks: real.ts skips its concrete span for these (set once the trestle is built)
let trestleRails = new Set<number>();
export function steelTrestle(ri: number, x: number, z: number) { return trestleRails.has(ri) && Math.hypot(x - TRESTLE[0], z - TRESTLE[1]) < TR_R + 6; }

// ---------- painting in meters: y up from the bottom of the picture
type Ctx = CanvasRenderingContext2D;
interface Pic { c: HTMLCanvasElement; g: Ctx; l: HTMLCanvasElement; lg: Ctx; w: number; h: number; px: number }
function pic(wm: number, hm: number, px: number, lit = true): Pic {
  const W0 = Math.min(4096, Math.ceil(wm * px)), H0 = Math.ceil(hm * px), k = W0 / (wm * px);
  const [c, g] = canvas(W0, H0); g.scale(k, 1);
  let l = c, lg = g;
  if (lit) { [l, lg] = canvas(W0, H0); lg.scale(k, 1); lg.fillStyle = '#000'; lg.fillRect(0, 0, wm * px, H0); }
  return { c, g, l, lg, w: wm, h: hm, px };
}
const R = (P: Pic, g: Ctx, x: number, y: number, w: number, h: number, fill: string) => { g.fillStyle = fill; g.fillRect(x * P.px, (P.h - y - h) * P.px, w * P.px, h * P.px); };
const poly = (P: Pic, g: Ctx, pts: number[][], fill: string, stroke?: string, lw = 0.06) => {
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, x * P.px, (P.h - y) * P.px)); g.closePath();
  g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw * P.px; g.stroke(); }
};
function bricks(P: Pic, x: number, y: number, w: number, h: number, base: [number, number, number], seed: number, mortar = 'rgba(40,30,26,0.35)') {
  const g = P.g, r = rng(seed), ch = 0.152, bw = 0.4;
  R(P, g, x, y, w, h, `rgb(${base.join(',')})`);
  for (let yy = y, row = 0; yy < y + h; yy += ch, row++) {
    for (let xx = x - (row % 2) * bw / 2; xx < x + w; xx += bw) {
      const v = 0.82 + r() * 0.3, x0 = Math.max(x, xx), x1 = Math.min(x + w, xx + bw - 0.02);
      if (x1 > x0) R(P, g, x0, yy + 0.02, x1 - x0, Math.min(ch - 0.02, y + h - yy - 0.02), `rgb(${Math.round(base[0] * v)},${Math.round(base[1] * v)},${Math.round(base[2] * v)})`);
    }
    R(P, g, x, yy, w, 0.02, mortar);
  }
}
// a window or a door: frame, glass with a sky sheen, the light behind it at night
function glass(P: Pic, x: number, y: number, w: number, h: number, frame = '#1c1d20', night = 'rgba(255,214,150,0.95)', mull = 0) {
  R(P, P.g, x - 0.08, y - 0.08, w + 0.16, h + 0.16, frame);
  const g = P.g, gr = g.createLinearGradient(0, (P.h - y - h) * P.px, 0, (P.h - y) * P.px);
  gr.addColorStop(0, '#5e7484'); gr.addColorStop(0.55, '#2c3a44'); gr.addColorStop(1, '#1a2228');
  g.fillStyle = gr; g.fillRect(x * P.px, (P.h - y - h) * P.px, w * P.px, h * P.px);
  g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.moveTo(x * P.px, (P.h - y - h) * P.px); g.lineTo((x + w * 0.45) * P.px, (P.h - y - h) * P.px); g.lineTo(x * P.px, (P.h - y - h * 0.35) * P.px); g.fill();
  R(P, P.lg, x, y, w, h, night);
  for (let k = 1; k <= mull; k++) { R(P, g, x + (w * k) / (mull + 1) - 0.03, y, 0.06, h, frame); R(P, P.lg, x + (w * k) / (mull + 1) - 0.03, y, 0.06, h, '#000'); }
}
function text(P: Pic, s: string, x: number, y: number, size: number, color: string, font: string, glow = 0, maxW?: number, align: CanvasTextAlign = 'center') {
  for (const [g, lit] of [[P.g, false], [P.lg, true]] as [Ctx, boolean][]) {
    if (lit && !glow) continue;
    g.save(); g.font = font.replace('#', Math.round(size * P.px) + 'px'); g.textAlign = align; g.textBaseline = 'middle';
    if (lit) { g.shadowColor = color; g.shadowBlur = glow * P.px; }
    g.fillStyle = color; g.fillText(s, x * P.px, (P.h - y) * P.px, maxW ? maxW * P.px : undefined); g.restore();
  }
}
// a neon tube outline (a rounded rectangle or an oval), drawn on both the picture and its glow
function tube(P: Pic, x: number, y: number, w: number, h: number, color: string, oval = false) {
  for (const [g, lit] of [[P.g, false], [P.lg, true]] as [Ctx, boolean][]) {
    g.save(); g.strokeStyle = color; g.lineWidth = 0.07 * P.px; if (lit) { g.shadowColor = color; g.shadowBlur = 0.3 * P.px; }
    g.beginPath();
    if (oval) g.ellipse((x + w / 2) * P.px, (P.h - y - h / 2) * P.px, (w / 2) * P.px, (h / 2) * P.px, 0, 0, Math.PI * 2);
    else g.roundRect(x * P.px, (P.h - y - h) * P.px, w * P.px, h * P.px, 0.25 * P.px);
    g.stroke(); g.restore();
  }
}

export interface CooperYoung { root: THREE.Group; trestle: THREE.Group; skip: Set<number>; glows: [THREE.Material, ...number[]][]; setNight(n: number): void }

export function buildCooperYoung(D: RealData, C: Colliders, lowSpec: boolean): CooperYoung {
  const root = new THREE.Group(); root.name = 'cooper-young';
  const trestle = new THREE.Group(); trestle.name = 'cooper-young-trestle'; trestle.userData.abs = true;
  const ids = cooperYoungIds(D), skip = new Set(ids.values());
  const night: [THREE.MeshStandardMaterial, number, number][] = [], shadow = !lowSpec;
  const lit = (o: THREE.MeshStandardMaterialParameters, nightK = 0.9, day = 0) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.8, emissive: '#ffffff', emissiveIntensity: day, ...o }); night.push([m, day, nightK]); return m; };
  const done = (): CooperYoung => ({ root, trestle, skip, glows: night.map(([m, d, k]) => [m, d, k]), setNight(n) { for (const [m, d, k] of night) m.emissiveIntensity = d + n * k; } });
  if (has(D)) buildCorner(D, C, root, ids, lit, shadow, lowSpec);
  buildTrestle(D, C, trestle, shadow);
  return done();
}

type Lit = (o: THREE.MeshStandardMaterialParameters, nightK?: number, day?: number) => THREE.MeshStandardMaterial;

// =====================================================================================================================
// the intersection
function buildCorner(D: RealData, C: Colliders, root: THREE.Group, ids: Map<string, number>, lit: Lit, shadow: boolean, lowSpec: boolean) {
  const PX = lowSpec ? 28 : 44;
  const Pt = new G(), Mt = new G(), Br = new G(), Fp = new G(); // painted, metal, brick (world uvs), the walk out front
  const flatM = (f: number, o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.92, polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f, ...o });

  // ---- the two streets at the corner: their lines, half widths, and the curb lines
  const arm = (isIt: (n?: string) => boolean, sx: number, sz: number) => {
    // the piece of street leaving the corner toward (sx, sz)
    let best: { d: P2; hw: number } | null = null, bd = -Infinity;
    for (const r of D.roads) {
      if (!isIt(r.n) || !near(r.p, CORNER, 2)) continue;
      const L = r.p.length, atA = Math.hypot(r.p[0] - CORNER[0], r.p[1] - CORNER[1]) < 2;
      const ox = atA ? r.p[2] : r.p[L - 4], oz = atA ? r.p[3] : r.p[L - 3], l = Math.hypot(ox - CORNER[0], oz - CORNER[1]) || 1;
      const d: P2 = [(ox - CORNER[0]) / l, (oz - CORNER[1]) / l], s = d[0] * sx + d[1] * sz;
      if (s > bd) { bd = s; best = { d, hw: r.w / 2 }; }
    }
    return best ?? { d: [sx, sz] as P2, hw: 5 };
  };
  const N = arm(isCooper, 0, -1), S = arm(isCooper, 0, 1), E = arm(isYoung, 1, 0), Wa = arm(isYoung, -1, 0);
  const at = (d: P2, s: number, side: P2, o: number): P2 => [CORNER[0] + d[0] * s + side[0] * o, CORNER[1] + d[1] * s + side[1] * o];
  // the curb corner between two arms: where their curb lines cross
  const curbCorner = (a: { d: P2; hw: number }, b: { d: P2; hw: number }): P2 => {
    // a point p = C + a.d*s + na*a.hw on a's curb toward b, and the same for b; solve the 2x2
    const na: P2 = [b.d[0] - a.d[0] * (a.d[0] * b.d[0] + a.d[1] * b.d[1]), b.d[1] - a.d[1] * (a.d[0] * b.d[0] + a.d[1] * b.d[1])], la = Math.hypot(...na) || 1;
    const nb: P2 = [a.d[0] - b.d[0] * (a.d[0] * b.d[0] + a.d[1] * b.d[1]), a.d[1] - b.d[1] * (a.d[0] * b.d[0] + a.d[1] * b.d[1])], lb = Math.hypot(...nb) || 1;
    const pa: P2 = [CORNER[0] + (na[0] / la) * a.hw, CORNER[1] + (na[1] / la) * a.hw], pb: P2 = [CORNER[0] + (nb[0] / lb) * b.hw, CORNER[1] + (nb[1] / lb) * b.hw];
    const det = a.d[0] * -b.d[1] + b.d[0] * a.d[1], rx = pb[0] - pa[0], rz = pb[1] - pa[1];
    const s = (rx * -b.d[1] + b.d[0] * rz) / (det || 1);
    return [pa[0] + a.d[0] * s, pa[1] + a.d[1] * s];
  };
  const NE = curbCorner(N, E), NW = curbCorner(N, Wa), SE = curbCorner(S, E), SW = curbCorner(S, Wa);

  // ---- the rainbow crosswalks
  {
    const [c, g] = canvas(256, 256), r = rng(9);
    // across the picture (u) runs the width of the street; up it (v) the eight bands: white, violet .. red, white
    const bands = ['#f2f0ea', '#7a4aa8', '#2e66c8', '#3ea04a', '#f2cf2e', '#ef8a2a', '#d8322e', '#f2f0ea'], hs = [0.06, 0.148, 0.148, 0.148, 0.148, 0.148, 0.148, 0.06];
    let y = 256;
    bands.forEach((b, i) => { const h = hs[i] * 256; g.fillStyle = b; g.fillRect(0, y - h, 256, h + 0.5); y -= h; });
    // worn by the tires: paler streaks where the wheels run, a little grit everywhere
    g.globalAlpha = 0.18; for (let k = 0; k < 900; k++) { g.fillStyle = r() < 0.5 ? '#8a8682' : '#ffffff'; g.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1 + r() * 2); }
    g.globalAlpha = 0.16; g.fillStyle = '#9a9690'; for (const u of [0.18, 0.36, 0.64, 0.82]) g.fillRect(u * 256 - 10, 0, 20, 256);
    g.globalAlpha = 1;
    const m = flatM(-4, { map: tex(c), roughness: 0.7 });
    const X = new G();
    for (const [a, cross] of [[N, Math.max(E.hw, Wa.hw)], [S, Math.max(E.hw, Wa.hw)], [E, Math.max(N.hw, S.hw)], [Wa, Math.max(N.hw, S.hw)]] as [{ d: P2; hw: number }, number][]) {
      const side: P2 = [-a.d[1], a.d[0]], s0 = cross + 0.7, s1 = s0 + 3.3, w = a.hw - 0.15;
      const p = [at(a.d, s0, side, -w), at(a.d, s0, side, w), at(a.d, s1, side, w), at(a.d, s1, side, -w)];
      X.quad([p[0][0], 0.075, p[0][1]], [p[1][0], 0.075, p[1][1]], [p[2][0], 0.075, p[2][1]], [p[3][0], 0.075, p[3][1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0]);
    }
    const me = X.build(m); me.receiveShadow = true; root.add(me);
  }

  // ---- the northeast corner: the plaza, the gazebo, the planters
  const ne = ids.get('ne'), neP = ne !== undefined ? D.buildings[ne].p : null;
  const eY = E.d, nC = N.d; // east along Young, north along Cooper
  const Q = (a: number, b: number): P2 => [NE[0] + eY[0] * a + nC[0] * b, NE[1] + eY[1] * a + nC[1] * b]; // from the curb corner
  const V3 = (p: P2, y: number) => [p[0], y, p[1]];
  {
    // the paving: from the curb corner out to the building that wraps the corner
    const pts: P2[] = [Q(0, 0), Q(46, 0)];
    if (neP) {
      // the building's outline, the stretch that faces the corner (south and west of its middle), in order
      const ring: P2[] = []; for (let k = 0; k < neP.length; k += 2) ring.push([neP[k], neP[k + 1]]);
      const facing = ring.map((p, i) => ({ p, i, a: (p[0] - NE[0]) * eY[0] + (p[1] - NE[1]) * eY[1], b: (p[0] - NE[0]) * nC[0] + (p[1] - NE[1]) * nC[1] })).filter((q) => q.a < 46 && q.b < 32 && q.b > -1);
      facing.sort((p, q) => q.a - p.a || p.b - q.b);
      // walk round from the east end along Young to the west face along Cooper
      for (const f of facing) pts.push([f.p[0], f.p[1]]);
      const last = pts[pts.length - 1], lb = (last[0] - NE[0]) * nC[0] + (last[1] - NE[1]) * nC[1];
      pts.push(Q(0.3, lb));
    } else pts.push(Q(20, 22), Q(0, 22));
    const tri = THREE.ShapeUtils.triangulateShape(pts.map(([x, z]) => new THREE.Vector2(x, z)), []);
    const pave = new G(), pk = col('#c8c2b6');
    for (const [a, b, c2] of tri) pave.tri(V3(pts[a], 0.16), V3(pts[b], 0.16), V3(pts[c2], 0.16), [pts[a][0] / 1.2, pts[a][1] / 1.2], [pts[b][0] / 1.2, pts[b][1] / 1.2], [pts[c2][0] / 1.2, pts[c2][1] / 1.2], [0, 1, 0], pk);
    const [pc, pg] = canvas(128, 128); pg.fillStyle = '#d6d0c4'; pg.fillRect(0, 0, 128, 128); pg.fillStyle = 'rgba(90,80,70,0.35)'; for (let k = 0; k < 128; k += 32) { pg.fillRect(k, 0, 2, 128); pg.fillRect(0, k, 128, 2); }
    const rr = rng(3); pg.globalAlpha = 0.15; for (let k = 0; k < 400; k++) { pg.fillStyle = rr() < 0.5 ? '#000' : '#fff'; pg.fillRect(rr() * 128, rr() * 128, 2, 2); } pg.globalAlpha = 1;
    root.add(pave.build(flatM(-2, { map: tex(pc, true) })));
    // the round plaza on the corner: rings and spokes in the concrete
    const R0 = 5.6, cen = Q(5.8, 5.9);
    const [rc, rg] = canvas(512, 512);
    rg.fillStyle = '#ddd6c8'; rg.beginPath(); rg.arc(256, 256, 254, 0, Math.PI * 2); rg.fill();
    rg.strokeStyle = 'rgba(96,84,72,0.55)'; rg.lineWidth = 3;
    for (const rad of [60, 130, 200, 252]) { rg.beginPath(); rg.arc(256, 256, rad, 0, Math.PI * 2); rg.stroke(); }
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; rg.beginPath(); rg.moveTo(256 + Math.cos(a) * 60, 256 + Math.sin(a) * 60); rg.lineTo(256 + Math.cos(a) * 252, 256 + Math.sin(a) * 252); rg.stroke(); }
    rg.fillStyle = '#b8ab98'; rg.beginPath(); rg.arc(256, 256, 58, 0, Math.PI * 2); rg.fill();
    const disc = new G();
    const cut = (p: P2): P2 => { // kept off the street: never past the curb lines
      const a = (p[0] - NE[0]) * eY[0] + (p[1] - NE[1]) * eY[1], b = (p[0] - NE[0]) * nC[0] + (p[1] - NE[1]) * nC[1];
      return Q(Math.max(0.15, a), Math.max(0.15, b));
    };
    for (let k = 0; k < 24; k++) {
      const a0 = (k / 24) * Math.PI * 2, a1 = ((k + 1) / 24) * Math.PI * 2;
      const p0 = cut([cen[0] + Math.cos(a0) * R0, cen[1] + Math.sin(a0) * R0]), p1 = cut([cen[0] + Math.cos(a1) * R0, cen[1] + Math.sin(a1) * R0]);
      const uv = (p: P2) => [0.5 + (p[0] - cen[0]) / (2 * R0), 0.5 - (p[1] - cen[1]) / (2 * R0)];
      disc.tri(V3(cen, 0.175), V3(p0, 0.175), V3(p1, 0.175), [0.5, 0.5], uv(p0), uv(p1), [0, 1, 0]);
    }
    const dm = flatM(-3, { map: tex(rc), transparent: false, alphaTest: 0.5 });
    root.add(disc.build(dm));

    // the gazebo: eight white posts on a brick base, railings, the fretwork band, the dark metal roof and its finial
    const gz = Q(17.2, 5.9), GR = 2.55, gzY = 0.42;
    const ang = (k: number) => (k / 8) * Math.PI * 2 + Math.PI / 8;
    const oct = (r: number, k: number): P2 => [gz[0] + Math.cos(ang(k)) * r, gz[1] + Math.sin(ang(k)) * r];
    const white = col('#f2f0ea'), roofK = col('#666c74');
    for (let k = 0; k < 8; k++) {
      const a = oct(GR + 0.4, k), b = oct(GR + 0.4, k + 1), m: P2 = [(a[0] + b[0]) / 2 - gz[0], (a[1] + b[1]) / 2 - gz[1]];
      Br.wall(a, b, 0, gzY, m, 0, Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.8, 0, gzY / 0.3);
      Pt.tri(V3(gz, gzY), V3(a, gzY), V3(b, gzY), [0, 0], [1, 0], [0, 1], [0, 1, 0], col('#b8a896'));
      const p = oct(GR, k); Pt.box({ ox: p[0], oz: p[1], nx: Math.cos(ang(k)), nz: Math.sin(ang(k)), ux: -Math.sin(ang(k)), uz: Math.cos(ang(k)) }, 0, 0, gzY, 0.17, 2.7, 0.17, white);
      C.addCircle(p[0], p[1], 0.18);
    }
    // the railings and the fretwork: one picture each, cut out
    const rail = (() => {
      const [c, g] = canvas(256, 128);
      g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, 256, 12); g.fillRect(0, 112, 256, 14);
      for (let x = 8; x < 256; x += 18) g.fillRect(x, 10, 6, 104);
      return new THREE.MeshStandardMaterial({ map: tex(c), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 });
    })();
    const fret = (() => {
      const [c, g] = canvas(256, 64);
      g.strokeStyle = '#f4f2ec'; g.fillStyle = '#f4f2ec'; g.lineWidth = 5;
      g.fillRect(0, 0, 256, 7); g.fillRect(0, 56, 256, 8);
      // a snowflake/star in the middle, scrolls to the sides
      const cx = 128, cy = 32;
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22); g.stroke(); }
      g.beginPath(); g.arc(cx, cy, 12, 0, Math.PI * 2); g.stroke();
      for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) { g.beginPath(); g.arc(cx + sx * (52 + k * 44), cy, 16, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(cx + sx * (68 + k * 44), cy); g.lineTo(cx + sx * (80 + k * 44), cy); g.stroke(); }
      return new THREE.MeshStandardMaterial({ map: tex(c), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 });
    })();
    const Rg = new G(), Fg = new G();
    let gateK = 0, gd = -Infinity; // the way in: the side facing the plaza
    for (let k = 0; k < 8; k++) { const a = oct(GR, k), b = oct(GR, k + 1), m: P2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = (cen[0] - m[0]) * (cen[0] - gz[0]) + (cen[1] - m[1]) * (cen[1] - gz[1]); if (-s > gd) { gd = -s; gateK = k; } }
    for (let k = 0; k < 8; k++) {
      const a = oct(GR, k), b = oct(GR, k + 1), m: P2 = [(a[0] + b[0]) / 2 - gz[0], (a[1] + b[1]) / 2 - gz[1]];
      if (k !== gateK) {
        Rg.wall(a, b, gzY + 0.05, gzY + 0.95, m, 0, 1, 0, 1);
        for (let s = 0.2; s < 0.85; s += 0.32) C.addCircle(a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, 0.25);
      }
      Fg.wall(a, b, gzY + 2.25, gzY + 2.68, m, 0, 1, 0, 1);
    }
    root.add(Rg.build(rail), Fg.build(fret));
    // the roof: eaves out past the posts, up to a point; seams down each face
    const eave = gzY + 2.7, top = eave + 1.95, RO = GR + 0.55;
    const roofG = new G();
    for (let k = 0; k < 8; k++) {
      const a = oct(RO, k), b = oct(RO, k + 1), m: P2 = [(a[0] + b[0]) / 2 - gz[0], (a[1] + b[1]) / 2 - gz[1]];
      roofG.tri(V3(a, eave), V3(b, eave), V3(gz, top), [0, 0], [1, 0], [0.5, 1], [m[0] * 1.95, RO, m[1] * 1.95], roofK);
      Pt.wall(a, b, eave - 0.2, eave, m, 0, 1, 0, 1, white); // the fascia
      Pt.tri(V3(gz, eave - 0.2), V3(a, eave - 0.2), V3(b, eave - 0.2), [0, 0], [1, 0], [0, 1], [0, -1, 0], white); // the ceiling
    }
    const [sc, sg] = canvas(64, 64); sg.fillStyle = '#4a4e54'; sg.fillRect(0, 0, 64, 64); sg.fillStyle = 'rgba(0,0,0,0.45)'; for (let x = 0; x < 64; x += 8) sg.fillRect(x, 0, 2, 64);
    const st = tex(sc, true); st.repeat.set(5, 1);
    root.add(roofG.build(new THREE.MeshStandardMaterial({ map: st, vertexColors: true, roughness: 0.45, metalness: 0.55 }), shadow));
    Mt.cyl(gz[0], top - 0.05, gz[1], 0.09, 0.03, 0.55, 6, col('#2a2c30'));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshStandardMaterial({ color: '#2a2c30', metalness: 0.6, roughness: 0.4 })); ball.position.set(gz[0], top + 0.55, gz[1]); root.add(ball);

    // brick planters full of boxwoods, the ginkgos in them, along Young in front of the gazebo and up Cooper
    const trees: { x: number; z: number; kind: 'myrtle' | 'oak'; scale: number; yaw: number; tint: number }[] = [];
    const shrubs: [number, number, number, number, number][] = [];
    const rr2 = rng(41);
    const bed = (a0: number, a1: number, b0: number, b1: number, gingko: number[]) => {
      const c4 = [Q(a0, b0), Q(a1, b0), Q(a1, b1), Q(a0, b1)], H = 0.48;
      const outs: P2[] = [[-nC[0], -nC[1]], eY, nC, [-eY[0], -eY[1]]];
      for (let e = 0; e < 4; e++) { const p = c4[e], q = c4[(e + 1) % 4], l = Math.hypot(q[0] - p[0], q[1] - p[1]); Br.wall(p, q, 0, H, outs[e], 0, l / 0.8, 0, H / 0.3); }
      // the cap and the mulch
      for (let e = 0; e < 4; e++) {
        const p = c4[e], q = c4[(e + 1) % 4], o = outs[e];
        const pi: P2 = [p[0] - o[0] * 0.2, p[1] - o[1] * 0.2], qi: P2 = [q[0] - o[0] * 0.2, q[1] - o[1] * 0.2];
        Pt.quad(V3(p, H), V3(q, H), V3(qi, H), V3(pi, H), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#b9a690'));
      }
      Pt.quad(V3(c4[0], H - 0.08), V3(c4[1], H - 0.08), V3(c4[2], H - 0.08), V3(c4[3], H - 0.08), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#4a3626'));
      C.addPoly(c4.flat(), H);
      // boxwoods, round and close
      for (let a = a0 + 0.55; a < a1 - 0.35; a += 0.95) for (let b = b0 + 0.5; b < b1 - 0.3; b += 0.9) {
        const p = Q(a + (rr2() - 0.5) * 0.2, b + (rr2() - 0.5) * 0.2), s = 0.42 + rr2() * 0.12;
        shrubs.push([p[0], H - 0.05 + s * 0.7, p[1], s, rr2()]);
      }
      for (const a of gingko) { const p = Q(a, (b0 + b1) / 2); trees.push({ x: p[0], z: p[1], kind: 'oak', scale: 0.5, yaw: rr2() * 6, tint: 0.08 }); C.addCircle(p[0], p[1], 0.35); }
    };
    bed(10.6, 25.5, 2.7, 4.2, [11.6, 23.8]);
    bed(2.7, 4.3, 13.2, 17.2, []); bed(2.7, 4.3, 18.4, 22.4, [3.5]); bed(2.7, 4.3, 23.6, 27.6, []);
    if (trees.length) for (const me of makeTreeKit(lowSpec).bake(trees, shadow)) { me.position.y = 0.4; me.updateMatrix(); root.add(me); }
    // the boxwoods: clipped round, a little lumpy, two greens
    if (shrubs.length) {
      const sg = new THREE.IcosahedronGeometry(1, 1), pa = sg.attributes.position, rq = rng(5);
      for (let i = 0; i < pa.count; i++) { const k = 0.9 + rq() * 0.2; pa.setXYZ(i, pa.getX(i) * k, pa.getY(i) * k * 0.85, pa.getZ(i) * k); }
      sg.computeVertexNormals();
      const im = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true }), shrubs.length);
      const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      shrubs.forEach(([x, y, z, s, r], i) => { e.set(0, r * 6, 0); q.setFromEuler(e); mx.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s)); im.setMatrixAt(i, mx); im.setColorAt(i, col(r < 0.5 ? '#3d6a30' : '#4c7a36')); });
      im.castShadow = shadow; im.receiveShadow = true; root.add(im);
    }
  }

  // ---- acorn lamp posts on the corners
  {
    const glob = lit({ color: '#f4f0e4', emissive: '#ffe6b0', roughness: 0.25 }, 1.8, 0.05);
    const postK = col('#2b302c');
    const lamp = (p: P2) => {
      Mt.cyl(p[0], 0.14, p[1], 0.17, 0.12, 0.6, 8, postK);
      Mt.cyl(p[0], 0.7, p[1], 0.075, 0.06, 3.1, 8, postK);
      Mt.cyl(p[0], 3.8, p[1], 0.14, 0.1, 0.18, 8, postK);
      const g = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), glob); g.scale.set(1, 1.35, 1); g.position.set(p[0], 4.22, p[1]); root.add(g);
      Mt.cyl(p[0], 4.5, p[1], 0.12, 0.02, 0.2, 8, postK);
      C.addCircle(p[0], p[1], 0.2);
    };
    const inset = (p: P2, a: { d: P2 }, b: { d: P2 }, o: number): P2 => [p[0] + (a.d[0] + b.d[0]) * o, p[1] + (a.d[1] + b.d[1]) * o];
    lamp(inset(NE, N, E, 0.9)); lamp(Q(0.7, 11.5)); lamp(Q(26.5, 0.7));
    lamp(inset(NW, N, Wa, 0.9)); lamp(inset(SE, S, E, 0.9)); lamp(inset(SW, S, Wa, 0.9));
  }

  // ---- the corner buildings
  const bdg = (key: string) => { const i = ids.get(key); return i === undefined ? null : D.buildings[i]; };
  const brickTex = (base: [number, number, number], seed: number) => { const P = pic(3.2, 3.04, 40, false); bricks(P, 0, 0, 3.2, 3.04, base, seed); return tex(P.c, true); };
  const wallMats = new Map<string, THREE.MeshStandardMaterial>();
  const wallMat = (k: string, base: [number, number, number]) => wallMats.get(k) ?? (wallMats.set(k, new THREE.MeshStandardMaterial({ map: brickTex(base, k.length * 7), roughness: 0.92 })), wallMats.get(k)!);
  const stuccoM = new THREE.MeshStandardMaterial({ color: '#dcdcd6', roughness: 0.95 });
  const roofM = new THREE.MeshStandardMaterial({ color: '#5c5c5a', roughness: 1 });
  // a building: plain walls (world uvs) on every side, a painted front on the sides given, a flat roof. A painted side
  // is found by a spot near its middle; paint(P) draws it, from the viewer's left as seen from the street
  type Front = { at: P2; paint: (P: Pic, len: number) => void; nightK?: number; top?: number };
  const building = (p: number[], h: number, plain: THREE.MeshStandardMaterial, fronts: Front[], skipEdge?: (a: P2, b: P2) => boolean) => {
    const n = p.length / 2, Wl = new G(), Rf = new G();
    const edges: { a: P2; b: P2; o: P2; l: number }[] = [];
    for (let i = 0; i < n; i++) {
      const a: P2 = [p[i * 2], p[i * 2 + 1]], b: P2 = [p[((i + 1) % n) * 2], p[((i + 1) % n) * 2 + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.05) continue;
      let o: P2 = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
      const m: P2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (inside(p, m[0] + o[0] * 0.3, m[1] + o[1] * 0.3)) o = [-o[0], -o[1]];
      edges.push({ a, b, o, l });
    }
    const used = new Set<number>();
    for (const f of fronts) {
      let ei = -1, bd = Infinity;
      edges.forEach((e, i) => { const d = nearestOn([[e.a[0], e.a[1], e.b[0], e.b[1]]], f.at[0], f.at[1]).d; if (d < bd) { bd = d; ei = i; } });
      if (ei < 0) continue; used.add(ei);
      const e = edges[ei];
      // the viewer's left end first
      const rgt: P2 = [e.o[1], -e.o[0]], fwd = (e.b[0] - e.a[0]) * rgt[0] + (e.b[1] - e.a[1]) * rgt[1] > 0;
      const a0 = fwd ? e.a : e.b, a1 = fwd ? e.b : e.a, top = f.top ?? h;
      const P = pic(e.l, top, PX); f.paint(P, e.l);
      const m = lit({ map: tex(P.c), emissiveMap: tex(P.l), roughness: 0.85 }, f.nightK ?? 0.85);
      m.alphaTest = 0.5;
      const g2 = new G(); g2.wall(a0, a1, 0, top, e.o, 0, 1, 0, 1);
      // the sidewalk carried right up to the front (the map's outline sits back a little from the street's walk)
      const mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2;
      let gap = Infinity;
      for (const r of D.roads) { if (r.k > 4 || !near(r.p, [mx, mz], 120)) continue; const q = nearestOn([r.p], mx, mz); if (Math.abs((q.x - mx) * e.o[0] + (q.z - mz) * e.o[1]) > q.d * 0.8) gap = Math.min(gap, q.d - r.w / 2 - 0.05); }
      if (gap > 0.3 && gap < 9) {
        const A2: P2 = [e.a[0] + e.o[0] * gap, e.a[1] + e.o[1] * gap], B2: P2 = [e.b[0] + e.o[0] * gap, e.b[1] + e.o[1] * gap];
        Fp.quad([e.a[0], 0.15, e.a[1]], [e.b[0], 0.15, e.b[1]], [B2[0], 0.15, B2[1]], [A2[0], 0.15, A2[1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0]);
      }
      const me = g2.build(m, shadow); me.userData.rigid = true; root.add(me);
    }
    edges.forEach((e, i) => { if (!used.has(i) && !skipEdge?.(e.a, e.b)) Wl.wall(e.a, e.b, 0, h, e.o, 0, e.l / 3.2, 0, h / 3.04); });
    const tri = THREE.ShapeUtils.triangulateShape(Array.from({ length: n }, (_, i) => new THREE.Vector2(p[i * 2], p[i * 2 + 1])), []);
    for (const [a, b, c2] of tri) Rf.tri([p[a * 2], h - 0.35, p[a * 2 + 1]], [p[b * 2], h - 0.35, p[b * 2 + 1]], [p[c2 * 2], h - 0.35, p[c2 * 2 + 1]], [0, 0], [1, 0], [0, 1], [0, 1, 0]);
    const w = Wl.build(plain, shadow); w.userData.rigid = true; root.add(w);
    const rf = Rf.build(roofM); rf.userData.rigid = true; root.add(rf);
  };
  // a storefront bay: kickplate, the big window, a transom
  const bay = (P: Pic, x: number, w: number, y0 = 0.45, h = 2.3, frame = '#1c1d20') => { R(P, P.g, x - 0.05, 0, w + 0.1, y0, '#3a3634'); glass(P, x, y0, w, h, frame, 'rgba(255,214,150,0.95)', w > 2.6 ? 1 : 0); };
  const door = (P: Pic, x: number, w = 1.1, frame = '#1c1d20') => glass(P, x, 0.02, w, 2.25, frame, 'rgba(255,220,160,0.95)');
  const neonSign = (P: Pic, x: number, y: number, w: number, h: number, word: string, color: string, oval = true) => {
    P.g.fillStyle = '#1a1630'; P.g.beginPath();
    if (oval) P.g.ellipse((x + w / 2) * P.px, (P.h - y - h / 2) * P.px, (w / 2) * P.px, (h / 2) * P.px, 0, 0, Math.PI * 2); else P.g.roundRect(x * P.px, (P.h - y - h) * P.px, w * P.px, h * P.px, 0.25 * P.px);
    P.g.fill();
    tube(P, x, y, w, h, color, oval);
    text(P, word, x + w / 2, y + h / 2, h * 0.62, '#f6f0ff', 'italic 700 # Georgia, "Times New Roman", serif', 0.25, w * 0.8);
  };

  // SW: COPPER'S (the bar on the corner): red brick, a tall parapet, windows full of neon, two script signs
  const sw = bdg('sw');
  if (sw) {
    const paintBar = (P: Pic, len: number, side: 'cooper' | 'young') => {
      bricks(P, 0, 0, len, P.h, [150, 64, 46], side === 'cooper' ? 11 : 12);
      R(P, P.g, 0, P.h - 0.35, len, 0.35, '#7c3a2c'); R(P, P.g, 0, P.h - 0.42, len, 0.07, '#d8cfc0'); // the coping
      const bays = Math.max(2, Math.round(len / 4.2)), bw = len / bays;
      for (let k = 0; k < bays; k++) {
        const x = k * bw + 0.5;
        if ((side === 'cooper' && k === bays - 2) || (side === 'young' && k === 1)) { door(P, x + bw / 2 - 1.05, 1.1); R(P, P.g, x + bw / 2 - 1.1, 2.42, 2.2, 0.1, '#1c1d20'); continue; }
        bay(P, x, bw - 1.0, 0.55, 1.9);
        // beer signs in the windows
        const r = rng(k * 13 + len);
        for (let q = 0; q < 2; q++) { const c2 = ['#ff3b6a', '#3bc8ff', '#ffd23b', '#7bff5a'][Math.floor(r() * 4)]; tube(P, x + 0.35 + q * (bw - 2.0) * 0.7, 1.45 + r() * 0.3, 0.55, 0.3, c2, r() < 0.5); }
      }
      // the script sign up on the parapet near the corner (oval, purple tube, white letters)
      const sx = side === 'cooper' ? len - 6.2 : 1.2;
      neonSign(P, sx, P.h - 1.75, 4.2, 1.3, "Copper's", '#b46cff');
    };
    building(sw.p, 5.6, wallMat('sw', [150, 64, 46]), [
      { at: [802.5, 1167], paint: (P, l) => paintBar(P, l, 'cooper') },
      { at: [795, 1155], paint: (P, l) => paintBar(P, l, 'young') },
    ]);
  }
  // the deli west of it on Young: painted windows full of lights, the round sunburst sign over the door
  const deli = bdg('deli');
  if (deli) {
    building(deli.p, 5.4, wallMat('deli', [120, 70, 56]), [{
      at: [770, 1157.4], paint: (P, l) => {
        bricks(P, 0, 0, l, P.h, [118, 66, 52], 21);
        R(P, P.g, 0, 0, l, 3.1, '#2a3a6a'); // the painted lower front
        for (let k = 0; k < 4; k++) {
          const x = 0.6 + k * (l - 1.2) / 4, w = (l - 1.2) / 4 - 0.6;
          if (k === 2) { door(P, x + w / 2 - 0.55, 1.1, '#8a1c1c'); continue; }
          glass(P, x, 0.5, w, 2.3, '#101418', 'rgba(255,226,170,0.95)');
          // string lights in the windows
          for (let s = 0; s < 10; s++) { const lx = x + 0.15 + (s / 9) * (w - 0.3), ly = 2.55 - Math.sin((s / 9) * Math.PI) * 0.3; R(P, P.g, lx, ly, 0.06, 0.06, '#fff2c0'); R(P, P.lg, lx - 0.03, ly - 0.03, 0.12, 0.12, '#fff2c0'); }
        }
        R(P, P.g, 0, 3.1, l, 0.12, '#c8a040');
      },
    }]);
  }
  // SE: LOTUS LANE BISTRO: the long dark brick strip, mustard pilasters, the white sign panel near the corner
  const se = bdg('se');
  let seRoof: { p: number[]; h: number } | null = null;
  if (se) {
    const H = 4.6;
    building(se.p, H, wallMat('se', [88, 64, 66]), [
      { at: [842, 1154.1], paint: (P, l) => {
        bricks(P, 0, 0, l, P.h, [86, 62, 64], 31, 'rgba(10,8,10,0.45)');
        R(P, P.g, 0, P.h - 0.7, l, 0.7, '#5a2a30'); R(P, P.g, 0, P.h - 0.78, l, 0.08, '#2a1a1c'); // the maroon band at the top
        // from the corner (left as you look south at it from Young): the sign panel, the windows, then long blank brick
        R(P, P.g, 2.2, 2.75, 6.2, 0.95, '#efeae0'); R(P, P.g, 2.2, 2.75, 6.2, 0.06, '#9a8a6a');
        text(P, 'LOTUS LANE', 5.3, 3.24, 0.62, '#b8282a', '900 # "Arial Black", Arial, sans-serif', 0.15, 5.8);
        glass(P, 2.4, 0.5, 2.6, 2.05, '#2a2a30', 'rgba(255,226,170,0.95)', 1); glass(P, 5.6, 0.5, 2.6, 2.05, '#2a2a30', 'rgba(255,226,170,0.95)', 1);
        door(P, 0.6, 1.1, '#2a2a30');
        for (let x = 11; x < l - 3; x += 7.5) { glass(P, x, 0.9, 1.4, 1.6, '#2a2a30'); }
      }, top: H },
      { at: [820.8, 1159], paint: (P, l) => {
        bricks(P, 0, 0, l, P.h, [86, 62, 64], 32, 'rgba(10,8,10,0.45)');
        R(P, P.g, 0, P.h - 0.7, l, 0.7, '#5a2a30');
        glass(P, 0.8, 0.5, l - 4.2, 2.1, '#2a2a30', 'rgba(255,226,170,0.95)', 2); door(P, l - 2.6, 1.1, '#2a2a30');
      }, top: H },
    ]);
    // the mustard pilasters, standing proud of the brick along Young
    const p = se.p; let best = [0, 0, 0, 0], bd = Infinity;
    for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, mx = (p[i] + p[j]) / 2, mz = (p[i + 1] + p[j + 1]) / 2, d = Math.hypot(mx - 842, mz - 1154); if (d < bd) { bd = d; best = [p[i], p[i + 1], p[j], p[j + 1]]; } }
    const [ax, az, bx, bz] = best, l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l;
    let ox = uz, oz = -ux; if (inside(p, (ax + bx) / 2 + ox * 0.3, (az + bz) / 2 + oz * 0.3)) { ox = -ox; oz = -oz; }
    const mustard = col('#c89a3a');
    for (let s = 0.3; s < l; s += 7.4) {
      const x = ax + ux * s + ox * 0.18, z = az + uz * s + oz * 0.18;
      Pt.box({ ox: x, oz: z, nx: ox, nz: oz, ux: -oz, uz: ox }, 0, 0, 0, 0.75, H - 0.6, 0.36, mustard);
      Pt.box({ ox: x, oz: z, nx: ox, nz: oz, ux: -oz, uz: ox }, 0, 0.05, 0, 0.9, 0.55, 0.48, col('#a87c2c'));
    }
    seRoof = { p, h: H };
  }
  // the two billboards up on the strip's roof, on steel frames: MEMPHYS WATER, both
  if (seRoof) {
    const steel = col('#4a4c50');
    const board = (cx: number, cz: number, face: number, lines: [string, string], bg: string, fg: string) => {
      const P = pic(8.5, 3.2, 48);
      const g = P.g, gr = g.createLinearGradient(0, 0, 8.5 * P.px, 0); gr.addColorStop(0, bg); gr.addColorStop(1, '#0b2a4a'); g.fillStyle = gr; g.fillRect(0, 0, 8.5 * P.px, 3.2 * P.px);
      // the bottle: a tall blue water bottle with the M on its label
      R(P, g, 0.5, 0.35, 1.0, 2.1, '#a8d8f0'); R(P, g, 0.72, 2.45, 0.56, 0.3, '#a8d8f0'); R(P, g, 0.78, 2.75, 0.44, 0.2, '#1a5aa8');
      R(P, g, 0.5, 1.0, 1.0, 0.8, '#1a5aa8'); text(P, 'M', 1.0, 1.4, 0.6, '#ffffff', '900 # "Arial Black", Arial, sans-serif');
      text(P, lines[0], 5.0, 2.3, 0.95, fg, '900 # "Arial Black", Arial, sans-serif', 0, 6.4);
      text(P, lines[1], 5.0, 1.05, 0.5, '#ffd23b', '700 # Arial, sans-serif', 0, 6.4);
      R(P, P.lg, 0, 0, 8.5, 3.2, 'rgba(255,255,255,0.55)');
      const m = lit({ map: tex(P.c), emissiveMap: tex(P.l), roughness: 0.7 }, 0.7);
      const y0 = seRoof!.h + 2.0;
      const fx = Math.cos(face), fz = Math.sin(face), ux = fz, uz = -fx; // (u: the viewer's right, facing the board)
      const a: P2 = [cx - ux * 4.25, cz - uz * 4.25], b: P2 = [cx + ux * 4.25, cz + uz * 4.25];
      const bg2 = new G(); bg2.wall(a, b, y0, y0 + 3.2, [fx, fz], 0, 1, 0, 1); const me = bg2.build(m); me.userData.rigid = true; root.add(me);
      // the back, the frame, the legs, the catwalk
      Mt.wall(b, a, y0, y0 + 3.2, [-fx, -fz], 0, 1, 0, 1, steel);
      Mt.box({ ox: cx - fx * 0.05, oz: cz - fz * 0.05, nx: fx, nz: fz, ux, uz }, 0, -0.2, y0 - 0.25, 8.8, 0.18, 0.9, steel);
      for (const s of [-3.4, -1.2, 1.2, 3.4]) { const x = cx + ux * s - fx * 0.6, z = cz + uz * s - fz * 0.6; Mt.box({ ox: x, oz: z, nx: fx, nz: fz, ux, uz }, 0, 0, seRoof!.h - 0.4, 0.2, y0 - seRoof!.h + 3.4, 0.2, steel); }
    };
    // one facing back up Cooper toward the corner, one angled at the intersection
    board(833, 1161.5, -Math.PI / 2 - 0.05, ['MEMPHYS WATER', 'COLD AS THE RIVER IS WIDE'], '#1a7ad0', '#ffffff');
    board(850.5, 1160.5, -Math.PI / 2 - 0.55, ['STAY COLD, MEMPHIS', 'MEMPHYS WATER · ASK FOR IT ICED'], '#0e5a9a', '#ffffff');
  }
  // NE: RIVER SUDS SOAP CO. wraps the plaza: tan brick, a columned walk under a terracotta tile roof along the corner
  const neB = bdg('ne');
  if (neB) {
    const H = 5.5, tan: [number, number, number] = [196, 160, 112];
    const store = (P: Pic, l: number, sign?: string) => {
      bricks(P, 0, 0, l, P.h, tan, Math.round(l * 7));
      R(P, P.g, 0, P.h - 0.3, l, 0.3, '#e6dcc6');
      const n = Math.max(1, Math.round(l / 4.5)), w = l / n;
      for (let k = 0; k < n; k++) { if (w < 1.6) continue; if (k === Math.floor(n / 2)) door(P, k * w + w / 2 - 0.6, 1.2); else bay(P, k * w + 0.45, w - 0.9, 0.5, 2.4); }
      if (sign) { R(P, P.g, l / 2 - 3.2, 3.55, 6.4, 1.0, '#2a3a32'); text(P, sign, l / 2, 4.05, 0.62, '#f4ecd6', 'italic 700 # Georgia, "Times New Roman", serif', 0.2, 6.0); }
    };
    const fronts: Front[] = [];
    const p = neB.p, n = p.length / 2;
    // every side that faces the plaza or a street
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ax = p[i * 2], az = p[i * 2 + 1], bx = p[j * 2], bz = p[j * 2 + 1], l = Math.hypot(bx - ax, bz - az);
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, a = (mx - NE[0]) * eY[0] + (mz - NE[1]) * eY[1], b = (mx - NE[0]) * nC[0] + (mz - NE[1]) * nC[1];
      if (l < 1.5 || a > 50 || b > 60 || (a > 15 && b > 8)) continue;
      const main = l > 6 && Math.abs(Math.atan2(bz - az, bx - ax)) > 0.4 && Math.abs(Math.atan2(bz - az, bx - ax)) < 1.2; // the long diagonal toward the plaza
      fronts.push({ at: [mx, mz], paint: (P, L) => store(P, L, main ? 'River Suds Soap Co.' : L > 9 ? 'Spin City Records' : undefined), top: H });
    }
    building(p, H, wallMat('ne', tan), fronts);
    // the columned walk: white columns out front of the diagonal faces, a tile roof sloping down to them
    const tile = (() => { const [c, g] = canvas(64, 64); g.fillStyle = '#b05a34'; g.fillRect(0, 0, 64, 64); g.fillStyle = 'rgba(60,20,10,0.4)'; for (let y = 0; y < 64; y += 16) g.fillRect(0, y + 12, 64, 4); for (let x = 0; x < 64; x += 10) g.fillRect(x, 0, 2, 64); return tex(c, true); })();
    const Tg = new G();
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ax = p[i * 2], az = p[i * 2 + 1], bx = p[j * 2], bz = p[j * 2 + 1], l = Math.hypot(bx - ax, bz - az);
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, a = (mx - NE[0]) * eY[0] + (mz - NE[1]) * eY[1], b = (mx - NE[0]) * nC[0] + (mz - NE[1]) * nC[1];
      if (l < 4 || a < 10 || a > 40 || b > 20 || b < 0) continue;
      const ux = (bx - ax) / l, uz = (bz - az) / l; let ox = uz, oz = -ux; if (inside(p, mx + ox * 0.3, mz + oz * 0.3)) { ox = -ox; oz = -oz; }
      const D2 = 2.0, y1 = 3.7, y0 = 3.15;
      const A: P2 = [ax, az], B: P2 = [bx, bz], A2: P2 = [ax + ox * D2, az + oz * D2], B2: P2 = [bx + ox * D2, bz + oz * D2];
      Tg.quad(V3(A, y1), V3(B, y1), V3(B2, y0), V3(A2, y0), [0, 0], [l / 1.5, 0], [l / 1.5, 1.4], [0, 1.4], [ox * 0.55, D2, oz * 0.55]);
      Pt.wall(A2, B2, y0 - 0.3, y0, [ox, oz], 0, 1, 0, 1, col('#efe8da'));
      Pt.quad(V3(A, y0 - 0.3), V3(B, y0 - 0.3), V3(B2, y0 - 0.3), V3(A2, y0 - 0.3), [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], col('#efe8da'));
      const cols = Math.max(2, Math.round(l / 3.2));
      for (let k = 0; k <= cols; k++) { const s = 0.3 + ((l - 0.6) * k) / cols, x = ax + ux * s + ox * (D2 - 0.25), z = az + uz * s + oz * (D2 - 0.25); Pt.cyl(x, 0.16, z, 0.16, 0.14, y0 - 0.46, 10, col('#f2eee4')); Pt.box({ ox: x, oz: z, nx: ox, nz: oz, ux: -oz, uz: ox }, 0, 0, y0 - 0.32, 0.42, 0.06, 0.42, col('#f2eee4')); C.addCircle(x, z, 0.2); }
    }
    if (!Tg.empty) { const me = Tg.build(new THREE.MeshStandardMaterial({ map: tile, roughness: 0.8 }), shadow); root.add(me); }
  }
  // NW: BANK OF MEMPHYS: pale stucco, the curved mission parapet, the drive-through canopy on square posts, the pylon
  const nw = bdg('nw');
  if (nw) {
    const p = nw.p;
    // the walls: the main block is the part west of the drive-through (the outline's first four corners and the last)
    const body: P2[] = [];
    for (let i = 0; i < p.length; i += 2) body.push([p[i], p[i + 1]]);
    const minX = Math.min(...body.map((q) => q[0])), maxZ = Math.max(...body.map((q) => q[1]));
    const blk = body.filter((q) => q[1] < maxZ - 6 || q[0] < minX + 9);
    const bp = blk.flat(), H = 5.0;
    const stucco = (P: Pic, l: number, front: boolean) => {
      R(P, P.g, 0, 0, l, P.h, '#dcdcd6');
      const r = rng(Math.round(l * 5)); P.g.globalAlpha = 0.08; for (let k = 0; k < 300; k++) R(P, P.g, r() * l, r() * P.h, 0.3, 0.2, r() < 0.5 ? '#000' : '#fff'); P.g.globalAlpha = 1;
      // the curved parapet: a raised arch in the middle of the front, a dark cap
      if (front) {
        P.g.clearRect(0, 0, l * P.px, 1.4 * P.px);
        poly(P, P.g, [[0, P.h - 1.4], [l * 0.3, P.h - 1.4], ...Array.from({ length: 13 }, (_, k) => [l * 0.3 + (l * 0.4 * k) / 12, P.h - 1.4 + Math.sin((k / 12) * Math.PI) * 1.3]), [l, P.h - 1.4], [l, 0], [0, 0]], '#dcdcd6');
        R(P, P.g, 0, P.h - 1.5, l, 0.1, '#4a4c50');
        text(P, 'BANK OF MEMPHYS', l / 2, P.h - 2.2, 0.5, '#153f60', '700 # Georgia, "Times New Roman", serif', 0.1, l * 0.7);
      } else R(P, P.g, 0, P.h - 1.5, l, 0.1, '#4a4c50');
      for (let x = 1.0; x < l - 2; x += 3.3) glass(P, x, 0.8, 2.0, 2.0, '#2a3036');
    };
    building(bp, H + 1.4, stuccoM, [
      { at: [786.9, 1118], paint: (P, l) => stucco(P, l, true), top: H + 1.4 },
      { at: [778.5, 1123.2], paint: (P, l) => stucco(P, l, false), top: H + 1.4 },
    ]);
    C.addPoly(bp, H);
    // the canopy over the drive-through lane
    const cv = body.filter((q) => !blk.includes(q));
    if (cv.length >= 2) {
      const ring = [...cv, ...blk.filter((q) => cv.some((c2) => Math.hypot(c2[0] - q[0], c2[1] - q[1]) < 9.5))];
      const cx = ring.reduce((s, q) => s + q[0], 0) / ring.length, cz2 = ring.reduce((s, q) => s + q[1], 0) / ring.length;
      ring.sort((a, b) => Math.atan2(a[1] - cz2, a[0] - cx) - Math.atan2(b[1] - cz2, b[0] - cx));
      const y = 3.9, k = col('#e4e4de');
      const tri = THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), []);
      for (const [a, b, c2] of tri) { Pt.tri(V3(ring[a], y + 0.7), V3(ring[b], y + 0.7), V3(ring[c2], y + 0.7), [0, 0], [1, 0], [0, 1], [0, 1, 0], k); Pt.tri(V3(ring[a], y), V3(ring[b], y), V3(ring[c2], y), [0, 0], [1, 0], [0, 1], [0, -1, 0], col('#c8c8c2')); }
      for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], m: P2 = [(a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cz2]; Pt.wall(a, b, y, y + 0.7, m, 0, 1, 0, 1, k); }
      for (const q of cv) { const x = cx + (q[0] - cx) * 0.85, z = cz2 + (q[1] - cz2) * 0.85; Pt.box({ ox: x, oz: z, nx: 0, nz: 1, ux: -1, uz: 0 }, 0, 0, 0, 0.6, y, 0.6, k); C.addCircle(x, z, 0.4); }
    }
    // the pylon sign by the corner: a white post with a rounded top, the bank's blue panel
    {
      const sx = NW[0] - 2.2, sz = NW[1] - 2.6;
      const P = pic(1.4, 3.6, 64);
      R(P, P.g, 0, 0, 1.4, 3.6, '#f2f0ea'); P.g.clearRect(0, 0, 1.4 * P.px, 0.4 * P.px);
      poly(P, P.g, [[0, 3.2], [0.2, 3.5], [0.7, 3.6], [1.2, 3.5], [1.4, 3.2], [1.4, 0], [0, 0]], '#f2f0ea');
      R(P, P.g, 0.12, 1.6, 1.16, 1.3, '#153f60'); text(P, 'BANK', 0.7, 2.5, 0.28, '#ffffff', '700 # Georgia, serif', 0.1); text(P, 'MEMPHYS', 0.7, 2.0, 0.22, '#c4a05b', '700 # Georgia, serif', 0.1, 1.05);
      R(P, P.lg, 0.12, 1.6, 1.16, 1.3, '#9ab8d8');
      const m = lit({ map: tex(P.c), emissiveMap: tex(P.l), side: THREE.DoubleSide, alphaTest: 0.5 }, 0.6);
      const g2 = new G(); g2.wall([sx - 0.5, sz + 0.5], [sx + 0.5, sz - 0.5], 0, 3.6, [-0.7, -0.7], 0, 1, 0, 1); root.add(g2.build(m));
      C.addCircle(sx, sz, 0.5);
    }
    // the lot between the bank and the corner
    {
      const lotK = col('#4a4a4c'), x0 = Math.max(...blk.map((q) => q[0])) + 1, x1 = NW[0] - 2.8, z0 = NW[1] - 26, z1 = NW[1] - 2.8;
      if (x1 > x0 + 3) {
        const L = new G(), Ps: P2[] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
        L.quad(V3(Ps[0], 0.05), V3(Ps[1], 0.05), V3(Ps[2], 0.05), V3(Ps[3], 0.05), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], lotK);
        for (let z = z0 + 1.5; z < z1 - 2; z += 2.8) L.quad(V3([x1 - 5.2, z], 0.06), V3([x1 - 0.4, z], 0.06), V3([x1 - 0.4, z + 0.12], 0.06), V3([x1 - 5.2, z + 0.12], 0.06), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#e8e4d8'));
        const me = L.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
        root.add(me);
      }
    }
  }

  // ---- the materials that are left
  const brickM = new THREE.MeshStandardMaterial({ map: brickTex([164, 80, 56], 5), vertexColors: true, roughness: 0.92 });
  if (!Br.empty) root.add(Br.build(brickM, shadow));
  if (!Pt.empty) root.add(Pt.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), shadow));
  if (!Mt.empty) root.add(Mt.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.55 }), shadow));
  if (!Fp.empty) root.add(Fp.build(flatM(-1, { color: '#cdc8be' })));
}

// =====================================================================================================================
// the trestle
function buildTrestle(D: RealData, C: Colliders, root: THREE.Group, shadow: boolean) {
  const cooper = D.roads.filter((r) => isCooper(r.n) && near(r.p, TRESTLE, 80));
  if (!cooper.length) return;
  const cl = nearestOn(cooper.map((r) => r.p), TRESTLE[0], TRESTLE[1]);
  const X0: P2 = [cl.x, cl.z];
  let cw = 13; { let bd = Infinity; for (const r of cooper) { const q = nearestOn([r.p], X0[0], X0[1]); if (q.d < bd) { bd = q.d; cw = r.w; } } }
  // the tracks over the street: every piece of rail that passes within reach of the crossing
  const rails: { ri: number; p: number[] }[] = [];
  D.rails.forEach((r, ri) => { if (r.t || r.p.length < 4) return; if (nearestOn([r.p], X0[0], X0[1]).d < 14) rails.push({ ri, p: r.p }); });
  if (!rails.some(({ ri }) => railDeck.has(ri))) return;
  // the frame: u along the tracks (eastward), n across them (southward)
  let ux = 0, uz = 0;
  for (const { p } of rails) { let dx = p[p.length - 2] - p[0], dz = p[p.length - 1] - p[1]; if (dx < 0) { dx = -dx; dz = -dz; } ux += dx; uz += dz; }
  { const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l; }
  const nx = -uz, nz = ux; // (n points south-ish: z grows south)
  const A = (x: number, z: number) => (x - X0[0]) * ux + (z - X0[1]) * uz, B = (x: number, z: number) => (x - X0[0]) * nx + (z - X0[1]) * nz;
  const Wp = (a: number, b: number): P2 => [X0[0] + ux * a + nx * b, X0[1] + uz * a + nz * b];
  // each track: its side offset and its height along a (the deck where the map has a bridge, else the rail's own ground)
  interface Track { b: number; samples: { a: number; y: number; open: boolean }[] }
  const tracks: Track[] = [];
  const hAt = (ri: number, p: number[], x: number, z: number) => {
    const dk = railDeck.get(ri);
    if (!dk) return railGround(x, z);
    let best = 0, bd = Infinity;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      if (d < bd) { bd = d; best = dk[i / 2] + (dk[i / 2 + 1] - dk[i / 2]) * t; }
    }
    return best;
  };
  for (const { ri, p } of rails) {
    const mid = nearestOn([p], X0[0], X0[1]), b = B(mid.x, mid.z);
    let t = tracks.find((q) => Math.abs(q.b - b) < 1.5);
    if (!t) { t = { b, samples: [] }; tracks.push(t); }
    for (let a = -TR_R; a <= TR_R; a += 1) {
      const [x, z] = Wp(a, b), q = nearestOn([p], x, z);
      if (q.d > 0.6) continue;
      const y = hAt(ri, p, q.x, q.z) + 0.07;
      t.samples.push({ a, y, open: groundY(q.x, q.z) < y - 3.2 });
    }
    trestleRails.add(ri);
  }
  trestleRails = new Set(trestleRails);
  for (const t of tracks) t.samples.sort((p, q) => p.a - q.a);
  tracks.sort((p, q) => p.b - q.b);
  if (!tracks.length) return;
  // the open stretch over the cut, shared by all tracks (what the steel spans), and each track's heights along it
  let a0 = Infinity, a1 = -Infinity;
  for (const t of tracks) for (const s of t.samples) if (s.open) { a0 = Math.min(a0, s.a); a1 = Math.max(a1, s.a); }
  if (!isFinite(a0)) return;
  a0 -= 1.5; a1 += 1.5;
  const yOf = (t: Track, a: number) => {
    const s = t.samples; if (!s.length) return 0;
    if (a <= s[0].a) return s[0].y; if (a >= s[s.length - 1].a) return s[s.length - 1].y;
    for (let i = 0; i + 1 < s.length; i++) if (a >= s[i].a && a <= s[i + 1].a) return s[i].y + ((s[i + 1].y - s[i].y) * (a - s[i].a)) / (s[i + 1].a - s[i].a || 1);
    return s[0].y;
  };
  const spanOf = (t: Track) => { const s = t.samples; return [Math.max(a0, s[0]?.a ?? a0), Math.min(a1, s[s.length - 1]?.a ?? a1)] as [number, number]; };
  const V = (a: number, b: number, y: number) => { const [x, z] = Wp(a, b); return [x, y, z]; };

  const steel = col('#2c2e30'), steelD = col('#1e2022'), rust = col('#3a302a');
  const S = new G(); // the steel, vertex-colored
  const GIRD = 1.15, HW = 1.35; // girder depth under the deck, and its offset from the track's middle
  const step = 2;
  for (const t of tracks) {
    const [s0, s1] = spanOf(t); if (s1 - s0 < 2) continue;
    for (let a = s0; a < s1 - 0.01; a += step) {
      const b2 = Math.min(s1, a + step), ya = yOf(t, a) - 0.1, yb = yOf(t, b2) - 0.1;
      for (const sd of [-1, 1]) {
        const o = t.b + sd * HW;
        // the web, both faces, and the two flanges
        S.quad(V(a, o, ya - GIRD), V(b2, o, yb - GIRD), V(b2, o, yb), V(a, o, ya), [0, 0], [1, 0], [1, 1], [0, 1], [nx * sd, 0, nz * sd], steel);
        S.quad(V(a, o - 0.02 * sd, ya - GIRD), V(b2, o - 0.02 * sd, yb - GIRD), V(b2, o - 0.02 * sd, yb), V(a, o - 0.02 * sd, ya), [0, 0], [1, 0], [1, 1], [0, 1], [-nx * sd, 0, -nz * sd], steelD);
        for (const [yy, up] of [[0, 1], [-GIRD, -1]] as [number, number][]) {
          S.quad(V(a, o - 0.22, ya + yy), V(b2, o - 0.22, yb + yy), V(b2, o + 0.22, yb + yy), V(a, o + 0.22, ya + yy), [0, 0], [1, 0], [1, 1], [0, 1], [0, up, 0], steel);
          S.quad(V(a, o - 0.22 * sd, ya + yy - 0.06 * up), V(b2, o - 0.22 * sd, yb + yy - 0.06 * up), V(b2, o - 0.22 * sd, yb + yy), V(a, o - 0.22 * sd, ya + yy), [0, 0], [1, 0], [1, 1], [0, 1], [-nx * sd, 0, -nz * sd], steelD);
        }
      }
      // the deck plate under the ties, and its underside
      S.quad(V(a, t.b - HW, ya - 0.04), V(b2, t.b - HW, yb - 0.04), V(b2, t.b + HW, yb - 0.04), V(a, t.b + HW, ya - 0.04), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], rust);
      S.quad(V(a, t.b - HW, ya - 0.1), V(b2, t.b - HW, yb - 0.1), V(b2, t.b + HW, yb - 0.1), V(a, t.b + HW, ya - 0.1), [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], steelD);
    }
    // the cross frames between the two girders, every 2 m
    for (let a = Math.ceil(s0); a <= s1; a += 2) { const y = yOf(t, a) - 0.1; S.quad(V(a, t.b - HW, y - GIRD + 0.1), V(a, t.b + HW, y - GIRD + 0.1), V(a, t.b + HW, y - 0.15), V(a, t.b - HW, y - 0.15), [0, 0], [1, 0], [1, 1], [0, 1], [ux, 0, uz], steelD); }
  }
  // between neighboring tracks a little apart: steel deck plate across, so the street sees one structure overhead
  for (let i = 0; i + 1 < tracks.length; i++) {
    const t0 = tracks[i], t1 = tracks[i + 1]; if (t1.b - t0.b > 9.5) continue;
    const [p0, q0] = spanOf(t0), [p1, q1] = spanOf(t1), s0 = Math.max(p0, p1), s1 = Math.min(q0, q1);
    for (let a = s0; a < s1 - 0.01; a += step) {
      const b2 = Math.min(s1, a + step);
      const y0a = yOf(t0, a) - 0.14, y0b = yOf(t0, b2) - 0.14, y1a = yOf(t1, a) - 0.14, y1b = yOf(t1, b2) - 0.14;
      S.quad(V(a, t0.b + HW, y0a), V(b2, t0.b + HW, y0b), V(b2, t1.b - HW, y1b), V(a, t1.b - HW, y1a), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], rust);
      S.quad(V(a, t0.b + HW, y0a - 0.06), V(b2, t0.b + HW, y0b - 0.06), V(b2, t1.b - HW, y1b - 0.06), V(a, t1.b - HW, y1a - 0.06), [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], steelD);
    }
  }

  // ---- the bent on the west curb: a column under each girder, a cap across, struts between them
  {
    const cA = (b: number) => { // where the west curb line crosses this side line
      for (let a = a0; a <= a1; a += 0.25) { const [x, z] = Wp(a, b), q = nearestOn(cooper.map((r) => r.p), x, z); if (x < q.x && q.d > cw / 2 + 0.35 && q.d < cw / 2 + 0.9) return a; }
      return null;
    };
    const cols: { x: number; z: number; top: number; bot: number }[] = [];
    for (const t of tracks) for (const sd of [-1, 1]) {
      const o = t.b + sd * HW, a = cA(o); if (a === null) continue;
      const [x, z] = Wp(a, o), top = yOf(t, a) - 0.1 - GIRD, bot = groundY(x, z) - 0.2;
      if (top - bot < 2) continue;
      cols.push({ x, z, top, bot });
      // an H column: two flanges and a web, with a base plate
      const F = { ox: x, oz: z, nx: ux, nz: uz, ux: -uz, uz: ux };
      S.box(F, 0, 0.18, bot, 0.5, top - bot, 0.05, steel); S.box(F, 0, -0.18, bot, 0.5, top - bot, 0.05, steel); S.box(F, 0, 0, bot, 0.06, top - bot, 0.36, steelD);
      S.box(F, 0, 0, bot, 0.8, 0.28, 0.8, steelD);
      C.addCircle(x, z, 0.42);
      // the cap under the girder
      S.box(F, 0, 0, top - 0.4, 0.6, 0.4, 1.0, steel);
    }
    // struts tying the columns together, low and high
    cols.sort((p, q) => B(p.x, p.z) - B(q.x, q.z));
    for (let i = 0; i + 1 < cols.length; i++) {
      const p = cols[i], q = cols[i + 1], l = Math.hypot(q.x - p.x, q.z - p.z); if (l > 9) continue;
      const dx = (q.x - p.x) / l, dz = (q.z - p.z) / l, F = { ox: (p.x + q.x) / 2, oz: (p.z + q.z) / 2, nx: -dz, nz: dx, ux: dx, uz: dz };
      for (const y of [Math.min(p.top, q.top) - 1.0, Math.max(p.bot, q.bot) + 2.6]) S.box(F, 0, 0, y, l, 0.22, 0.14, steelD);
    }
  }

  // ---- the two faces: the lattice side panel under the cutouts, and the cutouts themselves
  const faces = [{ t: tracks[0], sd: -1 }, { t: tracks[tracks.length - 1], sd: 1 }];
  const lattice = (() => {
    const [c, g] = canvas(256, 128);
    g.fillStyle = '#25272a'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#3a3c40'; g.fillRect(0, 0, 256, 18); g.fillRect(0, 110, 256, 18);
    g.strokeStyle = '#3c3e42'; g.lineWidth = 9;
    for (let x = -128; x < 384; x += 64) { g.beginPath(); g.moveTo(x, 18); g.lineTo(x + 64, 110); g.stroke(); g.beginPath(); g.moveTo(x + 64, 18); g.lineTo(x, 110); g.stroke(); }
    g.fillStyle = '#0e0f10'; for (let x = 0; x < 256; x += 64) { g.fillRect(x + 4, 22, 56, 2); }
    g.fillStyle = '#55585c'; for (let x = 4; x < 256; x += 10) { g.fillRect(x, 6, 3, 3); g.fillRect(x, 118, 3, 3); }
    const t = tex(c, true); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.4 });
  })();
  const Lg = new G();
  for (const { t, sd } of faces) {
    const [s0, s1] = spanOf(t), o = t.b + sd * (HW + 0.26);
    for (let a = s0; a < s1 - 0.01; a += step) {
      const b2 = Math.min(s1, a + step), ya = yOf(t, a), yb = yOf(t, b2);
      Lg.quad(V(a, o, ya - GIRD - 0.12), V(b2, o, yb - GIRD - 0.12), V(b2, o, yb + 0.3), V(a, o, ya + 0.3), [a / 2.2, 0], [b2 / 2.2, 0], [b2 / 2.2, 1], [a / 2.2, 1], [nx * sd, 0, nz * sd]);
      Lg.quad(V(a, o, ya + 0.3), V(b2, o, yb + 0.3), V(b2, o - sd * 0.3, yb + 0.3), V(a, o - sd * 0.3, ya + 0.3), [0, 0.1], [0.1, 0.1], [0.1, 0.12], [0, 0.12], [0, 1, 0]);
    }
  }
  root.add(Lg.build(lattice, shadow));

  // the cutouts: one painted strip per face, cut out along the rooflines
  const cutMat = (paint: (P: Pic) => void, len: number) => {
    const P = pic(len, 5.6, 40, false); paint(P);
    return new THREE.MeshStandardMaterial({ map: tex(P.c), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 });
  };
  for (const { t, sd } of faces) {
    const [s0, s1] = spanOf(t), len = s1 - s0 + 2, o = t.b + sd * (HW + 0.32);
    // a viewer outside face sd looks along -n*sd, and their right hand points along sd * u: so on the south face
    // (sd > 0) the picture starts at the -a end, on the north face at the +a end
    const leftA = sd > 0 ? s0 - 1 : s1 + 1, dirA = sd > 0 ? 1 : -1;
    const m = cutMat((P) => (sd < 0 ? northFace : southFace)(P, len), len);
    const Cg = new G(), n = Math.ceil(len / 2);
    for (let k = 0; k < n; k++) {
      const u0 = k / n, u1 = (k + 1) / n, aa = leftA + dirA * len * u0, ab = leftA + dirA * len * u1;
      const ya = yOf(t, aa) + 0.28, yb = yOf(t, ab) + 0.28;
      Cg.quad(V(aa, o, ya), V(ab, o, yb), V(ab, o, yb + 5.6), V(aa, o, ya + 5.6), [u0, 0], [u1, 0], [u1, 1], [u0, 1], [nx * sd, 0, nz * sd]);
    }
    const me = Cg.build(m, shadow); root.add(me);
  }

  // ---- the abutments: the dug street's retaining walls by the trestle, whitewashed; I LOVE YOU on the east one
  {
    const [wc, wg] = canvas(256, 256), r = rng(17);
    wg.fillStyle = '#e8e6e0'; wg.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 140; k++) { wg.fillStyle = `rgba(${r() < 0.5 ? '120,116,108' : '255,255,255'},${0.05 + r() * 0.08})`; wg.fillRect(r() * 256, r() * 256, 2 + r() * 6, 20 + r() * 90); }
    wg.fillStyle = 'rgba(90,86,80,0.18)'; for (let y = 0; y < 256; y += 64) wg.fillRect(0, y, 256, 2);
    const wm = new THREE.MeshStandardMaterial({ map: tex(wc, true), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const Wg = new G(), out: { x: number; z: number; nx: number; nz: number; foot: number; top: number; l: number; ux: number; uz: number }[] = [];
    for (const w of dipWalls) {
      const [ax, az, ex, ez, fa, fb, ta, tb, wnx, wnz] = w, mx = (ax + ex) / 2, mz = (az + ez) / 2;
      if (Math.abs(A(mx, mz)) > 40 || Math.abs(B(mx, mz)) > 34) continue;
      const l = Math.hypot(ex - ax, ez - az); if (l < 0.1) continue;
      const o = 0.04;
      Wg.quad([ax + wnx * o, fa, az + wnz * o], [ex + wnx * o, fb, ez + wnz * o], [ex + wnx * o, tb + 0.02, ez + wnz * o], [ax + wnx * o, ta + 0.02, az + wnz * o], [0, fa / 3], [l / 3, fb / 3], [l / 3, tb / 3], [0, ta / 3], [wnx, 0, wnz]);
      Wg.quad([ax, ta + 0.03, az], [ex, tb + 0.03, ez], [ex - wnx * 0.35, tb + 0.03, ez - wnz * 0.35], [ax - wnx * 0.35, ta + 0.03, az - wnz * 0.35], [0, 0], [l / 3, 0], [l / 3, 0.1], [0, 0.1], [0, 1, 0]);
      out.push({ x: mx, z: mz, nx: wnx, nz: wnz, foot: (fa + fb) / 2, top: (ta + tb) / 2, l, ux: (ex - ax) / l, uz: (ez - az) / l });
    }
    if (!Wg.empty) root.add(Wg.build(wm));
    // I LOVE YOU: on the east wall, each side of the trestle, where the wall is tall enough to read it
    const [tc, tg] = canvas(512, 96); tg.fillStyle = '#c4161c'; tg.font = '700 64px "Arial Narrow", Arial, sans-serif'; tg.textAlign = 'center'; tg.textBaseline = 'middle'; tg.fillText('I LOVE YOU', 256, 50, 500);
    const tm = new THREE.MeshStandardMaterial({ map: tex(tc), transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const Tg = new G();
    for (const sgn of [-1, 1]) {
      // east of Cooper's middle, facing back toward it, 7-12 m from the tracks along the street
      const pick = out.filter((w) => w.nx * (X0[0] - w.x) + w.nz * (X0[1] - w.z) > 0 && w.x > X0[0] && w.top - w.foot > 2.6).map((w) => ({ w, d: Math.abs(B(w.x, w.z) - (sgn > 0 ? tracks[tracks.length - 1].b + 6.5 : tracks[0].b - 6.5)) })).sort((p, q) => p.d - q.d)[0];
      if (!pick || pick.d > 6) continue;
      const { w } = pick, cx = w.x + w.nx * 0.07, cz = w.z + w.nz * 0.07, y = w.foot + Math.min(2.0, (w.top - w.foot) * 0.55), hw = 1.45;
      Tg.quad([cx - w.ux * hw, y - 0.27, cz - w.uz * hw], [cx + w.ux * hw, y - 0.27, cz + w.uz * hw], [cx + w.ux * hw, y + 0.27, cz + w.uz * hw], [cx - w.ux * hw, y + 0.27, cz - w.uz * hw], [0, 0], [1, 0], [1, 1], [0, 1], [w.nx, 0, w.nz]);
    }
    if (!Tg.empty) { const me = Tg.build(tm); me.renderOrder = 1; root.add(me); }
  }
  root.add(S.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.45 }), shadow));
  for (const c of root.children) { c.userData.abs = true; }
}

// ---------- the cutouts, drawn left to right as you look at each face from the street
// gray and white boards: walls, darker trim, windows painted on, the roofs a shade darker
const WALL = ['#d4d4d0', '#b4b6b6', '#eeeeea', '#9ea0a2'], TRIM = '#5a5e62', ROOF = '#707274', WIN = '#4a4e54';
function win(P: Pic, x: number, y: number, w: number, h: number, mull = true) {
  R(P, P.g, x - 0.06, y - 0.06, w + 0.12, h + 0.12, '#f4f4f0'); R(P, P.g, x, y, w, h, WIN);
  if (mull) { R(P, P.g, x + w / 2 - 0.025, y, 0.05, h, '#f4f4f0'); R(P, P.g, x, y + h / 2 - 0.025, w, 0.05, '#f4f4f0'); }
}
function gableHouse(P: Pic, x: number, w: number, wallH: number, rise: number, k: string, porch = true) {
  poly(P, P.g, [[x, 0], [x + w, 0], [x + w, wallH], [x + w / 2, wallH + rise], [x, wallH]], k, TRIM, 0.08);
  poly(P, P.g, [[x - 0.25, wallH - 0.1], [x + w / 2, wallH + rise + 0.15], [x + w + 0.25, wallH - 0.1], [x + w + 0.25, wallH + 0.12], [x + w / 2, wallH + rise + 0.38], [x - 0.25, wallH + 0.12]], ROOF);
  win(P, x + w / 2 - 0.3, wallH + rise * 0.3, 0.6, 0.55);
  const n = Math.max(2, Math.round(w / 1.5));
  for (let i = 0; i < n; i++) win(P, x + 0.4 + (i * (w - 0.8)) / n + 0.15, wallH * 0.55, (w - 0.8) / n - 0.3, wallH * 0.32);
  if (porch) { R(P, P.g, x + 0.1, wallH * 0.42, w - 0.2, 0.1, TRIM); for (let px = x + 0.2; px < x + w - 0.1; px += 0.22) R(P, P.g, px, 0.15, 0.05, wallH * 0.27, '#f4f4f0'); R(P, P.g, x + 0.1, wallH * 0.42 - 0.02, w - 0.2, 0.06, '#f4f4f0'); }
}
function twoStory(P: Pic, x: number, w: number, k: string) {
  const H = 4.1;
  R(P, P.g, x, 0, w, H, k); P.g.strokeStyle = TRIM; P.g.lineWidth = 0.08 * P.px; P.g.strokeRect(x * P.px, (P.h - H) * P.px, w * P.px, H * P.px);
  poly(P, P.g, [[x - 0.35, H], [x + w + 0.35, H], [x + w - 0.6, H + 0.55], [x + 0.6, H + 0.55]], ROOF);
  const n = Math.max(3, Math.round(w / 1.4));
  for (let i = 0; i < n; i++) { const wx = x + 0.35 + (i * (w - 0.7)) / n + 0.12, ww = (w - 0.7) / n - 0.24; win(P, wx, 2.5, ww, 1.0); win(P, wx, 0.55, ww, 1.0); }
  R(P, P.g, x, 2.0, w, 0.12, TRIM);
}
function steeple(P: Pic, x: number, w: number, k: string) {
  const H = 3.2;
  R(P, P.g, x, 0, w, H, k);
  poly(P, P.g, [[x - 0.2, H], [x + w / 2, H + 1.0], [x + w + 0.2, H]], ROOF);
  R(P, P.g, x + w / 2 - 0.45, H + 0.4, 0.9, 0.9, '#eeeeea');
  poly(P, P.g, [[x + w / 2 - 0.5, H + 1.3], [x + w / 2, P.h - 0.05], [x + w / 2 + 0.5, H + 1.3]], '#eeeeea', TRIM, 0.06);
  P.g.beginPath(); P.g.fillStyle = WIN; P.g.arc((x + w / 2) * P.px, (P.h - 1.9) * P.px, 0.38 * P.px, Math.PI, 0); P.g.fill(); R(P, P.g, x + w / 2 - 0.38, 0.9, 0.76, 1.0, WIN);
  R(P, P.g, x + w / 2 - 0.3, 0, 0.6, 0.85, '#55585c');
}
function gazeboCut(P: Pic, x: number, w: number) {
  // the octagonal gazebo with its rail, and the lamp post beside it
  const gx = x + w * 0.42, gw = Math.min(w * 0.7, 3.2);
  R(P, P.g, gx - gw / 2, 0, gw, 0.35, '#9ea0a2');
  for (const f of [0, 0.33, 0.67, 1]) R(P, P.g, gx - gw / 2 + f * (gw - 0.14), 0.35, 0.14, 2.3, '#eeeeea');
  R(P, P.g, gx - gw / 2, 1.05, gw, 0.08, '#eeeeea'); for (let px = gx - gw / 2 + 0.1; px < gx + gw / 2; px += 0.18) R(P, P.g, px, 0.35, 0.04, 0.7, '#eeeeea');
  R(P, P.g, gx - gw / 2, 2.35, gw, 0.3, '#eeeeea');
  poly(P, P.g, [[gx - gw / 2 - 0.35, 2.65], [gx + gw / 2 + 0.35, 2.65], [gx + 0.2, 4.0], [gx - 0.2, 4.0]], ROOF);
  R(P, P.g, gx - 0.04, 4.0, 0.08, 0.45, ROOF);
  const lx = x + w * 0.9; R(P, P.g, lx - 0.06, 0, 0.12, 3.4, '#5a5e62'); P.g.fillStyle = '#eeeeea'; P.g.beginPath(); P.g.ellipse(lx * P.px, (P.h - 3.65) * P.px, 0.2 * P.px, 0.3 * P.px, 0, 0, Math.PI * 2); P.g.fill();
}
function turret(P: Pic, x: number, w: number, k: string) {
  const H = 4.2, tw = 1.5;
  gableHouse(P, x + tw - 0.2, w - tw + 0.2, H - 0.8, 1.4, k, true);
  R(P, P.g, x, 0, tw, H + 0.3, '#eeeeea'); P.g.strokeStyle = TRIM; P.g.lineWidth = 0.06 * P.px; P.g.strokeRect(x * P.px, (P.h - H - 0.3) * P.px, tw * P.px, (H + 0.3) * P.px);
  poly(P, P.g, [[x - 0.15, H + 0.3], [x + tw / 2, H + 1.6], [x + tw + 0.15, H + 0.3]], ROOF);
  win(P, x + 0.35, 2.6, tw - 0.7, 1.0); win(P, x + 0.35, 0.8, tw - 0.7, 1.0);
}
function mission(P: Pic, x: number, w: number, k: string) {
  const H = 3.6;
  const top = Array.from({ length: 13 }, (_, i) => [x + w * 0.25 + (w * 0.5 * i) / 12, H + Math.sin((i / 12) * Math.PI) * 0.8]);
  poly(P, P.g, [[x, 0], [x + w, 0], [x + w, H], ...top.reverse(), [x, H]], k, TRIM, 0.08);
  R(P, P.g, x + w / 2 - 0.6, H - 0.7, 1.2, 0.45, '#9ea0a2');
  win(P, x + 0.4, 0.7, w * 0.3, 1.6, false); win(P, x + w - 0.4 - w * 0.3, 0.7, w * 0.3, 1.6, false);
  R(P, P.g, x + w / 2 - 0.4, 0, 0.8, 2.0, WIN);
  R(P, P.g, x + 0.2, 2.45, w - 0.4, 0.3, '#9ea0a2');
}
// the north face, seen from the north (left is east): small house, two-story house, the steeple behind the gazebo and
// lamp post, the double-gabled house, the turret house
function northFace(P: Pic, len: number) {
  const parts = [0.15, 0.2, 0.17, 0.22, 0.26], k = len / parts.reduce((s, v) => s + v, 0);
  let x = 0; const W2 = parts.map((p) => p * k);
  gableHouse(P, x + 0.1, W2[0] - 0.2, 3.0, 1.0, WALL[0]); x += W2[0];
  twoStory(P, x, W2[1] - 0.1, WALL[2]); x += W2[1];
  steeple(P, x + W2[2] * 0.15, W2[2] * 0.4, WALL[3]); gazeboCut(P, x + W2[2] * 0.25, W2[2] * 0.75); x += W2[2];
  gableHouse(P, x, W2[3] * 0.55, 3.0, 1.3, WALL[1]); gableHouse(P, x + W2[3] * 0.5, W2[3] * 0.5, 3.4, 1.4, WALL[0], false); x += W2[3];
  turret(P, x + 0.3, W2[4] - 0.4, WALL[1]);
}
// the south face, seen from the south (left is west): the two-story house, the double gable, the mission storefront,
// a small gable, the church steeple, the little cottage
function southFace(P: Pic, len: number) {
  const parts = [0.2, 0.2, 0.18, 0.1, 0.14, 0.12], k = len / parts.reduce((s, v) => s + v, 0);
  let x = 0; const W2 = parts.map((p) => p * k);
  twoStory(P, x + 0.2, W2[0] - 0.3, WALL[2]); x += W2[0];
  gableHouse(P, x, W2[1] * 0.55, 3.2, 1.3, WALL[1]); gableHouse(P, x + W2[1] * 0.5, W2[1] * 0.5, 2.8, 1.0, WALL[0], false); x += W2[1];
  mission(P, x + 0.1, W2[2] - 0.2, WALL[2]); x += W2[2];
  gableHouse(P, x + 0.05, W2[3] - 0.1, 2.9, 1.0, WALL[3], false); x += W2[3];
  steeple(P, x + 0.1, W2[4] - 0.2, WALL[2]); x += W2[4];
  gableHouse(P, x + 0.05, W2[5] - 0.25, 2.7, 0.9, WALL[0]);
}
