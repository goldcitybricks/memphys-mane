// The Lincoln American Tower, 60 N Main St (Main at North Court Avenue, facing Court Square), from Jack's street shots
// and aerials (5 Dec 2026). The historic name stays. Modeled and painted in our own style; no photo pixels are used.
//
//  the plan: the map's outline (Main front 24.3 m, Court Avenue front 22.9 m, a light court cut into the east side)
//  the lower block: white glazed terra-cotta, a tall ground floor with blue awnings on the two street fronts, eleven
//    office floors, the ornate cornice, then the green copper mansard with a row of arched dormers; the plain wing at
//    the back (northeast, past the light court) runs up a little higher with a flat top and a fire escape
//  the tower: the shaft rises flush with the Court Avenue front, a little west of center (a third-scale cousin of the
//    Woolworth Building), corner piers the whole way up, nine more floors, a crown story set back with a pinnacle at
//    every corner and a gablet on every face, the steep green copper pyramid with little dormers, the lantern, the
//    flagpole (88 m to the roof, 99 m to the tip, the real heights)
//  next door on Court Avenue: the slim modern building (CA2 in the map): a dark brick ground floor, six floors of glass
//    in a thin white frame, the frameless dark glass wrapping its southeast corner
//  on the Main Street Mall at the corner: the Court Square trolley station, the green canopy with the clock
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import { G, col, canvas, tex, frame, W, Wd, rng, centroid, type P2 } from './orangemound';
import { textTex } from './ballpark';

export const LINCOLN_NAMES = { tower: 'LINCOLN AMERICAN TOWER', address: '60 N MAIN' };

// local frame: a runs east along North Court Avenue, b runs north along Main; the origin is the tower's corner at Main
// and Court. From the map: the tower a 0..22.9, b 0..24.3 with the light court a 12.4..22.9, b 12.8..18.9; CA2 a
// 24.4..45.4, b 0..22.5. Main's mall: the trolley rails at a -10 and -15; Court Avenue's centerline at b -10.3.
const F0 = frame(-4742.0, -1844.5, 0.3128, -0.9506);
const L = (a: number, b: number) => W(F0, a, b);
const dirW = (da: number, db: number): P2 => Wd(F0, da, db);
const V = (a: number, b: number, y: number) => { const [x, z] = L(a, b); return [x, y, z]; };

const MAP = ['Lincoln American Tower', 'CA2 Building'];
function find(D: RealData) {
  const near = (i: number) => { const [x, z] = centroid(D.buildings[i].p); return Math.hypot(x - -4730, z - -1850) < 60; };
  return MAP.map((n) => D.buildings.findIndex((b, i) => b.n === n && near(i)));
}
// both or neither: if the map ever loses one, Court Square's kit keeps drawing the old pair
export const lincolnIds = (D: RealData) => { const f = find(D); return new Set(f.every((i) => i >= 0) ? f : []); };

// the heights
const G0 = 5.4; // the ground floor
const FH = 3.4; // an office floor
const HC = G0 + 11 * FH; // 42.8: the cornice line of the lower block
const HM = HC + 1.7; // the cornice's top, the mansard's foot
const HMT = HM + 4.3; // the mansard's top
const HW = 47.6; // the plain back wing's roof
const HS = HC + 9 * FH; // 73.4: the shaft's top
const HK = HS + 4.6; // the crown story's top
const HP = 87.6; // the pyramid, cut flat for the lantern
const HL = HP + 2.4, HLC = HL + 1.7, TIP = 99; // the lantern, its cap, the flagpole's tip
// the shaft and the crown on the plan
const SA0 = 5.5, SA1 = 15.0, SB0 = 0, SB1 = 11.0;
const BAY = 2.3, TILE = 4 * FH; // a facade tile: one bay by four floors

