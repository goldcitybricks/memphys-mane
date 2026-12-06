// KING COTTON TOWER: the Raymond James Tower at 50 N Front St (Front and Jefferson), from Jack's photos and aerials
// (5 Dec 2026). The game name is Jack's; no real brand is shown. Modeled and painted in our own style, no photo pixels.
//
//  the plan: the map's footprint (five sides, the long cut-off face toward the southwest). A slab runs the whole way
//    along Jefferson (SHAFT deep) up to the roof; south of it the floors step back from the cut-off face in TIERS,
//    two floors a step, each step with a band of dark sloped glass along its foot
//  the walls: rose-brown granite with punched windows on the street faces; the cut-off face and the steps are
//    granite and dark glass in horizontal bands
//  the crown: a chamfered octagon at the east end of the slab, big windows, a little gable on every face, the
//    octagonal pyramid roof and the tall spire (123 m at the tip, the map's height), a red beacon on top
//  the base: the first two floors are an arcade: granite piers splitting into V braces under the overhang, the dark
//    glass lobby set back, so you can walk under it
//  the lot: the surface lot to the south along Front, painted stalls, a hedge round it, four light poles
//
// Empty but kept up (Jack): every window whole, and at night only a few lights on.
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import { G, centroid, inside, col, canvas, tex, rng, type P2 } from './orangemound';
import { textTex } from './ballpark';

export const KING_COTTON_NAMES = { tower: 'KING COTTON TOWER', address: '50 N FRONT' };

const MAP_NAME = 'Raymond James Tower';
const NW0: P2 = [-4843.9, -1926.5]; // the Front & Jefferson corner of the footprint

const FL = 3.95; // a floor
const AR = 2 * FL; // the arcade: the first two floors
const H0 = 11 * FL; // the full floor plate, up to the first step
const TIERS = 4, TIER_FL = 2, TIER_D = 7.5; // the steps: how many, floors each, how far each steps back
const HR = 21 * FL; // the slab's roof
const SHAFT = 17; // the slab's depth from Jefferson
const HC = HR + 13.5, HP = HC + 8.5, TIP = 123; // the crown's walls, its pyramid, the spire's tip
const INSET = 3; // the arcade's lobby glass, back from the walls above
const TW = 24, TH = 16 * FL; // a facade tile: 16 bays of 1.5 m by 16 floors

function find(D: RealData) {
  return D.buildings.findIndex((b) => b.n === MAP_NAME && Math.hypot(centroid(b.p)[0] - NW0[0] - 18, centroid(b.p)[1] - NW0[1] - 23) < 60);
}
export const kingCottonIds = (D: RealData) => { const i = find(D); return new Set(i >= 0 ? [i] : []); };

