// The block across Madison from the ballpark: Madison Ave, B.B. King Blvd, Court Ave and Fourth St, from Jack's aerials
// and street shots (30 Nov 2026). Modeled and painted in our own style; no photo pixels are used.
//
//  the Sterick Building's base (its tower is drawn by real.ts): two stone stories, boarded arches painted with murals
//    (our own murals, not copies), granite piers, the arched entrance on Madison and the white doorway on B.B. King
//  the music college (the Atrium): the glass slope down toward Madison between two concrete triangles, the glass
//    storefront under it, the gray metal studio tower behind and the low student studio
//  the phone company: the tan brick building on Court keeps its outline from the map; we add the white logo tower on
//    the roof and the steel lattice mast
//  the hotel at B.B. King and Court: white, nine floors, the pool on the deck inside the ring
//  the Commonwealth at Madison and Fourth: white terra cotta on the two street faces, tan brick behind with its name
//    near the top; the yellow brick building with the diamond pattern next door; the low white painted building at
//    Court and Fourth
//  Third Street Station: the trolley platform in the middle of Madison, under its green canopy
//
// The college, the phone company and the hotel are real brands, so they carry game names; change them here.
// The Sterick and the Commonwealth are historic building names and stay.
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import { G, inside, centroid, col, canvas, tex, frame, W, Wd, rng, type Fr, type P2 } from './orangemound';
import { brickCanvas, textTex } from './ballpark';

export const STERICK_NAMES = {
  college: 'VIRTUAL MUSIC COLLEGE', // Visible Music College (Jack's name, 30 Nov)
  atrium: 'THE ATRIUM',
  phone: 'BLUFF CITY BELL', // AT&T (proposed)
  hotel: 'HOTEL VIOLET', // Hotel Indigo (Jack approved, brand bible: brandbible.json)
  station: 'THIRD STREET STATION',
  commonwealth: 'THE COMMONWEALTH',
};

// the same local frame as the ballpark: a runs east along Union, b runs north along B.B. King.
// Here Madison's curb is at b = 176, Court's at b = 282, B.B. King's at a = -104, Fourth's at a = 138, Park Lane at b = 229.
const ORIGIN: P2 = [-4528, -1410];
const ANG = 0.31128;
const F0: Fr = frame(ORIGIN[0], ORIGIN[1], Math.sin(ANG), -Math.cos(ANG));
const L = (a: number, b: number) => W(F0, a, b);
const dirW = (da: number, db: number): P2 => Wd(F0, da, db);
const V = (a: number, b: number, y: number) => { const [x, z] = L(a, b); return [x, y, z]; };

// OSM buildings this replaces, found by a point inside each: the college, the Commonwealth, the yellow brick
// building, the low white building on Court; and the Sterick itself (the map draws it as a plain box)
const PICKS: P2[] = [[-26, 200], [110, 190], [110, 215], [119, 253]];
function ids(D: RealData) {
  const out: number[] = [];
  const st = D.buildings.findIndex((b) => b.n === 'Sterick Building'); if (st >= 0) out.push(st);
  for (const [a, b] of PICKS) {
    const [x, z] = L(a, b);
    const i = D.buildings.findIndex((q) => { const [cx, cz] = centroid(q.p); return Math.abs(cx - x) < 60 && Math.abs(cz - z) < 60 && inside(q.p, x, z); });
    if (i >= 0 && !out.includes(i)) out.push(i);
  }
  return out;
}
const hasSterick = (D: RealData) => D.buildings.some((b) => b.n === 'Sterick Building');
export const sterickIds = (D: RealData) => new Set(hasSterick(D) ? ids(D) : []);

