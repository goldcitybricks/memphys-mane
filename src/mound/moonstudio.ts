// MOON STUDIO: the game's take on Sun Studio, 706 Union Avenue at the corner of Marshall Avenue.
// Modeled and painted by hand from Jack's five reference photos (29 Nov 2026). No photo pixels are used, every
// "Sun" is a "Moon", and the record logo on the side wall is our own design (a crescent, not the real label's mark).
// The portraits in the windows are generic silhouettes, not real musicians.
//
// What's here, as seen from Marshall Avenue (the storefront faces Marshall; the corner plaza faces Union):
//   - a two-story dark brown brick block with a stepped parapet, a stone diamond, vents and stone belt courses,
//     and a one-story wing on its left with neon MOON letters over a white storefront ("MEMPHYS Recording Service")
//   - green ribbed metal window awnings, the long green fabric awning, two wooden benches, the big MOON STUDIO neon
//   - the giant cream hollow-body guitar hanging off the corner, over a little white entry booth
//     (glass-block window, wooden door)
//   - a sticker-covered utility pole and a sticker-covered post with a green historical marker
//   - the side wall painted pink over the brick, with the MOON Studio record logo, MOON STUDIO in big letters,
//     FREE PARKING IN REAR, poster frames and conduit
//   - the corner plaza: shrub beds, black benches, potted palms and a painted tire planter
//
// The OpenStreetMap building is drawn here instead of by real.ts (real.ts skips anything in `replaced`).
// x runs east, z runs south, one unit is one meter.
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';

type V2 = [number, number];

export interface MoonStudio {
  root: THREE.Group;
  replaced: Set<number>; // OSM buildings drawn here, which the chunk builder must skip
  setNight(n: number): void;
  glows: [THREE.Material, number, number][];
  spot: { x: number; z: number; yaw: number } | null; // out on Marshall, looking at the storefront (for testing)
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
  brick: ['#5c3527', '#66392a', '#523022', '#6e4232', '#5a3628', '#4a2b20', '#734634', '#60382a', '#7a4c38'],
  brickWing: ['#6a3e2c', '#74452f', '#5e3828', '#7c4c36', '#6a4030', '#58341f', '#805438'],
  mortar: '#857565',
  stone: '#d2c8b0', stoneDark: '#a89e88',
  pink: '#b98b7d', pinkHi: '#c79a8c', pinkLo: '#a87c70',
  cream: '#ece0b0', creamDark: '#d8c890',
  ink: '#33261c',
  awning: '#1f4c3c', awningHi: '#2d6a56', awningLo: '#204c40',
  white: '#eeede8', whiteShade: '#d8d6cf',
  neonRed: '#ff3a3a', neonBlue: '#5ab8ff', neonPink: '#ff9a7a',
};

// ---------- painting a wall: meters in, pixels out (u along the wall from the viewer's left, y up from the sidewalk)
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
  X(u: number) { return u * this.px; }
  Y(y: number) { return (this.H - y) * this.px; }
  rect(u0: number, y0: number, u1: number, y1: number, fill: string | CanvasGradient, g: CanvasRenderingContext2D = this.g) {
    g.fillStyle = fill; g.fillRect(this.X(u0), this.Y(y1), (u1 - u0) * this.px, (y1 - y0) * this.px);
  }
  // running-bond brick, every brick its own shade
  brick(u0: number, y0: number, u1: number, y1: number, pal: string[], mortar = K.mortar) {
    const g = this.g, px = this.px, ch = 0.0775 * px, bl = 0.215 * px, m = Math.max(0.45, ch * 0.13);
    g.save(); g.beginPath(); g.rect(this.X(u0), this.Y(y1), (u1 - u0) * px, (y1 - y0) * px); g.clip();
    g.fillStyle = mortar; g.fillRect(this.X(u0), this.Y(y1), (u1 - u0) * px, (y1 - y0) * px);
    let row = 0;
    for (let y = this.Y(y0); y > this.Y(y1) - ch; y -= ch, row++) {
      const off = (row % 2) * bl * 0.5 + ((row * 7) % 3) * 0.3;
      for (let x = this.X(u0) - off - bl; x < this.X(u1); x += bl) {
        g.fillStyle = pal[Math.floor(this.R() * pal.length)];
        g.fillRect(x + m, y - ch + m, bl - m * 2, ch - m * 2);
        if (this.R() < 0.18) { g.fillStyle = this.R() < 0.5 ? 'rgba(0,0,0,0.14)' : 'rgba(255,230,200,0.08)'; g.fillRect(x + m, y - ch + m, bl - m * 2, ch - m * 2); }
      }
    }
    g.restore();
  }
  // a vertical soldier course over a window, stone squares at the ends
  lintel(u0: number, u1: number, y: number) {
    const g = this.g, px = this.px;
    this.rect(u0 - 0.12, y, u1 + 0.12, y + 0.27, K.mortar);
    for (let x = this.X(u0 - 0.12); x < this.X(u1 + 0.12) - 1; x += 0.077 * px) { g.fillStyle = ['#7c4c38', '#8a5842', '#74462f'][Math.floor(this.R() * 3)]; g.fillRect(x + 0.6, this.Y(y + 0.26), 0.077 * px - 1.2, 0.25 * px); }
    this.stone(u0 - 0.36, y + 0.02, u0 - 0.12, y + 0.26); this.stone(u1 + 0.12, y + 0.02, u1 + 0.36, y + 0.26);
  }
  stone(u0: number, y0: number, u1: number, y1: number, col = K.stone) {
    this.rect(u0, y0, u1, y1, col);
    this.rect(u0, y0, u1, y0 + Math.min(0.03, (y1 - y0) * 0.2), 'rgba(0,0,0,0.18)');
    for (let i = 0; i < (u1 - u0) * (y1 - y0) * 300; i++) { this.g.fillStyle = this.R() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)'; this.g.fillRect(this.X(u0 + this.R() * (u1 - u0)), this.Y(y0 + this.R() * (y1 - y0)), 2, 2); }
  }
  // a little cast vent: stone frame, a grid of holes
  vent(u: number, y: number) {
    this.stone(u - 0.24, y - 0.14, u + 0.24, y + 0.14);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) this.rect(u - 0.19 + i * 0.066, y - 0.09 + j * 0.065, u - 0.19 + i * 0.066 + 0.036, y - 0.09 + j * 0.065 + 0.036, '#2a2420');
  }
  diamond(u: number, y: number, r: number) {
    const g = this.g; g.fillStyle = K.stone; g.beginPath(); g.moveTo(this.X(u), this.Y(y + r)); g.lineTo(this.X(u + r), this.Y(y)); g.lineTo(this.X(u), this.Y(y - r)); g.lineTo(this.X(u - r), this.Y(y)); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; g.stroke();
  }
  // a notched corner: every other pair of courses steps out (a stripe of shadow and a stripe of light)
  racking(u: number, y0: number, y1: number, side: 1 | -1) {
    for (let y = y0; y < y1; y += 0.31) {
      this.rect(side > 0 ? u : u - 0.09, y, side > 0 ? u + 0.09 : u, y + 0.155, 'rgba(0,0,0,0.33)');
      this.rect(side > 0 ? u : u - 0.09, y + 0.15, side > 0 ? u + 0.09 : u, y + 0.17, 'rgba(255,220,190,0.15)');
    }
  }
  // grime: darker toward the sidewalk, streaks under sills
  grime(u0: number, u1: number, y1: number) {
    const g = this.g, gr = g.createLinearGradient(0, this.Y(0), 0, this.Y(y1));
    gr.addColorStop(0, 'rgba(30,22,16,0.28)'); gr.addColorStop(1, 'rgba(30,22,16,0)');
    g.fillStyle = gr; g.fillRect(this.X(u0), this.Y(y1), (u1 - u0) * this.px, y1 * this.px);
  }
  streaks(u0: number, u1: number, y: number, len: number) {
    for (let i = 0; i < (u1 - u0) * 6; i++) { const u = u0 + this.R() * (u1 - u0), l = len * (0.3 + this.R() * 0.7); const gr = this.g.createLinearGradient(0, this.Y(y), 0, this.Y(y - l)); gr.addColorStop(0, 'rgba(20,16,12,0.22)'); gr.addColorStop(1, 'rgba(20,16,12,0)'); this.g.fillStyle = gr; this.g.fillRect(this.X(u), this.Y(y), 2 + this.R() * 3, l * this.px); }
  }
  // white-framed glass; `inside` paints the panes
  window(u0: number, y0: number, u1: number, y1: number, panes: number, inside: (u0: number, y0: number, u1: number, y1: number, k: number) => void, frame = K.white) {
    this.rect(u0, y0, u1, y1, frame);
    const f = 0.07, w = (u1 - u0 - f * (panes + 1)) / panes;
    for (let k = 0; k < panes; k++) {
      const a = u0 + f + k * (w + f);
      inside(a, y0 + f, a + w, y1 - f, k);
      // the meeting rail of a double-hung sash
      this.rect(a, (y0 + y1) / 2 - 0.03, a + w, (y0 + y1) / 2 + 0.03, frame);
    }
    this.rect(u0 - 0.06, y0 - 0.08, u1 + 0.06, y0, K.stone);
  }
  glass(u0: number, y0: number, u1: number, y1: number, top = '#3a4650', bot = '#1c2228') {
    const g = this.g, gr = g.createLinearGradient(0, this.Y(y1), 0, this.Y(y0)); gr.addColorStop(0, top); gr.addColorStop(1, bot);
    g.fillStyle = gr; g.fillRect(this.X(u0), this.Y(y1), (u1 - u0) * this.px, (y1 - y0) * this.px);
    // a sky reflection across the glass
    g.fillStyle = 'rgba(200,220,235,0.12)'; g.beginPath(); g.moveTo(this.X(u0), this.Y(y1 - (y1 - y0) * 0.1)); g.lineTo(this.X(u0 + (u1 - u0) * 0.5), this.Y(y1)); g.lineTo(this.X(u0 + (u1 - u0) * 0.75), this.Y(y1)); g.lineTo(this.X(u0), this.Y(y0 + (y1 - y0) * 0.3)); g.closePath(); g.fill();
  }
  // horizontal blinds behind glass
  blinds(u0: number, y0: number, u1: number, y1: number, col = '#d8d6d0') {
    this.rect(u0, y0, u1, y1, col);
    for (let y = y0; y < y1; y += 0.05) this.rect(u0, y, u1, y + 0.012, 'rgba(0,0,0,0.16)');
    this.rect(u0, y0, u1, y1, 'rgba(40,50,60,0.12)');
  }
  // neon tubes: the dark glass by day, the glow in the lit map
  neon(text: string, u: number, y: number, h: number, col: string, font: string, maxW = 99, align: CanvasTextAlign = 'center') {
    for (const [g, glow] of [[this.g, false], [this.l, true]] as const) {
      g.save(); g.font = font.replace('#', `${Math.round(h * this.px)}px`); g.textAlign = align; g.textBaseline = 'middle';
      const w = g.measureText(text).width, s = Math.min(1, (maxW * this.px) / w);
      g.translate(this.X(u), this.Y(y)); g.scale(s, 1);
      g.lineJoin = 'round'; g.lineWidth = Math.max(1.5, h * this.px * 0.09);
      if (glow) { g.shadowColor = col; g.shadowBlur = h * this.px * 0.5; g.strokeStyle = col; g.strokeText(text, 0, 0); g.strokeText(text, 0, 0); g.shadowBlur = 0; g.strokeStyle = '#fff'; g.lineWidth *= 0.4; g.strokeText(text, 0, 0); }
      else { g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth *= 1.6; g.strokeText(text, 1, 1); g.strokeStyle = col; g.lineWidth /= 1.6; g.shadowColor = col; g.shadowBlur = h * this.px * 0.25; g.strokeText(text, 0, 0); g.shadowBlur = 0; g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth *= 0.35; g.strokeText(text, 0, 0); }
      g.restore();
    }
  }
  texture() {
    const map = ctex(this.c), lit = ctex(this.lc);
    map.repeat.set(1 / this.len, 1 / this.H); lit.repeat.set(1 / this.len, 1 / this.H);
    return { map, lit };
  }
}

