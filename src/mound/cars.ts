// The 2027 cars: every body lofted as one smooth shell from the same side profile the roster already describes
// (models.ts Prof: length, width, sill, beltline, hood, cabin, roof, trunk), so all 62 slots keep their own shapes.
// Flush glass with tumblehome and real pillars, wheel arches, a crease and panel gaps, lit headlight and taillight
// clusters, a grille, plates, mirrors, a cabin you can see into, and proper wheels (tire sidewalls, tread, alloy or
// steel rims, brake discs). Hood, trunk, doors, bumpers and the windshield are their own parts with the pivot at the
// hinge, for the damage (main.ts and the street-details work). Original designs: no real make's face or badge.
//
// A CarModel like the old ones: root, wheels, front (headlight meshes), brake (the taillight material), length, width.
// Geometry and the shared materials are cached; each car gets its own paint (damage dulls it), brake and head lamp
// materials so it can light up on its own.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as BufferUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CarModel, CarStyle, Prof } from './models';

export interface CarParts { hood?: THREE.Object3D; trunk?: THREE.Object3D; doorL?: THREE.Object3D; doorR?: THREE.Object3D; bumperF?: THREE.Object3D; bumperR?: THREE.Object3D }

let HQ = true;
export function setCars2Quality(hq: boolean) { HQ = hq; }

// ---------- shared materials
const M = {
  trim: new THREE.MeshStandardMaterial({ color: '#16171a', roughness: 0.55, metalness: 0.1 }),
  rubber: new THREE.MeshStandardMaterial({ color: '#0e0e10', roughness: 0.92 }),
  chrome: new THREE.MeshStandardMaterial({ color: '#e6e8ee', roughness: 0.12, metalness: 1 }),
  darkChrome: new THREE.MeshStandardMaterial({ color: '#3a3d44', roughness: 0.25, metalness: 0.9 }),
  bay: new THREE.MeshStandardMaterial({ color: '#1c1c1e', roughness: 0.8, metalness: 0.3 }),
  cabin: new THREE.MeshStandardMaterial({ color: '#1d1c1c', roughness: 0.85 }),
  seat: new THREE.MeshStandardMaterial({ color: '#2a2725', roughness: 0.75 }),
  under: new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 1 }),
  disc: new THREE.MeshStandardMaterial({ color: '#8a8a90', roughness: 0.4, metalness: 0.8 }),
  lensClear: new THREE.MeshStandardMaterial({ color: '#cfd6de', roughness: 0.05, metalness: 0.6 }),
  reverse: new THREE.MeshStandardMaterial({ color: '#e8e8e8', roughness: 0.1, emissive: '#202020' }),
  amber: new THREE.MeshStandardMaterial({ color: '#ff9a20', roughness: 0.15, emissive: '#7a3a00', emissiveIntensity: 0.5 }),
};
let glassM: THREE.MeshStandardMaterial | null = null;
function glassMat() {
  glassM ??= new THREE.MeshPhysicalMaterial({ color: '#0d1218', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.78, envMapIntensity: 1.6, ...(HQ ? { clearcoat: 1, clearcoatRoughness: 0.02 } : {}) });
  return glassM;
}

// ---------- canvas textures (grille mesh, license plates), made once
let grilleTex: THREE.Texture | null = null;
function grille() {
  if (grilleTex) return grilleTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#060606'; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#3a3c40'; g.lineWidth = 2.5;
  for (let y = 0; y < 72; y += 10) for (let x = (y / 10) % 2 ? 5 : 0; x < 72; x += 10) { g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; g.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); } g.closePath(); g.stroke(); }
  grilleTex = new THREE.CanvasTexture(c); grilleTex.wrapS = grilleTex.wrapT = THREE.RepeatWrapping; grilleTex.colorSpace = THREE.SRGBColorSpace;
  return grilleTex;
}
const plateMs: THREE.MeshStandardMaterial[] = [];
function plateMat(seed: number) {
  if (!plateMs.length) {
    // a Tennessee plate: pale with a blue band, the state across the top, the county along the bottom
    const L = 'ABCDEFGHJKLMNPRSTVWXYZ';
    for (let i = 0; i < 6; i++) {
      const c = document.createElement('canvas'); c.width = 256; c.height = 128;
      const g = c.getContext('2d')!;
      const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#f4f6f8'); gr.addColorStop(1, '#dfe6ee');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
      g.fillStyle = '#1d3f8a'; g.fillRect(0, 0, 256, 26);
      g.fillStyle = '#ffffff'; g.font = 'bold 20px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('TENNESSEE', 128, 20);
      const r = (n: number) => Math.floor(((i * 7919 + n * 104729) % 1000) / 1000 * L.length);
      g.fillStyle = '#1d3f8a'; g.font = 'bold 58px "Arial Narrow", Arial, sans-serif';
      g.fillText(`${L[r(1)]}${L[r(2)]}${(i * 37 + 12) % 10}-${(i * 53 + 401) % 900 + 100}`, 128, 90);
      g.font = 'bold 15px Arial, sans-serif'; g.fillText('SHELBY', 128, 118);
      g.strokeStyle = '#8a9098'; g.lineWidth = 4; g.strokeRect(2, 2, 252, 124);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      plateMs.push(new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.3 }));
    }
  }
  return plateMs[seed % plateMs.length];
}

