// Crosstown Concourse (1350 Concourse Ave, Midtown): the old Sears, Roebuck catalog building (1927), now the vertical
// village. From Jack's aerial, drone and plaza photos (5 Dec 2026). Modeled and painted in our own style; no photo pixels
// are used. A historic building name, so it keeps its real name.
//
//  the building: the map's outline (317 m east to west, 48 m deep, the east block 111 m deep). Cream brick: a tall
//    ground floor of shop glass, then ten floors of wide factory-sash windows between plain piers, a plain parapet.
//    The west end is the long low wing (four floors), its end cut on the slant; the rest stands 40 m
//  the tower: the square shaft in the middle of the east face on Cleveland (the map's bump), 56 m, with tall dark slots
//    between cream fins all the way up, the tall entrance portal at its foot, the stepped crown
//  the roof: the stair and elevator towers, the solar arrays, the roof units; walkable, the Skymane can land
//  the garage across Concourse Ave: five open decks behind precast slats, the stair towers, the red CROSSTOWN pylon at
//    its east end on Concourse Way
//  the plaza between the garage and the lawn: paving, planters with little trees, and the orange letter sign on its
//    concrete bench (CROSSTOWN / CONCOURSE). The lawn wedge on the Cleveland curve is the map's own green
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import { G, col, canvas, tex, frame, W, Wd, rng, centroid, type P2 } from './orangemound';

export const CROSSTOWN_NAMES = { top: 'CROSSTOWN', bottom: 'CONCOURSE', pylon: 'CROSSTOWN' };

// local frame: from the building's southeast corner (Concourse Ave at Cleveland), a runs west to east along Concourse
// Ave (so the building is at a < 0), b runs north. From the map: the building a -317..5, b -1.3..111; the tower's bump
// a 0..5, b 44.8..61.7 on the east face; the garage a -257..-116, b -87..-27; Concourse Ave's centerline at b -11..-15,
// Concourse Way at a -108, Cleveland curving past the lawn (a -57..-2, b -85..-21) and up the east face at a ~20.
const F0 = frame(-1190.7, -2400.2, 0.12533, -0.99211);
const L = (a: number, b: number) => W(F0, a, b);
const dirW = (da: number, db: number): P2 => Wd(F0, da, db);
const V = (a: number, b: number, y: number) => { const [x, z] = L(a, b); return [x, y, z]; };

export const CROSSTOWN_SPOTS = { tower: L(-4, 53), plaza: L(-80, -45), garage: L(-186, -57), front: L(40, 53) };

const MAP = ['Crosstown Concourse', 'Crosstown Concourse Parking Garage'];
function find(D: RealData) {
  const near = (i: number) => { const [x, z] = centroid(D.buildings[i].p); return Math.hypot(x - -1330, z - -2420) < 220; };
  return MAP.map((n) => D.buildings.findIndex((b, i) => b.n === n && near(i)));
}
export const crosstownIds = (D: RealData) => new Set(find(D).filter((i) => i >= 0));

// the heights
const GF = 5; // the ground floor
const H_LOW = 17, H_MAIN = 40, H_TOWER = 56, H_GARAGE = 14.6;
const PAR = 1.5; // the plain parapet band at the top of each wall
// the pieces (local a, b), counterclockwise
const LOW: P2[] = [[-201.3, -1.3], [-201, 47.6], [-242.8, 47.5], [-271.1, 37.8], [-317, 22], [-317, 3.8], [-313.6, 3.8], [-313.5, -1.2]];
const MAIN: P2[] = [[0, 0], [-0.1, 44.8], [5, 44.9], [4.9, 61.7], [0.1, 61.7], [0.1, 111.1], [-49.3, 110.2], [-49, 89.6], [-60.5, 89.2], [-60.6, 73.5], [-48.8, 73.7], [-48.8, 47.7], [-201, 47.6], [-201.3, -1.3]];
const TA0 = -14, TA1 = 5, TB0 = 44.8, TB1 = 61.7; // the tower
const GAR: P2[] = [[-116.3, -86.3], [-116.5, -26.7], [-257.1, -28.3], [-255.5, -87.2]];

