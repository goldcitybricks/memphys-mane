// Orange Mound the way it really looks, from Jack's reference photos (29 Nov 2026). Everything is modeled and
// painted in our own style; no photo pixels are used.
//
//  - the rust-steel "WELCOME TO HISTORIC ORANGE MOUND, EST 1890" sign with its two steel trees on a curved brick
//    planter, on the northeast corner of Park Ave & Airways Blvd
//  - Melrose High School's stadium at 2619 Park Ave: turf with gold end zones, maroon-and-aluminum bleachers on both
//    sidelines, a press box, light towers, yellow goalposts, the chain-link fence on Park, the old brick school behind
//  - the Orange Mound Community Center (2590 Park Ave) across Park: red brick, white trim, a green standing-seam
//    roof, and the brick-columned porte-cochère with its arched dormer
//  - the houses that face Park Ave: red, brown and tan brick bungalows and ranches with porches (white or black iron
//    columns), two-story frame foursquares over brick porches, chain-link fences and boxwood hedges
//
// Each place is found in the OpenStreetMap data (by the spot it stands on, or the street it faces), so the models sit
// on the real outlines. Buildings remodeled here are listed in `skip`, and the plain city builder leaves them alone.
import * as THREE from 'three';
import { lean } from './lean';
import { Mesher } from './geo';
import { inLanes } from './lanes';
import { makeTreeKit } from './trees';
import type { Colliders } from './collide';
import type { RealData } from './real';
import type { Assets } from './assets';

// ---------- small helpers
export type P2 = [number, number];
export function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
export const col = (h: string) => new THREE.Color(h);
const WHITE = col('#ffffff');

export function nearestOn(lines: number[][], x: number, z: number) {
  let best = { d: Infinity, x: 0, z: 0 };
  for (const p of lines) for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    const qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(x - qx, z - qz);
    if (d < best.d) best = { d, x: qx, z: qz };
  }
  return best;
}
export const centroid = (p: number[]): P2 => { let x = 0, z = 0; const n = p.length / 2; for (let k = 0; k < p.length; k += 2) { x += p[k]; z += p[k + 1]; } return [x / n, z / n]; };
export const signedArea = (p: number[]) => { let s = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1]; return s / 2; };
export function inside(p: number[], x: number, z: number) {
  let c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < p[j] + ((z - p[j + 1]) * (p[i] - p[j])) / (p[i + 1] - p[j + 1])) c = !c;
  return c;
}
// the smallest rectangle around an outline: centre, the two sizes and the angle of the first side
export function orientedRect(p: number[]) {
  let best = { area: Infinity, cx: 0, cz: 0, w: 0, d: 0, yaw: 0 };
  const n = p.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ang = Math.atan2(p[j * 2 + 1] - p[i * 2 + 1], p[j * 2] - p[i * 2]), c = Math.cos(ang), s = Math.sin(ang);
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let k = 0; k < n; k++) { const a = p[k * 2] * c + p[k * 2 + 1] * s, b = -p[k * 2] * s + p[k * 2 + 1] * c; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const area = (a1 - a0) * (b1 - b0);
    if (area < best.area) { const am = (a0 + a1) / 2, bm = (b0 + b1) / 2; best = { area, cx: am * c - bm * s, cz: am * s + bm * c, w: a1 - a0, d: b1 - b0, yaw: ang }; }
  }
  return best;
}

// a local frame on the ground: a runs along u, b runs along n (n is "out", toward the street)
export interface Fr { ox: number; oz: number; ux: number; uz: number; nx: number; nz: number }
export const frame = (ox: number, oz: number, nx: number, nz: number): Fr => ({ ox, oz, nx, nz, ux: -nz, uz: nx });
export const W = (F: Fr, a: number, b: number): P2 => [F.ox + F.ux * a + F.nx * b, F.oz + F.uz * a + F.nz * b];
export const Wd = (F: Fr, a: number, b: number): P2 => [F.ux * a + F.nx * b, F.uz * a + F.nz * b]; // a direction

// ---------- a mesh builder: world-space triangles, each turned to face along the hint we give
export class G {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = [];
  tri(a: number[], b: number[], c: number[], ua: number[], ub: number[], uc: number[], hint: number[], k: THREE.Color = WHITE) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; nx = -nx; ny = -ny; nz = -nz; }
    for (const [p, u] of [[a, ua], [b, ub], [c, uc]]) { this.pos.push(p[0], p[1], p[2]); this.nor.push(nx, ny, nz); this.uv.push(u[0], u[1]); this.col.push(k.r, k.g, k.b); }
  }
  quad(a: number[], b: number[], c: number[], d: number[], ua: number[], ub: number[], uc: number[], ud: number[], hint: number[], k: THREE.Color = WHITE) {
    this.tri(a, b, c, ua, ub, uc, hint, k); this.tri(a, c, d, ua, uc, ud, hint, k);
  }
  // an upright quad from p0 to p1 (world x,z), y0..y1, facing along hint; uvs given as a rect
  wall(p0: P2, p1: P2, y0: number, y1: number, hint: P2, u0: number, u1: number, v0: number, v1: number, k: THREE.Color = WHITE) {
    this.quad([p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]], [u0, v0], [u1, v0], [u1, v1], [u0, v1], [hint[0], 0, hint[1]], k);
  }
  // a box in a frame: centre (a, b), w along u, d along n, from y to y + h; world-scaled uvs (s meters a repeat)
  box(F: Fr, a: number, b: number, y: number, w: number, h: number, d: number, k: THREE.Color = WHITE, s = 1, bottom = false) {
    const c = [W(F, a - w / 2, b - d / 2), W(F, a + w / 2, b - d / 2), W(F, a + w / 2, b + d / 2), W(F, a - w / 2, b + d / 2)];
    const ns: P2[] = [Wd(F, 0, -1), Wd(F, 1, 0), Wd(F, 0, 1), Wd(F, -1, 0)], ls = [w, d, w, d];
    for (let e = 0; e < 4; e++) this.wall(c[e], c[(e + 1) % 4], y, y + h, ns[e], 0, ls[e] / s, y / s, (y + h) / s, k);
    const t = c.map((p) => [p[0], y + h, p[1]]);
    this.quad(t[0], t[1], t[2], t[3], [0, 0], [w / s, 0], [w / s, d / s], [0, d / s], [0, 1, 0], k);
    if (bottom) { const q = c.map((p) => [p[0], y, p[1]]); this.quad(q[0], q[1], q[2], q[3], [0, 0], [w / s, 0], [w / s, d / s], [0, d / s], [0, -1, 0], k); }
  }
  // an upright cylinder (posts, poles), optionally tapered
  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, seg: number, k: THREE.Color = WHITE) {
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2, am = (a0 + a1) / 2;
      this.quad([x + Math.cos(a0) * r0, y, z + Math.sin(a0) * r0], [x + Math.cos(a1) * r0, y, z + Math.sin(a1) * r0], [x + Math.cos(a1) * r1, y + h, z + Math.sin(a1) * r1], [x + Math.cos(a0) * r1, y + h, z + Math.sin(a0) * r1],
        [i / seg, 0], [(i + 1) / seg, 0], [(i + 1) / seg, h], [i / seg, h], [Math.cos(am), 0, Math.sin(am)], k);
    }
  }
  // a hip roof over a rectangle in a frame, cut flat at `cap` above the walls (so big footprints stay low)
  hip(F: Fr, a0: number, a1: number, b0: number, b1: number, y: number, slope: number, cap: number, o: number, k: THREE.Color = WHITE, s = 2, fascia?: G, fk?: THREE.Color) {
    a0 -= o; a1 += o; b0 -= o; b1 += o;
    const ye = y - o * slope, hs = Math.min(a1 - a0, b1 - b0) / 2, t = Math.min(hs, (cap + o * slope) / slope), yt = ye + t * slope;
    const E = [W(F, a0, b0), W(F, a1, b0), W(F, a1, b1), W(F, a0, b1)], T = [W(F, a0 + t, b0 + t), W(F, a1 - t, b0 + t), W(F, a1 - t, b1 - t), W(F, a0 + t, b1 - t)];
    const outs: P2[] = [Wd(F, 0, -1), Wd(F, 1, 0), Wd(F, 0, 1), Wd(F, -1, 0)], lens = [a1 - a0, b1 - b0, a1 - a0, b1 - b0], sl = Math.hypot(t, t * slope);
    for (let e = 0; e < 4; e++) {
      const f = (e + 1) % 4, n = outs[e], hint = [n[0] * slope, 1, n[1] * slope], L = lens[e];
      this.quad([E[e][0], ye, E[e][1]], [E[f][0], ye, E[f][1]], [T[f][0], yt, T[f][1]], [T[e][0], yt, T[e][1]], [0, 0], [L / s, 0], [(L - t) / s, sl / s], [t / s, sl / s], hint, k);
      fascia?.wall(E[e], E[f], ye - 0.22, ye, n, 0, L, 0, 0.2, fk ?? WHITE);
    }
    if (t < hs - 0.01) this.quad([T[0][0], yt, T[0][1]], [T[1][0], yt, T[1][1]], [T[2][0], yt, T[2][1]], [T[3][0], yt, T[3][1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], k);
    return yt;
  }
  // a gable roof; `ridgeN` runs the ridge front to back (the gable end faces the street). Returns the gable triangles
  // (in world space) for the caller to fill with siding.
  gable(F: Fr, a0: number, a1: number, b0: number, b1: number, y: number, rise: number, o: number, ridgeN: boolean, k: THREE.Color = WHITE, s = 2) {
    const ends: { v: number[][]; n: number[] }[] = [];
    if (ridgeN) {
      const am = (a0 + a1) / 2, half = (a1 - a0) / 2, sl = Math.hypot(half + o, rise + (o * rise) / half);
      const ye = y - (o * rise) / half;
      for (const sd of [-1, 1]) {
        const e0 = W(F, am + sd * (half + o), b0 - o), e1 = W(F, am + sd * (half + o), b1 + o), r0 = W(F, am, b0 - o), r1 = W(F, am, b1 + o), n = Wd(F, sd, 0);
        this.quad([e0[0], ye, e0[1]], [e1[0], ye, e1[1]], [r1[0], y + rise, r1[1]], [r0[0], y + rise, r0[1]], [0, 0], [(b1 - b0 + 2 * o) / s, 0], [(b1 - b0 + 2 * o) / s, sl / s], [0, sl / s], [n[0] * rise, half, n[1] * rise], k);
      }
      for (const bb of [b0, b1]) { const l = W(F, a0, bb), r = W(F, a1, bb), m = W(F, am, bb), n = Wd(F, 0, bb === b0 ? -1 : 1); ends.push({ v: [[l[0], y, l[1]], [r[0], y, r[1]], [m[0], y + rise, m[1]]], n: [n[0], 0, n[1]] }); }
    } else {
      const bm = (b0 + b1) / 2, half = (b1 - b0) / 2, sl = Math.hypot(half + o, rise + (o * rise) / half);
      const ye = y - (o * rise) / half;
      for (const sd of [-1, 1]) {
        const e0 = W(F, a0 - o, bm + sd * (half + o)), e1 = W(F, a1 + o, bm + sd * (half + o)), r0 = W(F, a0 - o, bm), r1 = W(F, a1 + o, bm), n = Wd(F, 0, sd);
        this.quad([e0[0], ye, e0[1]], [e1[0], ye, e1[1]], [r1[0], y + rise, r1[1]], [r0[0], y + rise, r0[1]], [0, 0], [(a1 - a0 + 2 * o) / s, 0], [(a1 - a0 + 2 * o) / s, sl / s], [0, sl / s], [n[0] * rise, half, n[1] * rise], k);
      }
      for (const aa of [a0, a1]) { const l = W(F, aa, b0), r = W(F, aa, b1), m = W(F, aa, bm), n = Wd(F, aa === a0 ? -1 : 1, 0); ends.push({ v: [[l[0], y, l[1]], [r[0], y, r[1]], [m[0], y + rise, m[1]]], n: [n[0], 0, n[1]] }); }
    }
    return ends;
  }
  get empty() { return this.pos.length === 0; }
  build(m: THREE.Material, cast = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere(); lean(g);
    const me = new THREE.Mesh(g, m); me.castShadow = cast; me.receiveShadow = true; me.matrixAutoUpdate = false; me.updateMatrix();
    return me;
  }
}

// ---------- painted textures
// Phones paint at half size (setPaintScale): the landmarks' painted walls and signs are drawn in the same units, the
// canvas just holds a quarter of the pixels, and so does the GPU. full: keep every pixel (the shared sign atlas)
let paintScale = 1;
export const setPaintScale = (k: number) => { paintScale = k; };
export function canvas(w: number, h: number, full = false) {
  const k = full ? 1 : paintScale, c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext('2d')!; if (k !== 1) g.scale(c.width / w, c.height / h);
  return [c, g] as const;
}
export function tex(c: HTMLCanvasElement, repeat = false, aniso = 8) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// brick from the brick photo, recolored: 'red' (warm common brick), 'tan' (the buff brick of the bungalows)
export function brickFrom(img: HTMLImageElement | null, kind: 'red' | 'tan') {
  const [c, g] = canvas(512, 512);
  if (img) {
    g.filter = kind === 'tan' ? 'grayscale(1) brightness(1.25) contrast(0.8)' : 'saturate(1.15) brightness(0.95)';
    g.drawImage(img, 0, 0, 512, 512); g.filter = 'none';
    if (kind === 'tan') { g.globalCompositeOperation = 'multiply'; g.fillStyle = '#f0d89a'; g.fillRect(0, 0, 512, 512); g.globalCompositeOperation = 'source-over'; }
    else { g.globalCompositeOperation = 'multiply'; g.fillStyle = '#f4b8a0'; g.fillRect(0, 0, 512, 512); g.globalCompositeOperation = 'source-over'; }
  } else {
    const R = rng(kind === 'tan' ? 3 : 4);
    g.fillStyle = '#d8d0c4'; g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 21) for (let x = -((y / 21) % 2) * 28; x < 512; x += 56) {
      const v = 0.8 + R() * 0.3; g.fillStyle = kind === 'tan' ? `rgb(${216 * v},${190 * v},${130 * v})` : `rgb(${168 * v},${74 * v},${52 * v})`; g.fillRect(x + 2, y + 2, 52, 17);
    }
  }
  return tex(c, true);
}
export function sidingTex(img: HTMLImageElement | null) {
  const [c, g] = canvas(256, 256);
  if (img) { g.filter = 'grayscale(1) brightness(1.55) contrast(1.4)'; g.drawImage(img, 0, 0, 256, 256); g.filter = 'none'; }
  else { g.fillStyle = '#eeeeea'; g.fillRect(0, 0, 256, 256); }
  g.fillStyle = 'rgba(0,0,0,0.16)'; for (let y = 0; y < 256; y += 16) g.fillRect(0, y + 13, 256, 3); // lap shadows (one board every 1/16 of the tile)
  return tex(c, true);
}
export function shingleTex(img: HTMLImageElement | null) {
  const [c, g] = canvas(256, 256);
  if (img) { g.filter = 'grayscale(1) brightness(1.7) contrast(0.9)'; g.drawImage(img, 0, 0, 256, 256); g.filter = 'none'; }
  else { g.fillStyle = '#909090'; g.fillRect(0, 0, 256, 256); }
  return tex(c, true);
}
// standing-seam metal: pale sage green panels with raised seams (the community center roof)
function seamTex() {
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#7fa294'; g.fillRect(0, 0, 128, 128);
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0.06)'); gr.addColorStop(1, 'rgba(0,0,0,0.06)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 32) { g.fillStyle = '#9cbcae'; g.fillRect(x, 0, 3, 128); g.fillStyle = '#5e7e70'; g.fillRect(x + 3, 0, 2, 128); }
  return tex(c, true);
}
function hedgeTex() {
  const [c, g] = canvas(128, 128); const R = rng(9);
  g.fillStyle = '#3e6a2a'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) { const v = R(); g.fillStyle = v < 0.4 ? '#2c5420' : v < 0.8 ? '#5a8a36' : '#7aa848'; g.beginPath(); g.ellipse(R() * 128, R() * 128, 2 + R() * 3, 1.5 + R() * 2, R() * 3, 0, Math.PI * 2); g.fill(); }
  return tex(c, true);
}
export function chainTex() {
  const [c, g] = canvas(64, 64);
  g.strokeStyle = 'rgba(190,196,200,1)'; g.lineWidth = 2.2;
  for (let k = -64; k < 128; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 64, 64); g.stroke(); g.beginPath(); g.moveTo(k + 64, 0); g.lineTo(k, 64); g.stroke(); }
  const t = tex(c, true); return t;
}

