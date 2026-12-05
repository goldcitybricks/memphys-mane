// MINGLEWOOD HALL: the music hall at 1555 Madison Avenue, Midtown, on the corner lot at South Willett Street.
// Modeled and painted by hand from Jack's eight reference photos (5 Dec 2026). No photo pixels are used.
//
// What's here (x runs east, z runs south, one unit is one meter; the frame below runs u east along Madison, v south):
//   - the long two-story 1920s dark red brick front on Madison: the hall's west half with green roll-up doors under
//     green canvas awnings, the two-story east half with its rows of windows, limestone belt courses, stone caps on
//     the piers and the diamond-and-cross panels at the parapet corners
//   - LED marquee signs on the front (a box at each end, a three-sided tower in the middle), lit by day, brighter at night
//   - the raised concrete plinth with its black steel railing, over a brick-paved sidewalk
//   - the steel billboards on the roof (a V over the hall, a single one on the fly tower), with MEMPHYS and in-game ads
//   - the taller brick fly tower block toward the east end, and the chimney behind it
//   - the lower east wing facing the parking lot, with the ENTRANCE arch over glass doors up a few steps
//   - in the lot: the giant sunburst electric guitar in its brick planter, and the black steel plaza arch sign with
//     the round monogram (its tenant boards carry made-up names, not the real tenants)
//
// The name is in one place (NAMES) so it can be swapped for a game name without touching the rest.
// The OpenStreetMap building is drawn here instead of by real.ts (real.ts skips anything in `replaced`); its map
// outline stays the collider.
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';

type V2 = [number, number];

// every name the landmark shows: change these to rename it in the game
export const NAMES = {
  osm: 'Minglewood Hall', // the map's name for the building (how it's found)
  hall: 'MINGLEWOOD HALL', // the venue
  plaza: 'MINGLEWOOD PLAZA', // the arch over the lot
  mono: 'MW', // the round monogram on the arch, the headstock and the marquees
  // the arch's tenant boards (made up: none of these is a real business)
  boards: [['THE FLIP SIDE', 'MEMPHYS WATER CO.', 'DEEP CUT RECORDS'], ['TWELVE-BAR LOUNGE', 'RE-SPIN VINTAGE']] as string[][],
};

export interface Minglewood {
  root: THREE.Group;
  replaced: Set<number>; // OSM buildings drawn here, which the chunk builder must skip
  setNight(n: number): void;
  glows: [THREE.Material, number, number][];
  // spots to look from (for testing): out on Madison at the front, in the lot at the guitar, at the arch
  spots: { name: string; x: number; z: number; yaw: number }[];
}

function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function canvas(w: number, h: number) {
  const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(w)); c.height = Math.max(2, Math.round(h));
  return [c, c.getContext('2d')!] as const;
}
function ctex(c: HTMLCanvasElement, aniso = 8) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; }
const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });

// the palette, picked off the photos
const K = {
  brick: ['#5a2a20', '#64301f', '#4e261c', '#6c3624', '#58291e', '#482219', '#733a28', '#5e2c21', '#7a4030', '#523024'],
  mortar: '#7a6a5e',
  stone: '#cfc6b2', stoneDark: '#a8a090',
  conc: '#b4b0a8', concDark: '#9a968e',
  awning: '#2f5a3a', awningHi: '#3d6e48', awningLo: '#26492f',
  door: '#4c6448', doorHi: '#5a7454', doorLo: '#3e5439',
  steel: '#1c1e20',
  glassTop: '#3a4650', glassBot: '#161a1e',
  water: '#1a5fb4', waterHi: '#1a8fe0',
};
const FONT = '"Arial Black", Impact, Arial, sans-serif';