// ---------- painted textures
const granite = (g: CanvasRenderingContext2D, w: number, h: number, base: string, r: () => number) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < (w * h) / 60; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,230,215,0.10)' : 'rgba(40,20,15,0.14)'; g.fillRect(r() * w, r() * h, 1.5, 1.5); }
};
// which windows are on at night: a very few, scattered, and one short run on one floor (someone still there)
const litPlan = (seed: number, cols: number, rows: number, p: number) => {
  const r = rng(seed), on = new Set<number>();
  for (let i = 0; i < cols * rows; i++) if (r() < p) on.add(i);
  const f = 3 + Math.floor(r() * (rows - 6)), k0 = Math.floor(r() * (cols - 4));
  for (let k = k0; k < k0 + 3; k++) on.add(f * cols + k);
  return on;
};
// the street faces: granite, punched windows, a darker spandrel under each row; the lit map is a quarter size
function punchedTex() {
  const w = 512, h = 1024, cols = 16, rows = 16, cw = w / cols, fh = h / rows, r = rng(41);
  const [c, g] = canvas(w, h), [l, lg] = canvas(w / 4, h / 4);
  granite(g, w, h, '#7c5d50', r); lg.fillStyle = '#000'; lg.fillRect(0, 0, w / 4, h / 4);
  const on = litPlan(7, cols, rows, 0.025);
  for (let f = 0; f < rows; f++) {
    const y0 = h - (f + 1) * fh; // floor f from the bottom
    g.fillStyle = 'rgba(70,40,30,0.35)'; g.fillRect(0, y0 + fh * 0.78, w, fh * 0.22); // spandrel
    g.fillStyle = 'rgba(30,18,14,0.5)'; g.fillRect(0, y0 + fh - 2, w, 2);
    for (let k = 0; k < cols; k++) {
      const x = k * cw + cw * 0.2, ww = cw * 0.6, y = y0 + fh * 0.14, wh = fh * 0.58;
      g.fillStyle = '#4e3a30'; g.fillRect(x - 2, y - 2, ww + 4, wh + 4);
      const gr = g.createLinearGradient(0, y, 0, y + wh); gr.addColorStop(0, '#6a7480'); gr.addColorStop(0.45, '#3a3e48'); gr.addColorStop(1, '#22242a'); g.fillStyle = gr; g.fillRect(x, y, ww, wh);
      if (r() < 0.22) { g.fillStyle = 'rgba(200,190,170,0.55)'; g.fillRect(x, y, ww, wh * (0.2 + r() * 0.5)); } // blinds left half down
      g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x + 2, y + 2, ww * 0.3, wh * 0.4);
      if (on.has(f * cols + k)) { lg.fillStyle = r() < 0.5 ? '#ffd890' : '#fff0d0'; lg.fillRect(x / 4, y / 4, ww / 4, wh / 4); }
    }
  }
  return { map: tex(c, true), lit: tex(l, true) };
}
// the cut-off face and the steps: a granite band and a dark glass ribbon each floor, mullions every bay
function ribbonTex() {
  const w = 256, h = 512, cols = 16, rows = 16, cw = w / cols, fh = h / rows, r = rng(43);
  const [c, g] = canvas(w, h), [l, lg] = canvas(w / 4, h / 4);
  granite(g, w, h, '#795a4d', r); lg.fillStyle = '#000'; lg.fillRect(0, 0, w / 4, h / 4);
  const on = litPlan(11, cols, rows, 0.02);
  for (let f = 0; f < rows; f++) {
    const y0 = h - (f + 1) * fh, y = y0 + fh * 0.12, gh = fh * 0.55;
    const gr = g.createLinearGradient(0, y, 0, y + gh); gr.addColorStop(0, '#5a6470'); gr.addColorStop(0.5, '#2a2e36'); gr.addColorStop(1, '#1a1c22'); g.fillStyle = gr; g.fillRect(0, y, w, gh);
    g.fillStyle = 'rgba(30,18,14,0.55)'; g.fillRect(0, y + gh, w, 1.5);
    for (let k = 0; k < cols; k++) {
      g.fillStyle = '#4a3a32'; g.fillRect(k * cw, y, 1.5, gh);
      if (on.has(f * cols + k)) { lg.fillStyle = '#ffdca0'; lg.fillRect((k * cw + 1) / 4, y / 4, (cw - 2) / 4, gh / 4); }
    }
  }
  return { map: tex(c, true), lit: tex(l, true) };
}
// the crown: 8 m by two floors, two tall windows a floor in deep granite frames
function crownTex() {
  const [c, g] = canvas(256, 256), [l, lg] = canvas(64, 64), r = rng(47);
  granite(g, 256, 256, '#806052', r); lg.fillStyle = '#000'; lg.fillRect(0, 0, 64, 64);
  for (const y0 of [0, 128]) for (const x of [24, 140]) {
    g.fillStyle = '#5a4034'; g.fillRect(x - 5, y0 + 14, 102, 104);
    const gr = g.createLinearGradient(0, y0 + 18, 0, y0 + 114); gr.addColorStop(0, '#7a8692'); gr.addColorStop(1, '#262a32'); g.fillStyle = gr; g.fillRect(x, y0 + 18, 92, 96);
    g.fillStyle = '#3a2c26'; g.fillRect(x + 44, y0 + 18, 4, 96); g.fillRect(x, y0 + 64, 92, 3);
  }
  lg.fillStyle = '#5a4a38'; lg.fillRect(36, 5, 22, 24); // one dim light up top
  return { map: tex(c, true), lit: tex(l, true) };
}
// the lobby behind the arcade: tall dark panes, doors on the Front side; a dim light inside
function lobbyTex() {
  const [c, g] = canvas(256, 128), [l, lg] = canvas(64, 32);
  g.fillStyle = '#2a2624'; g.fillRect(0, 0, 256, 128); lg.fillStyle = '#000'; lg.fillRect(0, 0, 64, 32);
  for (let x = 0; x < 256; x += 64) {
    const gr = g.createLinearGradient(0, 8, 0, 124); gr.addColorStop(0, '#5a6670'); gr.addColorStop(1, '#1c2026'); g.fillStyle = gr; g.fillRect(x + 4, 8, 56, 116);
    g.fillStyle = '#1a1816'; g.fillRect(x + 31, 8, 2, 116); g.fillRect(x + 4, 60, 56, 3);
  }
  lg.fillStyle = '#3a3226'; lg.fillRect(1, 2, 62, 29);
  return { map: tex(c, true), lit: tex(l, true) };
}