// a generic portrait poster: a silhouette, never a real face
function portrait(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, kind: number, dark = false) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, dark ? '#4a4a48' : '#e4e2dc'); gr.addColorStop(1, dark ? '#1a1a1a' : '#a8a6a0');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  const cx = x + w * (0.5 + ((kind % 3) - 1) * 0.06), hy = y + h * 0.42, r = Math.min(w, h) * 0.2;
  g.fillStyle = dark ? '#d8d6d0' : '#262626';
  // shoulders and collar
  g.beginPath(); g.ellipse(cx, y + h * 1.02, w * 0.46, h * 0.36, 0, Math.PI, 0); g.fill();
  g.fillRect(cx - r * 0.45, hy + r * 0.6, r * 0.9, h * 0.25);
  // head
  g.beginPath(); g.ellipse(cx, hy, r * 0.82, r, 0, 0, Math.PI * 2); g.fill();
  // hair: a tall pompadour, a short crop, or long hair
  g.beginPath();
  if (kind % 3 === 0) { g.ellipse(cx + r * 0.15, hy - r * 0.75, r * 0.95, r * 0.6, -0.25, 0, Math.PI * 2); }
  else if (kind % 3 === 1) { g.ellipse(cx, hy - r * 0.45, r * 0.88, r * 0.62, 0, Math.PI, 0); }
  else { g.ellipse(cx, hy + r * 0.2, r * 1.15, r * 1.35, 0, Math.PI, 0); g.rect(cx - r * 1.15, hy + r * 0.2, r * 2.3, r * 1.1); }
  g.fill();
  // a soft grain
  g.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 60; i++) g.fillRect(x + ((i * 37) % 100) / 100 * w, y + ((i * 61) % 100) / 100 * h, 2, 2);
  g.restore();
}