// ---------- painting a wall: meters in, pixels out (s along the wall from the viewer's left, y up from the ground)
class Paint {
  c: HTMLCanvasElement; g: CanvasRenderingContext2D;
  lc: HTMLCanvasElement; l: CanvasRenderingContext2D; // the night glow, half size, same coordinates
  R: () => number;
  constructor(public len: number, public H: number, public px: number, seed: number) {
    [this.c, this.g] = canvas(len * px, H * px);
    [this.lc, this.l] = canvas((len * px) / 2, (H * px) / 2);
    this.l.fillStyle = '#000'; this.l.fillRect(0, 0, this.lc.width, this.lc.height); this.l.scale(0.5, 0.5);
    this.R = rng(seed);
  }
  X(s: number) { return s * this.px; }
  Y(y: number) { return (this.H - y) * this.px; }
  rect(s0: number, y0: number, s1: number, y1: number, fill: string | CanvasGradient, g: CanvasRenderingContext2D = this.g) {
    g.fillStyle = fill; g.fillRect(this.X(s0), this.Y(y1), (s1 - s0) * this.px, (y1 - y0) * this.px);
  }
  lit(s0: number, y0: number, s1: number, y1: number, fill: string) { this.rect(s0, y0, s1, y1, fill, this.l); }
  // running-bond brick, every brick its own shade
  brick(s0: number, y0: number, s1: number, y1: number, pal = K.brick) {
    const g = this.g, px = this.px, ch = 0.0775 * px, bl = 0.215 * px, m = Math.max(0.4, ch * 0.12);
    g.save(); g.beginPath(); g.rect(this.X(s0), this.Y(y1), (s1 - s0) * px, (y1 - y0) * px); g.clip();
    g.fillStyle = K.mortar; g.fillRect(this.X(s0), this.Y(y1), (s1 - s0) * px, (y1 - y0) * px);
    let row = 0;
    for (let y = this.Y(y0); y > this.Y(y1) - ch; y -= ch, row++) {
      const off = (row % 2) * bl * 0.5;
      for (let x = this.X(s0) - off - bl; x < this.X(s1); x += bl) {
        g.fillStyle = pal[Math.floor(this.R() * pal.length)];
        g.fillRect(x + m, y - ch + m, bl - m * 2, ch - m * 2);
        if (this.R() < 0.15) { g.fillStyle = this.R() < 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,220,190,0.07)'; g.fillRect(x + m, y - ch + m, bl - m * 2, ch - m * 2); }
      }
    }
    g.restore();
  }
  stone(s0: number, y0: number, s1: number, y1: number, col = K.stone) {
    this.rect(s0, y0, s1, y1, col);
    this.rect(s0, y0, s1, y0 + Math.min(0.03, (y1 - y0) * 0.2), 'rgba(0,0,0,0.2)');
    this.rect(s0, y1 - Math.min(0.025, (y1 - y0) * 0.15), s1, y1, 'rgba(255,255,255,0.18)');
    for (let i = 0; i < (s1 - s0) * (y1 - y0) * 120; i++) { this.g.fillStyle = this.R() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.08)'; this.g.fillRect(this.X(s0 + this.R() * (s1 - s0)), this.Y(y0 + this.R() * (y1 - y0)), 2, 2); }
  }
  diamond(s: number, y: number, rx: number, ry: number, col = K.stone) {
    const g = this.g; g.fillStyle = col; g.beginPath(); g.moveTo(this.X(s), this.Y(y + ry)); g.lineTo(this.X(s + rx), this.Y(y)); g.lineTo(this.X(s), this.Y(y - ry)); g.lineTo(this.X(s - rx), this.Y(y)); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1.5; g.stroke();
  }
  // the diamond-and-cross panel at the parapet corners: a stone frame, a diamond in the middle, a cross each side
  ornament(s0: number, y0: number, w: number, h: number) {
    const cx = s0 + w / 2, cy = y0 + h / 2, t = Math.min(w, h) * 0.08;
    this.stone(s0, y0, s0 + w, y0 + t); this.stone(s0, y0 + h - t, s0 + w, y0 + h);
    this.stone(s0, y0, s0 + t, y0 + h); this.stone(s0 + w - t, y0, s0 + w, y0 + h);
    this.diamond(cx, cy, w * 0.16, h * 0.34);
    this.diamond(cx, cy, w * 0.07, h * 0.15, K.mortar);
    this.diamond(cx, cy, w * 0.045, h * 0.1);
    for (const sx of [-1, 1]) {
      const x = cx + sx * w * 0.32, a = h * 0.09;
      this.stone(x - a * 0.5, cy - h * 0.3, x + a * 0.5, cy + h * 0.3);
      this.stone(x - h * 0.16, cy - a * 0.5, x + h * 0.16, cy + a * 0.5);
    }
    // little stone squares in the frame's corners
    for (const [x, y] of [[s0 + t * 1.8, y0 + t * 1.8], [s0 + w - t * 1.8, y0 + t * 1.8], [s0 + t * 1.8, y0 + h - t * 1.8], [s0 + w - t * 1.8, y0 + h - t * 1.8]]) this.stone(x - t * 0.5, y - t * 0.5, x + t * 0.5, y + t * 0.5);
  }
  glass(s0: number, y0: number, s1: number, y1: number, top = K.glassTop, bot = K.glassBot) {
    const g = this.g, gr = g.createLinearGradient(0, this.Y(y1), 0, this.Y(y0)); gr.addColorStop(0, top); gr.addColorStop(1, bot);
    g.fillStyle = gr; g.fillRect(this.X(s0), this.Y(y1), (s1 - s0) * this.px, (y1 - y0) * this.px);
    g.fillStyle = 'rgba(200,220,235,0.1)'; g.beginPath(); g.moveTo(this.X(s0), this.Y(y1 - (y1 - y0) * 0.1)); g.lineTo(this.X(s0 + (s1 - s0) * 0.5), this.Y(y1)); g.lineTo(this.X(s0 + (s1 - s0) * 0.75), this.Y(y1)); g.lineTo(this.X(s0), this.Y(y0 + (y1 - y0) * 0.3)); g.closePath(); g.fill();
  }
  // a black-framed window of panes, a stone sill; warm light behind it at night (`lit` 0..1)
  window(s0: number, y0: number, s1: number, y1: number, cols: number, rows: number, lit = 0.6) {
    this.rect(s0 - 0.06, y0 - 0.04, s1 + 0.06, y1 + 0.04, '#141414');
    this.glass(s0, y0, s1, y1);
    for (let i = 1; i < cols; i++) { const s = s0 + ((s1 - s0) * i) / cols; this.rect(s - 0.025, y0, s + 0.025, y1, '#141414'); }
    for (let j = 1; j < rows; j++) { const y = y0 + ((y1 - y0) * j) / rows; this.rect(s0, y - 0.025, s1, y + 0.025, '#141414'); }
    this.stone(s0 - 0.12, y0 - 0.16, s1 + 0.12, y0 - 0.04);
    if (lit > 0 && this.R() < lit) this.lit(s0, y0, s1, y1, this.R() < 0.5 ? 'rgba(255,214,150,0.75)' : 'rgba(255,190,120,0.55)');
  }
  // a green roll-up door: slats, a bottom bar, the guides
  rollup(s0: number, y0: number, s1: number, y1: number) {
    this.rect(s0 - 0.1, y0, s1 + 0.1, y1 + 0.1, '#202020');
    this.rect(s0, y0, s1, y1, K.door);
    for (let y = y0; y < y1; y += 0.09) { this.rect(s0, y, s1, y + 0.03, K.doorLo); this.rect(s0, y + 0.03, s1, y + 0.045, K.doorHi); }
    this.rect(s0, y0, s1, y0 + 0.08, '#2a3428');
    this.rect(s0, y0, s1, y0 + 0.9, 'rgba(30,24,16,0.18)');
  }
  // an ornamental black steel gate in a bay
  gate(s0: number, y0: number, s1: number, y1: number) {
    this.rect(s0, y0, s1, y1, '#161a1c');
    this.glass(s0 + 0.1, y0 + 0.1, s1 - 0.1, y1 - 0.1, '#2a2e30', '#101214');
    for (let s = s0 + 0.1; s < s1; s += 0.13) this.rect(s, y0, s + 0.03, y1, '#0c0c0c');
    this.rect(s0, y1 - 0.25, s1, y1 - 0.2, '#0c0c0c'); this.rect(s0, y0 + 0.3, s1, y0 + 0.35, '#0c0c0c');
    const g = this.g; g.strokeStyle = '#0c0c0c'; g.lineWidth = 0.035 * this.px;
    g.beginPath(); g.arc(this.X((s0 + s1) / 2), this.Y(y1 - 0.25), ((s1 - s0) / 2) * this.px, Math.PI, 0); g.stroke();
  }
  text(str: string, s: number, y: number, h: number, col: string, font = FONT, maxW = 99, g: CanvasRenderingContext2D = this.g) {
    g.save(); g.font = `${Math.round(h * this.px)}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = g.measureText(str).width, k = Math.min(1, (maxW * this.px) / w);
    g.translate(this.X(s), this.Y(y)); g.scale(k, 1); g.fillStyle = col; g.fillText(str, 0, 0); g.restore();
  }
  grime(s0: number, s1: number, y0: number, y1: number) {
    const g = this.g, gr = g.createLinearGradient(0, this.Y(y0), 0, this.Y(y1));
    gr.addColorStop(0, 'rgba(26,20,14,0.3)'); gr.addColorStop(1, 'rgba(26,20,14,0)');
    g.fillStyle = gr; g.fillRect(this.X(s0), this.Y(y1), (s1 - s0) * this.px, (y1 - y0) * this.px);
  }
  streaks(s0: number, s1: number, y: number, len: number) {
    for (let i = 0; i < (s1 - s0) * 4; i++) { const s = s0 + this.R() * (s1 - s0), l = len * (0.3 + this.R() * 0.7); const gr = this.g.createLinearGradient(0, this.Y(y), 0, this.Y(y - l)); gr.addColorStop(0, 'rgba(20,16,12,0.2)'); gr.addColorStop(1, 'rgba(20,16,12,0)'); this.g.fillStyle = gr; this.g.fillRect(this.X(s), this.Y(y), 2 + this.R() * 3, l * this.px); }
  }
  // a wall-pack light: a black box, a warm pool on the wall at night
  wallPack(s: number, y: number) {
    this.rect(s - 0.12, y - 0.1, s + 0.12, y + 0.1, '#1a1a1a');
    const g = this.l, gr = g.createRadialGradient(this.X(s), this.Y(y - 0.3), 0, this.X(s), this.Y(y - 0.3), 1.6 * this.px);
    gr.addColorStop(0, 'rgba(255,220,160,0.55)'); gr.addColorStop(1, 'rgba(255,220,160,0)');
    g.fillStyle = gr; g.fillRect(this.X(s - 1.6), this.Y(y + 0.4), 3.2 * this.px, 2.4 * this.px);
    this.lit(s - 0.08, y - 0.1, s + 0.08, y - 0.06, '#fff0d0');
  }
  material(glow: Glow, day = 0.12, night = 1.25) {
    const map = ctex(this.c), lit = ctex(this.lc);
    return glow(std({ map, emissive: '#ffffff', emissiveMap: lit, roughness: 0.86 }), day, night);
  }
}
type Glow = (m: THREE.MeshStandardMaterial, day: number, night: number) => THREE.MeshStandardMaterial;

// a frame along a wall: from a (the viewer's left as they face it) to b; local x runs a->b, z out of the wall, y up
function along(a: V2, b: V2, off = 0) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), t: V2 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], n: V2 = [-t[1], t[0]];
  const g = new THREE.Group(); g.position.set(a[0] + n[0] * off, 0, a[1] + n[1] * off); g.rotation.y = Math.atan2(-t[1], t[0]);
  return { g, len, t, n };
}
function box(w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x: number, y: number, z: number, shadow = true) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y + h / 2, z); b.castShadow = shadow; b.receiveShadow = true; return b;
}
// a footprint (u, v) pushed up from y0 to y1: the walls take `side`, the roof `top`
function prism(poly: V2[], y0: number, y1: number, side: THREE.Material, top: THREE.Material) {
  const s = new THREE.Shape(poly.map(([u, v]) => new THREE.Vector2(u, -v)));
  const geo = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2); geo.translate(0, y0, 0);
  const m = new THREE.Mesh(geo, [top, side]); m.castShadow = true; m.receiveShadow = true;
  return m;
}
// stone coping (or a band) along every edge of a footprint, a little proud of the wall
function edging(poly: V2[], y: number, h: number, proud: number, m: THREE.Material, into: THREE.Group, skip: (i: number) => boolean = () => false) {
  let area = 0; for (let i = 0; i < poly.length; i++) { const [a, b] = [poly[i], poly[(i + 1) % poly.length]]; area += a[0] * b[1] - b[0] * a[1]; }
  const sgn = area > 0 ? 1 : -1;
  for (let i = 0; i < poly.length; i++) {
    if (skip(i)) continue;
    const a = poly[i], b = poly[(i + 1) % poly.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 0.5) continue;
    const t: V2 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], n: V2 = [t[1] * sgn, -t[0] * sgn];
    const e = box(len + proud * 2, h, 0.3 + proud, m, 0, y, 0, false), o = (proud - 0.3) / 2;
    e.position.set((a[0] + b[0]) / 2 + n[0] * o, y + h / 2, (a[1] + b[1]) / 2 + n[1] * o);
    e.rotation.y = Math.atan2(-t[1], t[0]);
    into.add(e);
  }
}

// ---------- the build
export function buildMinglewood(D: RealData, C: Colliders, lowSpec: boolean): Minglewood {
  const root = new THREE.Group(); root.name = 'minglewood-hall';
  const replaced = new Set<number>();
  const dayGlow: [THREE.MeshStandardMaterial, number, number][] = [];
  const glow: Glow = (m, day, night) => { dayGlow.push([m, day, night]); m.emissiveIntensity = day; return m; };
  const api: Minglewood = { root, replaced, spots: [], glows: dayGlow, setNight(n) { for (const [m, d, nn] of dayGlow) m.emissiveIntensity = d + (nn - d) * n; } };

  // find it: by name, else whatever stands on the block
  const centroid = (p: number[]): V2 => { let x = 0, z = 0; for (let k = 0; k < p.length; k += 2) { x += p[k]; z += p[k + 1]; } return [x / (p.length / 2), z / (p.length / 2)]; };
  let bi = D.buildings.findIndex((b) => b.n === NAMES.osm);
  if (bi < 0) bi = D.buildings.findIndex((b) => { const [x, z] = centroid(b.p); return Math.hypot(x + 893, z + 882) < 8 && b.p.length > 30; });
  if (bi < 0) return api;
  const bd = D.buildings[bi]; bd.n = NAMES.hall.replace(/\w\S*/g, (w) => w[0] + w.slice(1).toLowerCase());
  replaced.add(bi);

  // the frame: W is the front's west corner on Madison, E its east end (the outline's corners nearest those spots)
  const P: V2[] = []; for (let k = 0; k < bd.p.length; k += 2) P.push([bd.p[k], bd.p[k + 1]]);
  const nearest = (x: number, z: number) => P.reduce((q, p) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(q[0] - x, q[1] - z) ? p : q));
  const W = nearest(-933.9, -907.5), E = nearest(-854.8, -897.1);
  const LF = Math.hypot(E[0] - W[0], E[1] - W[1]), f: V2 = [(E[0] - W[0]) / LF, (E[1] - W[1]) / LF], d: V2 = [-f[1], f[0]];
  if (LF < 60 || LF > 100) return api; // not the outline we know
  const UW = (u: number, v: number): V2 => [W[0] + f[0] * u + d[0] * v, W[1] + f[1] * u + d[1] * v];
  const frame = new THREE.Group(); frame.position.set(W[0], 0, W[1]); frame.rotation.y = Math.atan2(-f[1], f[0]);
  root.add(frame);
  const solid = (poly: V2[], h: number) => C.addPoly(poly.flatMap(([u, v]) => UW(u, v)), h);

  const PX = lowSpec ? 26 : 46;
  const R = rng(1555);

  // shared materials
  const brickTile = (() => {
    const p = new Paint(2, 2, lowSpec ? 64 : 128, 19); p.brick(0, 0, 2, 2);
    const t = ctex(p.c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.5, 0.5); return t;
  })();
  const brickM = std({ map: brickTile, roughness: 0.92 });
  const roofM = std({ color: '#8e8c86', roughness: 0.95 });
  const stoneM = std({ color: K.stone, roughness: 0.9 });
  const concM = std({ color: K.conc, roughness: 0.95 });
  const steelM = std({ color: K.steel, roughness: 0.55, metalness: 0.5 });
  const greyM = std({ color: '#6c6e70', roughness: 0.6, metalness: 0.6 });

  // ======================= the masses =======================
  // the hall (west, and the back), the two-story front (east), the low east wing on the lot, the fly tower, the chimney
  const HALL = 9.2, FRONT = 10.6, WING = 5.8, TOWER = 15.5;
  const hallPoly: V2[] = [[0, 0], [40, 0], [40, 14], [56, 14], [56, 40.2], [55.4, 45.5], [0.6, 46.2]];
  const frontPoly: V2[] = [[40, 0], [79.8, 0], [79.8, 14], [40, 14]];
  const wingPoly: V2[] = [[79.8, 0], [85.8, 7.2], [90.5, 8.1], [90.9, 36.1], [56, 36.6], [56, 14], [79.8, 14]];
  const towerPoly: V2[] = [[62, 3], [78, 3], [78, 17], [62, 17]];
  for (const [poly, h] of [[hallPoly, HALL], [frontPoly, FRONT], [wingPoly, WING], [towerPoly, TOWER]] as const) {
    frame.add(prism(poly as V2[], 0, h, brickM, roofM));
    edging(poly as V2[], h - 0.16, 0.2, 0.06, stoneM, frame);
  }
  // the limestone belt course runs around the wing and the hall's sides
  edging(wingPoly, 4.05, 0.3, 0.05, stoneM, frame, (i) => i !== 3);
  edging(hallPoly, 5.2, 0.3, 0.05, stoneM, frame, (i) => i < 4);
  edging(towerPoly, TOWER - 1.0, 0.25, 0.05, stoneM, frame);
  // the chimney behind the fly tower, and the roof boxes
  frame.add(box(1.7, 14.5, 1.7, brickM, 66, 0, 30)); frame.add(box(1.95, 0.3, 1.95, stoneM, 66, 14.5, 30));
  for (const [u, v, w, dd, h, y] of [[14, 22, 3, 2.2, 1.3, HALL], [30, 34, 2.4, 2.4, 1.1, HALL], [48, 24, 2, 3, 1.4, HALL], [70, 26, 2.2, 2, 1.0, WING], [84, 20, 2.8, 2, 1.2, WING]]) frame.add(box(w, h, dd, greyM, u, y, v));
  // the roof hatches and a parapet ladder on the tower
  frame.add(box(0.5, 0.06, 2.2, greyM, 77.6, TOWER - 0.06, 9));

  // ======================= the front on Madison: the hall's half =======================
  // seen from Madison, east is on the viewer's left; s runs west from u = 40
  {
    const len = 40, H = HALL, p = new Paint(len, H, PX, 1501), sOf = (u: number) => 40 - u;
    p.brick(0, 0, len, H);
    // the piers (from the map outline's bays) and the bays between them
    const piers = [0.7, 6.4, 13.5, 20.6, 27.7, 34.8, 39.4].map((u) => sOf(u)).sort((a, b) => a - b);
    const bays: [number, number][] = []; for (let i = 0; i + 1 < piers.length; i++) bays.push([piers[i] + 0.7, piers[i + 1] - 0.7]);
    // the belt course at the awnings' top, the cornice band, the coping
    p.stone(0, 5.2, len, 5.5); p.stone(0, 7.7, len, 7.95); p.stone(0, H - 0.18, len, H);
    // stone caps on the piers, and a little stone block over each at the cornice
    for (const s of piers) { p.stone(s - 0.75, 5.05, s + 0.75, 5.65); p.stone(s - 0.35, 8.25, s + 0.35, 8.7); p.rect(s - 0.7, 1.05, s - 0.62, 5.05, 'rgba(0,0,0,0.25)'); p.rect(s + 0.62, 1.05, s + 0.7, 5.05, 'rgba(0,0,0,0.25)'); }
    bays.forEach(([s0, s1], i) => {
      if (i === 0) { p.window(s0 + 0.6, 1.4, s1 - 0.6, 4.2, 3, 3, 0.3); return; } // next to the two-story half: a window
      if (i === 3) { p.gate(s0 + 0.25, 1.05, s1 - 0.25, 4.6); return; } // the patio gate
      if (i === bays.length - 1) { p.rect(s0 + 0.8, 1.05, s0 + 1.9, 3.4, '#121212'); p.rollup(s0 + 2.3, 1.05, s1 - 0.3, 4.4); return; }
      p.rollup(s0 + 0.3, 1.05, s1 - 0.3, 4.6);
    });
    p.streaks(0, len, 5.2, 0.6); p.streaks(0, len, 7.7, 0.4);
    p.grime(0, len, 0, 1.6);
    for (const s of piers.slice(1, -1)) p.wallPack(s, 4.4);
    // green LED strip along the parapet (the real hall has one), only at night
    p.lit(0, H - 0.26, len, H - 0.2, 'rgba(90,255,140,0.8)');
    const { g } = along([40, 0], [0, 0], 0.03);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(len, H), p.material(glow)); pl.position.set(len / 2, H / 2, 0); pl.receiveShadow = true; g.add(pl);
    // piers in relief, the ledges, the canvas awnings over the bays
    for (const s of piers) g.add(box(1.4, 4.0, 0.12, brickM, s, 1.05, 0.06));
    g.add(box(len, 0.3, 0.12, stoneM, len / 2, 5.2, 0.06, false)); g.add(box(len, 0.25, 0.1, stoneM, len / 2, 7.7, 0.05, false));
    bays.forEach(([s0, s1], i) => { if (i !== 0 && i !== 3) g.add(canvasAwning(i === bays.length - 1 ? s1 - s0 - 2.0 : s1 - s0 - 0.3, lowSpec).translateX(i === bays.length - 1 ? (s0 + 2.3 + s1 - 0.3) / 2 : (s0 + s1) / 2).translateY(5.0)); });
    frame.add(g);
  }

  // ======================= the front on Madison: the two-story half =======================
  {
    const len = 39.8, H = FRONT, p = new Paint(len, H, PX, 1502);
    p.brick(0, 0, len, H);
    const piers: number[] = []; for (let s = 0; s <= len + 0.01; s += len / 10) piers.push(s);
    p.stone(0, 5.2, len, 5.5); p.stone(0, 8.85, len, 9.12); p.stone(0, H - 0.18, len, H);
    // the parapet: the stone blocks over the piers, the diamond-and-cross panels at both corners
    for (const s of piers.slice(1, -1)) { p.stone(s - 0.3, 9.45, s + 0.3, 9.95); p.diamond(s, 9.7, 0.14, 0.18, K.mortar); }
    p.ornament(0.15, 9.18, 2.9, 1.25); p.ornament(len - 3.05, 9.18, 2.9, 1.25);
    // the piers' quoins at the corners
    for (const s0 of [0, len - 0.7]) for (let y = 1.2; y < 8.8; y += 0.62) p.stone(s0 + (s0 ? 0.12 : 0), y, s0 + 0.58 + (s0 ? 0.12 : 0), y + 0.3);
    // upstairs: two windows a bay
    for (let i = 0; i < 10; i++) {
      const s = piers[i], w = len / 10;
      p.window(s + 0.55, 6.05, s + w / 2 - 0.2, 8.4, 2, 3, 0.5); p.window(s + w / 2 + 0.2, 6.05, s + w - 0.55, 8.4, 2, 3, 0.5);
    }
    // the ground floor, bay by bay (east to west as the viewer reads it)
    const storefront = (s0: number, s1: number, door: boolean) => {
      p.rect(s0 - 0.08, 1.05, s1 + 0.08, 4.55, '#121212');
      p.glass(s0, 1.1, s1, 4.5, '#2e3a44', '#101418');
      if (door) { const c = (s0 + s1) / 2; p.rect(c - 0.55, 1.1, c + 0.55, 3.4, '#0e0e0e'); p.glass(c - 0.48, 1.15, c - 0.03, 3.3, '#283440', '#0e1216'); p.glass(c + 0.03, 1.15, c + 0.48, 3.3, '#283440', '#0e1216'); }
      p.rect(s0, 3.5, s1, 3.56, '#121212');
      for (let s = s0 + 0.9; s < s1 - 0.3; s += 0.9) p.rect(s - 0.025, 1.1, s + 0.025, 4.5, '#121212');
      if (R() < 0.7) p.lit(s0, 1.1, s1, 4.5, 'rgba(255,200,140,0.6)');
    };
    for (let i = 0; i < 10; i++) {
      const s0 = piers[i] + 0.45, s1 = piers[i + 1] - 0.45;
      if (i === 2 || i === 6) storefront(s0, s1, true);
      else if (i === 4) { p.rect(s0, 1.05, s1, 4.6, '#121212'); p.rect(s0 + 0.5, 1.05, s1 - 0.5, 3.6, '#1a1a1a'); p.glass(s0 + 0.6, 1.1, (s0 + s1) / 2 - 0.04, 3.5, '#26303a', '#0c1014'); p.glass((s0 + s1) / 2 + 0.04, 1.1, s1 - 0.6, 3.5, '#26303a', '#0c1014'); p.lit(s0 + 0.6, 1.1, s1 - 0.6, 3.5, 'rgba(255,190,120,0.7)'); }
      else if (i === 8) { p.window(s0 + 0.2, 1.8, s0 + 1.6, 4.2, 1, 2, 0.4); p.rect(s1 - 1.3, 1.05, s1 - 0.2, 3.35, '#1a1a1a'); p.rect(s1 - 1.22, 1.1, s1 - 0.28, 3.3, '#2a2a2a'); }
      else { p.window(s0 + 0.15, 1.6, (s0 + s1) / 2 - 0.15, 4.3, 2, 3, 0.45); p.window((s0 + s1) / 2 + 0.15, 1.6, s1 - 0.15, 4.3, 2, 3, 0.45); }
    }
    p.streaks(0, len, 5.2, 0.5); p.streaks(0, len, 8.85, 0.35);
    p.grime(0, len, 0, 1.6);
    for (const s of [piers[2], piers[5], piers[7]]) p.wallPack(s, 4.85);
    p.lit(0, H - 0.26, len, H - 0.2, 'rgba(90,255,140,0.8)');
    const { g } = along([79.8, 0], [40, 0], 0.03);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(len, H), p.material(glow)); pl.position.set(len / 2, H / 2, 0); pl.receiveShadow = true; g.add(pl);
    for (const s of piers) g.add(box(s === 0 || s > len - 0.1 ? 0.8 : 0.5, 8.8 - 1.05, 0.1, brickM, Math.min(len - 0.4, Math.max(0.4, s)), 1.05, 0.05));
    g.add(box(len, 0.3, 0.12, stoneM, len / 2, 5.2, 0.06, false)); g.add(box(len, 0.27, 0.14, stoneM, len / 2, 8.85, 0.07, false));
    // the awnings: canvas over most bays, a black steel canopy over the main doors
    for (let i = 0; i < 10; i++) {
      const s0 = piers[i] + 0.45, s1 = piers[i + 1] - 0.45;
      if (i === 4) g.add(steelCanopy(s1 - s0 + 0.4, glow).translateX((s0 + s1) / 2).translateY(4.75));
      else if (i !== 8 && i !== 9) g.add(canvasAwning(s1 - s0 - 0.2, lowSpec).translateX((s0 + s1) / 2).translateY(5.0));
    }
    // the LED marquees: a box at each end, the three-sided tower in the middle
    g.add(ledBox(2.5, 1.7, ledPage('east', PX), glow).translateX(1.9).translateY(6.1).translateZ(0.55));
    g.add(ledBox(2.6, 1.8, ledPage('west', PX), glow).translateX(len - 2.0).translateY(5.95).translateZ(0.55));
    g.add(ledTower(glow).translateX(piers[6]).translateY(6.0).translateZ(0.95));
    frame.add(g);
  }

  // ======================= the fly tower's faces above the roofs =======================
  {
    // north face (over the two-story front), east face (over the wing): brick, the stone band, the corner panel
    for (const [a, b, y0, orn] of [[[78, 3], [62, 3], FRONT, 0], [[78, 17], [78, 3], WING, 1]] as [V2, V2, number, number][]) {
      const { g, len } = along(a, b, 0.03), H = TOWER - y0, p = new Paint(len, H, PX * 0.75, 1503 + orn);
      p.brick(0, 0, len, H);
      p.stone(0, H - 1.0, len, H - 0.75); p.stone(0, H - 0.18, len, H);
      // the panel sits at the street corner (north-east): the left of the north face, the right of the east face
      const s0 = orn ? len - 3.4 : 0.4;
      p.ornament(s0, H - 3.0, 3.0, 1.8);
      for (let y = 0.3; y < H - 1.2; y += 0.62) p.stone(orn ? len - 0.6 : 0, y, orn ? len : 0.6, y + 0.3);
      if (!orn) { p.window(len - 5, H - 5.6, len - 3.6, H - 3.6, 1, 2, 0); p.streaks(0, len, H - 1, 1.2); }
      else { p.streaks(0, len, H - 1, 1.2); p.wallPack(len / 2, 1.0); }
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(len, H), p.material(glow)); pl.position.set(len / 2, y0 + H / 2, 0); g.add(pl);
      frame.add(g);
    }
  }

  // ======================= the east wing on the lot: the ENTRANCE =======================
  const doorV = 16; // where the ENTRANCE is along the wing (v, from Madison)
  {
    const a: V2 = [90.9, 36.1], b: V2 = [90.5, 8.1];
    const { g, len } = along(a, b, 0.03), H = WING, p = new Paint(len, H, PX, 1504);
    const sd = len - (doorV - b[1]); // the door, measured from the south end
    p.brick(0, 0, len, H);
    p.stone(0, 4.05, len, 4.35); p.stone(0, H - 0.18, len, H);
    // pilasters every ~4 m with recessed brick panels between
    for (let s = 0.2; s < len; s += 4.0) { p.rect(s + 0.6, 0.9, s + 3.4, 3.7, 'rgba(0,0,0,0.12)'); p.rect(s + 0.6, 3.66, s + 3.4, 3.7, 'rgba(255,220,190,0.12)'); }
    // the entrance: a stone surround, glass double doors, the arch over them
    p.stone(sd - 1.45, 0.75, sd + 1.45, 3.75);
    p.rect(sd - 1.05, 0.75, sd + 1.05, 3.25, '#141414');
    p.glass(sd - 0.98, 0.8, sd - 0.04, 3.15, '#3a4a56', '#14181c'); p.glass(sd + 0.04, 0.8, sd + 0.98, 3.15, '#3a4a56', '#14181c');
    p.rect(sd - 0.98, 2.55, sd + 0.98, 2.6, '#141414');
    p.lit(sd - 0.98, 0.8, sd + 0.98, 3.15, 'rgba(255,210,150,0.8)');
    p.rect(sd - 0.25, 1.7, sd - 0.12, 1.75, '#b8b8b8'); p.rect(sd + 0.12, 1.7, sd + 0.25, 1.75, '#b8b8b8');
    // a couple of service doors and a window down the wing
    p.rect(4.5, 0.05, 5.6, 2.3, '#3a3a38'); p.rect(4.56, 0.1, 5.54, 2.25, '#4a4a46');
    p.window(9, 1.4, 10.4, 3.2, 1, 2, 0.3);
    p.grime(0, len, 0, 1.2);
    p.wallPack(sd - 3, 3.6); p.wallPack(sd + 3, 3.6); p.wallPack(5.05, 2.7);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(len, H), p.material(glow)); pl.position.set(len / 2, H / 2, 0); pl.receiveShadow = true; g.add(pl);
    g.add(box(len, 0.3, 0.12, stoneM, len / 2, 4.05, 0.06, false));
    // the ENTRANCE arch sign over the doors
    g.add(entranceArch(glow).translateX(sd).translateY(3.95).translateZ(0.08));
    // the steps up to the doors (0.75 m), with a black rail each side
    for (let i = 0; i < 4; i++) g.add(box(2.9, 0.75 - i * 0.1875, 0.35, concM, sd, 0, 0.175 + i * 0.35));
    for (const sx of [-1.35, 1.35]) { const r = rail([[0, 1.75, 0.05], [0, 1.0 + 0.0, 1.45]], steelM); r.position.x = sd + sx; g.add(r); }
    // low brick planters with shrubs along the foot of the wing
    const shrubM = std({ color: '#3e5a2c', flatShading: true, roughness: 0.95 });
    for (const [s0, s1] of [[1, sd - 2.2], [sd + 2.2, len - 1]]) {
      if (s1 - s0 < 1) continue;
      g.add(box(s1 - s0, 0.55, 1.0, brickM, (s0 + s1) / 2, 0, 0.5)); g.add(box(s1 - s0 + 0.1, 0.08, 1.1, stoneM, (s0 + s1) / 2, 0.55, 0.5, false));
      for (let s = s0 + 0.8; s < s1 - 0.5; s += 1.6 + R() * 0.6) { const sh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45 + R() * 0.2, 0), shrubM); sh.position.set(s, 0.75, 0.5); sh.scale.set(1, 0.75, 0.8); sh.castShadow = !lowSpec; g.add(sh); }
    }
    frame.add(g);
    // the planters are solid
    for (const [s0, s1] of [[1, sd - 2.2], [sd + 2.2, len - 1]]) {
      const P0 = (s: number, o: number): V2 => { const v = a[1] + (b[1] - a[1]) * (s / len), u = a[0] + (b[0] - a[0]) * (s / len); return [u + o, v]; };
      solid([P0(s0, 0), P0(s1, 0), P0(s1, 1.0), P0(s0, 1.0)], 0.6);
    }
    { const v = doorV, u = 90.7; solid([[u, v - 1.45], [u, v + 1.45], [u + 1.4, v + 1.45], [u + 1.4, v - 1.45]], 0.75); }
  }

  // the corner faces of the wing toward Madison and Willett (the chamfer): brick, the belt, a side door
  for (const [a, b, door] of [[[85.8, 7.2], [79.8, 0], true], [[90.5, 8.1], [85.8, 7.2], false]] as [V2, V2, boolean][]) {
    const { g, len } = along(a, b, 0.03), p = new Paint(len, WING, PX, 1506);
    p.brick(0, 0, len, WING); p.stone(0, 4.05, len, 4.35); p.stone(0, WING - 0.18, len, WING);
    if (door) { p.stone(len / 2 - 0.85, 1.0, len / 2 + 0.85, 3.4); p.rect(len / 2 - 0.55, 1.05, len / 2 + 0.55, 3.2, '#202020'); p.glass(len / 2 - 0.45, 1.1, len / 2 + 0.45, 3.1); p.wallPack(len / 2, 3.7); }
    p.grime(0, len, 0, 1.2);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(len, WING), p.material(glow)); pl.position.set(len / 2, WING / 2, 0); g.add(pl);
    g.add(box(len, 0.3, 0.12, stoneM, len / 2, 4.05, 0.06, false));
    frame.add(g);
  }

  // ======================= the plinth, its railing, the brick sidewalk =======================
  {
    const PL = 1.05, u0 = -0.3, u1 = 79.8, v0 = -3.0;
    const conc = (() => { const [c, g] = canvas(256, 64); g.fillStyle = K.conc; g.fillRect(0, 0, 256, 64); for (let i = 0; i < 900; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.07)'; g.fillRect(R() * 256, R() * 64, 2, 2); } for (let x = 0; x < 256; x += 64) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, 0, 1.5, 64); } const gr = g.createLinearGradient(0, 64, 0, 30); gr.addColorStop(0, 'rgba(40,34,28,0.35)'); gr.addColorStop(1, 'rgba(40,34,28,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 64); const t = ctex(c, 4); t.wrapS = THREE.RepeatWrapping; t.repeat.set((u1 - u0) / 8, 1); return t; })();
    const faceM = std({ map: conc, roughness: 0.95 });
    const plinth = box(u1 - u0, PL, -v0, [concM, concM, concM, concM, faceM, faceM], (u0 + u1) / 2, 0, v0 / 2);
    frame.add(plinth);
    // steps down at both ends
    for (let i = 0; i < 3; i++) { const h = PL - (i + 1) * (PL / 4); frame.add(box(0.4, h, -v0 + 0.1, concM, u1 + 0.2 + i * 0.4, 0, v0 / 2)); frame.add(box(0.4, h, -v0 + 0.1, concM, u0 - 0.2 - i * 0.4, 0, v0 / 2)); }
    solid([[u0 - 1.2, v0], [u1 + 1.2, v0], [u1 + 1.2, 0], [u0 - 1.2, 0]], PL);
    // the railing along the edge: posts, top and mid rails, welded wire panels
    const mesh = (() => { const [c, g] = canvas(128, 128); g.strokeStyle = '#1a1a1a'; g.lineWidth = 3; for (let x = 0; x <= 128; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); } for (let y = 0; y <= 128; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); } const t = ctex(c, 4); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set((u1 - u0) / 0.8, 1.0 / 0.8); return t; })();
    const meshM = std({ map: mesh, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4 });
    const ry = PL, rz = v0 + 0.12;
    const wire = new THREE.Mesh(new THREE.PlaneGeometry(u1 - u0, 0.85), meshM); wire.position.set((u0 + u1) / 2, ry + 0.1 + 0.425, rz); frame.add(wire);
    frame.add(box(u1 - u0, 0.05, 0.06, steelM, (u0 + u1) / 2, ry + 1.05, rz, false));
    frame.add(box(u1 - u0, 0.04, 0.04, steelM, (u0 + u1) / 2, ry + 0.08, rz, false));
    for (let u = u0; u <= u1 + 0.01; u += (u1 - u0) / 32) frame.add(box(0.06, 1.08, 0.06, steelM, u, ry, rz, false));
    // the brick sidewalk from the plinth out to the curb, and past the lot to the corner
    const bricks = (() => {
      const [c, g] = canvas(256, 256); g.fillStyle = '#6a5048'; g.fillRect(0, 0, 256, 256);
      const pal = ['#8a4a3a', '#7c4234', '#94523e', '#6e3a2e', '#86503e', '#9a5a44'];
      // herringbone-ish basket weave: pairs of pavers turning each square
      for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
        const x = i * 32, y = j * 32;
        for (let q = 0; q < 2; q++) { g.fillStyle = pal[Math.floor(R() * pal.length)]; if ((i + j) % 2) g.fillRect(x + 1, y + 1 + q * 16, 30, 14); else g.fillRect(x + 1 + q * 16, y + 1, 14, 30); }
      }
      for (let i = 0; i < 500; i++) { g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(R() * 256, R() * 256, 3, 3); }
      const t = ctex(c, 8); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
    })();
    const walk = (s0: number, s1: number, w0: number, w1: number, y: number) => {
      const t = bricks.clone(); t.needsUpdate = true; t.repeat.set((s1 - s0) / 1.6, (w1 - w0) / 1.6);
      const m = new THREE.Mesh(new THREE.BoxGeometry(s1 - s0, y, w1 - w0), [concM, concM, std({ map: t, roughness: 0.92 }), concM, concM, concM]);
      m.position.set((s0 + s1) / 2, y / 2, (w0 + w1) / 2); m.receiveShadow = true; frame.add(m);
    };
    walk(-8, 128, -8.1, -5.75, 0.155); // over the city sidewalk, a hair above it
    walk(-8, 116, -5.75, v0, 0.06); // between the sidewalk and the plinth (and in front of the lot)
  }

  // ======================= the billboards on the roof =======================
  {
    // the V over the hall: two faces meeting at the back, opening toward Madison
    // (the apex toward the street, each arm's face looking out its own way along Madison)
    const v = new THREE.Group(); v.position.set(33, HALL, 4);
    const left = billboard(12.5, 4.0, 4.2, adWater(lowSpec), glow, steelM, greyM); left.position.set(-3.0, 0, 5.5); left.rotation.y = Math.atan2(-0.88, -0.48); v.add(left);
    const right = billboard(12.5, 4.0, 4.2, adKandy(lowSpec), glow, steelM, greyM); right.position.set(3.0, 0, 5.5); right.rotation.y = Math.atan2(0.88, -0.48); v.add(right);
    frame.add(v);
    // the single one on the fly tower, looking out over the lot toward Willett and up Madison
    const t = billboard(13, 4.2, 3.6, adTower(lowSpec), glow, steelM, greyM); t.position.set(70, TOWER, 10); t.rotation.y = Math.atan2(0.9, 0.42); frame.add(t);
  }

  // ======================= the lot: the guitar, the plaza arch =======================
  {
    // the brick planter on the island inside the lot's driveway loop, the guitar standing in it
    const pu = 108, pv = 17.8, pw = 8, pd = 4.4;
    frame.add(box(pw, 0.6, pd, brickM, pu, 0, pv)); frame.add(box(pw + 0.12, 0.08, pd + 0.12, stoneM, pu, 0.6, pv, false));
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.4, pd - 0.4), std({ color: '#4a6a32', roughness: 1 })); grass.rotation.x = -Math.PI / 2; grass.position.set(pu, 0.62, pv); frame.add(grass);
    solid([[pu - pw / 2, pv - pd / 2], [pu + pw / 2, pv - pd / 2], [pu + pw / 2, pv + pd / 2], [pu - pw / 2, pv + pd / 2]], 0.7);
    const gtr = guitar(glow, lowSpec); gtr.scale.setScalar(1.15); gtr.position.set(pu - 1.6, 1.3, pv); gtr.rotation.y = Math.atan2(1, -0.35); frame.add(gtr);
    // a short black stand under the body
    frame.add(box(0.35, 0.75, 0.35, steelM, pu - 1.6, 0.6, pv));
    // the plaza arch at the lot's corner on Madison, facing up Willett and along Madison
    const arch = plazaArch(glow, steelM, concM);
    const au = 121.5, av = -2.4, ay = Math.atan2(0.94, -0.34); // its face looks east-north-east
    arch.position.set(au, 0, av); arch.rotation.y = ay; frame.add(arch);
    const c = Math.cos(ay), sn = Math.sin(ay), at = (x: number, z: number): V2 => [au + x * c + z * sn, av - x * sn + z * c];
    solid([at(-3.1, -1.3), at(3.1, -1.3), at(3.1, 1.3), at(-3.1, 1.3)], 0.5);
    for (const x of [-2.3, 0, 2.3]) { const [wx, wz] = UW(...at(x, 0)); C.addCircle(wx, wz, 0.25); }
  }

  // spots to look from
  const yawTo = (fx: number, fz: number, tx: number, tz: number) => Math.atan2(tx - fx, tz - fz);
  const spot = (name: string, from: V2, to: V2) => { const [x, z] = UW(...from), [tx, tz] = UW(...to); api.spots.push({ name, x, z, yaw: yawTo(x, z, tx, tz) }); };
  spot('front-east', [96, -7], [40, 2]);
  spot('front-west', [-12, -7], [40, 2]);
  spot('front', [48, -11.5], [48, 0]);
  spot('lot', [125, 30], [95, 14]);
  spot('guitar', [118, 6], [107, 18]);
  spot('arch', [128, -6], [121, -2]);
  return api;
}

// ---------- the parts

// a black steel rail along a polyline (local points), round posts at the ends
function rail(pts: [number, number, number][], m: THREE.Material) {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'catmullrom', 0);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 6, 0.025, 6), m));
  for (const [x, y, z] of [pts[0], pts[pts.length - 1]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, y, 6), m); p.position.set(x, y / 2, z); g.add(p); }
  return g;
}

// the green canvas awning: a sloped canopy with a straight valance and open sides. Origin top middle, against the wall.
function canvasAwning(w: number, lowSpec: boolean) {
  const g = new THREE.Group(), drop = 0.95, proj = 1.25;
  const [c, cg] = canvas(256, 128);
  cg.fillStyle = K.awning; cg.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 300; i++) { cg.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)'; cg.fillRect((i * 97) % 256, (i * 31) % 128, 3, 1); }
  const gr = cg.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0.06)'); cg.fillStyle = gr; cg.fillRect(0, 0, 256, 128);
  const t = ctex(c, 4); t.wrapS = THREE.RepeatWrapping; t.repeat.set(Math.max(1, w / 3), 1);
  const m = std({ map: t, roughness: 0.95, side: THREE.DoubleSide });
  const slope = Math.hypot(drop, proj);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w, slope), m); top.position.set(0, -drop / 2, proj / 2); top.rotation.x = -Math.atan2(proj, drop); top.castShadow = !lowSpec; top.receiveShadow = true; g.add(top);
  const val = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.25), m); val.position.set(0, -drop - 0.12, proj); g.add(val);
  const cheek = new THREE.Shape(); cheek.moveTo(0, 0); cheek.lineTo(proj, -drop); cheek.lineTo(proj, -drop - 0.25); cheek.lineTo(0, -0.1); cheek.closePath();
  const cm = std({ color: K.awningLo, side: THREE.DoubleSide, roughness: 0.95 });
  for (const sx of [-1, 1]) { const ch = new THREE.Mesh(new THREE.ShapeGeometry(cheek), cm); ch.rotation.y = -Math.PI / 2; ch.position.x = (sx * w) / 2; g.add(ch); }
  return g;
}

// a flat black steel canopy on two tie rods, downlights under it
function steelCanopy(w: number, glow: Glow) {
  const g = new THREE.Group(), m = std({ color: '#141516', roughness: 0.5, metalness: 0.5 });
  g.add(box(w, 0.22, 1.6, m, 0, -0.22, 0.8));
  const lights = glow(std({ color: '#fff0d0', emissive: '#ffe0b0' }), 0.4, 2.2);
  for (let x = -w / 2 + 0.5; x < w / 2; x += 0.9) g.add(box(0.16, 0.02, 0.16, lights, x, -0.24, 1.0, false));
  for (const sx of [-1, 1]) { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.9, 5), m); rod.position.set(sx * (w / 2 - 0.2), 0.55, 0.8); rod.rotation.x = -0.95; g.add(rod); }
  return g;
}

// the LED marquee pages: what each sign shows (the hall's name, tonight's made-up bill, a MEMPHYS spot)
function ledPage(kind: 'east' | 'west' | 'tower0' | 'tower1' | 'tower2', px: number) {
  const W = kind.startsWith('tower') ? 160 : 400, H = kind.startsWith('tower') ? 512 : 280;
  const [c, g] = canvas(W, H); void px;
  g.fillStyle = '#05060a'; g.fillRect(0, 0, W, H);
  const line = (t: string, y: number, h: number, col: string, font = FONT) => { g.font = `${h}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(t).width, k = Math.min(1, (W * 0.9) / w); g.save(); g.translate(W / 2, y); g.scale(k, 1); g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 8; g.fillText(t, 0, 0); g.restore(); };
  if (kind === 'east') {
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#3a0a5a'); gr.addColorStop(1, '#0a2a6a'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    line(NAMES.hall, 46, 40, '#ffffff'); line('TONIGHT', 110, 46, '#ffd23a'); line('BLUFF CITY', 170, 50, '#5ae0ff'); line('HYDRATORS', 230, 50, '#5ae0ff');
  } else if (kind === 'west') {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, K.water); gr.addColorStop(1, '#06204a'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    line('MEMPHYS', 70, 72, '#ffffff'); line('WATER', 140, 72, '#8ad8ff'); line('STAY HYDRATED', 220, 36, '#ffffff');
  } else {
    const hue = kind === 'tower0' ? ['#2a0a7a', '#0a3aff'] : kind === 'tower1' ? ['#5a0a6a', '#ff3ab0'] : ['#0a2a5a', '#3ad0ff'];
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, hue[0]); gr.addColorStop(0.5, hue[1]); gr.addColorStop(1, hue[0]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (kind === 'tower0') { line(NAMES.mono, 140, 110, '#ffffff'); line('LIVE', 300, 56, '#ffe03a'); line('MUSIC', 370, 50, '#ffe03a'); }
    else if (kind === 'tower1') { line('SAT', 120, 64, '#ffffff'); line('MANE', 230, 60, '#ffffff'); line('+ THE', 300, 36, '#ffd0f0'); line('DRIPS', 370, 56, '#ffffff'); }
    else { line('MEMPHYS', 200, 34, '#ffffff'); line('WATER', 260, 46, '#ffffff'); }
  }
  // the LED dot screen over it
  g.fillStyle = 'rgba(0,0,0,0.35)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1.5); for (let x = 0; x < W; x += 4) g.fillRect(x, 0, 1.5, H);
  return c;
}
function ledMat(c: HTMLCanvasElement, glow: Glow) { const t = ctex(c, 4); return glow(std({ map: t, emissive: '#ffffff', emissiveMap: t, roughness: 0.4 }), 0.85, 1.4); }
// a box marquee on a bracket off the wall
function ledBox(w: number, h: number, page: HTMLCanvasElement, glow: Glow) {
  const g = new THREE.Group(), m = std({ color: '#111214', roughness: 0.5, metalness: 0.5 });
  g.add(box(w + 0.16, h + 0.16, 0.3, m, 0, -0.08, 0));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), ledMat(page, glow)); face.position.set(0, h / 2, 0.16); g.add(face);
  g.add(box(0.12, 0.12, 0.55, m, -w / 2 + 0.3, h + 0.05, -0.4)); g.add(box(0.12, 0.12, 0.55, m, w / 2 - 0.3, h + 0.05, -0.4));
  return g;
}
// the three-sided LED tower on its arm off the wall (the faces look up Madison, down Madison and straight out)
function ledTower(glow: Glow) {
  const g = new THREE.Group(), m = std({ color: '#111214', roughness: 0.5, metalness: 0.5 }), h = 3.6, w = 1.2, r = w / (2 * Math.sqrt(3));
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 2 * 0.98, r * 2 * 0.98, h + 0.2, 3), m); body.position.y = h / 2; body.rotation.y = Math.PI / 3; g.add(body);
  (['tower0', 'tower1', 'tower2'] as const).forEach((kind, i) => {
    const a = (i * 2 * Math.PI) / 3; // 0: straight out, then the two sides
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.94, h), ledMat(ledPage(kind, 0), glow));
    face.position.set(Math.sin(a) * r * 1.02, h / 2, Math.cos(a) * r * 1.02); face.rotation.y = a; g.add(face);
  });
  g.add(box(0.2, 0.2, 1.0, m, 0, h - 0.4, -0.85)); g.add(box(0.2, 0.2, 1.0, m, 0, 0.3, -0.85));
  return g;
}