// ---------- the body shape
type Zone = 'paint' | 'glass' | 'wind' | 'rear' | 'trim' | 'under' | 'roof';
interface Shape {
  P: Prof; half: number; wz: [number, number]; wr: number; bz: number;
  yt(z: number): number; yb(z: number): number; gh(z: number): number; hw(z: number): number; cabin: boolean;
}
function shapeOf(P: Prof, wr: number, kind: string): Shape {
  const half = P.L / 2, c = P.cabin;
  const wz: [number, number] = [half - 0.95 * (P.L / 4.7) ** 0.5, -half + (kind === 'boxy' ? 1.15 : 0.95) * (P.L / 4.7) ** 0.5];
  const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const endK = (z: number) => Math.max(0, (Math.abs(z) - (half - 0.6)) / 0.6);
  const yt = (z: number) => {
    if (z > c[3]) {
      const nose = half - 0.32, k = Math.min(1, (z - c[3]) / Math.max(0.1, nose - c[3]));
      const y = P.belt + (P.hood[1] - P.belt) * (1 - (1 - k) * (1 - k));
      return z > nose ? P.hood[1] - 0.22 * ((z - nose) / 0.32) ** 2 : y;
    }
    if (z < c[0]) {
      const tail = -half + 0.26, k = Math.min(1, (c[0] - z) / Math.max(0.1, c[0] - tail));
      const y = P.belt + (P.trunk - P.belt) * ss(0, 1, k);
      return z < tail ? P.trunk - 0.15 * ((tail - z) / 0.26) ** 2 : y;
    }
    return P.belt;
  };
  const yb = (z: number) => P.base + 0.1 * endK(z) ** 2;
  const open = kind === 'open';
  const gh = (z: number) => {
    if (open || z < c[0] || z > c[3]) return yt(z);
    if (z >= c[1] && z <= c[2]) return P.roof + 0.012 * Math.cos(((z - c[1]) / (c[2] - c[1]) - 0.5) * Math.PI);
    if (z > c[2]) { const k = (z - c[2]) / (c[3] - c[2]); return P.roof + (P.belt - P.roof) * (k * (0.85 + 0.15 * k)); }
    const k = (c[1] - z) / (c[1] - c[0]); return P.roof + (P.belt - P.roof) * (k * (0.8 + 0.2 * k));
  };
  // half width in plan: the corners round off at both ends
  const hw = (z: number) => (P.W / 2) * (1 - 0.1 * endK(z) ** 2.2 - 0.06 * endK(z) ** 6);
  return { P, half, wz, wr, bz: (c[1] + c[2]) / 2, yt, yb, gh, hw, cabin: !open };
}

// the cross-section's right half, bottom middle to roof middle; each edge keeps its zone
const SEGS = [2, 1, 2, 2, 1, 1, 3, 1, 3];
function ring(S: Shape, z: number): [number, number][] {
  const { P } = S;
  const w = S.hw(z), yb = S.yb(z), yt = S.yt(z), gh = S.gh(z);
  const g = Math.min(1, Math.max(0, (gh - yt) / 0.22));
  // wheel arches: the sill rides up over the tires
  let arch = -1;
  for (const wz of S.wz) { const d = z - wz, R = S.wr + 0.08; if (Math.abs(d) < R) arch = Math.max(arch, S.wr + Math.sqrt(R * R - d * d) * 1.02); }
  const ya = (y: number) => Math.max(y, arch);
  const rx = Math.max(0.2, w - 0.17 - (gh - P.belt) * 0.13);
  const crown = 0.03;
  const top = (x: number, k: number) => [x, yt + 0.015 * k] as [number, number];
  const pts: [number, number][] = [
    [0, yb + 0.03], [w - 0.14, ya(yb)], [w - 0.015, ya(yb + 0.1)], [w, ya(yb + 0.42 * (yt - yb))], [w - 0.022, yt - 0.075], [w - 0.085, yt],
  ];
  const lerp2 = (a: [number, number], b: [number, number], k: number): [number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  pts.push(lerp2(top(w - 0.2, 0.3), [w - 0.13, yt + 0.008], g));
  pts.push(lerp2(top(w * 0.62, 0.8), [rx, gh - 0.05], g));
  pts.push(lerp2(top(w * 0.32, 1), [rx - 0.07, gh], g));
  pts.push(lerp2([0, yt + 0.02], [0, gh + crown], g));
  // subdivide each edge
  const out: [number, number][] = [pts[0]];
  for (let e = 0; e < SEGS.length; e++) for (let s = 1; s <= SEGS[e]; s++) out.push(lerp2(pts[e], pts[e + 1], s / SEGS[e]));
  return out;
}
const EDGE_OF: number[] = SEGS.flatMap((n, e) => Array(n).fill(e));
function zoneOf(S: Shape, e: number, z: number, y: number, kind: string): Zone {
  const c = S.P.cabin;
  const inCab = S.cabin && z > c[0] && z < c[3];
  if (e === 0) return 'under';
  if (e === 1) return 'trim';
  if (e === 5 && inCab) return 'trim';
  if (inCab && e === 6) {
    // side glass, less the pillars: A along the windshield, B in the middle, C behind the rear doors
    const van = kind === 'van' || kind === 'suv';
    if (z > c[2] - 0.04) return 'paint';
    if (z < c[1] + (van ? 0.05 : 0.12)) return 'paint';
    if (Math.abs(z - (S.bz + (van ? 0.4 : 0))) < 0.06) return 'trim';
    if (van && Math.abs(z - (c[1] + 0.25)) < 0.05) return 'trim';
    return 'glass';
  }
  if (inCab && e === 8) {
    if (z > c[2] + 0.03 && y > S.P.belt + 0.04) return 'wind';
    if (z < c[1] - 0.03 && y > S.P.belt + 0.04) return 'rear';
    return 'roof';
  }
  if (inCab && e === 7) return z > c[2] + 0.03 || z < c[1] - 0.03 ? 'trim' : 'roof';
  return 'paint';
}

// slices along the length: close together at the ends, where the shape turns
function slices(S: Shape) {
  const zs: number[] = [], n = HQ ? 44 : 26, h = S.half; // phones: fewer slices (the low setting)
  for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1; zs.push(h * Math.sign(t) * Math.abs(t) ** 0.8); }
  // a little cap at each end so the nose and the tail close
  return zs;
}