// our own record logo: a cream disc, a record with a crescent moon on its label, MOON across the top, Studio in script
function logo(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, fade = 1) {
  g.save(); g.globalAlpha = fade;
  g.fillStyle = K.cream; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = K.ink; g.lineWidth = r * 0.035; g.beginPath(); g.arc(cx, cy, r * 0.97, 0, Math.PI * 2); g.stroke();
  g.lineWidth = r * 0.02; g.beginPath(); g.arc(cx, cy, r * 0.8, 0, Math.PI * 2); g.stroke();
  // the arched lines around the rim
  const arc = (text: string, rad: number, mid: number, size: number, top: boolean) => {
    g.font = `bold ${size}px Arial, Helvetica, sans-serif`; g.fillStyle = K.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    const total = g.measureText(text).width * 1.12; let a = mid - (top ? 1 : -1) * (total / rad) / 2;
    for (const ch of text) {
      const w = g.measureText(ch).width * 1.12, da = (w / rad) * (top ? 1 : -1);
      g.save(); g.translate(cx + Math.cos(a + da / 2) * rad, cy + Math.sin(a + da / 2) * rad); g.rotate(a + da / 2 + (top ? Math.PI / 2 : -Math.PI / 2)); g.fillText(ch, 0, 0); g.restore();
      a += da;
    }
  };
  arc('THE LEGENDARY', r * 0.885, -Math.PI / 2, r * 0.12, true);
  arc('MEMPHYS, TENNESSEE', r * 0.885, Math.PI / 2, r * 0.1, false);
  // the record
  g.fillStyle = '#2a221c'; g.beginPath(); g.arc(cx, cy, r * 0.66, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(236,224,176,0.35)'; g.lineWidth = Math.max(1, r * 0.008);
  for (let k = 0.3; k < 0.64; k += 0.035) { g.beginPath(); g.arc(cx, cy, r * k, 0, Math.PI * 2); g.stroke(); }
  g.fillStyle = K.cream; g.beginPath(); g.arc(cx, cy, r * 0.26, 0, Math.PI * 2); g.fill();
  // the crescent and a star on the label
  g.fillStyle = '#d8a030'; g.beginPath(); g.arc(cx - r * 0.02, cy, r * 0.2, 0, Math.PI * 2); g.fill();
  g.fillStyle = K.cream; g.beginPath(); g.arc(cx + r * 0.07, cy - r * 0.05, r * 0.18, 0, Math.PI * 2); g.fill();
  const star = (x: number, y: number, s: number) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? s * 0.42 : s; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); };
  g.fillStyle = '#d8a030'; star(cx + r * 0.12, cy + r * 0.02, r * 0.06);
  g.fillStyle = '#2a221c'; g.beginPath(); g.arc(cx, cy, r * 0.025, 0, Math.PI * 2); g.fill();
  // MOON and Studio, cream with a dark outline, riding over the record
  const word = (text: string, y: number, size: number, weight: string, font: string, skew = 0) => {
    g.save(); g.translate(cx, y); g.transform(1, 0, skew, 1, 0, 0);
    g.font = `${weight} ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = g.measureText(text).width, s = Math.min(1, (r * 1.45) / w); g.scale(s, 1);
    g.lineJoin = 'round'; g.strokeStyle = K.ink; g.lineWidth = size * 0.16; g.strokeText(text, 0, 0);
    g.fillStyle = K.cream; g.fillText(text, 0, 0); g.restore();
  };
  word('MOON', cy - r * 0.43, r * 0.46, '900', 'Impact, "Arial Black", Arial, sans-serif');
  word('Studio', cy + r * 0.44, r * 0.42, 'italic bold', '"Brush Script MT", "Segoe Script", "URW Chancery L", cursive', -0.15);
  g.restore();
}

// an extruded wall: `profile` is its outline (u along, y up), built from a to b, its face looking out to the right of
// travel... which, with x east and z south, is the side a viewer stands on when a is on their left
function wallGroup(a: V2, b: V2) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
  const g = new THREE.Group(); g.position.set(a[0], 0, a[1]); g.rotation.y = Math.atan2(-dz, dx);
  return { g, len };
}
function extrude(profile: V2[], thick: number, mats: THREE.Material | THREE.Material[]) {
  const s = new THREE.Shape(); profile.forEach(([u, y], i) => (i ? s.lineTo(u, y) : s.moveTo(u, y)));
  const geo = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 6 });
  const m = new THREE.Mesh(geo, mats); m.position.z = -thick; m.castShadow = true; m.receiveShadow = true;
  return m;
}

// ---------- the build
export function buildMoonStudio(D: RealData, C: Colliders, lowSpec: boolean): MoonStudio {
  const root = new THREE.Group(); root.name = 'moon-studio';
  const replaced = new Set<number>();
  const dayGlow: [THREE.MeshStandardMaterial, number, number][] = [];
  const glow = (m: THREE.MeshStandardMaterial, day: number, night: number) => { dayGlow.push([m, day, night]); return m; };
  const api: MoonStudio = { root, replaced, spot: null, glows: dayGlow, setNight(n) { for (const [m, d, nn] of dayGlow) m.emissiveIntensity = d + (nn - d) * n; } };

  // find it: by name, else whatever stands at the corner
  let bi = D.buildings.findIndex((b) => b.n === 'Sun Studio');
  const centroid = (p: number[]): V2 => { let x = 0, z = 0; for (let k = 0; k < p.length; k += 2) { x += p[k]; z += p[k + 1]; } return [x / (p.length / 2), z / (p.length / 2)]; };
  if (bi < 0) bi = D.buildings.findIndex((b) => { const [x, z] = centroid(b.p); return Math.hypot(x + 3435.3, z + 1022.9) < 6; });
  if (bi < 0) return api;
  const bd = D.buildings[bi]; bd.n = 'Moon Studio';
  for (const p of D.pois) p.n = p.n.replace(/^Sun (Studio|Cafe)/, 'Moon $1');
  replaced.add(bi);

  // the corner: where Marshall Avenue ends at Union
  const lines = (re: RegExp) => D.roads.filter((r) => r.n && re.test(r.n));
  const marshall = lines(/^Marshall Avenue$/), union = lines(/^Union Avenue$/);
  let corner: V2 = [-3433.9, -993.0], best = Infinity;
  for (const r of marshall) for (const k of [0, r.p.length - 2]) for (const u of union) for (let j = 0; j < u.p.length; j += 2) {
    const d = Math.hypot(r.p[k] - u.p[j], r.p[k + 1] - u.p[j + 1]); if (d < best) { best = d; corner = [r.p[k], r.p[k + 1]]; }
  }
  // the footprint: B is the vertex nearest the corner, A the far end of the storefront (B's longest edge),
  // then the rest of the outline from B back around to A, dropping jogs under 3 m
  const P: V2[] = []; for (let k = 0; k < bd.p.length; k += 2) P.push([bd.p[k], bd.p[k + 1]]);
  const n = P.length, ib = P.reduce((bi2, p, i) => (Math.hypot(p[0] - corner[0], p[1] - corner[1]) < Math.hypot(P[bi2][0] - corner[0], P[bi2][1] - corner[1]) ? i : bi2), 0);
  const nxt = (i: number, s: number) => (i + s + n) % n;
  const dist = (p: V2, q: V2) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  const dirA = dist(P[ib], P[nxt(ib, 1)]) > dist(P[ib], P[nxt(ib, -1)]) ? 1 : -1;
  const A = P[nxt(ib, dirA)], B = P[ib];
  const back: V2[] = [];
  for (let i = nxt(ib, -dirA); i !== nxt(ib, dirA); i = nxt(i, -dirA)) { const prev = back.length ? back[back.length - 1] : B; if (dist(prev, P[i]) >= 3) back.push(P[i]); }
  if (back.length < 2) return api;
  const E1 = back[0];

  // frames: f runs along the storefront from A to B, nf looks out at Marshall; e runs down the side wall from B, ne looks out at the plaza
  const L = dist(A, B);
  const f: V2 = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], nf: V2 = [-f[1], f[0]];
  const LE = dist(B, E1), e: V2 = [(E1[0] - B[0]) / LE, (E1[1] - B[1]) / LE], ne: V2 = [-e[1], e[0]];
  // make sure the normals point out of the building
  const [cx0, cz0] = centroid(bd.p);
  if (nf[0] * (A[0] - cx0) + nf[1] * (A[1] - cz0) < 0) return api; // the outline isn't what we expect
  const FW = (u: number, z: number): V2 => [A[0] + f[0] * u + nf[0] * z, A[1] + f[1] * u + nf[1] * z]; // front frame to world
  const EW = (u: number, z: number): V2 => [B[0] + e[0] * u + ne[0] * z, B[1] + e[1] * u + ne[1] * z]; // side frame to world

  // the wing takes the left 40% of the storefront; the split runs back parallel to the side wall
  const Wl = L * 0.4, Wm = L - Wl, M = FW(Wl, 0);
  // (straight back from the storefront would leave the main block a sliver at the back; parallel to the side wall
  // shows a long slanted wall over the wing from the street; halfway between reads right from both)
  const sd: V2 = (() => { const x = e[0] - nf[0], z = e[1] - nf[1], l = Math.hypot(x, z); return [x / l, z / l]; })();
  let Mb: V2 | null = null;
  { const chain = [...back, A]; for (let i = 0; i + 1 < chain.length && !Mb; i++) {
    const p = chain[i], q = chain[i + 1], sx = q[0] - p[0], sz = q[1] - p[1], den = sd[0] * sz - sd[1] * sx; if (Math.abs(den) < 1e-6) continue;
    const t = ((p[0] - M[0]) * sz - (p[1] - M[1]) * sx) / den, s = ((p[0] - M[0]) * sd[1] - (p[1] - M[1]) * sd[0]) / den;
    if (t > 0 && s >= 0 && s <= 1) Mb = [M[0] + sd[0] * t, M[1] + sd[1] * t];
  } }
  if (!Mb) Mb = [M[0] + sd[0] * 15, M[1] + sd[1] * 15];
  // which back vertices belong to which part: the main block is on B's side of the split line
  const side = (p: V2) => sd[0] * (p[1] - M[1]) - sd[1] * (p[0] - M[0]);
  const sB = Math.sign(side(B));
  const mainPoly: V2[] = [M, B, ...back.filter((p) => Math.sign(side(p)) === sB), Mb];
  const wingPoly: V2[] = [A, M, Mb, ...back.filter((p) => Math.sign(side(p)) !== sB)];

  const PX = lowSpec ? 40 : 72;
  const H = 10.6; // painted height of the hero walls
  const um = (x: number) => Wl + (x / 10.4) * Wm; // positions on the main block, measured off the photos (10.4 m wide)

  // shared materials
  const stoneM = std({ color: K.stone, roughness: 0.9 });
  const brickTile = (() => {
    const p = new Paint(2, 2, lowSpec ? 64 : 128, 9); p.brick(0, 0, 2, 2, K.brick);
    const t = ctex(p.c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.5, 0.5); return t;
  })();
  const brickM = std({ map: brickTile, roughness: 0.92 });
  const whiteM = std({ color: K.white, roughness: 0.8 });
  const darkMetal = std({ color: '#2a2c2e', roughness: 0.5, metalness: 0.6 });
  const steel = std({ color: '#9a9ea2', roughness: 0.35, metalness: 0.8 });

  // ======================= the storefront (Marshall Avenue side) =======================
  {
    const p = new Paint(L, H, PX, 701);
    // brick everywhere, the wing a touch warmer
    p.brick(Wl, 0, L, H, K.brick); p.brick(0, 0, Wl, H, K.brickWing);
    // piers on the main block, with their notched edges
    p.racking(Wl, 5.4, 10.0, 1); p.racking(um(1.3), 5.4, 9.7, -1); p.racking(um(8.7), 5.4, 9.8, 1); p.racking(L, 0, 10.2, -1);
    // the parapet: coping on every step, the raised middle with its diamond and the two vents
    const cap = (u0: number, u1: number, y: number) => p.stone(u0, y - 0.16, u1, y);
    cap(Wl, um(1.3), 10.0); cap(um(1.3), um(2.1), 9.7); cap(um(2.5), um(7.5), 10.4); cap(um(7.9), um(8.7), 9.8); cap(um(8.7), L, 10.2);
    cap(0, 0.9, 6.3); cap(0.9, Wl - 0.7, 6.0); cap(Wl - 0.7, Wl, 6.3);
    // the sloped shoulders of the middle step
    { const g = p.g; g.fillStyle = K.stone; for (const [x0, y0, x1, y1] of [[um(2.1), 9.7, um(2.5), 10.4], [um(7.5), 10.4, um(7.9), 9.8]]) { g.beginPath(); g.moveTo(p.X(x0), p.Y(y0)); g.lineTo(p.X(x1), p.Y(y1)); g.lineTo(p.X(x1), p.Y(y1 - 0.16)); g.lineTo(p.X(x0), p.Y(y0 - 0.16)); g.closePath(); g.fill(); } }
    p.diamond(um(4.95), 9.6, 0.32);
    p.vent(um(1.75), 8.95); p.vent(um(4.95), 8.95); p.vent(um(9.4), 8.95);
    // cornice band and the stone belt course at the upstairs sills (it runs across the wing too)
    p.stone(Wl, 8.55, L, 8.77); p.stone(0, 5.24, L, 5.4);
    // upstairs: a narrow lace-curtained sash on the left, then two pairs with portrait posters under green awnings
    const lace = (u0: number, y0: number, u1: number, y1: number) => { p.rect(u0, y0, u1, y1, '#e8e6e0'); for (let i = 0; i < 40; i++) p.rect(u0 + p.R() * (u1 - u0), y0 + p.R() * (y1 - y0), u0 + 0.03 + p.R() * (u1 - u0), y0 + 0.03 + p.R() * (y1 - y0), 'rgba(160,150,140,0.25)'); p.rect(u0, y0, u1, y1, 'rgba(255,240,210,0.12)', p.l); };
    p.lintel(um(0.6), um(1.45), 7.66); p.window(um(0.6), 5.45, um(1.45), 7.66, 1, lace);
    let kind = 0;
    const posters = (u0: number, y0: number, u1: number, y1: number) => { p.rect(u0, y0, u1, y1, '#1c2024'); portrait(p.g, p.X(u0), p.Y(y1), (u1 - u0) * PX, (y1 - y0) * PX * 0.62, kind++); p.glass(u0, y0, u1, y0 + (y1 - y0) * 0.38, '#3a4650', '#20262c'); p.rect(u0, y0 + (y1 - y0) * 0.38, u1, y1, 'rgba(255,230,190,0.35)', p.l); };
    for (const [x0, x1] of [[2.6, 4.9], [6.4, 8.6]]) { p.lintel(um(x0), um(x1), 7.62); p.window(um(x0), 5.45, um(x1), 7.62, 2, posters); }
    p.streaks(Wl, L, 5.24, 0.5);
    // ---- the main block's ground floor
    p.rect(um(1.55), 0, um(9.0), 0.62, K.white); p.rect(um(1.55), 0.58, um(9.0), 0.62, K.whiteShade);
    // the door ("please use other door")
    p.rect(um(0.42), 0, um(1.5), 2.62, K.white);
    p.glass(um(0.5), 0.08, um(1.42), 2.54, '#2a3440', '#14181c');
    p.rect(um(0.5), 1.0, um(1.42), 1.05, '#c8c8c8');
    { const g = p.g; g.fillStyle = '#e8e8e8'; g.font = `${Math.round(0.07 * PX)}px Arial`; g.textAlign = 'center'; g.fillText('Please use other door', p.X(um(0.96)), p.Y(1.75)); }
    // the bronze plaque on the pier
    p.rect(um(2.05), 1.5, um(2.6), 1.92, '#4a3a28'); p.rect(um(2.09), 1.54, um(2.56), 1.88, '#6a5636');
    for (let i = 0; i < 4; i++) p.rect(um(2.14), 1.6 + i * 0.065, um(2.5), 1.62 + i * 0.065, 'rgba(230,210,160,0.5)');
    // the big window: white frame, slim mullions, a dim room behind, the red neon
    p.rect(um(3.05), 0.62, um(9.0), 2.66, K.white);
    p.glass(um(3.13), 0.68, um(8.92), 2.58, '#3c4852', '#1a1e22');
    for (let x = um(3.13); x < um(8.92); x += 0.44) p.rect(x, 0.68, x + 0.05, 2.58, '#e8e6e0');
    p.rect(um(3.13), 2.2, um(8.92), 2.58, 'rgba(220,218,210,0.55)'); // blinds pulled half down
    p.neon('MOON', um(6.05), 1.72, 0.42, K.neonRed, 'bold # "Arial Black", Arial, sans-serif', 1.7);
    p.neon('STUDIO', um(6.05), 1.2, 0.42, K.neonRed, 'bold # "Arial Black", Arial, sans-serif', 2.2);
    // a little neon crescent before MOON
    for (const [g, gl] of [[p.g, false], [p.l, true]] as const) { g.save(); g.strokeStyle = gl ? K.neonPink : '#ffb070'; g.lineWidth = 0.045 * PX; if (gl) { g.shadowColor = K.neonPink; g.shadowBlur = 12; } const cx = p.X(um(4.75)), cy = p.Y(1.5), r = 0.3 * PX; g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.3, Math.PI * 1.7); g.arc(cx + r * 0.42, cy - r * 0.08, r * 0.78, Math.PI * 1.55, Math.PI * 0.45, true); g.closePath(); g.stroke(); g.restore(); }
    // ---- the wing's ground floor: a white storefront, two windows of blinds and "MEMPHYS Recording Service" neon, a white door
    p.rect(0.62, 0, Wl - 0.12, 3.62, K.white); p.rect(0.62, 3.55, Wl - 0.12, 3.62, K.whiteShade); p.rect(0.62, 0, Wl - 0.12, 0.08, '#b8b6ae');
    for (const [u0, u1] of [[0.85, 2.8], [Wl - 2.35, Wl - 0.4]] as const) {
      p.rect(u0 - 0.08, 0.72, u1 + 0.08, 2.62, '#c8c6be');
      p.blinds(u0, 0.8, u1, 2.54);
      const c = (u0 + u1) / 2;
      p.neon('MEMPHYS', c, 2.22, 0.2, K.neonRed, 'bold # Arial, sans-serif', (u1 - u0) * 0.62);
      p.neon('Recording', c, 1.72, 0.36, K.neonBlue, 'italic bold # "Brush Script MT", "Segoe Script", cursive', (u1 - u0) * 0.86);
      p.neon('SERVICE', c, 1.2, 0.2, K.neonRed, 'bold # Arial, sans-serif', (u1 - u0) * 0.62);
    }
    { const du = (0.85 + 2.8) / 2 + ((Wl - 2.35 + Wl - 0.4) / 2 - (0.85 + 2.8) / 2) / 2; // the door, halfway between
      p.rect(du - 0.45, 0, du + 0.45, 2.5, '#d4d2ca'); p.rect(du - 0.4, 0.05, du + 0.4, 2.45, K.white);
      p.glass(du - 0.3, 1.1, du + 0.3, 2.3, '#3a4650', '#22282e'); p.blinds(du - 0.3, 1.8, du + 0.3, 2.3);
      p.rect(du + 0.26, 1.05, du + 0.32, 1.12, '#8a8a8a'); }
    // two little lamps on the wing's brick, and its notched corner
    for (const u of [0.45, Wl - 0.5]) { p.rect(u - 0.07, 4.85, u + 0.07, 5.05, '#1a1a1a'); p.rect(u - 0.05, 4.8, u + 0.05, 4.86, 'rgba(255,230,180,0.9)', p.l); }
    p.racking(0, 0, 6.3, 1);
    p.grime(0, L, 1.4);
    const { map, lit } = p.texture();
    const faceM = glow(std({ map, emissive: '#ffffff', emissiveMap: lit, roughness: 0.82 }), 0.35, 1.3);
    // the outline: the wing's low parapet with its raised ends, the main block's stepped one
    const prof: V2[] = [[0, 0], [L, 0], [L, 10.2], [um(8.7), 10.2], [um(8.7), 9.8], [um(7.9), 9.8], [um(7.5), 10.4], [um(2.5), 10.4], [um(2.1), 9.7], [um(1.3), 9.7], [um(1.3), 10.0], [Wl, 10.0], [Wl, 6.3], [Wl - 0.7, 6.3], [Wl - 0.7, 6.0], [0.9, 6.0], [0.9, 6.3], [0, 6.3]];
    const { g } = wallGroup(A, B);
    g.add(extrude(prof, 0.36, [faceM, stoneM]));
    // ledges that catch the light: the cornice, the belt course, the sills
    const ledge = (u0: number, u1: number, y: number, h: number, d: number, m: THREE.Material = stoneM) => { const b = new THREE.Mesh(new THREE.BoxGeometry(u1 - u0, h, d), m); b.position.set((u0 + u1) / 2, y + h / 2, d / 2); b.castShadow = !lowSpec; b.receiveShadow = true; g.add(b); return b; };
    ledge(Wl - 0.02, L + 0.02, 8.55, 0.22, 0.16);
    ledge(-0.02, L + 0.02, 5.24, 0.16, 0.1);
    ledge(0.6, Wl - 0.1, 3.58, 0.08, 0.08, whiteM); // the top of the white storefront
    // the notched brick down the corners, in relief
    const notch = new THREE.BoxGeometry(0.1, 0.155, 0.08);
    const notches: [number, number, number][] = [];
    for (let y = 5.45; y < 9.9; y += 0.31) notches.push([Wl + 0.05, y, 0.04]);
    for (let y = 0.1; y < 10.1; y += 0.31) notches.push([L - 0.05, y, 0.04]);
    const im = new THREE.InstancedMesh(notch, brickM, notches.length); const m4 = new THREE.Matrix4();
    notches.forEach(([u, y, z], i) => im.setMatrixAt(i, m4.makeTranslation(u, y + 0.08, z))); g.add(im);
    // the green ribbed metal awnings over the two pairs of upstairs windows
    for (const [x0, x1] of [[2.6, 4.9], [6.4, 8.6]]) g.add(metalAwning(um(x1) - um(x0) + 0.25, 0.95, 0.75, lowSpec).translateX((um(x0) + um(x1)) / 2).translateY(7.62));
    // the long green fabric awning over the main block's ground floor
    g.add(fabricAwning(L - 1.35 - (Wl - 0.15), lowSpec).translateX((Wl - 0.15 + L - 1.35) / 2).translateY(4.0));
    // MOON in big marquee letters, arched over the wing's storefront
    g.add(moonLetters(glow).translateX(Wl * 0.5).translateY(4.45).translateZ(0.06));
    // wooden benches under the awning
    for (const x of [4.2, 8.1]) { const b = woodBench(); b.position.set(um(x), 0, 0.55); g.add(b); }
    // a gooseneck lamp over the door
    { const arm = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 6, 10, Math.PI / 2), darkMetal); arm.rotation.y = Math.PI / 2; arm.position.set(um(4.4), 5.0, 0.0); g.add(arm);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.16, 10, 1, true), darkMetal); shade.position.set(um(4.4), 4.72, 0.28); g.add(shade); }
    root.add(g);
    for (const x of [4.2, 8.1]) { const [wx, wz] = FW(um(x), 0.55); C.addCircle(wx, wz, 0.55); }
  }

  // ======================= the side wall (the plaza, toward Union) =======================
  {
    const T = 3.2; // the dark brick corner tower
    const p = new Paint(LE, H, PX, 702);
    p.brick(0, 0, LE, H, K.brick);
    // paint over everything past the tower: pink, the brick still showing through
    { const g = p.g; g.save(); g.globalAlpha = 0.82; p.rect(T, 0, LE, H, K.pink); g.restore();
      for (let i = 0; i < LE * 30; i++) { const u = T + p.R() * (LE - T), y = p.R() * 8.7; p.rect(u, y, u + 0.1 + p.R() * 0.5, y + 0.05 + p.R() * 0.3, p.R() < 0.5 ? 'rgba(255,240,230,0.07)' : 'rgba(90,50,40,0.06)'); }
      // a few chips where the paint has flaked off to bare brick
      for (const [u, y, w, h] of [[4.0, 0.3, 0.5, 1.1], [3.5, 3.2, 0.25, 0.4], [9.8, 0.5, 0.3, 0.5], [16.4, 8.0, 0.6, 0.35], [21, 7.6, 0.4, 0.3]]) { p.g.save(); p.g.globalAlpha = 0.7; p.rect(u, y, u + w, y + h, '#c9b6a6'); p.g.restore(); }
    }
    // the tower: cornice, sill course, a window under a green awning, notched edges
    p.racking(0, 0, 10.2, 1); p.racking(T, 0, 10.2, -1);
    p.stone(0, 10.04, T, 10.2); p.stone(0, 8.55, T, 8.77); p.stone(0, 5.24, T, 5.4); p.vent(1.6, 9.2);
    p.lintel(0.95, 2.3, 7.6); p.window(0.95, 5.45, 2.3, 7.6, 1, (u0, y0, u1, y1) => p.glass(u0, y0, u1, y1));
    // the pink wall's coping (it drops down a step toward the back)
    p.stone(T, 8.56, 15, 8.7, K.pinkHi); p.stone(15, 8.06, LE, 8.2, K.pinkHi);
    p.vent(9.8, 8.1); p.vent(17.5, 7.6);
    // the logo, the big lettering, FREE PARKING IN REAR and a second, smaller logo further back
    logo(p.g, p.X(6.9), p.Y(6.6), 1.72 * PX);
    { const g = p.g; g.save(); g.font = `900 ${Math.round(0.95 * PX)}px Impact, "Arial Black", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const w = g.measureText('MOON STUDIO').width; g.translate(p.X(6.9), p.Y(4.55)); g.scale(Math.min(1.25, (5.9 * PX) / w), 1);
      g.lineJoin = 'round'; g.strokeStyle = K.ink; g.lineWidth = 0.09 * PX; g.strokeText('MOON STUDIO', 0, 0); g.fillStyle = K.cream; g.fillText('MOON STUDIO', 0, 0); g.restore();
      g.save(); g.globalAlpha = 0.85; g.font = `900 ${Math.round(0.56 * PX)}px Impact, "Arial Black", Arial, sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#e8d488';
      const w2 = g.measureText('FREE PARKING IN REAR').width; g.translate(p.X(12.4), p.Y(7.75)); g.scale(Math.min(1, (8.6 * PX) / w2), 1); g.fillText('FREE PARKING IN REAR', 0, 0); g.restore(); }
    logo(p.g, p.X(19.6), p.Y(5.6), 1.3 * PX, 0.78);
    // the boarded-up window and the one with an awning
    p.rect(11.7, 4.85, 12.85, 7.75, '#3a3632'); p.rect(11.78, 4.93, 12.77, 7.67, '#2a2622');
    for (let i = 0; i < 30; i++) { const u = 11.8 + p.R() * 0.95; p.rect(u, 4.95, u + 0.02, 7.65, 'rgba(120,110,100,0.25)'); }
    p.rect(11.65, 4.75, 12.9, 4.85, K.pinkHi);
    p.window(13.9, 5.1, 15.2, 7.4, 1, (u0, y0, u1, y1) => p.glass(u0, y0, u1, y1));
    // posters down low, in black frames: two figures in the big one, then portraits and a record
    const frame = (u0: number, y0: number, u1: number, y1: number, fill: (x: number, y: number, w: number, h: number) => void) => {
      p.rect(u0, y0, u1, y1, '#141414'); fill(p.X(u0 + 0.07), p.Y(y1 - 0.07), (u1 - u0 - 0.14) * PX, (y1 - y0 - 0.14) * PX);
    };
    frame(5.3, 0.62, 7.35, 3.3, (x, y, w, h) => { portrait(p.g, x, y, w * 0.5, h, 0, true); portrait(p.g, x + w * 0.5, y, w * 0.5, h, 2, true); p.g.fillStyle = 'rgba(255,255,255,0.08)'; p.g.fillRect(x, y, w, h * 0.3); });
    frame(11.55, 1.6, 12.75, 3.4, (x, y, w, h) => portrait(p.g, x, y, w, h, 1, true));
    frame(14.6, 2.55, 15.6, 3.65, (x, y, w, h) => portrait(p.g, x, y, w, h, 0, true));
    frame(14.6, 1.2, 15.6, 2.35, (x, y, w, h) => portrait(p.g, x, y, w, h, 2, true));
    frame(16.0, 1.5, 16.8, 3.1, (x, y, w, h) => { p.g.fillStyle = '#e8e0c0'; p.g.fillRect(x, y, w, h); p.g.fillStyle = '#1a1a1a'; p.g.beginPath(); p.g.arc(x + w / 2, y + h * 0.4, w * 0.42, 0, Math.PI * 2); p.g.fill(); p.g.fillStyle = '#c84a2a'; p.g.beginPath(); p.g.arc(x + w / 2, y + h * 0.4, w * 0.14, 0, Math.PI * 2); p.g.fill(); });
    // conduit and cable runs, and the camera boxes
    for (const [y, c] of [[4.2, '#3a3430'], [4.42, '#4a4440'], [4.3, '#c8c0b4']] as const) p.rect(T + 0.1, y, LE, y + 0.045, c);
    for (const [u, y0, y1] of [[4.4, 4.2, 5.4], [10.6, 3.6, 4.45], [18.2, 2.2, 4.45]]) p.rect(u, y0, u + 0.04, y1, '#3a3430');
    for (const u of [4.6, 11.3]) { p.rect(u - 0.12, 4.5, u + 0.12, 4.7, '#e8e8e6'); p.rect(u - 0.06, 4.42, u + 0.06, 4.5, '#2a2a2a'); }
    p.grime(0, LE, 1.6); p.streaks(T, LE, 8.56, 1.2);
    const { map, lit } = p.texture();
    const faceM = glow(std({ map, emissive: '#ffffff', emissiveMap: lit, roughness: 0.85 }), 0.3, 1.1);
    const prof: V2[] = [[0, 0], [LE, 0], [LE, 8.2], [15, 8.2], [15, 8.7], [T, 8.7], [T, 10.2], [0, 10.2]];
    const { g } = wallGroup(B, E1);
    g.add(extrude(prof, 0.36, [faceM, stoneM]));
    const ledge = (u0: number, u1: number, y: number, h: number, d: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(u1 - u0, h, d), stoneM); b.position.set((u0 + u1) / 2, y + h / 2, d / 2); b.castShadow = !lowSpec; g.add(b); };
    ledge(-0.02, T, 8.55, 0.22, 0.16); ledge(-0.02, T, 5.24, 0.16, 0.1);
    const notch = new THREE.BoxGeometry(0.1, 0.155, 0.08), im = new THREE.InstancedMesh(notch, brickM, 33), m4 = new THREE.Matrix4();
    for (let i = 0; i < 33; i++) im.setMatrixAt(i, m4.makeTranslation(T - 0.05, 0.18 + i * 0.31, 0.04)); g.add(im);
    g.add(metalAwning(1.6, 0.9, 0.7, lowSpec).translateX(1.625).translateY(7.6));
    g.add(metalAwning(1.55, 0.85, 0.65, lowSpec).translateX(14.55).translateY(7.4));
    // the window AC unit over the big poster, and a pair of cameras
    { const ac = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.75, 0.6), std({ color: '#2c2a28', roughness: 0.7, metalness: 0.3 })); ac.position.set(6.3, 3.75, 0.3); ac.castShadow = true; g.add(ac);
      const grille = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.6), std({ color: '#1a1a1a', roughness: 0.9 })); grille.position.set(6.3, 3.75, 0.605); g.add(grille); }
    for (const u of [4.6, 11.3]) { const cam = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 8), whiteM); cam.rotation.x = Math.PI / 2; cam.position.set(u, 4.55, 0.18); g.add(cam); }
    root.add(g);
  }

  // ======================= the plain walls and the roofs =======================
  {
    const plain = (poly: V2[], skip: (a: V2, b: V2) => boolean, h: number) => {
      const [cx, cz] = centroid(poly.flat());
      for (let i = 0; i < poly.length; i++) {
        let a = poly[i], b = poly[(i + 1) % poly.length]; if (skip(a, b) || dist(a, b) < 0.2) continue;
        // face out
        const dx = b[0] - a[0], dz = b[1] - a[1]; if (-dz * ((a[0] + b[0]) / 2 - cx) + dx * ((a[1] + b[1]) / 2 - cz) < 0) [a, b] = [b, a];
        const { g, len } = wallGroup(a, b);
        const m = extrude([[0, 0], [len, 0], [len, h], [0, h]], 0.3, [brickM, stoneM]); g.add(m); root.add(g);
      }
    };
    const same = (p: V2, q: V2) => dist(p, q) < 0.01;
    plain(mainPoly, (a, b) => (same(a, M) && same(b, B)) || (same(a, B) && same(b, E1)), 9.0);
    plain(wingPoly, (a, b) => (same(a, A) && same(b, M)) || (same(a, M) && same(b, Mb!)) || (same(a, Mb!) && same(b, M)), 6.0);
    const roofM = std({ color: '#5a5650', roughness: 0.95 });
    const roof = (poly: V2[], y: number) => {
      const pts = poly.map(([x, z]) => new THREE.Vector2(x, z));
      const pos: number[] = []; for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) for (const k of [a, c, b]) pos.push(pts[k].x, y, pts[k].y);
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
      const nrm = geo.getAttribute('normal') as THREE.BufferAttribute; for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0);
      const me = new THREE.Mesh(geo, roofM); me.material.side = THREE.DoubleSide; me.receiveShadow = true; root.add(me);
    };
    roof(mainPoly, 8.4); roof(wingPoly, 5.6);
    // rooftop units
    const unit = (x: number, z: number, y: number, w: number, h: number, d: number, col: string) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std({ color: col, roughness: 0.6, metalness: 0.3 })); b.position.set(x, y + h / 2, z); b.rotation.y = Math.atan2(-f[1], f[0]); b.castShadow = !lowSpec; root.add(b); };
    const [mx, mz] = centroid(mainPoly.flat()); unit(mx, mz, 8.4, 2.0, 1.1, 1.4, '#a8aaa8');
    const [wx, wz] = centroid(wingPoly.flat()); unit(wx, wz, 5.6, 1.4, 0.8, 1.2, '#b0b2b0');
  }

  // ======================= the guitar =======================
  {
    // its face looks out between the storefront and the plaza (more toward the plaza), hung off the corner on two arms
    const bis = (() => { const x = nf[0] + ne[0], z = nf[1] + ne[1], l = Math.hypot(x, z); return [x / l, z / l] as V2; })();
    const face = (() => { const x = nf[0] * 0.42 + ne[0] * 0.58, z = nf[1] * 0.42 + ne[1] * 0.58, l = Math.hypot(x, z); return [x / l, z / l] as V2; })();
    const gtr = makeGuitar(lowSpec, glow);
    const s = 0.9, cy = 5.45;
    gtr.scale.setScalar(s);
    const gx = B[0] + bis[0] * 1.65, gz = B[1] + bis[1] * 1.65;
    gtr.position.set(gx, cy, gz); gtr.rotation.y = Math.atan2(face[0], face[1]); gtr.rotateZ(0.05);
    root.add(gtr);
    // the mounting arms and the steel cabinet behind the body
    for (const y of [cy + 3.1, cy + 0.6]) {
      const ax = B[0] + bis[0] * 0.15, az = B[1] + bis[1] * 0.15, len = Math.hypot(gx - ax, gz - az);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, len), steel); arm.position.set((ax + gx) / 2, y, (az + gz) / 2); arm.rotation.y = Math.atan2(gx - ax, gz - az); root.add(arm);
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, Math.hypot(len, 0.9)), steel); brace.position.set((ax + gx) / 2, y + 0.45, (az + gz) / 2); brace.rotation.order = 'YXZ'; brace.rotation.y = Math.atan2(gx - ax, gz - az); brace.rotation.x = Math.atan2(0.9, len); root.add(brace);
    }
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.0, 0.45), std({ color: '#8c9094', roughness: 0.5, metalness: 0.5 }));
    box.position.set(B[0] + bis[0] * 0.75, 4.35, B[1] + bis[1] * 0.75); box.rotation.y = Math.atan2(bis[0], bis[1]); box.castShadow = true; root.add(box);
  }

  // ======================= the entry booth at the corner =======================
  {
    const bw = 3.1, bdp = 3.0, bh = 3.15, x0 = L - 1.3; // its storefront-side face sits a little proud of the wall
    const g = new THREE.Group(); const [px0, pz0] = FW(x0 + bw / 2, 0.35 - bdp / 2); g.position.set(px0, 0, pz0); g.rotation.y = Math.atan2(-f[1], f[0]);
    const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bdp), whiteM); body.position.y = bh / 2; body.castShadow = true; body.receiveShadow = true; g.add(body);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.06, 0.25, bdp + 0.06), std({ color: K.whiteShade })); plinth.position.y = 0.125; g.add(plinth);
    // the flat roof with its deep white fascia, a gray box and a vent on top
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.5, 0.42, bdp + 0.5), whiteM); fascia.position.y = bh + 0.21; fascia.castShadow = true; g.add(fascia);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.56, 0.06, bdp + 0.56), std({ color: '#c8c8c2' })); trim.position.y = bh + 0.45; g.add(trim);
    const gb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.4, 0.7), std({ color: '#9a9c9c', metalness: 0.4, roughness: 0.5 })); gb.position.set(-0.4, bh + 0.68, -0.6); g.add(gb);
    // the face toward Marshall: a tall pair of frosted glass panels with notices taped on
    const panel = (w: number, h: number, paint: (g: CanvasRenderingContext2D, W: number, H: number) => void, ppm = 96) => {
      const [c, cg] = canvas(w * ppm, h * ppm); paint(cg, c.width, c.height);
      return new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: ctex(c), roughness: 0.4 }));
    };
    const glassDoor = panel(1.7, 2.6, (cg, W, Hh) => {
      cg.fillStyle = K.white; cg.fillRect(0, 0, W, Hh);
      for (const [x, w] of [[0.06, 0.76], [0.88, 0.76]]) { const gr = cg.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, '#9aa4ac'); gr.addColorStop(1, '#6a747c'); cg.fillStyle = gr; cg.fillRect(x * 96, 0.06 * 96, w * 96, Hh - 0.12 * 96); }
      cg.fillStyle = '#f4f4f0'; for (const [x, y, w, h] of [[0.2, 0.5, 0.26, 0.34], [0.3, 1.0, 0.22, 0.3], [1.05, 0.55, 0.22, 0.3], [1.3, 0.55, 0.22, 0.3]]) cg.fillRect(x * 96, y * 96, w * 96, h * 96);
      cg.fillStyle = '#c8c8c8'; cg.fillRect(0.8 * 96, 0, 0.1 * 96, Hh);
    });
    glassDoor.position.set(-0.45, 1.5, bdp / 2 + 0.01); g.add(glassDoor);
    // the face toward the plaza: a wooden door under a fan transom, and a glass-block window
    const door = panel(1.0, 2.75, (cg, W, Hh) => {
      cg.fillStyle = K.white; cg.fillRect(0, 0, W, Hh);
      cg.fillStyle = '#5a3a24'; cg.fillRect(8, 0.45 * 96, W - 16, Hh - 0.45 * 96);
      // the fan transom
      cg.fillStyle = '#3a2a1c'; cg.beginPath(); cg.arc(W / 2, 0.45 * 96, W / 2 - 8, Math.PI, 0); cg.fill();
      cg.strokeStyle = '#c8b070'; cg.lineWidth = 2; for (let a = 0; a <= 6; a++) { cg.beginPath(); cg.moveTo(W / 2, 0.45 * 96); cg.lineTo(W / 2 + Math.cos(Math.PI + (a * Math.PI) / 6) * (W / 2 - 10), 0.45 * 96 + Math.sin(Math.PI + (a * Math.PI) / 6) * (W / 2 - 10)); cg.stroke(); }
      // a glass panel up top, raised panels below, the knob
      cg.fillStyle = '#8a9aa4'; cg.fillRect(0.2 * 96, 0.6 * 96, 0.6 * 96, 0.9 * 96);
      cg.strokeStyle = '#3a2416'; cg.lineWidth = 3; cg.strokeRect(0.2 * 96, 1.65 * 96, 0.25 * 96, 0.9 * 96); cg.strokeRect(0.55 * 96, 1.65 * 96, 0.25 * 96, 0.9 * 96);
      cg.fillStyle = '#d8b050'; cg.beginPath(); cg.arc(0.82 * 96, 1.55 * 96, 5, 0, Math.PI * 2); cg.fill();
      cg.fillStyle = '#f0f0e8'; cg.fillRect(0.3 * 96, 0.75 * 96, 0.4 * 96, 0.18 * 96); cg.fillStyle = '#2a2a2a'; cg.font = 'bold 9px Arial'; cg.textAlign = 'center'; cg.fillText('MOON STUDIO', W / 2, 0.86 * 96);
    });
    door.position.set(bw / 2 + 0.01, 1.4, bdp / 2 - 0.65); door.rotation.y = Math.PI / 2; g.add(door);
    const blocks = panel(1.35, 2.2, (cg, W, Hh) => {
      cg.fillStyle = '#d8d8d2'; cg.fillRect(0, 0, W, Hh);
      const n = 6, m = 10, bwp = W / n, bhp = Hh / m;
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const gr = cg.createRadialGradient((i + 0.5) * bwp, (j + 0.5) * bhp, 1, (i + 0.5) * bwp, (j + 0.5) * bhp, bwp * 0.6); gr.addColorStop(0, '#e8eef2'); gr.addColorStop(1, '#a8b4bc'); cg.fillStyle = gr; cg.fillRect(i * bwp + 2, j * bhp + 2, bwp - 4, bhp - 4); }
    });
    blocks.position.set(bw / 2 + 0.01, 1.45, -0.55); blocks.rotation.y = Math.PI / 2; g.add(blocks);
    root.add(g);
    // collision: the booth's footprint
    const cs: V2[] = [FW(x0, 0.35), FW(x0 + bw, 0.35), FW(x0 + bw, 0.35 - bdp), FW(x0, 0.35 - bdp)];
    C.addPoly(cs.flat(), bh + 0.5);
  }

  // ======================= the sidewalk: the sticker pole, the historical marker =======================
  {
    // how far the storefront stands back from Marshall's curb
    let curb = 6.3;
    { const [mx, mz] = FW(L / 2, 0); let d = Infinity, w = 8;
      for (const r of marshall) for (let k = 0; k + 3 < r.p.length; k += 2) { const ax = r.p[k], az = r.p[k + 1], bx = r.p[k + 2], bz = r.p[k + 3], l2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1, t = Math.max(0, Math.min(1, ((mx - ax) * (bx - ax) + (mz - az) * (bz - az)) / l2)), dd = Math.hypot(ax + (bx - ax) * t - mx, az + (bz - az) * t - mz); if (dd < d) { d = dd; w = r.w; } }
      if (d < 30) curb = Math.max(2.5, d - w / 2); }
    const stickers = (() => {
      const [c, g] = canvas(256, 512); const R = rng(77);
      g.fillStyle = '#6a5a48'; g.fillRect(0, 0, 256, 512);
      const cols = ['#e8e4d8', '#f0d030', '#e84a3a', '#3a8ad8', '#2a2a2a', '#f4f4f4', '#7ac84a', '#e87ab8', '#f08a2a', '#9a6ad8', '#c8c8c8'];
      for (let i = 0; i < 520; i++) {
        g.save(); g.translate(R() * 256, R() * 512); g.rotate((R() - 0.5) * 0.8); g.fillStyle = cols[Math.floor(R() * cols.length)];
        const w = 10 + R() * 34, h = 8 + R() * 26; if (R() < 0.25) { g.beginPath(); g.arc(0, 0, w / 2.4, 0, Math.PI * 2); g.fill(); } else g.fillRect(-w / 2, -h / 2, w, h);
        if (R() < 0.5) { g.fillStyle = cols[Math.floor(R() * cols.length)]; g.fillRect(-w / 3, -2, (w * 2) / 3, 4); }
        g.restore();
      }
      const t = ctex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
    })();
    const stickerM = std({ map: stickers, roughness: 0.6 });
    const wood = std({ color: '#7a6852', roughness: 0.95 });
    // the utility pole in front of the big window
    {
      const [x, z] = FW(um(8.0), Math.max(1.6, curb - 0.55));
      const g = new THREE.Group(); g.position.set(x, 0, z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 11.5, 12), wood); pole.position.y = 5.75; pole.castShadow = true; g.add(pole);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.2, 4.4, 14, 1, true), stickerM); sleeve.position.y = 2.2; g.add(sleeve);
      (sleeve.material as THREE.MeshStandardMaterial).map!.repeat.set(1, 1);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.12), wood); arm.position.y = 10.9; g.add(arm);
      for (const sx of [-0.9, 0, 0.9]) { const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.18, 8), std({ color: '#5a7a6a', roughness: 0.3 })); ins.position.set(sx, 11.05, 0); g.add(ins); }
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), glow(std({ color: '#c02020', emissive: '#ff2020' }), 0.4, 2)); lamp.position.set(0, 5.6, 0.2); g.add(lamp);
      // a no-parking sign and a stickered street sign
      const sign = (txt: string, y: number, w: number, h: number, bg: string, fg: string) => {
        const [c, cg] = canvas(w * 160, h * 160); cg.fillStyle = bg; cg.fillRect(0, 0, c.width, c.height); cg.strokeStyle = fg; cg.lineWidth = 6; cg.strokeRect(4, 4, c.width - 8, c.height - 8);
        if (txt === 'P') { cg.fillStyle = fg; cg.font = 'bold 60px Arial'; cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.fillText('P', c.width / 2, c.height * 0.36); cg.strokeStyle = '#d02020'; cg.lineWidth = 7; cg.beginPath(); cg.arc(c.width / 2, c.height * 0.36, 34, 0, Math.PI * 2); cg.stroke(); cg.beginPath(); cg.moveTo(c.width / 2 - 24, c.height * 0.36 - 24); cg.lineTo(c.width / 2 + 24, c.height * 0.36 + 24); cg.stroke(); cg.fillStyle = fg; cg.font = 'bold 16px Arial'; cg.fillText('ANY TIME', c.width / 2, c.height * 0.78); }
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), [darkMetal, darkMetal, darkMetal, darkMetal, std({ map: ctex(c), roughness: 0.5 }), darkMetal]);
        m.position.set(0, y, 0.22); g.add(m);
      };
      sign('P', 3.0, 0.45, 0.62, '#f4f4f0', '#1a1a1a');
      g.rotation.y = Math.atan2(nf[0], nf[1]);
      root.add(g); C.addCircle(x, z, 0.3);
    }
    // the stickered post with the green historical marker, out by the wing
    {
      const [x, z] = FW(Wl - 0.35, Math.max(1.4, curb - 1.0));
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.atan2(nf[0], nf[1]);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.3, 10), stickerM); post.position.y = 1.15; g.add(post);
      const [c, cg] = canvas(256, 288);
      cg.fillStyle = '#284636'; cg.beginPath(); cg.moveTo(10, 40); cg.quadraticCurveTo(128, -6, 246, 40); cg.lineTo(246, 278); cg.lineTo(10, 278); cg.closePath(); cg.fill();
      cg.strokeStyle = '#d8c890'; cg.lineWidth = 5; cg.stroke();
      cg.fillStyle = '#e8dca8'; cg.textAlign = 'center'; cg.font = 'bold 26px Georgia, serif'; cg.fillText('MOON STUDIO', 128, 74);
      cg.font = '13px Georgia, serif'; cg.fillText('MEMPHYS RECORDING SERVICE', 128, 98);
      for (let i = 0; i < 9; i++) cg.fillRect(34, 118 + i * 16, 188 - (i === 8 ? 80 : (i * 13) % 30), 4);
      const tex = ctex(c);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.12, 0.05), [darkMetal, darkMetal, darkMetal, darkMetal, std({ map: tex, transparent: true, alphaTest: 0.5, roughness: 0.6 }), std({ map: tex, transparent: true, alphaTest: 0.5, roughness: 0.6 })]);
      plate.position.y = 2.6; plate.castShadow = true; g.add(plate);
      root.add(g); C.addCircle(x, z, 0.2);
    }
  }

  // ======================= the corner plaza =======================
  {
    // the pad: from the booth out to Union, and back along the side wall
    const pad: V2[] = [FW(L + 1.9, 0.6), FW(L + 7.5, 0.6)];
    for (let u = 0; u <= LE; u += LE / 4) pad.push(EW(u + 0.0, 8.0 - u * 0.12));
    pad.push(E1, B);
    const padTex = (() => { const [c, g] = canvas(256, 256); g.fillStyle = '#c6c0b4'; g.fillRect(0, 0, 256, 256); const R = rng(3); for (let i = 0; i < 1800; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)'; g.fillRect(R() * 256, R() * 256, 2, 2); } g.fillStyle = 'rgba(60,50,40,0.35)'; g.fillRect(0, 0, 256, 3); g.fillRect(0, 0, 3, 256); const t = ctex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
    const pts = pad.map(([x, z]) => new THREE.Vector2(x, z));
    const pos: number[] = [], uv: number[] = [];
    try { for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) for (const k of [a, c, b]) { pos.push(pts[k].x, 0.15, pts[k].y); uv.push(pts[k].x / 1.8, pts[k].y / 1.8); } } catch { /* no pad */ }
    if (pos.length) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
      const nrm = geo.getAttribute('normal') as THREE.BufferAttribute; for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0);
      const m = new THREE.Mesh(geo, std({ map: padTex, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide })); m.receiveShadow = true; root.add(m);
    }
    // shrub beds along the side wall, in front of the posters: low clipped shrubs, a few in flower
    const R = rng(11);
    const shrubs: { x: number; z: number; s: number; c: THREE.Color }[] = [];
    for (let u = 3.8; u < LE - 0.5; u += 0.75) for (const d of [0.7, 1.5]) {
      if (u > 5.0 && u < 7.6 && d < 1) continue; // keep the big poster clear
      const [x, z] = EW(u + R() * 0.3, d + R() * 0.3);
      shrubs.push({ x, z, s: 0.42 + R() * 0.3, c: new THREE.Color().setHSL(0.25 + R() * 0.07, 0.5, 0.1 + R() * 0.07) });
    }
    for (let u = 2.2; u < 7.4; u += 0.7) { const [x, z] = FW(L + 2.2 + u, -0.4 - R() * 0.4 - (u > 4 ? 0.8 : 0)); shrubs.push({ x, z, s: 0.45 + R() * 0.3, c: new THREE.Color().setHSL(0.27 + R() * 0.06, 0.45, 0.11 + R() * 0.06) }); }
    // each shrub is a few overlapping clumps
    for (const s of shrubs.splice(0)) for (let k = 0; k < 3; k++) { const a = R() * Math.PI * 2, r = s.s * 0.45; shrubs.push({ x: s.x + Math.cos(a) * r, z: s.z + Math.sin(a) * r, s: s.s * (0.6 + R() * 0.3), c: s.c.clone().offsetHSL(0, 0, (R() - 0.5) * 0.04) }); }
    const sg = new THREE.IcosahedronGeometry(1, 2);
    const sm = std({ roughness: 0.95, flatShading: true });
    const ish = new THREE.InstancedMesh(sg, sm, shrubs.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3();
    shrubs.forEach((s, i) => { ish.setMatrixAt(i, m4.compose(new THREE.Vector3(s.x, 0.15 + s.s * 0.55, s.z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 1.7), sv.set(s.s, s.s * 0.8, s.s))); ish.setColorAt(i, s.c); });
    ish.castShadow = !lowSpec; ish.receiveShadow = true; root.add(ish);
    // blossoms: pink and white dots on a few of them
    const flowers = shrubs.filter((_, i) => i % 7 === 0);
    const fg2 = new THREE.IcosahedronGeometry(0.09, 0), fm = std({ roughness: 0.8 });
    const ifl = new THREE.InstancedMesh(fg2, fm, flowers.length * 5);
    let fi = 0; for (const s of flowers) for (let k = 0; k < 5; k++) { const a = R() * Math.PI * 2, r = s.s * 0.85; ifl.setMatrixAt(fi, m4.makeTranslation(s.x + Math.cos(a) * r * 0.8, 0.15 + s.s * 0.55 + (R() - 0.2) * s.s * 0.6, s.z + Math.sin(a) * r * 0.8)); ifl.setColorAt(fi++, new THREE.Color(R() < 0.6 ? '#f0a8c0' : '#f4f0e8')); }
    root.add(ifl);
    // black slatted benches facing out of the plaza, and a brown sign post
    for (const u of [9.0, 13.2]) { const [x, z] = EW(u, 2.55); const b = metalBench(); b.position.set(x, 0.15, z); b.rotation.y = Math.atan2(ne[0], ne[1]); root.add(b); C.addCircle(x, z, 0.7); }
    {
      const [x, z] = EW(15.3, 2.1);
      const g = new THREE.Group(); g.position.set(x, 0.15, z); g.rotation.y = Math.atan2(ne[0], ne[1]);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), darkMetal); post.position.y = 0.7; g.add(post);
      const [c, cg] = canvas(160, 200); cg.fillStyle = '#3a2a20'; cg.fillRect(0, 0, 160, 200); cg.strokeStyle = '#c8b070'; cg.lineWidth = 4; cg.strokeRect(6, 6, 148, 188);
      cg.fillStyle = '#e8dca8'; cg.textAlign = 'center'; cg.font = 'bold 15px Georgia, serif'; cg.fillText('THIS IS A', 80, 46); cg.fillText('SMOKE-FREE', 80, 70); cg.fillText('BUILDING', 80, 94);
      cg.strokeStyle = '#e8dca8'; cg.lineWidth = 3; cg.beginPath(); cg.arc(80, 145, 26, 0, Math.PI * 2); cg.stroke(); cg.beginPath(); cg.moveTo(62, 127); cg.lineTo(98, 163); cg.stroke();
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 0.03), [darkMetal, darkMetal, darkMetal, darkMetal, std({ map: ctex(c) }), darkMetal]); plate.position.y = 1.55; g.add(plate);
      root.add(g);
    }
    // two big round pots with palms and the painted tire planter between them, out toward Union
    for (const [u, kind] of [[L + 2.6, 'palm'], [L + 4.0, 'tire'], [L + 5.4, 'palm']] as const) {
      const [x, z] = FW(u, 0.9);
      const g = kind === 'palm' ? pottedPalm(R) : tirePlanter(); g.position.set(x, 0.15, z); root.add(g); C.addCircle(x, z, 0.5);
    }
    // and two more pots of yellow flowers at the curb corner
    for (const u of [L + 7.2, L + 8.2]) { const [x, z] = FW(u, -0.2); const g = flowerPot(R); g.position.set(x, 0.15, z); root.add(g); C.addCircle(x, z, 0.35); }
  }

  // stand out on Marshall, across the sidewalk, looking at the storefront
  { const [x, z] = FW(L * 0.55, 14); api.spot = { x, z, yaw: Math.atan2(nf[0], nf[1]) }; }
  root.userData.frames = { A, B, E1, f, nf, e, ne, L, LE };
  api.setNight(0);
  return api;
}

// ---------- the pieces

// the giant cream hollow-body guitar: one outline, body, neck and headstock, painted on both faces
function makeGuitar(lowSpec: boolean, glow: (m: THREE.MeshStandardMaterial, d: number, n: number) => THREE.MeshStandardMaterial) {
  const s = new THREE.Shape();
  s.moveTo(0, -1.45);
  s.bezierCurveTo(0.65, -1.45, 1.12, -1.05, 1.1, -0.5);
  s.bezierCurveTo(1.08, -0.1, 0.66, 0.0, 0.66, 0.3);
  s.bezierCurveTo(0.66, 0.55, 0.9, 0.7, 0.82, 0.98);
  s.quadraticCurveTo(0.76, 1.2, 0.6, 1.22);
  s.bezierCurveTo(0.5, 0.98, 0.36, 0.9, 0.17, 0.95);
  s.lineTo(0.15, 4.45);
  s.lineTo(0.29, 4.55); s.bezierCurveTo(0.35, 4.9, 0.33, 5.3, 0.27, 5.56); s.quadraticCurveTo(0, 5.44, -0.27, 5.56); s.bezierCurveTo(-0.33, 5.3, -0.35, 4.9, -0.29, 4.55);
  s.lineTo(-0.15, 4.45);
  s.lineTo(-0.18, 1.2);
  s.bezierCurveTo(-0.45, 1.3, -0.86, 1.22, -0.85, 0.86);
  s.bezierCurveTo(-0.84, 0.55, -0.66, 0.5, -0.66, 0.3);
  s.bezierCurveTo(-0.66, 0.0, -1.1, -0.1, -1.1, -0.5);
  s.bezierCurveTo(-1.12, -1.05, -0.65, -1.45, 0, -1.45);
  // the paint, in the outline's own coordinates: x -1.2..1.2, y -2..5.7
  const ppm = lowSpec ? 90 : 160, W = 2.4, Hh = 7.7, x0 = -1.2, y0 = -2.0;
  const [c, g] = canvas(W * ppm, Hh * ppm);
  const X = (x: number) => (x - x0) * ppm, Y = (y: number) => (Hh - (y - y0)) * ppm;
  const path = () => { g.beginPath(); for (const p of s.getPoints(40)) g.lineTo(X(p.x), Y(p.y)); g.closePath(); };
  // the body: cream, a little darker toward the edge, the binding
  g.fillStyle = '#e4dab4'; g.fillRect(0, 0, c.width, c.height);
  { const gr = g.createRadialGradient(X(0), Y(-0.3), 10, X(0), Y(-0.3), 1.3 * ppm); gr.addColorStop(0, 'rgba(255,250,230,0.5)'); gr.addColorStop(1, 'rgba(150,130,90,0.25)'); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height); }
  path(); g.strokeStyle = '#8a7a58'; g.lineWidth = 0.05 * ppm; g.stroke(); g.strokeStyle = '#f4eedc'; g.lineWidth = 0.02 * ppm; g.stroke();
  // the f-hole on the bass side
  g.save(); g.translate(X(-0.6), Y(0.0)); g.rotate(0.12); g.strokeStyle = '#1a1612'; g.lineCap = 'round'; g.lineWidth = 0.06 * ppm;
  g.beginPath(); g.moveTo(0.05 * ppm, -0.45 * ppm); g.bezierCurveTo(-0.12 * ppm, -0.2 * ppm, 0.12 * ppm, 0.2 * ppm, -0.05 * ppm, 0.45 * ppm); g.stroke();
  g.fillStyle = '#1a1612'; for (const [dx, dy] of [[0.06, -0.47], [-0.06, 0.47]]) { g.beginPath(); g.arc(dx * ppm, dy * ppm, 0.045 * ppm, 0, Math.PI * 2); g.fill(); }
  g.lineWidth = 0.025 * ppm; g.beginPath(); g.moveTo(-0.08 * ppm, 0); g.lineTo(0.08 * ppm, 0); g.stroke(); g.restore();
  // the pickguard
  g.fillStyle = '#d6c690'; g.beginPath(); g.moveTo(X(0.22), Y(0.92)); g.bezierCurveTo(X(0.6), Y(0.95), X(0.95), Y(0.1), X(0.72), Y(-0.55)); g.bezierCurveTo(X(0.6), Y(-0.2), X(0.4), Y(0.3), X(0.22), Y(0.92)); g.fill();
  g.strokeStyle = '#a89460'; g.lineWidth = 2; g.stroke();
  for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(160,130,70,0.25)'; g.fillRect(X(0.4 + Math.sin(i * 7.3) * 0.15), Y(0.3 + Math.cos(i * 3.1) * 0.4), 4, 2); }
  // the fretboard: black, cream block inlays, silver frets, cream binding
  const fb = (y: number) => 0.155 - (y - 0.95) * 0.008;
  g.fillStyle = '#f0e8cc'; g.beginPath(); g.moveTo(X(-fb(0.95) - 0.02), Y(0.95)); g.lineTo(X(fb(0.95) + 0.02), Y(0.95)); g.lineTo(X(fb(4.45) + 0.02), Y(4.45)); g.lineTo(X(-fb(4.45) - 0.02), Y(4.45)); g.closePath(); g.fill();
  g.fillStyle = '#1c1816'; g.beginPath(); g.moveTo(X(-fb(0.95)), Y(0.95)); g.lineTo(X(fb(0.95)), Y(0.95)); g.lineTo(X(fb(4.45)), Y(4.45)); g.lineTo(X(-fb(4.45)), Y(4.45)); g.closePath(); g.fill();
  const frets: number[] = []; { let y = 4.45, step = 0.24; while (y > 1.0) { y -= step; frets.push(y); step *= 0.944; } }
  g.fillStyle = '#c8c8c4'; for (const y of frets) g.fillRect(X(-fb(y)), Y(y) - 1.5, (fb(y) * 2) * ppm, 3);
  g.fillStyle = '#efe6c8'; frets.forEach((y, i) => { if ([2, 4, 6, 8, 11, 14, 16].includes(i)) { const yn = frets[i - 1] ?? 4.45; const h = (yn - y) * 0.55; g.fillRect(X(-fb(y) * 0.72), Y(y + (yn - y) * 0.22 + h), fb(y) * 1.44 * ppm, h * ppm); } });
  g.fillRect(X(-0.16), Y(4.48), 0.32 * ppm, 0.04 * ppm); // the nut
  // the headstock: black, a crescent inlay, three tuners a side
  g.fillStyle = '#1c1816'; g.beginPath(); g.moveTo(X(-0.15), Y(4.47)); g.lineTo(X(-0.29), Y(4.55)); g.bezierCurveTo(X(-0.35), Y(4.9), X(-0.33), Y(5.3), X(-0.27), Y(5.56)); g.quadraticCurveTo(X(0), Y(5.44), X(0.27), Y(5.56)); g.bezierCurveTo(X(0.33), Y(5.3), X(0.35), Y(4.9), X(0.29), Y(4.55)); g.lineTo(X(0.15), Y(4.47)); g.closePath(); g.fill();
  g.fillStyle = '#e8d8a0'; g.beginPath(); g.arc(X(0), Y(5.2), 0.09 * ppm, 0, Math.PI * 2); g.fill(); g.fillStyle = '#1c1816'; g.beginPath(); g.arc(X(0.035), Y(5.22), 0.08 * ppm, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#efe6c8'; for (const sx of [-1, 1]) for (const y of [4.7, 4.95, 5.2]) { g.beginPath(); g.ellipse(X(sx * 0.25), Y(y), 0.045 * ppm, 0.06 * ppm, 0, 0, Math.PI * 2); g.fill(); }
  // two pickups, the bridge, the strings, the knobs and the switch
  for (const y of [0.62, -0.18]) {
    g.fillStyle = '#7a6a48'; g.fillRect(X(-0.33), Y(y + 0.13), 0.66 * ppm, 0.26 * ppm);
    g.fillStyle = '#efe8d0'; g.fillRect(X(-0.3), Y(y + 0.1), 0.6 * ppm, 0.2 * ppm);
    g.fillStyle = '#3a3630'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(X(-0.22 + k * 0.088), Y(y), 0.016 * ppm, 0, Math.PI * 2); g.fill(); }
  }
  g.fillStyle = '#3a2a1c'; g.fillRect(X(-0.3), Y(-0.48), 0.6 * ppm, 0.1 * ppm); g.fillStyle = '#c8c8c4'; g.fillRect(X(-0.26), Y(-0.45), 0.52 * ppm, 0.04 * ppm);
  g.strokeStyle = 'rgba(220,220,215,0.9)'; g.lineWidth = Math.max(1, 0.008 * ppm);
  for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(X(-0.2 + k * 0.08), Y(-1.35)); g.lineTo(X(-0.2 + k * 0.08), Y(-0.45)); g.lineTo(X(-0.11 + k * 0.044), Y(4.47)); g.stroke(); }
  g.fillStyle = '#d8a838'; for (const [x, y] of [[0.42, -0.72], [0.7, -0.62], [0.5, -1.0], [0.78, -0.9]]) { g.beginPath(); g.arc(X(x), Y(y), 0.065 * ppm, 0, Math.PI * 2); g.fill(); g.fillStyle = '#a87a20'; g.beginPath(); g.arc(X(x), Y(y), 0.03 * ppm, 0, Math.PI * 2); g.fill(); g.fillStyle = '#d8a838'; }
  g.fillStyle = '#c8c8c4'; g.beginPath(); g.arc(X(-0.58), Y(0.82), 0.05 * ppm, 0, Math.PI * 2); g.fill();
  // weathering: a few scuffs
  for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(120,100,70,0.12)'; g.fillRect(X(-1 + ((i * 37) % 100) / 50), Y(-1.3 + ((i * 53) % 100) / 40), 6, 3); }
  const map = ctex(c); map.repeat.set(1 / W, 1 / Hh); map.offset.set(-x0 / W, -y0 / Hh);
  // floodlit at night
  const faceM = glow(std({ map, roughness: 0.45, metalness: 0.05, emissive: '#fff2d8', emissiveMap: map }), 0, 0.45);
  const sideM = std({ color: '#d8ccA4', roughness: 0.5 });
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2, curveSegments: lowSpec ? 10 : 20 });
  geo.translate(0, 0, -0.21);
  const grp = new THREE.Group();
  const body = new THREE.Mesh(geo, [faceM, sideM]); body.castShadow = true; grp.add(body);
  // the tailpiece hanging under the body, on both faces: a chrome V with a crescent cut in it
  const t = new THREE.Shape(); t.moveTo(-0.34, -1.2); t.lineTo(0.34, -1.2); t.lineTo(0.16, -1.98); t.quadraticCurveTo(0, -2.05, -0.16, -1.98); t.closePath();
  const hole = new THREE.Path(); hole.absarc(0, -1.55, 0.1, 0, Math.PI * 2, true); t.holes.push(hole);
  const tg = new THREE.ExtrudeGeometry(t, { depth: 0.56, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 }); tg.translate(0, 0, -0.28);
  const chrome = std({ color: '#c8ccd0', roughness: 0.25, metalness: 0.9 });
  grp.add(new THREE.Mesh(tg, chrome));
  return grp;
}

// a ribbed green metal window awning: the slope, the scalloped valance, the two side cheeks. Origin at the top middle.
function metalAwning(w: number, drop: number, proj: number, lowSpec: boolean) {
  const g = new THREE.Group();
  const [c, cg] = canvas(256, 64);
  for (let x = 0; x < 256; x += 16) { cg.fillStyle = K.awningHi; cg.fillRect(x, 0, 8, 64); cg.fillStyle = K.awningLo; cg.fillRect(x + 8, 0, 8, 64); cg.fillStyle = 'rgba(255,255,255,0.18)'; cg.fillRect(x + 7, 0, 2, 64); }
  const t = ctex(c, 4); t.wrapS = THREE.RepeatWrapping; t.repeat.set(w / 1.2, 1);
  const m = std({ map: t, roughness: 0.45, metalness: 0.35, side: THREE.DoubleSide });
  const slope = Math.hypot(drop, proj);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w, slope), m);
  top.position.set(0, -drop / 2, proj / 2); top.rotation.x = -Math.atan2(proj, drop); top.castShadow = !lowSpec; g.add(top);
  // the valance: pointed scallops along the bottom edge
  const [vc, vg] = canvas(256, 32); vg.fillStyle = K.awning; vg.beginPath(); vg.moveTo(0, 0); vg.lineTo(256, 0); vg.lineTo(256, 16); for (let x = 256; x >= 0; x -= 16) { vg.lineTo(x, 16); vg.lineTo(x - 8, 32); } vg.lineTo(0, 16); vg.closePath(); vg.fill();
  const vt = ctex(vc, 4); vt.wrapS = THREE.RepeatWrapping; vt.repeat.set(w / 1.4, 1);
  const val = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.2), std({ map: vt, transparent: true, alphaTest: 0.5, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide }));
  val.position.set(0, -drop - 0.1 + 0.02, proj); g.add(val);
  const cheek = new THREE.Shape(); cheek.moveTo(0, 0); cheek.lineTo(proj, -drop); cheek.lineTo(proj, -drop - 0.08); cheek.lineTo(0, -0.08); cheek.closePath();
  for (const sx of [-1, 1]) { const ch = new THREE.Mesh(new THREE.ShapeGeometry(cheek), std({ color: K.awning, side: THREE.DoubleSide, roughness: 0.5 })); ch.rotation.y = -Math.PI / 2; ch.position.x = (sx * w) / 2; g.add(ch); }
  return g;
}

// the long fabric awning: a sloped canopy, a scalloped valance, open ends. Origin at the top middle, against the wall.
function fabricAwning(w: number, lowSpec: boolean) {
  const g = new THREE.Group(), drop = 0.95, proj = 1.65;
  const [c, cg] = canvas(512, 128);
  cg.fillStyle = K.awning; cg.fillRect(0, 0, 512, 128);
  for (let x = 0; x < 512; x += 64) { cg.fillStyle = 'rgba(0,0,0,0.12)'; cg.fillRect(x, 0, 2, 128); }
  for (let i = 0; i < 400; i++) { cg.fillStyle = i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)'; cg.fillRect((i * 97) % 512, (i * 31) % 128, 3, 1); }
  // sun-faded toward the front edge
  const gr = cg.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0.08)'); gr.addColorStop(1, 'rgba(0,0,0,0.0)'); cg.fillStyle = gr; cg.fillRect(0, 0, 512, 128);
  const t = ctex(c, 4); t.wrapS = THREE.RepeatWrapping; t.repeat.set(w / 4, 1);
  const m = std({ map: t, roughness: 0.95, side: THREE.DoubleSide });
  const slope = Math.hypot(drop, proj);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w, slope), m); top.position.set(0, -drop / 2, proj / 2); top.rotation.x = -Math.atan2(proj, drop); top.castShadow = !lowSpec; top.receiveShadow = true; g.add(top);
  const [vc, vg] = canvas(512, 64); vg.fillStyle = K.awning; vg.fillRect(0, 0, 512, 30);
  for (let x = 0; x < 512; x += 32) { vg.beginPath(); vg.arc(x + 16, 30, 16, 0, Math.PI); vg.fill(); }
  vg.fillStyle = 'rgba(255,255,255,0.15)'; vg.fillRect(0, 4, 512, 2);
  const vt = ctex(vc, 4); vt.wrapS = THREE.RepeatWrapping; vt.repeat.set(w / 2.4, 1);
  const val = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.48), std({ map: vt, transparent: true, alphaTest: 0.5, roughness: 0.95, side: THREE.DoubleSide }));
  val.position.set(0, -drop - 0.24 + 0.02, proj); val.castShadow = !lowSpec; g.add(val);
  const cheek = new THREE.Shape(); cheek.moveTo(0, 0); cheek.lineTo(proj, -drop); cheek.lineTo(proj, -drop - 0.22); cheek.quadraticCurveTo(proj * 0.5, -drop * 0.5 - 0.3, 0, -0.32); cheek.closePath();
  for (const sx of [-1, 1]) { const ch = new THREE.Mesh(new THREE.ShapeGeometry(cheek), m); ch.rotation.y = -Math.PI / 2; ch.position.x = (sx * w) / 2; g.add(ch); }
  return g;
}

// MOON, four marquee letters on an arch, with a little depth and a pink neon glow at night
function moonLetters(glow: (m: THREE.MeshStandardMaterial, d: number, n: number) => THREE.MeshStandardMaterial) {
  const g = new THREE.Group();
  const spots = [[-1.12, -0.2, 0.3], [-0.38, 0.04, 0.1], [0.38, 0.04, -0.1], [1.12, -0.2, -0.3]];
  'MOON'.split('').forEach((ch, i) => {
    const [c, cg] = canvas(160, 160);
    cg.font = '900 150px Impact, "Arial Black", Arial, sans-serif'; cg.textAlign = 'center'; cg.textBaseline = 'middle';
    cg.lineJoin = 'round'; cg.strokeStyle = '#8a4a3a'; cg.lineWidth = 14; cg.strokeText(ch, 80, 84);
    cg.fillStyle = '#f0c0a0'; cg.fillText(ch, 80, 84);
    // bulbs down the strokes
    cg.save(); cg.globalCompositeOperation = 'source-atop'; cg.fillStyle = '#fff4e0'; for (let y = 20; y < 150; y += 18) for (let x = 14; x < 150; x += 18) { cg.beginPath(); cg.arc(x, y, 3.2, 0, Math.PI * 2); cg.fill(); } cg.restore();
    const t = ctex(c, 4);
    const face = glow(std({ map: t, transparent: true, alphaTest: 0.4, emissive: '#ff9a7a', emissiveMap: t, roughness: 0.5 }), 0.15, 1.2);
    const back = std({ map: t, transparent: true, alphaTest: 0.4, color: '#5a2a20', roughness: 0.7 });
    const [x, y, r] = spots[i];
    for (const [z, m] of [[0.1, face], [0.02, back], [0.06, back]] as const) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.82), m); p.position.set(x, y, z); p.rotation.z = r; g.add(p); }
  });
  return g;
}

// a teak bench with a lattice back (two of these sit under the awning)
function woodBench() {
  const g = new THREE.Group(), wood = std({ color: '#6e675e', roughness: 0.9 }), w = 1.6;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.48), wood); seat.position.set(0, 0.45, 0.02); g.add(seat);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, sz < 0 ? 0.95 : 0.45, 0.07), wood); leg.position.set(sx * (w / 2 - 0.05), sz < 0 ? 0.475 : 0.225, sz * 0.21); g.add(leg); }
  for (const sx of [-1, 1]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.52), wood); arm.position.set(sx * (w / 2 - 0.05), 0.68, 0.02); g.add(arm); }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, 0.05), wood); rail.position.set(0, 0.94, -0.22); g.add(rail);
  const [c, cg] = canvas(256, 64); cg.strokeStyle = '#6e675e'; cg.lineWidth = 7;
  for (let k = 0; k < 4; k++) { const x0 = (k * 256) / 4, x1 = ((k + 1) * 256) / 4; cg.strokeRect(x0 + 4, 4, x1 - x0 - 8, 56); cg.beginPath(); cg.moveTo(x0 + 4, 4); cg.lineTo(x1 - 4, 60); cg.moveTo(x1 - 4, 4); cg.lineTo(x0 + 4, 60); cg.stroke(); }
  const lat = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, 0.4), std({ map: ctex(c, 4), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 })); lat.position.set(0, 0.7, -0.22); g.add(lat);
  g.traverse((o) => { o.castShadow = true; });
  return g;
}

// a black slatted steel park bench
function metalBench() {
  const g = new THREE.Group(), m = std({ color: '#1e2022', roughness: 0.5, metalness: 0.5 }), w = 1.7;
  for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.035, 0.08), m); s.position.set(0, 0.45, -0.18 + k * 0.12); g.add(s); }
  for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.035), m); s.position.set(0, 0.55 + k * 0.1, -0.27 - k * 0.025); s.rotation.x = -0.25; g.add(s); }
  for (const sx of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0.25), new THREE.Vector3(0, 0.45, 0.2), new THREE.Vector3(0, 0.65, 0.22), new THREE.Vector3(0, 0.45, -0.18), new THREE.Vector3(0, 0.9, -0.36), new THREE.Vector3(0, 0, -0.3)]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.025, 6), m); tube.position.x = sx * (w / 2 - 0.08); g.add(tube);
  }
  g.traverse((o) => { o.castShadow = true; });
  return g;
}

function pottedPalm(R: () => number) {
  const g = new THREE.Group();
  const pts = [[0, 0], [0.32, 0.02], [0.45, 0.25], [0.46, 0.5], [0.38, 0.68], [0.36, 0.72], [0, 0.72]].map(([x, y]) => new THREE.Vector2(x, y));
  const pot = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), std({ color: '#3a3430', roughness: 0.7 })); pot.castShadow = true; g.add(pot);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.35, 14), std({ color: '#3a2a1e' })); soil.rotation.x = -Math.PI / 2; soil.position.y = 0.7; g.add(soil);
  const [c, cg] = canvas(64, 256); cg.strokeStyle = '#3a7a34'; cg.lineWidth = 3; cg.beginPath(); cg.moveTo(32, 256); cg.lineTo(32, 0); cg.stroke();
  for (let y = 8; y < 250; y += 7) { const l = 28 * Math.sin((y / 256) * Math.PI); cg.strokeStyle = y % 14 ? '#4a8a3a' : '#3a7030'; cg.beginPath(); cg.moveTo(32, y); cg.lineTo(32 - l, y + 10); cg.moveTo(32, y); cg.lineTo(32 + l, y + 10); cg.stroke(); }
  const fm = std({ map: ctex(c, 4), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 });
  for (let k = 0; k < 9; k++) {
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.3), fm); leaf.geometry.translate(0, 0.65, 0);
    const a = (k / 9) * Math.PI * 2 + R() * 0.3; leaf.position.y = 0.7; leaf.rotation.order = 'YXZ'; leaf.rotation.y = a; leaf.rotation.x = 0.5 + R() * 0.5; g.add(leaf);
  }
  return g;
}

function flowerPot(R: () => number) {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10, 0, Math.PI * 2, Math.PI * 0.3, Math.PI * 0.7), std({ color: '#3a3430', roughness: 0.7 })); pot.position.y = 0.26; g.add(pot);
  const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 1), std({ color: '#3a6a2a', flatShading: true })); bush.position.y = 0.72; bush.scale.set(1, 0.85, 1); g.add(bush);
  for (let k = 0; k < 14; k++) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), std({ color: '#f0c020' })); const a = R() * Math.PI * 2, h = R(); f.position.set(Math.cos(a) * 0.33 * (1 - h * 0.5), 0.6 + h * 0.4, Math.sin(a) * 0.33 * (1 - h * 0.5)); g.add(f); }
  return g;
}

// an old tire, painted in yellow and black stripes, stacked two high and planted
function tirePlanter() {
  const g = new THREE.Group();
  const [c, cg] = canvas(256, 32); for (let x = 0; x < 256; x += 32) { cg.fillStyle = '#f0c418'; cg.fillRect(x, 0, 20, 32); cg.fillStyle = '#1a1a1a'; cg.fillRect(x + 20, 0, 12, 32); }
  const t = ctex(c, 4); t.wrapS = THREE.RepeatWrapping;
  const m = std({ map: t, roughness: 0.7 });
  for (const y of [0.14, 0.4]) { const tire = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.15, 10, 24), m); tire.rotation.x = Math.PI / 2; tire.position.y = y; tire.castShadow = true; g.add(tire); }
  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.3, 14), std({ color: '#3a2a1e' })); soil.rotation.x = -Math.PI / 2; soil.position.y = 0.5; g.add(soil);
  const plant = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), std({ color: '#4a7a30', flatShading: true })); plant.position.y = 0.72; g.add(plant);
  return g;
}
