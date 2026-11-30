// Court Square, downtown (Main to Second, between the two Court Avenues): the buildings around the square and the
// square itself, from Jack's aerial reference shots (30 Nov 2026). Modeled and painted in our own style; no photo
// pixels are used. Heights and looks are read off the aerials, outlines come from OpenStreetMap.
//
//  north side, Main to Second: the Lincoln American Tower (white terra-cotta shaft, stepped crown and spire), the
//    CA2 Building, the tan brick building with the red tile roof, a white six-story, and the Tennessee Club
//    (brownstone with the red domes) on the Second Street corner; the white Lowenstein building behind the tower
//  south side, Main to Second: the D.T. Porter Building (16 floors of brown brick, a roof deck), the low white
//    storefronts, the Court Square Building, and the Exchange Building (19 floors, green copper mansard)
//  across Second: the First American Bank tower and Jefferson Plaza
//  the square: radial walks to the round fountain, the red-roofed gazebo, big oaks
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import type { Assets } from './assets';
import { makeTreeKit } from './trees';
import { G, centroid, signedArea, inside, rng, col, canvas, tex, type P2 } from './orangemound';

type Win = 'grid' | 'pair' | 'strip' | 'glass' | 'arch';
type Roof = 'flat' | 'mansard' | 'spire' | 'domes' | 'redHip' | 'deck';
interface Spec {
  n?: string; at?: P2; h: number;
  wall: string; trim: string; win: Win; bay: number; floor?: number; base?: number; baseC?: string;
  brick?: boolean; piers?: boolean; top?: string; roof?: Roof; roofC?: string;
  mural?: boolean; ghost?: string; // a mural on the side wall that faces the square's long axis; a ghost sign
}
const SPECS: Spec[] = [
  // ---- north side
  { n: 'Lincoln American Tower', h: 62, wall: '#eeece4', trim: '#d8d4c8', win: 'pair', bay: 2.6, base: 5, baseC: '#3a3a3c', piers: true, top: '#e4e0d4', roof: 'spire', roofC: '#8a9a94' },
  { n: 'Lowenstein Bros. Building', h: 30, wall: '#e8e6de', trim: '#cfcac0', win: 'grid', bay: 3.2, base: 4.5 },
  { n: 'CA2 Building', h: 26, wall: '#e6e6e2', trim: '#c8c8c4', win: 'glass', bay: 3.6, base: 4.5, baseC: '#2a3036' },
  { at: [-4676, -1835], h: 22, wall: '#c8a484', trim: '#e6d8c0', win: 'grid', bay: 3.0, brick: true, base: 4.2, roof: 'redHip', roofC: '#b8583a' },
  { at: [-4662, -1830], h: 22, wall: '#ecebe6', trim: '#d0ccc4', win: 'arch', bay: 2.8, base: 4.2 },
  { n: 'Burch Porter & Johnson PLLC', h: 15, wall: '#8a6656', trim: '#a8806c', win: 'arch', bay: 2.8, floor: 4.6, roof: 'domes', roofC: '#c06a48' },
  // ---- south side
  { n: 'D.T Porter Building', h: 60, wall: '#8a4c3a', trim: '#d8c4a0', win: 'grid', bay: 2.4, brick: true, base: 5, baseC: '#2e2a28', top: '#c8a880', roof: 'deck', ghost: 'PORTER' },
  { n: 'Energy Bar & Resturant', h: 11, wall: '#ecebe6', trim: '#c8c4bc', win: 'grid', bay: 3.2, base: 4.2, baseC: '#2a2a2c' },
  { at: [-4725, -1701], h: 15, wall: '#9a5a44', trim: '#e0d0b4', win: 'arch', bay: 2.6, brick: true, base: 4.2 },
  { n: 'Court Square Building', h: 19, wall: '#a87a5e', trim: '#e2d4bc', win: 'grid', bay: 2.6, brick: true, base: 4.2 },
  { n: 'Exchange Building', h: 66, wall: '#6e4a3c', trim: '#e6e0d2', win: 'pair', bay: 2.6, brick: true, base: 11, baseC: '#d8d2c4', top: '#e6e0d2', roof: 'mansard', roofC: '#8ab8aa', mural: true },
  // ---- across Second
  { n: 'First American Bank Building', h: 44, wall: '#eeeeea', trim: '#d8d8d4', win: 'strip', bay: 3.0, base: 5, baseC: '#30363c' },
  { n: 'Jefferson Plaza', h: 44, wall: '#c8c8c4', trim: '#b0b0ac', win: 'strip', bay: 2.4, base: 5, baseC: '#30363c' },
];

