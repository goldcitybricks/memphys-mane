// Tiger Lane and the Fairgrounds (Liberty Park), the way it looks from the sidewalk at 450 Early Maxwell Blvd:
// the long lawn mall between Tiger Lane North and Tiger Lane South, lined with flagpoles flying the stars and stripes
// and dark-bannered lamp posts, benches and bollards along the walks, parking rows with a tree in every island,
// the columned stone monument behind its iron fence at the East Parkway corner, and the stadium at the far end.
// Laid out from Jack's aerial (29 Nov 2026), dressed from his street views. Everything is modeled and painted here:
// no photo pixels, and the stadium is a generic bowl with no sponsor names.
//
// Where things go comes from the OpenStreetMap streets (Tiger Lane North/South, East Parkway, Alabama, Early Maxwell)
// and the football field's outline, so it lines up with the real map.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeTreeKit } from './trees';
import { canvasTex, rng } from './textures';
import type { Colliders } from './collide';
import type { RealData } from './real';

export interface Fairgrounds { root: THREE.Group; setNight(n: number): void; spots: Record<string, { x: number; z: number; yaw: number }> }

type Line = number[];
const lines = (D: RealData, re: RegExp): Line[] => D.roads.filter((r) => r.n && re.test(r.n)).map((r) => r.p);
// where a north-south street crosses a given z (the mean if there are two carriageways; `pick` chooses one)
function xAt(ls: Line[], z: number, pick: (a: number, b: number) => number = (a, b) => (a + b) / 2): number | null {
  let out: number | null = null;
  for (const p of ls) for (let i = 0; i + 3 < p.length; i += 2) {
    const z0 = p[i + 1], z1 = p[i + 3];
    if ((z0 - z) * (z1 - z) > 0 || z0 === z1) continue;
    const x = p[i] + ((p[i + 2] - p[i]) * (z - z0)) / (z1 - z0);
    out = out === null ? x : pick(out, x);
  }
  return out;
}
// the mean z of an east-west street between two x's
function zOf(ls: Line[], x0: number, x1: number): number | null {
  let s = 0, n = 0;
  for (const p of ls) for (let i = 0; i < p.length; i += 2) if (p[i] > x0 && p[i] < x1) { s += p[i + 1]; n++; }
  return n ? s / n : null;
}

// ---------- paint
const flagTex = () => canvasTex(208, 110, (g, w, h) => {
  const sh = h / 13;
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#f4f2ec' : '#b8202e'; g.fillRect(0, Math.floor(i * sh), w, Math.ceil(sh)); }
  const cw = w * 0.4, ch = sh * 7;
  g.fillStyle = '#1f2d5c'; g.fillRect(0, 0, cw, ch);
  g.fillStyle = '#f4f2ec';
  for (let r = 0; r < 9; r++) for (let c = 0; c < (r % 2 ? 5 : 6); c++) {
    const x = (cw / 12) * (c * 2 + (r % 2 ? 2 : 1)), y = (ch / 10) * (r + 1);
    g.beginPath(); g.arc(x, y, 1.9, 0, Math.PI * 2); g.fill();
  }
});

function bannerTex(top: string, bottom: string) {
  return canvasTex(64, 160, (g, w, h) => {
    g.fillStyle = '#16192a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c8c4b8'; g.lineWidth = 2; g.strokeRect(5, 5, w - 10, h - 10);
    // a star over two words, set sideways like the real banners' tall type
    g.fillStyle = '#e8b830';
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 6 : 14; g.lineTo(w / 2 + Math.cos(a) * r, 30 + Math.sin(a) * r); }
    g.fill();
    g.fillStyle = '#f2efe8'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.translate(w / 2, 100); g.rotate(-Math.PI / 2);
    g.font = 'bold 19px Arial Black, Arial, sans-serif'; g.fillText(top, 0, -9, 100);
    g.font = 'bold 13px Arial, sans-serif'; g.fillStyle = '#c8c4b8'; g.fillText(bottom, 0, 12, 100);
    g.restore();
  });
}

const grassTex = () => canvasTex(256, 256, (g, w, h) => {
  // mowed in long bands down the length of the lawn, light and dark (only just)
  for (let i = 0; i < 2; i++) { g.fillStyle = i ? '#5f9c3e' : '#67a444'; g.fillRect(0, (i * h) / 2, w, h / 2); }
  const R = rng(91);
  for (let k = 0; k < 2600; k++) { g.fillStyle = ['#4e8a32', '#7ab850', '#64a040', '#86c058'][Math.floor(R() * 4)]; g.fillRect(R() * w, R() * h, 2, 2); }
}, { repeat: true });

const walkTex = () => canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#c9c5bb'; g.fillRect(0, 0, w, h);
  const R = rng(17);
  for (let k = 0; k < 300; k++) { g.fillStyle = ['#bdb9af', '#d3cfc5', '#b5b1a7'][Math.floor(R() * 3)]; g.fillRect(R() * w, R() * h, 2, 2); }
  g.fillStyle = '#9a968c'; g.fillRect(0, 0, w, 1); g.fillRect(0, 0, 1, h);
}, { repeat: true });

const lotTex = () => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#5c5c60'; g.fillRect(0, 0, w, h);
  const R = rng(23);
  for (let k = 0; k < 1800; k++) { g.fillStyle = ['#525256', '#68686c', '#606064', '#4a4a4e'][Math.floor(R() * 4)]; g.fillRect(R() * w, R() * h, 2, 2); }
  g.strokeStyle = 'rgba(30,30,32,0.5)'; g.lineWidth = 1;
  for (let k = 0; k < 4; k++) { g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y); for (let s = 0; s < 6; s++) { x += (R() - 0.5) * 30; y += (R() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
}, { repeat: true });