// ---------- painted textures
const CREAM = '#cdbd9b', CREAM_D = '#b5a584';
// the windows: one tile is a bay (6 m) by two floors; each floor a wide factory sash (a grid of small panes) between
// plain cream piers, the spandrel under it
function windowTex(seed: number) {
  const w = 192, h = 224, fh = h / 2, r = rng(seed);
  const [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  g.fillStyle = CREAM; g.fillRect(0, 0, w, h); lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 6) { g.fillStyle = 'rgba(120,100,70,0.05)'; g.fillRect(0, y, w, 1); } // brick courses
  for (let f = 0; f < 2; f++) {
    const x0 = 26, x1 = w - 26, y0 = f * fh + 14, y1 = f * fh + fh - 30;
    g.fillStyle = CREAM_D; g.fillRect(x0 - 4, y1, x1 - x0 + 8, 6); // the sill
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x0 - 3, y0 - 3, x1 - x0 + 6, 3); // the reveal's shadow
    const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#2a3540'); gr.addColorStop(0.5, '#3e4d5a'); gr.addColorStop(1, '#25303a');
    g.fillStyle = gr; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.fillStyle = 'rgba(190,210,225,0.13)'; g.fillRect(x0, y0 + 4, x1 - x0, 6);
    // the sash grid
    g.fillStyle = '#d8d2c2';
    for (let k = 0; k <= 6; k++) g.fillRect(x0 + ((x1 - x0) * k) / 6 - 1, y0, 2, y1 - y0);
    for (let k = 0; k <= 4; k++) g.fillRect(x0, y0 + ((y1 - y0) * k) / 4 - 1, x1 - x0, 2);
    g.fillRect(x0 + (x1 - x0) / 2 - 2, y0, 4, y1 - y0);
    // lit at night: a warm or cool office, some dark; half the sash sometimes
    const k = r();
    if (k < 0.62) {
      lg.fillStyle = r() < 0.6 ? '#ffd9a0' : '#e8eef0';
      if (k < 0.18) lg.fillRect(x0, y0, (x1 - x0) / 2, y1 - y0); else lg.fillRect(x0, y0, x1 - x0, y1 - y0);
      lg.fillStyle = '#000'; for (let q = 0; q <= 6; q++) lg.fillRect(x0 + ((x1 - x0) * q) / 6 - 1, y0, 2, y1 - y0);
    }
  }
  return { map: tex(c, true), lit: tex(l, true) };
}
// the ground floor: one tile 6 m by 5 m: shop glass with a transom between piers, a dark band over it
function groundTex() {
  const w = 128, h = 108, r = rng(1927), [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  g.fillStyle = CREAM_D; g.fillRect(0, 0, w, h); lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  g.fillStyle = '#3b3a36'; g.fillRect(0, 10, w, 6); // the band
  const x0 = 14, x1 = w - 14;
  const gr = g.createLinearGradient(0, 20, 0, h); gr.addColorStop(0, '#1d252c'); gr.addColorStop(1, '#46525a');
  g.fillStyle = gr; g.fillRect(x0, 20, x1 - x0, h - 20);
  g.fillStyle = '#2a2a28'; g.fillRect(x0, 38, x1 - x0, 3); for (const x of [x0, (x0 + x1) / 2 - 1, x1 - 3]) g.fillRect(x, 20, 3, h - 20);
  lg.fillStyle = r() < 0.5 ? '#ffd8a0' : '#fff0d8'; lg.fillRect(x0 + 3, 41, x1 - x0 - 6, h - 41); lg.fillStyle = '#ffe2b0'; lg.fillRect(x0 + 3, 20, x1 - x0 - 6, 18);
  return { map: tex(c, true), lit: tex(l, true) };
}
// the tower's slots: one tile 3.4 m by two floors: a tall dark slot between the fins, a spandrel at each floor
function slotTex() {
  const w = 96, h = 192, r = rng(56), [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  g.fillStyle = CREAM; g.fillRect(0, 0, w, h); lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  const x0 = 18, x1 = w - 18;
  g.fillStyle = '#26303a'; g.fillRect(x0, 0, x1 - x0, h);
  for (let f = 0; f < 2; f++) {
    const y = f * (h / 2);
    g.fillStyle = '#6e6a5e'; g.fillRect(x0, y + h / 2 - 22, x1 - x0, 22); // the dark spandrel panel with its deco lines
    g.fillStyle = '#8a8474'; for (let k = 0; k < 3; k++) g.fillRect(x0 + 6 + k * 18, y + h / 2 - 18, 6, 14);
    g.fillStyle = 'rgba(190,210,225,0.12)'; g.fillRect(x0, y + 6, x1 - x0, 5);
    g.fillStyle = '#c9c2b0'; g.fillRect(x0 + (x1 - x0) / 2 - 1, y, 2, h / 2 - 22);
    if (r() < 0.5) { lg.fillStyle = '#ffdca8'; lg.fillRect(x0, y + 2, x1 - x0, h / 2 - 26); }
  }
  return { map: tex(c, true), lit: tex(l, true) };
}
// the entrance portal at the tower's foot: one picture 16.9 m by 10 m: a cream frame, the tall stepped opening, the
// glass and doors, the name over it
function portalTex() {
  const w = 338, h = 200, [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  g.fillStyle = CREAM; g.fillRect(0, 0, w, h); lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 6) { g.fillStyle = 'rgba(120,100,70,0.05)'; g.fillRect(0, y, w, 1); }
  // the stepped opening
  const steps = [[110, 228, 28], [118, 220, 20], [126, 212, 14]];
  for (const [x0, x1, y0] of steps) { g.fillStyle = steps[0][0] === x0 ? CREAM_D : '#bdb29a'; g.fillRect(x0, y0, x1 - x0, h - y0); }
  const gr = g.createLinearGradient(0, 40, 0, h); gr.addColorStop(0, '#1b232a'); gr.addColorStop(1, '#3e4a52');
  g.fillStyle = gr; g.fillRect(132, 40, 74, h - 40);
  g.fillStyle = '#2b2b28'; for (let x = 132; x <= 206; x += 18.5) g.fillRect(x, 40, 2, h - 40); g.fillRect(132, 120, 74, 3);
  lg.fillStyle = '#ffe0b0'; lg.fillRect(134, 42, 70, h - 42);
  // the side windows of the base
  for (const x of [22, 262]) { g.fillStyle = '#26303a'; g.fillRect(x, 70, 54, h - 70); g.fillStyle = '#d8d2c2'; g.fillRect(x + 26, 70, 2, h - 70); lg.fillStyle = '#ffd8a0'; lg.fillRect(x + 2, 72, 50, h - 74); }
  g.fillStyle = '#5a5244'; g.font = '700 13px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.fillText('CROSSTOWN CONCOURSE', w / 2, 34, 120);
  return { map: tex(c), lit: tex(l) };
}
// the garage: one tile 7 m by one deck (2.92 m): the precast spandrel, the open deck behind the slats
function garageTex() {
  const w = 128, h = 54, [c, g] = canvas(w, h);
  g.fillStyle = '#c9c5bb'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#2c2e30'; g.fillRect(0, 0, w, 32);
  g.fillStyle = '#4a4c4e'; g.fillRect(0, 22, w, 10); // the deck's far side, darker low
  g.fillStyle = '#d6d2c8'; for (let x = 2; x < w; x += 8) g.fillRect(x, 0, 3, 32); // the slats
  g.fillStyle = '#bdb8ac'; g.fillRect(0, 0, 8, h); g.fillRect(w - 8, 0, 8, h); // the columns
  g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(0, 32, w, 2);
  return tex(c, true);
}
// the letter sign: two rows of orange boxes, a white letter on each
function letterTex() {
  const s = 64, cols = 9, w = s * cols, h = s * 2, [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  const rows = [CROSSTOWN_NAMES.top, CROSSTOWN_NAMES.bottom];
  for (let rI = 0; rI < 2; rI++) for (let k = 0; k < cols; k++) {
    const x = k * s, y = rI * s;
    g.fillStyle = '#e8521e'; g.fillRect(x, y, s, s); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, y, s, 2); g.fillRect(x, y, 2, s);
    lg.fillStyle = '#5a1e08'; lg.fillRect(x, y, s, s);
    const ch = rows[rI][k] ?? '';
    for (const [q, lit] of [[g, false], [lg, true]] as const) {
      q.fillStyle = lit ? '#fff4e0' : '#f7f2ea'; q.font = '900 46px "Arial Black", Arial, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle';
      q.fillText(ch, x + s / 2, y + s / 2 + 2);
    }
  }
  return { map: tex(c), lit: tex(l) };
}
// the red pylon: the name stacked down it in white
function pylonTex() {
  const w = 64, h = 512, [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  g.fillStyle = '#c8281e'; g.fillRect(0, 0, w, h); lg.fillStyle = '#300'; lg.fillRect(0, 0, w, h);
  const n = CROSSTOWN_NAMES.pylon.length, step = (h - 40) / n;
  for (let k = 0; k < n; k++) for (const [q, lit] of [[g, false], [lg, true]] as const) {
    const y = 24 + step * (k + 0.5);
    q.fillStyle = lit ? '#fff6e8' : '#f6f0e6'; q.beginPath(); q.arc(w / 2, y, 21, 0, Math.PI * 2); q.fill();
    q.fillStyle = lit ? '#ff4030' : '#c8281e'; q.font = '900 28px "Arial Black", Arial, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(CROSSTOWN_NAMES.pylon[k], w / 2, y + 1);
  }
  return { map: tex(c), lit: tex(l) };
}

export interface Crosstown { root: THREE.Group; skip: Set<number>; setNight(n: number): void }

export function buildCrosstown(D: RealData, C: Colliders, lowSpec: boolean): Crosstown {
  const root = new THREE.Group(); root.name = 'crosstown';
  const skip = crosstownIds(D);
  if (skip.size < 2) return { root, skip: new Set(), setNight() {} }; // both or neither: the plain boxes stay
  const night: [THREE.MeshStandardMaterial, number][] = [];
  const shadow = !lowSpec;
  const lit = (o: THREE.MeshStandardMaterialParameters, glow = 0.85) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0, ...o }); night.push([m, glow]); return m; };
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  const add = (g: G, m: THREE.Material, cast = shadow) => { if (g.empty) return null; const me = g.build(m, cast); me.userData.rigid = true; root.add(me); return me; };
  const solid = (p: P2[], h: number) => C.addPoly(p.flatMap(([a, b]) => L(a, b)), h);
  const rect = (a0: number, a1: number, b0: number, b1: number): P2[] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
  const area = (p: P2[]) => { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return s / 2; };
  // the walls of a local polygon from y0 to y1: u in meters along the whole outline over uS, v from vBase over vS;
  // from(i) lifts edge i's foot (a wall hidden behind a neighbor), Infinity leaves it out
  const prism = (g: G, p: P2[], y0: number, y1: number, uS: number, vS: number, vBase: number, k?: THREE.Color, from?: (i: number) => number) => {
    const s = Math.sign(area(p)) || 1; let u = 0;
    for (let i = 0; i < p.length; i++) {
      const A = p[i], B = p[(i + 1) % p.length], da = B[0] - A[0], db = B[1] - A[1], len = Math.hypot(da, db);
      const f = Math.max(y0, from ? from(i) : y0);
      if (f < y1) g.wall(L(A[0], A[1]), L(B[0], B[1]), f, y1, dirW((db * s) / len, (-da * s) / len), u / uS, (u + len) / uS, (f - vBase) / vS, (y1 - vBase) / vS, k);
      u += len;
    }
  };
  const cap = (g: G, p: P2[], y: number, k: THREE.Color) => {
    const tris = THREE.ShapeUtils.triangulateShape(p.map(([a, b]) => new THREE.Vector2(a, b)), []);
    for (const [i, j, m] of tris) g.tri(V(p[i][0], p[i][1], y), V(p[j][0], p[j][1], y), V(p[m][0], p[m][1], y), [0, 0], [1, 0], [0, 1], [0, 1, 0], k);
  };
  const plane = (t: { map: THREE.Texture; lit: THREE.Texture }, a: number, b: number, y: number, w: number, h: number, n: P2, glow = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit({ map: t.map, emissiveMap: t.lit, roughness: 0.6 }, glow));
    const [x, z] = L(a, b), d = dirW(n[0], n[1]); m.position.set(x, y, z); m.rotation.y = Math.atan2(d[0], d[1]); m.userData.rigid = true; root.add(m); return m;
  };
  const cream = col(CREAM), creamD = col(CREAM_D), creamL = col('#d9cbad'), roofC = col('#6e6b65'), unit = col('#a4a6a6');

  // ---------- the building
  const Wn = new G(), Wl = new G(), Gf = new G(), Sl = new G(), Pc = new G(), Rf = new G(), Pv = new G(), Sp = new G();
  {
    // the long low wing and the main block
    const blocks: [P2[], number, number, (i: number) => number][] = [
      [LOW, H_LOW, 7, (i) => (i === 0 ? Infinity : 0)], // edge 0 is against the main block
      [MAIN, H_MAIN, 6.7, (i) => (i === 12 ? H_LOW : i >= 1 && i <= 3 ? Infinity : 0)], // the tower builds the bump's faces
    ];
    for (const [p, H, vS, from] of blocks) {
      prism(Gf, p, 0, GF, 6, GF, 0, undefined, from);
      prism(H === H_LOW ? Wl : Wn, p, GF, H - PAR, 6, vS, GF, undefined, from);
      prism(Pc, p, H - PAR, H, 4, 4, 0, cream, from);
      prism(Pc, p, H - PAR - 0.25, H - PAR, 4, 4, 0, creamD, from); // a line under the parapet
      cap(Rf, p, H, roofC);
      solid(p, H);
    }
    // the tower: the bump's faces from the street, the shaft above the roof, the crown
    const fins = (a0: number, b0: number, a1: number, b1: number, y0: number, y1: number, n: P2, every = 3.4) => {
      const len = Math.hypot(a1 - a0, b1 - b0), k = Math.round(len / every);
      for (let i = 0; i <= k; i++) {
        const t = i / k, a = a0 + (a1 - a0) * t + n[0] * 0.3, b = b0 + (b1 - b0) * t + n[1] * 0.3, end = i === 0 || i === k;
        const wA = n[0] ? 0.6 : end ? 1.4 : 0.5, wB = n[0] ? (end ? 1.4 : 0.5) : 0.6;
        Pc.box(F0, a, b, y0, wA, (end ? y1 + 1.2 : y1) - y0, wB, end ? creamL : cream);
      }
    };
    const TY0 = 10, TY1 = H_TOWER - 2; // the slots
    // front (east) face
    Sl.wall(L(TA1, TB0), L(TA1, TB1), TY0, TY1, dirW(1, 0), 0, (TB1 - TB0) / 3.4, 0, (TY1 - TY0) / 7);
    fins(TA1, TB0, TA1, TB1, TY0, TY1, [1, 0]);
    // the two sides: the bump's strip from the street, the whole side above the roof
    for (const [b, nb] of [[TB0, -1], [TB1, 1]] as const) {
      Gf.wall(L(0, b), L(TA1, b), 0, GF, dirW(0, nb), 0, TA1 / 6, 0, 1);
      Sl.wall(L(0, b), L(TA1, b), GF, H_MAIN, dirW(0, nb), 0, TA1 / 3.4, (GF - TY0) / 7, (H_MAIN - TY0) / 7);
      Sl.wall(L(TA0, b), L(TA1, b), H_MAIN, TY1, dirW(0, nb), 0, (TA1 - TA0) / 3.4, (H_MAIN - TY0) / 7, (TY1 - TY0) / 7);
      fins(TA0, b, TA1, b, H_MAIN, TY1, [0, nb]);
    }
    Sl.wall(L(TA0, TB0), L(TA0, TB1), H_MAIN, TY1, dirW(-1, 0), 0, (TB1 - TB0) / 3.4, (H_MAIN - TY0) / 7, (TY1 - TY0) / 7);
    fins(TA0, TB0, TA0, TB1, H_MAIN, TY1, [-1, 0]);
    // the parapet band and the stepped crown
    const T = rect(TA0, TA1, TB0, TB1);
    prism(Pc, T, TY1, H_TOWER, 4, 4, 0, cream);
    prism(Pc, rect(TA0 - 0.3, TA1 + 0.3, TB0 - 0.3, TB1 + 0.3), TY1 - 0.4, TY1, 4, 4, 0, creamD);
    cap(Rf, T, H_TOWER, roofC);
    const CR = rect(TA0 + 3, TA1 - 3, TB0 + 3, TB1 - 3);
    prism(Pc, CR, H_TOWER, H_TOWER + 2.4, 4, 4, 0, creamL); cap(Pc, CR, H_TOWER + 2.4, creamD);
    for (const [a, b] of [[TA0, TB0], [TA1, TB0], [TA1, TB1], [TA0, TB1]] as P2[]) Pc.box(F0, a + (a === TA0 ? 0.9 : -0.9), b + (b === TB0 ? 0.9 : -0.9), H_TOWER, 1.8, 1.4, 1.8, creamL);
    solid(T, H_TOWER); solid(CR, H_TOWER + 2.4);
    // the portal at its foot (and the step out from the face over it)
    plane(portalTex(), TA1 + 0.02, (TB0 + TB1) / 2, TY0 / 2, TB1 - TB0, TY0, [1, 0], 0.9);
    Pc.box(F0, TA1 + 0.25, (TB0 + TB1) / 2, TY0 - 0.6, 0.5, 0.6, TB1 - TB0, creamD);
    // the stair and elevator towers on the roofs, the roof units
    const pens: [number, number, number, number, number, number][] = [ // a, b, w, d, h, roof
      [-185, 38, 7, 6, 5, H_MAIN], [-120, 40, 8, 6, 6, H_MAIN], [-62, 40, 7, 8, 6, H_MAIN], [-150, 6, 6, 5, 4.5, H_MAIN], [-90, 7, 6, 5, 4.5, H_MAIN],
      [-30, 100, 8, 7, 6, H_MAIN], [-40, 30, 6, 6, 5, H_MAIN], [-12, 78, 6, 6, 4.5, H_MAIN],
      [-240, 30, 5, 5, 3.5, H_LOW], [-290, 15, 5, 5, 3.5, H_LOW],
    ];
    for (const [a, b, w, d, h, y] of pens) {
      Pv.box(F0, a, b, y, w, h, d, cream); Pv.box(F0, a, b, y + h, w + 0.4, 0.4, d + 0.4, creamD);
      solid(rect(a - w / 2, a + w / 2, b - d / 2, b + d / 2), y + h + 0.4);
    }
    const r = rng(1350);
    for (let i = 0; i < 26; i++) {
      const low = i < 6, a = low ? -310 + r() * 100 : -195 + r() * 190, b = low ? 6 + r() * 28 : 4 + r() * 40, y = low ? H_LOW : H_MAIN;
      if (a > TA0 - 4 && b > TB0 - 4) continue;
      const w = 2 + r() * 3, d = 1.6 + r() * 2, h = 1 + r() * 1.2;
      Pv.box(F0, a, b, y, w, h, d, unit);
    }
    // the solar arrays: rows of dark panels tipped toward the south
    const array = (a0: number, a1: number, b0: number, rows: number, y: number) => {
      const blue = col('#1c2a44'), frameC = col('#8d939a');
      for (let k = 0; k < rows; k++) {
        const bb = b0 + k * 2.6, lo = y + 0.5, hi = y + 1.2;
        Sp.quad(V(a0, bb, lo), V(a1, bb, lo), V(a1, bb + 1.9, hi), V(a0, bb + 1.9, hi), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, -0.3], blue);
        for (let a = a0; a <= a1; a += 6) Pv.box(F0, a, bb + 1, y, 0.15, 0.8, 1.8, frameC);
      }
    };
    array(-198, -162, 14, 6, H_MAIN); array(-150, -128, 16, 6, H_MAIN); array(-112, -76, 14, 7, H_MAIN); array(-55, -22, 52, 8, H_MAIN);
    array(-45, -10, 8, 5, H_MAIN); array(-300, -255, 10, 8, H_LOW);
  }
  {
    const wt = windowTex(1927), wl = windowTex(1965), gt = groundTex(), st = slotTex();
    add(Wn, lit({ map: wt.map, emissiveMap: wt.lit, roughness: 0.8 }, 0.55));
    add(Wl, lit({ map: wl.map, emissiveMap: wl.lit, roughness: 0.8 }, 0.55));
    add(Gf, lit({ map: gt.map, emissiveMap: gt.lit, roughness: 0.5 }, 0.8), false);
    add(Sl, lit({ map: st.map, emissiveMap: st.lit, roughness: 0.75 }, 0.6));
    add(Pc, paint); add(Pv, paint); add(Rf, paint, false);
    add(Sp, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.6 }), false);
  }

  // ---------- the garage across Concourse Ave
  {
    const Gw = new G(), Gp = new G(), Gd = new G();
    const DECK = H_GARAGE - 1.1; // the top deck, inside its parapet
    prism(Gw, GAR, 0, DECK, 7, DECK / 5, 0);
    prism(Gp, GAR, DECK, H_GARAGE, 4, 4, 0, col('#cfcbc1'));
    cap(Gd, GAR, DECK, col('#8e8f8e'));
    // the parapet's inner face
    const inner = GAR.map(([a, b]) => [a + (a > -180 ? -0.4 : 0.4), b + (b > -50 ? -0.4 : 0.4)] as P2);
    prism(Gp, inner.slice().reverse(), DECK, H_GARAGE, 4, 4, 0, col('#bcb8ae'));
    // the stripes on the top deck, a few cars, the light poles
    const r = rng(146);
    const carC = ['#2d3a4e', '#b0b4b8', '#8a1c1c', '#e8e8e6', '#1e1f21', '#55606a'].map(col);
    for (let row = 0; row < 4; row++) {
      const b = -80 + row * 15;
      for (let a = -248; a < -124; a += 2.8) {
        Gd.box(F0, a, b, DECK + 0.01, 0.12, 0.01, 5, col('#e8e6de'));
        if (r() < 0.35) Gd.box(F0, a + 1.4, b, DECK, 1.8, 1.4, 4.4, carC[Math.floor(r() * carC.length)]);
      }
    }
    for (const a of [-230, -186, -142]) for (const b of [-72, -42]) { const [x, z] = L(a, b); Gd.cyl(x, DECK, z, 0.12, 0.09, 7, 6, col('#6e7072')); Gd.box(F0, a, b, DECK + 7, 1.2, 0.3, 0.5, col('#5c5e60')); }
    // the stair towers at its corners, cream brick like the building
    for (const [a, b] of [[-120, -31], [-120, -82.5], [-252.5, -31.5], [-252, -83]] as P2[]) {
      Gp.box(F0, a, b, 0, 6, H_GARAGE + 3.4, 6, col('#c9b996')); Gp.box(F0, a, b, H_GARAGE + 3.4, 6.4, 0.4, 6.4, creamD);
      solid(rect(a - 3, a + 3, b - 3, b + 3), H_GARAGE + 3.8);
    }
    solid(GAR, DECK);
    const gt = garageTex();
    add(Gw, new THREE.MeshStandardMaterial({ map: gt, roughness: 0.9 }));
    add(Gp, paint); add(Gd, paint, false);
    // the red pylon at its east end, on Concourse Way
    const Py = new G(), pa = -113.6, pb = -36;
    Py.box(F0, pa, pb, 0, 1.6, 13, 2.6, col('#c8281e')); Py.box(F0, pa, pb, 13, 1.8, 0.4, 2.8, col('#3a3a3a'));
    add(Py, paint);
    const pt = pylonTex();
    plane(pt, pa + 0.81, pb, 6.9, 2.2, 11.6, [1, 0], 1.2);
    plane(pt, pa - 0.81, pb, 6.9, 2.2, 11.6, [-1, 0], 1.2);
    solid(rect(pa - 0.8, pa + 0.8, pb - 1.3, pb + 1.3), 13.4);
  }

  // ---------- the plaza: paving, planters with little trees, the letter sign on its bench
  {
    const Pz = new G(), Pl = new G();
    const pave = col('#878275');
    for (const [a0, a1, b0, b1] of [[-95, -58, -54, -17], [-95, -79, -83, -54], [-64, -58, -83, -54]]) Pz.quad(V(a0, b0, 0.07), V(a1, b0, 0.07), V(a1, b1, 0.07), V(a0, b1, 0.07), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], pave);
    for (let a = -92; a < -58; a += 4) Pz.quad(V(a, -54, 0.08), V(a + 0.12, -54, 0.08), V(a + 0.12, -17, 0.08), V(a, -17, 0.08), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#77736a'));
    const trunk = col('#5a4632'), leaf = col('#5d7a3a'), soil = col('#3c3328');
    for (const [a, b] of [[-90, -22], [-90, -36], [-90, -50], [-90, -66], [-90, -78], [-62, -22], [-62, -38], [-62, -50], [-72, -48], [-70, -22]] as P2[]) {
      const [x, z] = L(a, b);
      Pl.cyl(x, 0, z, 1.6, 1.6, 0.5, 10, col('#b4ae9f')); Pl.cyl(x, 0.5, z, 1.45, 1.45, 0.02, 10, soil);
      Pl.cyl(x, 0.5, z, 0.1, 0.08, 2.4, 5, trunk);
      Pl.cyl(x, 2.2, z, 0.4, 1.25, 0.6, 8, leaf); Pl.cyl(x, 2.8, z, 1.25, 1.45, 0.8, 8, leaf); Pl.cyl(x, 3.6, z, 1.45, 1.1, 0.7, 8, leaf.clone().multiplyScalar(1.08));
      Pl.cyl(x, 4.3, z, 1.1, 0.2, 0.7, 8, leaf.clone().multiplyScalar(1.15));
      C.addCircle(x, z, 1.6);
    }
    // the bench and the sign on it, facing the street (south)
    const sa = -80, sb = -30, BW = 11, sw = 0.6 * 9, sh = 1.2;
    Pl.box(F0, sa, sb, 0, BW, 0.9, 1.4, col('#a9a498'));
    Pl.box(F0, sa + 0.6, sb + 0.15, 0.9, sw, sh, 0.55, col('#d24a1a'));
    solid(rect(sa - BW / 2, sa + BW / 2, sb - 0.7, sb + 0.7), 0.9);
    add(Pz, paint, false); add(Pl, paint);
    plane(letterTex(), sa + 0.6, sb + 0.15 - 0.28, 0.9 + sh / 2, sw, sh, [0, -1], 0.9);
    plane(letterTex(), sa + 0.6, sb + 0.15 + 0.28, 0.9 + sh / 2, sw, sh, [0, 1], 0.9);
  }

  return { root, skip, setNight(n) { for (const [m, k] of night) m.emissiveIntensity = n * k; } };
}