// one bay of a facade, the full height of the building (v runs 0 at the ground to 1 at the top)
function paintFacade(s: Spec, seed: number, brickImg: HTMLImageElement | null) {
  const H = s.h, fl = s.floor ?? 3.9, pxm = Math.min(22, 2000 / H), w = Math.round(s.bay * pxm), h = Math.round(H * pxm);
  const [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  const R = rng(seed);
  const Y = (m: number) => h - m * pxm; // canvas y of a height in meters
  g.fillStyle = s.wall; g.fillRect(0, 0, w, h);
  if (s.brick && brickImg) {
    g.globalAlpha = 0.55; g.globalCompositeOperation = 'multiply';
    const t = 1.4 * pxm; for (let y = 0; y < h; y += t) for (let x = 0; x < w; x += t) g.drawImage(brickImg, x, y, t + 1, t + 1);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  } else {
    // stone or terra-cotta: faint courses
    g.fillStyle = 'rgba(0,0,0,0.05)'; for (let y = 0; y < h; y += Math.max(2, 0.6 * pxm)) g.fillRect(0, y, w, 1);
  }
  // piers: the vertical lines that make a tower look tall
  if (s.piers) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, 0, w * 0.12, h); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(w * 0.12, 0, w * 0.03, h); }
  // the base: storefront glass or a stone base
  const base = s.base ?? 0;
  if (base > 0) {
    g.fillStyle = s.baseC && s.baseC > '#8' ? s.baseC : s.trim; g.fillRect(0, Y(base), w, base * pxm);
    if (!s.baseC || s.baseC < '#8') {
      const gx = w * 0.1, gw = w * 0.8, gy = Y(base - 0.4), gh = (base - 1.0) * pxm;
      const gr = g.createLinearGradient(0, gy, 0, gy + gh); gr.addColorStop(0, '#5a6a78'); gr.addColorStop(1, '#1e262e'); g.fillStyle = gr; g.fillRect(gx, gy, gw, gh);
      g.fillStyle = s.baseC ?? '#2a2a2c'; g.fillRect(gx, gy, gw, 3); g.fillRect(w / 2 - 1, gy, 3, gh);
      lg.fillStyle = '#ffe0a0'; lg.fillRect(gx, gy, gw, gh);
    } else {
      // a tall stone base with arched openings (the Exchange Building's three-story base)
      const ah = Math.min(base - 1.5, 7) * pxm, ax = w * 0.18, aw = w * 0.64, ay = Y(0.6) - ah;
      g.fillStyle = '#2a3038'; g.fillRect(ax, ay + aw / 2, aw, ah - aw / 2); g.beginPath(); g.arc(ax + aw / 2, ay + aw / 2, aw / 2, Math.PI, 0); g.fill();
      lg.fillStyle = '#c09050'; lg.fillRect(ax, ay + aw / 2, aw, ah - aw / 2);
    }
    g.fillStyle = s.trim; g.fillRect(0, Y(base) - 0.35 * pxm, w, 0.35 * pxm);
  }
  // floors of windows
  const top = s.top ? H - 4 : H - 1.2;
  for (let y0 = Math.max(base, 0.6) + 0.9; y0 + 1.6 < top; y0 += fl) {
    const wh = Math.min(fl - 1.2, 2.4), lit = R() < 0.35;
    const win = (x: number, ww: number, arch = false) => {
      const X = x * pxm, Wp = ww * pxm, Yt = Y(y0 + wh), Hp = wh * pxm;
      g.fillStyle = s.trim; g.fillRect(X - 2, Yt - 2, Wp + 4, Hp + 4);
      const gr = g.createLinearGradient(X, Yt, X + Wp, Yt + Hp); gr.addColorStop(0, '#6a7c8c'); gr.addColorStop(1, '#222a34'); g.fillStyle = gr;
      if (arch) { g.beginPath(); g.moveTo(X, Yt + Hp); g.lineTo(X, Yt + Wp / 2); g.arc(X + Wp / 2, Yt + Wp / 2, Wp / 2, Math.PI, 0); g.lineTo(X + Wp, Yt + Hp); g.closePath(); g.fill(); }
      else g.fillRect(X, Yt, Wp, Hp);
      g.fillStyle = s.trim; g.fillRect(X, Yt + Hp * 0.5 - 1, Wp, 2);
      if (lit && R() < 0.8) { lg.fillStyle = '#ffd890'; lg.fillRect(X, Yt, Wp, Hp); }
    };
    if (s.win === 'grid') win(s.bay * 0.28, s.bay * 0.44);
    else if (s.win === 'arch') win(s.bay * 0.28, s.bay * 0.44, true);
    else if (s.win === 'pair') { win(s.bay * 0.2, s.bay * 0.27); win(s.bay * 0.53, s.bay * 0.27); }
    else if (s.win === 'glass') { win(s.bay * 0.08, s.bay * 0.84); }
    // a sill line under every floor on the stone buildings
    if (!s.brick) { g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, Y(y0 - 0.15), w, 2); }
  }
  if (s.win === 'strip') {
    // a continuous glass strip from the base to the top, spandrels at each floor
    const X = s.bay * 0.3 * pxm, Wp = s.bay * 0.4 * pxm, y1 = Y(H - 1.5), y2 = Y(base + 0.6);
    const gr = g.createLinearGradient(X, 0, X + Wp, 0); gr.addColorStop(0, '#4a5866'); gr.addColorStop(1, '#2a323c'); g.fillStyle = gr; g.fillRect(X, y1, Wp, y2 - y1);
    for (let y0 = base + 0.6; y0 < H - 1.5; y0 += fl) { g.fillStyle = '#6a737c'; g.fillRect(X, Y(y0) - 0.5 * pxm, Wp, 0.5 * pxm); if (R() < 0.35) { lg.fillStyle = '#ffe0a8'; lg.fillRect(X, Y(y0 + fl) + 2, Wp, (fl - 0.6) * pxm); } }
  }
  // the top: a lighter crown band and a cornice
  if (s.top) { g.fillStyle = s.top; g.fillRect(0, 0, w, 4 * pxm); g.fillStyle = 'rgba(0,0,0,0.15)'; for (let k = 0; k < 3; k++) g.fillRect(0, (0.8 + k * 1.1) * pxm, w, 2); }
  g.fillStyle = s.trim; g.fillRect(0, 0, w, 0.7 * pxm); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0.7 * pxm, w, 2);
  return { map: tex(c, true, 8), lit: tex(l, true, 8) };
}