// the small arched ENTRANCE sign over the wing's doors
function entranceArch(glow: Glow) {
  const [c, g] = canvas(512, 160);
  g.fillStyle = '#e8e4da'; g.beginPath(); g.moveTo(10, 150); g.quadraticCurveTo(256, -60, 502, 150); g.lineTo(470, 150); g.quadraticCurveTo(256, -20, 42, 150); g.closePath(); g.fill();
  g.strokeStyle = '#2a2a2a'; g.lineWidth = 4; g.stroke();
  g.font = `bold 38px ${FONT}`; g.fillStyle = '#1e3a28'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const text = 'ENTRANCE', rad = 300, cx = 256, cy = 330; let a = -Math.PI / 2 - 0.34;
  for (const ch of text) { g.save(); g.translate(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); g.rotate(a + Math.PI / 2); g.fillText(ch, 0, 0); g.restore(); a += 0.68 / (text.length - 1); }
  const t = ctex(c, 4);
  const m = glow(std({ map: t, transparent: true, alphaTest: 0.4, emissive: '#ffffff', emissiveMap: t, roughness: 0.6 }), 0.0, 0.35);
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.875), m); pl.position.y = 0.44; return pl;
}

// ---------- the billboards
function adCanvas(lowSpec: boolean) { return canvas(lowSpec ? 512 : 1024, lowSpec ? 160 : 320); }
function adWater(lowSpec: boolean) {
  const [c, g] = adCanvas(lowSpec), W = c.width, H = c.height;
  const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, K.water); gr.addColorStop(1, '#0a2a5a'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // a big drop and ripples
  g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = H * 0.02; for (let r = 0.2; r < 1.2; r += 0.18) { g.beginPath(); g.ellipse(W * 0.82, H * 0.82, W * r * 0.22, H * r * 0.18, 0, 0, Math.PI * 2); g.stroke(); }
  bottle(g, W * 0.82, H * 0.08, H * 0.82);
  g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
  g.font = `${H * 0.34}px ${FONT}`; g.fillText('MEMPHYS WATER', W * 0.05, H * 0.36, W * 0.66);
  g.fillStyle = '#9ae0ff'; g.font = `bold ${H * 0.13}px Arial, sans-serif`; g.fillText('STAY HYDRATED, MEMPHYS.', W * 0.05, H * 0.68, W * 0.62);
  return c;
}
function adKandy(lowSpec: boolean) {
  const [c, g] = adCanvas(lowSpec), W = c.width, H = c.height;
  const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#3a0a5a'); gr.addColorStop(1, '#c02a8a'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(255,255,255,${0.04 + (i % 3) * 0.02})`; g.fillRect(0, (i * H) / 9, W, H * 0.02); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `italic ${H * 0.36}px ${FONT}`; g.lineWidth = H * 0.03; g.strokeStyle = '#1a0420'; g.strokeText('KANDY & CHROME', W * 0.5, H * 0.38, W * 0.9);
  const cg = g.createLinearGradient(0, H * 0.2, 0, H * 0.55); cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.5, '#c8d0e0'); cg.addColorStop(1, '#ffffff'); g.fillStyle = cg; g.fillText('KANDY & CHROME', W * 0.5, H * 0.38, W * 0.9);
  g.fillStyle = '#ffd6f4'; g.font = `bold ${H * 0.12}px Arial, sans-serif`; g.fillText('PAINT · RIMS · HYDRAULICS · LAMAR AVE', W * 0.5, H * 0.75, W * 0.88);
  return c;
}
function adTower(lowSpec: boolean) {
  const [c, g] = adCanvas(lowSpec), W = c.width, H = c.height;
  g.fillStyle = '#eef4fa'; g.fillRect(0, 0, W, H);
  g.fillStyle = K.water; g.fillRect(0, H * 0.78, W, H * 0.22);
  bottle(g, W * 0.12, H * 0.06, H * 0.86);
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillStyle = K.water; g.font = `${H * 0.3}px ${FONT}`; g.fillText('COLD ONE?', W * 0.24, H * 0.3, W * 0.72);
  g.fillStyle = '#0a2a5a'; g.font = `bold ${H * 0.14}px Arial, sans-serif`; g.fillText('GRAB A MEMPHYS WATER', W * 0.24, H * 0.58, W * 0.72);
  g.fillStyle = '#ffffff'; g.font = `bold ${H * 0.11}px Arial, sans-serif`; g.fillText('MEMPHYS WATER · BOTTLED IN THE BLUFF CITY', W * 0.24, H * 0.89, W * 0.72);
  return c;
}
// a MEMPHYS WATER bottle, standing, top at y, h tall, centered on x
function bottle(g: CanvasRenderingContext2D, x: number, y: number, h: number) {
  const w = h * 0.3;
  g.save(); g.translate(x, y);
  g.fillStyle = '#1a3a8a'; g.fillRect(-w * 0.16, 0, w * 0.32, h * 0.07);
  const body = new Path2D(); body.moveTo(-w * 0.14, h * 0.07); body.lineTo(w * 0.14, h * 0.07); body.quadraticCurveTo(w * 0.5, h * 0.2, w * 0.5, h * 0.32); body.lineTo(w * 0.5, h * 0.95); body.quadraticCurveTo(w * 0.5, h, w * 0.42, h); body.lineTo(-w * 0.42, h); body.quadraticCurveTo(-w * 0.5, h, -w * 0.5, h * 0.95); body.lineTo(-w * 0.5, h * 0.32); body.quadraticCurveTo(-w * 0.5, h * 0.2, -w * 0.14, h * 0.07); body.closePath();
  const gr = g.createLinearGradient(-w * 0.5, 0, w * 0.5, 0); gr.addColorStop(0, 'rgba(170,220,255,0.9)'); gr.addColorStop(0.35, 'rgba(240,250,255,0.95)'); gr.addColorStop(1, 'rgba(120,190,240,0.9)');
  g.fillStyle = gr; g.fill(body);
  g.fillStyle = K.water; g.fillRect(-w * 0.5, h * 0.45, w, h * 0.3);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${h * 0.075}px ${FONT}`; g.fillText('MEMPHYS', 0, h * 0.56, w * 0.9); g.font = `bold ${h * 0.06}px Arial, sans-serif`; g.fillText('WATER', 0, h * 0.66, w * 0.8);
  g.restore();
}
// a roof billboard: I-beam legs, a steel truss behind the face, the catwalk and the lamps on arms. Origin on the roof
// under the middle of the face; the face looks +z
function billboard(w: number, h: number, leg: number, ad: HTMLCanvasElement, glow: Glow, steel: THREE.Material, grey: THREE.Material) {
  const g = new THREE.Group();
  const t = ctex(ad, 8);
  const face = glow(std({ map: t, emissive: '#ffffff', emissiveMap: t, roughness: 0.7 }), 0.0, 0.55);
  const back = std({ color: '#4a4c4e', roughness: 0.7, metalness: 0.4 });
  g.add(box(w + 0.3, h + 0.3, 0.25, [back, back, back, back, back, back], 0, leg - 0.15, -0.1));
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), face); f.position.set(0, leg + h / 2, 0.04); g.add(f);
  // legs and braces
  for (const x of [-w * 0.3, w * 0.3]) {
    g.add(box(0.35, leg + h * 0.6, 0.35, steel, x, 0, -0.6));
    const br = box(0.12, Math.hypot(leg, 1.6), 0.12, steel, x, 0, -1.4); br.rotation.x = Math.atan2(1.4, leg); br.position.y = leg / 2 - Math.hypot(leg, 1.6) / 2 + 0.2; g.add(br);
  }
  for (let i = 0; i < 4; i++) g.add(box(w, 0.1, 0.1, grey, 0, leg + (i * h) / 3, -0.35, false));
  for (let x = -w / 2 + 1; x < w / 2; x += 2.2) { const d = box(0.08, Math.hypot(h, 2.2), 0.08, grey, x, leg, -0.35, false); d.rotation.z = Math.atan2(2.2, h); d.position.y = leg + h / 2 - Math.hypot(h, 2.2) / 2; g.add(d); }
  // the catwalk and its rail
  g.add(box(w, 0.06, 0.9, grey, 0, leg - 0.4, 0.45, false));
  g.add(box(w, 0.04, 0.04, grey, 0, leg + 0.5, 0.88, false));
  // the lamps on their arms, lit at night
  const lampM = glow(std({ color: '#d8d8d0', emissive: '#fff4d8' }), 0.0, 2.5);
  for (let i = 0; i < 4; i++) {
    const x = -w / 2 + w * (i + 0.5) / 4;
    g.add(box(0.06, 0.06, 1.5, grey, x, leg - 0.35, 1.2, false));
    g.add(box(0.5, 0.18, 0.35, steel, x, leg - 0.45, 1.95, false));
    g.add(box(0.44, 0.02, 0.28, lampM, x, leg - 0.47, 1.95, false));
  }
  return g;
}

// ---------- the guitar: a giant sunburst single-cut electric on its end (our own headstock and monogram)
function guitar(glow: Glow, lowSpec: boolean) {
  const g = new THREE.Group();
  // the body outline, 3.4 m wide, 4.3 m tall, its bottom at y 0
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(1.2, 0, 1.75, 0.5, 1.75, 1.35);
  s.bezierCurveTo(1.75, 2.0, 1.25, 2.25, 1.2, 2.6);
  s.bezierCurveTo(1.15, 2.95, 1.45, 3.15, 1.4, 3.6);
  s.bezierCurveTo(1.35, 4.0, 1.0, 4.25, 0.62, 4.2);
  s.bezierCurveTo(0.42, 4.15, 0.36, 3.9, 0.3, 3.75); // the cutaway
  s.lineTo(-0.3, 3.75);
  s.bezierCurveTo(-0.5, 4.2, -1.35, 4.35, -1.55, 3.6);
  s.bezierCurveTo(-1.68, 3.15, -1.3, 2.9, -1.3, 2.55);
  s.bezierCurveTo(-1.3, 2.2, -1.75, 2.0, -1.75, 1.35);
  s.bezierCurveTo(-1.75, 0.5, -1.2, 0, 0, 0);
  const x0 = -1.8, y0 = -0.05, W = 3.6, H = 4.45, ppm = lowSpec ? 80 : 140;
  const [c, cg] = canvas(W * ppm, H * ppm);
  const X = (x: number) => (x - x0) * ppm, Y = (y: number) => (H - (y - y0)) * ppm;
  // the sunburst: amber in the middle, through cherry, to near-black at the edge
  const sb = cg.createRadialGradient(X(0), Y(1.5), 0.1 * ppm, X(0), Y(1.6), 2.3 * ppm);
  sb.addColorStop(0, '#f4c050'); sb.addColorStop(0.35, '#e09030'); sb.addColorStop(0.62, '#a4401c'); sb.addColorStop(0.85, '#4a140a'); sb.addColorStop(1, '#1e0804');
  cg.fillStyle = sb; cg.fillRect(0, 0, c.width, c.height);
  // a little wood figure
  for (let i = 0; i < 70; i++) { cg.strokeStyle = 'rgba(120,50,10,0.08)'; cg.lineWidth = 2; cg.beginPath(); const y = (i / 70) * c.height; cg.moveTo(0, y); cg.bezierCurveTo(c.width * 0.3, y + 20, c.width * 0.6, y - 20, c.width, y + 10); cg.stroke(); }
  const back = ctex(c, 4); back.repeat.set(1 / W, 1 / H); back.offset.set(-x0 / W, -y0 / H);
  // the cream binding around the edge
  cg.save(); cg.beginPath(); const pts = s.getPoints(40); pts.forEach((p, i) => (i ? cg.lineTo(X(p.x), Y(p.y)) : cg.moveTo(X(p.x), Y(p.y)))); cg.closePath(); cg.strokeStyle = '#f0e6c8'; cg.lineWidth = 0.09 * ppm; cg.stroke(); cg.restore();
  // the pickguard (black), the two pickups (cream covers), the bridge and tailpiece, the knobs and the switch
  cg.fillStyle = '#121212'; cg.beginPath(); cg.moveTo(X(0.35), Y(3.7)); cg.bezierCurveTo(X(0.9), Y(3.4), X(1.05), Y(2.4), X(0.75), Y(1.7)); cg.lineTo(X(0.28), Y(1.95)); cg.lineTo(X(0.28), Y(3.7)); cg.closePath(); cg.fill();
  for (const y of [3.05, 1.95]) { cg.fillStyle = '#ece4cc'; cg.fillRect(X(-0.42), Y(y + 0.22), 0.84 * ppm, 0.44 * ppm); cg.fillStyle = '#b0a890'; for (let k = 0; k < 6; k++) { cg.beginPath(); cg.arc(X(-0.3 + k * 0.12), Y(y), 0.03 * ppm, 0, Math.PI * 2); cg.fill(); } }
  cg.fillStyle = '#c8ccd0'; cg.fillRect(X(-0.45), Y(1.5), 0.9 * ppm, 0.12 * ppm); cg.fillRect(X(-0.5), Y(1.05), 1.0 * ppm, 0.14 * ppm);
  cg.fillStyle = '#d8a838'; for (const [x, y] of [[0.95, 1.4], [1.25, 1.1], [0.85, 0.95], [1.15, 0.7]]) { cg.beginPath(); cg.arc(X(x), Y(y), 0.13 * ppm, 0, Math.PI * 2); cg.fill(); cg.fillStyle = '#8a5a10'; cg.beginPath(); cg.arc(X(x), Y(y), 0.05 * ppm, 0, Math.PI * 2); cg.fill(); cg.fillStyle = '#d8a838'; }
  cg.fillStyle = '#d8d0b8'; cg.beginPath(); cg.arc(X(-1.05), Y(3.45), 0.09 * ppm, 0, Math.PI * 2); cg.fill();
  // the strings over the body, to the neck
  cg.strokeStyle = 'rgba(235,235,230,0.9)'; cg.lineWidth = Math.max(1, 0.015 * ppm);
  for (let k = 0; k < 6; k++) { cg.beginPath(); cg.moveTo(X(-0.25 + k * 0.1), Y(1.0)); cg.lineTo(X(-0.2 + k * 0.08), Y(4.45)); cg.stroke(); }
  const front = ctex(c, 4); front.repeat.set(1 / W, 1 / H); front.offset.set(-x0 / W, -y0 / H);
  const depth = 0.5;
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2, curveSegments: lowSpec ? 10 : 18 });
  geo.translate(0, 0, -depth / 2);
  const faceM = glow(std({ map: front, roughness: 0.3, metalness: 0.05, emissive: '#fff0d8', emissiveMap: front }), 0, 0.35);
  const sideM = std({ color: '#f0e6c8', roughness: 0.4 });
  const body = new THREE.Mesh(geo, [faceM, sideM]); body.castShadow = true; g.add(body);
  // the back, plain sunburst (laid over the back cap)
  const bk = new THREE.Mesh(new THREE.ShapeGeometry(s, 18), std({ map: back, roughness: 0.3, side: THREE.BackSide })); bk.position.z = -depth / 2 - 0.065; g.add(bk);
  // the neck: rosewood board with dot inlays and frets on a mahogany neck
  const [nc, ng] = canvas(64, 512);
  ng.fillStyle = '#2a1a12'; ng.fillRect(0, 0, 64, 512);
  for (let k = 0; k < 22; k++) { const y = 512 - 512 * (1 - Math.pow(0.94, k + 1)) / (1 - Math.pow(0.94, 22)); ng.fillStyle = '#c8c8c0'; ng.fillRect(0, y, 64, 3); if ([3, 5, 7, 9, 15, 17, 19, 21].includes(k + 1)) { ng.fillStyle = '#ece4cc'; ng.fillRect(22, y + 6, 20, 14); } }
  ng.strokeStyle = 'rgba(235,235,230,0.9)'; ng.lineWidth = 1.2; for (let k = 0; k < 6; k++) { ng.beginPath(); ng.moveTo(8 + k * 9.6, 0); ng.lineTo(8 + k * 9.6, 512); ng.stroke(); }
  const boardM = std({ map: ctex(nc, 4), roughness: 0.5 });
  const mahog = std({ color: '#5a2414', roughness: 0.45 });
  const NL = 4.2, NW = 0.5;
  const neck = new THREE.Mesh(new THREE.BoxGeometry(NW, NL, 0.34), [mahog, mahog, mahog, mahog, boardM, mahog]); neck.position.set(0, 3.8 + NL / 2, 0.06); neck.castShadow = true; g.add(neck);
  // the headstock: our own shape, black, the monogram in cream, the tuners
  const hs = new THREE.Shape(); hs.moveTo(-0.3, 0); hs.lineTo(0.3, 0); hs.lineTo(0.5, 0.9); hs.quadraticCurveTo(0.55, 1.4, 0.2, 1.5); hs.lineTo(0, 1.38); hs.lineTo(-0.2, 1.5); hs.quadraticCurveTo(-0.55, 1.4, -0.5, 0.9); hs.closePath();
  const [hc, hg] = canvas(128, 192); hg.fillStyle = '#0e0e0e'; hg.fillRect(0, 0, 128, 192); hg.fillStyle = '#ece4cc'; hg.font = `bold 38px ${FONT}`; hg.textAlign = 'center'; hg.fillText(NAMES.mono, 64, 70);
  const ht = ctex(hc, 4); ht.repeat.set(1 / 1.2, 1 / 1.6); ht.offset.set(0.6 / 1.2, 0);
  const head = new THREE.Mesh(new THREE.ExtrudeGeometry(hs, { depth: 0.22, bevelEnabled: false }), [std({ map: ht, roughness: 0.4 }), std({ color: '#0e0e0e', roughness: 0.4 })]);
  head.position.set(0, 3.8 + NL, -0.05); head.rotation.x = -0.18; head.castShadow = true; g.add(head);
  const chrome = std({ color: '#c8ccd0', roughness: 0.25, metalness: 0.9 });
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { const tn = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 8), chrome); tn.rotation.z = Math.PI / 2; tn.position.set(sx * 0.58, 3.8 + NL + 0.35 + k * 0.33, -0.06 - (0.35 + k * 0.33) * 0.18); g.add(tn); }
  return g;
}

// ---------- the plaza arch: black steel posts, the arched band with the name, the round monogram, the tenant boards
function plazaArch(glow: Glow, steel: THREE.Material, conc: THREE.Material) {
  const g = new THREE.Group();
  // the raised pad
  g.add(box(6.2, 0.45, 2.6, conc, 0, 0, 0));
  const span = 4.6, post = 3.7;
  for (const x of [-span / 2, 0, span / 2]) g.add(box(0.18, post + (x === 0 ? -0.6 : 0), 0.18, steel, x, 0.45, 0));
  // the arched band: between two arcs, extruded thin
  const rise = 0.75, chord = span + 0.4, R1 = (chord * chord) / (8 * rise) + rise / 2, cy = post + 0.45 + rise - R1, a1 = Math.asin(chord / 2 / R1);
  const band = new THREE.Shape(), th = 0.48;
  band.absarc(0, cy, R1, Math.PI / 2 + a1, Math.PI / 2 - a1, true);
  band.absarc(0, cy, R1 + th, Math.PI / 2 - a1, Math.PI / 2 + a1, false);
  const bg = new THREE.ExtrudeGeometry(band, { depth: 0.1, bevelEnabled: false, curveSegments: 24 }); bg.translate(0, 0, -0.05);
  g.add(new THREE.Mesh(bg, steel));
  // the name along the band, on both faces (each face reads the right way round)
  const [c, cg] = canvas(1024, 256), ppm = 1024 / (chord + 1.2), X = (x: number) => 512 + x * ppm, Y = (y: number) => 256 - (y - (cy + R1 - 0.3)) * ppm;
  cg.font = `bold ${Math.round(0.3 * ppm)}px ${FONT}`; cg.fillStyle = '#f2f2ee'; cg.textAlign = 'center'; cg.textBaseline = 'middle';
  const name = NAMES.plaza, rr = R1 + th / 2, spanA = Math.min(a1 * 1.8, (name.length * 0.3 * 0.75) / rr);
  for (let i = 0; i < name.length; i++) { const a = Math.PI / 2 + spanA / 2 - (spanA * i) / (name.length - 1), x = Math.cos(a) * rr, y = cy + Math.sin(a) * rr; cg.save(); cg.translate(X(x), Y(y)); cg.rotate(Math.PI / 2 - a); cg.fillText(name[i], 0, 0); cg.restore(); }
  const tt = ctex(c, 4), tm = glow(std({ map: tt, transparent: true, alphaTest: 0.35, emissive: '#ffffff', emissiveMap: tt, roughness: 0.6 }), 0, 0.6);
  const ph = 256 / ppm, pw = 1024 / ppm, pyc = cy + R1 - 0.3 + 256 / ppm / 2 - 256 / ppm / 2;
  for (const [z, ry] of [[0.06, 0], [-0.06, Math.PI]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), tm); p.position.set(0, pyc - ph / 2 + 256 / ppm, z); p.rotation.y = ry; g.add(p); }
  // the round monogram hung in the middle of the arch
  const [mc, mg] = canvas(256, 256);
  mg.fillStyle = '#f2f2ee'; mg.beginPath(); mg.arc(128, 128, 124, 0, Math.PI * 2); mg.fill();
  mg.strokeStyle = '#141414'; mg.lineWidth = 14; mg.beginPath(); mg.arc(128, 128, 112, 0, Math.PI * 2); mg.stroke();
  mg.fillStyle = '#141414'; mg.font = `bold 120px ${FONT}`; mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.fillText(NAMES.mono, 128, 134, 190);
  const mt = ctex(mc, 4), mm = std({ map: mt, transparent: true, alphaTest: 0.4, roughness: 0.6 });
  for (const [z, ry] of [[0.07, 0], [-0.07, Math.PI]]) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), mm); d.position.set(0, post + 0.05, z); d.rotation.y = ry; g.add(d); }
  g.add(box(0.12, 0.12, 0.12, steel, 0, post + 0.55, 0));
  // the tenant boards between the posts, readable both ways
  NAMES.boards.forEach((lines, i) => {
    const [bc, bgc] = canvas(256, 320);
    bgc.fillStyle = '#f4f4f0'; bgc.fillRect(0, 0, 256, 320); bgc.strokeStyle = '#1a1a1a'; bgc.lineWidth = 6; bgc.strokeRect(3, 3, 250, 314);
    lines.forEach((t, j) => { const y = 24 + j * (300 / lines.length); bgc.fillStyle = j === 0 ? '#1a1a1a' : '#2a2a2a'; bgc.fillRect(14, y + 70 - 4, 228, 2); bgc.font = `bold ${j === 0 && i === 0 ? 30 : 26}px Arial, sans-serif`; bgc.textAlign = 'center'; bgc.textBaseline = 'middle'; bgc.fillText(t, 128, y + 34, 228); });
    const bm = glow(std({ map: ctex(bc, 4), emissive: '#ffffff', emissiveMap: ctex(bc, 4), roughness: 0.7 }), 0.0, 0.3);
    const x = i === 0 ? -span / 4 : span / 4;
    for (const [z, ry] of [[0.1, 0], [-0.1, Math.PI]]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.0), bm); b.position.set(x, 0.45 + 0.6 + 1.0, z); b.rotation.y = ry; g.add(b); }
    g.add(box(1.7, 2.1, 0.16, steel, x, 0.45 + 0.55, 0));
  });
  g.traverse((o) => { o.castShadow = true; });
  return g;
}