type Bucket = Map<string, number[]>; // part/zone -> positions (non-indexed triangles)
function push(b: Bucket, k: string, ...p: number[]) { let a = b.get(k); if (!a) b.set(k, a = []); a.push(...p); }

interface Built { buckets: Bucket; S: Shape }
function loft(S: Shape, kind: string, doors: [number, number][]): Built {
  const zs = slices(S), rings = zs.map((z) => ring(S, z)), b: Bucket = new Map();
  const c = S.P.cabin, h = S.half;
  const hood = (z: number, e: number) => S.cabin && e >= 4 && z > c[3] + 0.03 && z < h - 0.13;
  const trunk = (z: number, e: number) => S.cabin && e >= 4 && z < c[0] - 0.03 && z > -h + 0.14 && S.P.trunk < S.P.belt + 0.1 && c[0] > -h + 0.6;
  const bump = (z: number, y: number) => (Math.abs(z) > h - 0.3) && y < S.P.base + 0.36;
  const door = (z: number, e: number) => e >= 2 && e <= 4 ? doors.findIndex(([a, bb]) => z > a && z < bb) : -1;
  for (let i = 0; i < zs.length - 1; i++) {
    const z0 = zs[i], z1 = zs[i + 1], A = rings[i], B = rings[i + 1], zm = (z0 + z1) / 2;
    for (let k = 0; k < A.length - 1; k++) {
      const e = EDGE_OF[k], ym = (A[k][1] + A[k + 1][1] + B[k][1] + B[k + 1][1]) / 4;
      let key: string = zoneOf(S, e, zm, ym, kind);
      if (hood(zm, e)) key = 'hood';
      else if (trunk(zm, e)) key = 'trunk';
      else if (bump(zm, ym) && e <= 4) key = zm > 0 ? 'bumperF' : 'bumperR';
      else if (key === 'paint' && door(zm, e) >= 0) key = 'door' + door(zm, e);
      for (const sx of [1, -1]) {
        const q = (p: [number, number], z: number) => [p[0] * sx, p[1], z];
        const a = q(A[k], z0), bb = q(A[k + 1], z0), cc = q(B[k + 1], z1), d = q(B[k], z1);
        const kk = key.startsWith('door') ? key + (sx > 0 ? 'L' : 'R') : key;
        if (sx < 0) push(b, kk, ...a, ...d, ...cc, ...a, ...cc, ...bb);
        else push(b, kk, ...a, ...cc, ...d, ...a, ...bb, ...cc);
      }
    }
  }
  // close the nose and the tail
  for (const [r, z, f] of [[rings[0], zs[0], -1], [rings[rings.length - 1], zs[zs.length - 1], 1]] as const) {
    for (let k = 0; k < r.length - 1; k++) for (const sx of [1, -1]) {
      const a = [0, r[0][1] + (r[r.length - 1][1] - r[0][1]) / 2, z], p0 = [r[k][0] * sx, r[k][1], z], p1 = [r[k + 1][0] * sx, r[k + 1][1], z];
      const key = (r[k][1] < S.P.base + 0.36) ? (f > 0 ? 'bumperF' : 'bumperR') : f > 0 ? 'nose' : 'tail';
      if ((sx > 0) === (f > 0)) push(b, key, ...a, ...p0, ...p1); else push(b, key, ...a, ...p1, ...p0);
    }
  }
  return { buckets: b, S };
}

