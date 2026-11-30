// The Redbirds' ballpark, downtown: the block between Union Ave, Madison Ave, B.B. King Blvd and Fourth St, from
// Jack's aerials and street shots (30 Nov 2026). Modeled and painted in our own style; no photo pixels are used.
// The OSM outlines place it; the look is read off the shots.
//
//  the bowl: home plate in the corner by B.B. King and Union, the stands along Union (first base) and B.B. King
//    (third base) with the curve behind home, green seats in two tiers, a green metal roof over the upper rows
//  outside: red brick concourse walls with taller brick towers (cream band and cap), big dark windows, a steel truss
//    band on top, team banners on the Union towers, the Union & Fourth gate (two towers and the louvered bay), the
//    team store on B.B. King, the ticket booth and the patterned plaza on the corner, the gate sign over the curve
//  the field: mowed grass, the infield skin, the mound and bases, foul lines, the warning track, the green outfield
//    wall (a gate in left field opens onto the lawn), steel light towers, the scoreboard in the right-field corner
//  next door: the lawn along Madison with its iron fence and brick piers, and the YMCA at Fourth & Floyd Alley (the
//    old arched tower and the low addition with the glass rotunda)
//
// The park, the team and the Y are real brands, so they carry game names (the park, team and Y names approved by Jack, 30 Nov); change them here.
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import { G, inside, centroid, col, canvas, tex, frame, W, Wd, type Fr, type P2 } from './orangemound';

export const BALLPARK_NAMES = {
  park: 'MOTORZONE PARK', // AutoZone Park (Jack approved, 30 Nov)
  team: 'MEMPHYS BLUESBIRDS', // Memphis Redbirds (Jack, 30 Nov)
  teamShort: 'BLUESBIRDS',
  y: 'THE WHY', // the Y (YMCA), Fogelman branch (Jack approved, 30 Nov)
  yBranch: 'FOGELMAN',
};

// the local frame: a runs east along Union, b runs north along B.B. King; home plate's corner is the origin.
// Union's curb is at b = -51, Fourth's at a = 164, Madison's at b = 166, B.B. King's at a = -104.
const ORIGIN: P2 = [-4528, -1410];
const ANG = 0.31128; // Union Avenue's heading (17.8 degrees)
const F0: Fr = frame(ORIGIN[0], ORIGIN[1], Math.sin(ANG), -Math.cos(ANG));
const L = (a: number, b: number) => W(F0, a, b);
const HOME: P2 = [8, 8];

// OSM buildings this replaces: the stands, the curved piece behind home, the YMCA
function ids(D: RealData) {
  const out: number[] = [];
  const park = D.buildings.findIndex((b) => b.n === 'AutoZone Park'); if (park >= 0) out.push(park);
  for (const [a, b] of [[-40, -20], [140, 95]] as P2[]) {
    const [x, z] = L(a, b);
    const i = D.buildings.findIndex((q) => { const [cx, cz] = centroid(q.p); return Math.abs(cx - x) < 80 && Math.abs(cz - z) < 80 && inside(q.p, x, z); });
    if (i >= 0 && !out.includes(i)) out.push(i);
  }
  return out;
}
export const ballparkIds = (D: RealData) => new Set(ids(D));