// ---------- a convex outline cut by straight lines; each edge remembers what it is
type Vx = { x: number; z: number; e: string }; // e: the edge from this point to the next
function clip(poly: Vx[], f: (x: number, z: number) => number, label: string): Vx[] {
  const out: Vx[] = [], n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n], fa = f(a.x, a.z), fb = f(b.x, b.z);
    if (fa >= 0) out.push({ ...a });
    if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, e: fa >= 0 ? label : a.e }); }
  }
  return out;
}
// pull every side in by d (a convex outline): each corner where the two moved sides meet
function inset(poly: Vx[], d: number): Vx[] {
  const n = poly.length, [cx, cz] = mid(poly);
  const lines = poly.map((a, i) => {
    const b = poly[(i + 1) % n], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    let nx = dz / l, nz = -dx / l; if ((cx - a.x) * nx + (cz - a.z) * nz < 0) { nx = -nx; nz = -nz; }
    return { x: a.x + nx * d, z: a.z + nz * d, dx, dz };
  });
  return poly.map((p, i) => {
    const A = lines[(i + n - 1) % n], B = lines[i], den = A.dx * B.dz - A.dz * B.dx;
    if (Math.abs(den) < 1e-9) return { x: B.x, z: B.z, e: p.e };
    const t = ((B.x - A.x) * B.dz - (B.z - A.z) * B.dx) / den;
    return { x: A.x + A.dx * t, z: A.z + A.dz * t, e: p.e };
  });
}
const mid = (p: Vx[]): P2 => [p.reduce((s, v) => s + v.x, 0) / p.length, p.reduce((s, v) => s + v.z, 0) / p.length];
const flat = (p: Vx[]) => p.flatMap((v) => [v.x, v.z]);

export interface KingCotton { root: THREE.Group; skip: Set<number>; setNight(n: number): void }