function geo(pos: number[], smooth = true) {
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (smooth) {
    // weld for smooth normals, then back to triangles (the dents want triangles of their own)
    g.deleteAttribute('normal');
    const { mergeVertices } = BufferUtils;
    g = mergeVertices(g, 1e-4); g.computeVertexNormals(); g = g.toNonIndexed();
  } else g.computeVertexNormals();
  const n = g.attributes.position.count;
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}
// ---------- wheels: shared geometry by size and rim style
export type RimStyle = 'alloy5' | 'alloy10' | 'steel' | 'wire' | 'truck';
const wheelCache = new Map<string, { tire: THREE.BufferGeometry; rim: THREE.BufferGeometry; disc: THREE.BufferGeometry; rimM: THREE.Material; all: THREE.BufferGeometry; mats: THREE.Material[] }>();
function wheelGeo(r: number, style: RimStyle) {
  const key = r.toFixed(2) + style + HQ;
  let w = wheelCache.get(key);
  if (w) return w;
  const wid = 0.24, rim = r * (style === 'wire' ? 0.6 : style === 'truck' ? 0.6 : 0.66);
  // the tire: bead, a rounded sidewall, the tread with its grooves
  const prof: [number, number][] = [];
  prof.push([rim * 0.98, -wid / 2 + 0.02]);
  for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * (Math.PI / 2); prof.push([rim + (r - rim) * (0.55 + 0.45 * Math.cos(a)), -wid / 2 + 0.03 + Math.sin(a + Math.PI / 2) * 0.02 - 0.02 * Math.cos(a)]); }
  for (let i = 0; i <= 6; i++) { const t = -wid / 2 + 0.035 + (i / 6) * (wid - 0.07); const groove = i % 2 === 1 ? -0.008 : 0; prof.push([r + groove, t]); }
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * (Math.PI / 2); prof.push([rim + (r - rim) * (0.55 + 0.45 * Math.cos(a)), wid / 2 - 0.03 + Math.sin(a) * 0.02]); }
  prof.push([rim * 0.98, wid / 2 - 0.02]);
  const tire = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), HQ ? 30 : 16);
  tire.rotateZ(Math.PI / 2);
  // the rim: a barrel, a lip, and spokes (or a steel face with holes, or a hubcap)
  const parts: THREE.BufferGeometry[] = [];
  const barrel = new THREE.LatheGeometry([[rim * 0.92, -wid / 2 + 0.03], [rim, -wid / 2 + 0.035], [rim * 1.02, wid / 2 - 0.02], [rim * 0.9, wid / 2 - 0.015], [rim * 0.86, wid / 2 - 0.04]].map(([x, y]) => new THREE.Vector2(x, y)), HQ ? 24 : 14);
  barrel.rotateZ(Math.PI / 2); parts.push(barrel);
  const face = wid / 2 - 0.045;
  const hub = new THREE.CylinderGeometry(rim * 0.22, rim * 0.26, 0.05, 14); hub.rotateZ(Math.PI / 2); hub.translate(face + 0.01, 0, 0); parts.push(hub);
  if (style === 'alloy5' || style === 'alloy10' || style === 'truck') {
    const n = style === 'alloy10' ? 10 : style === 'truck' ? 6 : 5, sw = style === 'alloy10' ? 0.035 : 0.07;
    for (let i = 0; i < n; i++) {
      const sp = new THREE.BoxGeometry(0.04, rim * 0.78, sw); sp.translate(0, rim * 0.5, 0);
      // a spoke twists slightly toward the face, the way cast wheels do
      sp.rotateZ(0); sp.rotateX((i / n) * Math.PI * 2); sp.translate(face, 0, 0); parts.push(sp);
    }
  } else if (style === 'steel') {
    const d = new THREE.CylinderGeometry(rim * 0.92, rim * 0.92, 0.02, 24); d.rotateZ(Math.PI / 2); d.translate(face - 0.01, 0, 0); parts.push(d);
    const cap = new THREE.SphereGeometry(rim * 0.82, 20, 6, 0, Math.PI * 2, 0, 0.5); cap.rotateZ(-Math.PI / 2); cap.translate(face - rim * 0.72, 0, 0); parts.push(cap);
  } else if (style === 'wire') {
    for (let i = 0; i < 24; i++) { const sp = new THREE.CylinderGeometry(0.004, 0.004, rim * 0.95, 3); sp.translate(0, rim * 0.48, 0); sp.rotateY(0.25); sp.rotateX((i / 24) * Math.PI * 2); sp.translate(face - 0.02, 0, 0); parts.push(sp); }
    const k = new THREE.CylinderGeometry(rim * 0.3, rim * 0.18, 0.08, 8); k.rotateZ(Math.PI / 2); k.translate(face + 0.03, 0, 0); parts.push(k);
  }
  const rimG = mergeGeometries(parts.map((p) => { const q = p.index ? p.toNonIndexed() : p; for (const a of Object.keys(q.attributes)) if (a !== 'position' && a !== 'normal' && a !== 'uv') q.deleteAttribute(a); if (!q.attributes.uv) q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); return q; }))!;
  const disc = new THREE.CylinderGeometry(rim * 0.8, rim * 0.8, 0.03, 20); disc.rotateZ(Math.PI / 2); disc.translate(-0.02, 0, 0);
  const rimM = style === 'steel' ? new THREE.MeshStandardMaterial({ color: '#c8ccd2', roughness: 0.3, metalness: 0.85 }) : style === 'wire' ? M.chrome : new THREE.MeshStandardMaterial({ color: style === 'truck' ? '#b8bcc4' : '#cdd1d8', roughness: 0.22, metalness: 0.95 });
  // one shared geometry for the whole wheel (tire, rim, disc as groups): every wheel of this size is one draw and no copy
  const flat = (g: THREE.BufferGeometry) => { const q = g.index ? g.toNonIndexed() : g.clone(); for (const a of Object.keys(q.attributes)) if (a !== 'position' && a !== 'normal' && a !== 'uv') q.deleteAttribute(a); return q; };
  const all = mergeGeometries([flat(tire), flat(rimG), flat(disc)], true)!;
  w = { tire, rim: rimG, disc, rimM, all, mats: [M.rubber, rimM, M.disc] };
  wheelCache.set(key, w);
  return w;
}