// ---------- painted textures
export function brickCanvas(w: number, h: number, base: string, g: CanvasRenderingContext2D, x0 = 0, y0 = 0, bw = 18, bh = 7) {
  g.fillStyle = base; g.fillRect(x0, y0, w, h);
  for (let y = 0, r = 0; y < h; y += bh, r++) {
    g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(x0, y0 + y, w, 1);
    for (let x = (r % 2) * (bw / 2); x < w; x += bw) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x0 + x, y0 + y, 1, bh); g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${(Math.random() * 0.07).toFixed(3)})`; g.fillRect(x0 + x + 1, y0 + y + 1, bw - 2, bh - 2); }
  }
}
// one 12 m bay of the concourse wall, 14 m tall: brick, a cream belt, two tall storefront windows, a row of upper windows
function concourseTex() {
  const [c, g] = canvas(384, 448), [l, lg] = canvas(384, 448); const m = 32; // px per meter
  brickCanvas(384, 448, '#8a4232', g);
  lg.fillStyle = '#000'; lg.fillRect(0, 0, 384, 448);
  const Y = (y: number) => 448 - y * m;
  g.fillStyle = '#ddd0b0'; g.fillRect(0, Y(9.4), 384, 0.45 * m); g.fillRect(0, Y(14), 384, 0.5 * m);
  g.fillStyle = '#6e3428'; g.fillRect(0, Y(0.8), 384, 0.8 * m);
  const win = (x: number, y: number, w: number, h: number, cols: number) => {
    g.fillStyle = '#2a2e30'; g.fillRect(x - 4, Y(y + h) - 4, w + 8, h * m + 8);
    const gr = g.createLinearGradient(0, Y(y + h), 0, Y(y)); gr.addColorStop(0, '#4a5c68'); gr.addColorStop(1, '#161c22'); g.fillStyle = gr; g.fillRect(x, Y(y + h), w, h * m);
    g.fillStyle = '#3a4044'; for (let k = 1; k < cols; k++) g.fillRect(x + (w * k) / cols - 2, Y(y + h), 4, h * m); g.fillRect(x, Y(y + h * 0.55), w, 4);
    lg.fillStyle = '#ffd890'; lg.fillRect(x, Y(y + h), w, h * m);
  };
  win(40, 1.2, 110, 7, 2); win(234, 1.2, 110, 7, 2);
  win(56, 10.3, 78, 3, 2); win(250, 10.3, 78, 3, 2);
  return { map: tex(c, true), lit: tex(l, true) };
}
function plainBrickTex(base: string) { const [c, g] = canvas(256, 256); brickCanvas(256, 256, base, g); return tex(c, true); }
// the seats: rows of green with a gray step every row, aisles every 12 m
function seatTex() {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#5a5e5c'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) { g.fillStyle = '#24463c'; g.fillRect(0, y + 4, 256, 18); g.fillStyle = '#2e5a4c'; g.fillRect(0, y + 4, 256, 5); g.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = 0; x < 256; x += 8) g.fillRect(x, y + 4, 1, 18); }
  g.fillStyle = '#7a7e7a'; g.fillRect(118, 0, 20, 256);
  return tex(c, true);
}
// the steel truss band on top of the walls: X braces over louvers
function trussTex() {
  const [c, g] = canvas(256, 64);
  g.fillStyle = '#2c3a38'; g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#3a4a48'; for (let y = 6; y < 60; y += 6) g.fillRect(0, y, 256, 2);
  g.strokeStyle = '#5e6e6a'; g.lineWidth = 4;
  for (let x = 0; x < 256; x += 64) { g.beginPath(); g.moveTo(x, 2); g.lineTo(x + 64, 62); g.moveTo(x + 64, 2); g.lineTo(x, 62); g.stroke(); g.fillStyle = '#5e6e6a'; g.fillRect(x, 0, 5, 64); }
  g.fillRect(0, 0, 256, 5); g.fillRect(0, 59, 256, 5);
  return tex(c, true);
}
function grassTex() {
  const [c, g] = canvas(256, 256);
  for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#4f8a3c' : '#5c9a46'; g.fillRect(k * 32, 0, 32, 256); }
  for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)'; g.fillRect(0, k * 32, 256, 32); }
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,40,0' : '200,255,160'},0.08)`; g.fillRect(Math.random() * 256, Math.random() * 256, 1, 2); }
  return tex(c, true);
}
export function textTex(lines: { t: string; size: number; color: string; y: number; font?: string }[], w: number, h: number, bg: string, border?: string) {
  const [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  g.fillStyle = bg; g.fillRect(0, 0, w, h); lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = border; g.lineWidth = Math.max(4, h / 20); g.strokeRect(g.lineWidth, g.lineWidth, w - 2 * g.lineWidth, h - 2 * g.lineWidth); }
  for (const s of lines) {
    let size = s.size; const f = () => `900 ${size}px ${s.font ?? 'Impact, "Arial Black", sans-serif'}`;
    g.font = f(); while (g.measureText(s.t).width > w * 0.9 && size > 8) { size -= 2; g.font = f(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = s.color; g.fillText(s.t, w / 2, s.y);
    lg.font = g.font; lg.textAlign = 'center'; lg.textBaseline = 'middle'; lg.fillStyle = s.color; lg.fillText(s.t, w / 2, s.y);
  }
  return { map: tex(c), lit: tex(l) };
}
// a tall team banner: navy, the team name running up it, waves top and bottom
function bannerTex(team: string) {
  const [c, g] = canvas(128, 512);
  g.fillStyle = '#2a2e4a'; g.fillRect(0, 0, 128, 512);
  g.strokeStyle = '#e8b8c0'; g.lineWidth = 6;
  for (const y0 of [40, 440]) for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(14, y0 + k * 14); g.quadraticCurveTo(64, y0 + k * 14 - 12, 114, y0 + k * 14); g.stroke(); }
  g.save(); g.translate(64, 256); g.rotate(-Math.PI / 2);
  g.fillStyle = '#f2e6e8'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 54; g.font = `italic 900 ${size}px Georgia, serif`; while (g.measureText(team).width > 330 && size > 12) { size -= 2; g.font = `italic 900 ${size}px Georgia, serif`; }
  g.fillText(team, 0, 0); g.restore();
  return tex(c);
}
// the old YMCA tower's street face: buff brick, seven floors, the arcade of tall arches across the top floors
function yTowerTex() {
  const [c, g] = canvas(256, 640), [l, lg] = canvas(256, 640); const m = 640 / 30;
  brickCanvas(256, 640, '#c8a868', g, 0, 0, 14, 6);
  lg.fillStyle = '#000'; lg.fillRect(0, 0, 256, 640);
  const Y = (y: number) => 640 - y * m;
  g.fillStyle = '#b8b2a0'; g.fillRect(0, Y(5.2), 256, 5.2 * m); // the stone base
  g.fillStyle = '#2e2a26'; for (const x of [24, 104, 184]) { g.fillRect(x, Y(4.4), 48, 3.4 * m); g.beginPath(); g.arc(x + 24, Y(4.4), 24, Math.PI, 0); g.fill(); }
  for (let f = 0; f < 4; f++) for (const x of [30, 74, 148, 192]) { const y = 6.4 + f * 3.4; g.fillStyle = '#e6dcc0'; g.fillRect(x - 3, Y(y + 2.1) - 3, 40, 2.1 * m + 6); g.fillStyle = '#2a3036'; g.fillRect(x, Y(y + 2.1), 34, 2.1 * m); lg.fillStyle = '#ffd890'; if ((x + f) % 3) lg.fillRect(x, Y(y + 2.1), 34, 2.1 * m); }
  // the arcade
  for (const x of [16, 96, 176]) { g.fillStyle = '#d8ccae'; g.fillRect(x - 6, Y(27), 76, 7.6 * m); g.fillStyle = '#26282c'; g.fillRect(x + 4, Y(25.4), 56, 5.4 * m); g.beginPath(); g.arc(x + 32, Y(25.4), 28, Math.PI, 0); g.fill(); g.fillStyle = '#4a4440'; g.fillRect(x + 30, Y(25.4), 4, 5.4 * m); }
  g.fillStyle = '#d8ccae'; g.fillRect(0, Y(30), 256, 2.4 * m); g.fillStyle = '#9a8e76'; g.fillRect(0, Y(28.2), 256, 6);
  return { map: tex(c, true), lit: tex(l, true) };
}
function windowsTex(base: string, floors: number, H: number) {
  const [c, g] = canvas(128, 256), [l, lg] = canvas(128, 256); brickCanvas(128, 256, base, g); lg.fillStyle = '#000'; lg.fillRect(0, 0, 128, 256);
  const fh = 256 / floors;
  for (let f = 0; f < floors; f++) for (const x of [22, 74]) { const y = 256 - (f + 1) * fh + fh * 0.25; g.fillStyle = '#e8e0cc'; g.fillRect(x - 3, y - 3, 38, fh * 0.55 + 6); g.fillStyle = '#2a3036'; g.fillRect(x, y, 32, fh * 0.55); if ((f + x) % 3) { lg.fillStyle = '#ffd890'; lg.fillRect(x, y, 32, fh * 0.55); } }
  void H; return { map: tex(c, true), lit: tex(l, true) };
}

export interface Ballpark { root: THREE.Group; skip: Set<number>; setNight(n: number): void; spots: Record<string, { x: number; z: number; yaw: number }> }

export function buildBallpark(D: RealData, C: Colliders, lowSpec: boolean): Ballpark {
  const root = new THREE.Group(); root.name = 'ballpark';
  const skip = new Set(ids(D));
  if (!D.buildings.some((b) => b.n === 'AutoZone Park')) return { root, skip, setNight() {}, spots: {} };
  const night: [THREE.MeshStandardMaterial, number][] = [];
  const shadow = !lowSpec;
  const lit = (o: THREE.MeshStandardMaterialParameters, glow = 0.85) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0, ...o }); night.push([m, glow]); return m; };
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide });
  const deco = (f: number) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f });
  const Pt = new G(), Mt = new G();
  const W2 = (a: number, b: number, y: number) => { const [x, z] = L(a, b); return [x, y, z]; };
  const dirW = (da: number, db: number): P2 => Wd(F0, da, db);

  // ---------- the bowl, swept along the field's edge: up the Union side, round behind home, up the B.B. King side
  type St = { p: P2; n: P2 }; // a station: point on the field edge (local) and the outward normal (local)
  const sts: St[] = [];
  for (let a = 126; a > 12; a -= 12) sts.push({ p: [a, -9], n: [0, -1] });
  for (let k = 0; k <= 8; k++) { const t = -Math.PI / 2 - (k / 8) * (Math.PI / 2); sts.push({ p: [12 + 21 * Math.cos(t), 12 + 21 * Math.sin(t)], n: [Math.cos(t), Math.sin(t)] }); }
  for (let b = 24; b <= 72; b += 12) sts.push({ p: [-9, b], n: [-1, 0] });
  const off = (s: St, d: number): P2 => [s.p[0] + s.n[0] * d, s.p[1] + s.n[1] * d];
  // the profile out from the field: [offset, height]
  const PROF: [number, number][] = [[0, 1.3], [15, 7.2], [17, 7.2], [28, 14]];
  const OUT = 38, TOP = 14;
  const seats = new G(), slab = new G(), facade = new G(), truss = new G();
  let run = 0;
  for (let i = 0; i + 1 < sts.length; i++) {
    const s0 = sts[i], s1 = sts[i + 1];
    const segL = Math.hypot(s1.p[0] - s0.p[0], s1.p[1] - s0.p[1]);
    for (let k = 0; k + 1 < PROF.length; k++) {
      const [d0, y0] = PROF[k], [d1, y1] = PROF[k + 1];
      const A = off(s0, d0), B = off(s1, d0), Cc = off(s1, d1), Dd = off(s0, d1);
      const up = [0, 1, 0];
      const g = y1 > y0 ? seats : slab;
      g.quad(W2(A[0], A[1], y0), W2(B[0], B[1], y0), W2(Cc[0], Cc[1], y1), W2(Dd[0], Dd[1], y1), [run / 12, d0 / 2.2], [(run + segL) / 12, d0 / 2.2], [(run + segL) / 12, d1 / 2.2], [run / 12, d1 / 2.2], up, col('#ffffff'));
    }
    // the front wall at the field (padded green) and the concourse slab out to the street wall
    const A = off(s0, 0), B = off(s1, 0);
    Pt.wall(L(A[0], A[1]), L(B[0], B[1]), 0, 1.3, dirW(-s0.n[0], -s0.n[1]), 0, 1, 0, 1, col('#1f4a3a'));
    const A2 = off(s0, 28), B2 = off(s1, 28), A3 = off(s0, OUT), B3 = off(s1, OUT);
    slab.quad(W2(A2[0], A2[1], TOP), W2(B2[0], B2[1], TOP), W2(B3[0], B3[1], TOP), W2(A3[0], A3[1], TOP), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#8c8a86'));
    // the street wall: brick bays, the truss band above it
    const segO = Math.hypot(B3[0] - A3[0], B3[1] - A3[1]);
    facade.wall(L(A3[0], A3[1]), L(B3[0], B3[1]), 0, TOP + 0.6, dirW(s0.n[0], s0.n[1]), 0, segO / 12, 0, 1);
    truss.wall(L(A3[0], A3[1]), L(B3[0], B3[1]), TOP + 0.6, TOP + 4, dirW(s0.n[0], s0.n[1]), 0, segO / 8, 0, 1);
    truss.wall(L(A3[0], A3[1]), L(B3[0], B3[1]), TOP + 0.6, TOP + 4, dirW(-s0.n[0], -s0.n[1]), 0, segO / 8, 0, 1);
    run += segL;
  }
  // the ends of the bowl: walls under the profile
  for (const [s, nb] of [[sts[0], sts[1]], [sts[sts.length - 1], sts[sts.length - 2]]] as [St, St][]) {
    const end = dirW(s.p[0] - nb.p[0], s.p[1] - nb.p[1]);
    const pts: [number, number][] = [...PROF, [OUT, TOP]];
    for (let k = 0; k + 1 < pts.length; k++) {
      const [d0, y0] = pts[k], [d1, y1] = pts[k + 1], A = off(s, d0), B = off(s, d1);
      Pt.quad(W2(A[0], A[1], 0), W2(B[0], B[1], 0), W2(B[0], B[1], y1), W2(A[0], A[1], y0), [0, 0], [1, 0], [1, 1], [0, 1], [end[0], 0, end[1]], col('#7a3a2c'));
    }
  }
  const conc = concourseTex();
  const seatM = new THREE.MeshStandardMaterial({ map: seatTex(), roughness: 0.8 });
  root.add(seats.build(seatM, shadow), slab.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })), facade.build(lit({ map: conc.map, emissiveMap: conc.lit }), shadow));
  const trussMap = trussTex();
  root.add(truss.build(new THREE.MeshStandardMaterial({ map: trussMap, roughness: 0.6, metalness: 0.3 })));

  // the roof over the upper rows: the curve, all of the B.B. King side, and Union from first base in
  const roof = new G();
  for (let i = 0; i + 1 < sts.length; i++) {
    const s0 = sts[i], s1 = sts[i + 1];
    if (s0.n[1] === -1 && s0.p[0] > 90) continue;
    const A = off(s0, 16), B = off(s1, 16), Cc = off(s1, 35), Dd = off(s0, 35);
    roof.quad(W2(A[0], A[1], 21.5), W2(B[0], B[1], 21.5), W2(Cc[0], Cc[1], 23.5), W2(Dd[0], Dd[1], 23.5), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#4a7a6e'));
    for (let r = 0; r < 4; r++) { const d = 18 + r * 4.5; const a0 = off(s0, d), a1 = off(s1, d); Mt.wall(L(a0[0], a0[1]), L(a1[0], a1[1]), 21.6 + r * 0.45, 21.75 + r * 0.45, dirW(0, 0), 0, 1, 0, 1, col('#3a5e56')); }
    if (!lowSpec && i % 2 === 0) { const c0 = off(s0, 19); const [x, z] = L(c0[0], c0[1]); Mt.cyl(x, 9, z, 0.3, 0.3, 12.6, 6, col('#4a5a58')); }
  }
  root.add(roof.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide }), shadow));

  // ---------- brick towers on the street walls, the banners on the Union towers
  const towerM = new THREE.MeshStandardMaterial({ map: plainBrickTex('#8a4232'), roughness: 0.9 });
  const TW = new G();
  const bannerM = new THREE.MeshStandardMaterial({ map: bannerTex(BALLPARK_NAMES.team), roughness: 0.7, side: THREE.DoubleSide });
  const BN = new G();
  const towerAt = (s: St, along = 0, w = 9, h = 19, banner = false) => {
    const t: P2 = [-s.n[1], s.n[0]];
    const c: P2 = [s.p[0] + s.n[0] * (OUT + 1.2) + t[0] * along, s.p[1] + s.n[1] * (OUT + 1.2) + t[1] * along];
    const [x, z] = L(c[0], c[1]), nw = dirW(s.n[0], s.n[1]);
    const F = frame(x, z, nw[0], nw[1]);
    TW.box(F, 0, 0, 0, w, h, 3.2, col('#ffffff'), 4);
    Pt.box(F, 0, 0, h - 3.2, w + 0.3, 0.5, 3.5, col('#ddd0b0')); Pt.box(F, 0, 0, h, w + 0.6, 0.6, 3.8, col('#ddd0b0'));
    Pt.box(F, 0, 1.7, 2, w * 0.5, 7, 0.1, col('#1c2226')); // tall glass
    if (banner) { const p0 = W(F, -w * 0.3 - 0.9, 1.75), p1 = W(F, -w * 0.3 + 0.9, 1.75); BN.wall(p0, p1, 6, 13, nw, 0, 1, 0, 1); const q0 = W(F, w * 0.3 - 0.9, 1.75), q1 = W(F, w * 0.3 + 0.9, 1.75); BN.wall(q0, q1, 6, 13, nw, 0, 1, 0, 1); }
    C.addCircle(x, z, 1);
  };
  sts.forEach((s, i) => {
    if (s.n[1] === -1 && (i % 3 === 0)) towerAt(s, 0, 9, 19, true);
    else if (s.n[0] === -1 && i % 2 === 0) towerAt(s);
  });
  towerAt(sts[Math.floor((sts.length) / 2) - 1], 0, 10, 20);
  root.add(TW.build(towerM, shadow), BN.build(bannerM));

  // ---------- the right-field corner block (Union to the scoreboard) and the Union & Fourth gate
  {
    const blk = new G();
    // 17 m along a (u is -a here, since n points south), 66 m along b
    const Fb = frame(...L(134.5, -12), ...dirW(1, 0));
    blk.box(Fb, 0, 0, 0, 68, 13, 17, col('#ffffff'), 4);
    root.add(blk.build(towerM, shadow));
    Pt.box(Fb, 0, 0, 13, 68.4, 0.5, 17.4, col('#7a7672'));
    // the gate on Union: two towers and the louvered bay between, the iron gate under it
    const Fg = frame(...L(127, -47.5), ...dirW(0, -1));
    const g = new G();
    for (const a of [-8, 8]) g.box(Fg, a, 0, 0, 7, 20, 3.4, col('#ffffff'), 4);
    root.add(g.build(towerM, shadow));
    for (const a of [-8, 8]) { Pt.box(Fg, a, 0, 16.5, 7.3, 0.5, 3.6, col('#ddd0b0')); Pt.box(Fg, a, 0, 20, 7.6, 0.6, 3.8, col('#ddd0b0')); }
    Mt.box(Fg, 0, 0.6, 7, 9, 10, 0.4, col('#3c4a48'));
    for (let k = 0; k < 14; k++) Mt.box(Fg, 0, 1.0, 8 + k * 0.62, 8.6, 0.12, 0.3, col('#8a9896'));
    for (let k = 0; k <= 22; k++) Mt.box(Fg, -4.4 + k * 0.4, 0.9, 0, 0.06, 3, 0.06, col('#22282a'));
    Mt.box(Fg, 0, 0.9, 3, 9, 0.12, 0.12, col('#22282a'));
    // the street sign on the signal arm over the gate
    const sign = textTex([{ t: 'Union Ave', size: 70, color: '#ffffff', y: 52, font: 'Arial, Helvetica, sans-serif' }], 256, 96, '#1a7a5a', '#ffffff');
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.8), new THREE.MeshStandardMaterial({ map: sign.map, side: THREE.DoubleSide }));
    const [sx, sz] = W(Fg, 0, 4); sg.position.set(sx, 6.4, sz); sg.rotation.y = Math.atan2(...dirW(0, -1)); root.add(sg);
  }

  // ---------- the corner plaza (B.B. King & Union): the patterned paving, the ticket booth, the gate sign
  {
    const pave = new G(), [cx, cz] = L(-72, -32);
    const R = 15, N = 32;
    for (let k = 0; k < N; k++) {
      const t0 = (k / N) * Math.PI * 2, t1 = ((k + 1) / N) * Math.PI * 2;
      pave.tri([cx, 0.04, cz], [cx + Math.cos(t0) * R, 0.04, cz + Math.sin(t0) * R], [cx + Math.cos(t1) * R, 0.04, cz + Math.sin(t1) * R], [0, 0], [1, 0], [0, 1], [0, 1, 0], col(k % 2 ? '#b8c8b4' : '#9ab8a8'));
      for (const r of [5, 10]) pave.tri([cx + Math.cos(t0) * r, 0.05, cz + Math.sin(t0) * r], [cx + Math.cos(t1) * r, 0.05, cz + Math.sin(t1) * r], [cx + Math.cos(t0) * (r + 0.8), 0.05, cz + Math.sin(t0) * (r + 0.8)], [0, 0], [1, 0], [0, 1], [0, 1, 0], col('#6a8a7a'));
    }
    root.add(pave.build(deco(-3)));
    // the ticket booth: a low brick building with a steel awning and TICKETS in letters on it
    const Fb = frame(...L(-58, -44), ...dirW(-0.7, -0.7));
    const bk = new G(); bk.box(Fb, 0, 0, 0, 14, 4.6, 5, col('#ffffff'), 4); root.add(bk.build(towerM, shadow));
    Pt.box(Fb, 0, 0, 4.6, 14.4, 0.4, 5.4, col('#ddd0b0'));
    for (let k = 0; k < 4; k++) Pt.box(Fb, -4.5 + k * 3, 2.52, 1, 1.4, 2.2, 0.06, col('#1a2024'));
    const aw0 = W(Fb, -7.2, 2.5), aw1 = W(Fb, 7.2, 2.5), aw2 = W(Fb, 7.2, 4.4), aw3 = W(Fb, -7.2, 4.4);
    Mt.quad([aw0[0], 3.9, aw0[1]], [aw1[0], 3.9, aw1[1]], [aw2[0], 3.4, aw2[1]], [aw3[0], 3.4, aw3[1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#3a4442'));
    const tk = textTex([{ t: 'T I C K E T S', size: 64, color: '#d8d4c8', y: 48, font: 'Georgia, serif' }], 512, 96, '#7a3a2c');
    const tm = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.2), new THREE.MeshStandardMaterial({ map: tk.map, roughness: 0.6 }));
    const [tx, tz] = W(Fb, 0, 2.56); tm.position.set(tx, 4.5, tz); tm.rotation.y = Math.atan2(...dirW(-0.7, -0.7)); root.add(tm);
    C.addPoly([...W(Fb, -7, -2.5), ...W(Fb, 7, -2.5), ...W(Fb, 7, 2.5), ...W(Fb, -7, 2.5)], 5);
    // the gate sign over the entrance in the curve: black arch with the park's name in gold
    const gs = textTex([{ t: BALLPARK_NAMES.park, size: 96, color: '#e0b25a', y: 64 }], 768, 128, '#1c2024', '#e0b25a');
    const gm = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.4), lit({ map: gs.map, emissiveMap: gs.lit }, 0.9));
    const mid = sts[Math.floor(sts.length / 2) - 1], gp = off(mid, OUT + 3.2), [gx, gz] = L(gp[0], gp[1]);
    gm.position.set(gx, 10.5, gz); const gd = dirW(mid.n[0], mid.n[1]); gm.rotation.y = Math.atan2(gd[0], gd[1]); root.add(gm);
  }

  // ---------- the team store on B.B. King
  {
    const s = sts.find((q) => q.n[0] === -1 && q.p[1] >= 36)!;
    const p = off(s, OUT + 0.15), [x, z] = L(p[0], p[1]), d = dirW(-1, 0);
    const ts = textTex([{ t: BALLPARK_NAMES.team, size: 52, color: '#e8c070', y: 46 }, { t: 'TEAM STORE', size: 110, color: '#ffffff', y: 140 }], 512, 220, '#24284a');
    const m = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 3.7), lit({ map: ts.map, emissiveMap: ts.lit }, 0.5));
    m.position.set(x + d[0] * 0.1, 4.6, z + d[1] * 0.1); m.rotation.y = Math.atan2(d[0], d[1]); root.add(m);
  }

  // ---------- the field
  const fld = D.areas.find((a) => a.t === 'p' && a.n === 'AutoZone Park');
  const toL = (x: number, z: number): P2 => { const dx = x - ORIGIN[0], dz = z - ORIGIN[1], u = Wd(F0, 1, 0), n = Wd(F0, 0, 1); return [dx * u[0] + dz * u[1], dx * n[0] + dz * n[1]]; };
  const fp: P2[] = fld ? Array.from({ length: fld.p.length / 2 }, (_, i) => toL(fld.p[i * 2], fld.p[i * 2 + 1])) : [[90, -6], [105, 4], [113, 71], [89, 100], [11, 107], [-8, 7]];
  {
    const grass = new G(), pts = fp.map(([a, b]) => new THREE.Vector2(a, b));
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts, [])) grass.tri(W2(fp[i][0], fp[i][1], 0.06), W2(fp[j][0], fp[j][1], 0.06), W2(fp[k][0], fp[k][1], 0.06), [fp[i][0] / 30, fp[i][1] / 30], [fp[j][0] / 30, fp[j][1] / 30], [fp[k][0] / 30, fp[k][1] / 30], [0, 1, 0]);
    root.add(grass.build(new THREE.MeshStandardMaterial({ map: grassTex(), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
  }
  const dirt = new G(), lines = new G();
  const DIRT = col('#a8643c'), SKIN = col('#b8744a'), WHITE = col('#f4f2ea'), TRACK = col('#9a4a32');
  const disc = (g: G, c: P2, r: number, y: number, k: THREE.Color, n = 28) => { for (let i = 0; i < n; i++) { const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2; g.tri(W2(c[0], c[1], y), W2(c[0] + Math.cos(t0) * r, c[1] + Math.sin(t0) * r, y), W2(c[0] + Math.cos(t1) * r, c[1] + Math.sin(t1) * r, y), [0, 0], [1, 0], [0, 1], [0, 1, 0], k); } };
  const quadL = (g: G, a: P2, b: P2, c: P2, d: P2, y: number, k: THREE.Color) => g.quad(W2(a[0], a[1], y), W2(b[0], b[1], y), W2(c[0], c[1], y), W2(d[0], d[1], y), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], k);
  const B1 = 27.43, M: P2 = [HOME[0] + 13, HOME[1] + 13];
  // the skin: a fan around the mound from foul line to foul line, then the grass infield square on top
  { const n = 24, r = 29; for (let i = 0; i < n; i++) { const t0 = -0.25 * Math.PI + (i / n) * 1.0 * Math.PI, t1 = -0.25 * Math.PI + ((i + 1) / n) * Math.PI; dirt.tri(W2(M[0], M[1], 0.1), W2(M[0] + Math.cos(t0) * r, M[1] + Math.sin(t0) * r, 0.1), W2(M[0] + Math.cos(t1) * r, M[1] + Math.sin(t1) * r, 0.1), [0, 0], [1, 0], [0, 1], [0, 1, 0], SKIN); } }
  quadL(dirt, [HOME[0] - 2, HOME[1] - 2], [HOME[0] + B1 + 3, HOME[1] - 2], M, [HOME[0] - 2, HOME[1] + B1 + 3], 0.1, SKIN);
  const ig = 1.4; quadL(lines, [HOME[0] + ig + 1.5, HOME[1] + ig + 1.5], [HOME[0] + B1 - ig, HOME[1] + ig], [HOME[0] + B1 - ig, HOME[1] + B1 - ig], [HOME[0] + ig, HOME[1] + B1 - ig], 0.13, col('#5a9a48'));
  disc(lines, M, 2.7, 0.16, DIRT); disc(lines, HOME, 3.9, 0.14, DIRT);
  for (const [a, b] of [[B1, 0], [B1, B1], [0, B1], [0, 0]] as P2[]) { const c: P2 = [HOME[0] + a, HOME[1] + b]; quadL(lines, [c[0] - 0.25, c[1] - 0.25], [c[0] + 0.25, c[1] - 0.25], [c[0] + 0.25, c[1] + 0.25], [c[0] - 0.25, c[1] + 0.25], 0.18, WHITE); }
  quadL(lines, [M[0] - 0.3, M[1] - 0.08], [M[0] + 0.3, M[1] - 0.08], [M[0] + 0.3, M[1] + 0.08], [M[0] - 0.3, M[1] + 0.08], 0.18, WHITE);
  // foul lines out to the wall
  quadL(lines, [HOME[0], HOME[1] - 0.06], [112, HOME[1] - 0.06], [112, HOME[1] + 0.06], [HOME[0], HOME[1] + 0.06], 0.17, WHITE);
  quadL(lines, [HOME[0] - 0.06, HOME[1]], [HOME[0] + 0.06, HOME[1]], [HOME[0] + 0.06, 107], [HOME[0] - 0.06, 107], 0.17, WHITE);
  // the warning track and the outfield wall along the outfield edges; a gate in left field opens onto the lawn
  const isOut = (p: P2) => p[0] > 60 || p[1] > 60;
  const fc: P2 = [55, 50];
  const wallG = new G();
  for (let i = 0; i < fp.length; i++) {
    const a = fp[i], b = fp[(i + 1) % fp.length];
    if (!(isOut(a) && isOut(b))) continue;
    const ia: P2 = [a[0] + (fc[0] - a[0]) * 0.08, a[1] + (fc[1] - a[1]) * 0.08], ib: P2 = [b[0] + (fc[0] - b[0]) * 0.08, b[1] + (fc[1] - b[1]) * 0.08];
    quadL(dirt, a, b, ib, ia, 0.1, TRACK);
    const segs: [P2, P2][] = [];
    if (Math.abs(a[1] - b[1]) < 2 && a[1] > 100 && Math.min(a[0], b[0]) < 30 && Math.max(a[0], b[0]) > 34) { const lo = a[0] < b[0] ? a : b, hi = a[0] < b[0] ? b : a; segs.push([lo, [30, lo[1]]], [[34, hi[1]], hi]); }
    else segs.push([a, b]);
    for (const [p, q] of segs) {
      const n = dirW(fc[0] - (p[0] + q[0]) / 2, fc[1] - (p[1] + q[1]) / 2);
      wallG.wall(L(p[0], p[1]), L(q[0], q[1]), 0, 3, n, 0, 1, 0, 1, col('#1f4a3a'));
      wallG.wall(L(p[0], p[1]), L(q[0], q[1]), 0, 3, [-n[0], -n[1]], 0, 1, 0, 1, col('#2a3a34'));
      Pt.wall(L(p[0], p[1]), L(q[0], q[1]), 2.85, 3.05, n, 0, 1, 0, 1, col('#e0c040'));
      const [x0, z0] = L(p[0], p[1]), [x1, z1] = L(q[0], q[1]), len = Math.hypot(x1 - x0, z1 - z0) || 1, ox = ((z1 - z0) / len) * 0.25, oz = (-(x1 - x0) / len) * 0.25;
      C.addPoly([x0 + ox, z0 + oz, x1 + ox, z1 + oz, x1 - ox, z1 - oz, x0 - ox, z0 - oz], 3);
    }
  }
  root.add(dirt.build(deco(-4)), lines.build(deco(-6)), wallG.build(paint, shadow));

  // ---------- light towers: steel legs up to a bank of lamps facing the plate
  const lampM = lit({ color: '#c8ccc8', roughness: 0.4, emissive: '#fff4d8' }, 1.6);
  const LG = new G();
  const lights: P2[] = [[40, -44], [96, -44], [-44, 36], [-44, 72], [120, 72], [62, 112], [104, 104]];
  for (const [a, b] of lights) {
    const [x, z] = L(a, b), H = 44, toHome = dirW(HOME[0] + 40 - a, HOME[1] + 40 - b), hl = Math.hypot(...toHome) || 1, d: P2 = [toHome[0] / hl, toHome[1] / hl];
    for (const s of [-1, 1]) { Mt.cyl(x + d[1] * s * 1.4, 0, z - d[0] * s * 1.4, 0.35, 0.22, H - 3, 6, col('#7a8684')); }
    for (let k = 1; k < 6; k++) Mt.wall([x + d[1] * 1.4, z - d[0] * 1.4], [x - d[1] * 1.4, z + d[0] * 1.4], (k * (H - 3)) / 6, (k * (H - 3)) / 6 + 0.25, d, 0, 1, 0, 1, col('#7a8684'));
    const F = frame(x, z, d[0], d[1]);
    Mt.box(F, 0, -0.6, H - 4, 9, 6, 0.6, col('#5a6664'));
    LG.box(F, 0, 0, H - 3.6, 8.4, 5.2, 0.3, col('#ffffff'));
    C.addCircle(x, z, 1.8);
  }
  root.add(LG.build(lampM));

  // ---------- the scoreboard in the right-field corner, on steel legs, facing the plate
  {
    const [x, z] = L(122, 40), dd = dirW(HOME[0] + 30 - 122, HOME[1] + 30 - 40), dl = Math.hypot(...dd), d: P2 = [dd[0] / dl, dd[1] / dl];
    const F = frame(x, z, d[0], d[1]);
    for (const s of [-7, 7]) Mt.box(F, s, 0, 0, 1, 11, 1, col('#3a4442'));
    Mt.box(F, 0, -0.5, 11, 24, 12, 1.6, col('#30383a'));
    const sb = textTex([{ t: BALLPARK_NAMES.park, size: 60, color: '#e0b25a', y: 50 }, { t: 'HOME  0  0  0', size: 90, color: '#ffffff', y: 160 }, { t: 'VISITORS  0  0  0', size: 90, color: '#c8d8e8', y: 270 }], 768, 384, '#10161a');
    const m = new THREE.Mesh(new THREE.PlaneGeometry(22.6, 11), lit({ map: sb.map, emissiveMap: sb.lit }, 0.9));
    const [px, pz] = W(F, 0, 0.35); m.position.set(px, 17, pz); m.rotation.y = Math.atan2(d[0], d[1]); root.add(m);
    C.addCircle(x, z, 4);
  }

  // ---------- the lawn along Madison: iron fence on brick piers, a low brick base
  {
    const fence = new G(), piers = new G();
    const runs: [P2, P2][] = [[[-4, 157], [62, 157]], [[-4, 110], [-4, 157]], [[62, 110], [62, 157]]];
    for (const [p, q] of runs) {
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(len / 9));
      const dn = dirW(q[1] - p[1], -(q[0] - p[0])), dl = Math.hypot(...dn) || 1, nrm: P2 = [dn[0] / dl, dn[1] / dl];
      for (let k = 0; k <= n; k++) {
        const a = p[0] + ((q[0] - p[0]) * k) / n, b = p[1] + ((q[1] - p[1]) * k) / n, [x, z] = L(a, b);
        const F = frame(x, z, nrm[0], nrm[1]);
        piers.box(F, 0, 0, 0, 0.9, 1.9, 0.9, col('#ffffff'), 1);
        Pt.box(F, 0, 0, 1.9, 1.05, 0.14, 1.05, col('#ddd0b0'));
        if (k < n) {
          const a2 = p[0] + ((q[0] - p[0]) * (k + 1)) / n, b2 = p[1] + ((q[1] - p[1]) * (k + 1)) / n;
          const A = L(a, b), B = L(a2, b2), seg = Math.hypot(B[0] - A[0], B[1] - A[1]);
          Pt.wall(A, B, 0, 0.5, nrm, 0, 1, 0, 1, col('#8a4232')); Pt.wall(A, B, 0, 0.5, [-nrm[0], -nrm[1]], 0, 1, 0, 1, col('#8a4232'));
          for (const y of [0.62, 1.6]) fence.wall(A, B, y, y + 0.05, nrm, 0, 1, 0, 1, col('#1e2224'));
          const bars = Math.floor(seg / 0.14);
          for (let j = 1; j < bars; j++) { const t = j / bars, bx = A[0] + (B[0] - A[0]) * t, bz = A[1] + (B[1] - A[1]) * t; fence.wall([bx - nrm[1] * 0.012, bz + nrm[0] * 0.012], [bx + nrm[1] * 0.012, bz - nrm[0] * 0.012], 0.5, 1.72, nrm, 0, 1, 0, 1, col('#1e2224')); }
          C.addPoly([A[0] + nrm[0] * 0.2, A[1] + nrm[1] * 0.2, B[0] + nrm[0] * 0.2, B[1] + nrm[1] * 0.2, B[0] - nrm[0] * 0.2, B[1] - nrm[1] * 0.2, A[0] - nrm[0] * 0.2, A[1] - nrm[1] * 0.2], 1.8);
        }
      }
    }
    root.add(fence.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide })), piers.build(towerM, shadow));
  }

  // ---------- the YMCA: the old arched tower on Floyd Alley and the low addition with the glass rotunda on Fourth
  {
    const yt = yTowerTex(), side = windowsTex('#8e4636', 8, 30), low = windowsTex('#94503c', 3, 12);
    const front = lit({ map: yt.map, emissiveMap: yt.lit }), sideM = lit({ map: side.map, emissiveMap: side.lit }), lowM = lit({ map: low.map, emissiveMap: low.lit });
    const tf = new G(), ts = new G(), lw = new G();
    const box = (gF: G, gS: G, a0: number, a1: number, b0: number, b1: number, h: number, sz: number) => {
      const c = [L(a0, b0), L(a1, b0), L(a1, b1), L(a0, b1)], ns: P2[] = [dirW(0, -1), dirW(1, 0), dirW(0, 1), dirW(-1, 0)], ls = [a1 - a0, b1 - b0, a1 - a0, b1 - b0];
      for (let e = 0; e < 4; e++) (e === 1 || e === 2 ? gF : gS).wall(c[e], c[(e + 1) % 4], 0, h, ns[e], 0, ls[e] / sz, 0, 1);
      const t = c.map((p) => [p[0], h, p[1]]); Pt.quad(t[0], t[1], t[2], t[3], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#6a6a68'));
      for (let e = 0; e < 4; e++) Pt.wall(c[e], c[(e + 1) % 4], h, h + 0.8, ns[e], 0, 1, 0, 1, col('#d0c4a4'));
    };
    box(tf, ts, 126, 160, 86, 108.5, 30, 11);
    box(lw, lw, 126, 160, 63, 86, 12, 8);
    root.add(tf.build(front, shadow), ts.build(sideM, shadow), lw.build(lowM, shadow));
    // the rotunda: curved glass on Fourth, a concrete band with the branch name, the canopy
    const gl = new G(), [rx, rz] = L(158, 74), R = 6, n = 14, u = dirW(1, 0), base = Math.atan2(u[1], u[0]);
    for (let k = 0; k < n; k++) {
      const t0 = base - Math.PI / 2 + (k / n) * Math.PI, t1 = base - Math.PI / 2 + ((k + 1) / n) * Math.PI, tm = (t0 + t1) / 2;
      const p0: P2 = [rx + Math.cos(t0) * R, rz + Math.sin(t0) * R], p1: P2 = [rx + Math.cos(t1) * R, rz + Math.sin(t1) * R];
      gl.wall(p0, p1, 0, 9, [Math.cos(tm), Math.sin(tm)], 0, 1, 0, 1, col('#5a7484'));
      Pt.wall([rx + Math.cos(t0) * (R + 0.3), rz + Math.sin(t0) * (R + 0.3)], [rx + Math.cos(t1) * (R + 0.3), rz + Math.sin(t1) * (R + 0.3)], 3.2, 4.4, [Math.cos(tm), Math.sin(tm)], 0, 1, 0, 1, col('#b8b4aa'));
      Pt.tri([rx, 9.2, rz], [p0[0], 9.2, p0[1]], [p1[0], 9.2, p1[1]], [0, 0], [1, 0], [0, 1], [0, 1, 0], col('#9a9690'));
    }
    root.add(gl.build(lit({ vertexColors: true, roughness: 0.15, metalness: 0.5, emissive: '#ffe0a8' }, 0.7)));
    C.addCircle(rx, rz, R);
    // the sign on the old tower's top: the white square with the Y and the blue name board
    const ys = textTex([{ t: BALLPARK_NAMES.y, size: 120, color: '#ffffff', y: 100 }], 768, 200, '#1a64a8', '#ffffff');
    const ym = new THREE.Mesh(new THREE.PlaneGeometry(12, 3.1), lit({ map: ys.map, emissiveMap: ys.lit }, 0.8));
    const [sx, sz] = L(143, 85.7), sd = dirW(0, -1); ym.position.set(sx + sd[0] * 0.1, 27.5, sz + sd[1] * 0.1); ym.rotation.y = Math.atan2(sd[0], sd[1]); root.add(ym);
    const bs = textTex([{ t: BALLPARK_NAMES.yBranch, size: 70, color: '#2a2a2c', y: 48 }], 512, 96, '#d0ccc0');
    const bm = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.6), new THREE.MeshStandardMaterial({ map: bs.map, roughness: 0.7 }));
    const [bx, bz] = L(164.5, 74), bd = dirW(1, 0); bm.position.set(bx, 10.2, bz); bm.rotation.y = Math.atan2(bd[0], bd[1]); root.add(bm);
  }

  root.add(Pt.build(paint, shadow), Mt.build(metal, shadow));
  const [hx, hz] = L(-75, -40), hd = dirW(1, 1);
  return {
    root, skip,
    setNight(n) { for (const [m, k] of night) m.emissiveIntensity = n * k; },
    spots: { gate: { x: hx, z: hz, yaw: Math.atan2(hd[0], hd[1]) } },
  };
}
