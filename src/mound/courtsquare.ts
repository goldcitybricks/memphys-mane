// Court Square, downtown (Main to Second, between the two Court Avenues): the buildings around the square and the
// square itself, from Jack's aerial reference shots (30 Nov 2026). Modeled and painted in our own style; no photo
// pixels are used. Heights and looks are read off the aerials, outlines come from OpenStreetMap.
//
//  north side, Main to Second: the Lincoln American Tower and the CA2 Building (both drawn by lincolnamerican.ts now;
//    their specs here are the fallback), the tan brick building with the red tile roof, a white six-story, and the Tennessee Club
//    (rusticated sandstone, the round tower with its Moorish loggia and red cone) on the Second Street corner; the white Lowenstein building behind the tower
//  south side, Main to Second: the D.T. Porter Building (16 floors of brown brick, a roof deck), the low white
//    storefronts, the Court Square Building, and the Exchange Building (19 floors, green copper mansard)
//  across Second: the First American Bank tower and Jefferson Plaza
//  the square: radial walks to the round fountain, the red-roofed gazebo, big oaks
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import type { Assets } from './assets';
import { makeTreeKit } from './trees';
import { RIVERFRONT_SPECS } from './riverfront';
import { G, centroid, signedArea, inside, rng, col, canvas, tex, frame, W, type P2 } from './orangemound';