// ---------- painted textures
// the terra-cotta face: one bay by four floors; a pier down each side, a tall window a floor, an ornamented spandrel
function facadeTex(seed: number, p: number) {
  const w = 128, h = 512, r = rng(seed), [c, g] = canvas(w, h), [l, lg] = canvas(w / 2, h / 2);
  g.fillStyle = '#ece8dc'; g.fillRect(0, 0, w, h); lg.fillStyle = '#000'; lg.fillRect(0, 0, w / 2, h / 2);
  for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(90,80,60,0.06)'; g.fillRect(r() * w, r() * h, 2, 2); }
  for (let y = 0; y < h; y += 10) { g.fillStyle = 'rgba(80,70,50,0.05)'; g.fillRect(0, y, w, 1); } // the block joints
  // the piers: lit on one edge, a shadow line on the other
  g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(0, 0, 10, h); g.fillStyle = 'rgba(70,60,45,0.16)'; g.fillRect(10, 0, 3, h); g.fillRect(w - 4, 0, 4, h);
  const fh = h / 4;
  for (let f = 0; f < 4; f++) {
    const y0 = f * fh, wy = y0 + fh * 0.12, wh = fh * 0.62, wx = 30, ww = 68;
    // the window: a stone surround, the dark glass, the sash bar, a sill
    g.fillStyle = '#d6d0c0'; g.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
    const gr = g.createLinearGradient(0, wy, 0, wy + wh); gr.addColorStop(0, '#2b3540'); gr.addColorStop(1, '#4d5c68');
    g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
    g.fillStyle = '#e8e2d2'; g.fillRect(wx, wy + wh * 0.45, ww, 4); g.fillRect(wx + ww / 2 - 2, wy, 4, wh);
    g.fillStyle = '#cfc8b6'; g.fillRect(wx - 8, wy + wh + 4, ww + 16, 5);
    // the spandrel: a raised panel with a small rosette
    const sy = wy + wh + 12;
    g.fillStyle = 'rgba(120,105,80,0.18)'; g.strokeStyle = 'rgba(120,105,80,0.3)'; g.lineWidth = 2; g.strokeRect(wx + 4, sy, ww - 8, fh - (sy - y0) - 4);
    g.beginPath(); g.arc(wx + ww / 2, sy + (fh - (sy - y0)) / 2 - 2, 6, 0, Math.PI * 2); g.fill();
    if (r() < p) { lg.fillStyle = r() < 0.6 ? '#ffdca0' : '#f2eee0'; lg.fillRect(wx / 2, wy / 2, ww / 2, wh / 2); }
  }
  return { map: tex(c, true), lit: tex(l, true) };
}
// the ground floor, one bay: a cream stone frame round a tall shop window with a transom, a dark base
function baseTex() {
  const w = 128, h = 300, [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  g.fillStyle = '#e4dfd2'; g.fillRect(0, 0, w, h); lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 22) { g.fillStyle = 'rgba(80,70,50,0.10)'; g.fillRect(0, y, w, 2); } // rusticated courses
  g.fillStyle = '#5a5850'; g.fillRect(0, h - 24, w, 24); // the dark granite base
  const wx = 18, ww = 92, wy = 40, wh = h - 24 - wy - 8;
  g.fillStyle = '#2e2c28'; g.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
  const gr = g.createLinearGradient(0, wy, 0, wy + wh); gr.addColorStop(0, '#2a3440'); gr.addColorStop(1, '#5d6c78');
  g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
  g.fillStyle = '#2e2c28'; g.fillRect(wx, wy + wh * 0.28, ww, 4); g.fillRect(wx + ww / 2 - 2, wy, 4, wh);
  lg.fillStyle = '#ffd8a0'; lg.fillRect(wx, wy, ww, wh);
  return { map: tex(c, true), lit: tex(l, true) };
}
// CA2's dark brick ground floor, one bay of 3.5 m by 4.5 m: a white-framed window
function ca2BaseTex() {
  const w = 128, h = 160, r = rng(5), [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  g.fillStyle = '#4a4c50'; g.fillRect(0, 0, w, h); lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 ? 0 : 6; x < w; x += 12) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${(0.05 + r() * 0.07).toFixed(2)})`; g.fillRect(x, y, 11, 3); }
  g.fillStyle = '#f2f2ee'; g.fillRect(22, 26, 84, 110);
  const gr = g.createLinearGradient(0, 30, 0, 132); gr.addColorStop(0, '#26303a'); gr.addColorStop(1, '#55636e');
  g.fillStyle = gr; g.fillRect(27, 31, 74, 100); g.fillStyle = '#f2f2ee'; g.fillRect(62, 31, 4, 100); g.fillRect(27, 62, 74, 3);
  lg.fillStyle = '#ffe2b0'; lg.fillRect(27, 31, 74, 100);
  return { map: tex(c, true), lit: tex(l, true) };
}
// CA2's glass: one floor a row; `frameless` = the dark curtain wall (thin silver joints) instead of the framed panes
function ca2GlassTex(frameless: boolean, seed: number) {
  const w = 128, h = 256, r = rng(seed), [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  for (let f = 0; f < 4; f++) {
    const y = f * 64, gr = g.createLinearGradient(0, y, w, y + 64);
    if (frameless) { gr.addColorStop(0, '#141c24'); gr.addColorStop(0.5, '#3a5266'); gr.addColorStop(1, '#1c2630'); } else { gr.addColorStop(0, '#30404e'); gr.addColorStop(0.6, '#7d98ac'); gr.addColorStop(1, '#3e5060'); }
    g.fillStyle = gr; g.fillRect(0, y, w, 64);
    g.fillStyle = frameless ? '#8c949a' : '#2a2e32';
    for (let x = 0; x <= w; x += 64) g.fillRect(x - 1, y, 2, 64);
    g.fillRect(0, y, w, frameless ? 2 : 3);
    for (let k = 0; k < 2; k++) if (r() < 0.4) { lg.fillStyle = r() < 0.5 ? '#ffe0a8' : '#eef0f0'; lg.fillRect(k * 64 + 3, y + 6, 58, 56); }
  }
  return { map: tex(c, true), lit: tex(l, true) };
}
// a little clock face for the trolley station
function clockTex() {
  const [c, g] = canvas(64, 64);
  g.fillStyle = '#f4f0e4'; g.beginPath(); g.arc(32, 32, 30, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.beginPath(); g.arc(32, 32, 29, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.moveTo(32, 32); g.lineTo(32, 12); g.moveTo(32, 32); g.lineTo(45, 38); g.stroke();
  return tex(c);
}

// ---------- plan helpers (local a, b)
type Poly = P2[];
const area = (p: Poly) => { let s = 0; for (let i = 0; i < p.length; i++) { const [a0, b0] = p[i], [a1, b1] = p[(i + 1) % p.length]; s += a0 * b1 - a1 * b0; } return s / 2; };
// the outward normal of edge i (local)
const outN = (p: Poly, i: number): P2 => {
  const [a0, b0] = p[i], [a1, b1] = p[(i + 1) % p.length], l = Math.hypot(a1 - a0, b1 - b0) || 1, s = area(p) > 0 ? 1 : -1;
  return [(s * (b1 - b0)) / l, (-s * (a1 - a0)) / l];
};
// the outline moved in by d (out when d < 0), mitered at the corners
function offset(p: Poly, d: number): Poly {
  const n = p.length;
  return p.map((_, i) => {
    const e0 = outN(p, (i - 1 + n) % n), e1 = outN(p, i);
    const mx = e0[0] + e1[0], mz = e0[1] + e1[1], dot = mx * e1[0] + mz * e1[1] || 1;
    return [p[i][0] - (mx / dot) * d, p[i][1] - (mz / dot) * d] as P2;
  });
}

// solid: the map buildings whose outline colliders give way to the ones drawn here (real.ts takes them out)
export interface LincolnAmerican { root: THREE.Group; skip: Set<number>; solid: Set<number>; setNight(n: number): void }

export function buildLincolnAmerican(D: RealData, C: Colliders, lowSpec: boolean): LincolnAmerican {
  const root = new THREE.Group(); root.name = 'lincoln-american';
  const skip = lincolnIds(D);
  if (!skip.size) return { root, skip, solid: new Set(), setNight() {} };
  const night: [THREE.MeshStandardMaterial, number][] = [];
  const shadow = !lowSpec;
  const lit = (o: THREE.MeshStandardMaterialParameters, glow = 0.85) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0, ...o }); night.push([m, glow]); return m; };
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const copperM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.3 });
  const add = (g: G, m: THREE.Material, cast = shadow) => { if (g.empty) return null; const me = g.build(m, cast); me.userData.rigid = true; root.add(me); return me; };
  const NS: P2[] = [dirW(0, -1), dirW(1, 0), dirW(0, 1), dirW(-1, 0)];
  const wN = (n: P2) => dirW(n[0], n[1]);

  // walls round a local outline; u in meters / uS from each edge's start, v = (y - vY0) / vS; `only` picks edges
  const wallsP = (g: G, p: Poly, y0: number, y1: number, uS: number, vS: number, vY0 = 0, k?: THREE.Color, only?: (i: number) => boolean, inward = false) => {
    for (let i = 0; i < p.length; i++) {
      if (only && !only(i)) continue;
      const a = p[i], e = p[(i + 1) % p.length], len = Math.hypot(e[0] - a[0], e[1] - a[1]); if (len < 0.05) continue;
      const n = outN(p, i), h = wN(inward ? [-n[0], -n[1]] : n);
      g.wall(L(a[0], a[1]), L(e[0], e[1]), y0, y1, h, 0, len / uS, (y0 - vY0) / vS, (y1 - vY0) / vS, k);
    }
  };
  // the band between two outlines of the same corners (rings, ledges, sloped roofs)
  const band = (g: G, o: Poly, i: Poly, yo: number, yi: number, k: THREE.Color, up = true, only?: (e: number) => boolean) => {
    for (let e = 0; e < o.length; e++) {
      if (only && !only(e)) continue;
      const f = (e + 1) % o.length, n = wN(outN(o, e));
      const dy = yi - yo, hint = up ? [n[0] * (dy > 0 ? dy : 0.01), 1, n[1] * (dy > 0 ? dy : 0.01)] : [0, -1, 0];
      g.quad(V(o[e][0], o[e][1], yo), V(o[f][0], o[f][1], yo), V(i[f][0], i[f][1], yi), V(i[e][0], i[e][1], yi), [0, 0], [1, 0], [1, 1], [0, 1], hint, k);
    }
  };
  // a flat top over a local outline
  const flat = (g: G, p: Poly, y: number, k: THREE.Color, down = false) => {
    const pts = p.map(([a, b]) => new THREE.Vector2(a, b));
    for (const [x, y2, z] of THREE.ShapeUtils.triangulateShape(pts, [])) g.tri(V(p[x][0], p[x][1], y), V(p[y2][0], p[y2][1], y), V(p[z][0], p[z][1], y), [0, 0], [1, 0], [0, 1], [0, down ? -1 : 1, 0], k);
  };
  const rect = (a0: number, a1: number, b0: number, b1: number): Poly => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];

  // ====================================================================== the Lincoln American Tower
  const white = col('#ece8dc'), trim = col('#ddd6c4'), shade = col('#c4bca8'), roofK = col('#8e8c86');
  const copper = col('#5f9c84'), copperD = col('#5a8c7a'), dark = col('#26303a');
  // the outline (the map's, squared up) and the part that carries the cornice and the mansard (all but the back wing)
  const FOOT: Poly = [[0, 0], [22.9, 0], [22.9, 12.8], [12.4, 12.8], [12.4, 18.9], [22.7, 18.9], [22.7, 24.3], [0, 24.3]];
  const MAIN: Poly = [[0, 0], [22.9, 0], [22.9, 12.8], [12.4, 12.8], [12.4, 24.3], [0, 24.3]];
  const WING = rect(12.4, 22.7, 18.9, 24.3);
  const inShaft = (a: number, b: number) => a > SA0 - 0.2 && a < SA1 + 0.2 && b > SB0 - 0.5 && b < SB1 + 0.2;
  {
    const Fc = new G(), Bs = new G(), P = new G(), Cu = new G(), Dk = new G();
    // the ground floor and the office floors of the lower block, the back wing on up to its roof
    wallsP(Bs, FOOT, 0, G0, BAY, G0);
    wallsP(Fc, FOOT, G0, HC, BAY, TILE, G0);
    wallsP(Fc, WING, HC, HW, BAY, TILE, G0, undefined, (i) => i !== 3);
    // the belt course over the ground floor, the frieze and cornice, its soffit
    const belt = offset(FOOT, -0.25);
    wallsP(P, belt, G0 - 0.2, G0 + 0.45, 4, 4, 0, trim); band(P, belt, FOOT, G0 + 0.45, G0 + 0.45, trim); band(P, belt, FOOT, G0 - 0.2, G0 - 0.2, shade, false);
    const fr = offset(MAIN, -0.12), co = offset(MAIN, -0.9);
    wallsP(P, fr, HC - 1.4, HC, 4, 4, 0, trim, (i) => i !== 3); // the frieze (not where the back wing goes on up)
    wallsP(P, co, HC + 0.5, HM, 4, 4, 0, white, (i) => i !== 3);
    band(P, co, MAIN, HC + 0.5, HC, shade, false, (i) => i !== 3); // the cornice's underside, stepping in
    band(P, co, offset(MAIN, 0.2), HM, HM, trim, true, (i) => i !== 3);
    // the brackets under the cornice, one a bay, on the street fronts and the north side
    for (let i = 0; i < MAIN.length; i++) {
      if (i === 3) continue;
      const a = MAIN[i], e = MAIN[(i + 1) % MAIN.length], len = Math.hypot(e[0] - a[0], e[1] - a[1]), n = outN(MAIN, i), nb = Math.floor(len / 1.15);
      for (let k = 0; k < nb; k++) {
        const t = (k + 0.5) / nb, ca = a[0] + (e[0] - a[0]) * t + n[0] * 0.45, cb = a[1] + (e[1] - a[1]) * t + n[1] * 0.45;
        P.box(F0, ca, cb, HC - 0.1, Math.abs(n[0]) > 0.5 ? 0.8 : 0.32, 0.6, Math.abs(n[0]) > 0.5 ? 0.32 : 0.8, shade);
      }
    }
    // the mansard: green copper sloping in from the cornice, a flat roof behind it
    const mi = offset(MAIN, 1.5);
    band(Cu, MAIN, mi, HM, HMT, copper);
    flat(P, mi, HMT, roofK);
    // the arched dormers along the mansard, every other bay, not where the shaft stands
    for (let i = 0; i < MAIN.length; i++) {
      if (i === 3) continue;
      const a = MAIN[i], e = MAIN[(i + 1) % MAIN.length], len = Math.hypot(e[0] - a[0], e[1] - a[1]), n = outN(MAIN, i), nd = Math.floor(len / 2.3);
      const ta: P2 = [(e[0] - a[0]) / len, (e[1] - a[1]) / len];
      for (let k = 0; k < nd; k++) {
        const t = (k + 0.5) / nd, ca = a[0] + (e[0] - a[0]) * t + n[0] * -0.55, cb = a[1] + (e[1] - a[1]) * t + n[1] * -0.55;
        if (inShaft(ca, cb)) continue;
        const y0 = HM + 0.35, hw = 0.62, hh = 1.5, D2 = 1.3; // half width, the straight part, how deep it runs back
        const at = (u: number, v: number, back: number) => V(ca + ta[0] * u - n[0] * back, cb + ta[1] * u - n[1] * back, y0 + v);
        const nf = wN(n), hint = [nf[0], 0, nf[1]];
        // the face: jambs, a dark window, a round head
        P.quad(at(-hw, 0, 0), at(hw, 0, 0), at(hw, hh, 0), at(-hw, hh, 0), [0, 0], [1, 0], [1, 1], [0, 1], hint, white);
        Dk.quad(at(-hw * 0.6, 0.15, -0.02), at(hw * 0.6, 0.15, -0.02), at(hw * 0.6, hh, -0.02), at(-hw * 0.6, hh, -0.02), [0, 0], [1, 0], [1, 1], [0, 1], hint, dark);
        const S = 7;
        for (let s = 0; s < S; s++) {
          const q0 = (s / S) * Math.PI, q1 = ((s + 1) / S) * Math.PI;
          P.tri(at(0, hh, 0), at(Math.cos(q0) * hw, hh + Math.sin(q0) * hw, 0), at(Math.cos(q1) * hw, hh + Math.sin(q1) * hw, 0), [0, 0], [1, 0], [0, 1], hint, white);
          const r = hw * 0.6;
          Dk.tri(at(0, hh, -0.02), at(Math.cos(q0) * r, hh + Math.sin(q0) * r, -0.02), at(Math.cos(q1) * r, hh + Math.sin(q1) * r, -0.02), [0, 0], [1, 0], [0, 1], hint, dark);
          // the curved top running back into the roof
          const m = (q0 + q1) / 2;
          Cu.quad(at(Math.cos(q0) * hw, hh + Math.sin(q0) * hw, 0), at(Math.cos(q1) * hw, hh + Math.sin(q1) * hw, 0), at(Math.cos(q1) * hw, hh + Math.sin(q1) * hw, D2), at(Math.cos(q0) * hw, hh + Math.sin(q0) * hw, D2), [0, 0], [1, 0], [1, 1], [0, 1], [ta[0] * Math.cos(m), Math.sin(m), ta[1] * Math.cos(m)], copperD);
        }
        for (const sd of [-1, 1]) P.quad(at(sd * hw, 0, 0), at(sd * hw, 0, D2), at(sd * hw, hh, D2), at(sd * hw, hh, 0), [0, 0], [1, 0], [1, 1], [0, 1], [ta[0] * sd, 0, ta[1] * sd], white);
      }
    }
    // the back wing's parapet and roof, a few units, the fire escape down its east face
    band(P, offset(WING, -0.15), offset(WING, 0.25), HW + 0.6, HW + 0.6, trim, true, (i) => i !== 3);
    wallsP(P, offset(WING, -0.15), HW - 0.4, HW + 0.6, 4, 4, 0, trim, (i) => i !== 3);
    flat(P, WING, HW, roofK);
    P.box(F0, 17.5, 21.6, HW, 3.2, 2.4, 2.6, col('#c8c4b8'));
    {
      const ea = 22.7 + 0.7, iron = col('#2c2c2c');
      for (let f = 1; f < 13; f++) {
        const y = G0 + f * FH;
        P.box(F0, ea, 21.6, y, 1.2, 0.1, 3.6, iron);
        P.box(F0, ea + 0.55, 21.6, y, 0.05, 1.0, 3.6, iron);
        // the ladder down to the landing below, leaning
        const [x0, z0] = L(ea, 20.2), [x1, z1] = L(ea, 23.0);
        P.quad([x0, y - FH, z0], [x0 + 0.02, y - FH, z0], [x1 + 0.02, y, z1], [x1, y, z1], [0, 0], [1, 0], [1, 1], [0, 1], [dirW(1, 0)[0], 0, dirW(1, 0)[1]], iron);
      }
    }

    // ---------- the shaft: flush with the Court Avenue front, the full height, corner piers
    const SH = rect(SA0, SA1, SB0, SB1);
    wallsP(Fc, SH, HC, HS, BAY, TILE, G0);
    for (const [a, b] of [[SA0, SB0], [SA1, SB0], [SA1, SB1], [SA0, SB1]] as P2[]) P.box(F0, a, b, HC, 0.9, HS - HC + 0.6, 0.9, white);
    // a band two floors under the crown
    const sb = offset(SH, -0.3);
    wallsP(P, sb, HS - 2 * FH - 0.5, HS - 2 * FH, 4, 4, 0, trim); band(P, sb, SH, HS - 2 * FH, HS - 2 * FH, trim);
    // the crown's ledge, the crown story, its pinnacles and gablets
    const cl = offset(SH, -0.45), CR = offset(SH, 0.9);
    wallsP(P, cl, HS - 0.2, HS + 0.5, 4, 4, 0, trim); band(P, cl, CR, HS + 0.5, HS + 0.5, trim); band(P, cl, SH, HS - 0.2, HS - 0.2, shade, false);
    wallsP(Fc, CR, HS + 0.5, HK, BAY, TILE, HS + 0.5 - FH * 2.6);
    for (const [a, b] of [[SA0, SB0], [SA1, SB0], [SA1, SB1], [SA0, SB1]] as P2[]) {
      const [x, z] = L(a, b);
      P.box(F0, a, b, HS + 0.5, 1.0, HK - HS + 0.4, 1.0, white);
      P.cyl(x, HK + 0.9, z, 0.55, 0.05, 3.4, 8, white);
    }
    // a gablet over the middle of every crown face, the parapet between
    const cp = offset(CR, -0.15);
    wallsP(P, cp, HK - 0.2, HK + 0.9, 4, 4, 0, trim); band(P, cp, CR, HK + 0.9, HK + 0.9, trim);
    for (let i = 0; i < 4; i++) {
      const a = CR[i], e = CR[(i + 1) % 4], n = outN(CR, i), m: P2 = [(a[0] + e[0]) / 2 + n[0] * 0.2, (a[1] + e[1]) / 2 + n[1] * 0.2];
      const ta: P2 = [(e[0] - a[0]) / Math.hypot(e[0] - a[0], e[1] - a[1]), (e[1] - a[1]) / Math.hypot(e[0] - a[0], e[1] - a[1])], nf = wN(n);
      const pt = (u: number, y: number, back = 0) => V(m[0] + ta[0] * u - n[0] * back, m[1] + ta[1] * u - n[1] * back, y);
      P.tri(pt(-2.2, HK + 0.9), pt(2.2, HK + 0.9), pt(0, HK + 3.6), [0, 0], [1, 0], [0.5, 1], [nf[0], 0, nf[1]], white);
      for (const sd of [-1, 1]) P.quad(pt(sd * 2.2, HK + 0.9), pt(0, HK + 3.6), pt(0, HK + 3.6, 1.6), pt(sd * 2.2, HK + 0.9, 1.6), [0, 0], [1, 0], [1, 1], [0, 1], [ta[0] * sd, 1, ta[1] * sd], copperD);
      P.cyl(...(pt(0, HK + 3.6) as [number, number, number]), 0.18, 0.02, 1.2, 6, white);
    }
    // the pyramid: steep green copper from inside the parapet, cut flat under the lantern, a dormer on each face
    const pb = offset(CR, 0.35), ca = (SA0 + SA1) / 2, cb = (SB0 + SB1) / 2, tr = 0.95;
    const pt = rect(ca - tr, ca + tr, cb - tr, cb + tr);
    band(Cu, pb, pt, HK + 0.9, HP, copper);
    flat(P, pt, HP, copperD);
    for (let i = 0; i < 4; i++) {
      const n = outN(pb, i), nf = wN(n), a = pb[i], e = pb[(i + 1) % 4], ta: P2 = [(e[0] - a[0]) / Math.hypot(e[0] - a[0], e[1] - a[1]), (e[1] - a[1]) / Math.hypot(e[0] - a[0], e[1] - a[1])];
      // where the slope is 35% of the way up
      const t = 0.32, inA = (a[0] + e[0]) / 2 * (1 - t) + ca * t, inB = (a[1] + e[1]) / 2 * (1 - t) + cb * t, y0 = HK + 0.9 + (HP - HK - 0.9) * t;
      const q = (u: number, y: number, back: number) => V(inA + ta[0] * u - n[0] * back, inB + ta[1] * u - n[1] * back, y);
      P.quad(q(-0.55, y0, -0.2), q(0.55, y0, -0.2), q(0.55, y0 + 1.3, -0.2), q(-0.55, y0 + 1.3, -0.2), [0, 0], [1, 0], [1, 1], [0, 1], [nf[0], 0, nf[1]], white);
      Dk.quad(q(-0.32, y0 + 0.2, -0.22), q(0.32, y0 + 0.2, -0.22), q(0.32, y0 + 1.1, -0.22), q(-0.32, y0 + 1.1, -0.22), [0, 0], [1, 0], [1, 1], [0, 1], [nf[0], 0, nf[1]], dark);
      P.tri(q(-0.7, y0 + 1.3, -0.25), q(0.7, y0 + 1.3, -0.25), q(0, y0 + 2.1, -0.25), [0, 0], [1, 0], [0.5, 1], [nf[0], 0, nf[1]], white);
      for (const sd of [-1, 1]) Cu.quad(q(sd * 0.7, y0 + 1.3, -0.25), q(0, y0 + 2.1, -0.25), q(0, y0 + 2.1, 1.4), q(sd * 0.7, y0 + 1.3, 1.4), [0, 0], [1, 0], [1, 1], [0, 1], [ta[0] * sd, 1, ta[1] * sd], copperD);
    }
    // the lantern: an octagon of slim posts round a dark core, a copper cap, a ball, the flagpole
    {
      const [x, z] = L(ca, cb);
      Dk.cyl(x, HP, z, 0.55, 0.55, HL - HP, 8, dark);
      for (let k = 0; k < 8; k++) { const q = (k / 8) * Math.PI * 2 + Math.PI / 8; P.cyl(x + Math.cos(q) * 0.72, HP, z + Math.sin(q) * 0.72, 0.09, 0.09, HL - HP, 4, white); }
      P.cyl(x, HP, z, 0.85, 0.85, 0.3, 8, white);
      P.cyl(x, HL, z, 0.95, 0.95, 0.25, 8, white);
      Cu.cyl(x, HL + 0.25, z, 0.95, 0.12, HLC - HL - 0.25, 8, copper);
      P.cyl(x, HLC, z, 0.2, 0.2, 0.3, 6, col('#c8b070'));
      P.cyl(x, HLC + 0.3, z, 0.07, 0.04, TIP - HLC - 0.3, 5, col('#d8dcdc'));
    }
    // the lobby door on Main: a tall stone surround with a dark door and the name over it
    {
      const dm = 12.0;
      P.box(F0, -0.2, dm, 0, 0.5, 4.9, 3.8, trim);
      Dk.quad(V(-0.46, dm - 1.2, 0.1), V(-0.46, dm + 1.2, 0.1), V(-0.46, dm + 1.2, 3.3), V(-0.46, dm - 1.2, 3.3), [0, 0], [1, 0], [1, 1], [0, 1], [dirW(-1, 0)[0], 0, dirW(-1, 0)[1]], dark);
    }
    const ft = facadeTex(61, 0.3), bt = baseTex();
    add(Fc, lit({ map: ft.map, emissiveMap: ft.lit, roughness: 0.6 }, 0.7));
    add(Bs, lit({ map: bt.map, emissiveMap: bt.lit, roughness: 0.6 }, 0.75), false);
    add(P, paint); add(Cu, copperM); add(Dk, lit({ vertexColors: true, roughness: 0.3, metalness: 0.3, emissive: '#ffd9a0' }, 0.35), false);

    // the name over the door
    const nt = textTex([{ t: LINCOLN_NAMES.tower, size: 54, color: '#d8c48a', y: 40, font: 'Georgia, "Times New Roman", serif' }, { t: LINCOLN_NAMES.address, size: 30, color: '#d8c48a', y: 92, font: 'Georgia, "Times New Roman", serif' }], 512, 128, '#2a2824');
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), lit({ map: nt.map, emissiveMap: nt.lit }, 0.9));
    { const [x, z] = L(-0.47, 12.0), d = dirW(-1, 0); sm.position.set(x, 4.2, z); sm.rotation.y = Math.atan2(d[0], d[1]); sm.userData.rigid = true; root.add(sm); }

    // the blue awnings over the ground-floor windows, along Court Avenue and along Main (not over the door)
    const Aw = new G(), blue = col('#1f4d9c'), blueD = col('#173b78');
    const awn = (a0: number, b0: number, a1: number, b1: number, n: P2) => {
      const len = Math.hypot(a1 - a0, b1 - b0), ta: P2 = [(a1 - a0) / len, (b1 - b0) / len], nb = Math.round(len / BAY);
      for (let k = 0; k < nb; k++) {
        const t = (k + 0.5) / nb, ma = a0 + (a1 - a0) * t, mb = b0 + (b1 - b0) * t;
        if (Math.abs(mb - 12) < 2.6 && n[0] < -0.5) continue; // the door
        const hw = 0.82, y0 = 3.55, y1 = 4.5, o = 0.95;
        const q = (u: number, out: number, y: number) => V(ma + ta[0] * u + n[0] * out, mb + ta[1] * u + n[1] * out, y);
        const nf = wN(n);
        Aw.quad(q(-hw, 0.02, y1), q(hw, 0.02, y1), q(hw, o, y0), q(-hw, o, y0), [0, 0], [1, 0], [1, 1], [0, 1], [nf[0], 1, nf[1]], blue);
        Aw.quad(q(-hw, o, y0), q(hw, o, y0), q(hw, o, y0 - 0.25), q(-hw, o, y0 - 0.25), [0, 0], [1, 0], [1, 1], [0, 1], [nf[0], 0, nf[1]], blueD);
        for (const sd of [-1, 1]) Aw.tri(q(sd * hw, 0.02, y1), q(sd * hw, o, y0), q(sd * hw, 0.02, y0), [0, 0], [1, 0], [0, 1], [ta[0] * sd, 0, ta[1] * sd], blueD);
      }
    };
    awn(0, 0, 22.9, 0, [0, -1]);
    awn(0, 24.3, 0, 0, [-1, 0]);
    add(Aw, paint);
  }

  // ====================================================================== CA2: the slim glass building next door
  {
    const A0 = 24.4, A1 = 45.4, B0 = 0, B1 = 22.5, GB = 4.5, FH2 = 3.5, H = GB + 6 * FH2, CUT = 36.0, WRAP = 7.0;
    const frameW = col('#f2f2ee'), brick = col('#4a4c50'), roof = col('#9a9894');
    const Bk = new G(), Gf = new G(), Gc = new G(), P = new G();
    const O = rect(A0, A1, B0, B1);
    wallsP(Bk, O, 0, GB, 3.5, GB);
    // the upper floors: framed glass on the west part of the front, the frameless curtain round the corner, dark
    // brick-colored panels on the rest of the east side and the back (the west side is against the tower)
    Gf.wall(L(A0, B0 - 0.0), L(CUT, B0), GB, H, NS[0], 0, (CUT - A0) / 2.9, 0, 6 * FH2 / (4 * FH2));
    Gc.wall(L(CUT, B0 - 0.25), L(A1 + 0.25, B0 - 0.25), GB, H, NS[0], 0, (A1 - CUT) / 2.9, 0, 1.5);
    Gc.wall(L(A1 + 0.25, B0 - 0.25), L(A1 + 0.25, WRAP), GB, H, NS[1], 0, WRAP / 2.9, 0, 1.5);
    P.wall(L(A1, WRAP), L(A1, B1), GB, H, NS[1], 0, 1, 0, 1, brick);
    P.wall(L(A1, B1), L(A0, B1), GB, H, NS[2], 0, 1, 0, 1, brick);
    P.wall(L(A0, B1), L(A0, 12.8), HC, H, NS[3], 0, 1, 0, 1, brick); // a sliver over the light court
    // the curtain's edges, its top and underside
    P.wall(L(CUT, B0), L(CUT, B0 - 0.25), GB, H, NS[3], 0, 1, 0, 1, frameW);
    P.wall(L(A1, WRAP), L(A1 + 0.25, WRAP), GB, H, NS[2], 0, 1, 0, 1, brick);
    // the white frame: piers at the ends and the middle of the framed part, a slab edge every floor, the top
    for (const a of [A0 + 0.3, (A0 + CUT) / 2, CUT - 0.2]) P.box(F0, a, B0 - 0.15, GB, a === A0 + 0.3 ? 0.6 : 0.4, H - GB + 0.6, 0.5, frameW);
    for (let f = 0; f <= 6; f++) P.box(F0, (A0 + CUT) / 2, B0 - 0.15, GB + f * FH2 - 0.2, CUT - A0, 0.4, 0.5, frameW);
    P.box(F0, (A0 + A1) / 2, B0 - 0.25, H, A1 - A0 + 0.5, 0.7, 0.55, frameW);
    band(P, offset(O, -0.1), offset(O, 0.3), H + 0.7, H + 0.7, frameW, true, (i) => i !== 3);
    wallsP(P, offset(O, -0.1), H, H + 0.7, 4, 4, 0, frameW, (i) => i === 1 || i === 2);
    flat(P, O, H + 0.02, roof);
    for (const [a, b] of [[30, 12], [33, 12], [36, 12], [39, 15]] as P2[]) P.box(F0, a, b, H, 2.2, 1.5, 2.2, col('#b4b2ac'));
    P.box(F0, (A0 + A1) / 2, B0 - 0.1, GB - 0.05, A1 - A0, 0.35, 0.3, frameW); // the line over the ground floor
    const bt = ca2BaseTex(), gf = ca2GlassTex(false, 8), gc = ca2GlassTex(true, 9);
    add(Bk, lit({ map: bt.map, emissiveMap: bt.lit }, 0.7), false);
    add(Gf, lit({ map: gf.map, emissiveMap: gf.lit, roughness: 0.15, metalness: 0.55 }, 0.6));
    add(Gc, lit({ map: gc.map, emissiveMap: gc.lit, roughness: 0.1, metalness: 0.7 }, 0.5));
    add(P, paint);
    const ci = [...skip][1]; if (ci !== undefined) D.buildings[ci].h = H; // so the collision agrees
  }

  // ====================================================================== the Court Square trolley station
  {
    const sa = -5.0, sb = 4.0, w = 4.2, d = 3.0;
    const [x, z] = L(sa, sb);
    if (C.free(x - 2.5, z - 2.5, x + 2.5, z + 2.5)) {
      const S = new G(), green = col('#244a3c'), greenD = col('#1a3a2e'), gold = col('#c8a860');
      for (const [da, db] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as P2[]) {
        const [px, pz] = L(sa + (da * w) / 2, sb + (db * d) / 2);
        S.cyl(px, 0, pz, 0.1, 0.08, 3.0, 8, green);
        C.addCircle(px, pz, 0.15);
      }
      S.box(F0, sa + w / 2 - 0.05, sb, 0.4, 0.06, 1.7, d, green); // the back panel on the mall side
      S.box(F0, sa + w / 2 - 0.4, sb, 0.45, 0.4, 0.06, d - 0.4, col('#5a4a36')); // the bench
      S.box(F0, sa + w / 2 - 0.4, sb, 0, 0.3, 0.45, d - 0.6, green);
      // the hipped roof, its fascia, the clock drum on top
      S.box(F0, sa, sb, 3.0, w + 0.5, 0.25, d + 0.5, greenD);
      S.hip(F0, sa - w / 2, sa + w / 2, sb - d / 2, sb + d / 2, 3.25, 0.55, 2.0, 0.35, green, 2);
      S.cyl(x, 4.0, z, 0.55, 0.55, 0.8, 12, green);
      S.cyl(x, 4.8, z, 0.62, 0.1, 0.55, 12, greenD);
      S.cyl(x, 5.35, z, 0.08, 0.02, 0.5, 6, gold);
      root.add(S.build(paint, shadow));
      const cm = lit({ map: clockTex(), transparent: true, alphaTest: 0.5 }, 0.5);
      for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as P2[]) {
        const n = dirW(da, db), m = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), cm);
        m.position.set(x + n[0] * 0.57, 4.4, z + n[1] * 0.57); m.rotation.y = Math.atan2(n[0], n[1]); root.add(m);
      }
    }
  }

  // ---------- solid, shaped like what's drawn (Jack, 6 Dec 2026: roofs you can stand on): the lower block up to its
  // mansard's flat top, the back wing's roof, the shaft on up to the pyramid's flat (no roof to stand on up there).
  // The map's outline at 88 m stood an invisible wall up over the whole lower block
  const solidAt = (p: Poly, h: number, roof = true) => C.addPoly(p.flatMap(([a, b]) => L(a, b)), h, roof);
  solidAt(MAIN, HMT); solidAt(WING, HW + 0.6); solidAt(rect(SA0, SA1, SB0, SB1), HP, false);
  return { root, skip, solid: new Set([...skip].slice(0, 1)), setNight(n) { for (const [m, k] of night) m.emissiveIntensity = n * k; } };
}