// the custom shop (customs.ts): the shared windshield/window glass (tint swaps it per car), a wheel's radius for a
// style, and a whole wheel in another rim style with its own rim finish (tire and disc stay shared)
export const carGlass = () => glassMat();
export const wheelRadius = (style: CarStyle) => style.wheel ?? (style.kind === 'suv' || style.kind === 'pickup' ? 0.42 : 0.36);
export function customWheel(r: number, style: RimStyle, rimM: THREE.Material) { const w = wheelGeo(r, style); return { geo: w.all, mats: [M.rubber, rimM, M.disc] }; }

// ---------- the car
export interface Car2Opts { rim?: RimStyle; seed?: number; modern?: boolean }
export function makeCar2(style: CarStyle, P: Prof, base: { top: number; accel: number }, o: Car2Opts = {}): CarModel & { glass?: THREE.Mesh; parts: CarParts } {
  const kind = style.kind as string, open = !!style.open;
  const seed = o.seed ?? Math.floor(Math.random() * 1e6);
  const rr = style.wheel ?? (kind === 'suv' || kind === 'pickup' ? 0.42 : 0.36);
  const S = shapeOf(P, rr, open ? 'open' : kind);
  const root = new THREE.Group();
  root.userData.v2 = true;
  const paint = HQ ? new THREE.MeshPhysicalMaterial({ color: style.body, metalness: 0.45, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.05 }) : new THREE.MeshStandardMaterial({ color: style.body, metalness: 0.4, roughness: 0.3 });
  const roofM = style.roof ? new THREE.MeshStandardMaterial({ color: style.roof, roughness: 0.4, metalness: 0.3 }) : paint;
  const c = P.cabin, half = S.half;
  // the doors: the front pair from the A pillar to the B pillar, and a rear pair on the four-doors
  const bz = S.bz + (kind === 'van' || kind === 'suv' ? 0.4 : 0);
  const doors: [number, number][] = [[bz + 0.03, c[3] + 0.08]];
  const four = kind === 'sedan' || kind === 'suv' || kind === 'aether' || kind === 'boxy';
  if (four) doors.push([c[1] - 0.05, bz - 0.03]);
  const L = loft(S, open ? 'open' : kind, doors);
  const mats: Record<string, THREE.Material> = { paint, roof: roofM, glass: glassMat(), wind: glassMat(), rear: glassMat(), trim: M.trim, under: M.under, nose: paint, tail: paint };
  const parts: CarParts = {};
  const pivot = (key: string): THREE.Vector3 => {
    if (key === 'hood') return new THREE.Vector3(0, S.yt(c[3] + 0.05), c[3] + 0.04);
    if (key === 'trunk') return new THREE.Vector3(0, S.yt(c[0] - 0.05), c[0] - 0.04);
    if (key === 'bumperF') return new THREE.Vector3(0, P.base + 0.2, half);
    if (key === 'bumperR') return new THREE.Vector3(0, P.base + 0.2, -half);
    const m = /^door(\d)([LR])$/.exec(key)!;
    const [, zf] = doors[+m[1]];
    return new THREE.Vector3((m[2] === 'L' ? 1 : -1) * S.hw(zf), (P.base + P.belt) / 2, zf);
  };
  let glass: THREE.Mesh | undefined;
  const bodyParts: Record<string, THREE.BufferGeometry[]> = {};
  for (const [key, pos] of L.buckets) {
    if (!pos.length) continue;
    const isPart = key === 'hood' || key === 'trunk' || key.startsWith('bumper') || key.startsWith('door');
    const g = geo(pos);
    if (key === 'wind') {
      glass = new THREE.Mesh(g, glassMat()); glass.name = 'windshield'; root.add(glass);
      continue;
    }
    if (isPart) {
      const pv = pivot(key);
      g.translate(-pv.x, -pv.y, -pv.z);
      const m = new THREE.Mesh(g, key.startsWith('bumper') ? (kind === 'boxy' ? M.chrome : paint) : paint);
      const obj = new THREE.Group(); obj.name = key; obj.position.copy(pv); obj.add(m); root.add(obj);
      if (key === 'hood') parts.hood = obj; else if (key === 'trunk') parts.trunk = obj;
      else if (key === 'bumperF') parts.bumperF = obj; else if (key === 'bumperR') parts.bumperR = obj;
      else if (key === 'door0L') parts.doorL = obj; else if (key === 'door0R') parts.doorR = obj;
      else obj.name = 'rear' + key;
      continue;
    }
    (bodyParts[key] ??= []).push(g);
  }
  for (const [key, gs] of Object.entries(bodyParts)) root.add(new THREE.Mesh(gs.length > 1 ? mergeGeometries(gs)! : gs[0], mats[key] ?? paint));

  // what shows under a part when it's gone: the engine bay, the trunk well, the door's inner frame
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = root) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); parent.add(b); return b; };
  if (parts.hood) { const hz0 = c[3] + 0.05, hz1 = half - 0.16; box(P.W - 0.36, 0.05, hz1 - hz0, M.bay, 0, S.yt(hz1) - 0.12, (hz0 + hz1) / 2); box(0.5, 0.2, 0.5, M.darkChrome, 0.1, S.yt(hz1) - 0.05, (hz0 + hz1) / 2 + 0.1); }
  if (parts.trunk) { const tz0 = -half + 0.16, tz1 = c[0] - 0.05; box(P.W - 0.36, 0.05, tz1 - tz0, M.bay, 0, S.yt(tz0) - 0.14, (tz0 + tz1) / 2); }
  for (const sx of [1, -1]) for (const [za, zb] of doors) box(0.03, P.belt - P.base - 0.16, zb - za - 0.04, M.cabin, sx * (S.hw((za + zb) / 2) - 0.06), (P.belt + P.base) / 2 + 0.03, (za + zb) / 2);

  // door gaps, handles and mirrors (the handles ride on the doors)
  const gapG = new THREE.BoxGeometry(0.006, 1, 0.012);
  for (const [za, zb] of doors) for (const z of [za, zb]) for (const sx of [1, -1]) {
    const y0 = P.base + 0.14, y1 = S.yt(z) - 0.04, x = sx * (S.hw(z) + 0.003);
    const gap = new THREE.Mesh(gapG, M.under); gap.scale.y = y1 - y0; gap.position.set(x, (y0 + y1) / 2, z); root.add(gap);
  }
  const handleG = new THREE.BoxGeometry(0.03, 0.035, 0.17);
  for (const [i, [za, zb]] of doors.entries()) for (const sx of [1, -1]) {
    const host = i === 0 ? (sx > 0 ? parts.doorL : parts.doorR) : root.getObjectByName('reardoor1' + (sx > 0 ? 'L' : 'R'));
    const h = new THREE.Mesh(handleG, kind === 'boxy' ? M.chrome : paint);
    h.position.set(sx * (S.hw(zb - 0.2) + 0.012), S.yt(zb - 0.2) - 0.14, zb - 0.22);
    if (host) { host.updateMatrixWorld(); host.worldToLocal(h.position); host.add(h); } else root.add(h);
    void za;
  }
  if (!open) for (const sx of [1, -1]) {
    const mz = c[3] - 0.1, my = P.belt + 0.08, mx = sx * (S.hw(mz) + 0.06);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.06), M.trim); arm.position.set(mx - sx * 0.05, my - 0.04, mz); root.add(arm);
    const hous = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), paint); hous.scale.set(0.95, 0.62, 0.5); hous.position.set(mx + sx * 0.04, my, mz - 0.02); root.add(hous);
    const mg = new THREE.Mesh(new THREE.CircleGeometry(0.07, 10), M.chrome); mg.scale.set(1.2, 0.75, 1); mg.rotation.y = Math.PI; mg.position.set(mx + sx * 0.04, my, mz - 0.075); root.add(mg);
  }

  // the face: headlight clusters, the grille, a lower intake, the plate
  const head = new THREE.MeshStandardMaterial({ color: '#fff8e8', emissive: '#fff3d0', emissiveIntensity: 0.6, roughness: 0.05, metalness: 0.2 });
  const brake = new THREE.MeshStandardMaterial({ color: '#8a1010', emissive: '#600000', emissiveIntensity: 0.6, roughness: 0.12 });
  const front: THREE.Object3D[] = [];
  const modern = o.modern ?? !(kind === 'boxy' || kind === 'pickup');
  const noseY = S.yt(half - 0.15), nz = half - 0.04;
  const lamp = (w: number, h: number, d: number, r: number) => {
    const s = new THREE.Shape(); const x0 = -w / 2, y0 = -h / 2;
    s.moveTo(x0 + r, y0); s.lineTo(x0 + w - r, y0); s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r); s.lineTo(x0 + w, y0 + h - r); s.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
    s.lineTo(x0 + r, y0 + h); s.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0, -d / 2); return g;
  };
  for (const sx of [1, -1]) {
    const lx = sx * (S.hw(nz) - (modern ? 0.27 : 0.3)), ly = noseY - (modern ? 0.07 : 0.12);
    const housing = new THREE.Mesh(lamp(modern ? 0.44 : 0.34, modern ? 0.13 : 0.2, 0.08, modern ? 0.05 : 0.08), M.darkChrome);
    housing.position.set(lx, ly, nz + 0.01); housing.rotation.y = sx * (modern ? 0.28 : 0.12); housing.rotation.x = -0.15; root.add(housing);
    const lens = new THREE.Mesh(lamp(modern ? 0.4 : 0.3, modern ? 0.1 : 0.16, 0.04, modern ? 0.04 : 0.07), head);
    lens.position.set(lx, ly, nz + 0.045); lens.rotation.copy(housing.rotation); root.add(lens); front.push(lens);
    if (modern) {
      // the daytime running light: a thin line along the top of the cluster
      const drl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.014, 0.02), head); drl.position.set(lx, ly + 0.055, nz + 0.06); drl.rotation.copy(housing.rotation); root.add(drl);
    }
    const blink = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.16), M.amber); blink.position.set(sx * (S.hw(nz - 0.2) + 0.005), ly, nz - 0.22); root.add(blink);
  }
  const gw = P.W * (modern ? 0.4 : 0.48), gh2 = modern ? 0.15 : 0.22;
  const gm = new THREE.MeshStandardMaterial({ map: grille(), roughness: 0.6, metalness: 0.4 });
  (gm.map as THREE.Texture).repeat.set(6, 2);
  const gr = new THREE.Mesh(lamp(gw, gh2, 0.06, 0.04), gm); gr.position.set(0, noseY - 0.13, half + 0.0); root.add(gr);
  const surround = new THREE.Mesh(lamp(gw + 0.05, gh2 + 0.05, 0.04, 0.05), kind === 'boxy' || !modern ? M.chrome : M.darkChrome); surround.position.set(0, noseY - 0.13, half - 0.025); root.add(surround);
  // an original badge: a ring with a bar (no real maker's mark)
  const badge = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 16), M.chrome); badge.position.set(0, noseY - 0.13, half + 0.05); root.add(badge);
  const intake = new THREE.Mesh(lamp(P.W * 0.55, 0.1, 0.05, 0.04), gm);
  if (parts.bumperF) { intake.position.set(0, P.base + 0.13 - (P.base + 0.2), 0.04); parts.bumperF.add(intake); }
  const plateG = new THREE.PlaneGeometry(0.31, 0.155);
  const pf = new THREE.Mesh(plateG, plateMat(seed));
  if (parts.bumperF) { pf.position.set(0, 0.1, 0.06); parts.bumperF.add(pf); } else { pf.position.set(0, P.base + 0.3, half + 0.06); root.add(pf); }

  // the back: taillight clusters wrapping the corners, a light bar on the modern ones, reverse lamps, the plate
  const tz = -half + 0.03, tailY = S.yt(-half + 0.15);
  for (const sx of [1, -1]) {
    const tl = new THREE.Mesh(lamp(modern ? 0.4 : 0.3, modern ? 0.11 : 0.16, 0.05, 0.035), brake);
    tl.position.set(sx * (S.hw(tz) - 0.25), tailY - 0.1, tz); tl.rotation.y = Math.PI - sx * 0.3; root.add(tl);
    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.03, modern ? 0.1 : 0.15, 0.22), brake); wrap.position.set(sx * (S.hw(tz + 0.15) + 0.002), tailY - 0.1, tz + 0.13); root.add(wrap);
    const rev = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.02), M.reverse); rev.position.set(sx * (S.hw(tz) - 0.4), tailY - 0.19, tz - 0.01); root.add(rev);
  }
  if (modern) { const bar = new THREE.Mesh(new THREE.BoxGeometry(P.W * 0.55, 0.018, 0.02), brake); bar.position.set(0, tailY - 0.06, tz - 0.01); root.add(bar); }
  const pr = new THREE.Mesh(plateG, plateMat(seed + 1)); pr.rotation.y = Math.PI;
  pr.position.set(0, tailY - 0.3, tz - 0.03);
  if (parts.trunk) { pr.position.sub(parts.trunk.position); parts.trunk.add(pr); } else root.add(pr);
  // the exhaust
  const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 10).rotateX(Math.PI / 2), M.chrome); ex.position.set(-P.W * 0.3, P.base + 0.05, -half + 0.02); root.add(ex);

  // the cabin: dash, wheel, seats with headrests, the rear bench (seen through the glass)
  if (!open) {
    // (sunk to fit under the roof: on the low coupes the headrests poked up through it as black blocks)
    const cy = P.base + 0.25 - Math.max(0, P.base + 0.25 + 0.97 - (P.roof - 0.1));
    box(P.W - 0.4, 0.22, 0.4, M.cabin, 0, P.belt - 0.08, c[3] - 0.3);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 6, 18), M.cabin); wheel.position.set(0.38, P.belt + 0.06, c[3] - 0.52); wheel.rotation.x = -0.9; root.add(wheel);
    for (const sx of [1, -1]) {
      box(0.5, 0.12, 0.5, M.seat, sx * 0.38, cy + 0.12, bz - 0.1);
      const back = box(0.5, 0.62, 0.12, M.seat, sx * 0.38, cy + 0.48, bz - 0.38); back.rotation.x = -0.18;
      box(0.26, 0.17, 0.1, M.seat, sx * 0.38, cy + 0.88, bz - 0.44);
    }
    if (c[1] < bz - 0.9) { box(P.W - 0.5, 0.5, 0.12, M.seat, 0, cy + 0.42, c[1] + 0.25); }
  } else {
    // an open top (the Sunliner): a cockpit cut into the body, two bucket seats, the dash and wheel, a raked
    // windshield in a frame. Without them it was a flat slab of paint with nothing on top (Jack: "it doesn't look
    // like a car")
    const top = P.belt, z0 = c[0] + 0.1, z1 = c[3] - 0.05, zl = z1 - z0;
    box(P.W - 0.36, 0.05, zl, M.cabin, 0, top + 0.005, (z0 + z1) / 2); // the cockpit floor seen from above
    box(P.W - 0.3, 0.07, 0.06, M.trim, 0, top + 0.02, z0 - 0.02); // the rim round the cockpit
    for (const sx of [1, -1]) box(0.05, 0.07, zl, M.trim, sx * (P.W / 2 - 0.16), top + 0.02, (z0 + z1) / 2);
    const sz = z0 + zl * 0.32;
    for (const sx of [1, -1]) {
      // sunk into the body: only the top of the backs and the headrests stand above the doors
      const back = box(0.44, 0.42, 0.1, M.seat, sx * 0.36, top + 0.02, sz - 0.14); back.rotation.x = -0.22;
      box(0.22, 0.13, 0.09, M.seat, sx * 0.36, top + 0.28, sz - 0.2);
    }
    box(P.W - 0.4, 0.16, 0.3, M.cabin, 0, top + 0.08, z1 - 0.18); // the dash
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 6, 18), M.cabin); wheel.position.set(0.36, top + 0.22, z1 - 0.42); wheel.rotation.x = -0.9; root.add(wheel);
    // the windshield, leaned back over the dash, in a dark frame
    const wsH = 0.34, lean = 0.5, wz = z1 - 0.02, ws = new THREE.Group(); ws.position.set(0, top + 0.02, wz); ws.rotation.x = -lean; root.add(ws);
    box(P.W - 0.42, wsH, 0.012, mats.wind, 0, wsH / 2, 0, ws);
    box(P.W - 0.36, 0.035, 0.03, M.trim, 0, wsH, 0, ws);
    for (const sx of [1, -1]) box(0.035, wsH, 0.03, M.trim, sx * (P.W / 2 - 0.19), wsH / 2, 0, ws);
  }
  // wipers and the cowl
  if (!open) for (const sx of [1, -1]) { const wpr = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.012, 0.02), M.trim); wpr.position.set(sx * 0.3 - 0.05, S.yt(c[3]) + 0.025, c[3] - 0.02); wpr.rotation.y = sx * 0.12; root.add(wpr); }
  // wheel wells
  for (const wz of S.wz) for (const sx of [1, -1]) {
    const well = new THREE.Mesh(new THREE.CylinderGeometry(rr + 0.08, rr + 0.08, 0.32, 16, 1, true, 0, Math.PI), M.under);
    well.rotation.set(0, 0, Math.PI / 2); well.position.set(sx * (S.hw(wz) - 0.2), rr, wz); root.add(well);
  }

  // the wheels
  const rim: RimStyle = o.rim ?? (kind === 'pickup' || kind === 'van' ? 'truck' : kind === 'boxy' ? 'steel' : seed % 3 === 0 ? 'alloy10' : 'alloy5');
  const W = wheelGeo(rr, rim);
  const wheels: THREE.Object3D[] = [];
  for (const sx of [-1, 1]) for (const z of S.wz) {
    const w = new THREE.Group();
    const t = new THREE.Mesh(W.all, W.mats);
    // the rim's face looks out on both sides
    if (sx < 0) t.scale.x = -1;
    w.add(t);
    w.position.set(sx * (S.hw(z) - 0.15), rr, z);
    root.add(w); wheels.push(w);
  }
  root.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh) { m.castShadow = m.material !== glassMat(); m.receiveShadow = true; } });
  return { root, wheels, front, brake, length: P.L, width: P.W, style, top: base.top, accel: base.accel, glass, parts };
}