type Win = 'grid' | 'pair' | 'strip' | 'glass' | 'arch';
type Roof = 'flat' | 'mansard' | 'spire' | 'domes' | 'redHip' | 'deck';
export interface Spec {
  n?: string; at?: P2; h: number;
  wall: string; trim: string; win: Win; bay: number; floor?: number; base?: number; baseC?: string;
  brick?: boolean; piers?: boolean; top?: string; roof?: Roof; roofC?: string;
  mural?: boolean; ghost?: string; // a mural on the side wall that faces the square's long axis; a ghost sign
}
const COURT_SPECS: Spec[] = [
  // ---- north side
  { n: 'Lincoln American Tower', h: 62, wall: '#eeece4', trim: '#d8d4c8', win: 'pair', bay: 2.6, base: 5, baseC: '#3a3a3c', piers: true, top: '#e4e0d4', roof: 'spire', roofC: '#8a9a94' },
  { n: 'Lowenstein Bros. Building', h: 30, wall: '#e8e6de', trim: '#cfcac0', win: 'grid', bay: 3.2, base: 4.5 },
  { n: 'CA2 Building', h: 26, wall: '#e6e6e2', trim: '#c8c8c4', win: 'glass', bay: 3.6, base: 4.5, baseC: '#2a3036' },
  { at: [-4676, -1835], h: 17, wall: '#c8a08a', trim: '#b87a66', win: 'grid', bay: 3.0, brick: true, base: 4.4, baseC: '#3e3632', roof: 'redHip', roofC: '#c0583a' },
  { at: [-4662, -1830], h: 20, wall: '#a4acb2', trim: '#8a949c', win: 'grid', bay: 2.4, base: 4.4, baseC: '#3a3a3e', piers: true },
  { n: 'Burch Porter & Johnson PLLC', h: 15, wall: '#cca482', trim: '#946048', win: 'arch', bay: 2.8, floor: 4.0, brick: true, base: 4.2, baseC: '#3a302a', roof: 'domes', roofC: '#d0604a' },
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
// Court Square's own buildings, then the riverfront's (riverfront.ts), all through the same facade kit
const SPECS: Spec[] = [...COURT_SPECS, ...RIVERFRONT_SPECS];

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
      // the Tennessee Club: rusticated sandstone, a round corner tower with an open Moorish-arched loggia under a flared
      // red conical roof, and red tile hip roofs over the rest
      const red = col(s.roofC!), dark = col('#2a2420'), cream = col('#e8e2d4');
      let best = 0, bd = Infinity; for (let i = 0; i < n; i++) { const j = (i + 3) % n, d = Math.hypot(p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1]); if (d < bd) { bd = d; best = i; } }
      const tx = (p[best * 2] + p[((best + 3) % n) * 2]) / 2, tz = (p[best * 2 + 1] + p[((best + 3) % n) * 2 + 1]) / 2;
      const TR = 3.6, TH = H + 2.5;
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(TR, TR + 0.15, TH, 20, 1, true), m); tw.position.set(tx, TH / 2, tz); tw.castShadow = shadow; root.add(tw);
      // the loggia: a dark recess ringed by slim columns, a corbelled ledge under it and a white balustrade
      P.cyl(tx, TH, tz, TR - 0.5, TR - 0.5, 2.6, 20, dark);
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; P.cyl(tx + Math.cos(a) * (TR - 0.15), TH, tz + Math.sin(a) * (TR - 0.15), 0.16, 0.16, 2.6, 6, col(s.wall)); }
      P.cyl(tx, TH - 0.6, tz, TR + 0.15, TR + 0.45, 0.6, 20, col(s.trim)); P.cyl(tx, TH, tz, TR + 0.45, TR + 0.45, 0.25, 20, col(s.trim));
      P.cyl(tx, TH + 0.25, tz, TR + 0.4, TR + 0.4, 0.8, 24, cream);
      // the roof: a wide flared eave, then a cone up to a point
      const ey = TH + 2.6;
      P.cyl(tx, ey, tz, TR + 1.2, TR + 0.3, 0.7, 20, red);
      for (let k = 0; k < 20; k++) { const a0 = (k / 20) * Math.PI * 2, a1 = ((k + 1) / 20) * Math.PI * 2; P.tri([tx + Math.cos(a0) * (TR + 1.2), ey, tz + Math.sin(a0) * (TR + 1.2)], [tx + Math.cos(a1) * (TR + 1.2), ey, tz + Math.sin(a1) * (TR + 1.2)], [tx, ey, tz], [0, 0], [1, 0], [0.5, 1], [0, -1, 0], cream); }
      P.cyl(tx, ey + 0.7, tz, TR + 0.3, 0.05, 4.2, 20, red);
      Mt.cyl(tx, ey + 4.8, tz, 0.1, 0.02, 1.0, 6, col('#3a3c3c'));
      // red tile hips over the main block and over the bay beside the tower
      const q = scaled(0.55), m2 = p.length / 2;
      for (let e = 0; e < m2; e++) {
        const pa = [p[e * 2], H, p[e * 2 + 1]], pb = [p[((e + 1) % m2) * 2], H, p[((e + 1) % m2) * 2 + 1]], c2 = [q[((e + 1) % m2) * 2], H + 4.5, q[((e + 1) % m2) * 2 + 1]], d2 = [q[e * 2], H + 4.5, q[e * 2 + 1]];
        const mx = (pa[0] + pb[0]) / 2 - cx, mz = (pa[2] + pb[2]) / 2 - cz, ml = Math.hypot(mx, mz) || 1;
        P.quad(pa, pb, c2, d2, [0, 0], [1, 0], [1, 1], [0, 1], [mx / ml, 0.7, mz / ml], red);
      }
      flatTop(q, H + 4.5, red);
      // the big round window under its red tile hood, on the wall facing the square
      let fe = edges[0], fd = -Infinity; for (const e of edges) { const d = e.n[1]; if (e.len > 5 && d > fd) { fd = d; fe = e; } }
      const wx = fe.a[0] + (fe.e[0] - fe.a[0]) * 0.3 + fe.n[0] * 0.1, wz = fe.a[1] + (fe.e[1] - fe.a[1]) * 0.3 + fe.n[1] * 0.1, ry = Math.atan2(fe.n[0], fe.n[1]);
      const arch = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.2, 24), new THREE.MeshStandardMaterial({ color: '#a4583e', roughness: 0.85 })); arch.position.set(wx, H - 4.2, wz); arch.rotation.y = ry; root.add(arch);
      const glass = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24), new THREE.MeshStandardMaterial({ color: '#2a3238', roughness: 0.2, metalness: 0.4, emissive: '#ffd890', emissiveIntensity: 0 })); glass.position.set(wx - fe.n[0] * 0.02, H - 4.2, wz - fe.n[1] * 0.02); glass.rotation.y = ry; root.add(glass); night.push([glass.material as THREE.MeshStandardMaterial, 0.7]);
      const hood = new THREE.Mesh(new THREE.BoxGeometry(5, 0.3, 1.1), new THREE.MeshStandardMaterial({ color: s.roofC, roughness: 0.8 })); hood.position.set(wx + fe.n[0] * 0.5, H - 6.8, wz + fe.n[1] * 0.5); hood.rotation.set(0, ry, 0); hood.rotateX(0.35); root.add(hood);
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
    const walk = new G(), WK = col('#cfcac0'), BR = col('#94483a');
    // a concrete walk with a red brick band down each edge (the square's walks all have them)
    const flat = (x0: number, z0: number, x1: number, z1: number, o0: number, o1: number, y: number, k: THREE.Color) => {
      const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
      walk.quad([x0 + nx * o0, y, z0 + nz * o0], [x1 + nx * o0, y, z1 + nz * o0], [x1 + nx * o1, y, z1 + nz * o1], [x0 + nx * o1, y, z0 + nz * o1], [0, 0], [l / 3, 0], [l / 3, 1], [0, 1], [0, 1, 0], k);
    };
    const strip = (x0: number, z0: number, x1: number, z1: number, w: number) => {
      flat(x0, z0, x1, z1, -w / 2, w / 2, 0.03, WK);
      flat(x0, z0, x1, z1, w / 2, w / 2 + 0.45, 0.032, BR); flat(x0, z0, x1, z1, -w / 2 - 0.45, -w / 2, 0.032, BR);
    };
    // a flat ring (a brick band, a bed edge) on the ground
    const annulus = (g: G, x: number, z: number, r0: number, r1: number, y: number, k: THREE.Color, seg = 32) => {
      for (let i = 0; i < seg; i++) { const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1); g.quad([x + c0 * r0, y, z + s0 * r0], [x + c1 * r0, y, z + s1 * r0], [x + c1 * r1, y, z + s1 * r1], [x + c0 * r1, y, z + s0 * r1], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], k); }
    };
    const disc = (g: G, x: number, z: number, r: number, y: number, k: THREE.Color, seg = 16, down = false) => {
      for (let i = 0; i < seg; i++) { const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2; g.tri([x, y, z], [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], [0, 0], [1, 0], [0, 1], [0, down ? -1 : 1, 0], k); }
    };
    // walks from the fountain to the four corners and the middles of the four sides
    const m = p.length / 2;
    // the four corners: the outline points farthest out in four directions around the middle
    const corners: P2[] = [];
    for (const [ax, az] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { let bi2 = 0, bv = -Infinity; for (let i = 0; i < m; i++) { const v = (p[i * 2] - cx0) * ax + (p[i * 2 + 1] - cz0) * az; if (v > bv) { bv = v; bi2 = i; } } corners.push([p[bi2 * 2], p[bi2 * 2 + 1]]); }
    // middles of the sides: the corners sorted around the centre, then each neighbour pair
    const ring = [...corners].sort((a, b) => Math.atan2(a[1] - cz0, a[0] - cx0) - Math.atan2(b[1] - cz0, b[0] - cx0));
    const mids: P2[] = ring.map((a, i) => { const b = ring[(i + 1) % 4]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; });
    const ends: P2[] = [...corners, ...mids]; // where the eight walks from the fountain come out
    const PR = 9; // the fountain plaza
    for (const [x, z] of ends) { const d = Math.hypot(x - fx, z - fz); strip(fx + (x - fx) * (PR - 0.5) / d, fz + (z - fz) * (PR - 0.5) / d, x, z, 2.8); }
    for (let i = 0; i < 4; i++) { const a = ring[i], b = ring[(i + 1) % 4]; strip(a[0], a[1], b[0], b[1], 2.4); }
    // the round plaza: concrete, a brick ring at the edge and another one out from the fountain fence
    disc(walk, fx, fz, PR, 0.035, WK, 32);
    annulus(walk, fx, fz, PR, PR + 0.7, 0.037, BR, 40); annulus(walk, fx, fz, 6.6, 7.2, 0.037, BR, 40);
    const wm = walk.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); wm.castShadow = false; root.add(wm);

    const IRON = col('#26292b'), STONE = col('#bdb5a6');
    const night2: THREE.MeshStandardMaterial[] = [];
    // black iron: a fence of spiked pickets on a curve or a line
    const pickets = (pts: P2[], h: number, gap = 0.16, y0 = 0) => {
      for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i], [ex, ez] = pts[i + 1], l = Math.hypot(ex - ax, ez - az), nn = Math.max(1, Math.round(l / gap));
        const nrm: P2 = [-(ez - az) / (l || 1), (ex - ax) / (l || 1)];
        Mt.wall([ax, az], [ex, ez], y0 + h - 0.12, y0 + h - 0.06, nrm, 0, 1, 0, 1, IRON); Mt.wall([ax, az], [ex, ez], y0 + h - 0.12, y0 + h - 0.06, [-nrm[0], -nrm[1]], 0, 1, 0, 1, IRON);
        Mt.wall([ax, az], [ex, ez], y0 + 0.12, y0 + 0.18, nrm, 0, 1, 0, 1, IRON); Mt.wall([ax, az], [ex, ez], y0 + 0.12, y0 + 0.18, [-nrm[0], -nrm[1]], 0, 1, 0, 1, IRON);
        for (let k = 0; k < nn; k++) { const t = (k + 0.5) / nn; Mt.cyl(ax + (ex - ax) * t, y0, az + (ez - az) * t, 0.018, 0.012, h + 0.12, 3, IRON); }
      }
    };
    // the square's lamps: black fluted posts with a big round globe
    const lamps: P2[] = [];
    const lamp = (x: number, z: number) => {
      Mt.cyl(x, 0, z, 0.26, 0.2, 0.25, 8, IRON); Mt.cyl(x, 0.25, z, 0.2, 0.11, 0.9, 8, IRON); Mt.cyl(x, 1.15, z, 0.09, 0.075, 2.7, 8, IRON);
      Mt.cyl(x, 3.85, z, 0.075, 0.16, 0.2, 8, IRON); lamps.push([x, z]); C.addCircle(x, z, 0.25);
    };
    // a slatted bench facing (nx, nz), and a slatted trash can
    const bench = (x: number, z: number, nx: number, nz: number) => {
      const F = frame(x, z, nx, nz);
      for (let k = 0; k < 4; k++) Mt.box(F, 0, 0.12 - k * 0.13, 0.44, 1.8, 0.04, 0.09, IRON);
      for (let k = 0; k < 4; k++) Mt.box(F, 0, -0.34 - k * 0.012, 0.58 + k * 0.12, 1.8, 0.09, 0.04, IRON);
      for (const a of [-0.85, 0.85]) { Mt.box(F, a, 0, 0, 0.06, 0.44, 0.5, IRON); Mt.box(F, a, -0.1, 0.62, 0.06, 0.05, 0.42, IRON); }
      C.addCircle(x, z, 0.5);
    };
    const can = (x: number, z: number) => { Mt.cyl(x, 0, z, 0.3, 0.33, 0.95, 10, IRON); disc(Mt, x, z, 0.33, 0.95, col('#141618'), 10); C.addCircle(x, z, 0.35); };
    // along each walk from the plaza: a lamp every ~14 m on alternating sides, benches between them
    const R2 = rng(1866);
    ends.forEach(([x, z], wi) => {
      const dx = x - fx, dz = z - fz, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, nx = -uz, nz = ux;
      for (let t = PR + 6, k = 0; t < l - 4; t += 14, k++) {
        const sd = (k + wi) % 2 ? 1 : -1;
        lamp(fx + ux * t + nx * sd * 2.1, fz + uz * t + nz * sd * 2.1);
        const tb = t + 6; if (tb > l - 5) continue;
        const bs = -sd;
        bench(fx + ux * tb + nx * bs * 2.2, fz + uz * tb + nz * bs * 2.2, -nx * bs, -nz * bs);
        if (R2() < 0.5) can(fx + ux * (tb + 1.6) + nx * bs * 2.0, fz + uz * (tb + 1.6) + nz * bs * 2.0);
      }
    });
    // round the plaza: lamps between the walks and benches facing the fountain
    const wAng = ends.map(([x, z]) => Math.atan2(z - fz, x - fx)).sort((a, b) => a - b);
    wAng.forEach((a, i) => {
      const b = i + 1 < wAng.length ? wAng[i + 1] : wAng[0] + Math.PI * 2, mA = (a + b) / 2;
      lamp(fx + Math.cos(mA) * (PR + 0.2), fz + Math.sin(mA) * (PR + 0.2));
      for (const o of [-0.16, 0.16]) bench(fx + Math.cos(mA + o) * (PR - 1.0), fz + Math.sin(mA + o) * (PR - 1.0), -Math.cos(mA + o), -Math.sin(mA + o));
    });
    // flower beds at the four corners: a dry-stacked stone edge, red coleus and silver dusty miller, a lamp in the middle
    const beds: P2[] = [];
    const bedG = new G();
    for (const [x, z] of corners) {
      const dx = cx0 - x, dz = cz0 - z, l = Math.hypot(dx, dz), bx = x + dx / l * 6.5, bz = z + dz / l * 6.5, r = 2.4;
      beds.push([bx, bz]);
      for (let k = 0; k < 18; k++) { const a0 = (k / 18) * Math.PI * 2, a1 = ((k + 1) / 18) * Math.PI * 2, p0: P2 = [bx + Math.cos(a0) * r, bz + Math.sin(a0) * r], p1: P2 = [bx + Math.cos(a1) * r, bz + Math.sin(a1) * r]; P.wall(p0, p1, 0, 0.42, [Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2)], 0, 1, 0, 1, k % 2 ? col('#b4ada2') : col('#a69f94')); }
      annulus(P, bx, bz, r - 0.25, r, 0.42, col('#c4beb2'), 18);
      disc(bedG, bx, bz, r - 0.2, 0.36, col('#3a2a20'), 18);
      for (let k = 0; k < 70; k++) { const a = R2() * Math.PI * 2, rr = Math.sqrt(R2()) * (r - 0.4), px = bx + Math.cos(a) * rr, pz = bz + Math.sin(a) * rr; const silver = rr > r - 0.9 && R2() < 0.7; bedG.box(frame(px, pz, 1, 0), 0, 0, 0.36, 0.32, 0.22 + R2() * 0.12, 0.32, silver ? col('#c8d0cc') : R2() < 0.5 ? col('#c8402e') : col('#d86040')); }
      lamp(bx, bz); C.addCircle(bx, bz, r);
    }
    root.add(bedG.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), false));

    // the fountain (Hebe, cast iron, 1876): an eight-sided stone basin inside a spiked iron fence, a pedestal ringed
    // with cherubs, two scalloped bowls, the figure on top holding her cup up
    {
      const BR0 = 4.6, IRONF = col('#4a524e');
      for (let k = 0; k < 8; k++) { const a0 = (k / 8) * Math.PI * 2 + Math.PI / 8, a1 = ((k + 1) / 8) * Math.PI * 2 + Math.PI / 8, am = (a0 + a1) / 2; const o: P2 = [Math.cos(am), Math.sin(am)];
        const p0: P2 = [fx + Math.cos(a0) * BR0, fz + Math.sin(a0) * BR0], p1: P2 = [fx + Math.cos(a1) * BR0, fz + Math.sin(a1) * BR0], q0: P2 = [fx + Math.cos(a0) * (BR0 - 0.45), fz + Math.sin(a0) * (BR0 - 0.45)], q1: P2 = [fx + Math.cos(a1) * (BR0 - 0.45), fz + Math.sin(a1) * (BR0 - 0.45)];
        P.wall(p0, p1, 0, 0.75, o, 0, 1, 0, 1, STONE); P.wall(q0, q1, 0.2, 0.75, [-o[0], -o[1]], 0, 1, 0, 1, col('#a39b8c'));
        P.quad([p0[0], 0.75, p0[1]], [p1[0], 0.75, p1[1]], [q1[0], 0.75, q1[1]], [q0[0], 0.75, q0[1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#cfc8ba'));
        // an urn on every other corner of the basin, like the one by the fence
        if (k % 2 === 0) { const ux = fx + Math.cos(a0) * (BR0 - 0.2), uz = fz + Math.sin(a0) * (BR0 - 0.2); P.cyl(ux, 0.75, uz, 0.22, 0.3, 0.35, 8, STONE); P.cyl(ux, 1.1, uz, 0.3, 0.18, 0.45, 8, STONE); disc(P, ux, uz, 0.18, 1.55, STONE, 8); }
      }
      const water = new THREE.Mesh(new THREE.CircleGeometry(BR0 - 0.4, 8), new THREE.MeshStandardMaterial({ color: '#56808a', roughness: 0.08, metalness: 0.35 })); water.rotation.set(-Math.PI / 2, 0, Math.PI / 8); water.position.set(fx, 0.45, fz); root.add(water);
      // the iron fence around it, open where the walks come in
      const FR = 6.2, open = (a: number) => wAng.some((w) => Math.abs(Math.atan2(Math.sin(a - w), Math.cos(a - w))) < 0.2);
      let run: P2[] = [];
      for (let k = 0; k <= 96; k++) { const a = (k / 96) * Math.PI * 2; if (open(a)) { if (run.length > 1) pickets(run, 1.05); run = []; continue; } run.push([fx + Math.cos(a) * FR, fz + Math.sin(a) * FR]); }
      if (run.length > 1) pickets(run, 1.05);
      // the iron: pedestal, cherubs, bowls, the figure (lathed, so the bowls get their lip and their scallops)
      const ironM = new THREE.MeshStandardMaterial({ color: '#59625d', roughness: 0.55, metalness: 0.45, side: THREE.DoubleSide });
      const lathe = (pts: number[][], y: number, seg = 24) => { const me = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg), ironM); me.position.set(fx, y, fz); me.castShadow = shadow; root.add(me); return me; };
      lathe([[0, 0], [1.25, 0], [1.25, 0.25], [1.0, 0.35], [0.95, 1.5], [1.15, 1.6], [0.7, 1.75], [0.45, 2.0], [0.42, 2.6], [0, 2.6]], 0.2, 8); // the pedestal
      lathe([[0.4, 0], [0.9, 0.15], [2.2, 0.45], [3.0, 0.85], [3.15, 1.0], [3.05, 1.05], [2.2, 0.7], [0.9, 0.5], [0, 0.5]], 2.6); // the big bowl
      lathe([[0, 0], [0.38, 0], [0.32, 0.6], [0.25, 1.4], [0.42, 1.55], [0, 1.55]], 3.1, 10); // its column
      lathe([[0.25, 0], [0.7, 0.1], [1.45, 0.35], [1.6, 0.5], [1.5, 0.52], [0.7, 0.35], [0, 0.32]], 4.6); // the top bowl
      lathe([[0, 0], [0.32, 0], [0.26, 0.25], [0, 0.3]], 5.1, 8); // her base
      // Hebe: a robed figure, one arm up with the cup
      lathe([[0, 0], [0.3, 0], [0.26, 0.6], [0.2, 1.05], [0.24, 1.3], [0.12, 1.45], [0, 1.45]], 5.4, 10);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), ironM); head.position.set(fx, 7.0, fz); root.add(head);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 6), ironM); arm.position.set(fx + 0.18, 7.1, fz); arm.rotation.z = -0.25; root.add(arm);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.05, 0.12, 8), ironM); cup.position.set(fx + 0.27, 7.5, fz); root.add(cup);
      // the cherubs round the pedestal, and the little ones on the big bowl
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        for (const [rr, y0, sc] of [[1.25, 0.45, 1], [0.85, 3.4, 0.65]] as const) {
          const x = fx + Math.cos(a) * rr, z = fz + Math.sin(a) * rr;
          const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17 * sc, 0.22 * sc, 0.75 * sc, 8), ironM); body.position.set(x, y0 + 0.4 * sc, z); body.rotation.z = 0.15 * Math.cos(a); root.add(body);
          const hd = new THREE.Mesh(new THREE.SphereGeometry(0.15 * sc, 8, 6), ironM); hd.position.set(x, y0 + 0.9 * sc, z); root.add(hd);
        }
        // the scroll feet between them
        const sx = fx + Math.cos(a + Math.PI / 4) * 1.2, sz = fz + Math.sin(a + Math.PI / 4) * 1.2;
        const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.1, 6, 10, Math.PI * 1.4), ironM); scroll.position.set(sx, 0.55, sz); scroll.rotation.y = -(a + Math.PI / 4); root.add(scroll);
      }
      void IRONF;
      C.addCircle(fx, fz, BR0 + 0.2);
    }

    // the gazebo: a raised base with steps toward the fountain, eight round white columns, a black iron rail,
    // a red standing-seam octagonal roof over a white frieze (it stands on its own outline in the map)
    const gzi = D.buildings.findIndex((b, i) => { if (b.p.length !== 16) return false; const [x, z] = cents[i]; return inside(p, x, z); });
    if (gzi >= 0 && !exclude.has(gzi)) {
      skip.add(gzi);
      const [gx, gz] = cents[gzi], r = 5.0, BH = 1.1, CH = 3.2, red = col('#b8483c'), seam = col('#8e3a30'), wh = col('#f0eee6'), base = col('#d8d4cc');
      const ang = (k: number) => (k / 8) * Math.PI * 2 + Math.PI / 8;
      const at2 = (a: number, rr: number, y: number) => [gx + Math.cos(a) * rr, y, gz + Math.sin(a) * rr];
      const fa = Math.atan2(fz - gz, fx - gx); // the steps face the fountain
      let stepSide = 0, bd2 = Infinity; for (let k = 0; k < 8; k++) { const am = (ang(k) + ang(k + 1)) / 2, d = Math.abs(Math.atan2(Math.sin(am - fa), Math.cos(am - fa))); if (d < bd2) { bd2 = d; stepSide = k; } }
      for (let k = 0; k < 8; k++) {
        const a = ang(k), a2 = ang(k + 1), am = (a + a2) / 2, o: P2 = [Math.cos(am), Math.sin(am)];
        const b0 = at2(a, r + 0.5, 0), b1 = at2(a2, r + 0.5, 0);
        P.wall([b0[0], b0[2]], [b1[0], b1[2]], 0, BH, o, 0, 1, 0, 1, base);
        P.tri([gx, BH, gz], at2(a, r + 0.5, BH), at2(a2, r + 0.5, BH), [0, 0], [1, 0], [0, 1], [0, 1, 0], col('#c9c4ba'));
        // a column at every corner: plinth, shaft, capital
        const [x, , z] = at2(a, r, 0);
        P.cyl(x, BH, z, 0.36, 0.36, 0.3, 8, wh); disc(P, x, z, 0.36, BH + 0.3, wh, 8);
        P.cyl(x, BH + 0.3, z, 0.27, 0.23, CH - 0.55, 12, wh); P.cyl(x, BH + CH - 0.25, z, 0.23, 0.34, 0.25, 8, wh);
        // the black rail between the columns, open over the steps
        if (k !== stepSide) { const c0 = at2(a, r, 0), c1 = at2(a2, r, 0); const t0 = 0.08, q0: P2 = [c0[0] + (c1[0] - c0[0]) * t0, c0[2] + (c1[2] - c0[2]) * t0], q1: P2 = [c0[0] + (c1[0] - c0[0]) * (1 - t0), c0[2] + (c1[2] - c0[2]) * (1 - t0)];
          pickets([q0, q1], 1.0, 0.13, BH);
        }
        // the steps: four treads out from the open side, with an iron handrail each side
        if (k === stepSide) {
          const F = frame(gx + o[0] * (r + 0.5), gz + o[1] * (r + 0.5), o[0], o[1]), sw = Math.hypot(b1[0] - b0[0], b1[2] - b0[2]) * 0.8;
          for (let st = 0; st < 4; st++) P.box(F, 0, 0.18 + st * 0.36, 0, sw, BH - st * (BH / 4), 0.36, base);
          for (const sd of [-1, 1]) { const ra = W(F, sd * sw / 2, 0), rb = W(F, sd * sw / 2, 1.6); for (let t = 0; t <= 1; t += 0.25) Mt.cyl(ra[0] + (rb[0] - ra[0]) * t, BH * (1 - t), ra[1] + (rb[1] - ra[1]) * t, 0.025, 0.025, 0.95, 4, IRON); Mt.quad([ra[0], BH + 0.95, ra[1]], [rb[0], 0.95, rb[1]], [rb[0], 0.9, rb[1]], [ra[0], BH + 0.9, ra[1]], [0, 0], [1, 0], [1, 1], [0, 1], [o[1] * sd, 0, -o[0] * sd], IRON); }
        }
        // the frieze and the roof: a white band, the eave out past the columns, red panels with dark seams
        const ER = r + 0.95, y0 = BH + CH, e0 = at2(a, ER, y0), e1 = at2(a2, ER, y0);
        P.quad(at2(a, ER, y0 - 0.55), at2(a2, ER, y0 - 0.55), e1, e0, [0, 0], [1, 0], [1, 1], [0, 1], [o[0], 0, o[1]], wh);
        P.quad(at2(a, ER, y0 - 0.55), at2(a2, ER, y0 - 0.55), at2(a2, r - 0.3, y0 - 0.55), at2(a, r - 0.3, y0 - 0.55), [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], wh);
        const top = [gx, y0 + 3.0, gz];
        P.tri(e0, e1, top, [0, 0], [1, 0], [0.5, 1], [o[0], 0.9, o[1]], red);
        P.tri(e0, e1, [gx, y0 - 0.05, gz], [0, 0], [1, 0], [0.5, 1], [0, -1, 0], wh);
        for (let sm = 1; sm < 6; sm++) { const t = sm / 6, sx = e0[0] + (e1[0] - e0[0]) * t, sz = e0[2] + (e1[2] - e0[2]) * t; const d0 = [sx + o[0] * 0.03, y0 + 0.02, sz + o[1] * 0.03], d1 = [gx + (sx - gx) * 0.05 + o[0] * 0.03, y0 + 2.86, gz + (sz - gz) * 0.05 + o[1] * 0.03]; P.quad(d0, [d0[0] + 0.05 * Math.cos(am + Math.PI / 2), d0[1], d0[2] + 0.05 * Math.sin(am + Math.PI / 2)], [d1[0] + 0.03 * Math.cos(am + Math.PI / 2), d1[1], d1[2] + 0.03 * Math.sin(am + Math.PI / 2)], d1, [0, 0], [1, 0], [1, 1], [0, 1], [o[0], 0.9, o[1]], seam); }
      }
      Mt.cyl(gx, BH + CH + 2.95, gz, 0.14, 0.02, 1.0, 6, col('#3a3c3c'));
      // shrubs round the base
      const shrub = new THREE.MeshStandardMaterial({ color: '#3f6a2c', roughness: 0.9 });
      for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a - (ang(stepSide) + Math.PI / 8)), Math.cos(a - (ang(stepSide) + Math.PI / 8)))) < 0.5) continue; const sh = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 6), shrub); sh.scale.y = 0.7; sh.position.set(gx + Math.cos(a) * (r + 1.3), 0.45, gz + Math.sin(a) * (r + 1.3)); root.add(sh); }
      C.addCircle(gx, gz, r + 0.6);
    }

    // the A-frame: a black perforated-steel sculpture you can walk under, out on the lawn by the gazebo walk
    const aDir = gzi >= 0 ? Math.atan2(cents[gzi][1] - fz, cents[gzi][0] - fx) : 0;
    let aBest = wAng[0], aD = Infinity; for (const w of wAng) { const d = Math.abs(Math.atan2(Math.sin(w - aDir), Math.cos(w - aDir))); if (d < aD) { aD = d; aBest = w; } }
    const aA = aBest + (Math.atan2(Math.sin(aDir - aBest), Math.cos(aDir - aBest)) > 0 ? -1 : 1) * 0.42, ax0 = fx + Math.cos(aA) * 17, az0 = fz + Math.sin(aA) * 17;
    {
      const [c, x] = canvas(256, 256); x.clearRect(0, 0, 256, 256); x.fillStyle = '#1c1e20';
      x.fillRect(0, 0, 256, 256); x.globalCompositeOperation = 'destination-out';
      const Rr = rng(77); for (let i = 0; i < 260; i++) { const px = Rr() * 256, py = Rr() * 256, rr = 2 + Rr() * 5; x.beginPath(); x.arc(px, py, rr, 0, Math.PI * 2); x.fill(); }
      x.globalCompositeOperation = 'source-over'; x.strokeStyle = '#1c1e20'; x.lineWidth = 14; x.strokeRect(0, 0, 256, 256); x.beginPath(); x.moveTo(0, 128); x.lineTo(256, 128); x.stroke();
      const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
      const am = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.5 });
      const g = new G(), F = frame(ax0, az0, Math.cos(aA), Math.sin(aA)), Hh = 4.4, Wd2 = 2.6, L2 = 4.2;
      for (const sd of [-1, 1]) {
        const b0 = W(F, -L2 / 2, sd * Wd2), b1 = W(F, L2 / 2, sd * Wd2), t0 = W(F, -L2 / 2, 0), t1 = W(F, L2 / 2, 0);
        g.quad([b0[0], 0, b0[1]], [b1[0], 0, b1[1]], [t1[0], Hh, t1[1]], [t0[0], Hh, t0[1]], [0, 0], [2, 0], [2, 2], [0, 2], [F.nx * sd, 0.5, F.nz * sd]);
      }
      // the triangular ends are solid frames with a cut-out triangle
      for (const e of [-L2 / 2, L2 / 2]) { for (const sd of [-1, 1]) { const b0 = W(F, e, sd * Wd2), b1 = W(F, e, sd * (Wd2 - 0.5)), t0 = W(F, e, 0); g.quad([b0[0], 0, b0[1]], [b1[0], 0, b1[1]], [t0[0], Hh - 0.7, t0[1]], [t0[0], Hh, t0[1]], [0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1], [F.ux * Math.sign(e), 0, F.uz * Math.sign(e)]); } }
      const me = g.build(am, shadow); root.add(me);
      for (const sd of [-1, 1]) for (const e of [-L2 / 2, L2 / 2]) { const q = W(F, e, sd * Wd2); C.addCircle(q[0], q[1], 0.3); }
      // its concrete pad
      const pad = new G(), q = [W(F, -L2 / 2 - 0.6, -Wd2 - 0.6), W(F, L2 / 2 + 0.6, -Wd2 - 0.6), W(F, L2 / 2 + 0.6, Wd2 + 0.6), W(F, -L2 / 2 - 0.6, Wd2 + 0.6)];
      pad.quad([q[0][0], 0.04, q[0][1]], [q[1][0], 0.04, q[1][1]], [q[2][0], 0.04, q[2][1]], [q[3][0], 0.04, q[3][1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#bfbab0'));
      root.add(pad.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), false));
    }
    // the globes, all of them in one instanced mesh that glows at night
    {
      const gm = new THREE.MeshStandardMaterial({ color: '#f2f0e0', emissive: '#ffe8b0', emissiveIntensity: 0, roughness: 0.3, transparent: true, opacity: 0.92 });
      night2.push(gm);
      const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 12, 10), gm, lamps.length), M4 = new THREE.Matrix4();
      lamps.forEach(([x, z], i) => { M4.makeScale(1, 1.25, 1).setPosition(x, 4.42, z); im.setMatrixAt(i, M4); });
      root.add(im);
      for (const mt of night2) night.push([mt, 1.4]);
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
      if (Math.hypot(px - ax0, pz - az0) < 5.5 || beds.some(([bx, bz]) => Math.hypot(px - bx, pz - bz) < 4)) continue;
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