const stoneTex = () => canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#d8d2c2'; g.fillRect(0, 0, w, h);
  const R = rng(5);
  for (let k = 0; k < 500; k++) { g.fillStyle = ['#cbc4b2', '#e2dccc', '#bfb8a6', '#a8a290'][Math.floor(R() * 4)]; g.fillRect(R() * w, R() * h, 2, 2); }
  g.fillStyle = 'rgba(90,86,70,0.25)'; g.fillRect(0, h - 10, w, 10); // weathering at the foot
}, { repeat: true });

// the monument's frieze: a row of carved roundels between two bands
const friezeTex = () => canvasTex(256, 48, (g, w, h) => {
  g.fillStyle = '#d6d0c0'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#b8b2a0'; g.fillRect(0, 0, w, 4); g.fillRect(0, h - 6, w, 6);
  for (let i = 0; i < 8; i++) {
    const x = (w / 8) * (i + 0.5);
    g.fillStyle = '#bcb6a4'; g.beginPath(); g.arc(x, h / 2, 12, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e4dece'; g.beginPath(); g.arc(x - 1, h / 2 - 1, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#a8a290'; g.fillRect(x + 15, 10, 2, h - 20);
  }
});

const fenceTex = () => canvasTex(64, 32, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#18181a';
  g.fillRect(0, 2, w, 2); g.fillRect(0, h - 5, w, 2);
  for (let x = 2; x < w; x += 6) { g.fillRect(x, 0, 2, h); g.fillRect(x - 1, 0, 4, 2); }
});

// stadium seats: rows of blue seats with the aisle steps every so often
const seatTex = () => canvasTex(128, 64, (g, w, h) => {
  g.fillStyle = '#7c7c80'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 8; r++) {
    g.fillStyle = '#26407a'; g.fillRect(0, r * 8 + 1, w, 5);
    g.fillStyle = '#34528e'; g.fillRect(0, r * 8 + 1, w, 2);
  }
  g.fillStyle = '#a4a4a8'; g.fillRect(60, 0, 8, h);
}, { repeat: true });

const bowlWallTex = () => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#dcd8d0'; g.fillRect(0, 0, w, h);
  const R = rng(61);
  for (let k = 0; k < 900; k++) { g.fillStyle = ['#d0ccc4', '#e4e0d8', '#c8c4bc'][Math.floor(R() * 3)]; g.fillRect(R() * w, R() * h, 2, 2); }
  // ramps' dark openings at the concourse and a band at the top
  g.fillStyle = '#3a3a40'; g.fillRect(8, h * 0.42, w - 16, h * 0.12);
  g.fillStyle = '#9c9890'; g.fillRect(0, 0, w, 6); g.fillRect(0, h * 0.4, w, 3);
  // piers
  g.fillStyle = '#d6d2ca'; g.fillRect(0, 0, 8, h); g.fillRect(w - 8, 0, 8, h);
  g.fillStyle = 'rgba(60,60,60,0.25)'; g.fillRect(8, 0, 2, h);
  g.fillStyle = 'rgba(70,64,50,0.3)'; g.fillRect(0, h - 10, w, 10);
}, { repeat: true });

// the field: striped turf, yard lines, hash marks, end zones (no team or sponsor marks)
const fieldTex = () => canvasTex(600, 264, (g, w, h) => {
  const yd = w / 120;
  for (let i = 0; i < 20; i++) { g.fillStyle = i % 2 ? '#3f8a3a' : '#4a9844'; g.fillRect(yd * 10 + i * yd * 5, 0, yd * 5 + 1, h); }
  g.fillStyle = '#1e2c5a'; g.fillRect(0, 0, yd * 10, h); g.fillRect(w - yd * 10, 0, yd * 10, h);
  g.strokeStyle = '#f4f4f0'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
  g.fillStyle = '#f4f4f0';
  for (let y = 0; y <= 100; y += 5) g.fillRect(yd * (10 + y) - 1, 0, 2, h);
  for (let y = 1; y < 100; y++) for (const v of [0.02, 0.36, 0.62, 0.96]) g.fillRect(yd * (10 + y) - 0.5, h * v - 2, 1, 4);
  g.font = 'bold 18px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let y = 10; y < 100; y += 10) {
    const n = String(y <= 50 ? y : 100 - y);
    g.fillText(n, yd * (10 + y), h * 0.16); g.save(); g.translate(yd * (10 + y), h * 0.84); g.rotate(Math.PI); g.fillText(n, 0, 0); g.restore();
  }
  // a gold star at midfield
  g.fillStyle = '#e8b830'; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 9 : 22; g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); }
  g.fill();
  g.font = 'bold 34px Arial Black, Arial, sans-serif'; g.fillStyle = '#f4f4f0';
  for (const [x, rot] of [[yd * 5, -Math.PI / 2], [w - yd * 5, Math.PI / 2]] as const) { g.save(); g.translate(x, h / 2); g.rotate(rot); g.fillText('MEMPHIS', 0, 0); g.restore(); }
});

const boardTex = () => canvasTex(256, 104, (g, w, h) => {
  g.fillStyle = '#0c0c10'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#3a3a44'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#5ac8ff'; g.font = 'bold 26px Arial Black, Arial, sans-serif'; g.fillText('MEMPHYS WATER', w / 2, 22, w - 20);
  g.fillStyle = '#f0f0f0'; g.font = 'bold 13px Arial, sans-serif'; g.fillText('HOME', w * 0.25, 52); g.fillText('VISITOR', w * 0.75, 52);
  g.fillStyle = '#ffc830'; g.font = 'bold 30px Arial Black, Arial, sans-serif'; g.fillText('21', w * 0.25, 80); g.fillText('14', w * 0.75, 80);
  g.fillStyle = '#ff5a3a'; g.font = 'bold 16px Arial, sans-serif'; g.fillText('4TH  2:00', w / 2, 80);
});