// ---------- painted textures
const speckle = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, base: string, n: number, r: () => number) => {
  g.fillStyle = base; g.fillRect(x, y, w, h);
  for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.25)'; g.fillRect(x + r() * w, y + r() * h, 1.5, 1.5); }
};
// a facade tile: `cols` x `floors` windows on a wall color, optionally brick; the lit map has most windows on
export function gridTex(o: { base: string; brick?: boolean; cols: number; floors: number; ww: number; wh: number; glass?: string; trim?: string; arch?: boolean; px?: [number, number] }) {
  const [w, h] = o.px ?? [128, 256];
  const [c, g] = canvas(w, h), [l, lg] = canvas(w, h), r = rng(w * 7 + o.cols * 31 + o.floors);
  if (o.brick) brickCanvas(w, h, o.base, g, 0, 0, 14, 6); else { g.fillStyle = o.base; g.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${(r() * 0.05).toFixed(3)})`; g.fillRect(r() * w, r() * h, 3, 3); } }
  lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  const cw = w / o.cols, fh = h / o.floors, ww = cw * o.ww, wh = fh * o.wh;
  for (let f = 0; f < o.floors; f++) for (let k = 0; k < o.cols; k++) {
    const x = k * cw + (cw - ww) / 2, y = f * fh + (fh - wh) * 0.45;
    if (o.trim) { g.fillStyle = o.trim; g.fillRect(x - 3, y - 3, ww + 6, wh + 6); }
    const gr = g.createLinearGradient(0, y, 0, y + wh); gr.addColorStop(0, o.glass ?? '#56687a'); gr.addColorStop(1, '#1c242c'); g.fillStyle = gr;
    if (o.arch) { g.beginPath(); g.moveTo(x, y + wh); g.lineTo(x, y + ww / 2); g.arc(x + ww / 2, y + ww / 2, ww / 2, Math.PI, 0); g.lineTo(x + ww, y + wh); g.fill(); } else g.fillRect(x, y, ww, wh);
    g.fillStyle = 'rgba(30,30,30,0.6)'; g.fillRect(x + ww / 2 - 1, y, 2, wh); g.fillRect(x, y + wh * 0.5, ww, 2);
    if (r() < 0.6) { lg.fillStyle = r() < 0.5 ? '#ffd890' : '#ffe8c0'; lg.fillRect(x, y + (o.arch ? ww / 2 : 0), ww, wh - (o.arch ? ww / 2 : 0)); }
  }
  return { map: tex(c, true), lit: tex(l, true) };
}
// the Commonwealth's terra cotta: cream, one tall window a bay, gothic tracery over each window, piers between
function terraTex() {
  const t = gridTex({ base: '#ece5d6', cols: 1, floors: 2, ww: 0.5, wh: 0.62, trim: '#d8cfbc', arch: true, glass: '#607080' });
  const c = t.map.image as HTMLCanvasElement, g = c.getContext('2d')!;
  g.strokeStyle = '#c8bea8'; g.lineWidth = 3;
  for (const y of [8, 136]) { for (const x of [28, 64, 100]) { g.beginPath(); g.arc(x, y + 8, 7, 0, Math.PI * 2); g.stroke(); } }
  g.fillStyle = '#d6ccb6'; g.fillRect(0, 0, 8, 256); g.fillRect(120, 0, 8, 256);
  t.map.needsUpdate = true; return t;
}
// the Sterick's shaft: cream terra cotta, a pier between each pair of windows, darker spandrels; 4 m x two floors
function shaftTex() {
  const [c, g] = canvas(128, 256), [l, lg] = canvas(128, 256), r = rng(29);
  g.fillStyle = '#d6cebd'; g.fillRect(0, 0, 128, 256); lg.fillStyle = '#000'; lg.fillRect(0, 0, 128, 256);
  for (const y0 of [0, 128]) {
    g.fillStyle = '#b4aa96'; g.fillRect(14, y0 + 96, 100, 26);
    for (const x of [16, 68]) { g.fillStyle = '#2c3238'; g.fillRect(x, y0 + 12, 44, 82); g.fillStyle = '#7a8088'; g.fillRect(x, y0 + 50, 44, 3); if (r() < 0.55) { lg.fillStyle = '#ffd890'; lg.fillRect(x, y0 + 12, 44, 82); } }
  }
  g.fillStyle = '#e6dfd0'; g.fillRect(0, 0, 12, 256); g.fillRect(116, 0, 12, 256); g.fillRect(61, 0, 6, 256);
  return { map: tex(c, true), lit: tex(l, true) };
}
// a storefront: big dark panes in black frames, a transom row above
export function storeTex() {
  const [c, g] = canvas(256, 128), [l, lg] = canvas(256, 128);
  g.fillStyle = '#1e2022'; g.fillRect(0, 0, 256, 128); lg.fillStyle = '#000'; lg.fillRect(0, 0, 256, 128);
  for (const x of [8, 132]) {
    const gr = g.createLinearGradient(0, 30, 0, 124); gr.addColorStop(0, '#6a7c88'); gr.addColorStop(1, '#232c34'); g.fillStyle = gr; g.fillRect(x, 30, 116, 94);
    g.fillStyle = '#4a5864'; g.fillRect(x, 6, 116, 18);
    lg.fillStyle = '#ffdca0'; lg.fillRect(x, 30, 116, 94); lg.fillStyle = '#806a48'; lg.fillRect(x, 6, 116, 18);
  }
  return { map: tex(c, true), lit: tex(l, true) };
}
function concreteTex() {
  const [c, g] = canvas(256, 256), r = rng(11);
  g.fillStyle = '#bab2a2'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) { g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, y, 256, 2); }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${(r() * 0.07).toFixed(3)})`; g.fillRect(r() * 256, r() * 256, 4, 2 + r() * 10); }
  return tex(c, true);
}
function glassTex() {
  const [c, g] = canvas(256, 256), [l, lg] = canvas(256, 256);
  g.fillStyle = '#7a8a94'; g.fillRect(0, 0, 256, 256); lg.fillStyle = '#000'; lg.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 64) {
    const gr = g.createLinearGradient(x, y, x + 64, y + 64); gr.addColorStop(0, '#d8e6ee'); gr.addColorStop(0.5, '#9eb4c2'); gr.addColorStop(1, '#c4d4de');
    g.fillStyle = gr; g.fillRect(x + 3, y + 3, 58, 58); lg.fillStyle = '#ffe2b0'; lg.fillRect(x + 3, y + 3, 58, 58);
  }
  return { map: tex(c, true), lit: tex(l, true) };
}
function metalTex() {
  const [c, g] = canvas(64, 64);
  for (let x = 0; x < 64; x += 8) { g.fillStyle = '#7c8286'; g.fillRect(x, 0, 4, 64); g.fillStyle = '#62686c'; g.fillRect(x + 4, 0, 4, 64); }
  return tex(c, true);
}
// the yellow brick building: two floors of steel windows, a diamond pattern in darker brick across the top
function yellowTex() {
  const [c, g] = canvas(256, 256), [l, lg] = canvas(256, 256);
  brickCanvas(256, 256, '#c9a860', g, 0, 0, 14, 6); lg.fillStyle = '#000'; lg.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#8a6a3a'; g.lineWidth = 5;
  for (let x = 0; x < 256; x += 64) { g.beginPath(); g.moveTo(x, 22); g.lineTo(x + 32, 6); g.lineTo(x + 64, 22); g.lineTo(x + 32, 38); g.closePath(); g.stroke(); }
  g.fillStyle = '#e2d2a6'; g.fillRect(0, 44, 256, 6); g.fillRect(0, 140, 256, 6);
  for (const y of [60, 160]) for (const x of [24, 140]) {
    g.fillStyle = '#2a3036'; g.fillRect(x, y, 92, 64);
    g.fillStyle = '#5a6670'; for (let i = 1; i < 6; i++) g.fillRect(x + (92 * i) / 6, y, 2, 64); for (let j = 1; j < 4; j++) g.fillRect(x, y + 16 * j, 92, 2);
    lg.fillStyle = '#ffd890'; if ((x + y) % 3) lg.fillRect(x, y, 92, 64);
  }
  return { map: tex(c, true), lit: tex(l, true) };
}
// the low white building: painted brick, ribbed metal across the top, a door and a small window
function whiteTex() {
  const [c, g] = canvas(256, 128);
  brickCanvas(256, 128, '#e6e3dc', g, 0, 0, 14, 6);
  for (let y = 4; y < 54; y += 7) { g.fillStyle = '#d2cfc8'; g.fillRect(0, y, 256, 4); g.fillStyle = '#f2f0ea'; g.fillRect(0, y + 4, 256, 3); }
  g.fillStyle = '#2a2e32'; g.fillRect(40, 76, 30, 52); g.fillRect(150, 74, 44, 26);
  g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 118, 256, 10);
  return tex(c, true);
}