export function buildKingCotton(D: RealData, C: Colliders, lowSpec: boolean): KingCotton {
  const root = new THREE.Group(); root.name = 'king-cotton-tower';
  const bi = find(D);
  if (bi < 0 || D.buildings[bi].p.length !== 10) return { root, skip: new Set(), setNight() {} };
  const skip = new Set([bi]);
  const night: [THREE.MeshStandardMaterial, number][] = [];
  const shadow = !lowSpec;
  const lit = (o: THREE.MeshStandardMaterialParameters, glow: number) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.8, emissive: '#ffffff', emissiveIntensity: 0, ...o }); night.push([m, glow]); return m; };
  const rigid = (m: THREE.Mesh) => { m.userData.rigid = true; root.add(m); return m; };

  // the footprint, starting at the Front & Jefferson corner: Jefferson, the east side, the south side, the cut-off
  // face, Front
  const p = D.buildings[bi].p, pts: P2[] = [];
  for (let k = 0; k < 10; k += 2) pts.push([p[k], p[k + 1]]);
  const s0 = pts.reduce((bk, q, k) => (Math.hypot(q[0] - NW0[0], q[1] - NW0[1]) < Math.hypot(pts[bk][0] - NW0[0], pts[bk][1] - NW0[1]) ? k : bk), 0);
  const ring = [0, 1, 2, 3, 4].map((k) => pts[(s0 + k) % 5]);
  // the map may run either way round: Jefferson is the side from the corner that heads east
  if (ring[1][0] < ring[4][0]) ring.splice(1, 4, ...ring.slice(1).reverse());
  const LABELS = ['jeff', 'east', 'south', 'diag', 'front'];
  const foot: Vx[] = ring.map((q, k) => ({ x: q[0], z: q[1], e: LABELS[k] }));
  const [NW, NE] = ring, Wc = ring[4] /* the cut-off face starts at its Front end */, Sc = ring[3];
  const jl = Math.hypot(NE[0] - NW[0], NE[1] - NW[1]), J: P2 = [(NE[0] - NW[0]) / jl, (NE[1] - NW[1]) / jl], S: P2 = [-J[1], J[0]];
  const sOf = (x: number, z: number) => (x - NW[0]) * S[0] + (z - NW[1]) * S[1]; // how far south of Jefferson's wall
  const aOf = (x: number, z: number) => (x - NW[0]) * J[0] + (z - NW[1]) * J[1]; // how far east of Front's corner
  const At = (a: number, s: number): P2 => [NW[0] + J[0] * a + S[0] * s, NW[1] + J[1] * a + S[1] * s];
  const dl = Math.hypot(Sc[0] - Wc[0], Sc[1] - Wc[1]);
  let N: P2 = [(Sc[1] - Wc[1]) / dl, -(Sc[0] - Wc[0]) / dl];
  if ((NE[0] - Wc[0]) * N[0] + (NE[1] - Wc[1]) * N[1] < 0) N = [-N[0], -N[1]];
  const dDiag = (x: number, z: number) => (x - Wc[0]) * N[0] + (z - Wc[1]) * N[1]; // how far back from the cut-off face

  const shaft = clip(foot, (x, z) => SHAFT - sOf(x, z), 'shaft');
  const south = clip(foot, (x, z) => sOf(x, z) - SHAFT, 'shaft');
  const tiers: { poly: Vx[]; y0: number; y1: number }[] = [];
  for (let k = 1; k <= TIERS; k++) {
    const poly = clip(south, (x, z) => dDiag(x, z) - k * TIER_D, 'terrace');
    if (poly.length >= 3) tiers.push({ poly, y0: H0 + (k - 1) * TIER_FL * FL, y1: H0 + k * TIER_FL * FL });
  }

  // ---------- materials
  const pt = punchedTex(), rb = ribbonTex(), cr = crownTex(), lb = lobbyTex();
  const punchedM = lit({ map: pt.map, emissiveMap: pt.lit, roughness: 0.7, metalness: 0.1 }, 0.9);
  const ribbonM = lit({ map: rb.map, emissiveMap: rb.lit, roughness: 0.55, metalness: 0.2 }, 0.9);
  const crownM = lit({ map: cr.map, emissiveMap: cr.lit, roughness: 0.7, metalness: 0.1 }, 0.8);
  const lobbyM = lit({ map: lb.map, emissiveMap: lb.lit, roughness: 0.3, metalness: 0.3 }, 0.8);
  const glassM = new THREE.MeshStandardMaterial({ color: '#2a3442', roughness: 0.12, metalness: 0.75, side: THREE.DoubleSide });
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.65 });
  const beaconM = lit({ color: '#5a1010', emissive: '#ff2a1a' }, 2.2);
  const st = textTex([{ t: KING_COTTON_NAMES.tower, size: 92, color: '#efe6da', y: 64, font: 'Georgia, "Times New Roman", serif' }], 1024, 128, '#76584a');
  const signM = lit({ map: st.map, emissiveMap: st.lit, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, 0.35);
  const Pg = new G(), Rg = new G(), Cg = new G(), Lg = new G(), Gg = new G(), Ag = new G(), Mg = new G(), Sg = new G();
  const GRAN = col('#76584a'), GRAN_D = col('#64483c'), SOFFIT = col('#a08878'), ROOF = col('#8a8680'), ROOF_D = col('#6e6a66');

  // the walls of an outline from y0 to y1; the cut-off face and the steps get the bands, the rest punched windows.
  // u runs along each wall's own line, so the floors above and below on the same face line up
  const outward = (poly: Vx[], a: Vx, b: Vx): P2 => {
    const [cx, cz] = mid(poly), dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    let nx = dz / l, nz = -dx / l; if ((cx - a.x) * nx + (cz - a.z) * nz > 0) { nx = -nx; nz = -nz; } return [nx, nz];
  };
  const walls = (poly: Vx[], y0: number, y1: number, skipE: string[] = []) => {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length]; if (skipE.includes(a.e)) continue;
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz); if (l < 0.05) continue;
      const ux = dx / l, uz = dz / l, u0 = (a.x * ux + a.z * uz) / TW, nrm = outward(poly, a, b);
      const band = a.e === 'diag' || a.e === 'terrace';
      (band ? Rg : Pg).wall([a.x, a.z], [b.x, b.z], y0, y1, nrm, u0, u0 + l / TW, y0 / TH, y1 / TH);
      // the coping along the top
      Ag.wall([a.x + nrm[0] * 0.12, a.z + nrm[1] * 0.12], [b.x + nrm[0] * 0.12, b.z + nrm[1] * 0.12], y1 - 0.5, y1 + 0.7, nrm, 0, 1, 0, 1, GRAN_D);
    }
  };
  const roof = (poly: Vx[], y: number, k: THREE.Color) => { for (let i = 1; i + 1 < poly.length; i++) Ag.tri([poly[0].x, y, poly[0].z], [poly[i].x, y, poly[i].z], [poly[i + 1].x, y, poly[i + 1].z], [0, 0], [1, 0], [0, 1], [0, 1, 0], k); };

  // ---------- the base: the arcade, then the full floor plate up to the first step
  const lobby = inset(foot, INSET);
  walls(foot, AR, H0); roof(foot, H0 + 0.3, ROOF);
  for (let i = 0; i < 5; i++) {
    const a = lobby[i], b = lobby[(i + 1) % 5], l = Math.hypot(b.x - a.x, b.z - a.z), nrm = outward(lobby, a, b);
    Lg.wall([a.x, a.z], [b.x, b.z], 0, AR - 0.6, nrm, 0, l / 8, 0, 1);
    Ag.wall([a.x, a.z], [b.x, b.z], AR - 0.6, AR, nrm, 0, 1, 0, 1, GRAN_D);
    // the underside of the overhang
    const o0 = foot[i], o1 = foot[(i + 1) % 5];
    Ag.quad([o0.x, AR, o0.z], [o1.x, AR, o1.z], [b.x, AR, b.z], [a.x, AR, a.z], [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], SOFFIT);
    // the beam over the arcade
    const on = outward(foot, o0, o1);
    Ag.wall([o0.x + on[0] * 0.05, o0.z + on[1] * 0.05], [o1.x + on[0] * 0.05, o1.z + on[1] * 0.05], AR - 1.1, AR, on, 0, 1, 0, 1, GRAN);
  }
  // the piers: one at every corner and every ~7.5 m along each side, splitting into a V up to the beam
  const strut = (g: G, p0: number[], p1: number[], w: number, k: THREE.Color) => {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2], l = Math.hypot(dx, dy, dz), t = [dx / l, dy / l, dz / l];
    let s = [-t[2], 0, t[0]]; const sl = Math.hypot(s[0], s[2]) || 1; s = sl < 1e-4 ? [w / 2, 0, 0] : s.map((v) => (v / sl) * (w / 2)); // across, level
    const u = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]]; // the other way across
    const c = (q: number[], a: number, b: number) => [q[0] + s[0] * a + u[0] * b, q[1] + s[1] * a + u[1] * b, q[2] + s[2] * a + u[2] * b];
    const sides: P2[] = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    for (let i = 0; i < 4; i++) {
      const [a0, b0] = sides[i], [a1, b1] = sides[(i + 1) % 4];
      g.quad(c(p0, a0, b0), c(p0, a1, b1), c(p1, a1, b1), c(p1, a0, b0), [0, 0], [1, 0], [1, 1], [0, 1], c([0, 0, 0], a0 + a1, b0 + b1), k);
    }
  };
  const PIER = 0.9, SPLIT = 3.8, SPREAD = 2.4;
  for (let i = 0; i < 5; i++) {
    const o0 = foot[i], o1 = foot[(i + 1) % 5], l = Math.hypot(o1.x - o0.x, o1.z - o0.z), on = outward(foot, o0, o1);
    const ux = (o1.x - o0.x) / l, uz = (o1.z - o0.z) / l, n = Math.max(1, Math.round(l / 7.5));
    for (let k = 0; k < n; k++) {
      const t = (k / n) * l, x = o0.x + ux * t - on[0] * (PIER / 2 + 0.1), z = o0.z + uz * t - on[1] * (PIER / 2 + 0.1);
      Ag.box({ ox: x, oz: z, nx: on[0], nz: on[1], ux: -on[1], uz: on[0] }, 0, 0, 0, PIER, SPLIT, PIER, GRAN, 1);
      Ag.box({ ox: x, oz: z, nx: on[0], nz: on[1], ux: -on[1], uz: on[0] }, 0, 0, 0, PIER + 0.2, 0.5, PIER + 0.2, GRAN_D, 1);
      for (const sd of [-1, 1]) {
        if (k === 0 && sd < 0) continue; // a corner pier only reaches along its own side
        strut(Ag, [x, SPLIT - 0.3, z], [x + ux * SPREAD * sd, AR - 1.0, z + uz * SPREAD * sd], 0.42, GRAN);
      }
      // the corner pier also reaches back along the side before it
      if (k === 0) { const pv = foot[(i + 4) % 5], pl = Math.hypot(o0.x - pv.x, o0.z - pv.z); strut(Ag, [x, SPLIT - 0.3, z], [x - ((o0.x - pv.x) / pl) * SPREAD, AR - 1.0, z - ((o0.z - pv.z) / pl) * SPREAD], 0.42, GRAN); }
      C.addCircle(x, z, PIER * 0.7);
    }
  }

  // ---------- the slab along Jefferson to the roof, and the steps south of it
  walls(shaft, H0, HR, []);
  roof(shaft, HR + 0.3, ROOF);
  for (const t of tiers) {
    walls(t.poly, t.y0, t.y1, ['shaft']);
    roof(t.poly, t.y1 + 0.3, ROOF);
    // the dark sloped glass along the foot of each step, leaning out over the step below
    for (let i = 0; i < t.poly.length; i++) {
      const a = t.poly[i], b = t.poly[(i + 1) % t.poly.length]; if (a.e !== 'terrace') continue;
      const nrm = outward(t.poly, a, b), o = 2.8, y = t.y0 + 0.3;
      const A0 = [a.x, y + 3.4, a.z], B0 = [b.x, y + 3.4, b.z], A1 = [a.x + nrm[0] * o, y + 0.5, a.z + nrm[1] * o], B1 = [b.x + nrm[0] * o, y + 0.5, b.z + nrm[1] * o];
      Gg.quad(A0, B0, B1, A1, [0, 0], [1, 0], [1, 1], [0, 1], [nrm[0] * 3, o, nrm[1] * 3]);
      Ag.wall([A1[0], A1[2]], [B1[0], B1[2]], y, y + 0.5, nrm, 0, 1, 0, 1, GRAN_D); // its curb
    }
  }
  // what stands on the slab's roof west of the crown: the elevator penthouse, a few rooftop units
  {
    const [x, z] = At(14, SHAFT / 2);
    Ag.box({ ox: x, oz: z, nx: S[0], nz: S[1], ux: -S[1], uz: S[0] }, 0, 0, HR, 9, 4.2, 7, GRAN_D, 1);
    for (const [a, s] of [[4, 4], [4, 12], [22, 5]] as P2[]) { const [ux, uz] = At(a, s); Mg.box({ ox: ux, oz: uz, nx: S[0], nz: S[1], ux: -S[1], uz: S[0] }, 0, 0, HR, 2.4, 1.6, 2.4, col('#9a9c9e'), 1); }
  }

  // ---------- the crown: a chamfered octagon at the slab's east end, a gable on every face, the pyramid, the spire
  let crownOct: P2[] | null = null;
  {
    const ea = Math.max(...shaft.map((v) => aOf(v.x, v.z)));
    const ca = ea - 8.4, cs = SHAFT / 2 - 0.2, h = 7.4, ch = 2.5;
    const loc: P2[] = [[-h + ch, -h], [h - ch, -h], [h, -h + ch], [h, h - ch], [h - ch, h], [-h + ch, h], [-h, h - ch], [-h, -h + ch]];
    const oct = loc.map(([a, s]) => At(ca + a, cs + s)), [cx, cz] = At(ca, cs); crownOct = oct;
    const face = (i: number) => { const a = oct[i], b = oct[(i + 1) % 8], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, l = Math.hypot(mx - cx, mz - cz); return [(mx - cx) / l, (mz - cz) / l] as P2; };
    // a glass floor between the slab and the crown, then the crown's walls
    for (let i = 0; i < 8; i++) {
      const a = oct[i], b = oct[(i + 1) % 8], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = face(i);
      Rg.wall(a, b, HR, HR + FL, n, 0, l / TW, 0.6, 0.6 + FL / TH);
      Cg.wall(a, b, HR + FL, HC, n, 0, l / 8, 0, (HC - HR - FL) / 8);
      Ag.wall([a[0] + n[0] * 0.3, a[1] + n[1] * 0.3], [b[0] + n[0] * 0.3, b[1] + n[1] * 0.3], HC - 0.6, HC + 0.5, n, 0, 1, 0, 1, GRAN_D);
      // a gable on each face, its peak at the middle
      const m: P2 = [(a[0] + b[0]) / 2 + n[0] * 0.25, (a[1] + b[1]) / 2 + n[1] * 0.25], rise = i % 2 ? 1.6 : 3.2;
      Ag.tri([a[0] + n[0] * 0.25, HC + 0.5, a[1] + n[1] * 0.25], [b[0] + n[0] * 0.25, HC + 0.5, b[1] + n[1] * 0.25], [m[0], HC + 0.5 + rise, m[1]], [0, 0], [1, 0], [0.5, 1], [n[0], 0, n[1]], GRAN);
      Ag.tri([a[0] - n[0] * 0.3, HC + 0.5, a[1] - n[1] * 0.3], [b[0] - n[0] * 0.3, HC + 0.5, b[1] - n[1] * 0.3], [m[0] - n[0] * 0.55, HC + 0.5 + rise, m[1] - n[1] * 0.55], [0, 0], [1, 0], [0.5, 1], [-n[0], 0, -n[1]], GRAN_D);
      // a small pinnacle at each corner
      Ag.box({ ox: a[0], oz: a[1], nx: n[0], nz: n[1], ux: -n[1], uz: n[0] }, 0, 0, HC + 0.5, 0.7, 2.2, 0.7, GRAN, 1);
    }
    roof(oct.map(([x, z]) => ({ x, z, e: '' })), HC + 0.4, ROOF_D);
    // the pyramid: eight faces from a little inside the gables up to the spire's foot
    const pin = oct.map(([x, z]) => [cx + (x - cx) * 0.86, cz + (z - cz) * 0.86] as P2);
    for (let i = 0; i < 8; i++) {
      const a = pin[i], b = pin[(i + 1) % 8], n = face(i);
      Mg.tri([a[0], HC + 0.6, a[1]], [b[0], HC + 0.6, b[1]], [cx, HP, cz], [0, 0], [1, 0], [0.5, 1], [n[0] * (HP - HC), 6, n[1] * (HP - HC)], col(i % 2 ? '#5a6460' : '#646e6a'));
    }
    // the spire, and the beacon on its tip
    Mg.cyl(cx, HP - 1, cz, 0.55, 0.08, TIP - HP + 0.6, 8, col('#8a9290'));
    Mg.cyl(cx, HP - 1, cz, 0.9, 0.7, 2.2, 8, col('#5a6460'));
    rigid(new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 6).translate(cx, TIP - 0.2, cz), beaconM));
  }

  // ---------- the name: high on the slab's Front and Jefferson faces and on the cut-off face of the base
  {
    const put = (a: Vx, b: Vx, poly: Vx[], y: number, w: number) => {
      const nrm = outward(poly, a, b), mx = (a.x + b.x) / 2 + nrm[0] * 0.15, mz = (a.z + b.z) / 2 + nrm[1] * 0.15, h = w / 8;
      const rx = nrm[1], rz = -nrm[0]; // the reader's right, standing outside
      Sg.quad([mx - rx * w / 2, y - h / 2, mz - rz * w / 2], [mx + rx * w / 2, y - h / 2, mz + rz * w / 2], [mx + rx * w / 2, y + h / 2, mz + rz * w / 2], [mx - rx * w / 2, y + h / 2, mz - rz * w / 2], [0, 0], [1, 0], [1, 1], [0, 1], [nrm[0], 0, nrm[1]]);
    };
    const e = (poly: Vx[], lab: string) => { const i = poly.findIndex((v) => v.e === lab); return i < 0 ? null : [poly[i], poly[(i + 1) % poly.length]] as const; };
    const fr = e(shaft, 'front'), jf = e(shaft, 'jeff'), dg = e(foot, 'diag');
    if (fr) put(fr[0], fr[1], shaft, HR - 2.2, 13);
    if (jf) put(jf[0], jf[1], shaft, HR - 2.2, 18);
    if (dg) put(dg[0], dg[1], foot, H0 - 2.4, 16);
    // the low stone sign at the Front & Jefferson corner
    const mon = textTex([{ t: KING_COTTON_NAMES.tower, size: 60, color: '#efe6da', y: 52, font: 'Georgia, "Times New Roman", serif' }, { t: KING_COTTON_NAMES.address, size: 38, color: '#d8c8b0', y: 108 }], 512, 140, '#5e4236');
    const monM = lit({ map: mon.map, emissiveMap: mon.lit, roughness: 0.6 }, 0.25);
    const [x, z] = At(-2.5, 26), fa: P2 = [-J[0], -J[1]];
    Ag.box({ ox: x, oz: z, nx: fa[0], nz: fa[1], ux: -fa[1], uz: fa[0] }, 0, 0, 0, 4.6, 1.6, 0.7, GRAN_D, 1);
    const mm = new G(), [px, pz] = [x + fa[0] * 0.36, z + fa[1] * 0.36], ux = -fa[1], uz = fa[0];
    mm.quad([px - ux * 2.1, 0.3, pz - uz * 2.1], [px + ux * 2.1, 0.3, pz + uz * 2.1], [px + ux * 2.1, 1.45, pz + uz * 2.1], [px - ux * 2.1, 1.45, pz - uz * 2.1], [1, 0], [0, 0], [0, 1], [1, 1], [fa[0], 0, fa[1]]);
    root.add(mm.build(monM));
    C.addCircle(x, z, 1.6);
  }

  // ---------- the surface lot to the south along Front: stalls, a hedge, light poles
  {
    const lotI = D.areas.findIndex((ar) => { if (ar.t !== 'k') return false; const [x, z] = centroid(ar.p), s = sOf(x, z), a = aOf(x, z); return s > 40 && s < 110 && a > -30 && a < 50; });
    if (lotI >= 0) {
      const lp = D.areas[lotI].p, as: number[] = [], ss: number[] = [];
      for (let k = 0; k < lp.length; k += 2) { as.push(aOf(lp[k], lp[k + 1])); ss.push(sOf(lp[k], lp[k + 1])); }
      const a0 = Math.min(...as) + 2.5, a1 = Math.max(...as) - 2.5, s0 = Math.min(...ss) + 2, s1 = Math.max(...ss) - 2;
      const lines = new G(), props = new G(), Y = 0.03, line = col('#e8e6de');
      // only what lies on the lot's asphalt, a little in from its edge
      const onLot = (a: number, s: number) => { const [x, z] = At(a, s); return inside(lp, x, z) && [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].every(([da, ds]) => inside(lp, ...At(a + da, s + ds))); };
      const stripe = (pa: number, ps: number, qa: number, qs: number) => {
        if (!onLot(pa, ps) || !onLot(qa, qs)) return;
        const [x0, z0] = At(pa, ps), [x1, z1] = At(qa, qs), dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), ox = (-dz / l) * 0.06, oz = (dx / l) * 0.06;
        lines.quad([x0 - ox, Y, z0 - oz], [x1 - ox, Y, z1 - oz], [x1 + ox, Y, z1 + oz], [x0 + ox, Y, z0 + oz], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], line);
      };
      // rows run along Jefferson's line (east-west), two rows of stalls back to back on each island, a lane between
      const DEEP = 5.4, WIDE = 2.7, LANE = 7;
      for (let s = s0 + DEEP; s + DEEP <= s1; s += 2 * DEEP + LANE) {
        let ra0 = a0, ra1 = a1; while (ra0 < a1 && !onLot(ra0, s)) ra0 += WIDE; while (ra1 > ra0 && !onLot(ra1, s)) ra1 -= 0.5;
        stripe(ra0, s, ra1, s);
        for (let a = ra0; a <= ra1 + 0.01; a += WIDE) { stripe(a, s - DEEP, a, s); if (s + DEEP <= s1) stripe(a, s, a, s + DEEP); }
      }
      // the hedge: along Front, the south side, the side toward the tower; gaps for the way in off Front and the lane
      const hedge = (pa: number, ps: number, qa: number, qs: number) => {
        const [x0, z0] = At(pa, ps), [x1, z1] = At(qa, qs), l = Math.hypot(x1 - x0, z1 - z0), nx = (z1 - z0) / l, nz = -(x1 - x0) / l;
        const F = { ox: (x0 + x1) / 2, oz: (z0 + z1) / 2, nx, nz, ux: -nz, uz: nx };
        props.box(F, 0, 0, 0, l, 1.05, 1.1, col('#3e5a2c'), 1); props.box(F, 0, 0, 1.05, l - 0.3, 0.2, 0.8, col('#4a6a34'), 1);
        C.addPoly([...At(Math.min(pa, qa) - (pa === qa ? 0.55 : 0), Math.min(ps, qs) - (ps === qs ? 0.55 : 0)), ...At(Math.max(pa, qa) + (pa === qa ? 0.55 : 0), Math.min(ps, qs) - (ps === qs ? 0.55 : 0)), ...At(Math.max(pa, qa) + (pa === qa ? 0.55 : 0), Math.max(ps, qs) + (ps === qs ? 0.55 : 0)), ...At(Math.min(pa, qa) - (pa === qa ? 0.55 : 0), Math.max(ps, qs) + (ps === qs ? 0.55 : 0))], 1.2);
      };
      const H = 1.3, sm = (s0 + s1) / 2;
      hedge(a0 - H, s0 - H, a0 - H, sm - 4); hedge(a0 - H, sm + 4, a0 - H, s1 + H); // Front side, the way in
      hedge(a0 - H, s0 - H, a1 - 6, s0 - H); // tower side
      hedge(a0 - H, s1 + H, a1 - 6, s1 + H); // south side
      // light poles, a pay station by the way in
      for (const [a, s] of [[a0 + 6, s0 + DEEP], [a1 - 6, s0 + DEEP], [a0 + 6, s1 - DEEP], [a1 - 6, s1 - DEEP]] as P2[]) {
        const [x, z] = At(a, s); props.cyl(x, 0, z, 0.14, 0.1, 9, 6, col('#3a3c3e')); props.box({ ox: x, oz: z, nx: S[0], nz: S[1], ux: -S[1], uz: S[0] }, 0, 0, 8.8, 1.4, 0.3, 0.5, col('#2e3032'), 1);
        props.cyl(x, 0, z, 0.3, 0.3, 0.6, 8, col('#a8a49a')); C.addCircle(x, z, 0.35);
      }
      const [kx, kz] = At(a0 + 1.5, sm - 6); props.box({ ox: kx, oz: kz, nx: -J[0], nz: -J[1], ux: J[1], uz: -J[0] }, 0, 0, 0, 0.6, 1.6, 0.4, col('#2a5a8a'), 1); C.addCircle(kx, kz, 0.45);
      const lm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      root.add(lines.build(lm), props.build(paint, shadow));
    }
  }

  // ---------- solid: the lobby glass up to the first step, the steps and the slab above it (kept inside the lobby
  // line so the arcade stays open to walk through)
  C.addPoly(flat(lobby), H0);
  // the slab up to its roof (you can stand on it, Jack 6 Dec 2026), the crown's octagon on up to the pyramid's top
  // (no roof up there: it's a point)
  C.addPoly(flat(clip(lobby, (x, z) => SHAFT - sOf(x, z), 'shaft')), HR + 0.3);
  if (crownOct) C.addPoly(crownOct.flat(), HP, false);
  const lowS = clip(lobby, (x, z) => sOf(x, z) - SHAFT, 'shaft');
  tiers.forEach((t, k) => { const q = clip(lowS, (x, z) => dDiag(x, z) - (k + 1) * TIER_D, 't'); if (q.length >= 3) C.addPoly(flat(q), t.y1); });

  rigid(Pg.build(punchedM, shadow)); rigid(Rg.build(ribbonM, shadow)); rigid(Cg.build(crownM, shadow)); rigid(Lg.build(lobbyM));
  rigid(Gg.build(glassM)); rigid(Ag.build(paint, shadow)); rigid(Mg.build(metal, shadow));
  if (!Sg.empty) rigid(Sg.build(signM));
  return { root, skip, setNight(n) { for (const [m, k] of night) m.emissiveIntensity = n * k; } };
}