// ---------- geometry helpers
class Flat {
  pos: number[] = []; uv: number[] = [];
  // an axis-aligned rectangle on the ground at height y, uv in world meters / s
  rect(x0: number, z0: number, x1: number, z1: number, y: number, s = 1) {
    const P = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];
    for (const i of [0, 1, 2, 0, 2, 3]) { this.pos.push(P[i][0], y, P[i][1]); this.uv.push(P[i][0] / s, P[i][1] / s); }
  }
  // a triangle fan (convex outline) at height y
  fan(cx: number, cz: number, ring: [number, number][], y: number, s = 1, uvOf?: (x: number, z: number) => [number, number]) {
    const U = uvOf ?? ((x: number, z: number) => [x / s, z / s] as [number, number]);
    // wind so the faces point up whichever way the outline runs
    let area = 0; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; area += a[0] * b[1] - b[0] * a[1]; }
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      for (const [x, z] of (area > 0 ? [[cx, cz], a, b] : [[cx, cz], b, a])) { this.pos.push(x, y, z); this.uv.push(...U(x, z)); }
    }
  }
  mesh(m: THREE.Material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    const me = new THREE.Mesh(g, m); me.receiveShadow = true; return me;
  }
}

function instanced(geo: THREE.BufferGeometry, m: THREE.Material, mats: THREE.Matrix4[], shadow = false) {
  const im = new THREE.InstancedMesh(geo, m, Math.max(1, mats.length));
  im.count = mats.length;
  mats.forEach((x, i) => im.setMatrixAt(i, x));
  im.castShadow = shadow; im.receiveShadow = true;
  im.computeBoundingSphere();
  return im;
}
const M4 = (x: number, y: number, z: number, yaw = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(s, s, s));
const boxAt = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
const cyl = (r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 8) => new THREE.CylinderGeometry(r1, r0, h, seg).translate(x, y + h / 2, z);
const merge = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g)), false)!;