// ---------- our own murals for the Sterick's boarded arches (painted with shapes; each arch a different piece)
type Paint = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: () => number) => void;
const MURALS: Paint[] = [
  // the river at sundown, the bridge's arches across it
  (g, x, y, w, h) => {
    const s = g.createLinearGradient(0, y, 0, y + h); s.addColorStop(0, '#ff8a3a'); s.addColorStop(0.6, '#ffd36a'); s.addColorStop(0.61, '#3a6a9a'); s.addColorStop(1, '#1e3a5a'); g.fillStyle = s; g.fillRect(x, y, w, h);
    g.fillStyle = '#ffef9a'; g.beginPath(); g.arc(x + w / 2, y + h * 0.6, w * 0.2, Math.PI, 0); g.fill();
    g.strokeStyle = '#2a2230'; g.lineWidth = 3; for (const k of [0.25, 0.75]) { g.beginPath(); g.arc(x + w * k, y + h * 0.6, w * 0.25, Math.PI, 0); g.stroke(); }
  },
  // a horn player: a gold horn and notes on deep blue
  (g, x, y, w, h, r) => {
    g.fillStyle = '#1e2a6a'; g.fillRect(x, y, w, h);
    g.fillStyle = '#2a2a2a'; g.beginPath(); g.arc(x + w * 0.35, y + h * 0.3, w * 0.13, 0, Math.PI * 2); g.fill(); g.fillRect(x + w * 0.2, y + h * 0.42, w * 0.3, h * 0.55);
    g.strokeStyle = '#f2c040'; g.lineWidth = w * 0.07; g.beginPath(); g.moveTo(x + w * 0.45, y + h * 0.35); g.quadraticCurveTo(x + w * 0.75, y + h * 0.55, x + w * 0.62, y + h * 0.8); g.stroke();
    g.fillStyle = '#f2c040'; g.beginPath(); g.arc(x + w * 0.6, y + h * 0.82, w * 0.09, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) { const nx = x + w * (0.6 + r() * 0.3), ny = y + h * (0.12 + r() * 0.3); g.beginPath(); g.arc(nx, ny, 3, 0, Math.PI * 2); g.fill(); g.fillRect(nx + 2, ny - 10, 1.5, 10); }
  },
  // a record and its rays
  (g, x, y, w, h) => {
    g.fillStyle = '#e83a6a'; g.fillRect(x, y, w, h);
    g.strokeStyle = '#ffd23a'; g.lineWidth = 3; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.beginPath(); g.moveTo(x + w / 2, y + h * 0.55); g.lineTo(x + w / 2 + Math.cos(a) * w, y + h * 0.55 + Math.sin(a) * w); g.stroke(); }
    g.fillStyle = '#141414'; g.beginPath(); g.arc(x + w / 2, y + h * 0.55, w * 0.36, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#333'; g.lineWidth = 1; for (const k of [0.3, 0.24, 0.18]) { g.beginPath(); g.arc(x + w / 2, y + h * 0.55, w * k, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(x + w / 2, y + h * 0.55, w * 0.11, 0, Math.PI * 2); g.fill();
  },
  // a blue bird on a sunny ground
  (g, x, y, w, h) => {
    g.fillStyle = '#ffd84a'; g.fillRect(x, y, w, h); g.fillStyle = '#7ac84a'; g.fillRect(x, y + h * 0.78, w, h * 0.22);
    g.fillStyle = '#2a64c8'; g.beginPath(); g.ellipse(x + w * 0.5, y + h * 0.5, w * 0.28, h * 0.17, -0.3, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(x + w * 0.7, y + h * 0.36, w * 0.13, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ff8a2a'; g.beginPath(); g.moveTo(x + w * 0.82, y + h * 0.35); g.lineTo(x + w * 0.95, y + h * 0.38); g.lineTo(x + w * 0.82, y + h * 0.4); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x + w * 0.72, y + h * 0.33, 3, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1a3a8a'; g.beginPath(); g.ellipse(x + w * 0.42, y + h * 0.46, w * 0.18, h * 0.07, -0.6, 0, Math.PI * 2); g.fill();
  },
  // a portrait in bold blocks: a face, a wide hat, a bright collar
  (g, x, y, w, h) => {
    g.fillStyle = '#3ac8b8'; g.fillRect(x, y, w, h);
    g.fillStyle = '#7a4a2a'; g.beginPath(); g.ellipse(x + w / 2, y + h * 0.45, w * 0.2, h * 0.16, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1e1e2a'; g.fillRect(x + w * 0.18, y + h * 0.26, w * 0.64, h * 0.05); g.fillRect(x + w * 0.32, y + h * 0.1, w * 0.36, h * 0.17);
    g.fillStyle = '#e83a3a'; g.fillRect(x + w * 0.32, y + h * 0.22, w * 0.36, h * 0.04);
    g.fillStyle = '#f2e6d0'; g.beginPath(); g.moveTo(x + w * 0.2, y + h); g.lineTo(x + w / 2, y + h * 0.62); g.lineTo(x + w * 0.8, y + h); g.fill();
    g.fillStyle = '#c83a8a'; g.fillRect(x + w * 0.1, y + h * 0.7, w * 0.15, h * 0.3); g.fillRect(x + w * 0.75, y + h * 0.7, w * 0.15, h * 0.3);
  },
  // a guitar on violet
  (g, x, y, w, h) => {
    g.fillStyle = '#6a3ab8'; g.fillRect(x, y, w, h);
    g.save(); g.translate(x + w / 2, y + h * 0.55); g.rotate(-0.5);
    g.fillStyle = '#e8862a'; g.beginPath(); g.ellipse(0, h * 0.14, w * 0.22, h * 0.14, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(0, -h * 0.04, w * 0.16, h * 0.1, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2a1a10'; g.beginPath(); g.arc(0, h * 0.06, w * 0.06, 0, Math.PI * 2); g.fill(); g.fillStyle = '#4a2a1a'; g.fillRect(-w * 0.035, -h * 0.45, w * 0.07, h * 0.42); g.fillRect(-w * 0.06, -h * 0.5, w * 0.12, h * 0.07);
    g.restore();
  },
  // waves of color
  (g, x, y, w, h) => {
    const cs = ['#ff5a5a', '#ffa83a', '#ffe04a', '#5ad86a', '#3a9ae8', '#8a5ae8'];
    for (let i = 0; i < cs.length; i++) { g.fillStyle = cs[i]; g.beginPath(); g.moveTo(x, y + (h * i) / cs.length); for (let k = 0; k <= 8; k++) g.lineTo(x + (w * k) / 8, y + (h * i) / cs.length + Math.sin(k + i) * 6); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill(); }
  },
];
// the Sterick's first two stories along one street: stone, piers on granite, the painted arches, a doorway, the
// second-floor windows under the cornice. `door` picks the bay with the entrance; `white` gives it the classical door
function sterickBaseTex(len: number, door: number, white: boolean, seed: number) {
  const H = 9, m = 24, w = Math.round(len * m), h = H * m, r = rng(seed);
  const [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  brickCanvas(w, h, '#cdb88e', g, 0, 0, 20, 10); lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  const Y = (y: number) => h - y * m;
  g.fillStyle = '#e0d0a8'; g.fillRect(0, Y(7.1), w, 0.35 * m); g.fillRect(0, Y(9), w, 0.4 * m); // the belt course and the cornice
  const bays = Math.max(2, Math.round(len / 6.6)), bw = w / bays;
  let mural = Math.floor(r() * MURALS.length);
  for (let k = 0; k < bays; k++) {
    const x0 = k * bw;
    speckle(g, x0, Y(1.5), bw * 0.16, 1.5 * m, '#4a4846', 40, r); speckle(g, x0 + bw * 0.84, Y(1.5), bw * 0.16, 1.5 * m, '#4a4846', 40, r); // granite pier bases
    g.fillStyle = '#d8c69c'; g.fillRect(x0 + bw * 0.04, Y(6.9), bw * 0.08, 5.4 * m); g.fillRect(x0 + bw * 0.88, Y(6.9), bw * 0.08, 5.4 * m); // pilasters
    // the second-floor windows
    for (const f of [0.28, 0.56]) { g.fillStyle = '#2a2e34'; g.fillRect(x0 + bw * f, Y(8.6), bw * 0.16, 1.3 * m); lg.fillStyle = '#ffd890'; if (r() < 0.5) lg.fillRect(x0 + bw * f, Y(8.6), bw * 0.16, 1.3 * m); }
    // the arch
    const ax = x0 + bw * 0.17, aw = bw * 0.66, top = Y(6.6), spring = top + aw / 2, bot = Y(0.6);
    const arch = () => { g.beginPath(); g.moveTo(ax, bot); g.lineTo(ax, spring); g.arc(ax + aw / 2, spring, aw / 2, Math.PI, 0); g.lineTo(ax + aw, bot); g.closePath(); };
    if (k === door) {
      if (white) {
        speckle(g, ax - 6, Y(6.8), aw + 12, 6.8 * m, '#4a4846', 120, r);
        g.fillStyle = '#f2efe8'; g.fillRect(ax + aw * 0.18, Y(4.4), aw * 0.64, 4.4 * m); g.beginPath(); g.moveTo(ax + aw * 0.12, Y(4.4)); g.lineTo(ax + aw / 2, Y(5.4)); g.lineTo(ax + aw * 0.88, Y(4.4)); g.fill();
        g.fillStyle = '#2a2a2e'; g.fillRect(ax + aw * 0.3, Y(3.4), aw * 0.4, 3.4 * m); lg.fillStyle = '#ffe0a8'; lg.fillRect(ax + aw * 0.3, Y(3.4), aw * 0.4, 1.2 * m);
      } else {
        speckle(g, ax - 8, top - 8, aw + 16, bot - top + 8, '#4a4846', 160, r);
        g.save(); g.translate(0, 0); g.fillStyle = '#1e1c1c'; g.beginPath(); g.moveTo(ax + 6, bot); g.lineTo(ax + 6, spring); g.arc(ax + aw / 2, spring, aw / 2 - 6, Math.PI, 0); g.lineTo(ax + aw - 6, bot); g.fill(); g.restore();
        g.fillStyle = '#6a5a4a'; g.fillRect(ax + aw * 0.25, Y(3), aw * 0.5, 3 * m); g.fillStyle = '#3a3028'; g.fillRect(ax + aw * 0.5 - 1, Y(3), 2, 3 * m);
        lg.fillStyle = '#ffd890'; lg.beginPath(); lg.arc(ax + aw / 2, spring, aw / 2 - 8, Math.PI, 0); lg.fill();
      }
      continue;
    }
    g.save(); arch(); g.clip(); MURALS[mural % MURALS.length](g, ax, top, aw, bot - top, r); g.restore();
    g.strokeStyle = '#b8a47a'; g.lineWidth = 4; arch(); g.stroke();
    mural++;
  }
  return { map: tex(c), lit: tex(l) };
}

// solid: map buildings whose outline colliders give way to the ones set here (real.ts takes them out)
export interface Sterick { root: THREE.Group; skip: Set<number>; solid: Set<number>; setNight(n: number): void }

export function buildSterick(D: RealData, C: Colliders, lowSpec: boolean): Sterick {
  const root = new THREE.Group(); root.name = 'sterick-block';
  if (!hasSterick(D)) return { root, skip: new Set(), solid: new Set(), setNight() {} };
  const solid = new Set<number>();
  const skip = new Set(ids(D));
  const night: [THREE.MeshStandardMaterial, number][] = [];
  const shadow = !lowSpec;
  const lit = (o: THREE.MeshStandardMaterialParameters, glow = 0.85) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0, ...o }); night.push([m, glow]); return m; };
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide });
  const Pt = new G(), Mt = new G();
  const NS: P2[] = [dirW(0, -1), dirW(1, 0), dirW(0, 1), dirW(-1, 0)];
  // the walls of a local rectangle, face by face: [Madison side, Fourth side, Court side, B.B. King side];
  // uvs in meters over (uS, vS)
  const walls = (gs: (G | null)[], a0: number, a1: number, b0: number, b1: number, y0: number, y1: number, uS: number, vS: number, k?: THREE.Color) => {
    const c = [L(a0, b0), L(a1, b0), L(a1, b1), L(a0, b1)], ls = [a1 - a0, b1 - b0, a1 - a0, b1 - b0];
    for (let e = 0; e < 4; e++) gs[e]?.wall(c[e], c[(e + 1) % 4], y0, y1, NS[e], 0, ls[e] / uS, y0 / vS, y1 / vS, k);
  };
  const top = (g: G, a0: number, a1: number, b0: number, b1: number, y: number, k: THREE.Color) => g.quad(V(a0, b0, y), V(a1, b0, y), V(a1, b1, y), V(a0, b1, y), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], k);
  const cap = (a0: number, a1: number, b0: number, b1: number, y: number, h: number, k: string) => { walls([Pt, Pt, Pt, Pt], a0 - 0.15, a1 + 0.15, b0 - 0.15, b1 + 0.15, y, y + h, 1, 1, col(k)); top(Pt, a0 - 0.15, a1 + 0.15, b0 - 0.15, b1 + 0.15, y + h, col(k)); };
  // a sign on a plane facing out along local (na, nb)
  const sign = (t: { map: THREE.Texture; lit: THREE.Texture }, a: number, b: number, y: number, w: number, h: number, na: number, nb: number, glow = 0.8, both = false) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit({ map: t.map, emissiveMap: t.lit, transparent: false, side: both ? THREE.DoubleSide : THREE.FrontSide }, glow));
    const [x, z] = L(a, b), d = dirW(na, nb); m.position.set(x, y, z); m.rotation.y = Math.atan2(d[0], d[1]); root.add(m); return m;
  };
  const store = storeTex(), storeM = lit({ map: store.map, emissiveMap: store.lit }, 0.7);

  // ---------- the Sterick's base, laid over the tower's first two stories on Madison and B.B. King
  {
    const st = D.buildings.find((b) => b.n === 'Sterick Building')!;
    // the two street faces from the map's outline, in local terms: the Madison face (lowest b) and the B.B. King face (lowest a)
    const pts: P2[] = []; for (let i = 0; i < st.p.length; i += 2) { const dx = st.p[i] - F0.ox, dz = st.p[i + 1] - F0.oz; pts.push([dx * F0.ux + dz * F0.uz, dx * F0.nx + dz * F0.nz]); }
    const a0 = Math.min(...pts.map((p) => p[0])), a1 = Math.max(...pts.map((p) => p[0])), b0 = Math.min(...pts.map((p) => p[1])), b1 = Math.max(...pts.map((p) => p[1]));
    const mad = sterickBaseTex(a1 - a0, 3, false, 5), bbk = sterickBaseTex(b1 - b0, 1, true, 9);
    const gm = new G(), gb = new G(), o = 0.14;
    gm.wall(L(a0 - o, b0 - o), L(a1 + o, b0 - o), 0, 9, NS[0], 0, 1, 0, 1);
    gb.wall(L(a0 - o, b1 + o), L(a0 - o, b0 - o), 0, 9, NS[3], 0, 1, 0, 1);
    root.add(gm.build(lit({ map: mad.map, emissiveMap: mad.lit }, 0.7)), gb.build(lit({ map: bbk.map, emissiveMap: bbk.lit }, 0.7)));
    // the tower: the shaft to 80 m, a belt, the set-back top with a pinnacle at each corner, the steep hip roof
    const sh = shaftTex(), Sg = new G(), H1 = 80, IN = 3.6, H2 = 92;
    walls([Sg, Sg, Sg, Sg], a0, a1, b0, b1, 0, H1, 4, 7.4);
    walls([Sg, Sg, Sg, Sg], a0 + IN, a1 - IN, b0 + IN, b1 - IN, H1, H2, 4, 7.4);
    root.add(Sg.build(lit({ map: sh.map, emissiveMap: sh.lit }, 0.6), shadow));
    top(Pt, a0, a1, b0, b1, H1 + 0.9, col('#9a9486'));
    cap(a0, a1, b0, b1, H1 - 0.2, 1.1, '#e6dfd0');
    for (const [a, b] of [[a0, b0], [a1, b0], [a1, b1], [a0, b1]] as P2[]) {
      const ca = a + (a === a0 ? 2 : -2), cb = b + (b === b0 ? 2 : -2), F = frame(...L(ca, cb), NS[0][0], NS[0][1]);
      Pt.box(F, 0, 0, H1, 4, H2 + 4 - H1, 4, col('#ddd5c4'));
      Pt.hip(F, -2, 2, -2, 2, H2 + 4, 2.2, 9, 0.1, col('#5a6660'));
    }
    cap(a0 + IN, a1 - IN, b0 + IN, b1 - IN, H2 - 0.2, 1, '#e6dfd0');
    Pt.hip(F0, a0 + IN, a1 - IN, b0 + IN, b1 - IN, H2 + 0.8, 1.0, 40, 0.3, col('#56625c'));
    // solid as drawn (Jack, 6 Dec 2026: roofs to stand on): the shaft up to the ledge at 80 m you can walk around,
    // the set-back top and its steep hip roof on up (no roof to stand on up there). The map's outline stood the whole
    // tower up to the roof's point, flat
    const rc = (A0: number, A1: number, B0: number, B1: number) => [...L(A0, B0), ...L(A1, B0), ...L(A1, B1), ...L(A0, B1)];
    C.addPoly(rc(a0, a1, b0, b1), H1 + 0.9); C.addPoly(rc(a0 + IN, a1 - IN, b0 + IN, b1 - IN), st.h, false);
    solid.add(D.buildings.indexOf(st));
    // fire escapes on the alley side, up the first floors
    for (const y of [9.5, 13, 16.5, 20]) Mt.box(frame(...L(-53.4 + 0.7, 205), NS[1][0], NS[1][1]), 0, 0, y, 8, 0.12, 1.4, col('#2a2a2c'));
    for (const y of [9.5, 13, 16.5, 20]) for (const s of [-4, 4]) Mt.box(frame(...L(-53.4 + 1.3, 205 + s), NS[1][0], NS[1][1]), 0, 0, y, 0.06, 1.1, 0.06, col('#2a2a2c'));
  }

  // ---------- the music college: the glass slope between two concrete triangles, rising from Madison to the studios
  {
    const conc = concreteTex(), cm = new THREE.MeshStandardMaterial({ map: conc, roughness: 0.95 }), Cg = new G();
    const gl = glassTex(), Gg = new G();
    const A0 = -43.5, A1 = -8.5, B0 = 181.8, B1 = 216.7, YF = 3.4, YB = 19, T = 0.8;
    // the triangles: outer face, inner face, the sloped top edge and the front edge
    for (const [ao, ai, s] of [[A0, A0 + T, -1], [A1, A1 - T, 1]] as const) {
      const P = (a: number, b: number, y: number) => V(a, b, y);
      const uv = (b: number, y: number) => [(b - B0) / 4, y / 4];
      Cg.quad(P(ao, B0, 0), P(ao, B1, 0), P(ao, B1, YB), P(ao, B0, YF), uv(B0, 0), uv(B1, 0), uv(B1, YB), uv(B0, YF), [dirW(s, 0)[0], 0, dirW(s, 0)[1]]);
      Cg.quad(P(ai, B0, 0), P(ai, B1, 0), P(ai, B1, YB), P(ai, B0, YF), uv(B0, 0), uv(B1, 0), uv(B1, YB), uv(B0, YF), [dirW(-s, 0)[0], 0, dirW(-s, 0)[1]]);
      const sn = dirW(0, -(YB - YF)); Cg.quad(P(ao, B0, YF), P(ai, B0, YF), P(ai, B1, YB), P(ao, B1, YB), [0, 0], [0.2, 0], [0.2, 9], [0, 9], [sn[0], B1 - B0, sn[1]]);
      Cg.quad(P(ao, B0, 0), P(ai, B0, 0), P(ai, B0, YF), P(ao, B0, YF), [0, 0], [0.2, 0], [0.2, 0.8], [0, 0.8], [NS[0][0], 0, NS[0][1]]);
    }
    // the glass slope, set down a little inside the triangles, and the storefront under its low edge
    const g0 = YF - 0.4, g1 = YB - 0.4, sl = Math.hypot(B1 - B0, g1 - g0), sn = dirW(0, -(g1 - g0));
    Gg.quad(V(A0 + T, B0 + 0.4, g0), V(A1 - T, B0 + 0.4, g0), V(A1 - T, B1, g1), V(A0 + T, B1, g1), [0, 0], [(A1 - A0) / 3.5, 0], [(A1 - A0) / 3.5, sl / 3.5], [0, sl / 3.5], [sn[0], B1 - B0, sn[1]]);
    root.add(Gg.build(lit({ map: gl.map, emissiveMap: gl.lit, roughness: 0.12, metalness: 0.6 }, 0.55), shadow));
    const sf = new G(); sf.wall(L(A0 + T, B0 + 0.4), L(A1 - T, B0 + 0.4), 0, g0, NS[0], 0, (A1 - A0) / 6, 0, 1); root.add(sf.build(storeM));
    // the back: the gray metal studio tower by the alley, the metal wall behind the slope, the low student studio
    const mt = metalTex(), mm = new THREE.MeshStandardMaterial({ map: mt, roughness: 0.5, metalness: 0.4 }), Mg = new G();
    walls([Mg, Mg, Mg, Mg], -47, -36, 216.7, 225.6, 0, 22, 2, 4); top(Pt, -47, -36, 216.7, 225.6, 22, col('#6a6e72'));
    walls([Mg, null, Mg, null], -36, A1, B1, 225.6, 0, YB, 2, 4); top(Pt, -36, A1, B1, 225.6, YB, col('#6a6e72'));
    walls([Cg, Cg, Cg, null], A1, 19.2, 216.3, 225.4, 0, 8, 4, 4); top(Pt, A1, 19.2, 216.3, 225.4, 8, col('#8a8680'));
    root.add(Cg.build(cm, shadow), Mg.build(mm, shadow));
    // the name: low on the Madison front, and up the east triangle facing the lot
    const nm = textTex([{ t: STERICK_NAMES.college, size: 80, color: '#ffffff', y: 64 }], 1024, 128, '#2a2c30');
    sign(nm, -26, B0 - 0.05, YF + 0.35, 14, 0.9, 0, -1, 0.9);
    const nm2 = textTex([{ t: STERICK_NAMES.college, size: 80, color: '#2a2c30', y: 64 }], 1024, 128, '#bab2a2');
    sign(nm2, A1 + 0.03, 199, 5.2, 13, 1.6, 1, 0, 0.2);
    // a monument sign at the curb
    const mon = textTex([{ t: STERICK_NAMES.college, size: 70, color: '#ffffff', y: 50 }, { t: STERICK_NAMES.atrium, size: 44, color: '#9ac8ff', y: 108 }], 512, 140, '#1e2024');
    const ms = new G(); ms.box(frame(...L(-26, 179), NS[0][0], NS[0][1]), 0, 0, 0, 4.4, 0.4, 0.5, col('#8a8680')); root.add(ms.build(paint));
    sign(mon, -26, 179 - 0.26, 1.0, 4, 1.1, 0, -1); sign(mon, -26, 179 + 0.26, 1.0, 4, 1.1, 0, 1);
    Pt.box(frame(...L(-26, 179), NS[0][0], NS[0][1]), 0, 0, 0.4, 4.2, 1.25, 0.46, col('#1e2024'));
    C.addCircle(...L(-26, 179), 1.4);
  }

  // ---------- the phone company: the logo tower on the roof, the lattice mast, the name over Court
  {
    const tall = D.buildings.find((b) => b.n === 'AT&T Building' && b.h > 25);
    const H = tall?.h ?? 31.6;
    const lt = new G(); walls([lt, lt, lt, lt], -16, -4, 236, 250, H, H + 9, 1, 1, col('#ecebe6')); top(lt, -16, -4, 236, 250, H + 9, col('#9a9894'));
    root.add(lt.build(paint, shadow));
    const bell = (() => {
      const [c, g] = canvas(512, 512), [l, lg] = canvas(512, 512);
      g.fillStyle = '#ecebe6'; g.fillRect(0, 0, 512, 512); lg.fillStyle = '#000'; lg.fillRect(0, 0, 512, 512);
      for (const ctx of [g, lg]) {
        ctx.fillStyle = '#1a7ad0'; ctx.beginPath(); ctx.arc(256, 210, 150, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(176, 280); ctx.quadraticCurveTo(186, 120, 256, 112); ctx.quadraticCurveTo(326, 120, 336, 280); ctx.lineTo(356, 300); ctx.lineTo(156, 300); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(256, 318, 22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1a3a6a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '900 62px Impact, "Arial Black", sans-serif'; ctx.fillText(STERICK_NAMES.phone, 256, 432, 480);
      }
      return { map: tex(c), lit: tex(l) };
    })();
    sign(bell, -10, 236 - 0.05, H + 4.5, 8, 8, 0, -1, 0.7); sign(bell, -4 + 0.05, 243, H + 4.5, 8, 8, 1, 0, 0.7);
    // the mast: four legs leaning in, rungs every 3 m, braces across each face
    const [mx, mz] = L(-30, 262), mh = lowSpec ? 22 : 28, y0 = H;
    const leg = (s: number, t: number, y: number): number[] => { const w = 1.1, d = dirW(s * w, t * w); return [mx + d[0], y, mz + d[1]]; };
    const corners: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const beam = (p: number[], q: number[], w = 0.09) => { const dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz) || 1, ox = (-dz / l) * w, oz = (dx / l) * w; const sx = l < 0.01 ? w : 0; Mt.quad([p[0] - ox - sx, p[1], p[2] - oz], [p[0] + ox + sx, p[1], p[2] + oz], [q[0] + ox + sx, q[1], q[2] + oz], [q[0] - ox - sx, q[1], q[2] - oz], [0, 0], [1, 0], [1, 1], [0, 1], [1, 0, 0], col('#b8bcc0')); };
    for (const [s, t] of corners) { const p = leg(s, t, y0); Mt.cyl(p[0], y0, p[2], 0.1, 0.08, mh, 4, col('#b8bcc0')); }
    for (let y = y0; y < y0 + mh - 0.1; y += 3) for (let k = 0; k < 4; k++) {
      const [s, t] = corners[k], [s2, t2] = corners[(k + 1) % 4];
      beam(leg(s, t, y), leg(s2, t2, y)); if (!lowSpec) beam(leg(s, t, y), leg(s2, t2, Math.min(y + 3, y0 + mh)), 0.05);
    }
    const bk = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), lit({ color: '#ff2a1a', emissive: '#ff2a1a' }, 1.5)); bk.position.set(mx, y0 + mh + 0.3, mz); root.add(bk);
  }

  // ---------- the hotel at B.B. King and Court: a white ring of nine floors around the pool deck
  {
    const A0 = -101, A1 = -52, B0 = 232, B1 = 279.5, H = 30, DK = 24;
    const ht = gridTex({ base: '#e8e7e2', cols: 2, floors: 2, ww: 0.62, wh: 0.55, glass: '#4a5a6a', trim: '#cfcdc6' });
    const hm = lit({ map: ht.map, emissiveMap: ht.lit }), Hg = new G();
    // the ring: four wings, the courtyard between them open above the deck
    const IA0 = -86, IA1 = -67, IB0 = 246, IB1 = 266;
    const wing = (a0: number, a1: number, b0: number, b1: number, inner: boolean[]) => {
      walls([Hg, Hg, Hg, Hg].map((g, e) => (inner[e] ? null : g)), a0, a1, b0, b1, 0, H, 6, 6.6);
      walls([Hg, Hg, Hg, Hg].map((g, e) => (inner[e] ? g : null)), a0, a1, b0, b1, DK, H, 6, 6.6);
      top(Pt, a0, a1, b0, b1, H, col('#a8a6a0'));
    };
    wing(A0, A1, B0, IB0, [false, false, true, false]);
    wing(A0, A1, IB1, B1, [true, false, false, false]);
    wing(A0, IA0, IB0, IB1, [false, true, false, false]);
    wing(IA1, A1, IB0, IB1, [false, false, false, true]);
    // the deck and the pool, the parapets
    top(Pt, IA0, IA1, IB0, IB1, DK, col('#c8c0b0'));
    Pt.quad(V(-82, 250, DK + 0.03), V(-71, 250, DK + 0.03), V(-71, 259, DK + 0.03), V(-82, 259, DK + 0.03), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#3ac0d8'));
    cap(A0, A1, B0, B1, H, 0.01, '#d8d6d0');
    for (const [a, b] of [[-70, 240], [-90, 272], [-60, 256]] as P2[]) Pt.box(frame(...L(a, b), NS[0][0], NS[0][1]), 0, 0, H, 4, 2.4, 3, col('#c8c6c0'));
    root.add(Hg.build(hm, shadow));
    // the entrance canopy on B.B. King and the name: a tall violet blade at the corner, a band over the door
    Pt.box(frame(...L(A0 - 2, 252), NS[3][0], NS[3][1]), 0, 0, 3.6, 10, 0.4, 4, col('#2a2830'));
    const nm = textTex([{ t: STERICK_NAMES.hotel, size: 110, color: '#ffffff', y: 80 }], 1024, 160, '#5a2a8a');
    sign(nm, A0 - 4.05, 252, 4.3, 9, 1.4, -1, 0, 0.9);
    const blade = (() => {
      const [c, g] = canvas(128, 768), [l, lg] = canvas(128, 768);
      g.fillStyle = '#5a2a8a'; g.fillRect(0, 0, 128, 768); lg.fillStyle = '#000'; lg.fillRect(0, 0, 128, 768);
      for (const ctx of [g, lg]) { ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '900 84px Impact, "Arial Black", sans-serif'; [...'VIOLET'].forEach((ch, i) => ctx.fillText(ch, 64, 120 + i * 110)); }
      return { map: tex(c), lit: tex(l) };
    })();
    const [bx, bz] = L(A0 - 0.6, B1 - 3), bd = dirW(-1, 0);
    for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 9.6), lit({ map: blade.map, emissiveMap: blade.lit }, 1)); const n = dirW(0, s); m.position.set(bx + bd[0] * 0.6 + n[0] * 0.2, 16, bz + bd[1] * 0.6 + n[1] * 0.2); m.rotation.y = Math.atan2(n[0], n[1]); root.add(m); }
    Pt.box(frame(bx + bd[0] * 0.6, bz + bd[1] * 0.6, NS[2][0], NS[2][1]), 0, 0, 11.2, 1.6, 9.6, 0.36, col('#3a1a5a'));
    C.addPoly([...L(A0, B0), ...L(A1, B0), ...L(A1, B1), ...L(A0, B1)], H);
  }

  // ---------- the Commonwealth: terra cotta on Madison and Fourth, tan brick behind, its name near the top
  {
    const A0 = 87.5, A1 = 133, B0 = 181, B1 = 199, H = 38, BASE = 5;
    const tc = terraTex(), tan = gridTex({ base: '#b89a68', brick: true, cols: 2, floors: 2, ww: 0.42, wh: 0.5, trim: '#a88a5a' });
    const Tg = new G(), Bg = new G(), Sg = new G();
    walls([Tg, Tg, null, null], A0, A1, B0, B1, BASE, H, 3, 7.2);
    walls([null, null, Bg, Bg], A0, A1, B0, B1, 0, H, 6, 7.2);
    walls([Sg, Sg, null, null], A0, A1, B0, B1, 0, BASE, 6, BASE);
    root.add(Tg.build(lit({ map: tc.map, emissiveMap: tc.lit }), shadow), Bg.build(lit({ map: tan.map, emissiveMap: tan.lit }), shadow), Sg.build(storeM));
    // the crown, the belt over the storefronts, the roof
    walls([Pt, Pt, Pt, Pt], A0 - 0.2, A1 + 0.2, B0 - 0.2, B1 + 0.2, H, H + 1.6, 1, 1, col('#ece5d6'));
    walls([Pt, Pt, null, null], A0 - 0.3, A1 + 0.3, B0 - 0.3, B1 + 0.3, BASE - 0.1, BASE + 0.6, 1, 1, col('#dcd2be'));
    top(Pt, A0 - 0.2, A1 + 0.2, B0 - 0.2, B1 + 0.2, H + 1.6, col('#8a8680'));
    Pt.box(frame(...L(118, 190), NS[0][0], NS[0][1]), 0, 0, H + 1.6, 6, 3, 5, col('#a8a090'));
    // the black canopy over the door on Madison, with the name
    Pt.box(frame(...L(110, B0 - 1.6), NS[0][0], NS[0][1]), 0, 0, 3.4, 7, 0.3, 3.2, col('#1a1a1c'));
    const cn = textTex([{ t: STERICK_NAMES.commonwealth, size: 60, color: '#ffffff', y: 32 }], 512, 64, '#1a1a1c');
    sign(cn, 110, B0 - 3.25, 3.55, 6.6, 0.3 * 2.2, 0, -1, 0.9);
    const big = textTex([{ t: STERICK_NAMES.commonwealth, size: 80, color: '#f2ece0', y: 56 }], 1024, 112, '#b89a68');
    sign(big, A0 - 0.06, 190, H - 2.2, 15, 1.65, -1, 0, 0.3);
  }

  // ---------- next door on Fourth: the yellow brick building, and the low white building at Court
  {
    const y = yellowTex(), Yg = new G();
    walls([Yg, Yg, Yg, Yg], 88.5, 133, 205, 226, 0, 9.5, 8, 9.5); top(Pt, 88.5, 133, 205, 226, 9.5, col('#5a5a5a'));
    cap(88.5, 133, 205, 226, 9.5, 0.5, '#d8c690');
    root.add(Yg.build(lit({ map: y.map, emissiveMap: y.lit }, 0.7), shadow));
    const wt = whiteTex(), Wg = new G();
    walls([Wg, Wg, Wg, Wg], 104.8, 133.7, 231, 275.2, 0, 6.5, 8, 6.5); top(Pt, 104.8, 133.7, 231, 275.2, 6.5, col('#6a6a6a'));
    root.add(Wg.build(new THREE.MeshStandardMaterial({ map: wt, roughness: 0.9 }), shadow));
    // the wood slat fence along Court, the patio behind it
    for (let a = 92; a < 104.4; a += 0.32) Pt.box(frame(...L(a, 278.6), NS[2][0], NS[2][1]), 0, 0, 0, 0.22, 2.1, 0.06, col(a % 0.64 < 0.32 ? '#8a6a48' : '#9a7a56'));
    C.addPoly([...L(92, 278.4), ...L(104.4, 278.4), ...L(104.4, 278.8), ...L(92, 278.8)], 2.1);
  }

  // ---------- Third Street Station: the platform between the tracks in the middle of Madison, the green canopy
  {
    const A0 = 8, A1 = 42, B0 = 170.2, B1 = 173.4, Y = 0.4;
    walls([Pt, Pt, Pt, Pt], A0, A1, B0, B1, 0, Y, 1, 1, col('#a8a49a')); top(Pt, A0, A1, B0, B1, Y, col('#b8b4aa'));
    for (const b of [B0 + 0.4, B1 - 0.4]) Pt.box(frame(...L((A0 + A1) / 2, b), NS[0][0], NS[0][1]), 0, 0, Y, A1 - A0 - 1, 0.06, 0.06, col('#ffd23a')); // the yellow edge strips
    const g = new G();
    for (let a = 14; a <= 36; a += 5.5) { const [x, z] = L(a, (B0 + B1) / 2); g.cyl(x, Y, z, 0.16, 0.16, 3.4, 8, col('#2e5a50')); }
    // the roof: a shallow butterfly, green metal, lit from under
    const yr = Y + 3.4, wv = 0.35, bm = (B0 + B1) / 2;
    for (const s of [-1, 1]) {
      const bo = bm + s * 3.4;
      g.quad(V(12.5, bm, yr), V(37.5, bm, yr), V(37.5, bo, yr + wv), V(12.5, bo, yr + wv), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#3a6a5e'));
    }
    root.add(g.build(metal, shadow));
    const under = new G(); under.quad(V(13, bm - 3, yr - 0.05), V(37, bm - 3, yr - 0.05), V(37, bm + 3, yr - 0.05), V(13, bm + 3, yr - 0.05), [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], col('#c8d0cc'));
    root.add(under.build(lit({ vertexColors: true, roughness: 0.7, emissive: '#fff2d0' }, 0.9)));
    const st = textTex([{ t: STERICK_NAMES.station, size: 54, color: '#ffffff', y: 36 }], 512, 72, '#2e5a50');
    for (const s of [-1, 1]) sign(st, 25, bm + s * 3.42, yr + 0.05, 7, 0.98, 0, s, 0.7);
    // benches and a railing down the middle
    for (const a of [18, 31]) Pt.box(frame(...L(a, bm), NS[0][0], NS[0][1]), 0, 0, Y, 2.4, 0.45, 0.5, col('#5a4a3a'));
    C.addPoly([...L(A0, B0), ...L(A1, B0), ...L(A1, B1), ...L(A0, B1)], 1);
  }

  root.add(Pt.build(paint, shadow), Mt.build(metal, shadow));
  return { root, skip, solid, setNight(n) { for (const [m, k] of night) m.emissiveIntensity = n * k; } };
}