// the window atlas: 4 x 2 cells of 256 px. 0 double-hung, 1 picture window, 2 front door with a black iron storm
// door, 3 gable vent, 4 community center window, 5 community center doors, 6 fan window (half round), 7 iron lace column
const AT = { hung: 0, picture: 1, door: 2, vent: 3, ccWin: 4, ccDoor: 5, fan: 6, lace: 7 } as const;
function atlasUV(i: number) { const u0 = (i % 4) / 4, v1 = 1 - Math.floor(i / 4) * 0.5; return { u0, u1: u0 + 0.25, v0: v1 - 0.5, v1 }; }
function windowAtlas() {
  const [c, g] = canvas(1024, 512), [l, lg] = canvas(1024, 512);
  lg.fillStyle = '#000'; lg.fillRect(0, 0, 1024, 512);
  const cell = (i: number, fn: (g: CanvasRenderingContext2D, lit: CanvasRenderingContext2D) => void) => {
    const x = (i % 4) * 256, y = Math.floor(i / 4) * 256;
    for (const k of [g, lg]) { k.save(); k.translate(x, y); k.beginPath(); k.rect(0, 0, 256, 256); k.clip(); }
    fn(g, lg); g.restore(); lg.restore();
  };
  const glass = (g: CanvasRenderingContext2D, lg: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, curtain = true) => {
    const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#5a6e80'); gr.addColorStop(0.5, '#2e3c4a'); gr.addColorStop(1, '#1e2630');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.moveTo(x, y + h * 0.7); g.lineTo(x + w * 0.5, y); g.lineTo(x + w * 0.8, y); g.lineTo(x, y + h); g.fill();
    if (curtain) { g.fillStyle = 'rgba(236,228,206,0.85)'; g.fillRect(x, y, w * 0.22, h); g.fillRect(x + w * 0.78, y, w * 0.22, h); g.fillStyle = 'rgba(0,0,0,0.12)'; for (let k = 0; k < 4; k++) { g.fillRect(x + w * 0.05 * k + 3, y, 2, h); g.fillRect(x + w * 0.8 + w * 0.05 * k, y, 2, h); } }
    lg.fillStyle = '#ffd890'; lg.fillRect(x, y, w, h); if (curtain) { lg.fillStyle = '#c89850'; lg.fillRect(x, y, w * 0.22, h); lg.fillRect(x + w * 0.78, y, w * 0.22, h); }
  };
  // 0: double-hung, white frame, two sashes
  cell(0, (g, lg) => {
    g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, 256, 256);
    glass(g, lg, 22, 18, 212, 102); glass(g, lg, 22, 134, 212, 104);
    g.fillStyle = '#f2f0ea'; g.fillRect(22, 116, 212, 20); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 246, 256, 10); g.fillRect(16, 12, 4, 230);
  });
  // 1: picture window, three lights
  cell(1, (g, lg) => {
    g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, 256, 256);
    glass(g, lg, 16, 22, 66, 214, false); glass(g, lg, 94, 22, 68, 214); glass(g, lg, 174, 22, 66, 214, false);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 246, 256, 10);
  });
  // 2: front door: white casing, a dark wood door behind a black iron security door
  cell(2, (g, lg) => {
    g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#4a3426'; g.fillRect(28, 14, 200, 242);
    g.fillStyle = '#5a4030'; g.fillRect(56, 40, 60, 80); g.fillRect(140, 40, 60, 80); g.fillRect(56, 140, 60, 90); g.fillRect(140, 140, 60, 90);
    lg.fillStyle = '#704a20'; lg.fillRect(56, 40, 144, 80);
    g.strokeStyle = '#101010'; g.lineWidth = 8; g.strokeRect(34, 20, 188, 232);
    g.lineWidth = 4; for (let x = 58; x < 220; x += 26) { g.beginPath(); g.moveTo(x, 20); g.lineTo(x, 252); g.stroke(); }
    g.beginPath(); g.moveTo(34, 136); g.lineTo(222, 136); g.stroke();
    for (const [cx, cy] of [[128, 80], [128, 196]]) { g.beginPath(); g.ellipse(cx, cy, 44, 30, 0, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(cx, cy, 12, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = '#c8a040'; g.beginPath(); g.arc(196, 140, 6, 0, Math.PI * 2); g.fill();
  });
  // 3: louvered gable vent
  cell(3, (g) => {
    g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, 256, 256);
    for (let y = 26; y < 232; y += 22) { g.fillStyle = '#2a2a2c'; g.fillRect(24, y, 208, 10); g.fillStyle = '#d8d6d0'; g.fillRect(24, y + 10, 208, 12); }
  });
  // 4: community center window: white frame, four lights and a transom
  cell(4, (g, lg) => {
    g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, 256, 256);
    glass(g, lg, 18, 18, 220, 48, false);
    glass(g, lg, 18, 80, 104, 76, false); glass(g, lg, 134, 80, 104, 76, false); glass(g, lg, 18, 168, 104, 70, false); glass(g, lg, 134, 168, 104, 70, false);
  });
  // 5: community center entrance: bronze framed double glass doors under a transom
  cell(5, (g, lg) => {
    g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#3a3026'; g.fillRect(28, 22, 200, 234);
    const lit = (x: number, y: number, w: number, h: number) => { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#9aa8b0'); gr.addColorStop(1, '#58646c'); g.fillStyle = gr; g.fillRect(x, y, w, h); lg.fillStyle = '#ffe8b0'; lg.fillRect(x, y, w, h); };
    lit(38, 30, 180, 40); lit(40, 82, 82, 166); lit(134, 82, 82, 166);
    g.fillStyle = '#c0b090'; g.fillRect(112, 150, 4, 30); g.fillRect(140, 150, 4, 30);
  });
  // 6: fan window: a half round with radiating muntins (the dormer over the porte-cochère)
  cell(6, (g, lg) => {
    g.clearRect(0, 0, 256, 256);
    g.fillStyle = '#e8e6e0'; g.beginPath(); g.moveTo(0, 250); g.arc(128, 250, 128, Math.PI, 0); g.closePath(); g.fill();
    g.save(); g.beginPath(); g.moveTo(14, 250); g.arc(128, 250, 114, Math.PI, 0); g.closePath(); g.clip();
    const gr = g.createLinearGradient(0, 130, 0, 250); gr.addColorStop(0, '#6a8090'); gr.addColorStop(1, '#2a3640'); g.fillStyle = gr; g.fillRect(0, 120, 256, 136);
    g.restore();
    lg.fillStyle = '#ffd890'; lg.beginPath(); lg.moveTo(14, 250); lg.arc(128, 250, 114, Math.PI, 0); lg.closePath(); lg.fill();
    g.strokeStyle = '#f4f2ec'; g.lineWidth = 7;
    for (let k = 1; k < 8; k++) { const a = Math.PI + (k / 8) * Math.PI; g.beginPath(); g.moveTo(128, 250); g.lineTo(128 + Math.cos(a) * 114, 250 + Math.sin(a) * 114); g.stroke(); }
    g.beginPath(); g.arc(128, 250, 40, Math.PI, 0); g.stroke(); g.fillStyle = '#f4f2ec'; g.fillRect(0, 244, 256, 12);
  });
  // 7: an ornamental iron porch column (white; tinted black on the bungalows that have black ones)
  cell(7, (g) => {
    g.clearRect(0, 0, 256, 256);
    g.strokeStyle = '#f4f4f0'; g.lineWidth = 9;
    g.beginPath(); g.moveTo(104, 0); g.lineTo(104, 256); g.moveTo(152, 0); g.lineTo(152, 256); g.stroke();
    g.lineWidth = 5;
    for (let y = 18; y < 256; y += 46) {
      g.beginPath(); g.arc(128, y + 12, 15, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(104, y + 30); g.bezierCurveTo(128, y + 24, 128, y + 48, 152, y + 42); g.stroke();
    }
    // the lacy bracket at the top, out to both sides
    g.lineWidth = 5;
    for (const sd of [-1, 1]) {
      g.beginPath(); g.moveTo(128 + sd * 24, 4); g.quadraticCurveTo(128 + sd * 110, 6, 128 + sd * 124, 4); g.stroke();
      g.beginPath(); g.moveTo(128 + sd * 24, 60); g.quadraticCurveTo(128 + sd * 40, 14, 128 + sd * 124, 6); g.stroke();
      for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(128 + sd * (52 + k * 24), 18 + k * -3, 9 - k * 2, 0, Math.PI * 2); g.stroke(); }
    }
  });
  const map = tex(c), lit = tex(l);
  return { map, lit };
}

// facade tiles for the two big brick buildings (windows painted into the brick, one tile per window bay)
function facadeTile(img: HTMLImageElement | null, o: { wPx: number; hPx: number; bay: number; floors: number; tint: string; win: [number, number, number, number][]; band?: number[]; top?: string; frame?: string; litShare: number; seed: number }) {
  const [c, g] = canvas(o.wPx, o.hPx), [l, lg] = canvas(o.wPx, o.hPx);
  lg.fillStyle = '#000'; lg.fillRect(0, 0, o.wPx, o.hPx);
  const pxm = o.wPx / o.bay;
  if (img) { const s = 1.4 * pxm; for (let x = 0; x < o.wPx; x += s) for (let y = 0; y < o.hPx; y += s) g.drawImage(img, x, y, s + 1, s + 1); }
  g.globalCompositeOperation = 'multiply'; g.fillStyle = o.tint; g.fillRect(0, 0, o.wPx, o.hPx); g.globalCompositeOperation = 'source-over';
  const R = rng(o.seed);
  for (const y of o.band ?? []) { g.fillStyle = '#e6e0d2'; g.fillRect(0, o.hPx - y * pxm - 0.18 * pxm, o.wPx, 0.18 * pxm); }
  if (o.top) { g.fillStyle = o.top; g.fillRect(0, 0, o.wPx, 0.45 * pxm); }
  for (const [x, y, w, h] of o.win) {
    const X = x * pxm, Y = o.hPx - (y + h) * pxm, Wp = w * pxm, Hp = h * pxm;
    g.fillStyle = '#e8e4da'; g.fillRect(X - 0.12 * pxm, Y + Hp, Wp + 0.24 * pxm, 0.12 * pxm); // sill
    g.fillStyle = o.frame ?? '#f2f0ea'; g.fillRect(X, Y, Wp, Hp);
    const gx = X + 0.07 * pxm, gy = Y + 0.07 * pxm, gw = Wp - 0.14 * pxm, gh = Hp - 0.14 * pxm;
    const gr = g.createLinearGradient(gx, gy, gx + gw, gy + gh); gr.addColorStop(0, '#62788a'); gr.addColorStop(1, '#222c36'); g.fillStyle = gr; g.fillRect(gx, gy, gw, gh);
    g.fillStyle = o.frame ?? '#f2f0ea';
    const cols = Math.max(2, Math.round(w / 0.55)), rows = Math.max(2, Math.round(h / 0.6));
    for (let k = 1; k < cols; k++) g.fillRect(gx + (gw * k) / cols - 1.5, gy, 3, gh);
    for (let k = 1; k < rows; k++) g.fillRect(gx, gy + (gh * k) / rows - 1.5, gw, 3);
    if (R() < o.litShare) { lg.fillStyle = '#ffd890'; lg.fillRect(gx, gy, gw, gh); }
  }
  return { map: tex(c, true), lit: tex(l, true) };
}

// the turf at Melrose: green with mowing stripes, white lines and numbers, gold end zones lettered in maroon
function turfTex(Wm: number, Lm: number) {
  const pxm = 8, cw = Math.round(Wm * pxm), ch = Math.round(Lm * pxm);
  const [c, g] = canvas(cw, ch);
  const MAROON = '#7a1c2a', GOLD = '#f0b81c';
  g.fillStyle = '#3c7c34'; g.fillRect(0, 0, cw, ch);
  const yd = 0.9144 * pxm, fw = 53.33 * yd, fl = 120 * yd, x0 = (cw - fw) / 2, y0 = (ch - fl) / 2;
  // the gold band all the way around the field, a maroon pinstripe inside it
  g.fillStyle = GOLD; g.fillRect(x0 - 3 * yd, y0 - 3 * yd, fw + 6 * yd, fl + 6 * yd);
  g.fillStyle = MAROON; g.fillRect(x0 - 1.2 * yd, y0 - 1.2 * yd, fw + 2.4 * yd, fl + 2.4 * yd);
  for (let k = 0; k < 20; k++) { g.fillStyle = k % 2 ? '#3e8436' : '#479a3e'; g.fillRect(x0, y0 + 10 * yd + k * 5 * yd, fw, 5 * yd); }
  // end zones
  g.fillStyle = GOLD; g.fillRect(x0, y0, fw, 10 * yd); g.fillRect(x0, y0 + 110 * yd, fw, 10 * yd);
  const ez = (cy: number, flip: boolean) => {
    g.save(); g.translate(cw / 2, cy); if (flip) g.rotate(Math.PI);
    g.font = `bold ${Math.round(6.4 * yd)}px "Arial Black", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 0.6 * yd; g.strokeStyle = '#ffffff'; g.strokeText('MELROSE', 0, 0, fw * 0.9); g.fillStyle = MAROON; g.fillText('MELROSE', 0, 0, fw * 0.9);
    g.restore();
  };
  ez(y0 + 5 * yd, false); ez(y0 + 115 * yd, true);
  // lines
  g.fillStyle = '#f4f4f0';
  const lw = Math.max(2, 0.12 * pxm);
  g.fillRect(x0, y0, lw, fl); g.fillRect(x0 + fw - lw, y0, lw, fl); g.fillRect(x0, y0, fw, lw); g.fillRect(x0, y0 + fl - lw, fw, lw);
  for (let k = 0; k <= 20; k++) g.fillRect(x0, y0 + 10 * yd + k * 5 * yd - lw / 2, fw, lw);
  for (let k = 1; k < 100; k++) if (k % 5) { const y = y0 + 10 * yd + k * yd; for (const hx of [x0 + 1, x0 + 23.6 * yd, x0 + fw - 23.6 * yd - 0.6 * yd, x0 + fw - 0.6 * yd - 1]) g.fillRect(hx, y - lw / 2, 0.6 * yd, lw); }
  // yard numbers, both sidelines, facing their sideline
  g.font = `bold ${Math.round(2 * yd)}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let k = 1; k <= 9; k++) {
    const n = 10 * (k <= 5 ? k : 10 - k), y = y0 + 10 * yd + k * 10 * yd;
    for (const sd of [-1, 1]) { g.save(); g.translate(sd < 0 ? x0 + 9 * yd : x0 + fw - 9 * yd, y); g.rotate(sd < 0 ? Math.PI / 2 : -Math.PI / 2); g.fillText(String(n), 0, 0); g.restore(); }
  }
  // midfield: a gold disk with a maroon M
  g.fillStyle = GOLD; g.beginPath(); g.arc(cw / 2, ch / 2, 5 * yd, 0, Math.PI * 2); g.fill();
  g.strokeStyle = MAROON; g.lineWidth = 0.5 * yd; g.stroke();
  g.fillStyle = MAROON; g.font = `bold ${Math.round(6 * yd)}px "Arial Black", Arial, sans-serif`; g.fillText('M', cw / 2, ch / 2 + 0.3 * yd);
  return tex(c, false, 8);
}

// the welcome sign: one cut-steel panel. `text` false gives the plain back.
function signPanelTex(text: boolean) {
  const [c, g] = canvas(1024, 512); const R = rng(1890);
  const shape = (k: CanvasRenderingContext2D) => {
    k.beginPath();
    k.moveTo(0, 70); k.lineTo(392, 70); k.quadraticCurveTo(400, 40, 430, 34); k.quadraticCurveTo(512, 6, 594, 34); k.quadraticCurveTo(624, 40, 632, 70); k.lineTo(1024, 70);
    k.lineTo(1024, 400); k.lineTo(660, 400); k.quadraticCurveTo(650, 470, 600, 478); k.lineTo(424, 478); k.quadraticCurveTo(374, 470, 364, 400); k.lineTo(0, 400); k.closePath();
  };
  g.save(); shape(g); g.clip();
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#a8501e'); gr.addColorStop(0.5, '#9a4818'); gr.addColorStop(1, '#843c14'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  // rust: blotches lighter and darker, fine speckle
  for (let i = 0; i < 260; i++) { const x = R() * 1024, y = R() * 512, r = 8 + R() * 60, v = R(); const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, v < 0.5 ? 'rgba(196,110,52,0.35)' : 'rgba(92,38,14,0.3)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 5000; i++) { g.fillStyle = R() < 0.5 ? 'rgba(60,24,8,0.25)' : 'rgba(220,140,70,0.2)'; g.fillRect(R() * 1024, R() * 512, 2, 2); }
  g.restore();
  g.lineWidth = 6; g.strokeStyle = '#5a2810'; shape(g); g.stroke();
  if (text) {
    g.fillStyle = '#f6f0e2'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.shadowColor = 'rgba(40,14,4,0.6)'; g.shadowOffsetX = 2; g.shadowOffsetY = 3;
    const serif = 'Georgia, "Times New Roman", Times, serif';
    g.font = `bold 84px ${serif}`; g.fillText('WELCOME', 512, 150);
    g.font = `bold 32px ${serif}`; g.fillText('TO', 512, 190);
    g.font = `bold 54px ${serif}`; g.fillText('HISTORIC', 512, 250);
    // ORANGE MOUND in big and small caps
    const big = 104, small = 80;
    const parts: [string, number][] = [['O', big], ['RANGE ', small], ['M', big], ['OUND', small]];
    let tw = 0; for (const [t, s] of parts) { g.font = `bold ${s}px ${serif}`; tw += g.measureText(t).width; }
    let x = 512 - tw / 2; g.textAlign = 'left';
    for (const [t, s] of parts) { g.font = `bold ${s}px ${serif}`; g.fillText(t, x, 360); x += g.measureText(t).width; }
    g.textAlign = 'center'; g.font = `bold 42px ${serif}`; g.fillText('EST 1890', 512, 452);
  }
  return tex(c);
}
// a steel oak: a spreading canopy over a few branches (the trunk is a real post)
function signTreeTex() {
  const [c, g] = canvas(512, 512); const R = rng(77);
  g.save();
  g.beginPath();
  const blobs: [number, number, number][] = [];
  for (let i = 0; i < 26; i++) { const a = R() * Math.PI, rr = 60 + R() * 150; blobs.push([256 + Math.cos(a) * rr * 1.25, 170 - Math.sin(a) * rr * 0.55 + R() * 40, 46 + R() * 40]); }
  blobs.push([256, 200, 120], [130, 210, 80], [382, 210, 80]);
  for (const [x, y, r] of blobs) { g.moveTo(x + r, y); g.arc(x, y, r, 0, Math.PI * 2); }
  g.clip();
  const gr = g.createLinearGradient(0, 40, 0, 320); gr.addColorStop(0, '#b0561e'); gr.addColorStop(1, '#8a4016'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 140; i++) { const x = R() * 512, y = R() * 330, r = 10 + R() * 40; const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, R() < 0.5 ? 'rgba(214,140,70,0.45)' : 'rgba(80,32,10,0.35)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2); }
  g.restore();
  // branches down to the trunk top (bottom middle)
  g.strokeStyle = '#8a4418'; g.lineCap = 'round';
  for (const [x, y, w] of [[150, 260, 14], [360, 255, 14], [210, 230, 10], [310, 236, 10], [256, 250, 18]] as const) { g.lineWidth = w; g.beginPath(); g.moveTo(256, 512); g.quadraticCurveTo(256, 380, x, y); g.stroke(); }
  return tex(c);
}

// ---------- Historic Melrose (843 Dallas St): its own painted pieces
// the Tennessee marker "Melrose School 1914-1979" stands in the lawn a bay right of the entry tower, between the front
// walk and Dallas, facing the street (Jack's street views); the map's point is 40 m south, on the walk
export const MELROSE_MARKER = { x: 2232.4, z: 2260.8, yaw: Math.PI / 2 };
// black steel factory sash: one section is four lights across and six up, a heavier bar at the section's edge.
// `lit` paints the rooms behind warm (the night emissive map); the day map is the glass with the sky in it
function melroseGlass(lit: boolean) {
  const [c, g] = canvas(128, 256);
  if (lit) { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#ffe2a8'); gr.addColorStop(1, '#f0b860'); g.fillStyle = gr; }
  else { const gr = g.createLinearGradient(0, 0, 128, 256); gr.addColorStop(0, '#7d8e9c'); gr.addColorStop(0.45, '#3c4852'); gr.addColorStop(1, '#1c242c'); g.fillStyle = gr; }
  g.fillRect(0, 0, 128, 256);
  g.fillStyle = lit ? '#000000' : '#16181a';
  for (let k = 0; k <= 4; k++) g.fillRect(k === 0 ? 0 : (128 * k) / 4 - 2, 0, k === 0 ? 7 : 4, 256);
  for (let k = 0; k <= 6; k++) g.fillRect(0, k === 0 ? 0 : k === 6 ? 249 : (256 * k) / 6 - 2, 128, k === 0 || k === 6 ? 7 : 4);
  // the opening vent in the middle of the section: a heavier frame round two lights
  g.fillRect(30, 84, 68, 6); g.fillRect(30, 166, 68, 6);
  return tex(c, true);
}
// the entrance: three wood doors with nine lights each, the dark transom over them, the street number
function melroseEntry() {
  const [c, g] = canvas(384, 320), [l, lg] = canvas(384, 320);
  lg.fillStyle = '#000'; lg.fillRect(0, 0, 384, 320);
  g.fillStyle = '#2a2c2e'; g.fillRect(0, 0, 384, 320); // the steel frame round it all
  // the transom: dark glass in a black frame, the number over the middle door
  g.fillStyle = '#20282e'; g.fillRect(8, 8, 368, 62);
  g.fillStyle = '#d8d4c8'; g.font = 'bold 22px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('843', 192, 40);
  lg.fillStyle = '#806040'; lg.fillRect(8, 8, 368, 62);
  for (let d = 0; d < 3; d++) {
    const x = 10 + d * 122, w = 118, y = 78, h = 238;
    const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, '#c77b3c'); gr.addColorStop(0.5, '#d68a48'); gr.addColorStop(1, '#b86c32'); g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.fillStyle = '#8a4e22'; g.fillRect(x + w - 3, y, 3, h); // the meeting stile
    // nine lights in a three by three grid over a solid kick panel
    const gx = x + 16, gy = y + 16, gw = w - 32, gh = h - 82;
    g.fillStyle = '#2c3640'; g.fillRect(gx, gy, gw, gh); lg.fillStyle = '#ffd890'; lg.fillRect(gx, gy, gw, gh);
    g.fillStyle = '#c47a3c'; for (let k = 1; k < 3; k++) { g.fillRect(gx + (gw * k) / 3 - 3, gy, 6, gh); g.fillRect(gx, gy + (gh * k) / 3 - 3, gw, 6); }
    g.strokeStyle = '#9a5a2a'; g.lineWidth = 3; g.strokeRect(x + 16, y + h - 54, w - 32, 38);
    g.fillStyle = '#c8c8c8'; g.fillRect(d === 1 ? x + 8 : x + w - 18, y + 110, 10, 30); // pull handles
  }
  return { map: tex(c), lit: tex(l) };
}
// the top of the tower: limestone blocks with MELROSE carved across them
function melroseStone(wm: number, hm: number) {
  const pxm = 48, W = Math.round(wm * pxm), H = Math.round(hm * pxm), [c, g] = canvas(W, H);
  g.fillStyle = '#d9d2c2'; g.fillRect(0, 0, W, H);
  const R = rng(843);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '120,110,95' : '255,250,240'},${0.04 + R() * 0.06})`; g.fillRect(R() * W, R() * H, 2 + R() * 6, 2 + R() * 6); }
  // the joints: courses 0.6 m high, blocks 1.4 m long, staggered
  g.fillStyle = 'rgba(110,100,88,0.55)';
  for (let y = 0, r = 0; y < H; y += 0.6 * pxm, r++) { g.fillRect(0, y, W, 2); for (let x = (r % 2) * 0.7 * pxm; x < W; x += 1.4 * pxm) g.fillRect(x, y, 2, 0.6 * pxm); }
  // the carved name: dark in the cut, a light edge under it
  const ty = H - 1.75 * pxm;
  g.fillStyle = '#d9d2c2'; g.fillRect(0.5 * pxm, ty - 0.45 * pxm, W - pxm, 0.9 * pxm);
  g.font = `bold ${Math.round(0.72 * pxm)}px Georgia, 'Times New Roman', serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const word = 'M E L R O S E';
  g.fillStyle = 'rgba(255,252,244,0.9)'; g.fillText(word, W / 2 + 1, ty + 2, W - 1.2 * pxm);
  g.fillStyle = '#5e564a'; g.fillText(word, W / 2, ty, W - 1.2 * pxm);
  return tex(c);
}

// ---------- the build
export interface OrangeMound { root: THREE.Group; skip: Set<number>; solid: Set<number>; setNight(n: number): void; update(x: number, z: number): void; spots: Record<string, { x: number; z: number; yaw: number }>; keepClear: number[][] }

export function buildOrangeMound(D: RealData, C: Colliders, lowSpec: boolean, A: Assets | null): OrangeMound {
  const root = new THREE.Group(); root.name = 'orange-mound';
  const skip = new Set<number>(), solid = new Set<number>(); // solid: houses with their own colliders
  const spots: OrangeMound['spots'] = {};
  const keepClear: number[][] = []; // outlines where the park trees must not grow (the football field)
  const nightMats: [THREE.MeshStandardMaterial, number, number][] = [];
  const glow = <T extends THREE.MeshStandardMaterial>(m: T, day: number, night: number) => { nightMats.push([m, day, night]); m.emissiveIntensity = day; return m; };
  const shadow = !lowSpec;
  const parts: THREE.Mesh[] = []; // every mesh, for the distance cull in update()

  // ---- materials
  const img = (s: 'brick' | 'siding' | 'roof') => A?.surf[s]?.color ?? null;
  const brickNor = A?.surf.brick.normal ?? null;
  const ATL = windowAtlas();
  const M = {
    brick: new THREE.MeshStandardMaterial({ map: brickFrom(img('brick'), 'red'), normalMap: brickNor, vertexColors: true, roughness: 0.92 }),
    tan: new THREE.MeshStandardMaterial({ map: brickFrom(img('brick'), 'tan'), normalMap: brickNor, vertexColors: true, roughness: 0.92 }),
    siding: new THREE.MeshStandardMaterial({ map: sidingTex(img('siding')), vertexColors: true, roughness: 0.8 }),
    shingle: new THREE.MeshStandardMaterial({ map: shingleTex(img('roof')), vertexColors: true, roughness: 0.95 }),
    seam: new THREE.MeshStandardMaterial({ map: seamTex(), roughness: 0.45, metalness: 0.35 }),
    paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.7 }),
    hedge: new THREE.MeshStandardMaterial({ map: hedgeTex(), vertexColors: true, roughness: 1 }),
    chain: new THREE.MeshStandardMaterial({ map: chainTex(), transparent: false, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6 }),
    atlas: glow(new THREE.MeshStandardMaterial({ map: ATL.map, emissive: '#ffffff', emissiveMap: ATL.lit, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.4 }), 0, 0.85),
    lamp: glow(new THREE.MeshStandardMaterial({ color: '#e8eef0', emissive: '#fff4d8', roughness: 0.3 }), 0, 2.4),
    walk: new THREE.MeshStandardMaterial({ color: '#cfcbc2', roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
  // geometry per material, cut into 200 m tiles so the camera can skip the far ones
  const tiles = new Map<number, Record<string, G>>();
  const at = (x: number, z: number) => { const k = Math.floor(x / 200) * 1000 + Math.floor(z / 200); let t = tiles.get(k); if (!t) { t = {}; tiles.set(k, t); } return t; };
  const geo = (t: Record<string, G>, m: string) => (t[m] ??= new G());

  const roadsNamed = (re: RegExp) => D.roads.filter((r) => r.n && re.test(r.n));
  const PARK = roadsNamed(/^Park Avenue$/);
  const parkLines = PARK.map((r) => r.p);
  const cents = D.buildings.map((b) => centroid(b.p));
  const buildingAt = (x: number, z: number) => { let bi = -1, ba = Infinity; D.buildings.forEach((b, i) => { const [cx, cz] = cents[i]; if (Math.abs(cx - x) > 120 || Math.abs(cz - z) > 120) return; if (inside(b.p, x, z)) { const a = Math.abs(signedArea(b.p)); if (a < ba) { ba = a; bi = i; } } }); return bi; };
  const poi = (re: RegExp) => D.pois.find((p) => re.test(p.n));
  const areaNamed = (re: RegExp) => D.areas.find((a) => a.n && re.test(a.n));
  const parkHalf = (x: number, z: number) => { let w = 14.7, bd = Infinity; for (const r of PARK) { const q = nearestOn([r.p], x, z); if (q.d < bd) { bd = q.d; w = r.w; } } return w / 2; };

  // fence: chain-link between two points, with posts and a top rail; colliders along it
  const fence = (t: Record<string, G>, p0: P2, p1: P2, h = 1.25, collide = true) => {
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); if (len < 0.3) return;
    const tx = (p1[0] - p0[0]) / len, tz = (p1[1] - p0[1]) / len, n: P2 = [-tz, tx];
    // a yard that runs out to the next street over (a lot deeper than the block): no fence across that street's lanes
    for (let s = 0; s <= len; s += 1) if (inLanes(D, p0[0] + tx * s, p0[1] + tz * s, 0.3)) return;
    geo(t, 'chain').wall(p0, p1, 0.05, h, n, 0, len / 0.5, 0.1, h / 0.5);
    const posts = Math.max(1, Math.round(len / 3));
    for (let k = 0; k <= posts; k++) { const x = p0[0] + tx * (len * k) / posts, z = p0[1] + tz * (len * k) / posts; geo(t, 'metal').cyl(x, 0, z, 0.04, 0.04, h + 0.05, 5, col('#a8acb0')); if (collide) C.addCircle(x, z, 0.2); }
    geo(t, 'metal').box(frame(p0[0] + tx * len / 2, p0[1] + tz * len / 2, n[0], n[1]), 0, 0, h - 0.03, len, 0.05, 0.05, col('#a8acb0'));
    if (collide) for (let s = 0.6; s < len - 0.3; s += 0.6) C.addCircle(p0[0] + tx * s, p0[1] + tz * s, 0.22);
  };

  // =====================================================================
  // 1. the welcome sign, Park & Airways (northeast corner)
  {
    const AIR = roadsNamed(/^Airways Boulevard$/).map((r) => r.p);
    // the corner: where Park and Airways cross
    let cx = 1376, cz = 2372, bd = Infinity;
    for (const p of parkLines) for (let i = 0; i < p.length; i += 2) { const q = nearestOn(AIR, p[i], p[i + 1]); if (q.d < bd) { bd = q.d; cx = p[i]; cz = p[i + 1]; } }
    // set back from the corner, into the open lot, facing the crossing
    const sx = cx + 19, sz = cz - 19;
    const g = new THREE.Group(); g.name = 'welcome-orange-mound'; g.position.set(sx, 0, sz); g.rotation.y = Math.atan2(cx - sx, cz - sz);
    const front = new THREE.MeshStandardMaterial({ map: signPanelTex(true), alphaTest: 0.5, roughness: 0.8, metalness: 0 });
    const back = new THREE.MeshStandardMaterial({ map: signPanelTex(false), alphaTest: 0.5, roughness: 0.8, metalness: 0 });
    const pw = 5.0, ph = 2.5;
    const pf = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), front); pf.position.set(0, 2.55, 0.02); pf.castShadow = shadow; g.add(pf);
    const pb = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), back); pb.position.set(0, 2.55, -0.02); pb.rotation.y = Math.PI; pb.castShadow = shadow; g.add(pb);
    const rust = new THREE.MeshStandardMaterial({ color: '#8e4418', roughness: 0.9, metalness: 0.2 });
    const treeM = new THREE.MeshStandardMaterial({ map: signTreeTex(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8, metalness: 0 });
    for (const sd of [-1, 1]) {
      const x = sd * 2.85;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 4.3, 10), rust); post.position.set(x, 2.15, 0); post.castShadow = shadow; g.add(post);
      const t = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), treeM); t.position.set(x + sd * 0.35, 4.45, 0.0); t.castShadow = shadow; g.add(t);
      C.addCircle(sx + Math.cos(g.rotation.y) * x, sz - Math.sin(g.rotation.y) * x, 0.3);
    }
    // the curved brick planter, bowed toward the street
    const t = at(sx, sz), half = 3.4, bow = 1.4, R0 = (half * half + bow * bow) / (2 * bow), zc = bow - R0, th = Math.asin(half / R0), segs = 14;
    const F = frame(sx, sz, Math.sin(g.rotation.y), Math.cos(g.rotation.y));
    const arc = (r: number, k: number): P2 => { const a = -th + (2 * th * k) / segs; return W(F, Math.sin(a) * r, zc + Math.cos(a) * r); };
    const capK = col('#d8b0a0');
    for (let k = 0; k < segs; k++) {
      const o0 = arc(R0 + 0.18, k), o1 = arc(R0 + 0.18, k + 1), i0 = arc(R0 - 0.18, k), i1 = arc(R0 - 0.18, k + 1), sl = (2 * th * R0) / segs;
      const mo: P2 = [(o0[0] + o1[0]) / 2 - (i0[0] + i1[0]) / 2, (o0[1] + o1[1]) / 2 - (i0[1] + i1[1]) / 2];
      geo(t, 'brick').wall(o0, o1, 0, 0.72, mo, (k * sl) / 1.4, ((k + 1) * sl) / 1.4, 0, 0.72 / 1.4);
      geo(t, 'brick').wall(i0, i1, 0, 0.72, [-mo[0], -mo[1]], (k * sl) / 1.4, ((k + 1) * sl) / 1.4, 0, 0.72 / 1.4);
      geo(t, 'brick').quad([o0[0], 0.8, o0[1]], [o1[0], 0.8, o1[1]], [i1[0], 0.8, i1[1]], [i0[0], 0.8, i0[1]], [0, 0], [0.2, 0], [0.2, 0.05], [0, 0.05], [0, 1, 0], capK);
      geo(t, 'brick').wall(o0, o1, 0.72, 0.8, mo, 0, sl / 0.25, 0, 0.06, capK); geo(t, 'brick').wall(i0, i1, 0.72, 0.8, [-mo[0], -mo[1]], 0, sl / 0.25, 0, 0.06, capK);
      C.addCircle((o0[0] + i0[0]) / 2, (o0[1] + i0[1]) / 2, 0.3);
    }
    // gravel and a little dirt bed inside the curve
    root.add(g);
    spots.sign = { x: sx + (cx - sx) * 0.55, z: sz + (cz - sz) * 0.55, yaw: g.rotation.y };
  }

  // =====================================================================
  // 2. Melrose stadium, 2619 Park Ave
  const fieldA = areaNamed(/^Melrose High School Football Field$/);
  let stadium: { lights: THREE.Mesh | null; pool: THREE.Mesh | null } = { lights: null, pool: null };
  if (fieldA) {
    keepClear.push(fieldA.p);
    const o = orientedRect(fieldA.p);
    // u runs the length of the field, pointing away from Park (south); n across it
    let ux = Math.cos(o.yaw), uz = Math.sin(o.yaw), L = o.w, Wd2 = o.d;
    if (o.d > o.w) { ux = -Math.sin(o.yaw); uz = Math.cos(o.yaw); L = o.d; Wd2 = o.w; }
    const toPark = nearestOn(parkLines, o.cx, o.cz);
    if (ux * (toPark.x - o.cx) + uz * (toPark.z - o.cz) > 0) { ux = -ux; uz = -uz; }
    // frame with a along u and b along n: frame() wants the n vector; u = (-nz, nx) so n = (uz, -ux)
    const F = frame(o.cx, o.cz, uz, -ux);
    const t = at(o.cx, o.cz);
    // turf
    {
      const turf = new THREE.MeshStandardMaterial({ map: turfTex(Wd2, L), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      const g = new G();
      const c = [W(F, -L / 2, -Wd2 / 2), W(F, L / 2, -Wd2 / 2), W(F, L / 2, Wd2 / 2), W(F, -L / 2, Wd2 / 2)];
      // canvas x runs across (b), canvas top is the Park end (a = -L/2)
      g.quad([c[0][0], 0.03, c[0][1]], [c[1][0], 0.03, c[1][1]], [c[2][0], 0.03, c[2][1]], [c[3][0], 0.03, c[3][1]], [0, 1], [0, 0], [1, 0], [1, 1], [0, 1, 0]);
      const me = g.build(turf); me.castShadow = false; root.add(me);
    }
    const MAROON = col('#7a1c2a'), ALU = col('#c4c8cc'), ALU2 = col('#9aa0a6'), YEL = col('#f2c418'), GREY = col('#8a8e92');
    // the stands: aluminum rows on a maroon frame, both sidelines
    const SL = Math.min(64, L * 0.55), rows = 14, rd = 0.62, rh = 0.4, front0 = Wd2 / 2 + 2.2;
    let pressSide = 1;
    { const [wx] = W(F, 0, 1); if (wx > o.cx) pressSide = -1; } // the press box sits on the west stand (right, seen from Park)
    for (const sd of [-1, 1]) {
      const b0 = front0, bTop = front0 + rows * rd, yTop = 0.9 + rows * rh;
      const B = (b: number) => sd * b; // across, out from the field on this side
      const n: P2 = Wd(F, 0, sd);
      // front wall
      geo(t, 'paint').box(F, 0, B(b0 - 0.1), 0, SL, 1.0, 0.2, MAROON);
      for (let r = 0; r < rows; r++) {
        const y = 0.9 + r * rh, bb = b0 + r * rd;
        geo(t, 'metal').box(F, 0, B(bb + rd / 2), y, SL, 0.06, rd, ALU2);       // tread
        geo(t, 'metal').box(F, 0, B(bb + rd * 0.62), y + 0.42, SL, 0.06, 0.3, ALU); // seat
        geo(t, 'metal').box(F, 0, B(bb + 0.02), y - rh + 0.06, SL, rh, 0.03, ALU2); // riser
      }
      // end walls (maroon), the back frame, the top rail
      for (const ea of [-SL / 2, SL / 2]) {
        const p0 = W(F, ea, B(b0)), p1 = W(F, ea, B(bTop)), hint = Wd(F, Math.sign(ea), 0);
        const g = geo(t, 'paint');
        g.quad([p0[0], 0, p0[1]], [p1[0], 0, p1[1]], [p1[0], yTop + 0.3, p1[1]], [p0[0], 1.1, p0[1]], [0, 0], [1, 0], [1, 1], [0, 1], [hint[0], 0, hint[1]], MAROON);
        g.quad([p0[0], 0, p0[1]], [p1[0], 0, p1[1]], [p1[0], yTop + 0.3, p1[1]], [p0[0], 1.1, p0[1]], [0, 0], [1, 0], [1, 1], [0, 1], [-hint[0], 0, -hint[1]], MAROON);
      }
      for (let a = -SL / 2 + 0.2; a <= SL / 2; a += 5.3) {
        geo(t, 'paint').box(F, a, B(bTop - 0.15), 0, 0.3, yTop, 0.3, MAROON);
        geo(t, 'paint').box(F, a, B((b0 + bTop) / 2), 0, 0.22, 0.9 + (rows * rh) / 2, 0.22, MAROON);
      }
      geo(t, 'paint').box(F, 0, B(bTop - 0.15), yTop - 0.5, SL, 0.5, 0.32, MAROON);
      geo(t, 'metal').box(F, 0, B(bTop), yTop + 1.0, SL, 0.06, 0.06, GREY);
      for (let a = -SL / 2; a <= SL / 2; a += 2.5) geo(t, 'metal').box(F, a, B(bTop), yTop, 0.05, 1.05, 0.05, GREY);
      // aisles: a gap is too fussy; two handrails down the rows
      for (const a of [-SL / 4, SL / 4]) { const p0 = W(F, a, B(b0)), p1 = W(F, a, B(bTop)); geo(t, 'metal').quad([p0[0], 1.9, p0[1]], [p1[0], yTop + 1, p1[1]], [p1[0], yTop + 1.06, p1[1]], [p0[0], 1.96, p0[1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], GREY); }
      // stand footprint as a collider
      const c = [W(F, -SL / 2, B(b0 - 0.2)), W(F, SL / 2, B(b0 - 0.2)), W(F, SL / 2, B(bTop + 0.2)), W(F, -SL / 2, B(bTop + 0.2))];
      C.addPoly(c.flat(), yTop);
      // the press box on the west stand
      if (sd === pressSide) {
        const pb = bTop - 1.8;
        geo(t, 'paint').box(F, 0, B(pb), yTop, 12, 3.2, 3.2, col('#9a2230'));
        geo(t, 'paint').box(F, 0, B(pb), yTop + 3.2, 12.6, 0.25, 3.8, col('#e8e4dc'));
        const wg = geo(t, 'atlas'), u = atlasUV(AT.ccWin);
        for (let k = 0; k < 4; k++) {
          const a0 = -5.2 + k * 2.65, p0 = W(F, a0, B(pb - 1.62)), p1 = W(F, a0 + 2.3, B(pb - 1.62));
          wg.quad([p0[0], yTop + 1.1, p0[1]], [p1[0], yTop + 1.1, p1[1]], [p1[0], yTop + 2.8, p1[1]], [p0[0], yTop + 2.8, p0[1]], [u.u0, u.v0], [u.u1, u.v0], [u.u1, u.v1], [u.u0, u.v1], [-n[0], 0, -n[1]]);
        }
        // a stair at the back up to it
        geo(t, 'metal').box(F, SL / 2 - 2, B(bTop + 1.2), 0, 1.2, yTop, 0.1, GREY);
      }
      // the light towers behind each stand, three a side
      for (const a of [-L * 0.42, 0, L * 0.42]) {
        const pb = bTop + 2.5, [px, pz] = W(F, a, B(pb));
        geo(t, 'metal').cyl(px, 0, pz, 0.38, 0.22, 25, 8, GREY);
        C.addCircle(px, pz, 0.45);
        // the head: a frame of lamps turned to the field
        const hf = frame(px, pz, -n[0], -n[1]);
        geo(t, 'metal').box(hf, 0, 0.3, 24.2, 4.4, 0.12, 0.4, GREY);
        geo(t, 'metal').box(hf, 0, 0.3, 26.4, 4.4, 0.12, 0.4, GREY);
        for (const c2 of [-2.2, 2.2]) geo(t, 'metal').box(hf, c2, 0.3, 24.2, 0.12, 2.3, 0.4, GREY);
        for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) geo(t, 'lamp').box(hf, -1.6 + k * 1.07, 0.65, 24.45 + r * 1.0, 0.8, 0.75, 0.3, WHITE);
      }
    }
    // goalposts on both end lines (yellow, offset gooseneck)
    const endLine = 60 * 0.9144;
    for (const se of [-1, 1]) {
      const a = se * endLine, back = se * 1.8, g = geo(t, 'paint');
      const [bx, bz] = W(F, a + back, 0);
      g.cyl(bx, 0, bz, 0.13, 0.13, 3.2, 8, YEL); C.addCircle(bx, bz, 0.25);
      g.box(F, a + back / 2, 0, 3.05, Math.abs(back), 0.18, 0.18, YEL);
      g.box(F, a, 0, 3.05, 0.14, 0.16, 5.64, YEL);
      for (const s2 of [-1, 1]) { const [ux2, uz2] = W(F, a, s2 * 2.82); g.cyl(ux2, 3.05, uz2, 0.06, 0.05, 9, 6, YEL); }
      g.box(F, a + back, 0, 0, 0.6, 1.8, 0.6, col('#8a1c2a')); // the pad
    }
    // Park side: a low concrete wall with the chain-link on it, a gate in the middle
    {
      const af = -L / 2 - 3, span = Wd2 / 2 + 2.2 + rows * rd + 5;
      const conc = col('#bdb8ae');
      for (const [b0, b1] of [[-span, -3], [3, span]]) {
        const p0 = W(F, af, b0), p1 = W(F, af, b1);
        geo(t, 'paint').box(frame((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, -ux, -uz), 0, 0, 0, Math.abs(b1 - b0), 0.55, 0.3, conc);
        fence(t, p0, p1, 1.9);
      }
      // the sides, back to the school
      for (const sd of [-1, 1]) fence(t, W(F, af, sd * span), W(F, L / 2 - 4, sd * span), 1.9);
    }
    // the night glow on the field
    {
      const c2 = document.createElement('canvas'); c2.width = c2.height = 128; const g2 = c2.getContext('2d')!;
      const gr = g2.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,250,235,1)'); gr.addColorStop(0.6, 'rgba(255,250,235,0.55)'); gr.addColorStop(1, 'rgba(255,250,235,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 128, 128);
      const pm = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(Wd2 * 1.6, L * 1.25), pm);
      pool.rotation.x = -Math.PI / 2; pool.rotation.z = Math.atan2(ux, uz); pool.position.set(o.cx, 0.06, o.cz); pool.renderOrder = 2; pool.visible = false;
      root.add(pool); stadium = { lights: null, pool };
    }
    spots.stadium = { x: toPark.x, z: toPark.z, yaw: Math.atan2(ux, uz) };

    // the school behind it: three floors of red-brown brick and white windows
    const [ex, ez] = W(F, L / 2 + 14, 0);
    const si = buildingAt(ex, ez);
    if (si >= 0) {
      skip.add(si);
      const sb = D.buildings[si], h = 12.6;
      const ft = facadeTile(img('brick'), { wPx: 192, hPx: 672, bay: 3.6, floors: 3, tint: '#b87866', win: [0, 1, 2].map((f) => [0.7, 1.0 + f * 3.9, 2.2, 2.4] as [number, number, number, number]), band: [0.8, 12.0], top: '#d8d2c4', litShare: 0.25, seed: 5 });
      const sm = glow(new THREE.MeshStandardMaterial({ map: ft.map, emissive: '#ffffff', emissiveMap: ft.lit, normalMap: brickNor, roughness: 0.9 }), 0, 0.8);
      outlineBuilding(sb.p, h, 3.6, h, sm, col('#9a958c'), 0.8);
    }
  }

  // walls from an outline with a facade tile (tw meters wide, th tall), a flat roof and a parapet
  function outlineBuilding(p: number[], h: number, tw: number, th: number, m: THREE.Material, roofK: THREE.Color, par: number, skipEdges?: Set<number>) {
    const g = new G(), r = new G(), n = p.length / 2, ccw = signedArea(p) > 0;
    let u = 0;
    for (let e = 0; e < n; e++) {
      const ax = p[e * 2], az = p[e * 2 + 1], ex2 = p[((e + 1) % n) * 2], ez2 = p[((e + 1) % n) * 2 + 1];
      const len = Math.hypot(ex2 - ax, ez2 - az); if (len < 0.05) continue;
      let nx = (ez2 - az) / len, nz = -(ex2 - ax) / len; if (!ccw) { nx = -nx; nz = -nz; }
      if (!skipEdges?.has(e)) {
        // whole bays only, so a window is never cut in half at a corner
        const bays = Math.max(1, Math.round(len / tw));
        g.wall([ax, az], [ex2, ez2], 0, h, [nx, nz], 0, bays, 0, h / th);
        if (par > 0) r.wall([ax, az], [ex2, ez2], h, h + par, [nx, nz], 0, len / 3, 0, 0.3, roofK);
        if (par > 0) r.wall([ax, az], [ex2, ez2], h, h + par, [-nx, -nz], 0, len / 3, 0, 0.3, roofK);
      }
      u += len;
    }
    const pts: THREE.Vector2[] = []; for (let k = 0; k < n; k++) pts.push(new THREE.Vector2(p[k * 2], p[k * 2 + 1]));
    try { for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) r.tri([pts[a].x, h, pts[a].y], [pts[b].x, h, pts[b].y], [pts[c].x, h, pts[c].y], [0, 0], [1, 0], [0, 1], [0, 1, 0], roofK.clone().multiplyScalar(0.8)); } catch { /* a broken outline keeps an open top */ }
    root.add(g.build(m, shadow)); root.add(r.build(M.paint, false));
    return g;
  }

  // =====================================================================
  // 3. the Orange Mound Community Center, 2590 Park Ave
  {
    const pc = poi(/^Orange Mound Community Center$/);
    const ci = pc ? buildingAt(pc.x, pc.z) : -1;
    if (ci >= 0) {
      skip.add(ci);
      const cb = D.buildings[ci], p = cb.p, n = p.length / 2;
      // the porte-cochère: the outline's edge nearest Park, and its two neighbours
      let fe = 0, fd = Infinity;
      for (let e = 0; e < n; e++) { const mx = (p[e * 2] + p[((e + 1) % n) * 2]) / 2, mz = (p[e * 2 + 1] + p[((e + 1) % n) * 2 + 1]) / 2, d = nearestOn(parkLines, mx, mz).d; if (d < fd) { fd = d; fe = e; } }
      const V = (k: number): P2 => [p[((k % n) + n) % n * 2], p[((k % n) + n) % n * 2 + 1]];
      const f0 = V(fe), f1 = V(fe + 1), i1 = V(fe + 2), i0 = V(fe - 1); // front corners and the inner corners at the main wall
      const h = 5.0;
      const ft = facadeTile(img('brick'), { wPx: 216, hPx: 240, bay: 4.5, floors: 1, tint: '#d88a70', win: [[1.45, 1.0, 1.6, 2.4]], band: [0.75, 4.5], top: '#f2f0ea', litShare: 0.6, seed: 9 });
      const cm = glow(new THREE.MeshStandardMaterial({ map: ft.map, emissive: '#ffffff', emissiveMap: ft.lit, normalMap: brickNor, roughness: 0.9 }), 0, 0.8);
      outlineBuilding(p, h, 4.5, h, cm, col('#7fa294'), 0, new Set([((fe - 1) % n + n) % n, fe, (fe + 1) % n]));
      // the entrance wall across the back of the porte-cochère, with the doors
      const t = at(f0[0], f0[1]);
      const dx = i1[0] - i0[0], dz = i1[1] - i0[1], dl = Math.hypot(dx, dz), out: P2 = [(f0[0] - i0[0]), (f0[1] - i0[1])];
      const ol = Math.hypot(out[0], out[1]) || 1; out[0] /= ol; out[1] /= ol;
      geo(t, 'brick').wall(i0, i1, 0, h + 1.8, out, 0, dl / 1.4, 0, (h + 1.8) / 1.4);
      {
        const mx = (i0[0] + i1[0]) / 2, mz = (i0[1] + i1[1]) / 2, ux = dx / dl, uz = dz / dl, u = atlasUV(AT.ccDoor);
        const a = [mx - ux * 1.8 + out[0] * 0.05, mz - uz * 1.8 + out[1] * 0.05], b = [mx + ux * 1.8 + out[0] * 0.05, mz + uz * 1.8 + out[1] * 0.05];
        geo(t, 'atlas').quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], 3.2, b[1]], [a[0], 3.2, a[1]], [u.u0, u.v0], [u.u1, u.v0], [u.u1, u.v1], [u.u0, u.v1], [out[0], 0, out[1]]);
        // white surround
        geo(t, 'paint').box(frame(mx + out[0] * 0.1, mz + out[1] * 0.1, out[0], out[1]), 0, 0, 3.2, 4.6, 0.6, 0.2, col('#f2f0ea'));
        geo(t, 'paint').box(frame(mx + out[0] * 0.25, mz + out[1] * 0.25, out[0], out[1]), 0, 0, 0, 7, 0.12, 0.5, col('#c8c4bc'));
      }
      // columns: brick piers with white caps and bases, four across the front and two at the wall
      const F = frame((i0[0] + i1[0]) / 2, (i0[1] + i1[1]) / 2, out[0], out[1]);
      const depth = Math.hypot(f0[0] - i0[0], f0[1] - i0[1]), wid = dl, colH = 5.6;
      const cols: P2[] = [];
      for (let k = 0; k < 4; k++) cols.push([-wid / 2 + 0.55 + ((wid - 1.1) * k) / 3, depth - 0.55]);
      cols.push([-wid / 2 + 0.55, 0.6], [wid / 2 - 0.55, 0.6]);
      for (const [a, b] of cols) {
        geo(t, 'brick').box(F, a, b, 0, 0.95, colH, 0.95, WHITE, 1.4);
        geo(t, 'paint').box(F, a, b, 0, 1.1, 0.5, 1.1, col('#ecebe6'));
        geo(t, 'paint').box(F, a, b, colH - 0.35, 1.12, 0.35, 1.12, col('#ecebe6'));
        const [wx, wz] = W(F, a, b); C.addCircle(wx, wz, 0.65);
        // a coach lantern on the front piers
        if (b > 1) geo(t, 'lamp').box(F, a, b + 0.55, 3.0, 0.22, 0.4, 0.22, WHITE);
      }
      // the white entablature all the way round, then the green hip roof with the arched dormer
      const ent = col('#f2f0ea'), eh = 1.0;
      geo(t, 'paint').box(F, 0, depth - 0.45, colH, wid + 0.3, eh, 1.2, ent);
      for (const sd of [-1, 1]) geo(t, 'paint').box(F, sd * (wid / 2 - 0.45), depth / 2, colH, 1.2, eh, depth, ent);
      // the soffit under the roof
      { const c = [W(F, -wid / 2, 0), W(F, wid / 2, 0), W(F, wid / 2, depth), W(F, -wid / 2, depth)]; geo(t, 'paint').quad([c[0][0], colH, c[0][1]], [c[1][0], colH, c[1][1]], [c[2][0], colH, c[2][1]], [c[3][0], colH, c[3][1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], col('#e8e6e0')); }
      const roofTop = geo(t, 'seam').hip(F, -wid / 2, wid / 2, -3, depth, colH + eh, 0.62, 9, 0.6, WHITE, 2, geo(t, 'paint'), ent);
      // the dormer: an arched metal hood with a fan window, on the front slope
      {
        const dw = 5.2, db = depth - 2.6, dy = colH + eh + 1.2;
        const hood = new THREE.Mesh(new THREE.CylinderGeometry(dw / 2, dw / 2, 3.6, 18, 1, false, -Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: '#b8bcbc', roughness: 0.4, metalness: 0.6 }));
        const [hx, hz] = W(F, 0, db - 0.6);
        hood.position.set(hx, dy + 1.0, hz); hood.rotation.order = 'YXZ'; hood.rotation.y = Math.atan2(out[0], out[1]); hood.rotation.x = -Math.PI / 2; hood.castShadow = shadow; root.add(hood);
        geo(t, 'paint').box(F, 0, db - 0.6, dy - 0.2, dw, 1.25, 3.6, col('#c0c4c4'));
        const u = atlasUV(AT.fan), p0 = W(F, -dw / 2 + 0.15, db + 1.22), p1 = W(F, dw / 2 - 0.15, db + 1.22);
        const y0 = dy + 0.95, y1 = y0 + dw - 0.3;
        geo(t, 'atlas').quad([p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]], [u.u0, u.v0], [u.u1, u.v0], [u.u1, u.v1], [u.u0, u.v1], [out[0], 0, out[1]]);
        const p2 = W(F, -dw / 2, db + 1.2), p3 = W(F, dw / 2, db + 1.2);
        geo(t, 'paint').wall(p2, p3, dy - 0.2, y0 + 0.05, out, 0, 1, 0, 1, col('#c0c4c4'));
        void roofTop;
      }
      // the main roof: green standing seam on the wings (low hips over rectangles that cover the outline),
      // with white fascia. Overlapping hips with the same pitch meet in clean valleys.
      {
        const rects = roofRects(p, [f0, f1, i0, i1]);
        for (const [cx, cz, w2, d2, yaw] of rects) {
          const Fr = frame(cx, cz, -Math.sin(yaw), Math.cos(yaw));
          geo(at(cx, cz), 'seam').hip(Fr, -w2 / 2, w2 / 2, -d2 / 2, d2 / 2, h, 0.42, 3.4, 0.55, WHITE, 2, geo(at(cx, cz), 'paint'), ent);
        }
      }
      // the address on the east wing, the way it is painted on the brick
      {
        const ac = document.createElement('canvas'); ac.width = 256; ac.height = 96; const ag = ac.getContext('2d')!;
        ag.fillStyle = '#ffffff'; ag.font = 'bold 84px Arial, Helvetica, sans-serif'; ag.textAlign = 'center'; ag.textBaseline = 'middle'; ag.fillText('2590', 128, 52);
        const am = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.6), new THREE.MeshStandardMaterial({ map: tex(ac), transparent: true, roughness: 0.6 }));
        // on the front wall, east of the porte-cochère
        const [ax, az] = W(F, wid / 2 + 9, -0.0);
        const q = nearestOn([p.concat(p.slice(0, 2))], ax, az);
        am.position.set(q.x + out[0] * 0.08, 4.0, q.z + out[1] * 0.08); am.rotation.y = Math.atan2(out[0], out[1]); root.add(am);
      }
      spots.cc = { x: f0[0] * 0.5 + f1[0] * 0.5 + out[0] * 26, z: f0[1] * 0.5 + f1[1] * 0.5 + out[1] * 26, yaw: Math.atan2(-out[0], -out[1]) };
    }
  }

  // =====================================================================
  // 4. the houses facing Park Ave through Orange Mound
  {
    const others = D.roads.filter((r) => r.n && r.n !== 'Park Avenue' && r.k <= 4).map((r) => r.p);
    const HAM = roadsNamed(/^Hamilton Street$/).map((r) => r.p);
    const reds = ['#ffffff', '#f0d8d0', '#d8b4a8', '#b89488'], tans = ['#ffffff', '#f4ecd8'];
    const shingles = ['#5a5a5e', '#48484c', '#6a5446', '#7a6050', '#3a3a3e'];
    const sidings = ['#f4f2ec', '#ecebe4', '#d8d0c0', '#c8ccc8', '#eee6c8'];
    let count = 0;
    D.buildings.forEach((bd, bi) => {
      if (bd.r !== 1) return;
      const [cx, cz] = cents[bi];
      if (cx < 1400 || cx > 2760) return;
      const q = nearestOn(parkLines, cx, cz); if (q.d > 48) return;
      // only the first row: nothing else standing between the house and Park
      { const ux = (q.x - cx) / (q.d || 1), uz = (q.z - cz) / (q.d || 1);
        for (let j = 0; j < cents.length; j++) { if (j === bi) continue; const [x2, z2] = cents[j]; if (Math.abs(x2 - cx) > 50 || Math.abs(z2 - cz) > 50) continue; const al = (x2 - cx) * ux + (z2 - cz) * uz, lat = Math.abs(-(x2 - cx) * uz + (z2 - cz) * ux); if (al > 3 && al < q.d - 6 && lat < 4) return; } }
      const o = orientedRect(bd.p);
      if (o.w < 5 || o.d < 5 || o.w * o.d > 260) return;
      let fx = q.x - cx, fz = q.z - cz; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
      const e1: P2 = [Math.cos(o.yaw), Math.sin(o.yaw)], e2: P2 = [-Math.sin(o.yaw), Math.cos(o.yaw)];
      const d1 = e1[0] * fx + e1[1] * fz, d2 = e2[0] * fx + e2[1] * fz;
      let n: P2, Wf: number, Dp: number;
      if (Math.abs(d1) > Math.abs(d2)) { n = [e1[0] * Math.sign(d1), e1[1] * Math.sign(d1)]; Wf = o.d; Dp = o.w; } else { n = [e2[0] * Math.sign(d2), e2[1] * Math.sign(d2)]; Wf = o.w; Dp = o.d; }
      const F = frame(o.cx, o.cz, n[0], n[1]);
      const R = rng(bi * 13 + 7);
      // which kind: the two corner houses at Hamilton are the ones in Jack's photos; the rest are mixed like the street
      const north = n[1] > 0; // a house north of Park looks south toward it
      const nearHam = HAM.length ? nearestOn(HAM, cx, cz).d < 26 : false;
      let kind: 'ranch' | 'lace' | 'four' | 'gable';
      const v = R();
      if (nearHam) kind = north ? 'lace' : 'ranch';
      else if (Wf >= 7 && Dp >= 8 && v < 0.24) kind = 'four';
      else if (v < 0.52) kind = 'gable';
      else if (Wf >= 9 && v < 0.74) kind = 'ranch';
      else kind = 'lace';
      // the cross street side (for the corner porch)
      const sideSign = nearestOn(others, ...W(F, Wf, 0)).d < nearestOn(others, ...W(F, -Wf, 0)).d ? 1 : -1;
      skip.add(bi); solid.add(bi); count++;
      const t = at(cx, cz);
      house(t, F, Wf, Dp, kind, R, sideSign, { reds, tans, shingles, sidings });
      // the yard out front: a walk to the sidewalk, then a chain-link fence or a hedge
      const curb = parkHalf(q.x, q.z) + 2.6; // the back of the sidewalk, from the street's middle
      const yardEnd = q.d - curb - 0.4; // from the house centre to the fence line, toward Park
      if (yardEnd > Dp / 2 + 2) {
        const gate = (R() - 0.5) * Wf * 0.2;
        const wa = W(F, gate - 0.6, Dp / 2), wb = W(F, gate + 0.6, Dp / 2), wc = W(F, gate + 0.6, yardEnd + 0.5), wd = W(F, gate - 0.6, yardEnd + 0.5);
        geo(t, 'walk').quad([wa[0], 0.025, wa[1]], [wb[0], 0.025, wb[1]], [wc[0], 0.025, wc[1]], [wd[0], 0.025, wd[1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0]);
        const lot = Wf / 2 + 1.6 + R() * 1.2, yard = R();
        if (yard < 0.55) {
          fence(t, W(F, -lot, yardEnd), W(F, gate - 0.6, yardEnd));
          fence(t, W(F, gate + 0.6, yardEnd), W(F, lot, yardEnd));
          if (R() < 0.6) fence(t, W(F, lot, yardEnd), W(F, lot, Dp / 2 - 1));
        } else if (yard < 0.85) {
          const hk = col(R() < 0.5 ? '#ffffff' : '#d8e8c8'), hh = 0.8 + R() * 0.5;
          for (const [a0, a1] of [[-lot, gate - 0.7], [gate + 0.7, lot]]) {
            if (a1 - a0 < 0.6) continue;
            geo(t, 'hedge').box(F, (a0 + a1) / 2, yardEnd - 0.5, 0, a1 - a0, hh, 0.9, hk, 1);
            for (let a = a0 + 0.4; a < a1; a += 0.8) { const [hx, hz] = W(F, a, yardEnd - 0.5); C.addCircle(hx, hz, 0.45); }
          }
        }
        // a boxwood or two against the porch
        if (R() < 0.7) for (const sd of [-1, 1]) if (R() < 0.7) { const a = sd * (Wf / 2 - 1.2); geo(t, 'hedge').box(F, a, Dp / 2 + 0.7, 0, 1.6, 0.9 + R() * 0.3, 1.0, WHITE, 1); }
      }
    });
    root.userData.houses = count;
  }

  // a house on a W (front) x D (deep) rectangle in frame F (front at b = +D/2)
  function house(t: Record<string, G>, F: Fr, Wf: number, Dp: number, kind: string, R: () => number, side: number, P: { reds: string[]; tans: string[]; shingles: string[]; sidings: string[] }) {
    const pick = <T,>(a: T[]) => a[Math.floor(R() * a.length)];
    const front = Dp / 2, porchD = Math.min(2.6, Dp * 0.25), sill = 0.55; // floors sit up on a crawlspace
    const roofK = col(pick(P.shingles)), trim = col('#f2f0ea');
    const wallMat = kind === 'gable' ? 'tan' : kind === 'four' ? 'brick' : 'brick';
    const wallK = col(kind === 'gable' ? pick(P.tans) : kind === 'lace' ? pick(['#b89488', '#a88070', '#d8b4a8']) : pick(P.reds));
    const sidK = col(pick(P.sidings));
    const wg = geo(t, wallMat), a0 = -Wf / 2, a1 = Wf / 2;
    const body = { b0: -Dp / 2, b1: front - porchD }; // the enclosed rooms; the porch is in front of them
    const wallH = kind === 'four' ? 6.4 : 3.3, eave = sill + wallH;
    const box4 = (b0: number, b1: number, y0: number, y1: number, m: string, k: THREE.Color, s = 1.4) => {
      const c = [W(F, a0, b0), W(F, a1, b0), W(F, a1, b1), W(F, a0, b1)], ns: P2[] = [Wd(F, 0, -1), Wd(F, 1, 0), Wd(F, 0, 1), Wd(F, -1, 0)], ls = [Wf, b1 - b0, Wf, b1 - b0];
      for (let e = 0; e < 4; e++) geo(t, m).wall(c[e], c[(e + 1) % 4], y0, y1, ns[e], 0, ls[e] / s, y0 / s, y1 / s, k);
    };
    // what's solid is what's drawn: the rooms as a box (roof and all), the porch slab low enough to hop up on
    C.addPoly([W(F, a0, body.b0), W(F, a1, body.b0), W(F, a1, body.b1), W(F, a0, body.b1)].flat(), (kind === 'four' ? 6.4 : 3.3) + 3.5);
    // foundation band, walls
    box4(body.b0, body.b1, 0, sill, 'paint', col('#9a948a'));
    if (kind === 'four') { box4(body.b0, body.b1, sill, sill + 3.1, 'brick', wallK); box4(body.b0, body.b1, sill + 3.1, eave, 'siding', sidK, 3.2); }
    else box4(body.b0, body.b1, sill, eave, wallMat, wallK);
    // windows and the door
    const atl = geo(t, 'atlas');
    const put = (cell: number, a: number, b: number, y: number, w: number, h: number, n: P2, k: THREE.Color = WHITE) => {
      const tx = -n[1], tz = n[0]; // along the face, seen from outside
      const [cx, cz] = W(F, a, b), u = atlasUV(cell), o = 0.04;
      const p0 = [cx - tx * w / 2 + n[0] * o, cz - tz * w / 2 + n[1] * o], p1 = [cx + tx * w / 2 + n[0] * o, cz + tz * w / 2 + n[1] * o];
      atl.quad([p0[0], y, p0[1]], [p1[0], y, p1[1]], [p1[0], y + h, p1[1]], [p0[0], y + h, p0[1]], [u.u0, u.v0], [u.u1, u.v0], [u.u1, u.v1], [u.u0, u.v1], [n[0], 0, n[1]], k);
    };
    const nF = Wd(F, 0, 1), nB = Wd(F, 0, -1), nR = Wd(F, 1, 0), nL = Wd(F, -1, 0);
    const doorA = kind === 'gable' || kind === 'four' ? -Wf * 0.12 : kind === 'ranch' ? side * (Wf / 2 - 2.4) : -Wf * 0.18;
    put(AT.door, doorA, body.b1, sill, 1.05, 2.2, nF);
    const floors = kind === 'four' ? [sill + 0.85, sill + 3.1 + 0.8] : [sill + 0.85];
    floors.forEach((y, fi) => {
      // front windows either side of the door (or across, upstairs)
      const slots = fi === 1 ? [-Wf * 0.3, 0, Wf * 0.3] : kind === 'ranch' ? [-side * Wf * 0.12, -side * Wf * 0.34] : [doorA - 1.9, Wf * 0.25];
      for (const a of slots) if (Math.abs(a - doorA) > 1.3 || fi === 1) put(kind === 'ranch' && fi === 0 && a === slots[0] ? AT.picture : AT.hung, a, body.b1, y, kind === 'ranch' && fi === 0 && a === slots[0] ? 2.0 : 1.05, 1.55, nF);
      // the sides and back
      const dd = body.b1 - body.b0, nS = Math.max(1, Math.floor(dd / 3.4));
      for (let k = 0; k < nS; k++) { const b = body.b0 + (dd * (k + 0.5)) / nS; put(AT.hung, a1, b, y, 0.95, 1.45, nR); put(AT.hung, a0, b, y, 0.95, 1.45, nL); }
      put(AT.hung, Wf * 0.2, body.b0, y, 0.95, 1.45, nB);
      // a window unit in one side window now and then
      if (fi === 0 && R() < 0.4) geo(t, 'paint').box(F, a1 + 0.3, body.b0 + dd * 0.5 / nS, y + 0.1, 0.6, 0.42, 0.7, col('#d8d8d2'));
    });
    // roofs
    const rg = geo(t, 'shingle');
    if (kind === 'four') {
      rg.hip(F, a0, a1, body.b0, body.b1, eave, 0.5, 9, 0.5, roofK, 2, geo(t, 'paint'), trim);
      // the chimney
      geo(t, 'brick').box(F, a0 + 1.0, body.b0 + 2, eave - 1, 0.7, 4.2, 0.7, wallK, 1.4);
    } else if (kind === 'ranch') {
      rg.hip(F, a0, a1, body.b0, body.b1, eave, 0.45, 9, 0.4, roofK, 2, geo(t, 'paint'), trim);
    } else {
      const ends = rg.gable(F, a0, a1, body.b0, body.b1, eave, Math.min(3.2, Wf * 0.3), 0.45, true, roofK);
      const sg = geo(t, 'siding');
      for (const e of ends) sg.tri(e.v[0], e.v[1], e.v[2], [0, eave / 3.2], [Wf / 3.2, eave / 3.2], [Wf / 6.4, (eave + 3) / 3.2], e.n, kind === 'gable' ? col('#d8d0c0') : trim);
      put(AT.vent, 0, body.b1 + 0.02, eave + 0.6, 0.9, 0.9, nF);
    }
    // the porch: a slab on a brick or concrete base, posts, a roof
    const pb0 = body.b1, pb1 = front, slab = kind === 'gable' ? col('#b4aea2') : wallK;
    const pa0 = kind === 'ranch' ? (side > 0 ? a1 - Math.min(5, Wf * 0.42) : a0) : a0, pa1 = kind === 'ranch' ? (side > 0 ? a1 : a0 + Math.min(5, Wf * 0.42)) : a1;
    const pm = (pa0 + pa1) / 2, pw = pa1 - pa0;
    geo(t, kind === 'gable' ? 'paint' : wallMat).box(F, pm, (pb0 + pb1) / 2, 0, pw, sill, pb1 - pb0, slab, 1.4);
    C.addPoly([W(F, pa0, pb0), W(F, pa1, pb0), W(F, pa1, pb1), W(F, pa0, pb1)].flat(), sill);
    // steps down to the walk
    for (let s = 0; s < 3; s++) geo(t, 'paint').box(F, kind === 'ranch' ? pm : doorA, pb1 + 0.25 + s * 0.3, 0, 1.6, sill - s * (sill / 3), 0.3, col('#b4aea2'));
    const postH = 2.6, py = sill;
    const nPost = kind === 'ranch' ? 3 : Math.max(3, Math.round(pw / 2.6) + 1);
    for (let k = 0; k < nPost; k++) {
      const a = pa0 + 0.25 + ((pw - 0.5) * k) / (nPost - 1);
      { const [x, z] = W(F, a, pb1 - 0.3); C.addCircle(x, z, kind === 'four' ? 0.35 : 0.15); }
      if (kind === 'lace' || kind === 'gable') {
        // ornamental iron: a pair of lace panels crossed, so it reads from any side
        const k2 = kind === 'gable' ? col('#202020') : WHITE;
        put(AT.lace, a, pb1 - 0.3, py, 0.9, postH, nF, k2); put(AT.lace, a, pb1 - 0.3, py, 0.9, postH, nB, k2);
        const [x, z] = W(F, a, pb1 - 0.3); geo(t, 'paint').cyl(x, py, z, 0.05, 0.05, postH, 5, k2);
      } else if (kind === 'four') {
        geo(t, 'brick').box(F, a, pb1 - 0.35, py, 0.55, 1.1, 0.55, wallK, 1.4);
        geo(t, 'paint').box(F, a, pb1 - 0.35, py + 1.1, 0.25, postH - 1.1, 0.25, trim);
      } else geo(t, 'paint').box(F, a, pb1 - 0.3, py, 0.16, postH, 0.16, trim);
    }
    // porch railings on the lace houses (white pipe)
    if (kind === 'lace') for (const sd of [-1, 1]) geo(t, 'paint').box(F, sd * (pw / 2 - 0.9), pb1 - 0.3, py + 0.85, 1.6, 0.05, 0.05, WHITE);
    const pTop = py + postH;
    if (kind === 'ranch') {
      // a front gable over the corner porch, white siding in the triangle with a vent
      const ends = geo(t, 'shingle').gable(F, pa0, pa1, pb0 - 1.5, pb1, pTop, 1.4, 0.3, true, roofK);
      const sg = geo(t, 'siding');
      for (const e of ends) sg.tri(e.v[0], e.v[1], e.v[2], [0, 0], [pw / 3.2, 0], [pw / 6.4, 0.45], e.n, trim);
      geo(t, 'paint').box(F, pm, pb1 - 0.1, pTop - 0.3, pw, 0.3, 0.2, trim);
      put(AT.vent, pm, pb1 + 0.02, pTop + 0.25, 0.6, 0.7, nF);
    } else {
      // a low hip roof across the porch, tucked under the main eave
      geo(t, 'shingle').hip(F, pa0, pa1, pb0 - 0.6, pb1, pTop, 0.32, 9, 0.35, roofK, 2, geo(t, 'paint'), trim);
    }
  }

  // =====================================================================
  // 5. Historic Melrose School, now the Orange Mound library: 843 Dallas St (1938 building, from Jack's photos of
  // 5 Dec 2026). Three stories of red brick with big black steel sash, a limestone entry tower in the middle of the
  // Dallas front with MELROSE carved at the top and stepped corners, a limestone portico over three wood doors,
  // end pavilions, and the lawn: a walk along the front, the round planter in a ring of walk, the shade trees
  {
    const bi = D.buildings.findIndex((b) => b.n && /^Memphis Public Libraries Orange Mound Branch$/.test(b.n));
    const DALLAS = roadsNamed(/^Dallas Street$/);
    if (bi >= 0 && DALLAS.length) {
      skip.add(bi);
      const p = D.buildings[bi].p, n = p.length / 2, ccw = signedArea(p) > 0;
      const [cx, cz] = centroid(p);
      // the front faces Dallas: the side of the outline's rectangle that looks most toward the street
      const o = orientedRect(p), q = nearestOn(DALLAS.map((r) => r.p), cx, cz);
      let nx = q.x - cx, nz = q.z - cz; { const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; }
      { const ax = Math.cos(o.yaw), az = Math.sin(o.yaw), d1 = nx * ax + nz * az, d2 = -nx * az + nz * ax;
        if (Math.abs(d1) > Math.abs(d2)) { nx = Math.sign(d1) * ax; nz = Math.sign(d1) * az; } else { nx = -Math.sign(d2) * az; nz = Math.sign(d2) * ax; } }
      const F0 = frame(cx, cz, nx, nz);
      const la = (x: number, z: number) => (x - cx) * F0.ux + (z - cz) * F0.uz, lb = (x: number, z: number) => (x - cx) * nx + (z - cz) * nz;
      const V = (k: number): P2 => [p[((k % n) + n) % n * 2], p[((k % n) + n) % n * 2 + 1]];
      // the edges, each with its outward normal; the ones facing Dallas sorted into wings, pavilions and the tower
      type Ed = { p0: P2; p1: P2; L: number; on: P2; front: boolean; a0: number; a1: number; b: number };
      const eds: Ed[] = [];
      let amin = Infinity, amax = -Infinity;
      for (let e = 0; e < n; e++) {
        const p0 = V(e), p1 = V(e + 1), L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); if (L < 0.05) continue;
        let ox = (p1[1] - p0[1]) / L, oz = -(p1[0] - p0[0]) / L; if (!ccw) { ox = -ox; oz = -oz; }
        const front = ox * nx + oz * nz > 0.9, a0 = la(p0[0], p0[1]), a1 = la(p1[0], p1[1]);
        eds.push({ p0, p1, L, on: [ox, oz], front, a0: Math.min(a0, a1), a1: Math.max(a0, a1), b: lb((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2) });
        amin = Math.min(amin, a0); amax = Math.max(amax, a0);
      }
      const fronts = eds.filter((e) => e.front);
      const amid = (amin + amax) / 2;
      const towerE = fronts.find((e) => e.a0 < amid && e.a1 > amid && e.L < 14) ?? null;
      const tc = towerE ? (towerE.a0 + towerE.a1) / 2 : amid, ta0 = towerE?.a0 ?? tc - 4.4, ta1 = towerE?.a1 ?? tc + 4.4, Bt = towerE?.b ?? 2.3;
      const wings = fronts.filter((e) => e !== towerE && e.a0 > amin + 1 && e.a1 < amax - 1);
      const Bw = wings.length ? Math.max(...wings.map((e) => e.b)) : Bt - 2.3;
      // heights (the map gives 9 m; it's three tall school stories and a parapet, 14 m, from the photos)
      const TOP = 14.2, ROOF = 13.6, BASE = 0.45, COPE = 0.35, TOWER = 13.0;
      const FLOORS: [number, number][] = [[0.6, 3.3], [4.8, 7.85], [9.05, 12.25]];
      const STONE = col('#d9d2c2'), DARK = col('#2a2420');

      // materials (the building's own; walls stand level on their footing, the lawn drapes on the ground)
      const glassDay = melroseGlass(false), glassLit = melroseGlass(true);
      const win = (k: number) => glow(new THREE.MeshStandardMaterial({ map: glassDay, emissive: '#ffffff', emissiveMap: glassLit, roughness: 0.22, metalness: 0.35 }), 0, k);
      const ent = melroseEntry();
      const MM = {
        brick: M.brick, paint: M.paint, metal: M.metal, lamp: M.lamp,
        winLit: win(0.95), winDark: win(0.06),
        entry: glow(new THREE.MeshStandardMaterial({ map: ent.map, emissive: '#ffffff', emissiveMap: ent.lit, roughness: 0.6 }), 0, 0.9),
        stone: new THREE.MeshStandardMaterial({ map: melroseStone(ta1 - ta0 + 0.12, 16.4 - TOWER), roughness: 0.85 }),
        roof: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
      };
      const gs: Record<string, G> = {};
      const mg = (k: keyof typeof MM) => (gs[k] ??= new G());
      const R = rng(1914);

      // one wall with its window openings: brick round them, a reveal into each, the steel sash set back in it, a
      // limestone sill under it, a little vent in the spandrel under the big ones; limestone base and coping
      type Op = { d0: number; d1: number; y0: number; y1: number; big: boolean };
      const wallWith = (e: Ed, top: number, ops: Op[], cope = true) => {
        const { p0, p1, L, on } = e, tx = (p1[0] - p0[0]) / L, tz = (p1[1] - p0[1]) / L;
        const at2 = (d: number, b = 0): P2 => [p0[0] + tx * d + on[0] * b, p0[1] + tz * d + on[1] * b];
        const bt = cope ? top - COPE : top;
        const brickQ = (d0: number, d1: number, y0: number, y1: number) => { if (d1 - d0 > 0.01 && y1 - y0 > 0.01) mg('brick').wall(at2(d0), at2(d1), y0, y1, on, d0 / 1.4, d1 / 1.4, y0 / 1.4, y1 / 1.4); };
        mg('paint').wall(at2(0), at2(L), 0, BASE, on, 0, 1, 0, 1, STONE);
        if (cope) mg('paint').wall(at2(0), at2(L), bt, top, on, 0, 1, 0, 1, STONE);
        // columns of openings, left to right
        const cols = new Map<string, Op[]>();
        for (const op of ops) { const k = `${op.d0.toFixed(2)}:${op.d1.toFixed(2)}`; (cols.get(k) ?? cols.set(k, []).get(k)!).push(op); }
        const cl = [...cols.values()].sort((a, b) => a[0].d0 - b[0].d0);
        let d = 0;
        for (const c of cl) {
          const d0 = c[0].d0, d1 = c[0].d1; brickQ(d, d0, BASE, bt);
          c.sort((a, b) => a.y0 - b.y0);
          let y = BASE;
          for (const op of c) {
            brickQ(d0, d1, y, op.y0); y = op.y1;
            const RV = 0.22, a = at2(d0), b = at2(d1), ai = at2(d0, -RV), bi2 = at2(d1, -RV), rk = col('#b89a90');
            // the reveal: head, jambs, and the stone sill's slope at the bottom
            mg('brick').quad([a[0], op.y1, a[1]], [b[0], op.y1, b[1]], [bi2[0], op.y1, bi2[1]], [ai[0], op.y1, ai[1]], [0, 0], [(d1 - d0) / 1.4, 0], [(d1 - d0) / 1.4, 0.15], [0, 0.15], [0, -1, 0], rk);
            mg('brick').wall(a, ai, op.y0, op.y1, [tx, tz], 0, 0.15, op.y0 / 1.4, op.y1 / 1.4, rk);
            mg('brick').wall(b, bi2, op.y0, op.y1, [-tx, -tz], 0, 0.15, op.y0 / 1.4, op.y1 / 1.4, rk);
            mg('paint').quad([a[0], op.y0, a[1]], [b[0], op.y0, b[1]], [bi2[0], op.y0, bi2[1]], [ai[0], op.y0, ai[1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], STONE);
            const secs = op.big ? Math.max(1, Math.round((d1 - d0) / 1.9)) : 0.5;
            mg(R() < 0.55 ? 'winLit' : 'winDark').wall(ai, bi2, op.y0, op.y1, on, 0, secs, 0, 1);
            // the sill
            const sa = at2(d0 - 0.1, 0.08), sb = at2(d1 + 0.1, 0.08), s0 = at2(d0 - 0.1), s1 = at2(d1 + 0.1), sy = op.y0 - 0.12;
            mg('paint').wall(sa, sb, sy, op.y0, on, 0, 1, 0, 1, STONE);
            mg('paint').quad([s0[0], op.y0, s0[1]], [s1[0], op.y0, s1[1]], [sb[0], op.y0, sb[1]], [sa[0], op.y0, sa[1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], STONE);
            for (const [u0, u1] of [[d0 - 0.1, d0 - 0.1], [d1 + 0.1, d1 + 0.1]]) { const i0 = at2(u0), o0 = at2(u1, 0.08); mg('paint').wall(i0, o0, sy, op.y0, [tx * (u0 < d0 ? -1 : 1), tz * (u0 < d0 ? -1 : 1)], 0, 1, 0, 1, STONE); }
            // a vent slot in the brick under the upper windows
            if (op.big && op.y0 > 2) { const m = (d0 + d1) / 2; mg('paint').wall(at2(m - 0.3, 0.01), at2(m + 0.3, 0.01), op.y0 - 0.7, op.y0 - 0.5, on, 0, 1, 0, 1, DARK); }
          }
          brickQ(d0, d1, y, bt); d = d1;
        }
        brickQ(d, L, BASE, bt);
        // the parapet's inside face, above the roof
        if (top > ROOF + 0.05) mg('brick').wall(at2(L), at2(0), ROOF, top, [-on[0], -on[1]], 0, L / 1.4, ROOF / 1.4, top / 1.4, col('#c8b0a8'));
      };
      const opsAt = (cols: [number, number, boolean][], floors = FLOORS) => cols.flatMap(([d0, d1, big]) => floors.map(([y0, y1]) => ({ d0, d1, y0, y1, big })));

      for (const e of eds) {
        if (e === towerE) {
          // floors two and three: one wide window; the ground floor is the portico
          const L = e.L, w2 = Math.min(5.6, L - 2.4);
          wallWith(e, TOWER, opsAt([[(L - w2) / 2, (L + w2) / 2, true]], FLOORS.slice(1)), false);
          continue;
        }
        if (wings.includes(e)) {
          // from the tower out: a pair of narrow stair windows, two wide banks of sash, one narrow window, the pavilion
          const L = e.L, nearP0 = Math.abs((e.a0 + e.a1) / 2 - tc) > 0 && Math.abs(la(e.p0[0], e.p0[1]) - tc) < Math.abs(la(e.p1[0], e.p1[1]) - tc);
          const big = Math.max(2, (L - 9.9) / 2);
          const s: [number, number, boolean][] = L < 14 ? [[(L - 2.5) / 2, (L - 1.5) / 2 + 0.5, false], [(L + 0.5) / 2, (L + 2.5) / 2, false]] : [
            [1.0, 2.0, false], [2.5, 3.5, false], [4.9, 4.9 + big, true], [6.5 + big, 6.5 + 2 * big, true], [7.9 + 2 * big, 8.9 + 2 * big, false]];
          wallWith(e, TOP, opsAt(s.map(([a, b, k]) => (nearP0 ? [a, b, k] : [L - b, L - a, k]) as [number, number, boolean])));
          continue;
        }
        if (e.front && e.L > 4) { wallWith(e, TOP, opsAt([[e.L / 2 - 0.55, e.L / 2 + 0.55, false]])); continue; } // a pavilion: one narrow window a floor
        if (e.L < 4) { wallWith(e, TOP, []); continue; }
        // the sides and the back: banks of sash in a steady rhythm
        const bays = Math.max(1, Math.floor(e.L / 4.4)), m0 = (e.L - bays * 4.4) / 2;
        wallWith(e, TOP, opsAt(Array.from({ length: bays }, (_, k) => [m0 + k * 4.4 + 0.8, m0 + k * 4.4 + 3.6, true] as [number, number, boolean])));
      }
      // the flat roof, light grey membrane, a few units on it
      {
        const pts: THREE.Vector2[] = []; for (let k = 0; k < n; k++) pts.push(new THREE.Vector2(p[k * 2], p[k * 2 + 1]));
        try { for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) mg('roof').tri([pts[a].x, ROOF, pts[a].y], [pts[b].x, ROOF, pts[b].y], [pts[c].x, ROOF, pts[c].y], [0, 0], [1, 0], [0, 1], [0, 1, 0], col('#c9c8c2')); } catch { /* open top */ }
        for (const [a, b, w, d] of [[tc - 14, Bw - 6, 3.2, 2.2], [tc + 12, Bw - 5, 2.4, 2.4], [tc - 2, Bw - 9, 4.0, 1.8]]) mg('roof').box(F0, a, b, ROOF, w, 1.3, d, col('#b0b4b4'));
      }
      // the tower above the brick: limestone round three sides (MELROSE carved on the front), the corners stepped up
      {
        const w = ta1 - ta0 + 0.12, b0 = Bw - 5, b1 = Bt + 0.06, ac = (ta0 + ta1) / 2;
        mg('paint').box(F0, ac, (b0 + b1) / 2, TOWER, w, 16.4 - TOWER, b1 - b0, STONE);
        const f0 = W(F0, ac - w / 2, b1 + 0.01), f1 = W(F0, ac + w / 2, b1 + 0.01);
        mg('stone').wall(f0, f1, TOWER, 16.4, [nx, nz], 1, 0, 0, 1);
        for (const sd of [-1, 1]) mg('paint').box(F0, ac + sd * (w / 2 - 0.7), (b0 + b1) / 2, 16.4, 1.4, 0.85, b1 - b0 - 0.1, STONE);
        mg('paint').box(F0, ac, (b0 + b1) / 2 - 0.1, 16.4, w - 2.8, 0.4, b1 - b0 - 0.3, STONE);
        mg('paint').box(F0, ac, (b0 + b1) / 2, 16.4, w + 0.1, 0.12, b1 - b0 + 0.1, col('#cfc8b8'));
        // brick pilasters up the tower's front corners
        for (const sd of [-1, 1]) mg('brick').box(F0, ac + sd * (w / 2 - 0.5), Bt + 0.09, BASE, 0.9, TOWER - BASE, 0.2, col('#d8b8ae'), 1.4);
      }
      // the portico: limestone piers and a deep canopy over the triple doors; trash cans out front
      {
        const B = Bt + 0.02, pierA = 2.85;
        mg('paint').box(F0, tc, B + 0.01, 0, 4.3, 3.6, 0.04, STONE); // the stone round the doors
        const d0 = W(F0, tc - 1.85, B + 0.06), d1 = W(F0, tc + 1.85, B + 0.06);
        mg('entry').wall(d0, d1, 0.12, 3.3, [nx, nz], 1, 0, 0, 1); // u runs right to left as you face it
        for (const sd of [-1, 1]) {
          mg('paint').box(F0, tc + sd * pierA, B + 0.6, 0, 1.4, 3.6, 1.2, STONE);
          const [px, pz] = W(F0, tc + sd * pierA, B + 0.6); C.addCircle(px, pz, 0.75);
          // a black slatted can beside each pier
          const [kx, kz] = W(F0, tc + sd * 1.55, B + 1.5); mg('metal').cyl(kx, 0, kz, 0.3, 0.32, 0.95, 10, col('#1c1c1e')); C.addCircle(kx, kz, 0.35);
        }
        mg('paint').box(F0, tc, B + 0.65, 3.6, 7.2, 1.25, 1.3, STONE, 1, true);
        mg('paint').box(F0, tc, B + 0.65, 4.85, 7.4, 0.1, 1.4, col('#cfc8b8'));
        mg('lamp').box(F0, tc, B + 0.7, 3.56, 1.2, 0.04, 0.3, WHITE);
        // the landing
        mg('paint').box(F0, tc, B + 1.4, 0, 7.6, 0.14, 2.8, col('#d2cfc8'));
      }
      for (const [k, g] of Object.entries(gs)) {
        const me = g.build(MM[k as keyof typeof MM], shadow && !k.startsWith('win') && k !== 'entry');
        me.userData.rigid = true; root.add(me); parts.push(me);
      }

      // ---- the lawn and its walks, draped on the ground
      const dd = lb(q.x, q.z), halfW = (DALLAS.find((r) => nearestOn([r.p], q.x, q.z).d < 1)?.w ?? 9) / 2;
      const lawnEnd = dd - halfW - 2.3;
      const lawnImg = A?.surf.grass?.color ?? null;
      const lawnMap = lawnImg ? (() => { const t = new THREE.Texture(lawnImg); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; })() : null;
      const lawnM = new THREE.MeshStandardMaterial({ map: lawnMap, color: lawnMap ? '#a8d080' : '#5e8a3a', roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
      const lawn = new G(), walk = new G();
      const flat = (g: G, pts: P2[], y: number, s = 4) => { const v = pts.map((pp) => [pp[0], y, pp[1]]); g.quad(v[0], v[1], v[2], v[3], [pts[0][0] / s, pts[0][1] / s], [pts[1][0] / s, pts[1][1] / s], [pts[2][0] / s, pts[2][1] / s], [pts[3][0] / s, pts[3][1] / s], [0, 1, 0]); };
      const rect = (g: G, a0: number, a1: number, b0: number, b1: number, y: number) => flat(g, [W(F0, a0, b0), W(F0, a1, b0), W(F0, a1, b1), W(F0, a0, b1)], y);
      if (lawnEnd > Bw + 8) {
        rect(lawn, amin - 1, amax + 1, Bw, lawnEnd, 0.02);
        // along the front, out past the pavilions
        rect(walk, amin + 0.5, amax - 0.5, Bw + 4.2, Bw + 5.6, 0.04);
        // from the doors out to the ring round the planter, and on from the ring to the street, bending a little south
        const rc = Bw + 10.2, Ro = 3.7, Ri = 2.4;
        rect(walk, tc - 1.7, tc + 1.7, Bt + 0.5, rc - Ro + 0.4, 0.04);
        flat(walk, [W(F0, tc - 1.3, rc + Ro - 0.4), W(F0, tc + 1.3, rc + Ro - 0.4), W(F0, tc - 1.6, lawnEnd + 0.6), W(F0, tc - 4.2, lawnEnd + 0.6)], 0.04);
        const [rx, rz] = W(F0, tc, rc), segs = 36;
        for (let k = 0; k < segs; k++) {
          const a0 = (k / segs) * Math.PI * 2, a1 = ((k + 1) / segs) * Math.PI * 2;
          const P = (r: number, a: number): P2 => [rx + Math.cos(a) * r, rz + Math.sin(a) * r];
          flat(walk, [P(Ri, a0), P(Ri, a1), P(Ro, a1), P(Ro, a0)], 0.05);
        }
        // the round concrete planter in the middle
        const pl = new G(), PK = col('#c4c0b8');
        pl.cyl(rx, 0, rz, 1.65, 1.65, 0.5, 28, PK);
        for (let k = 0; k < 28; k++) { const a0 = (k / 28) * Math.PI * 2, a1 = ((k + 1) / 28) * Math.PI * 2; pl.tri([rx, 0.5, rz], [rx + Math.cos(a0) * 1.65, 0.5, rz + Math.sin(a0) * 1.65], [rx + Math.cos(a1) * 1.65, 0.5, rz + Math.sin(a1) * 1.65], [0, 0], [1, 0], [0, 1], [0, 1, 0], col('#b0aca4')); }
        C.addCircle(rx, rz, 1.75);
        const plm = pl.build(M.paint, shadow); root.add(plm); parts.push(plm);
        const lm = lawn.build(lawnM, false), wm = walk.build(M.walk, false); root.add(lm, wm); parts.push(lm, wm);
        // the shade trees in the lawn, clear of the walks and the marker
        const kit = makeTreeKit(lowSpec);
        const trees = [[tc + 8.5, Bw + 11.5], [tc - 7, Bw + 12.5], [tc - 21, Bw + 11], [tc + 21, Bw + 10.5]]
          .filter(([, b]) => b < lawnEnd - 1).map(([a, b], i) => { const [x, z] = W(F0, a, b); C.addCircle(x, z, 0.45); return { x, z, kind: 'oak' as const, scale: 0.95 + (i % 2) * 0.15, yaw: i * 1.7, tint: (i * 0.29) % 1 }; });
        for (const t of kit.bake(trees, shadow)) root.add(t);
        spots.melrose = { x: W(F0, tc, lawnEnd - 1)[0], z: W(F0, tc, lawnEnd - 1)[1], yaw: Math.atan2(-nx, -nz) };
      }
    }
  }

  // ---------- roof rectangles: cover a rectilinear outline with a few overlapping rectangles (greedy, on a 1 m grid
  // in the outline's own axes). Little jogs under 3 m are left to the overhang.
  function roofRects(p: number[], portico: P2[]): [number, number, number, number, number][] {
    const o = orientedRect(p), c = Math.cos(o.yaw), s = Math.sin(o.yaw);
    const toL = (x: number, z: number): P2 => [(x - o.cx) * c + (z - o.cz) * s, -(x - o.cx) * s + (z - o.cz) * c];
    const lp: number[] = []; for (let k = 0; k < p.length; k += 2) lp.push(...toL(p[k], p[k + 1]));
    const pl: number[] = []; for (const q of portico) pl.push(...toL(q[0], q[1]));
    const st = 2, nx = Math.ceil(o.w / st), nz = Math.ceil(o.d / st);
    const grid: boolean[] = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = -o.w / 2 + (i + 0.5) * st, z = -o.d / 2 + (j + 0.5) * st;
      // the porte-cochère has its own roof
      let inPort = false; { const xs = [pl[0], pl[2], pl[4], pl[6]], zs = [pl[1], pl[3], pl[5], pl[7]]; inPort = x > Math.min(...xs) && x < Math.max(...xs) && z > Math.min(...zs) && z < Math.max(...zs); }
      grid.push(inside(lp, x, z) && !inPort);
    }
    const used = new Uint8Array(grid.length), out: [number, number, number, number, number][] = [];
    // prefix sums of the cells not yet covered, so a rectangle's fresh count is four lookups
    const S = new Float64Array((nx + 1) * (nz + 1));
    const sums = () => { for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) S[(j + 1) * (nx + 1) + i + 1] = (grid[j * nx + i] && !used[j * nx + i] ? 1 : 0) + S[j * (nx + 1) + i + 1] + S[(j + 1) * (nx + 1) + i] - S[j * (nx + 1) + i]; };
    const freshIn = (i0: number, j0: number, i1: number, j1: number) => S[j1 * (nx + 1) + i1] - S[j0 * (nx + 1) + i1] - S[j1 * (nx + 1) + i0] + S[j0 * (nx + 1) + i0];
    for (let pass = 0; pass < 8; pass++) {
      sums();
      // the biggest all-inside rectangle that still covers something uncovered
      let best = { a: 0, i0: 0, j0: 0, i1: 0, j1: 0 };
      for (let j0 = 0; j0 < nz; j0++) for (let i0 = 0; i0 < nx; i0++) {
        if (!grid[j0 * nx + i0]) continue;
        let maxI = nx;
        for (let j1 = j0; j1 < nz; j1++) {
          let i1 = i0; while (i1 < maxI && grid[j1 * nx + i1]) i1++;
          maxI = i1; if (maxI === i0) break;
          const fresh = freshIn(i0, j0, maxI, j1 + 1);
          const a = fresh * Math.min(maxI - i0, j1 - j0 + 1) ** 0.25;
          if (a > best.a && maxI - i0 >= 2 && j1 - j0 + 1 >= 2) best = { a, i0, j0, i1: maxI, j1: j1 + 1 };
        }
      }
      if (best.a < 8) break;
      for (let jj = best.j0; jj < best.j1; jj++) for (let ii = best.i0; ii < best.i1; ii++) used[jj * nx + ii] = 1;
      const lx = -o.w / 2 + ((best.i0 + best.i1) / 2) * st, lz = -o.d / 2 + ((best.j0 + best.j1) / 2) * st;
      out.push([o.cx + lx * c - lz * s, o.cz + lx * s + lz * c, (best.i1 - best.i0) * st, (best.j1 - best.j0) * st, o.yaw]);
    }
    return out;
  }
  // ---------- put the tiles together
  for (const tl of tiles.values()) for (const [k, g] of Object.entries(tl)) {
    if (g.empty) continue;
    const m = (M as Record<string, THREE.Material>)[k];
    const me = g.build(m, shadow && k !== 'walk' && k !== 'atlas' && k !== 'chain');
    root.add(me); parts.push(me);
  }

  return {
    root, skip, solid, spots, keepClear,
    setNight(n: number) {
      for (const [m, d, nn] of nightMats) m.emissiveIntensity = d + (nn - d) * n;
      if (stadium.pool) { (stadium.pool.material as THREE.MeshBasicMaterial).opacity = n * 0.35; stadium.pool.visible = n > 0.02; }
    },
    update(x: number, z: number) {
      for (const me of parts) { const s = me.geometry.boundingSphere!; me.visible = Math.hypot(s.center.x - x, s.center.z - z) < 700 + s.radius; }
    },
  };
}