// ---------- the build
export function buildFairgrounds(D: RealData, C: Colliders, lowSpec: boolean): Fairgrounds {
  const root = new THREE.Group(); root.name = 'fairgrounds';
  const spots: Fairgrounds['spots'] = {};
  const dayGlow: [THREE.MeshStandardMaterial, number, number][] = [];
  const glow = (m: THREE.MeshStandardMaterial, day: number, night: number) => { dayGlow.push([m, day, night]); return m; };
  const api: Fairgrounds = { root, spots, setNight(n) { for (const [m, d, nn] of dayGlow) m.emissiveIntensity = d + (nn - d) * n; } };

  // the frame: the two Tiger Lanes, East Parkway to the west, Alabama across the middle, Early Maxwell to the east
  const tN = lines(D, /^Tiger Lane North$/), tS = lines(D, /^Tiger Lane South$/);
  const zN = zOf(tN, 1440, 1840), zS = zOf(tS, 1440, 1840);
  if (zN === null || zS === null) return api;
  const zMid = (zN + zS) / 2;
  const xW = xAt(lines(D, /^East Parkway South$/), zMid, Math.max) ?? 1437; // the northbound side, next to the lawn
  const xA = xAt(lines(D, /^Alabama Street$/), zMid) ?? 1630;
  const xE = xAt(lines(D, /^Early Maxwell Boulevard$/), zMid) ?? 1767;
  const HALF = 4.5, ROW = 5.5, WALK = 3; // road half width, stall depth, walk width
  const lawnZ0 = zN + HALF + ROW + WALK, lawnZ1 = zS - HALF - ROW - WALK;
  const lawnW = xW + 32, lawnE = xE - 8;
  const segs: [number, number][] = [[lawnW, xA - 7], [xA + 7, lawnE]]; // the two lawns either side of Alabama
  spots.lawnWest = { x: lawnW + 6, z: zMid, yaw: Math.PI / 2 }; // standing at the west end looking east down the lawn
  spots.monument = { x: xW + 16, z: zN + 14, yaw: 0 };

  // ---------- ground: lawn, walks, parking rows
  const grass = new THREE.MeshStandardMaterial({ map: grassTex(), roughness: 0.95 });
  const walk = new THREE.MeshStandardMaterial({ map: walkTex(), roughness: 0.9 });
  const lot = new THREE.MeshStandardMaterial({ map: lotTex(), roughness: 0.92 });
  const paint = new THREE.MeshStandardMaterial({ color: '#ecebe4', roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const curb = new THREE.MeshStandardMaterial({ map: walkTex(), color: '#e4e0d6', roughness: 0.9 });
  const islandGrass = new THREE.MeshStandardMaterial({ color: '#5e8e3a', roughness: 1 });
  const gL = new Flat(), wL = new Flat(), kL = new Flat(), pL = new Flat();
  for (const [a, b] of segs) {
    gL.rect(a, lawnZ0, b, lawnZ1, 0.05, 10);
    wL.rect(a - WALK, zN + HALF + ROW, b + WALK, lawnZ0, 0.17, 1.5); // north walk
    wL.rect(a - WALK, lawnZ1, b + WALK, zS - HALF - ROW, 0.17, 1.5); // south walk
    wL.rect(a - WALK, lawnZ0, a, lawnZ1, 0.17, 1.5); wL.rect(b, lawnZ0, b + WALK, lawnZ1, 0.17, 1.5); // the ends
  }
  // a walk across the west lawn, where the row of flags stands
  const crossX = lawnW + 26;
  wL.rect(crossX - 1.5, lawnZ0, crossX + 1.5, lawnZ1, 0.07, 1.5);
  wL.rect(lawnW, zMid - 1.5, xA - 7, zMid + 1.5, 0.07, 1.5);

  // parking rows: both sides of each Tiger Lane, and a second aisle south of Tiger Lane South
  const rows: { z0: number; z1: number; x0: number; x1: number }[] = [];
  for (const [a, b] of [[lawnW - WALK, xA - 7], [xA + 7, lawnE + WALK]]) {
    rows.push({ z0: zN - HALF - ROW, z1: zN - HALF, x0: a, x1: b });
    rows.push({ z0: zN + HALF, z1: zN + HALF + ROW, x0: a, x1: b });
    rows.push({ z0: zS - HALF - ROW, z1: zS - HALF, x0: a, x1: b });
    rows.push({ z0: zS + HALF, z1: zS + HALF + ROW, x0: a, x1: b });
    rows.push({ z0: zS + HALF + ROW + 1.5, z1: zS + HALF + ROW * 2 + 1.5, x0: a, x1: b });
    rows.push({ z0: zS + HALF + ROW * 2 + 8.5, z1: zS + HALF + ROW * 3 + 8.5, x0: a, x1: b });
    kL.rect(a, zS + HALF + ROW, b, zS + HALF + ROW * 3 + 8.5, 0.16, 8); // the second aisle's paving
  }
  const islands: [number, number, number, number][] = []; // x, z, width, depth
  for (const r of rows) {
    kL.rect(r.x0, r.z0, r.x1, r.z1, 0.16, 8);
    const STALL = 2.75, every = 4;
    let k = 0;
    for (let x = r.x0 + 1.5; x + STALL < r.x1; k++) {
      if (k % (every + 1) === every) { islands.push([x + 1.2, (r.z0 + r.z1) / 2, 2.4, ROW]); x += 2.4; continue; }
      pL.rect(x - 0.06, r.z0 + 0.2, x + 0.06, r.z1 - 0.2, 0.175, 1);
      x += STALL;
      pL.rect(x - 0.06, r.z0 + 0.2, x + 0.06, r.z1 - 0.2, 0.175, 1);
    }
  }
  root.add(gL.mesh(grass), wL.mesh(walk), kL.mesh(lot), pL.mesh(paint));
  {
    const cg: THREE.BufferGeometry[] = [], gg: THREE.BufferGeometry[] = [];
    for (const [x, z, w, d] of islands) { cg.push(boxAt(w, 0.32, d - 0.3, x, 0, z)); gg.push(boxAt(w - 0.3, 0.02, d - 0.6, x, 0.32, z)); }
    if (cg.length) { root.add(new THREE.Mesh(merge(cg), curb), new THREE.Mesh(merge(gg), islandGrass)); }
  }

  // ---------- trees: one in every island, and the big old oaks at the monument corner
  {
    const R = rng(1953);
    const list = islands.filter((_, i) => !lowSpec || i % 2 === 0).map(([x, z], i) => ({ x, z, kind: 'oak' as const, scale: 0.62 + R() * 0.16, yaw: R() * 6.28, tint: (i * 0.37) % 1 }));
    for (const [x, z, s] of [[xW + 9, zN + 24, 1.25], [xW + 24, zN + 10.5, 1.15], [xW + 10, zS - 12, 1.2], [xW + 22, zS - 9, 1.05], [xW + 9, zMid + 4, 1.1]] as const) list.push({ x, z, kind: 'oak', scale: s, yaw: R() * 6.28, tint: R() });
    for (const me of makeTreeKit(lowSpec).bake(list, !lowSpec)) { me.updateMatrix(); root.add(me); }
    for (const t of list) C.addCircle(t.x, t.z, 0.35);
  }

  // ---------- flagpoles and bannered lamp posts along both edges of the lawns, a row of flags across the west end
  const poleM = new THREE.MeshStandardMaterial({ color: '#d6d8da', roughness: 0.35, metalness: 0.7 });
  const lampM = new THREE.MeshStandardMaterial({ color: '#4a4c50', roughness: 0.5, metalness: 0.5 });
  const ballM = new THREE.MeshStandardMaterial({ color: '#d8b040', roughness: 0.3, metalness: 0.8 });
  const headM = glow(new THREE.MeshStandardMaterial({ color: '#e8e4d8', emissive: '#ffe6b0', emissiveIntensity: 0, roughness: 0.4 }), 0, 1.8);
  const flags: THREE.Matrix4[] = [], lamps: THREE.Matrix4[] = [], bannersA: THREE.Matrix4[] = [], bannersB: THREE.Matrix4[] = [];
  const FLAG_YAW = 0.35; // the breeze out of the south-southwest: every flag flies the same way
  const flag = (x: number, z: number) => { flags.push(M4(x, 0, z, FLAG_YAW)); C.addCircle(x, z, 0.15); };
  let li = 0;
  const lamp = (x: number, z: number, yaw: number) => { lamps.push(M4(x, 0, z, yaw)); (li++ % 2 ? bannersB : bannersA).push(M4(x, 0, z, yaw)); C.addCircle(x, z, 0.15); };
  for (const [a, b] of segs) {
    const n = Math.max(2, Math.round((b - a) / 12));
    for (let i = 0; i <= n; i++) {
      const x = a + ((b - a) * i) / n;
      for (const z of [lawnZ0 - WALK / 2, lawnZ1 + WALK / 2]) (i % 2 ? lamp(x, z, 0) : flag(x, z));
    }
  }
  for (let i = 1; i <= 5; i++) flag(crossX, lawnZ0 + ((lawnZ1 - lawnZ0) * i) / 6);
  // the circle of flags in the turnaround at the east end of Tiger Lane, in front of the stadium
  const loopX = xE + 34;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; flag(loopX + Math.cos(a) * 12, zMid + Math.sin(a) * 12); }
  {
    const pole = merge([cyl(0.12, 0.07, 12.4, 0, 0, 0, 8), new THREE.SphereGeometry(0.16, 8, 6).translate(0, 12.5, 0)]);
    root.add(instanced(pole, poleM, flags, !lowSpec));
    root.add(instanced(new THREE.SphereGeometry(0.16, 8, 6).translate(0, 12.55, 0), ballM, flags));
    // the flag: a strip that ripples in the wind (moved in the vertex shader, more toward the fly end)
    const fg = new THREE.PlaneGeometry(2.6, 1.4, 14, 1).translate(1.3 + 0.08, 11.4, 0);
    const fm = new THREE.MeshStandardMaterial({ map: flagTex(), side: THREE.DoubleSide, roughness: 0.8 });
    const uT = { value: 0 };
    fm.onBeforeCompile = (sh) => {
      sh.uniforms.uT = uT;
      sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float fx = max(position.x, 0.0);
        float ph = 0.0;
        #ifdef USE_INSTANCING
          ph = instanceMatrix[3][0] * 0.31 + instanceMatrix[3][2] * 0.17;
        #endif
        transformed.z += sin(fx * 2.4 - uT * 5.0 + ph) * 0.14 * fx;
        transformed.y -= fx * 0.06 + sin(fx * 1.7 - uT * 3.0 + ph) * 0.03 * fx;`);
    };
    fm.customProgramCacheKey = () => 'tiger-flag';
    const fi = instanced(fg, fm, flags);
    fi.frustumCulled = false; // the shader moves it, keep it simple
    fi.onBeforeRender = () => { uT.value = performance.now() / 1000; };
    root.add(fi);

    const lampG = merge([cyl(0.13, 0.08, 8.2, 0, 0, 0, 8), boxAt(0.12, 0.1, 1.0, 0, 6.9, 0.45), boxAt(0.12, 0.1, 1.0, 0, 5.0, 0.45)]);
    root.add(instanced(lampG, lampM, lamps, !lowSpec));
    root.add(instanced(merge([boxAt(0.34, 0.5, 0.34, 0, 8.2, 0), new THREE.ConeGeometry(0.3, 0.3, 4).rotateY(Math.PI / 4).translate(0, 8.85, 0)]), headM, lamps));
    const bg = new THREE.PlaneGeometry(0.62, 1.75).rotateY(Math.PI / 2).translate(0, 5.98, 0.6);
    const bm = (t: THREE.Texture) => new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.8 });
    root.add(instanced(bg, bm(bannerTex('TIGER LANE', 'LIBERTY PARK')), bannersA), instanced(bg, bm(bannerTex('MEMPHIS', 'MID-SOUTH FAIR')), bannersB));
  }

  // ---------- benches facing the lawn, bollards and trash cans along the walks
  {
    const benchM = new THREE.MeshStandardMaterial({ color: '#2a2e2c', roughness: 0.6, metalness: 0.4 });
    const bench = merge([boxAt(1.8, 0.06, 0.5, 0, 0.45, 0), boxAt(1.8, 0.45, 0.06, 0, 0.55, -0.24), boxAt(0.06, 0.45, 0.5, -0.82, 0, 0), boxAt(0.06, 0.45, 0.5, 0.82, 0, 0), boxAt(0.06, 0.25, 0.5, -0.86, 0.5, 0), boxAt(0.06, 0.25, 0.5, 0.86, 0.5, 0)]);
    const bollard = merge([cyl(0.15, 0.13, 0.85, 0, 0, 0, 8), new THREE.SphereGeometry(0.13, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.85, 0)]);
    const can = merge([cyl(0.3, 0.3, 0.95, 0, 0, 0, 10), cyl(0.33, 0.33, 0.08, 0, 0.95, 0, 10)]);
    const bm: THREE.Matrix4[] = [], bo: THREE.Matrix4[] = [], cm: THREE.Matrix4[] = [];
    for (const [a, b] of segs) {
      const n = Math.round((b - a) / 12);
      for (let i = 0; i < n; i++) {
        const x = a + ((b - a) * (i + 0.5)) / n;
        if (i % 2 === 0) {
          bm.push(M4(x, 0.17, lawnZ0 - 0.6, 0)); C.addCircle(x, lawnZ0 - 0.6, 0.5); // faces south, onto the lawn
          bm.push(M4(x, 0.17, lawnZ1 + 0.6, Math.PI)); C.addCircle(x, lawnZ1 + 0.6, 0.5);
        } else if (i % 4 === 1) { cm.push(M4(x, 0.17, lawnZ0 - WALK + 0.5)); C.addCircle(x, lawnZ0 - WALK + 0.5, 0.3); }
      }
      // bollards at the curb between the parking and the walk, with gaps to walk through
      for (let x = a; x <= b; x += 4.5) {
        if (Math.round((x - a) / 4.5) % 6 === 3) continue;
        for (const z of [zN + HALF + ROW + 0.35, zS - HALF - ROW - 0.35]) { bo.push(M4(x, 0.17, z)); C.addCircle(x, z, 0.16); }
      }
    }
    const conc = new THREE.MeshStandardMaterial({ color: '#c8c4ba', roughness: 0.9 });
    const canM = new THREE.MeshStandardMaterial({ color: '#2c3a34', roughness: 0.6, metalness: 0.3 });
    root.add(instanced(bench, benchM, bm), instanced(bollard, conc, bo), instanced(can, canM, cm));
  }

  // ---------- the stone monument: four columns a side under a carved entablature, an iron fence around it
  {
    const mx = spots.monument.x, mz = spots.monument.z;
    const stone = new THREE.MeshStandardMaterial({ map: stoneTex(), roughness: 0.85 });
    const gs: THREE.BufferGeometry[] = [
      boxAt(6.6, 0.35, 5.4, 0, 0, 0), boxAt(6.0, 0.9, 4.8, 0, 0.35, 0), boxAt(5.6, 0.25, 4.4, 0, 1.25, 0), // steps and plinth
      boxAt(3.0, 5.0, 2.2, 0, 1.5, 0), // the inner block (the plaque faces)
      boxAt(5.8, 0.3, 4.6, 0, 6.5, 0), boxAt(6.3, 0.35, 5.1, 0, 7.95, 0), boxAt(5.8, 0.35, 4.6, 0, 8.3, 0), // architrave, cornice, cap
    ];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const k of [0, 1]) {
      // the columns stand in pairs at each corner: fluted shafts (16 sides), a base and a capital
      const x = sx * (2.25 - k * 0.85), z = sz * 1.75;
      gs.push(boxAt(0.8, 0.25, 0.8, x, 1.5, z), cyl(0.33, 0.29, 4.5, x, 1.75, z, 16), boxAt(0.8, 0.25, 0.8, x, 6.25, z));
    }
    const body = new THREE.Mesh(merge(gs), stone);
    // the frieze band with its roundels, all four sides
    const fz = new THREE.MeshStandardMaterial({ map: friezeTex(), roughness: 0.85 });
    const fr = new THREE.Group();
    for (const [w, x, z, ry] of [[5.8, 0, 2.31, 0], [5.8, 0, -2.31, Math.PI], [4.6, 2.91, 0, Math.PI / 2], [4.6, -2.91, 0, -Math.PI / 2]] as const) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.15), fz); p.position.set(x, 7.38, z); p.rotation.y = ry; fr.add(p);
    }
    const g = new THREE.Group(); g.add(body, fr);
    // iron fence on a low stone curb, with stone posts at the corners and the middles
    const W = 9.2, Dp = 8, fence = new THREE.MeshStandardMaterial({ map: fenceTex(), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4 });
    const fg: THREE.BufferGeometry[] = [];
    const posts: THREE.BufferGeometry[] = [];
    const sideRun = (len: number, x: number, z: number, ry: number) => {
      const p = new THREE.PlaneGeometry(len, 1.0, 1, 1); const uv = p.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (len / 0.9));
      p.rotateY(ry).translate(x, 0.75, z); fg.push(p);
      posts.push(boxAt(len, 0.25, 0.3, 0, 0, 0).rotateY(ry).translate(x, 0, z));
    };
    sideRun(W, 0, Dp / 2, 0); sideRun(W, 0, -Dp / 2, 0); sideRun(Dp, W / 2, 0, Math.PI / 2); sideRun(Dp, -W / 2, 0, Math.PI / 2);
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 0, 1]) if (sx || sz) posts.push(boxAt(0.42, 1.25, 0.42, (sx * W) / 2, 0, (sz * Dp) / 2), boxAt(0.5, 0.12, 0.5, (sx * W) / 2, 1.25, (sz * Dp) / 2));
    const fencing = new THREE.Mesh(merge(fg), fence);
    const tex = (fence.map as THREE.Texture); tex.wrapS = THREE.RepeatWrapping;
    g.add(fencing, new THREE.Mesh(merge(posts), stone));
    g.position.set(mx, 0, mz);
    g.traverse((o) => { if ((o as THREE.Mesh).isMesh && !lowSpec) { o.castShadow = true; o.receiveShadow = true; } });
    root.add(g);
    C.addBox(mx - W / 2 - 0.25, mz - Dp / 2 - 0.25, mx + W / 2 + 0.25, mz + Dp / 2 + 0.25, 1.4);
    C.addBox(mx - 3.3, mz - 2.7, mx + 3.3, mz + 2.7, 9);
  }

  // ---------- the old Creative Arts Center: red gabled roofs on its two wings, the way it looks from the air
  {
    const cac = D.buildings.find((b) => b.n === 'Creative Arts Center');
    if (cac) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let k = 0; k < cac.p.length; k += 2) { x0 = Math.min(x0, cac.p[k]); x1 = Math.max(x1, cac.p[k]); z0 = Math.min(z0, cac.p[k + 1]); z1 = Math.max(z1, cac.p[k + 1]); }
      // the center block runs north-south through the middle, about a quarter of the width
      const cw = (x1 - x0) * 0.23, cx = (x0 + x1) / 2 - (x1 - x0) * 0.04;
      const roofM = new THREE.MeshStandardMaterial({ color: '#8e3a2a', roughness: 0.85, flatShading: true });
      const gable = (a: number, b: number) => {
        const len = b - a, w = (z1 - z0) * 0.6, h = 3;
        const sh = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
        const geo = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false });
        geo.rotateY(Math.PI / 2).translate(a, cac.h, (z0 + z1) / 2 - 0.5);
        return geo;
      };
      root.add(new THREE.Mesh(merge([gable(x0 + 0.5, cx - cw / 2), gable(cx + cw / 2, x1 - 0.5)]), roofM));
    }
  }

  // ---------- the two little ticket houses in the turnaround at the end of Tiger Lane: tan brick with hipped roofs
  // (the map has them as plain buildings; a shell just outside their walls hides the apartment windows)
  {
    const brick = canvasTex(64, 64, (g, w, h) => {
      g.fillStyle = '#b89a74'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#a4865f';
      for (let y = 0; y < h; y += 8) { g.fillRect(0, y, w, 1); for (let x = (y / 8) % 2 ? 8 : 0; x < w; x += 16) g.fillRect(x, y, 1, 8); }
      g.fillStyle = '#3a3a3e'; g.fillRect(20, 26, 24, 22); g.fillStyle = '#e8e0cc'; g.fillRect(18, 24, 28, 2);
    }, { repeat: true });
    const wallM = new THREE.MeshStandardMaterial({ map: brick, roughness: 0.9 });
    const roofM = new THREE.MeshStandardMaterial({ color: '#4a5058', roughness: 0.7, flatShading: true });
    for (const bd of D.buildings) {
      if (bd.h > 6 || bd.n) continue;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let k = 0; k < bd.p.length; k += 2) { x0 = Math.min(x0, bd.p[k]); x1 = Math.max(x1, bd.p[k]); z0 = Math.min(z0, bd.p[k + 1]); z1 = Math.max(z1, bd.p[k + 1]); }
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      if (Math.abs(cx - (xE + 132)) > 25 || Math.abs(cz - zMid) > 40) continue;
      const w = x1 - x0 + 0.4, d = z1 - z0 + 0.4;
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, bd.h + 0.1, d), wallM); box.position.set(cx, (bd.h + 0.1) / 2, cz);
      const uv = box.geometry.getAttribute('uv') as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(w, d) / 3, uv.getY(i) * bd.h / 3);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, d) / 2 + 0.6, 2.4, 4), roofM); roof.rotation.y = Math.PI / 4; roof.scale.set(w / Math.hypot(w, d) * 1.414, 1, d / Math.hypot(w, d) * 1.414); roof.position.set(cx, bd.h + 0.1 + 1.2, cz);
      box.castShadow = roof.castShadow = !lowSpec;
      root.add(box, roof);
    }
  }

  // ---------- the stadium: a generic concrete bowl around the real field, light towers and a scoreboard
  {
    const field = D.areas.find((a) => a.t === 'p' && a.n === 'Rex Dockery Field');
    let fx = 2056, fz = 984, ux = 0.583, uz = 0.815;
    if (field && field.p.length >= 8) {
      const p = field.p; fx = 0; fz = 0;
      for (let k = 0; k < 8; k += 2) { fx += p[k] / 4; fz += p[k + 1] / 4; }
      // the long side: whichever of the first two edges is longer
      const e1 = [p[2] - p[0], p[3] - p[1]], e2 = [p[4] - p[2], p[5] - p[3]];
      const e = Math.hypot(e1[0], e1[1]) > Math.hypot(e2[0], e2[1]) ? e1 : e2; const l = Math.hypot(e[0], e[1]);
      ux = e[0] / l; uz = e[1] / l;
      if (uz < 0) { ux = -ux; uz = -uz; } // along the field, pointing south
    }
    const vx = -uz, vz = ux; // across the field (west of it is -v when v points east)
    const W2 = (u: number, v: number): [number, number] => [fx + ux * u + vx * v, fz + uz * u + vz * v];
    const N = lowSpec ? 56 : 88;
    const sup = (t: number, A: number, B: number): [number, number] => {
      const c = Math.cos(t), s = Math.sin(t), e = 2 / 4.2;
      return [A * Math.sign(c) * Math.abs(c) ** e, B * Math.sign(s) * Math.abs(s) ** e];
    };
    // rings, from the field wall out to the rim; the sides rise higher than the ends
    const rimH = (t: number) => 21 + 9 * Math.sin(t) ** 2;
    const ring = (A: number, B: number, y: (t: number) => number) => Array.from({ length: N + 1 }, (_, i) => { const t = (i / N) * Math.PI * 2; const [u, v] = sup(t, A, B); const [x, z] = W2(u, v); return [x, y(t), z, t] as const; });
    const r0 = ring(68, 42, () => 1.4), r1 = ring(92, 68, (t) => rimH(t) * 0.55), r2 = ring(95, 71, (t) => rimH(t) * 0.55), r3 = ring(112, 90, rimH);
    const strips = (a: typeof r0, b: typeof r0, uvS: number, vS: number) => {
      const pos: number[] = [], uv: number[] = [];
      let acc = 0;
      for (let i = 0; i < N; i++) {
        const seg = Math.hypot(a[i + 1][0] - a[i][0], a[i + 1][2] - a[i][2]);
        const q = [a[i], a[i + 1], b[i + 1], b[i]];
        const vs = q.map((p, k) => (k < 2 ? 0 : Math.hypot(b[i][0] - a[i][0], b[i][1] - a[i][1], b[i][2] - a[i][2]) / vS));
        const us = [acc, acc + seg, acc + seg, acc].map((x) => x / uvS);
        for (const k of [0, 2, 1, 0, 3, 2]) { pos.push(q[k][0], q[k][1], q[k][2]); uv.push(us[k], vs[k]); }
        acc += seg;
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
      return g;
    };
    const wallRing = (a: typeof r0, base: number) => strips(a.map(([x, , z, t]) => [x, base, z, t] as const), a, 14, 1);
    const seatM = new THREE.MeshStandardMaterial({ map: seatTex(), roughness: 0.8, side: THREE.DoubleSide });
    const concM = new THREE.MeshStandardMaterial({ color: '#b4b0a8', roughness: 0.9, side: THREE.DoubleSide });
    const wallM = new THREE.MeshStandardMaterial({ map: bowlWallTex(), roughness: 0.9, side: THREE.DoubleSide });
    // the seats run front to back as rows: the texture's rows go across the slope
    const lower = strips(r0, r1, 6, 3.2), upper = strips(r2, r3, 6, 3.2);
    const conc = strips(r1, r2, 6, 3), front = wallRing(r0, 0);
    // outside wall: tiled so a pier comes every 14 m and the openings line up with the concourse
    const outer = wallRing(r3, 0);
    { const uv = outer.getAttribute('uv') as THREE.BufferAttribute; const ps = outer.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setY(i, ps.getY(i) / 30); }
    const bowl = new THREE.Group();
    bowl.add(new THREE.Mesh(merge([lower, upper]), seatM), new THREE.Mesh(merge([conc, front]), concM), new THREE.Mesh(outer, wallM));
    // the rim: a parapet on top of the outside wall
    {
      const r4 = r3.map(([x, y, z, t]) => [x, y + 1.2, z, t] as const);
      bowl.add(new THREE.Mesh(strips(r3, r4, 14, 1.2), concM));
    }
    // turf and apron inside the field wall
    {
      const ap = new Flat();
      ap.fan(fx, fz, r0.slice(0, N).map(([x, , z]) => [x, z]), 0.06, 4);
      bowl.add(ap.mesh(new THREE.MeshStandardMaterial({ color: '#3a7a36', roughness: 1 })));
      const fg = new THREE.PlaneGeometry(109.7, 48.8).rotateX(-Math.PI / 2);
      const fm = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: fieldTex(), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
      fm.position.set(fx, 0.08, fz); fm.rotation.y = Math.atan2(-uz, ux); // the texture's long side along the field
      bowl.add(fm);
    }
    // the press box on the west side, the side that faces Tiger Lane
    const west = W2(0, -1)[0] < W2(0, 1)[0] ? -1 : 1;
    {
      const glassM = glow(new THREE.MeshStandardMaterial({ color: '#2a3a4a', emissive: '#ffe6b0', emissiveIntensity: 0, roughness: 0.2, metalness: 0.6 }), 0, 0.7);
      const pb = new THREE.Group();
      const [px, pz] = W2(0, west * 96);
      pb.position.set(px, rimH(Math.PI / 2) - 3, pz); pb.rotation.y = Math.atan2(-uz, ux);
      const body = new THREE.Mesh(new THREE.BoxGeometry(80, 10, 9), new THREE.MeshStandardMaterial({ color: '#d8d6d0', roughness: 0.8 })); body.position.y = 5; pb.add(body);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(78, 3.2, 9.2), glassM); glass.position.y = 6; pb.add(glass);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(84, 0.8, 13), concM); roof.position.y = 10.4; pb.add(roof);
      bowl.add(pb);
    }
    // the scoreboard over the south end, on two legs, facing the field
    {
      const [sx, sz] = W2(102, 0);
      const sb = new THREE.Group(); sb.position.set(sx, rimH(0), sz); sb.rotation.y = Math.atan2(-ux, -uz);
      const bm = glow(new THREE.MeshStandardMaterial({ map: boardTex(), emissive: '#ffffff', emissiveMap: boardTex(), emissiveIntensity: 0.3, roughness: 0.5 }), 0.3, 1.0);
      const back = new THREE.Mesh(new THREE.BoxGeometry(32, 13, 1.2), new THREE.MeshStandardMaterial({ color: '#2a2c30', roughness: 0.7 })); back.position.y = 13.5; sb.add(back);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(31, 12.5), bm); face.position.set(0, 13.5, 0.61); sb.add(face);
      for (const lx of [-9, 9]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(1.2, 8, 1.2), concM); leg.position.set(lx, 3, 0); sb.add(leg); }
      bowl.add(sb);
    }
    // four light towers at the corners
    {
      const towerM = new THREE.MeshStandardMaterial({ color: '#8c9096', roughness: 0.5, metalness: 0.6 });
      const bankM = glow(new THREE.MeshStandardMaterial({ color: '#e8e8e0', emissive: '#fff6dc', emissiveIntensity: 0, roughness: 0.3 }), 0, 2.2);
      for (const t of [0.7, Math.PI - 0.7, Math.PI + 0.7, -0.7]) {
        const [u, v] = sup(t, 118, 96); const [x, z] = W2(u, v);
        const tw = new THREE.Group(); tw.position.set(x, 0, z); tw.lookAt(fx, 0, fz);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.1, 46, 8), towerM); pole.position.y = 23; tw.add(pole);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(11, 6, 0.6), towerM); frame.position.set(0, 47, 0.4); frame.rotation.x = 0.25; tw.add(frame);
        const bank = new THREE.Mesh(new THREE.PlaneGeometry(10, 5.2), bankM); bank.position.set(0, 47, 0.75); bank.rotation.x = 0.25; tw.add(bank);
        bowl.add(tw);
        C.addCircle(x, z, 1.2);
      }
    }
    bowl.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = !lowSpec; o.receiveShadow = true; } });
    root.add(bowl);
    // solid from outside: the outline of the outer wall
    C.addPoly(r3.slice(0, N).flatMap(([x, , z]) => [x, z]), 30);
    spots.stadium = { x: fx, z: fz, yaw: 0 };
  }

  api.setNight(0);
  return api;
}