// an original mural for the Exchange Building's side wall: bold color fields, a river, a sun, a big MEMPHIS
function muralTex() {
  const [c, g] = canvas(512, 768); const R = rng(38103);
  const cols = ['#e8402a', '#f4b81c', '#2a8ad8', '#24a86a', '#9a3ac8', '#f06a9a', '#1a1a2a'];
  g.fillStyle = '#f4e8d0'; g.fillRect(0, 0, 512, 768);
  for (let i = 0; i < 22; i++) { g.fillStyle = cols[Math.floor(R() * cols.length)]; g.beginPath(); const x = R() * 512, y = R() * 768, r = 40 + R() * 140; g.moveTo(x, y); for (let k = 0; k < 6; k++) g.lineTo(x + Math.cos(k + R()) * r, y + Math.sin(k + R()) * r); g.fill(); }
  g.fillStyle = '#f4b81c'; g.beginPath(); g.arc(256, 210, 110, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#2a8ad8'; g.lineWidth = 40; g.beginPath(); g.moveTo(0, 520); g.bezierCurveTo(160, 440, 340, 620, 512, 520); g.stroke();
  g.fillStyle = '#1a1a2a'; g.font = 'bold 86px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.fillText('MEMPHIS', 256, 700, 480);
  return tex(c);
}
function ghostTex(text: string) {
  const [c, g] = canvas(256, 512);
  g.fillStyle = 'rgba(232,214,170,0.75)'; g.fillRect(24, 24, 208, 464);
  g.fillStyle = 'rgba(120,60,40,0.75)'; g.font = 'bold 64px Georgia, serif'; g.textAlign = 'center';
  [...text].forEach((ch, k) => g.fillText(ch, 128, 100 + k * 64));
  return tex(c);
}

export interface CourtSquare { root: THREE.Group; skip: Set<number>; setNight(n: number): void; spots: Record<string, { x: number; z: number; yaw: number }> }

function resolve(D: RealData, cents: P2[]) {
  const byName = (n: string) => D.buildings.findIndex((b) => b.n === n);
  const at = (x: number, z: number) => { let bi = -1, ba = Infinity; D.buildings.forEach((b, i) => { const [cx, cz] = cents[i]; if (Math.abs(cx - x) > 60 || Math.abs(cz - z) > 60) return; if (inside(b.p, x, z)) { const a = Math.abs(signedArea(b.p)); if (a < ba) { ba = a; bi = i; } } }); return bi; };
  return { at, ids: SPECS.map((s) => (s.n ? byName(s.n) : at(...s.at!))) };
}

/** The buildings this module remodels whole, so downtown.ts leaves their storefronts alone (Lincoln and Porter face the Main St Mall). */
export function courtSquareIds(D: RealData): Set<number> {
  return new Set(resolve(D, D.buildings.map((b) => centroid(b.p))).ids.filter((i) => i >= 0));
}

export function buildCourtSquare(D: RealData, C: Colliders, lowSpec: boolean, A: Assets | null, exclude: Set<number>): CourtSquare {
  const root = new THREE.Group(); root.name = 'court-square';
  const skip = new Set<number>(), spots: CourtSquare['spots'] = {};
  const night: [THREE.MeshStandardMaterial, number][] = [];
  const shadow = !lowSpec;
  const cents = D.buildings.map((b) => centroid(b.p));
  const { at, ids } = resolve(D, cents);
  const brickImg = A?.surf.brick.color ?? null;
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.55 });
  const P = new G(), Mt = new G(); // painted bits and metal roofs, all buildings together

  SPECS.forEach((s, k) => {
    const bi = ids[k];
    if (bi < 0 || exclude.has(bi)) return;
    skip.add(bi);
    const b = D.buildings[bi], p = b.p, n = p.length / 2, ccw = signedArea(p) > 0;
    const [cx, cz] = cents[bi];
    const scaled = (sc: number) => p.map((v, i) => (i % 2 ? cz + (v - cz) * sc : cx + (v - cx) * sc));
    const fac = paintFacade(s, 900 + k * 17, brickImg);
    const m = new THREE.MeshStandardMaterial({ map: fac.map, emissive: '#ffffff', emissiveMap: fac.lit, emissiveIntensity: 0, roughness: 0.85, normalMap: s.brick ? A?.surf.brick.normal ?? null : null });
    night.push([m, 0.85]);
    const g = new G();
    const H = s.h;
    // the walls: whole bays per edge
    const edges: { a: P2; e: P2; n: P2; len: number }[] = [];
    for (let e = 0; e < n; e++) {
      const a: P2 = [p[e * 2], p[e * 2 + 1]], ee: P2 = [p[((e + 1) % n) * 2], p[((e + 1) % n) * 2 + 1]];
      const len = Math.hypot(ee[0] - a[0], ee[1] - a[1]); if (len < 0.05) continue;
      let nx = (ee[1] - a[1]) / len, nz = -(ee[0] - a[0]) / len; if (!ccw) { nx = -nx; nz = -nz; }
      edges.push({ a, e: ee, n: [nx, nz], len });
      g.wall(a, ee, 0, H, [nx, nz], 0, Math.max(1, Math.round(len / s.bay)), 0, 1);
    }
    const trimK = col(s.trim), roofK = col(s.roofC ?? '#8c8c90');
    // the roof deck and a parapet
    const flatTop = (poly: number[], y: number, k: THREE.Color, gg: G = P) => {
      const pts: THREE.Vector2[] = []; for (let i = 0; i < poly.length; i += 2) pts.push(new THREE.Vector2(poly[i], poly[i + 1]));
      try { for (const [a, bb, c] of THREE.ShapeUtils.triangulateShape(pts, [])) gg.tri([pts[a].x, y, pts[a].y], [pts[bb].x, y, pts[bb].y], [pts[c].x, y, pts[c].y], [0, 0], [1, 0], [0, 1], [0, 1, 0], k); } catch { /* skip */ }
    };
    const parapet = (poly: number[], y: number, hh: number, k: THREE.Color) => {
      const m2 = poly.length / 2, cc = signedArea(poly) > 0;
      for (let e = 0; e < m2; e++) {
        const a: P2 = [poly[e * 2], poly[e * 2 + 1]], ee: P2 = [poly[((e + 1) % m2) * 2], poly[((e + 1) % m2) * 2 + 1]], len = Math.hypot(ee[0] - a[0], ee[1] - a[1]); if (len < 0.05) continue;
        let nx = (ee[1] - a[1]) / len, nz = -(ee[0] - a[0]) / len; if (!cc) { nx = -nx; nz = -nz; }
        P.wall(a, ee, y, y + hh, [nx, nz], 0, 1, 0, 1, k); P.wall(a, ee, y, y + hh, [-nx, -nz], 0, 1, 0, 1, k.clone().multiplyScalar(0.85));
        // a cornice ledge sticking out
        const o = 0.35; P.quad([a[0] + nx * o, y - 0.05, a[1] + nz * o], [ee[0] + nx * o, y - 0.05, ee[1] + nz * o], [ee[0], y - 0.05, ee[1]], [a[0], y - 0.05, a[1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], k);
        P.wall([a[0] + nx * o, a[1] + nz * o], [ee[0] + nx * o, ee[1] + nz * o], y - 0.45, y - 0.05, [nx, nz], 0, 1, 0, 1, k);
      }
    };
    // a pyramid over an outline from y0 to the tip
    const pyramid = (poly: number[], y0: number, tip: number, k: THREE.Color, gg: G) => {
      const m2 = poly.length / 2, [px, pz] = centroid(poly);
      for (let e = 0; e < m2; e++) {
        const a = [poly[e * 2], y0, poly[e * 2 + 1]], bb = [poly[((e + 1) % m2) * 2], y0, poly[((e + 1) % m2) * 2 + 1]];
        const mx = (a[0] + bb[0]) / 2 - px, mz = (a[2] + bb[2]) / 2 - pz, ml = Math.hypot(mx, mz) || 1;
        gg.tri(a, bb, [px, tip, pz], [0, 0], [1, 0], [0.5, 1], [mx / ml, 0.6, mz / ml], k);
      }
    };
    const roof = s.roof ?? 'flat';
    if (roof === 'flat' || roof === 'deck' || roof === 'domes') {
      flatTop(p, H, col('#9a9890'));
      parapet(p, H, 0.9, trimK);
      // rooftop units
      const R = rng(bi);
      const nu = Math.min(4, Math.floor(Math.abs(signedArea(p)) / 250));
      for (let u = 0; u < nu; u++) { const q = scaled(0.5); const i = Math.floor(R() * (q.length / 2)); const ux = cx + (q[i * 2] - cx) * R(), uz = cz + (q[i * 2 + 1] - cz) * R(); P.box({ ox: ux, oz: uz, ux: 1, uz: 0, nx: 0, nz: 1 }, 0, 0, H, 2 + R() * 2, 1.2 + R(), 1.5 + R() * 1.5, col('#b8b8b4')); }
    }
    if (roof === 'deck') {
      // the Porter Building's roof: a wooden deck, a rail, a pergola at one end
      const q = scaled(0.82);
      flatTop(q, H + 0.25, col('#a07850'));
      const m2 = q.length / 2;
      for (let e = 0; e < m2; e++) { const a: P2 = [q[e * 2], q[e * 2 + 1]], ee: P2 = [q[((e + 1) % m2) * 2], q[((e + 1) % m2) * 2 + 1]]; P.wall(a, ee, H + 0.25, H + 1.3, [a[0] - cx, a[1] - cz], 0, 1, 0, 1, col('#3a3a3a')); P.wall(a, ee, H + 0.25, H + 1.3, [cx - a[0], cz - a[1]], 0, 1, 0, 1, col('#3a3a3a')); }
      for (let e = 0; e < Math.min(4, m2); e++) P.cyl(q[e * 2], H + 0.25, q[e * 2 + 1], 0.12, 0.12, 2.8, 6, col('#6a4a30'));
    }
    if (roof === 'mansard') {
      // the Exchange Building's green copper mansard with dormers, on a white cornice
      const top = H + 8, q = scaled(0.86), m2 = p.length / 2;
      for (let e = 0; e < m2; e++) {
        const a = [p[e * 2], H, p[e * 2 + 1]], bb = [p[((e + 1) % m2) * 2], H, p[((e + 1) % m2) * 2 + 1]], c2 = [q[((e + 1) % m2) * 2], top, q[((e + 1) % m2) * 2 + 1]], d2 = [q[e * 2], top, q[e * 2 + 1]];
        const mx = (a[0] + bb[0]) / 2 - cx, mz = (a[2] + bb[2]) / 2 - cz, ml = Math.hypot(mx, mz) || 1;
        Mt.quad(a, bb, c2, d2, [0, 0], [1, 0], [1, 1], [0, 1], [mx / ml, 0.25, mz / ml], roofK);
        // dormers along the edge
        const len = Math.hypot(bb[0] - a[0], bb[2] - a[2]), nd = Math.floor(len / 4);
        for (let d = 0; d < nd; d++) {
          const t = (d + 0.5) / nd, x = a[0] + (bb[0] - a[0]) * t + (mx / ml) * 0.1, z = a[2] + (bb[2] - a[2]) * t + (mz / ml) * 0.1;
          const tx = (bb[0] - a[0]) / len, tz = (bb[2] - a[2]) / len;
          P.wall([x - tx * 0.7, z - tz * 0.7], [x + tx * 0.7, z + tz * 0.7], H + 1.4, H + 3.4, [mx / ml, mz / ml], 0, 1, 0, 1, col('#e6e0d2'));
          P.wall([x - tx * 0.45 + (mx / ml) * 0.02, z - tz * 0.45 + (mz / ml) * 0.02], [x + tx * 0.45 + (mx / ml) * 0.02, z + tz * 0.45 + (mz / ml) * 0.02], H + 1.7, H + 3.1, [mx / ml, mz / ml], 0, 1, 0, 1, col('#2a323c'));
        }
      }
      flatTop(q, top, col('#e8e6e0'));
      parapet(p, H, 0.25, trimK);
    }
    if (roof === 'spire') {
      // the Lincoln American Tower: two setbacks with pinnacles at the corners, then a pointed roof
      const t1 = scaled(0.8), t2 = scaled(0.58), wk = col(s.wall);
      const tier = (q: number[], y0: number, y1: number) => {
        const m2 = q.length / 2, cc = signedArea(q) > 0;
        for (let e = 0; e < m2; e++) {
          const a: P2 = [q[e * 2], q[e * 2 + 1]], ee: P2 = [q[((e + 1) % m2) * 2], q[((e + 1) % m2) * 2 + 1]], len = Math.hypot(ee[0] - a[0], ee[1] - a[1]); if (len < 0.05) continue;
          let nx = (ee[1] - a[1]) / len, nz = -(ee[0] - a[0]) / len; if (!cc) { nx = -nx; nz = -nz; }
          g.wall(a, ee, y0, y1, [nx, nz], 0, Math.max(1, Math.round(len / s.bay)), 0.45, 0.95, wk);
          // a pinnacle at every corner
          P.cyl(a[0], y1, a[1], 0.35, 0.05, 3.2, 6, wk);
        }
        flatTop(q, y1, wk);
      };
      parapet(p, H, 0.6, trimK);
      flatTop(p, H, wk);
      tier(t1, H, H + 8);
      tier(t2, H + 8, H + 14);
      pyramid(t2, H + 14, H + 26, roofK, Mt);
    }
    if (roof === 'redHip') {
      // red clay tile: a hipped cap over the building, low enough to keep the flat roof behind it
      const q = scaled(0.62);
      const m2 = p.length / 2;
      for (let e = 0; e < m2; e++) {
        const a = [p[e * 2], H, p[e * 2 + 1]], bb = [p[((e + 1) % m2) * 2], H, p[((e + 1) % m2) * 2 + 1]], c2 = [q[((e + 1) % m2) * 2], H + 3.2, q[((e + 1) % m2) * 2 + 1]], d2 = [q[e * 2], H + 3.2, q[e * 2 + 1]];
        const mx = (a[0] + bb[0]) / 2 - cx, mz = (a[2] + bb[2]) / 2 - cz, ml = Math.hypot(mx, mz) || 1;
        P.quad(a, bb, c2, d2, [0, 0], [1, 0], [1, 1], [0, 1], [mx / ml, 0.7, mz / ml], roofK);
      }
      flatTop(q, H + 3.2, roofK);
    }
    if (roof === 'domes') {
      // the Tennessee Club: a big ribbed red dome over the corner and a round turret with its own dome
      const dm = new THREE.MeshStandardMaterial({ color: s.roofC, roughness: 0.75 });
      // the turret stands at the outline's most rounded corner (the one with the most points close together)
      let best = 0, bd = Infinity; for (let i = 0; i < n; i++) { const j = (i + 3) % n, d = Math.hypot(p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1]); if (d < bd) { bd = d; best = i; } }
      const tx = (p[best * 2] + p[((best + 3) % n) * 2]) / 2, tz = (p[best * 2 + 1] + p[((best + 3) % n) * 2 + 1]) / 2;
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, H + 1.5, 16), m); tw.position.set(tx, (H + 1.5) / 2, tz); tw.castShadow = shadow; root.add(tw);
      const td = new THREE.Mesh(new THREE.SphereGeometry(3.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), dm); td.position.set(tx, H + 1.5, tz); td.scale.y = 1.1; td.castShadow = shadow; root.add(td);
      const bx = cx + (tx - cx) * 0.35, bz = cz + (tz - cz) * 0.35;
      const big = new THREE.Mesh(new THREE.SphereGeometry(7.5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), dm); big.position.set(bx, H + 0.6, bz); big.scale.y = 0.85; big.castShadow = shadow; root.add(big);
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 1.2, 20), new THREE.MeshStandardMaterial({ color: s.trim, roughness: 0.8 })); drum.position.set(bx, H + 0.2, bz); root.add(drum);
      // the ribs
      for (let r = 0; r < 12; r++) { const a = (r / 12) * Math.PI * 2; const rib = new THREE.Mesh(new THREE.TorusGeometry(7.55, 0.12, 4, 12, Math.PI / 2), dm); rib.position.set(bx, H + 0.6, bz); rib.rotation.set(0, a, Math.PI / 2); rib.scale.set(0.85, 1, 1); root.add(rib); }
    }
    if (s.mural || s.ghost) {
      // the mural on the west wall (toward Main), the ghost sign on the east wall, both above the low neighbours
      let ed = edges[0], bdot = -Infinity;
      for (const e of edges) { const d = (s.mural ? -1 : 1) * e.n[0]; if (e.len > 6 && d > bdot) { bdot = d; ed = e; } }
      const mx = (ed.a[0] + ed.e[0]) / 2 + ed.n[0] * 0.08, mz = (ed.a[1] + ed.e[1]) / 2 + ed.n[1] * 0.08;
      const mw = Math.min(ed.len * 0.85, 16), mh = s.mural ? mw * 1.5 : mw * 2;
      const mm = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), new THREE.MeshStandardMaterial({ map: s.mural ? muralTex() : ghostTex(s.ghost!), transparent: !s.mural, roughness: 0.9 }));
      mm.position.set(mx, s.mural ? 24 + mh / 2 : H - mh / 2 - 3, mz); mm.rotation.y = Math.atan2(ed.n[0], ed.n[1]); root.add(mm);
    }
    root.add(g.build(m, shadow));
    b.h = H; // so the collision and anything else that reads it agree
    spots[s.n ?? `b${bi}`] = { x: cx, z: cz, yaw: 0 };
  });

  // =====================================================================
  // the square: radial walks, the fountain, the gazebo, the oaks
  const sq = D.areas.find((a) => a.n === 'Court Square' && a.t === 'g');
  if (sq) {
    const p = sq.p, [cx0, cz0] = centroid(p);
    const fw = D.areas.find((a) => a.n === 'Court Square Fountain');
    const [fx, fz] = fw ? centroid(fw.p) : [cx0, cz0];
    const walk = new G(), WK = col('#d4d0c6');
    const strip = (x0: number, z0: number, x1: number, z1: number, w: number) => {
      const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2;
      walk.quad([x0 + nx, 0.03, z0 + nz], [x1 + nx, 0.03, z1 + nz], [x1 - nx, 0.03, z1 - nz], [x0 - nx, 0.03, z0 - nz], [0, 0], [l / 3, 0], [l / 3, w / 3], [0, w / 3], [0, 1, 0], WK);
    };
    // walks from the fountain to the four corners and the middles of the four sides
    const m = p.length / 2;
    // the four corners: the outline points farthest out in four directions around the middle
    const corners: P2[] = [];
    for (const [ax, az] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { let bi2 = 0, bv = -Infinity; for (let i = 0; i < m; i++) { const v = (p[i * 2] - cx0) * ax + (p[i * 2 + 1] - cz0) * az; if (v > bv) { bv = v; bi2 = i; } } corners.push([p[bi2 * 2], p[bi2 * 2 + 1]]); }
    for (const [x, z] of corners) strip(fx, fz, x, z, 2.6);
    // middles of the sides: the corners sorted around the centre, then each neighbour pair
    const ring = [...corners].sort((a, b) => Math.atan2(a[1] - cz0, a[0] - cx0) - Math.atan2(b[1] - cz0, b[0] - cx0));
    for (let i = 0; i < 4; i++) { const a = ring[i], b = ring[(i + 1) % 4]; strip(fx, fz, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 2.6); strip(a[0], a[1], b[0], b[1], 2.2); }
    // the round plaza around the fountain
    for (let k = 0; k < 24; k++) { const a0 = (k / 24) * Math.PI * 2, a1 = ((k + 1) / 24) * Math.PI * 2; walk.tri([fx, 0.035, fz], [fx + Math.cos(a0) * 9, 0.035, fz + Math.sin(a0) * 9], [fx + Math.cos(a1) * 9, 0.035, fz + Math.sin(a1) * 9], [0, 0], [1, 0], [0, 1], [0, 1, 0], WK); }
    const wm = walk.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); wm.castShadow = false; root.add(wm);
    // the fountain: a round stone basin, a pedestal and a figure on top
    {
      const stone = col('#c8c0b0');
      for (let k = 0; k < 20; k++) { const a0 = (k / 20) * Math.PI * 2, a1 = ((k + 1) / 20) * Math.PI * 2; const p0: P2 = [fx + Math.cos(a0) * 4.2, fz + Math.sin(a0) * 4.2], p1: P2 = [fx + Math.cos(a1) * 4.2, fz + Math.sin(a1) * 4.2]; P.wall(p0, p1, 0, 0.7, [Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2)], 0, 1, 0, 1, stone); P.wall(p0, p1, 0, 0.7, [-Math.cos((a0 + a1) / 2), -Math.sin((a0 + a1) / 2)], 0, 1, 0, 1, stone); }
      const water = new THREE.Mesh(new THREE.CircleGeometry(4.1, 24), new THREE.MeshStandardMaterial({ color: '#4a7a8a', roughness: 0.1, metalness: 0.3 })); water.rotation.x = -Math.PI / 2; water.position.set(fx, 0.5, fz); root.add(water);
      P.cyl(fx, 0, fz, 1.2, 0.8, 2.2, 10, stone); P.cyl(fx, 2.2, fz, 1.8, 1.8, 0.3, 12, stone); P.cyl(fx, 2.5, fz, 0.5, 0.35, 1.8, 8, stone);
      Mt.cyl(fx, 4.3, fz, 0.32, 0.22, 1.6, 8, col('#6a7a72')); Mt.cyl(fx, 5.9, fz, 0.18, 0.12, 0.4, 8, col('#6a7a72'));
      C.addCircle(fx, fz, 4.4);
    }
    // the gazebo: eight white posts, a rail, a red octagonal roof (it stands on its own outline in the map)
    const gzi = D.buildings.findIndex((b, i) => { if (b.p.length !== 16) return false; const [x, z] = cents[i]; return inside(p, x, z); });
    if (gzi >= 0 && !exclude.has(gzi)) {
      skip.add(gzi);
      const [gx, gz] = cents[gzi], r = 5.2, red = col('#c0503c'), wh = col('#f2f0ea');
      P.cyl(gx, 0, gz, r + 0.3, r + 0.3, 0.6, 8, col('#b8b0a4'));
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + Math.PI / 8, x = gx + Math.cos(a) * r, z = gz + Math.sin(a) * r;
        P.cyl(x, 0.6, z, 0.14, 0.14, 2.8, 6, wh); C.addCircle(x, z, 0.25);
        const a2 = ((k + 1) / 8) * Math.PI * 2 + Math.PI / 8;
        if (k !== 2) P.wall([x, z], [gx + Math.cos(a2) * r, gz + Math.sin(a2) * r], 1.4, 1.5, [Math.cos(a + Math.PI / 8), Math.sin(a + Math.PI / 8)], 0, 1, 0, 1, wh);
        // the roof: one red triangle per side, the eave out past the posts
        const e0 = [gx + Math.cos(a) * (r + 0.9), 3.3, gz + Math.sin(a) * (r + 0.9)], e1 = [gx + Math.cos(a2) * (r + 0.9), 3.3, gz + Math.sin(a2) * (r + 0.9)];
        P.tri(e0, e1, [gx, 6.0, gz], [0, 0], [1, 0], [0.5, 1], [Math.cos(a + Math.PI / 8), 0.9, Math.sin(a + Math.PI / 8)], red);
        P.tri(e0, e1, [gx, 3.3, gz], [0, 0], [1, 0], [0.5, 1], [0, -1, 0], wh);
      }
      Mt.cyl(gx, 6.0, gz, 0.12, 0.02, 1.0, 6, col('#c8b060'));
    }
    // the oaks: on a jittered grid, off the walks, the fountain and the gazebo
    const kit = makeTreeKit(lowSpec), R = rng(1841);
    const segs: number[][] = [];
    for (const [x, z] of corners) segs.push([fx, fz, x, z]);
    for (let i = 0; i < 4; i++) { const a = ring[i], b = ring[(i + 1) % 4]; segs.push([fx, fz, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [a[0], a[1], b[0], b[1]]); }
    const offWalk = (x: number, z: number) => segs.every(([ax, az, ex, ez]) => { const dx = ex - ax, dz = ez - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * t, z - az - dz * t) > 3.2; });
    const list: { x: number; z: number; kind: 'oak' | 'magnolia'; scale: number; yaw: number; tint: number }[] = [];
    const step = lowSpec ? 15 : 11;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
    for (let x = x0 + step / 2; x < x1; x += step) for (let z = z0 + step / 2; z < z1; z += step) {
      const px = x + (R() - 0.5) * step * 0.7, pz = z + (R() - 0.5) * step * 0.7;
      if (!inside(p, px, pz) || !offWalk(px, pz) || Math.hypot(px - fx, pz - fz) < 12) continue;
      if (gzi >= 0 && Math.hypot(px - cents[gzi][0], pz - cents[gzi][1]) < 9) continue;
      // keep in from the edge of the square
      let edge = Infinity; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ax = p[j], az = p[j + 1], dx = p[i] - ax, dz = p[i + 1] - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1))); edge = Math.min(edge, Math.hypot(px - ax - dx * t, pz - az - dz * t)); }
      if (edge < 3) continue;
      const r = R(); list.push({ x: px, z: pz, kind: r < 0.85 ? 'oak' : 'magnolia', scale: 1.0 + r * 0.4, yaw: r * 40, tint: (r * 3.7) % 1 });
      C.addCircle(px, pz, 0.4);
    }
    for (const me of kit.bake(list, shadow)) root.add(me);
    spots.square = { x: cx0, z: cz0, yaw: 0 };
  }

  if (!P.empty) root.add(P.build(paint, shadow));
  if (!Mt.empty) root.add(Mt.build(metal, shadow));
  return {
    root, skip, spots,
    setNight(nt: number) { for (const [m, k] of night) m.emissiveIntensity = nt * k; },
  };
}
