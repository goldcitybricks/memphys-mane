// The real Memphis, from OpenStreetMap: every street, sidewalk and building where it really is, from the Riverfront
// and Downtown out through Midtown to Orange Mound. The map file is made by tools/mound/osm_build.py.
// Map data (c) OpenStreetMap contributors, under the Open Database License.
//
// The city is far too big to build all at once on a phone, so it is cut into square chunks that are built as you
// come near and thrown away when you leave. Collision for every building is set up once at the start (it is cheap).
// x runs east, z runs south, one unit is one meter.
import * as THREE from 'three';
import { Colliders, type Poly } from './collide';
import { buildDowntown } from './downtown';
import { buildFairgrounds } from './fairgrounds';
import { buildTobey, tobeyDig } from './tobey';
import { buildMudAmph } from './mudamph';
import { alTownPad, buildAlTown } from './altown';
import { buildOrangeMound } from './orangemound';
import { buildCourtSquare, courtSquareIds } from './courtsquare';
import { buildBallpark, ballparkIds } from './ballpark';
import { buildSterick, sterickIds } from './sterick';
import { buildCommerceSquare, commerceIds } from './commercesquare';
import { buildHundredMain, hundredMainIds } from './hundredmain';
import { buildKingCotton, kingCottonIds } from './kingcotton';
import { buildLincolnAmerican, lincolnIds } from './lincolnamerican';
import { buildFirstHorizon, horizonIds } from './firsthorizon';
import { buildCrosstown, crosstownIds } from './crosstown';
import { buildMlgw, mlgwIds } from './mlgw';
import { buildPeabody, peabodyIds, peabodyNoCollide } from './peabody';
import { buildHandyPark, handyParkIds } from './handypark';
import { buildFourthBluff, fourthBluffPad } from './fourthbluff';
import { buildOvertonShell, overtonShellIds } from './overtonshell';
import { buildOvertonPark, overtonParkIds } from './overtonpark';
import { buildForum, forumIds } from './fedexforum';
import { buildPyramid, pyramidIds } from './pyramid';
import { buildCivilRights, civilRightsIds } from './civilrights';
import { buildMemphisZoo, zooIds, zooWater } from './memphiszoo';
import { buildCooperYoung, cooperYoungNoCollide, steelTrestle } from './cooperyoung';
import { bridgeClearRoads, bridgeOver, bridgeSolids, buildBridge } from './bridge';
import { buildBridgeTraffic } from './bridgetraffic';
import { buildVista } from './vista';
import { longHaze } from './farview';
import { makeTreeKit, type Species } from './trees';
import { buildControl, type Control } from './signals';
import { parkAirwaysSigns } from './landmarks';
import { buildMoonStudio } from './moonstudio';
import { buildMinglewood } from './minglewood';
import { mergeStatic } from './geo';
import { buildSouthUptown } from './southuptown';
import { makeKitCity } from './kitcity';
import { makeSiteKits } from './sitekits';
import { loadRegistry, type Registry } from './registry';
import { gameName } from './brands';
import type { InspectSource } from './inspector';
import { lean } from './lean';
import { Tiles, kitMats } from './kit';
import { buildKitBlocks } from './kitblocks';
import { BOUNDS } from './layout';
import { waterShow } from './sunset';
import { roofed, setCurb, setFooting, groundY, nodeDeck, railDeck, railDug, railGround, roadDeck, settle, setupDecks, prepareDecks, surfaceY, dipWalls } from './terrain';
import * as T from './textures';
import type { Assets, Surface } from './assets';
import { OLD_LOOK } from './assets';
import { StreetBatch, FURNITURE, type Furniture } from './streetprops';
import type { Spot, World } from './world';

declare const __BUILD__: string;

export interface RealRoad { k: number; w: number; l: number; a: number; b: number; p: number[]; n?: string; o?: 1; b2?: 1 }
export interface RealBuilding { h: number; p: number[]; r?: 1 | 2 | 3 | 4 | 5; t?: number; n?: string; s?: string; a?: string; b?: string }
export interface RealData {
  credit: string; box: [number, number, number, number]; area: number[]; nodes: number[];
  roads: RealRoad[]; rails: { t: 0 | 1; p: number[]; b?: 1 }[]; buildings: RealBuilding[];
  areas: { t: 'g' | 'p' | 'k' | 'w' | 'c'; p: number[]; n?: string; s?: string }[];
  pois: { x: number; z: number; n: string; s?: string; a?: string; t?: string; l?: string; b?: string; c?: string }[];
  reg?: Registry | null; // what each building is, from OpenStreetMap (registry.ts); loaded alongside
}

// the real Memphis map is the game now; ?classic opens the original made-up map
export const realMode = () => !new URLSearchParams(location.search).has('classic');

export async function loadReal(onProgress?: (f: number) => void): Promise<RealData> {
  const regP = loadRegistry();
  const res = await fetch(`assets/mound/memphis.json?v=${__BUILD__}`);
  if (!res.ok) throw new Error('map ' + res.status);
  const total = Number(res.headers.get('content-length')) || 6e6;
  // read it in pieces so the loading bar moves
  const rd = res.body?.getReader();
  let txt = '';
  if (rd) {
    const dec = new TextDecoder(); let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; got += value.length; txt += dec.decode(value, { stream: true }); onProgress?.(Math.min(1, got / total)); }
    txt += dec.decode();
  } else txt = await res.text();
  const d = JSON.parse(txt) as RealData;
  // stored in tenths of a meter
  const f = (a: number[]) => { for (let i = 0; i < a.length; i++) a[i] /= 10; };
  f(d.nodes);
  for (const r of d.roads) { f(r.p); r.p = densify(r.p, 50); } // no stretch longer than 50 m, so each is built with the chunk it's in
  for (const r of d.rails) f(r.p);
  for (const b of d.buildings) f(b.p);
  for (const a of d.areas) f(a.p);
  for (const p of d.pois) { p.x /= 10; p.z /= 10; }
  d.reg = await regP;
  return d;
}

// long straight pieces get extra points, so every chunk they cross has its own share of them
function densify(p: number[], max: number) {
  const out = [p[0], p[1]];
  for (let i = 2; i < p.length; i += 2) {
    const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], n = Math.ceil(Math.hypot(dx, dz) / max);
    for (let k = 1; k <= n; k++) out.push(p[i - 2] + (dx * k) / n, p[i - 1] + (dz * k) / n);
  }
  return out;
}

// is a spot inside the play area (the box, less the cut-out corners)
export function inPlay(d: RealData, x: number, z: number) {
  const P = d.area; let c = false;
  for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) if ((P[i + 1] > z) !== (P[j + 1] > z) && x < P[j] + ((z - P[j + 1]) * (P[i] - P[j])) / (P[i + 1] - P[j + 1])) c = !c;
  return c;
}

// ---------- a small mesh builder: triangles in world space with a normal we choose (so faces always face out)
class Geo {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = [];
  tri(a: number[], b: number[], c: number[], ua: number[], ub: number[], uc: number[], n: number[], k: THREE.Color) {
    // flip the winding if it doesn't face along n
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * n[0] + cy * n[1] + cz * n[2] < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; }
    for (const [p, u] of [[a, ua], [b, ub], [c, uc]]) { this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.uv.push(u[0], u[1]); this.col.push(k.r, k.g, k.b); }
  }
  quad(a: number[], b: number[], c: number[], d: number[], ua: number[], ub: number[], uc: number[], ud: number[], n: number[], k: THREE.Color = WHITE) {
    this.tri(a, b, c, ua, ub, uc, n, k); this.tri(a, c, d, ua, uc, ud, n, k);
  }
  // a flat quad, world-scaled uvs (one texture repeat every s meters)
  flat(pts: [number, number][], y: number, s: number, k: THREE.Color = WHITE) {
    const P = pts.map(([x, z]) => [x, y, z]), U = pts.map(([x, z]) => [x / s, z / s]);
    for (let i = 1; i + 1 < P.length; i++) this.tri(P[0], P[i], P[i + 1], U[0], U[i], U[i + 1], UP, k);
  }
  // a box sitting on y, turned by yaw, without its bottom (nobody sees under a rooftop unit)
  box(cx: number, y: number, cz: number, w: number, h: number, d: number, yaw: number, k: THREE.Color, bottom = false) {
    const c = Math.cos(yaw), s = Math.sin(yaw), hw = w / 2, hd = d / 2;
    const P = (a: number, b: number, yy: number) => [cx + a * c - b * s, yy, cz + a * s + b * c];
    const cs: [number, number][] = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
    for (let e = 0; e < 4; e++) {
      const [a0, b0] = cs[e], [a1, b1] = cs[(e + 1) % 4], ma = (a0 + a1) / 2, mb = (b0 + b1) / 2, ml = Math.hypot(ma, mb) || 1;
      const n = [(ma * c - mb * s) / ml, 0, (ma * s + mb * c) / ml], len = Math.hypot(a1 - a0, b1 - b0);
      this.quad(P(a0, b0, y), P(a1, b1, y), P(a1, b1, y + h), P(a0, b0, y + h), [0, 0], [len / 2, 0], [len / 2, h / 2], [0, h / 2], n, k);
    }
    this.quad(P(-hw, -hd, y + h), P(hw, -hd, y + h), P(hw, hd, y + h), P(-hw, hd, y + h), [0, 0], [w / 2, 0], [w / 2, d / 2], [0, d / 2], UP, k);
    if (bottom) this.quad(P(-hw, -hd, y), P(hw, -hd, y), P(hw, hd, y), P(-hw, hd, y), [0, 0], [w / 2, 0], [w / 2, d / 2], [0, d / 2], [0, -1, 0], k.clone().multiplyScalar(0.7));
  }
  // an upright cylinder with a lid (water tanks, vent stacks)
  cyl(cx: number, y: number, cz: number, r: number, h: number, seg: number, k: THREE.Color, cone = 0) {
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2, am = (a0 + a1) / 2;
      const p0 = [cx + Math.cos(a0) * r, cz + Math.sin(a0) * r], p1 = [cx + Math.cos(a1) * r, cz + Math.sin(a1) * r];
      this.quad([p0[0], y, p0[1]], [p1[0], y, p1[1]], [p1[0], y + h, p1[1]], [p0[0], y + h, p0[1]], [i / seg, 0], [(i + 1) / seg, 0], [(i + 1) / seg, h / 2], [i / seg, h / 2], [Math.cos(am), 0, Math.sin(am)], k);
      const nl = Math.hypot(cone, r) || 1;
      this.tri([p0[0], y + h, p0[1]], [p1[0], y + h, p1[1]], [cx, y + h + cone, cz], [0, 0], [1, 0], [0.5, 1], [(Math.cos(am) * cone) / nl, r / nl, (Math.sin(am) * cone) / nl], k);
    }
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
const UP = [0, 1, 0];
const WHITE = new THREE.Color(1, 1, 1);
const PYR = new THREE.Color(0.62, 0.66, 0.72);
const col = (h: string) => new THREE.Color(h);

// ---------- facades: a photo wall with windows painted on, tiled across the wall in world meters
// one texture covers COLS x ROWS window bays; every bay is BW meters wide and BH tall. Each facade also gets a
// normal map (recessed windows, raised sills, lintels, trim and belt courses, the photo's own mortar and grain)
// and a roughness map (glass is smooth, so it picks up the sky), so the walls read as having depth in the sun.
interface Facade { map: THREE.Texture; lit: THREE.Texture; nor: THREE.Texture; rough: THREE.Texture; bw: number; bh: number; cols: number; rows: number }
type FacKind = 'brick' | 'stucco' | 'glass' | 'siding';
// ---------- street furniture (the 2027 look), every district its own way (streetprops.ts FURNITURE): trash cans,
// meters, bike racks and benches are soft (a ride knocks them over: streetprops.ts StreetBatch); planters stay solid
// and go in the chunk's prop mesh
const PLANTER = col('#97928a'), PLANTER_RIM = col('#a7a298'), SOIL = col('#3a2c22');
type SpotTest = (x: number, z: number) => boolean;
// a chunk going away: free its own meshes; the street furniture's models are shared (only its copies' buffers go)
function dropMesh(o: THREE.Object3D) {
  const me = o as THREE.Mesh;
  if (o.userData.shared) (o as THREE.InstancedMesh).dispose();
  else if (me.isMesh || (o as THREE.LineSegments).isLineSegments) me.geometry.dispose();
}
type Shrub = { x: number; y: number; z: number; yaw: number; v: number };
function dressStreet(G: Geo, S: StreetBatch, F: Furniture, x: number, z: number, ux: number, uz: number, ox: number, oz: number, yaw: number, n: number, k: number,
  was: SpotTest, free: (x: number, z: number, r: number) => boolean, held: (x: number, z: number, r: number) => void, shrubs: Shrub[]) {
  // along: meters along the street from the lamp; back: meters from the lamp's curb line toward the buildings
  const at = (along: number, back: number): [number, number] => [x + ux * along - ox * back, z + uz * along - oz * back];
  const ok = (p: [number, number], r: number) => S.had(p[0], p[1]) || was(p[0], p[1]) || free(p[0], p[1], r);
  const syaw = Math.atan2(-oz, ox); // turns a model's +x out toward the street (a bench's back, on -x, to the buildings)
  const every = (m: number, r: number) => m > 0 && ((n % m) + m) % m === r; // n runs negative west and north of the origin
  if (F.every || (k <= 3 && n % 2 === 0)) { const p = at(2.4, 0.15); if (ok(p, 0.4)) S.add('can', p[0], p[1], syaw, F.can); }
  if (F.meters && k <= 3) for (const along of [-7, 7]) { const p = at(along, -0.1); if (ok(p, 0.15)) S.add('meter', p[0], p[1], syaw); }
  if (k <= 3 && every(F.racks, 1)) { const p = at(-4.5, 0.4); if (ok(p, 0.9)) S.add('rack', p[0], p[1], syaw); }
  if (k <= 3 && every(F.benches, 2)) { const p = at(5, 0.9); if (ok(p, 1.1)) S.add('bench', p[0], p[1], syaw); }
  // a hydrant at the curb (a ride knocks it off and it gushes: main.ts geysers), produce crates by the shop doors
  if (every(F.hydrants, 0)) { const p = at(1.3, -0.05); if (ok(p, 0.25)) S.add('hydrant', p[0], p[1], syaw); }
  if (k <= 3 && every(F.crates, 4)) { const p = at(3.6, 1.65); if (ok(p, 0.75)) S.add('crate', p[0], p[1], syaw + Math.PI / 2); }
  if (k <= 3 && every(F.planters, 3)) { const p = at(-8.5, 0.5); if (ok(p, 0.8)) {
    // a cast-concrete box with a lip, dark soil, and a real bush in it (trees.ts bakeShrubs: the trees' leaf photos)
    G.box(p[0], 0, p[1], 1.0, 0.5, 1.0, yaw, PLANTER); G.box(p[0], 0.5, p[1], 1.08, 0.07, 1.08, yaw, PLANTER_RIM);
    G.box(p[0], 0.45, p[1], 0.86, 0.1, 0.86, yaw, SOIL);
    shrubs.push({ x: p[0], y: 0.55, z: p[1], yaw: n * 1.7, v: ((n % 7) + 7) % 7 });
    held(p[0], p[1], 0.7);
  } }
}

function facade(base: HTMLImageElement | null, kind: FacKind, seed: number, style = 0): Facade {
  const cols = 4, rows = 4, S = 128;
  const W = cols * S, H = rows * S;
  const R = T.rng(seed);
  const mk = () => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; return [cv, cv.getContext('2d', { willReadFrequently: true })!] as const; };
  const [c, g] = mk(), [l, lg] = mk(), [hc, hg] = mk(), [rc, rg] = mk();
  lg.fillStyle = '#000'; lg.fillRect(0, 0, W, H);
  // roughness: walls rough, glass smooth (green channel is what three reads)
  rg.fillStyle = 'rgb(0,235,0)'; rg.fillRect(0, 0, W, H);
  if (kind === 'glass') { g.fillStyle = style ? '#7a8088' : '#9aa0a8'; g.fillRect(0, 0, W, H); }
  else if (base) { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.drawImage(base, (i * W) / 4, (j * H) / 4, W / 4 + 1, H / 4 + 1); }
  else { g.fillStyle = '#b08070'; g.fillRect(0, 0, W, H); }
  if (kind === 'siding') {
    // clapboards: a shadow line under every board
    g.fillStyle = 'rgba(0,0,0,0.13)'; for (let y = 0; y < H; y += 10) g.fillRect(0, y + 8, W, 2);
    g.fillStyle = 'rgba(255,255,255,0.08)'; for (let y = 0; y < H; y += 10) g.fillRect(0, y, W, 2);
  }
  // the height map starts from the photo's own light and dark (mortar sits back, bricks stand out)
  {
    const d = g.getImageData(0, 0, W, H).data, im = hg.createImageData(W, H), o = im.data;
    const k = kind === 'glass' ? 0 : kind === 'siding' ? 0.18 : 0.32;
    for (let i = 0; i < d.length; i += 4) { const v = 128 + ((d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) - 128) * k; o[i] = o[i + 1] = o[i + 2] = v; o[i + 3] = 255; }
    hg.putImageData(im, 0, 0);
    if (kind === 'siding') { hg.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 0; y < H; y += 10) hg.fillRect(0, y + 8, W, 2); }
  }
  const both = (fill: string, h: number, x: number, y: number, w: number, hh: number) => { g.fillStyle = fill; g.fillRect(x, y, w, hh); hg.fillStyle = `rgb(${h},${h},${h})`; hg.fillRect(x, y, w, hh); };
  const trimC = kind === 'glass' ? '#5a6068' : kind === 'brick' ? (style === 2 ? '#c8bca8' : '#d8d0c0') : kind === 'siding' ? '#f4f0e6' : '#f0ece2';
  const SHUT = ['#2a3a2a', '#1e2a3e', '#4a2a22', '#2a2a2a', '#3a4a5a'];
  const shutC = SHUT[Math.floor(R() * SHUT.length)];
  if (kind === 'glass') {
    // a curtain wall: floor-to-floor glass between spandrel bands and mullions
    for (let j = 0; j < rows; j++) {
      const y0 = j * S;
      both(style ? '#3e444c' : '#5a6068', 175, 0, y0, W, 16);
      const gr = g.createLinearGradient(0, y0 + 16, 0, y0 + S);
      gr.addColorStop(0, style ? '#8aa8c0' : '#a8c8e0'); gr.addColorStop(0.5, '#3a5a7a'); gr.addColorStop(1, '#22384e');
      g.fillStyle = gr; g.fillRect(0, y0 + 16, W, S - 16); hg.fillStyle = 'rgb(70,70,70)'; hg.fillRect(0, y0 + 16, W, S - 16);
      rg.fillStyle = 'rgb(0,30,0)'; rg.fillRect(0, y0 + 16, W, S - 16);
      for (let x = 0; x < W; x += style ? 32 : 64) both(style ? '#3e444c' : '#5a6068', 165, x, y0 + 16, 3, S - 16);
      for (let i = 0; i < cols; i++) {
        // what's behind the glass: ceiling lights, a few blinds pulled
        const x0 = i * S;
        g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(x0, y0 + 18, S, 6);
        if (R() < 0.35) { g.fillStyle = 'rgba(220,220,210,0.35)'; g.fillRect(x0 + 4, y0 + 18, S - 8, 20 + R() * 40); }
        if (OLD_LOOK) { if (R() < 0.45) { lg.fillStyle = R() < 0.6 ? '#fff0c8' : '#d8e8ff'; lg.fillRect(x0 + 3, y0 + 18, S - 6, S - 20); } }
        else if (R() < 0.5) {
          // an office after hours: the ceiling lights bright, falling off toward the floor, some rooms dimmer than
          // others, and the mullions dark against them (a solid lit square read as a white tile from the street)
          const warm = R() < 0.6, k = 0.55 + R() * 0.45, c0 = warm ? [255, 226, 170] : [205, 222, 255];
          const lgr = lg.createLinearGradient(0, y0 + 18, 0, y0 + S);
          lgr.addColorStop(0, `rgb(${c0.map((v) => Math.round(v * k)).join(',')})`); lgr.addColorStop(1, `rgb(${c0.map((v) => Math.round(v * k * 0.35)).join(',')})`);
          lg.fillStyle = lgr; lg.fillRect(x0 + 3, y0 + 18, S - 6, S - 20);
          lg.fillStyle = '#000'; for (let x = x0; x < x0 + S; x += style ? 32 : 64) lg.fillRect(x, y0 + 16, 4, S - 16);
        }
      }
      // a sky reflection sweeping across
      const sh = g.createLinearGradient(0, y0, W, y0 + S); sh.addColorStop(0, 'rgba(255,255,255,0.0)'); sh.addColorStop(0.5, 'rgba(255,255,255,0.12)'); sh.addColorStop(1, 'rgba(255,255,255,0.0)');
      g.fillStyle = sh; g.fillRect(0, y0 + 16, W, S - 16);
    }
  } else {
    // belt courses between the floors on the older brick and stucco blocks
    const belt = kind !== 'siding' && (style === 1 || R() < 0.4);
    if (belt) for (let j = 0; j < rows; j++) both(kind === 'brick' ? '#cfc6b4' : '#e4ddcc', 185, 0, j * S + S - 7, W, 7);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x0 = i * S, y0 = j * S;
      let wx: number, wy: number, ww: number, wh: number;
      if (kind === 'siding') { wx = x0 + 34; wy = y0 + 26; ww = 60; wh = 74; }
      else if (kind === 'brick' && style === 2) { wx = x0 + 18; wy = y0 + 16; ww = 92; wh = 92; } // warehouse: big multi-pane
      else { wx = x0 + 30; wy = y0 + 22; ww = 68; wh = 80; }
      if (kind === 'siding' && (i + j) % 2 === 1) continue; // houses: fewer windows
      const arch = kind === 'brick' && (style === 1 || style === 2) && j < rows - 1;
      // grime streaking down from the sill
      const st = g.createLinearGradient(0, wy + wh + 6, 0, wy + wh + 46); st.addColorStop(0, 'rgba(20,16,12,0.22)'); st.addColorStop(1, 'rgba(20,16,12,0)');
      g.fillStyle = st; g.fillRect(wx + 4, wy + wh + 6, ww - 8, 40);
      // the opening: trim, a deep reveal (it sits back in the wall), the glass, the sill and a lintel or arch
      both(trimC, 190, wx - 5, wy - 5, ww + 10, wh + 10);
      if (arch) { g.fillStyle = trimC; g.beginPath(); g.ellipse(wx + ww / 2, wy, ww / 2 + 5, 22, 0, Math.PI, 0); g.fill(); hg.fillStyle = 'rgb(195,195,195)'; hg.beginPath(); hg.ellipse(wx + ww / 2, wy, ww / 2 + 5, 22, 0, Math.PI, 0); hg.fill(); }
      both('rgba(0,0,0,0)', 60, wx, wy, ww, wh);
      const gr = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
      gr.addColorStop(0, '#9fb8d0'); gr.addColorStop(0.45, '#3a4a60'); gr.addColorStop(1, '#1e2836');
      g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
      if (arch) { g.beginPath(); g.ellipse(wx + ww / 2, wy, ww / 2, 17, 0, Math.PI, 0); g.fill(); hg.fillStyle = 'rgb(60,60,60)'; hg.beginPath(); hg.ellipse(wx + ww / 2, wy, ww / 2, 17, 0, Math.PI, 0); hg.fill(); }
      rg.fillStyle = 'rgb(0,25,0)'; rg.fillRect(wx, wy, ww, wh);
      // at night some windows are lit (and what's in the window shows against the light)
      const on = R() < 0.42;
      if (on) { lg.fillStyle = R() < 0.7 ? '#ffd890' : '#c8e0ff'; lg.fillRect(wx, wy, ww, wh); }
      // inside: blinds, curtains, a pulled shade, or just dark
      const ins = R();
      if (ins < 0.25) { g.fillStyle = 'rgba(230,224,206,0.55)'; lg.fillStyle = 'rgba(0,0,0,0.45)'; for (let y = wy + 2; y < wy + wh * (0.4 + R() * 0.5); y += 4) { g.fillRect(wx + 2, y, ww - 4, 2); if (on) lg.fillRect(wx + 2, y + 2, ww - 4, 1); } }
      else if (ins < 0.45) { const cc = ['rgba(160,40,40,0.6)', 'rgba(230,220,190,0.65)', 'rgba(60,90,140,0.6)', 'rgba(200,170,90,0.6)'][Math.floor(R() * 4)]; g.fillStyle = cc; g.fillRect(wx + 2, wy + 2, ww * 0.26, wh - 4); g.fillRect(wx + ww * 0.74 - 2, wy + 2, ww * 0.26, wh - 4); if (on) { lg.fillStyle = 'rgba(120,40,20,0.6)'; lg.fillRect(wx + 2, wy + 2, ww * 0.26, wh - 4); lg.fillRect(wx + ww * 0.74 - 2, wy + 2, ww * 0.26, wh - 4); } }
      else if (ins < 0.6) { g.fillStyle = 'rgba(226,214,180,0.75)'; g.fillRect(wx + 2, wy + 2, ww - 4, wh * (0.2 + R() * 0.4)); }
      // sash bars (four panes, or many in a warehouse window)
      const bars = kind === 'brick' && style === 2 ? [3, 4] : [1, 1];
      lg.fillStyle = '#000';
      for (let q = 1; q <= bars[0]; q++) { both(trimC, 150, wx + (ww * q) / (bars[0] + 1) - 2, wy, 4, wh); lg.fillRect(wx + (ww * q) / (bars[0] + 1) - 2, wy, 4, wh); }
      for (let q = 1; q <= bars[1]; q++) { both(trimC, 150, wx, wy + (wh * q) / (bars[1] + 1) - 2, ww, 4); lg.fillRect(wx, wy + (wh * q) / (bars[1] + 1) - 2, ww, 4); }
      // a glint
      g.fillStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.moveTo(wx + 4, wy + 2); g.lineTo(wx + ww * 0.45, wy + 2); g.lineTo(wx + 4, wy + wh * 0.55); g.fill();
      // the sill sticks out (it catches light on top, throws a shadow under), the lintel above
      both(kind === 'siding' ? trimC : '#e4dccb', 240, wx - 9, wy + wh + 3, ww + 18, 6);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(wx - 9, wy + wh + 9, ww + 18, 4);
      if (!arch && kind !== 'siding') { both(kind === 'brick' ? '#cbbfa8' : '#e8e2d4', 215, wx - 9, wy - 14, ww + 18, 9); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(wx - 9, wy - 5, ww + 18, 3); }
      // shutters on houses and some stucco
      if (kind === 'siding' || (kind === 'stucco' && style === 1)) for (const sx of [wx - 5 - 18, wx + ww + 5]) { both(shutC, 175, sx, wy - 2, 18, wh + 4); g.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = wy; y < wy + wh; y += 6) g.fillRect(sx + 2, y, 14, 2); }
      // a window AC unit now and then
      if (kind !== 'siding' && R() < 0.12) { both('#c8c8c4', 235, wx + ww * 0.25, wy + wh - 22, ww * 0.5, 22); lg.fillStyle = '#000'; lg.fillRect(wx + ww * 0.25, wy + wh - 22, ww * 0.5, 22); g.fillStyle = 'rgba(0,0,0,0.35)'; for (let x = wx + ww * 0.27; x < wx + ww * 0.73; x += 5) g.fillRect(x, wy + wh - 18, 2, 14); }
    }
    // a little weathering across the whole wall
    for (let k = 0; k < 40; k++) { const x = R() * W, y = R() * H, rr = 10 + R() * 40; const gg = g.createRadialGradient(x, y, 0, x, y, rr); gg.addColorStop(0, `rgba(40,30,20,${0.05 + R() * 0.06})`); gg.addColorStop(1, 'rgba(40,30,20,0)'); g.fillStyle = gg; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  }
  // the normal map from the height map (canvas y runs down, the texture's v runs up)
  const nc = document.createElement('canvas'); nc.width = W; nc.height = H;
  {
    const h = hg.getImageData(0, 0, W, H).data, ng = nc.getContext('2d')!, im = ng.createImageData(W, H), o = im.data;
    const at = (x: number, y: number) => h[(((y + H) % H) * W + ((x + W) % W)) * 4];
    const k = 2.2 / 255 * (kind === 'siding' ? 2.2 : 3.5);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * k, dy = (at(x, y + 1) - at(x, y - 1)) * k;
      let nx = -dx, ny = dy, nz = 1; const L = Math.hypot(nx, ny, nz); nx /= L; ny /= L; nz /= L;
      const i = (y * W + x) * 4; o[i] = (nx * 0.5 + 0.5) * 255; o[i + 1] = (ny * 0.5 + 0.5) * 255; o[i + 2] = (nz * 0.5 + 0.5) * 255; o[i + 3] = 255;
    }
    ng.putImageData(im, 0, 0);
  }
  const tx = (cv: HTMLCanvasElement, srgb: boolean) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const bw = kind === 'siding' ? 3.2 : kind === 'glass' ? 3.6 : kind === 'brick' && style === 2 ? 4.6 : 4, bh = kind === 'siding' ? 3 : kind === 'glass' ? 3.8 : kind === 'brick' && style === 2 ? 4.2 : 3.6;
  return { map: tx(c, true), lit: tx(l, true), nor: tx(nc, false), rough: tx(rc, false), bw, bh, cols, rows };
}

// ---------- storefronts: the ground floor of every building on a commercial street. One atlas of 8 shops
// (4 across, 2 down), each one bay: a sign band, a big display window and a glass door. Our own words only.
export const SHOPS = ['WINGS', 'BARBER', 'TIRES', 'BEAUTY', 'MARKET', 'LAUNDRY', 'BBQ', 'PHONES'];
export const STORE_H = 4.2, STORE_BAY = 6;
function storefronts() {
  const CW = 300, CH = 210, W = CW * 4, H = CH * 2;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  const l = document.createElement('canvas'); l.width = W; l.height = H; const lg = l.getContext('2d')!;
  lg.fillStyle = '#000'; lg.fillRect(0, 0, W, H);
  const BANDS = [['#b8282e', '#fff4d8'], ['#1e2c50', '#f4f0e4'], ['#1a1a1a', '#f8d030'], ['#2f6a4a', '#f4f0e4'], ['#5a1a1a', '#ffd890'], ['#e8e0d0', '#1e2c50'], ['#3a2a20', '#ff8a3a'], ['#2a5a8a', '#ffffff']];
  const PIERS = ['#6a4a3a', '#8a8580', '#3a3a3c', '#9a5a40', '#c8b898', '#4a3a30', '#5a5a5e', '#7a6a5a'];
  SHOPS.forEach((word, k) => {
    const x0 = (k % 4) * CW, y0 = Math.floor(k / 4) * CH, [bg, fg] = BANDS[k];
    g.fillStyle = PIERS[k]; g.fillRect(x0, y0, CW, CH);
    // sign band
    const sb = CH * 0.2; g.fillStyle = bg; g.fillRect(x0 + 6, y0 + 8, CW - 12, sb);
    g.fillStyle = fg; g.font = `bold ${Math.round(sb * 0.72)}px Arial Black, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(word, x0 + CW / 2, y0 + 8 + sb / 2 + 1, CW - 30);
    lg.fillStyle = fg; lg.font = g.font; lg.textAlign = 'center'; lg.textBaseline = 'middle'; lg.fillText(word, x0 + CW / 2, y0 + 8 + sb / 2 + 1, CW - 30);
    // display window and door
    const wy = y0 + sb + 22, wh = CH - sb - 34, door = k % 2 ? 'left' : 'right';
    const dx = door === 'left' ? x0 + 16 : x0 + CW - 16 - 56, wx = door === 'left' ? x0 + 84 : x0 + 16, ww = CW - 16 - 84;
    for (const [rx, rw, rh] of [[wx, ww, wh - 18], [dx, 56, wh]] as const) {
      g.fillStyle = '#1a1a1c'; g.fillRect(rx - 4, wy - 4, rw + 8, rh + 8);
      const gr = g.createLinearGradient(rx, wy, rx + rw, wy + rh); gr.addColorStop(0, '#a8c4dc'); gr.addColorStop(0.35, '#4a5e74'); gr.addColorStop(1, '#1a2430');
      g.fillStyle = gr; g.fillRect(rx, wy, rw, rh);
      lg.fillStyle = '#ffe2a8'; lg.fillRect(rx, wy, rw, rh);
    }
    // shelves and goods behind the glass, a kick plate under it, a door handle
    g.fillStyle = 'rgba(255,255,255,0.12)'; for (let q = 1; q < 3; q++) g.fillRect(wx, wy + (q * (wh - 18)) / 3, ww, 3);
    lg.fillStyle = 'rgba(0,0,0,0.35)'; for (let q = 1; q < 3; q++) lg.fillRect(wx, wy + (q * (wh - 18)) / 3, ww, 3);
    g.fillStyle = PIERS[(k + 3) % 8]; g.fillRect(wx - 4, wy + wh - 14, ww + 8, 18);
    g.fillStyle = '#c8c8c8'; g.fillRect(door === 'left' ? dx + 44 : dx + 6, wy + wh / 2, 5, 18);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.moveTo(wx + 10, wy); g.lineTo(wx + 50, wy); g.lineTo(wx + 10, wy + 60); g.fill();
  });
  const tx = (cv: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  return { map: tx(c), lit: tx(l) };
}

// ---------- the smallest rectangle around a house outline (houses get a box and a gable roof)
function orientedRect(p: number[]) {
  let best = { area: Infinity, cx: 0, cz: 0, w: 0, d: 0, yaw: 0 };
  const n = p.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ang = Math.atan2(p[j * 2 + 1] - p[i * 2 + 1], p[j * 2] - p[i * 2]);
    const c = Math.cos(ang), s = Math.sin(ang);
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let k = 0; k < n; k++) { const x = p[k * 2], z = p[k * 2 + 1]; const a = x * c + z * s, b = -x * s + z * c; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const area = (a1 - a0) * (b1 - b0);
    if (area < best.area) { const am = (a0 + a1) / 2, bm = (b0 + b1) / 2; best = { area, cx: am * c - bm * s, cz: am * s + bm * c, w: a1 - a0, d: b1 - b0, yaw: ang }; }
  }
  return best;
}
const signedArea = (p: number[]) => { let s = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1]; return s / 2; };

const HOUSE_COLORS = ['#f2efe6', '#f2efe6', '#e8dcb0', '#c8d8e0', '#d0dcc0', '#e6d2c0', '#f0e0a0', '#b8c8d8', '#d8c8e0', '#c0d8c8', '#e8e0d0'];
const ROOF_COLORS = ['#4a4a4e', '#3a3a3e', '#5a4a40', '#4a3a34', '#3e4a40', '#5a5a5e', '#6a4034'];
const BRICK_TINTS = ['#ffffff', '#f0e0d8', '#e0d0c8', '#d8c8b8', '#fff0e0'];
const STUCCO_TINTS = ['#f0e8d8', '#e8dcc8', '#d8d0c0', '#f0e0c8', '#e0e4e8'];

// walls get darker toward the ground (splash-back, dirt and the shade of the street), the way old city walls look
function grimy<T extends THREE.MeshStandardMaterial>(m: T): T {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vGrimeY;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGrimeY = (modelMatrix * vec4(transformed, 1.0)).y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGrimeY;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(0.6, 1.0, smoothstep(0.0, 2.2, vGrimeY)) * mix(0.93, 1.0, smoothstep(0.0, 9.0, vGrimeY));');
  };
  m.customProgramCacheKey = () => 'grimy';
  return m;
}

export function buildRealWorld(lowSpec: boolean, A: Assets, D: RealData): World & { stream(x: number, z: number, aloft?: boolean): void; credit: string; control: Control; inspect: InspectSource } {
  // the Pyramid lot's roads stop at the I-40 ramp's walls instead of running in under it (bridge.ts)
  bridgeClearRoads(D);
  // bridges that stop short of what runs under them are carried on, and the ramps down into the dips made decks
  // (terrain.ts), before anything is built from the map's roads
  prepareDecks(D);
  const root = new THREE.Group();
  const C = new Colliders();
  const [bx0, bz0, bx1, bz1] = D.box;
  Object.assign(BOUNDS, { x0: bx0, z0: bz0, x1: bx1, z1: bz1 });
  // each building's footing: the high side of its footprint (corners and middle), so the front on the uphill street is
  // at street level; terrain.ts drops the foot of the walls to the ground on the low side (the bluff's buildings show a
  // tall base toward the river). For a point on it or within 2 m of its walls (awnings, signs, stoops go up with it)
  {
    const FC = 20, fgrid = new Map<number, number[]>(), foot = new Map<number, number>(), REACH = 2;
    D.buildings.forEach((bd, bi) => {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let k = 0; k < bd.p.length; k += 2) { x0 = Math.min(x0, bd.p[k]); x1 = Math.max(x1, bd.p[k]); z0 = Math.min(z0, bd.p[k + 1]); z1 = Math.max(z1, bd.p[k + 1]); }
      for (let a = Math.floor((x0 - REACH) / FC); a <= Math.floor((x1 + REACH) / FC); a++) for (let b = Math.floor((z0 - REACH) / FC); b <= Math.floor((z1 + REACH) / FC); b++) { const k = a * 100003 + b; (fgrid.get(k) ?? fgrid.set(k, []).get(k)!).push(bi); }
    });
    const footOf = (bi: number) => {
      let f = foot.get(bi); if (f !== undefined) return f;
      const p = D.buildings[bi].p; let cx = 0, cz = 0; f = -Infinity;
      for (let k = 0; k < p.length; k += 2) { f = Math.max(f, groundY(p[k], p[k + 1])); cx += p[k]; cz += p[k + 1]; }
      f = Math.max(f, groundY(cx / (p.length / 2), cz / (p.length / 2)));
      foot.set(bi, f); return f;
    };
    // how far (x, z) is outside the footprint (0 inside)
    const outside = (p: number[], x: number, z: number) => {
      let inside = false, d = Infinity; const n = p.length / 2;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const xi = p[i * 2], zi = p[i * 2 + 1], xj = p[j * 2], zj = p[j * 2 + 1];
        if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
        const ex = xj - xi, ez = zj - zi, t = Math.max(0, Math.min(1, ((x - xi) * ex + (z - zi) * ez) / (ex * ex + ez * ez || 1)));
        d = Math.min(d, Math.hypot(xi + ex * t - x, zi + ez * t - z));
      }
      return inside ? 0 : d;
    };
    setFooting((x, z) => {
      let best = -1, bd = REACH;
      for (const bi of fgrid.get(Math.floor(x / FC) * 100003 + Math.floor(z / FC)) ?? []) { const o = outside(D.buildings[bi].p, x, z); if (o < bd || (o === 0 && bd === 0)) { bd = o; best = bi; if (o === 0) break; } }
      return best < 0 ? undefined : footOf(best);
    });
  }

  // ---------- materials (photo textures, world-scaled)
  const photoMaps: { s: Surface; tex: THREE.Texture }[] = [];
  const pbr = (s: Surface, o: THREE.MeshStandardMaterialParameters = {}) => {
    const map = new THREE.Texture(A.surf[s].color); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8; map.needsUpdate = true;
    photoMaps.push({ s, tex: map });
    return new THREE.MeshStandardMaterial({ map, normalMap: A.surf[s].normal, roughnessMap: A.surf[s].rough, roughness: 1, metalness: 0, ...o });
  };
  const M = {
    grass: pbr('grass', { color: '#b8d890' }),
    park: pbr('grass', { color: '#a0d078' }),
    asphalt: pbr('asphalt', { color: '#b0b0b4' }),
    walk: pbr('sidewalk', { color: '#d8d4cc' }),
    lot: pbr('lot', { color: '#c4c4c8' }),
    paved: pbr('asphalt', { color: '#e0e0e4' }),
    dirt: pbr('dirt', { color: '#e0d0b8' }),
    gravel: pbr('gravel', { color: '#c8c0b4' }),
    roof: pbr('roof', { vertexColors: true }),
    flatRoof: pbr('asphalt', { color: '#8c8c92' }),
    parapet: new THREE.MeshStandardMaterial({ color: '#a8a098', vertexColors: true, roughness: 0.9 }),
    clutter: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.15 }),
    water: new THREE.MeshStandardMaterial({ color: '#3a6a80', roughness: 0.1, metalness: 0.35 }),
    paintW: new THREE.MeshStandardMaterial({ color: '#e8e6de', roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    paintY: new THREE.MeshStandardMaterial({ color: '#e0b020', roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    // pulled toward the camera like the paint: the trolley tracks lie a couple of centimeters over the asphalt, and with
    // the asphalt pulled forward and the rails not, the road won the depth test past a block or so and the tracks only
    // showed up as you drove up to them
    rail: new THREE.MeshStandardMaterial({ map: T.railTex(), roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
    trunk: new THREE.MeshStandardMaterial({ color: '#5a4030', roughness: 1 }),
    leaf: new THREE.MeshStandardMaterial({ color: '#5a8a3a', roughness: 0.9, flatShading: true }),
    leaf2: new THREE.MeshStandardMaterial({ color: '#4a7a34', roughness: 0.9, flatShading: true }),
  };
  // the 2027 look: the river and the lakes mirror the sunset and the moon (sunset.ts)
  if (!OLD_LOOK) waterShow(M.water);
  M.asphalt.polygonOffset = true; M.asphalt.polygonOffsetFactor = -1; M.asphalt.polygonOffsetUnits = -1;
  const FAC = {
    brick: facade(A.surf.brick.color, 'brick', 11), brick2: facade(A.surf.brick.color, 'brick', 12),
    stucco: facade(A.surf.stucco.color, 'stucco', 13), glass: facade(null, 'glass', 14), siding: facade(A.surf.siding.color, 'siding', 15),
    // more styles: arched brick with belt courses, an old brick warehouse with big many-paned windows, shuttered stucco, a darker tinted tower
    brickArch: facade(A.surf.brick.color, 'brick', 16, 1), warehouse: facade(A.surf.brick.color, 'brick', 17, 2),
    stucco2: facade(A.surf.stucco.color, 'stucco', 18, 1), glass2: facade(null, 'glass', 19, 1),
  };
  // ---------- night lights: sodium street lamps with warm pools on the road (the pools fade in at dusk)
  const poolTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); if (OLD_LOOK) { gr.addColorStop(0, 'rgba(255,190,110,1)'); gr.addColorStop(0.45, 'rgba(255,160,80,0.45)'); gr.addColorStop(1, 'rgba(255,140,60,0)'); }
    // 2027: MLGW has swapped the city's ~77,000 streetlights to white LEDs: a whiter, tighter pool than the old sodium orange
    else { gr.addColorStop(0, 'rgba(255,246,228,1)'); gr.addColorStop(0.3, 'rgba(255,238,212,0.5)'); gr.addColorStop(0.7, 'rgba(250,228,200,0.1)'); gr.addColorStop(1, 'rgba(250,225,195,0)'); }
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const lampPoolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: true });
  const lampHeadMat = new THREE.MeshStandardMaterial({ color: '#d8d0b8', emissive: OLD_LOOK ? '#ffb060' : '#fff0dc', emissiveIntensity: 0, roughness: 0.4 });
  const lampPoleMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.4 });
  const lampHeld = new Set<string>(); // lamp colliders already added (chunks come and go)
  const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.1 });
  const wireMat = new THREE.LineBasicMaterial({ color: '#1e1e22' });
  const ST = storefronts();
  // street wear on the asphalt: manhole covers, storm drain grates, oil stains and patched cuts (one atlas, 4 across)
  const decalMat = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d')!;
    const R = T.rng(77);
    // manhole: an iron disc with a raised grid and a rim
    g.save(); g.translate(64, 64);
    g.fillStyle = '#2a2826'; g.beginPath(); g.arc(0, 0, 60, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#4a4642'; g.beginPath(); g.arc(0, 0, 52, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#2e2c2a'; g.lineWidth = 3; for (let k = -44; k <= 44; k += 11) { g.beginPath(); g.moveTo(k, -Math.sqrt(52 * 52 - k * k)); g.lineTo(k, Math.sqrt(52 * 52 - k * k)); g.stroke(); g.beginPath(); g.moveTo(-Math.sqrt(52 * 52 - k * k), k); g.lineTo(Math.sqrt(52 * 52 - k * k), k); g.stroke(); }
    g.fillStyle = '#3a3734'; g.beginPath(); g.arc(0, 0, 16, 0, Math.PI * 2); g.fill(); g.fillStyle = '#5a5650'; g.font = 'bold 11px Arial'; g.textAlign = 'center'; g.fillText('MLGW', 0, 4);
    g.restore();
    // storm drain: a steel grate in a concrete frame
    g.fillStyle = '#8a8680'; g.fillRect(132, 30, 120, 68); g.fillStyle = '#1a1816'; g.fillRect(140, 38, 104, 52);
    g.fillStyle = '#4a4744'; for (let x = 144; x < 244; x += 9) g.fillRect(x, 38, 4, 52); g.fillRect(140, 60, 104, 4);
    // oil stain: a soft dark blob with a darker core
    for (let k = 0; k < 7; k++) { const x = 320 + (R() - 0.5) * 40, y = 64 + (R() - 0.5) * 40, r = 20 + R() * 26; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(14,12,10,0.38)'); gr.addColorStop(1, 'rgba(14,12,10,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    // a patched trench: darker fresh asphalt, sealed edges, a crack
    g.fillStyle = 'rgba(28,28,30,0.55)'; g.fillRect(392, 18, 112, 92); g.strokeStyle = 'rgba(12,12,14,0.7)'; g.lineWidth = 3; g.strokeRect(392, 18, 112, 92);
    g.lineWidth = 1.5; g.beginPath(); g.moveTo(400, 40); g.lineTo(430, 56); g.lineTo(452, 50); g.lineTo(490, 80); g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.7, metalness: 0.15, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  })();
  const storeMat = grimy(new THREE.MeshStandardMaterial({ map: ST.map, emissive: '#ffffff', emissiveMap: ST.lit, emissiveIntensity: 0.08, roughness: 0.55, metalness: 0.1 }));
  const AWN = ['#b8282e', '#1e2c50', '#2f6a4a', '#1a1a1a', '#c86a1a', '#5a1a1a'].map(col);
  // commercial streets (primary, secondary, tertiary and the pedestrian ones), in a 50 m grid for the storefront test
  const shopGrid = new Map<number, number[][]>();
  for (const r of D.roads) {
    if (!(r.k <= 3 || r.k === 6)) continue;
    for (let k = 0; k + 3 < r.p.length; k += 2) {
      const sg = [r.p[k], r.p[k + 1], r.p[k + 2], r.p[k + 3], r.w / 2];
      const gx0 = Math.floor(Math.min(sg[0], sg[2]) / 50) - 1, gx1 = Math.floor(Math.max(sg[0], sg[2]) / 50) + 1, gz0 = Math.floor(Math.min(sg[1], sg[3]) / 50) - 1, gz1 = Math.floor(Math.max(sg[1], sg[3]) / 50) + 1;
      for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) { const key2 = gx * 100003 + gz; (shopGrid.get(key2) ?? shopGrid.set(key2, []).get(key2)!).push(sg); }
    }
  }
  // every paved street (and the pad at every junction), in a 50 m grid: lamps, poles and sidewalk things never stand
  // in the roadway, and people on the sidewalks stand up on the curb
  const paveGrid = new Map<number, number[][]>(), SW_ = 2.6;
  const pave = (ax: number, az: number, ex: number, ez: number, h: number, walk = 0) => {
    const sg = [ax, az, ex, ez, h, walk];
    for (let gx = Math.floor((Math.min(ax, ex) - h) / 50); gx <= Math.floor((Math.max(ax, ex) + h) / 50); gx++) for (let gz = Math.floor((Math.min(az, ez) - h) / 50); gz <= Math.floor((Math.max(az, ez) + h) / 50); gz++) { const k2 = gx * 100003 + gz; (paveGrid.get(k2) ?? paveGrid.set(k2, []).get(k2)!).push(sg); }
  };
  for (const r of D.roads) if (!r.b2) for (let k = 0; k + 3 < r.p.length; k += 2) pave(r.p[k], r.p[k + 1], r.p[k + 2], r.p[k + 3], r.w / 2, r.k <= 4 ? 1 : 0);
  // how far a spot is past the nearest paved street's edge (negative: out in the roadway)
  const paveGap = (x: number, z: number) => {
    let d = Infinity;
    for (const [ax, az, ex, ez, h] of paveGrid.get(Math.floor(x / 50) * 100003 + Math.floor(z / 50)) ?? []) {
      const dx = ex - ax, dz = ez - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t) - h);
    }
    return d;
  };
  // up on the curb: someone standing on a sidewalk (just past the edge of a city street) is 14 cm up
  setCurb((x, z) => {
    let d = Infinity, w = 0;
    for (const [ax, az, ex, ez, h, wk] of paveGrid.get(Math.floor(x / 50) * 100003 + Math.floor(z / 50)) ?? []) {
      const dx = ex - ax, dz = ez - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      const e = Math.hypot(x - ax - dx * t, z - az - dz * t) - h;
      if (e < d) { d = e; w = wk; }
    }
    return w && d >= 0 && d <= SW_ ? 0.14 : 0;
  });
  // how far the outside of a wall is from the nearest commercial street's curb
  const curbGap = (x: number, z: number) => {
    let d = Infinity;
    for (const [ax, az, ex, ez, h] of shopGrid.get(Math.floor(x / 50) * 100003 + Math.floor(z / 50)) ?? []) {
      const dx = ex - ax, dz = ez - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t) - h);
    }
    return d;
  };
  const NOT_SHOPS = /school|church|hospital|academy|elementary|university|college|library|station|museum|temple|ministr|cathedral|chapel|clinic|center|stadium|arena|forum|hall|apartments|tower/i;
  const wallMat = Object.fromEntries(Object.entries(FAC).map(([k, f]) => [k, grimy(new THREE.MeshStandardMaterial({ map: f.map, normalMap: f.nor, normalScale: new THREE.Vector2(1, 1), roughnessMap: f.rough, emissive: '#ffffff', emissiveMap: f.lit, emissiveIntensity: 0, vertexColors: true, roughness: 1, metalness: k.startsWith('glass') ? 0.2 : 0 }))])) as Record<keyof typeof FAC, THREE.MeshStandardMaterial>;

  // ---------- the street graph: how wide the widest road at each junction is, and how many roads meet there
  const nN = D.nodes.length / 2;
  const deg = new Uint8Array(nN), maxW = new Float32Array(nN);
  for (const r of D.roads) for (const n of [r.a, r.b]) { deg[n]++; maxW[n] = Math.max(maxW[n], r.w); }
  const SW = 2.6; // sidewalk width
  for (let n = 0; n < nN; n++) if (deg[n] >= 3) pave(D.nodes[n * 2], D.nodes[n * 2 + 1], D.nodes[n * 2], D.nodes[n * 2 + 1], maxW[n] / 2 + SW * 0.9); // the junction pads

  // ---------- chunks
  const CH = 200;
  const key = (i: number, j: number) => i * 10000 + j;
  const cx = (x: number) => Math.floor(x / CH);
  type Bucket = { roads: number[]; bld: number[]; nodes: number[]; rails: number[] };
  const buckets = new Map<number, Bucket>();
  const bucket = (x: number, z: number) => { const k = key(cx(x), cx(z)); let b = buckets.get(k); if (!b) { b = { roads: [], bld: [], nodes: [], rails: [] }; buckets.set(k, b); } return b; };
  // every stretch of a road goes in the chunk its middle is in (every one of them: keeping just the first stretch per
  // chunk left the rest of a winding street unpaved, grass between its sidewalks)
  D.roads.forEach((r, i) => {
    for (let k = 0; k + 3 < r.p.length; k += 2) bucket((r.p[k] + r.p[k + 2]) / 2, (r.p[k + 1] + r.p[k + 3]) / 2).roads.push(i * 100000 + k);
  });
  for (let n = 0; n < nN; n++) if (deg[n] >= 3) bucket(D.nodes[n * 2], D.nodes[n * 2 + 1]).nodes.push(n);
  D.buildings.forEach((b, i) => {
    let x = 0, z = 0; for (let k = 0; k < b.p.length; k += 2) { x += b.p[k]; z += b.p[k + 1]; }
    const n = b.p.length / 2; bucket(x / n, z / n).bld.push(i);
  });
  D.rails.forEach((r, i) => { for (let k = 0; k + 3 < r.p.length; k += 2) bucket((r.p[k] + r.p[k + 2]) / 2, (r.p[k + 1] + r.p[k + 3]) / 2).rails.push(i * 100000 + k); });

  // collision for every building, once
  // (not the skywalk the map drew as a building standing in B.B. King)
  // nor the Forum's and Handy Park's own map outlines: those places are rebuilt by hand with colliders that match
  // what you see (the real arena outline left an invisible wall around the drum; the stage's kept you off the deck)
  const noCollide = new Set([...mlgwIds(D), ...hundredMainIds(D), ...peabodyNoCollide(D), ...forumIds(D), ...handyParkIds(D), ...zooIds(D), ...overtonShellIds(D), ...overtonParkIds(D), ...cooperYoungNoCollide(D), ...kingCottonIds(D), ...crosstownIds(D)]);
  const footPolys = new Map<number, Poly>();
  // (a pyramid or a stepped crown's point is no roof to stand on: r 4 and 5)
  D.buildings.forEach((b, i) => { if (!noCollide.has(i)) footPolys.set(i, C.addPoly(b.p, b.h, b.r !== 4 && b.r !== 5)); });
  // the bridges' decks, carried across from end to end over the real ground (terrain.ts)
  setupDecks(D);
  // Tobey Skate Park's bowls are below grade: the pit under its concrete, dug before the ground is drawn
  tobeyDig(D);
  // Al Town's old slab is level with Roland St: the lot under it leveled to match
  alTownPad(D);
  // Fourth Bluff Park's top is level out to the fence on the bluff edge (fourthbluff.ts)
  fourthBluffPad(D);
  // is this spot near an underpass dig (on one of terrain.ts's fine tiles)
  const digNear = (x: number, z: number) => Math.abs(railDug(x, z)) > 0.05 || Math.abs(railDug(x + 6, z)) > 0.05 || Math.abs(railDug(x - 6, z)) > 0.05 || Math.abs(railDug(x, z + 6)) > 0.05 || Math.abs(railDug(x, z - 6)) > 0.05;
  const wallsIn = new Map<number, number[][]>();
  for (const w of dipWalls) { const k2 = key(cx((w[0] + w[2]) / 2), cx((w[1] + w[3]) / 2)); (wallsIn.get(k2) ?? wallsIn.set(k2, []).get(k2)!).push(w); }
  // solid where nothing passes over them (not under a deck, whose road runs across): nobody drives or walks off the
  // top into the cut, or up its face out of it
  for (const w of dipWalls) if (!w[10]) {
    const [ax, az, ex, ez, , , , , nx, nz] = w;
    C.addPoly([ax, az, ex, ez, ex - nx * 0.35, ez - nz * 0.35, ax - nx * 0.35, az - nz * 0.35], 10);
  }
  // Beale, the Main Street Mall and South Main dressed as they really look (storefronts, signs, arches, lamp posts)
  let control!: Control;
  const downtown = buildDowntown(D, C, lowSpec, new Set([...courtSquareIds(D), ...ballparkIds(D), ...sterickIds(D), ...commerceIds(D), ...kingCottonIds(D), ...lincolnIds(D), ...horizonIds(D), ...mlgwIds(D), ...hundredMainIds(D), ...peabodyIds(D), ...handyParkIds(D), ...forumIds(D), ...pyramidIds(D), ...civilRightsIds(D)]));
  root.add(downtown.root);
  // Tiger Lane and the stadium at the Fairgrounds (Liberty Park): the lawn mall, flags, lamps, parking rows, the monument
  const fairgrounds = buildFairgrounds(D, C, lowSpec);
  root.add(fairgrounds.root);
  // Moon Studio (Sun Studio in the game), Union at Marshall: a hand-built landmark that replaces its OSM block
  const moon = buildMoonStudio(D, C, lowSpec);
  root.add(moon.root);
  // Minglewood Hall on Madison at Willett (Midtown): the music hall, its billboards and marquees, the lot's guitar and arch
  const mingle = buildMinglewood(D, C, lowSpec);
  root.add(mingle.root);
  // Orange Mound's landmarks from Jack's photos: the welcome sign, Melrose stadium, the community center, the Park Ave houses
  const mound = buildOrangeMound(D, C, lowSpec, A);
  root.add(mound.root);
  // Tobey Skate Park on Avery: bowls, the street section, the steel wave (its surfaces are built at their own heights)
  const tobey = buildTobey(D, C, lowSpec, A);
  if (tobey) { root.add(tobey.root); settle(tobey.root); }
  // the Mud Island Amphitheater on the harbor: the fan of seats, the control tower, the stage house, the light towers
  const amph = buildMudAmph(D, C, lowSpec, A);
  root.add(amph.root);
  // Al Town DIY Skatepark on Roland St: the old slab, its hand-poured ramps and rails, graffiti walls, the house across the street
  const alTown = buildAlTown(D, C, lowSpec, A);
  if (alTown) root.add(alTown.root);
  // Court Square downtown, from Jack's aerials: the towers around the square, the square itself
  const court = buildCourtSquare(D, C, lowSpec, A, new Set([...downtown.dressed, ...lincolnIds(D)]));
  root.add(court.root);
  // the Redbirds' ballpark (Union, Madison, B.B. King, Fourth) and the YMCA next door, from Jack's shots
  const ballpark = buildBallpark(D, C, lowSpec);
  root.add(ballpark.root);
  // across Madison: the Sterick's base, the music college, the phone company's mast, the hotel, the Commonwealth
  const sterick = buildSterick(D, C, lowSpec);
  root.add(sterick.root);
  // One Commerce Square on Main at Monroe: the tower, the bank hall with the copper roof, the garage
  const commerce = buildCommerceSquare(D, C, lowSpec);
  root.add(commerce.root);
  // 100 North Main, the tallest in the city: the ribbed white tower, the saucer drum and blue crown, the garage podium
  // (empty now: busted windows, dark at night); at its own heights, not settled
  const hundred = buildHundredMain(D, C, lowSpec);
  root.add(hundred.root);
  // KING COTTON TOWER at Front and Jefferson: the stepped granite tower, its crown and spire, the arcade, the lot
  const kingCotton = buildKingCotton(D, C, lowSpec);
  root.add(kingCotton.root);
  // the Lincoln American Tower on Court Square: the white terra-cotta block, the copper mansard, the shaft and its
  // pyramid; CA2's glass next door; the Court Square trolley station
  const lincoln = buildLincolnAmerican(D, C, lowSpec);
  root.add(lincoln.root);
  // FIRST HYDRATION TOWER (the First Horizon tower) on Madison at B.B. King: the banded slab, the white fins, the lit sign
  // box, the banking pavilion behind it
  const horizon = buildFirstHorizon(D, C, lowSpec);
  root.add(horizon.root);
  // Crosstown Concourse in Midtown: the old Sears building, its tower on Cleveland, the garage, the plaza and its signs
  const cross = buildCrosstown(D, C, lowSpec);
  root.add(cross.root);
  // the utility headquarters on Main between Beale and Linden: the white-pier box, its lawns, the MLK Reflection Park
  // with the Mountaintop sculpture, the Elvis statue on Beale (mlgw.ts)
  const mlgw = buildMlgw(D, C, lowSpec, M.grass);
  root.add(mlgw.root);
  // the grand hotel (THE MALLARD), the office block with the rotunda and its skywalks, from Jack's shots
  const peabody = buildPeabody(D, C, lowSpec);
  root.add(peabody.root);
  // Handy Park on Beale: the concert stage, the lawn, W. C. Handy's statue, the plaza
  const handy = buildHandyPark(D, C, lowSpec);
  root.add(handy.root);
  // Fourth Bluff Park on Front between Court and Jefferson: the walks and plaza, the café chairs, lamps, benches, oaks,
  // the FOURTH BLUFF sign, the cannon, the fence on the bluff edge, the footbridge over Court (at its own heights)
  const bluff = buildFourthBluff(D, C, lowSpec);
  root.add(bluff.root, bluff.bridge);
  // the arena on Beale's south side: the drum and dome, the glass entrance, the plaza, the museum, the Linden garage
  const forum = buildForum(D, C, lowSpec);
  root.add(forum.root);
  // the Pyramid on the river: the glass, the lattice apex and lookout, the podium and buttresses, the lodge entrance
  const pyramid = buildPyramid(D, C, lowSpec);
  root.add(pyramid.root);
  // the National Civil Rights Museum at the Lorraine Motel on Mulberry: the motel, the museum, the courtyard and the sign
  const civil = buildCivilRights(D, C, lowSpec);
  root.add(civil.root);
  // the Overton Park Shell (arches, wings, stage, lawn bowl, bars and trucks, the car-frame arch) and the park's gates
  const overton = buildOvertonShell(D, C, lowSpec);
  root.add(overton.root);
  // the Memphis Zoo's Egyptian gate in Overton Park: the pylons, the gatehouse, the animal plaza, the obelisk courtyard
  const zoo = buildMemphisZoo(D, C, lowSpec);
  root.add(zoo.root);
  // Overton Park's grounds: the Old Forest's canopy and trails, the Greensward and Overton Bark, Overton Park 9 (after
  // the Shell and the zoo, so their colliders keep the trees off them)
  const oPark = buildOvertonPark(D, C, lowSpec);
  root.add(oPark.root);
  // Cooper & Young: the rainbow crosswalks, the gazebo plaza, the four corners; and the Cooper-Young Trestle up the
  // street, steel over the dug street at the rails' own heights (not settled)
  const cy = buildCooperYoung(D, C, lowSpec);
  root.add(cy.root, cy.trestle);
  // the I-40 bridge to Arkansas beside the Pyramid: the M arches, the deck, the piers, the barricades at the end, the lights
  // (it sits at its own real heights, so it is not settled)
  const bridge = buildBridge(lowSpec);
  bridgeSolids(C); // its ramp walls and piers are solid to whatever is down on the street
  root.add(bridge.root);
  // the ones you steer by downtown (the Pyramid, the bridge, 100 North Main, KING COTTON TOWER over Front): they show
  // through the haze from Riverside, Front and the grid (farview.ts)
  longHaze(pyramid.root, bridge.root, hundred.root, kingCotton.root);
  // its traffic: 18-wheelers, box trucks, vans and cars looping both ways (main.ts drives them), and the cones
  const bridgeTraffic = buildBridgeTraffic(lowSpec);
  root.add(bridgeTraffic.root);
  // the hand-built places sit on the real ground (pieces they add later are settled as the chunks stream)
  // Uptown / The Pinch and South Memphis: the landmark signs on the first two routes through the fill
  const southUptown = buildSouthUptown(D, C);
  root.add(southUptown.root);
  // the surveyed ordinary blocks, rebuilt from the exterior kit (kit.ts, kitblocks.ts) on their real footprints: Dallas
  // St in Orange Mound, Cooper & Young, South Main at G.E. Patterson. Hero landmarks and dressed facades are left alone.
  const kitBlocks = buildKitBlocks(D, C, lowSpec, A, new Set([...moon.replaced, ...mingle.replaced, ...mound.skip, ...amph.skip, ...(alTown?.skip ?? []), ...court.skip, ...ballpark.skip, ...sterick.skip, ...commerce.skip, ...kingCotton.skip, ...lincoln.skip, ...horizon.skip, ...cross.skip, ...mlgw.skip, ...hundred.skip, ...peabody.skip, ...handy.skip, ...forum.skip, ...pyramid.skip, ...civil.skip, ...overton.skip, ...zoo.skip, ...oPark.skip, ...cy.skip, ...downtown.dressed, ...noCollide]));
  root.add(kitBlocks.root);
  // the rest of the city's ordinary houses and shops from the same kit, by district and area (kitcity.ts); only the
  // chunks around the player get them, the rest keep the plain boxes
  const kitTaken = new Set([...moon.replaced, ...mingle.replaced, ...mound.skip, ...amph.skip, ...(alTown?.skip ?? []), ...court.skip, ...ballpark.skip, ...sterick.skip, ...commerce.skip, ...kingCotton.skip, ...lincoln.skip, ...horizon.skip, ...cross.skip, ...mlgw.skip, ...hundred.skip, ...peabody.skip, ...handy.skip, ...forum.skip, ...pyramid.skip, ...civil.skip, ...overton.skip, ...zoo.skip, ...oPark.skip, ...cy.skip, ...noCollide, ...kitBlocks.skip]);
  const kitCity = makeKitCity(D, lowSpec, A, REAL_ZONES, (bi) => kitTaken.has(bi), downtown.dressed, (x, z, r) => C.free(x - r, z - r, x + r, z + r));
  root.userData.kitCity = kitCity.stats;
  // the second layer: what each building is for (the OSM registry) picks a site kit that dresses its lot (sitekits.ts)
  const sites = makeSiteKits(D, D.reg ?? null, { C, skip: (bi) => kitTaken.has(bi) || downtown.dressed.has(bi), districtAt: (x, z) => kitCity.areaAt(x, z).district, signs: kitMats(A).signs, lowSpec, CH });
  root.userData.siteKits = sites.stats;
  for (const bi of sites.canopies) { const q = footPolys.get(bi); if (q) { C.removePoly(q); footPolys.delete(bi); } } // you drive under a canopy
  // houses and garages are drawn as the box around their outline (the kit house, or the plain one far off), so that
  // box is what's solid: the map's outline left you walking into the corners of some houses and bumping invisible
  // walls beside others
  let reshaped = 0;
  for (const [bi, q] of footPolys) {
    const bd = D.buildings[bi];
    if ((bd.r !== 1 && bd.r !== 2) || kitTaken.has(bi) || downtown.dressed.has(bi)) continue;
    const o = orientedRect(bd.p), c = Math.cos(o.yaw), sn = Math.sin(o.yaw), hw = o.w / 2, hd = o.d / 2;
    C.removePoly(q);
    footPolys.set(bi, C.addPoly([[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].flatMap(([a, b]) => [o.cx + a * c - b * sn, o.cz + a * sn + b * c]), q.h));
    reshaped++;
  }
  root.userData.reshaped = reshaped;
  C.polys = C.polys.filter((p) => !(p as Poly & { dead?: boolean }).dead);
  // the view off the bridge: the skyline and the ground past the streamed city, and the Arkansas side
  const kit = makeTreeKit(lowSpec); // one leaf atlas for the whole map: the city's trees and the far bank's woods
  const vista = buildVista(D.buildings, new Set([...mound.skip, ...amph.skip, ...(alTown?.skip ?? []), ...court.skip, ...ballpark.skip, ...sterick.skip, ...commerce.skip, ...kingCotton.skip, ...lincoln.skip, ...horizon.skip, ...cross.skip, ...mlgw.skip, ...hundred.skip, ...peabody.skip, ...handy.skip, ...forum.skip, ...pyramid.skip, ...civil.skip, ...overton.skip, ...zoo.skip, ...oPark.skip, ...cy.skip]), lowSpec, kit);
  root.add(vista.root);
  // the buildings a builder redrew with colliders of its own (shaped like what it drew): drop the map outline's, which
  // didn't match (an Orange Mound house is a box with an open porch, not its whole lot-shaped outline)
  for (const bi of mound.solid) { const q = footPolys.get(bi); if (q) C.removePoly(q); }
  for (const bi of [...lincoln.solid, ...sterick.solid]) { const q = footPolys.get(bi); if (q) C.removePoly(q); }
  for (const bi of lincoln.skip) { const q = footPolys.get(bi); if (q && !lincoln.solid.has(bi)) q.h = D.buildings[bi].h; } // the CA2 building's height, set by its builder after the outlines went in
  for (const bi of amph.skip) { const q = footPolys.get(bi); if (q) C.removePoly(q); } // the little outlines under the seats
  const placed = [downtown.root, fairgrounds.root, moon.root, mingle.root, mound.root, southUptown.root, kitBlocks.root, ballpark.root, sterick.root, commerce.root, kingCotton.root, lincoln.root, horizon.root, cross.root, mlgw.root, peabody.root, handy.root, bluff.root, forum.root, pyramid.root, civil.root, amph.root, zoo.root, overton.root, oPark.root, cy.root];
  for (const r of placed) settle(r);
  // the hand-built places, baked to one draw per look per patch of ground (geo.ts mergeStatic); Orange Mound
  // (update() moves things) and the Pyramid (its own fog distance) stay as built
  const draws: Record<string, [number, number]> = {};
  for (const [nm, r] of [['downtown', downtown.root], ['fairgrounds', fairgrounds.root], ['moon', moon.root], ['mingle', mingle.root], ['southUptown', southUptown.root], ['ballpark', ballpark.root], ['sterick', sterick.root], ['commerce', commerce.root], ['lincoln', lincoln.root], ['horizon', horizon.root], ['cross', cross.root], ['mlgw', mlgw.root], ['peabody', peabody.root], ['handy', handy.root], ['bluff', bluff.root], ['forum', forum.root], ['civil', civil.root], ['zoo', zoo.root], ['overton', overton.root], ['cy', cy.root]] as const) { const q = mergeStatic(r, 160, nm === 'downtown' ? downtown.glows : nm === 'moon' ? moon.glows : nm === 'mingle' ? mingle.glows : nm === 'cy' ? cy.glows : undefined); draws[nm] = [q.before, q.after]; }
  root.userData.mergedDraws = draws;
  // One Commerce Square is on the skyline from the river and the bridge: the long view like the Pyramid (after the merge,
  // so the merged materials carry it)
  longHaze(commerce.root, lincoln.root, horizon.root);

  // ---------- the parts that stay: water (flat, at its own level), and the parks and lots, which are cut up by chunk
  // so they can lie on the ground's hills without the whole city's worth of them being built at once
  const areaTris = new Map<number, { t: string; p: number[] }[]>();
  {
    const wG = new Geo();
    for (const a of D.areas) {
      const pts: THREE.Vector2[] = []; for (let k = 0; k < a.p.length; k += 2) pts.push(new THREE.Vector2(a.p[k], a.p[k + 1]));
      let tris: number[][];
      try { tris = THREE.ShapeUtils.triangulateShape(pts, []); } catch { continue; }
      if (a.t === 'w') {
        if (a.n === 'Court Square Fountain') continue; // courtsquare.ts models this one, with its water inside the basin
        if (zooWater(a.p)) continue; // and memphiszoo.ts the reflecting pool in the zoo's courtyard
        // the water's top: the lowest the surface gets anywhere in it (the river's level, the lake's level)
        let lv = Infinity;
        for (const pt of pts) lv = Math.min(lv, surfaceY(pt.x, pt.y));
        for (const [i, j, k] of tris) lv = Math.min(lv, surfaceY((pts[i].x + pts[j].x + pts[k].x) / 3, (pts[i].y + pts[j].y + pts[k].y) / 3));
        const y = lv + 0.012;
        for (const [i, j, k] of tris) wG.tri([pts[i].x, y, pts[i].y], [pts[j].x, y, pts[j].y], [pts[k].x, y, pts[k].y], [pts[i].x / 5, pts[i].y / 5], [pts[j].x / 5, pts[j].y / 5], [pts[k].x / 5, pts[k].y / 5], UP, WHITE);
        continue;
      }
      for (const [i, j, k] of tris) {
        const tp = [pts[i].x, pts[i].y, pts[j].x, pts[j].y, pts[k].x, pts[k].y];
        const i0 = cx(Math.min(tp[0], tp[2], tp[4])), i1 = cx(Math.max(tp[0], tp[2], tp[4])), j0 = cx(Math.min(tp[1], tp[3], tp[5])), j1 = cx(Math.max(tp[1], tp[3], tp[5]));
        for (let a2 = i0; a2 <= i1; a2++) for (let b2 = j0; b2 <= j1; b2++) { const kk = key(a2, b2); (areaTris.get(kk) ?? areaTris.set(kk, []).get(kk)!).push({ t: a.t, p: tp }); }
      }
    }
    if (!wG.empty) { const wm = wG.build(M.water); wm.userData.abs = true; root.add(wm); }
    // the Mississippi: everything west of the riverbank polygon edge is water anyway; a big sheet under the city, at the river's level
    let lv = Infinity; for (let z = bz0; z <= bz1; z += 200) lv = Math.min(lv, surfaceY(bx0 + 60, z));
    const river = new Geo(); river.flat([[bx0 - 3000, bz0 - 3000], [bx0 - 3000, bz1 + 3000], [bx0 + 300, bz1 + 3000], [bx0 + 300, bz0 - 3000]], (Number.isFinite(lv) ? lv : 0) - 0.6, 20);
    const rm = river.build(M.water); rm.userData.abs = true; root.add(rm);
    const signs = parkAirwaysSigns(C); root.add(signs); settle(signs); // honorary 8Ball Boulevard and MJG Avenue signs
    control = buildControl(D, C, lowSpec); root.add(control.root); settle(control.root); // traffic lights and street signs from OSM
  }

  // ---------- building one chunk
  const chunks = new Map<number, { g: THREE.Group; i: number; j: number; near: boolean; parts: THREE.Mesh[] }>();
  const offsetLine = (p: number[], off: number) => {
    // a polyline pushed sideways by off (left of travel is +), mitered at the bends
    const n = p.length / 2, out: number[] = [];
    for (let i = 0; i < n; i++) {
      const xp = p[Math.max(0, i - 1) * 2], zp = p[Math.max(0, i - 1) * 2 + 1], xn = p[Math.min(n - 1, i + 1) * 2], zn = p[Math.min(n - 1, i + 1) * 2 + 1];
      let dx = 0, dz = 0;
      if (i > 0) { const l = Math.hypot(p[i * 2] - xp, p[i * 2 + 1] - zp) || 1; dx += (p[i * 2] - xp) / l; dz += (p[i * 2 + 1] - zp) / l; }
      if (i < n - 1) { const l = Math.hypot(xn - p[i * 2], zn - p[i * 2 + 1]) || 1; dx += (xn - p[i * 2]) / l; dz += (zn - p[i * 2 + 1]) / l; }
      const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      let k = 1;
      if (i > 0 && i < n - 1) { const l1 = Math.hypot(p[i * 2] - xp, p[i * 2 + 1] - zp) || 1; const cs = ((p[i * 2] - xp) / l1) * dx + ((p[i * 2 + 1] - zp) / l1) * dz; k = 1 / Math.max(0.5, cs); }
      out.push(p[i * 2] + dz * off * k, p[i * 2 + 1] - dx * off * k);
    }
    return out;
  };
  // trim a polyline by a length at its start and end
  const trim = (p: number[], t0: number, t1: number) => {
    const n = p.length / 2; const L: number[] = [0];
    for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]));
    const tot = L[n - 1]; if (t0 + t1 >= tot - 0.5) return null;
    const at = (s: number) => { let i = 1; while (i < n - 1 && L[i] < s) i++; const u = (s - L[i - 1]) / ((L[i] - L[i - 1]) || 1); return [p[i * 2 - 2] + (p[i * 2] - p[i * 2 - 2]) * u, p[i * 2 - 1] + (p[i * 2 + 1] - p[i * 2 - 1]) * u, i] as const; };
    const [ax, az, ia] = at(t0), [ex, ez, ie] = at(tot - t1);
    const out = [ax, az]; for (let i = ia; i < ie; i++) out.push(p[i * 2], p[i * 2 + 1]); out.push(ex, ez);
    return out;
  };
  const ribbon = (g: Geo, l: number[], r: number[], y: number, s: number, k: THREE.Color = WHITE) => {
    for (let i = 0; i + 3 < l.length; i += 2) g.quad([l[i], y, l[i + 1]], [r[i], y, r[i + 1]], [r[i + 2], y, r[i + 3]], [l[i + 2], y, l[i + 3]], [l[i] / s, l[i + 1] / s], [r[i] / s, r[i + 1] / s], [r[i + 2] / s, r[i + 3] / s], [l[i + 2] / s, l[i + 3] / s], UP, k);
  };

  function buildChunk(i: number, j: number, near: boolean) {
    const g = new THREE.Group();
    const KT = near ? new Tiles() : null; // the kit buildings of a near chunk
    let parts: THREE.Mesh[] = [];
    const b = buckets.get(key(i, j));
    // bridges are built at their true height (terrain.ts carries the decks across); everything else is bent onto the ground
    const GA = { deck: new Geo(), rail: new Geo(), side: new Geo(), walk: new Geo() };
    const CONC = col('#b4b0a8');
    // the streets and tracks down on the ground in this chunk, so a bridge's piers stand clear of them
    const below: number[][] = [];
    if (b) {
      for (const code of b.roads) { const ri = Math.floor(code / 100000), k = code % 100000, r = D.roads[ri]; if (!r.b2) below.push([r.p[k], r.p[k + 1], r.p[k + 2], r.p[k + 3], r.w / 2 + 1.5]); }
      for (const code of b.rails) { const ri = Math.floor(code / 100000), k = code % 100000, r = D.rails[ri]; if (!r.b) below.push([r.p[k], r.p[k + 1], r.p[k + 2], r.p[k + 3], 3]); }
    }
    const clearBelow = (x: number, z: number) => !below.some(([ax, az, ex, ez, h]) => {
      const dx = ex - ax, dz = ez - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(x - ax - dx * t, z - az - dz * t) < h;
    });
    // one straight stretch of a bridge, its deck at ya at the start and yb at the end: the deck (if given), a low
    // concrete wall each side with the slab's edge under it, the slab's underside, and piers down to the ground
    // (walk: a city street's sidewalks carried across on the deck, that wide each side inside the walls, 14 cm up)
    const bridgeSpan = (sg: number[], ya: number, yb: number, hw: number, deck: Geo | null, s: number, walk = 0) => {
      const [ax, az, ex, ez] = sg, len = Math.hypot(ex - ax, ez - az); if (len < 0.05) return;
      const ux = (ex - ax) / len, uz = (ez - az) / len, nx = uz, nz = -ux; // (nx, nz) is the left side
      const P = (t: number, off: number, y: number) => [ax + ux * t + nx * off, y, az + uz * t + nz * off];
      const Y = (t: number) => ya + ((yb - ya) * t) / len;
      const rw = hw - walk;
      if (deck) deck.quad(P(0, rw, ya), P(0, -rw, ya), P(len, -rw, yb), P(len, rw, yb), [(ax + nx * rw) / s, (az + nz * rw) / s], [(ax - nx * rw) / s, (az - nz * rw) / s], [(ex - nx * rw) / s, (ez - nz * rw) / s], [(ex + nx * rw) / s, (ez + nz * rw) / s], UP);
      if (walk > 0) for (const sd of [1, -1]) {
        const i0 = sd * rw, o0 = sd * hw, c = 0.14;
        GA.walk.quad(P(0, i0, ya + c), P(len, i0, yb + c), P(len, o0, yb + c), P(0, o0, ya + c), [0, 0], [len / 3, 0], [len / 3, walk / 3], [0, walk / 3], UP);
        GA.walk.quad(P(0, i0, ya), P(len, i0, yb), P(len, i0, yb + c), P(0, i0, ya + c), [0, 0], [len / 3, 0], [len / 3, 0.05], [0, 0.05], [-sd * nx, 0, -sd * nz]);
      }
      const wall = deck ? 0.8 : 0.35, slab = 1.1, w2 = hw + 0.3;
      for (const sd of [1, -1]) {
        const o = [sd * nx, 0, sd * nz], i = [-sd * nx, 0, -sd * nz];
        GA.side.quad(P(0, sd * w2, ya - slab), P(len, sd * w2, yb - slab), P(len, sd * w2, yb + wall), P(0, sd * w2, ya + wall), [0, 0], [len / 3, 0], [len / 3, 0.6], [0, 0.6], o, CONC);
        GA.side.quad(P(0, sd * hw, ya), P(len, sd * hw, yb), P(len, sd * hw, yb + wall), P(0, sd * hw, ya + wall), [0, 0], [len / 3, 0], [len / 3, 0.3], [0, 0.3], i, CONC);
        GA.side.quad(P(0, sd * hw, ya + wall), P(len, sd * hw, yb + wall), P(len, sd * w2, yb + wall), P(0, sd * w2, ya + wall), [0, 0], [len / 3, 0], [len / 3, 0.1], [0, 0.1], UP, CONC);
      }
      GA.side.quad(P(0, w2, ya - slab), P(0, -w2, ya - slab), P(len, -w2, yb - slab), P(len, w2, yb - slab), [0, 0], [1, 0], [1, len / 3], [0, len / 3], [0, -1, 0], CONC.clone().multiplyScalar(0.7));
      if (!deck) GA.side.quad(P(0, w2, ya - 0.05), P(0, -w2, ya - 0.05), P(len, -w2, yb - 0.05), P(len, w2, yb - 0.05), [0, 0], [1, 0], [1, len / 3], [0, len / 3], UP, CONC.clone().multiplyScalar(0.55));
      // where the deck runs low over the ground (a ramp up to the bridge), its sides go all the way down as a solid
      // retaining wall, so you never see daylight under it; only over a street or track, or high up, is it open
      const nP = Math.max(1, Math.ceil(len / 5));
      for (let q = 0; q < nP; q++) {
        const t0 = (len * q) / nP, t1 = (len * (q + 1)) / nP, tm = (t0 + t1) / 2;
        const cx = ax + ux * tm, cz = az + uz * tm;
        if (!clearBelow(cx, cz)) continue;
        for (const sd of [1, -1]) {
          const g0 = groundY(ax + ux * t0 + nx * sd * w2, az + uz * t0 + nz * sd * w2), g1 = groundY(ax + ux * t1 + nx * sd * w2, az + uz * t1 + nz * sd * w2);
          const y0 = Y(t0) - slab, y1 = Y(t1) - slab;
          if (y0 - g0 > 4.5 || y1 - g1 > 4.5 || (y0 <= g0 && y1 <= g1)) continue;
          GA.side.quad(P(t0, sd * w2, Math.min(g0, y0) - 0.6), P(t1, sd * w2, Math.min(g1, y1) - 0.6), P(t1, sd * w2, y1), P(t0, sd * w2, y0), [0, 0], [(t1 - t0) / 3, 0], [(t1 - t0) / 3, 0.6], [0, 0.6], [sd * nx, 0, sd * nz], CONC);
        }
      }
      // piers, every 24 m or so along the line (lined up across pieces), where the deck is well up off the ground
      const yaw = Math.atan2(ux, -uz);
      const st = (24 - (((ax * 0.41 + az * 0.67) % 24) + 24) % 24) % 24;
      for (let t = st; t < len; t += 24) {
        const x = ax + ux * t, z = az + uz * t, gy = groundY(x, z), top = Y(t) - slab;
        if (top - gy < 2.2 || !clearBelow(x, z)) continue;
        GA.side.box(x, gy - 0.4, z, w2 * 1.6, top - gy + 0.4, 1.0, yaw, CONC, false);
      }
    };
    // the retaining walls along the streets and tracks dug down under the bridges (terrain.ts): a concrete face
    // toward the street, a parapet on top
    for (const w of wallsIn.get(key(i, j)) ?? []) {
      const [ax, az, ex, ez, fa, fb, ta, tb, nx, nz] = w, l = Math.hypot(ex - ax, ez - az), T = 0.35;
      const P = (x: number, z: number, yy: number, o = 0) => [x - nx * o, yy, z - nz * o];
      GA.side.quad(P(ax, az, fa), P(ex, ez, fb), P(ex, ez, tb), P(ax, az, ta), [0, 0], [l / 3, 0], [l / 3, (tb - fb) / 3], [0, (ta - fa) / 3], [nx, 0, nz], CONC);
      GA.side.quad(P(ex, ez, fb, T), P(ax, az, fa, T), P(ax, az, ta, T), P(ex, ez, tb, T), [0, 0], [l / 3, 0], [l / 3, (ta - fa) / 3], [0, (tb - fb) / 3], [-nx, 0, -nz], CONC);
      GA.side.quad(P(ax, az, ta), P(ex, ez, tb), P(ex, ez, tb, T), P(ax, az, ta, T), [0, 0], [l / 3, 0], [l / 3, 0.1], [0, 0.1], UP, CONC);
    }
    const G = { park: new Geo(), pitch: new Geo(), lot: new Geo(), paved2: new Geo(), paved: new Geo(), asphalt: new Geo(), walk: new Geo(), curb: new Geo(), paintW: new Geo(), paintY: new Geo(), rail: new Geo(), gravel: new Geo(), roof: new Geo(), flatRoof: new Geo(), parapet: new Geo(), clutter: new Geo(), store: new Geo(), grass: new Geo(), decal: new Geo() };

    // ---------- rooftops: what you see from the bridges and the tall buildings. AC units, vents, a stair hut, and
    // on the older brick blocks a wooden water tank on legs. Spots are picked inside the outline, clear of the parapet.
    const ROOF_GREY = [col('#9a9a9e'), col('#b4b4b8'), col('#7e8084'), col('#c8c6c0')];
    const rooftop = (bd: RealBuilding, R: () => number, cx0: number, cz0: number) => {
      if (bd.h < 6) return;
      const p = bd.p, n = p.length / 2, area = Math.abs(signedArea(p)); if (area < 60) return;
      const y = bd.h;
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let k = 0; k < n; k++) { minX = Math.min(minX, p[k * 2]); maxX = Math.max(maxX, p[k * 2]); minZ = Math.min(minZ, p[k * 2 + 1]); maxZ = Math.max(maxZ, p[k * 2 + 1]); }
      const ins = (x: number, z: number) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < p[j] + ((z - p[j + 1]) * (p[i] - p[j])) / (p[i + 1] - p[j + 1])) c = !c; return c; };
      const edge = (x: number, z: number) => { let d = Infinity; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ax = p[j], az = p[j + 1], dx = p[i] - ax, dz = p[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return d; };
      const taken: number[][] = [];
      if (bd.t) taken.push([cx0, cz0, Math.sqrt(area) * 0.3]); // keep clear of a tower (Crosstown)
      const spot = (r: number): [number, number] | null => {
        for (let tries = 0; tries < 14; tries++) {
          const x = minX + R() * (maxX - minX), z = minZ + R() * (maxZ - minZ);
          if (!ins(x, z) || edge(x, z) < r + 0.9) continue;
          if (taken.some(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) < tr + r + 0.6)) continue;
          taken.push([x, z, r]); return [x, z];
        }
        return null;
      };
      // which way the roof runs: along the longest edge, so units line up with the building
      let yaw = 0, best = 0;
      for (let e = 0; e < n; e++) { const dx = p[((e + 1) % n) * 2] - p[e * 2], dz = p[((e + 1) % n) * 2 + 1] - p[e * 2 + 1], l = Math.hypot(dx, dz); if (l > best) { best = l; yaw = Math.atan2(dz, dx); } }
      const grey = () => ROOF_GREY[Math.floor(R() * ROOF_GREY.length)];
      // a stair hut on anything three floors or more
      if (bd.h >= 9 && area > 150) { const s = spot(2.2); if (s) G.clutter.box(s[0], y, s[1], 3.2, 2.6, 2.6, yaw, col('#8a8580')); }
      // a water tank on legs, mostly on older mid-rise brick
      if (bd.h >= 14 && bd.h < 60 && area > 300 && R() < 0.35) {
        const s = spot(2.2);
        if (s) {
          const wood = col('#7a5a40'), leg = col('#3a3a3c');
          for (const [a, b2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) G.clutter.box(s[0] + a * 1.2, y, s[1] + b2 * 1.2, 0.2, 3, 0.2, 0, leg);
          G.clutter.box(s[0], y + 2.9, s[1], 3.2, 0.15, 3.2, 0, leg);
          G.clutter.cyl(s[0], y + 3.05, s[1], 1.7, 3.4, 10, wood, 1.1);
        }
      }
      // AC units and vent stacks, more on bigger roofs
      const units = Math.min(lowSpec ? 5 : 14, Math.floor(area / 160) + 1);
      for (let k = 0; k < units; k++) {
        const big = R() < 0.3, w = big ? 2.4 + R() * 1.6 : 1.1 + R() * 0.6, d = big ? 1.6 + R() * 1 : 1 + R() * 0.4, h = big ? 1.2 + R() * 0.6 : 0.8 + R() * 0.3;
        const s = spot(Math.max(w, d) / 2); if (!s) continue;
        G.clutter.box(s[0], y, s[1], w, h, d, yaw, grey());
        if (!lowSpec) G.clutter.cyl(s[0], y + h, s[1], Math.min(w, d) * 0.28, 0.08, 8, col('#4a4c50'));
      }
      const vents = Math.min(4, Math.floor(area / 400) + 1);
      for (let k = 0; k < vents; k++) { const s = spot(0.4); if (s) G.clutter.cyl(s[0], y, s[1], 0.22, 0.9 + R() * 0.8, 6, col('#8c8e92'), 0.12); }
    };    const W = Object.fromEntries(Object.keys(FAC).map((k) => [k, new Geo()])) as Record<keyof typeof FAC, Geo>;
    // the ground
    const x0 = i * CH, z0 = j * CH;
    // the ground: grass, or pavement where the buildings crowd together (Downtown, the commercial strips)
    let cover = 0;
    if (b) for (const bi of b.bld) { const bd = D.buildings[bi]; if (bd.r !== 1) cover += Math.abs(signedArea(bd.p)); }
    (cover > CH * CH * 0.18 ? G.paved : G.grass).flat([[x0, z0], [x0, z0 + CH], [x0 + CH, z0 + CH], [x0 + CH, z0]], -0.02, 5);
    // this chunk's share of the parks, lots and commercial ground: each triangle cut to the chunk's square
    for (const { t, p } of areaTris.get(key(i, j)) ?? []) {
      let poly: [number, number][] = [[p[0], p[1]], [p[2], p[3]], [p[4], p[5]]];
      for (const [ax, sgn, lim] of [[0, 1, x0], [0, -1, x0 + CH], [1, 1, z0], [1, -1, z0 + CH]] as const) {
        const out: [number, number][] = [];
        for (let q = 0; q < poly.length; q++) {
          const a = poly[q], e = poly[(q + 1) % poly.length], da = (a[ax] - lim) * sgn, de = (e[ax] - lim) * sgn;
          if (da >= 0) out.push(a);
          if ((da < 0) !== (de < 0)) { const u = da / (da - de); out.push([a[0] + (e[0] - a[0]) * u, a[1] + (e[1] - a[1]) * u]); }
        }
        poly = out; if (poly.length < 3) break;
      }
      if (poly.length < 3) continue;
      const geo = t === 'g' ? G.park : t === 'p' ? G.pitch : t === 'k' ? G.lot : G.paved2;
      const y = t === 'k' ? 0.008 : t === 'c' ? 0.001 : 0.004, sc = t === 'k' ? 6 : 5;
      for (let q = 1; q + 1 < poly.length; q++) geo.tri([poly[0][0], y, poly[0][1]], [poly[q][0], y, poly[q][1]], [poly[q + 1][0], y, poly[q + 1][1]], [poly[0][0] / sc, poly[0][1] / sc], [poly[q][0] / sc, poly[q][1] / sc], [poly[q + 1][0] / sc, poly[q + 1][1] / sc], UP, WHITE);
    }
    if (b) {
      // roads: only the segments whose middle is in this chunk
      const segs = new Map<number, number[]>();
      for (const code of b.roads) { const ri = Math.floor(code / 100000); (segs.get(ri) ?? segs.set(ri, []).get(ri)!).push(code % 100000); }
      for (const [ri, ks] of segs) {
        const r = D.roads[ri];
        const h = r.w / 2;
        const L = offsetLine(r.p, h), R = offsetLine(r.p, -h);
        const dy = roadDeck.get(ri);
        for (const k of ks) {
          const y = 0.03 + (5 - Math.min(5, r.k)) * 0.002;
          const seg = (a: number[]) => a.slice(k, k + 4);
          if (dy) {
            const walk = r.k <= 4 ? SW : 0;
            bridgeSpan(seg(r.p), dy[k / 2] + y, dy[k / 2 + 1] + y, h + walk, GA.deck, 7, walk);
            // where the deck comes down to the ground at its end, an abutment: a concrete face under the deck's end
            // down to the ground dug away in front of it
            for (const [end, n] of [[0, r.a], [1, r.b]] as const) {
              if (end ? k + 4 < r.p.length : k > 0) continue;
              if (nodeDeck.has(n)) continue;
              const q = end ? r.p.length - 2 : 0, o = end ? r.p.length - 4 : 2, ex2 = r.p[q], ez2 = r.p[q + 1], l = Math.hypot(r.p[o] - ex2, r.p[o + 1] - ez2) || 1;
              const ux = (r.p[o] - ex2) / l, uz = (r.p[o + 1] - ez2) / l, top = dy[q / 2] + y - 1.1, w2 = h + walk + 0.3;
              let foot = Infinity; for (const a of [2.5, 4.5]) for (const off of [-w2, 0, w2]) foot = Math.min(foot, groundY(ex2 + ux * (2.5 + a) + uz * off, ez2 + uz * (2.5 + a) - ux * off));
              if (top - foot < 0.4) continue;
              const fx = ex2 + ux * 2.4, fz = ez2 + uz * 2.4, Pp = (off: number, yy: number) => [fx + uz * off, yy, fz - ux * off];
              GA.side.quad(Pp(-w2, foot - 0.5), Pp(w2, foot - 0.5), Pp(w2, top), Pp(-w2, top), [0, 0], [2 * w2 / 3, 0], [2 * w2 / 3, (top - foot) / 3], [0, (top - foot) / 3], [ux, 0, uz], CONC);
            }
            continue;
          }
          ribbon(G.asphalt, seg(L), seg(R), y, 7);
          // wear on this stretch: manholes, a storm drain at the curb, oil stains in the lanes, a patched cut
          const ax = r.p[k], az = r.p[k + 1], ex = r.p[k + 2], ez = r.p[k + 3], len = Math.hypot(ex - ax, ez - az);
          if (len > 6 && r.k <= 5) {
            const ux = (ex - ax) / len, uz = (ez - az) / len, nx = -uz, nz = ux, Rd = T.rng(ri * 977 + k * 31 + 5), dy = y + 0.006;
            const decal = (t: number, off: number, w: number, d: number, cell: number) => {
              const cx2 = ax + ux * t + nx * off, cz2 = az + uz * t + nz * off, a0 = cell / 4, a1 = (cell + 1) / 4;
              const P = (a: number, b: number) => [cx2 + ux * a + nx * b, dy, cz2 + uz * a + nz * b];
              G.decal.quad(P(-w / 2, -d / 2), P(w / 2, -d / 2), P(w / 2, d / 2), P(-w / 2, d / 2), [a0, 0], [a1, 0], [a1, 1], [a0, 1], UP);
            };
            const pickT = () => 2 + Rd() * (len - 4);
            if (Rd() < 0.35) decal(pickT(), (Rd() - 0.5) * h, 0.95, 0.95, 0);
            if (r.k <= 4 && Rd() < 0.45) decal(pickT(), (Rd() < 0.5 ? 1 : -1) * (h - 0.42), 1.0, 0.56, 1);
            for (let q = Math.floor(Rd() * (len / 9)); q > 0; q--) { const sz = 1.1 + Rd() * 1.3; decal(pickT(), (Rd() < 0.5 ? 1 : -1) * h * (0.35 + Rd() * 0.25), sz * 1.3, sz, 2); }
            if (Rd() < 0.22) { const w2 = 2 + Rd() * 3; decal(pickT(), (Rd() - 0.5) * h, w2, 1 + Rd() * 1.4, 3); }
          }
        }
        // sidewalks, curbs and paint: only for the city streets, cut back at the junctions
        if (r.k <= 4 && !r.b2) {
          const ta = deg[r.a] >= 3 ? maxW[r.a] / 2 + SW : 0, tb = deg[r.b] >= 3 ? maxW[r.b] / 2 + SW : 0;
          const tp = trim(r.p, ta, tb);
          if (tp) {
            // only the part of the trimmed line that belongs to this chunk: pieces whose middle is here
            const mine: number[][] = [];
            for (let k = 0; k + 3 < tp.length; k += 2) { const mx = (tp[k] + tp[k + 2]) / 2, mz = (tp[k + 1] + tp[k + 3]) / 2; if (cx(mx) === i && cx(mz) === j) mine.push([k]); }
            if (mine.length) {
              for (const side of [1, -1]) {
                const inner = offsetLine(tp, side * h), outer = offsetLine(tp, side * (h + SW));
                for (const [k] of mine) {
                  const a0 = inner.slice(k, k + 4), o0 = outer.slice(k, k + 4);
                  // (near an underpass, in 2 m pieces, leaving out any piece that would hang over the edge of the dig:
                  // a sidewalk squeezed between a street kept up and the sunken one beside it)
                  const L2 = Math.hypot(a0[2] - a0[0], a0[3] - a0[1]), nP = digNear(a0[0], a0[1]) || digNear(a0[2], a0[3]) ? Math.max(1, Math.ceil(L2 / 2)) : 1;
                  for (let q = 0; q < nP; q++) {
                    const f0 = q / nP, f1 = (q + 1) / nP, L = (v: number[], f: number) => [v[0] + (v[2] - v[0]) * f, v[1] + (v[3] - v[1]) * f];
                    const a = [...L(a0, f0), ...L(a0, f1)], o = [...L(o0, f0), ...L(o0, f1)];
                    if (nP > 1 && [[a[0], a[1], o[0], o[1]], [a[2], a[3], o[2], o[3]]].some(([x1, z1, x2, z2]) => Math.abs(railDug(x1, z1) - railDug(x2, z2)) > 0.25 || Math.abs(groundY(x1, z1) - groundY(x2, z2)) > 0.6)) continue;
                    ribbon(G.walk, a, o, 0.14, 3);
                    // the curb face
                    const d = Math.hypot(a[2] - a[0], a[3] - a[1]);
                    G.curb.quad([a[0], 0.0, a[1]], [a[2], 0.0, a[3]], [a[2], 0.14, a[3]], [a[0], 0.14, a[1]], [0, 0], [d / 3, 0], [d / 3, 0.05], [0, 0.05], [-(a[3] - a[1]) * side / (d || 1), 0, (a[2] - a[0]) * side / (d || 1)]);
                  }
                }
              }
              // center line: double yellow on the big two-way streets, dashed on the smaller ones
              if (!r.o && r.k <= 3) {
                for (const [k] of mine) {
                  const seg = tp.slice(k, k + 4);
                  for (const off of r.l >= 4 ? [0.18, -0.18] : [0]) {
                    const l = offsetLine(seg, off + 0.07), rr = offsetLine(seg, off - 0.07);
                    if (r.l >= 4) ribbon(G.paintY, l, rr, 0.05, 1);
                    else {
                      const len = Math.hypot(seg[2] - seg[0], seg[3] - seg[1]); const ux = (seg[2] - seg[0]) / (len || 1), uz = (seg[3] - seg[1]) / (len || 1);
                      for (let s = 0; s < len - 3; s += 9) {
                        const a = [seg[0] + ux * s, seg[1] + uz * s, seg[0] + ux * (s + 3), seg[1] + uz * (s + 3)];
                        ribbon(G.paintY, offsetLine(a, 0.07), offsetLine(a, -0.07), 0.05, 1);
                      }
                    }
                  }
                }
              }
              // lane lines on the four-lane streets
              if (r.l >= 4 && r.k <= 2) {
                for (const [k] of mine) {
                  const seg = tp.slice(k, k + 4);
                  for (const off of [h / 2, -h / 2]) {
                    const base = offsetLine(seg, off);
                    const len = Math.hypot(base[2] - base[0], base[3] - base[1]); const ux = (base[2] - base[0]) / (len || 1), uz = (base[3] - base[1]) / (len || 1);
                    for (let s = 0; s < len - 3; s += 12) {
                      const a = [base[0] + ux * s, base[1] + uz * s, base[0] + ux * (s + 3), base[1] + uz * (s + 3)];
                      ribbon(G.paintW, offsetLine(a, 0.07), offsetLine(a, -0.07), 0.05, 1);
                    }
                  }
                }
              }
            }
          }
        }
      }
      // junctions: an asphalt pad, so the corners aren't grass
      for (const n of b.nodes) {
        const x = D.nodes[n * 2], z = D.nodes[n * 2 + 1], nd = nodeDeck.get(n), rr = maxW[n] / 2 + (nd === undefined ? SW * 0.9 : 0);
        const pts: [number, number][] = [];
        for (let a = 0; a < 12; a++) pts.push([x + Math.cos((a / 12) * Math.PI * 2) * rr, z + Math.sin((a / 12) * Math.PI * 2) * rr]);
        if (nd === undefined) G.asphalt.flat(pts, 0.036, 7); else GA.deck.flat(pts, nd + 0.036, 7); // out on a bridge: up on the deck
      }
      // rails (and the trolley tracks, set into the street)
      for (const code of b.rails) {
        const ri = Math.floor(code / 100000), k = code % 100000, r = D.rails[ri];
        const seg = r.p.slice(k, k + 4);
        const len = Math.hypot(seg[2] - seg[0], seg[3] - seg[1]);
        const l = offsetLine(seg, 1.0), rr = offsetLine(seg, -1.0);
        // (trolley track a little proud of the street: the street's own corners are 7 m apart, so over a crest or a dip its
        // surface and the track's can't both hug the ground; 9 cm keeps the track on top)
        const y = r.t ? 0.09 : 0.07, dy = railDeck.get(ri);
        if (dy) {
          // a rail bridge (the trestles over the streets): ties and rails up on a deck, no ballast
          const ya = dy[k / 2] + y, yb = dy[k / 2 + 1] + y;
          GA.rail.quad([l[0], ya, l[1]], [rr[0], ya, rr[1]], [rr[2], yb, rr[3]], [l[2], yb, l[3]], [0, 0], [1, 0], [1, len / 2.5], [0, len / 2.5], UP);
          if (!steelTrestle(ri, (seg[0] + seg[2]) / 2, (seg[1] + seg[3]) / 2)) bridgeSpan(seg, ya - 0.02, yb - 0.02, 1.9, null, 3); // (the Cooper-Young Trestle is its own steel)
          continue;
        }
        // over a street's underpass (dug out under a bridge close by): the track carries straight across on a short span
        // at the surveyed height instead of dipping into it, piece by piece where the ground was dug
        if (!r.t && len > 0.1) {
          const n = Math.max(1, Math.ceil(len / 4)), dug = (t: number) => railDug(seg[0] + ((seg[2] - seg[0]) * t) / n, seg[1] + ((seg[3] - seg[1]) * t) / n) > 0.3;
          let any = false; for (let q = 0; q <= n && !any; q++) any = dug(q);
          if (any) {
            for (let q = 0; q < n; q++) {
              const P = (t: number) => [seg[0] + ((seg[2] - seg[0]) * t) / n, seg[1] + ((seg[3] - seg[1]) * t) / n];
              const [ax, az] = P(q), [ex, ez] = P(q + 1), ps = [ax, az, ex, ez], pl = len / n;
              const l2 = offsetLine(ps, 1.0), r2 = offsetLine(ps, -1.0);
              if (dug(q) || dug(q + 1)) {
                const ya = railGround(ax, az) + y, yb = railGround(ex, ez) + y;
                GA.rail.quad([l2[0], ya, l2[1]], [r2[0], ya, r2[1]], [r2[2], yb, r2[3]], [l2[2], yb, l2[3]], [0, 0], [1, 0], [1, pl / 2.5], [0, pl / 2.5], UP);
                if (!steelTrestle(ri, (ax + ex) / 2, (az + ez) / 2)) bridgeSpan(ps, ya - 0.02, yb - 0.02, 1.9, null, 3);
              } else {
                G.rail.quad([l2[0], y, l2[1]], [r2[0], y, r2[1]], [r2[2], y, r2[3]], [l2[2], y, l2[3]], [0, 0], [1, 0], [1, pl / 2.5], [0, pl / 2.5], UP);
                ribbon(G.gravel, offsetLine(ps, 2.2), offsetLine(ps, -2.2), 0.05, 3);
              }
            }
            continue;
          }
        }
        // in short pieces, so the track bends over the ground with the street (settle lifts each corner to the ground
        // under it): one long quad cut straight through a rise, and the asphalt covered the track there, so it seemed to
        // pop in only as you drove up to it (Jack, 4 Dec 2026)
        const np = Math.max(1, Math.ceil(len / 3.5));
        for (let q = 0; q < np; q++) {
          const a = q / np, e = (q + 1) / np, L = (t: number, o: number[]) => [o[0] + (o[2] - o[0]) * t, o[1] + (o[3] - o[1]) * t];
          const [lax, laz] = L(a, l), [lex, lez] = L(e, l), [rax, raz] = L(a, rr), [rex, rez] = L(e, rr);
          G.rail.quad([lax, y, laz], [rax, y, raz], [rex, y, rez], [lex, y, lez], [0, (a * len) / 2.5], [1, (a * len) / 2.5], [1, (e * len) / 2.5], [0, (e * len) / 2.5], UP);
        }
        if (!r.t) ribbon(G.gravel, offsetLine(seg, 2.2), offsetLine(seg, -2.2), 0.05, 3);
      }
      // buildings
      for (const bi of b.bld) {
        if (moon.replaced.has(bi) || mingle.replaced.has(bi)) continue;
        if (mound.skip.has(bi) || amph.skip.has(bi) || alTown?.skip.has(bi) || court.skip.has(bi) || ballpark.skip.has(bi) || sterick.skip.has(bi) || commerce.skip.has(bi) || kingCotton.skip.has(bi) || lincoln.skip.has(bi) || horizon.skip.has(bi) || cross.skip.has(bi) || mlgw.skip.has(bi) || hundred.skip.has(bi) || peabody.skip.has(bi) || handy.skip.has(bi) || forum.skip.has(bi) || pyramid.skip.has(bi) || civil.skip.has(bi) || overton.skip.has(bi) || zoo.skip.has(bi) || oPark.skip.has(bi) || cy.skip.has(bi) || kitBlocks.skip.has(bi)) continue; // remodeled by orangemound.ts / courtsquare.ts
        if (sites.canopies.has(bi)) { if (KT) sites.drawCanopy(KT, bi); else sites.farCanopy((x, y, z, w, h, d, yaw, k) => G.clutter.box(x, y, z, w, h, d, yaw, k, true), bi); continue; }
        if (KT) sites.dress(KT, bi); // the site kit's pieces around it (sitekits.ts)
        if (KT && kitCity.take(KT, bi)) continue; // a kit house or shop (kitcity.ts)
        const bd = D.buildings[bi];
        const R = T.rng(bi * 7 + 3);
        if (bd.r === 1 || bd.r === 2) {
          // houses and garages: the smallest box around the outline, a gable roof on houses
          const o = orientedRect(bd.p);
          const wallH = bd.r === 1 ? Math.max(2.8, bd.h - 2) : bd.h, rise = bd.r === 1 ? Math.min(3, Math.min(o.w, o.d) * 0.32) : 0;
          const tint = col(HOUSE_COLORS[Math.floor(R() * HOUSE_COLORS.length)]);
          const c = Math.cos(o.yaw), s = Math.sin(o.yaw);
          const P = (a: number, bb: number) => [o.cx + a * c - bb * s, o.cz + a * s + bb * c];
          const hw = o.w / 2, hd = o.d / 2;
          const cs = [P(-hw, -hd), P(hw, -hd), P(hw, hd), P(-hw, hd)];
          // a tall block traced as a house (an apartment building) gets a shuttered stucco front, not clapboards
          const fk: keyof typeof FAC = wallH > 9 ? 'stucco2' : 'siding', f = FAC[fk];
          for (let e = 0; e < 4; e++) {
            const p0 = cs[e], p1 = cs[(e + 1) % 4], len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
            const nx = (p1[1] - p0[1]) / len, nz = -(p1[0] - p0[0]) / len;
            const out = (nx * (p0[0] - o.cx) + nz * (p0[1] - o.cz)) > 0 ? 1 : -1;
            const u1 = len / (f.bw * f.cols), v1 = wallH / (f.bh * f.rows);
            W[fk].quad([p0[0], 0, p0[1]], [p1[0], 0, p1[1]], [p1[0], wallH, p1[1]], [p0[0], wallH, p0[1]], [0, 0], [u1, 0], [u1, v1], [0, v1], [nx * out, 0, nz * out], tint);
          }
          if (rise > 0) {
            // ridge along the long side
            const along = o.w >= o.d;
            const ov = 0.35;
            const rc = col(ROOF_COLORS[Math.floor(R() * ROOF_COLORS.length)]);
            if (along) {
              const r0 = P(-hw - ov, 0), r1 = P(hw + ov, 0);
              for (const sd of [-1, 1]) {
                const e0 = P(-hw - ov, sd * (hd + ov)), e1 = P(hw + ov, sd * (hd + ov));
                const n = [-s * sd * rise, hd, c * sd * rise]; const nl = Math.hypot(n[0], n[1], n[2]);
                G.roof.quad([e0[0], wallH - 0.15, e0[1]], [e1[0], wallH - 0.15, e1[1]], [r1[0], wallH + rise, r1[1]], [r0[0], wallH + rise, r0[1]], [0, 0], [o.w / 3, 0], [o.w / 3, 1.2], [0, 1.2], [n[0] / nl, n[1] / nl, n[2] / nl], rc);
              }
              for (const sd of [-1, 1]) { const a = P(sd * hw, -hd), bb = P(sd * hw, hd), t = P(sd * hw, 0); W[fk].tri([a[0], wallH, a[1]], [bb[0], wallH, bb[1]], [t[0], wallH + rise, t[1]], [0.05, 0.02], [0.1, 0.02], [0.075, 0.05], [c * sd, 0, s * sd], tint); }
            } else {
              const r0 = P(0, -hd - ov), r1 = P(0, hd + ov);
              for (const sd of [-1, 1]) {
                const e0 = P(sd * (hw + ov), -hd - ov), e1 = P(sd * (hw + ov), hd + ov);
                const n = [c * sd * rise, hw, s * sd * rise]; const nl = Math.hypot(n[0], n[1], n[2]);
                G.roof.quad([e0[0], wallH - 0.15, e0[1]], [e1[0], wallH - 0.15, e1[1]], [r1[0], wallH + rise, r1[1]], [r0[0], wallH + rise, r0[1]], [0, 0], [o.d / 3, 0], [o.d / 3, 1.2], [0, 1.2], [n[0] / nl, n[1] / nl, n[2] / nl], rc);
              }
              for (const sd of [-1, 1]) { const a = P(-hw, sd * hd), bb = P(hw, sd * hd), t = P(0, sd * hd); W[fk].tri([a[0], wallH, a[1]], [bb[0], wallH, bb[1]], [t[0], wallH + rise, t[1]], [0.05, 0.02], [0.1, 0.02], [0.075, 0.05], [-s * sd, 0, c * sd], tint); }
            }
          } else G.flatRoof.flat([cs[0], cs[1], cs[2], cs[3]].map((p) => [p[0], p[1]] as [number, number]), wallH, 4);
          continue;
        }
        // everything else: the real outline, pushed up to its height, a flat roof
        let kind: keyof typeof FAC = bd.r === 5 || bd.t ? 'stucco' : bd.h >= 40 && R() < 0.6 ? 'glass' : bd.h >= 22 ? (R() < 0.5 ? 'stucco' : 'brick2') : bd.r === 3 ? 'brick' : bd.h >= 9 && R() < 0.5 ? 'stucco' : R() < 0.5 ? 'brick' : R() < 0.6 ? 'brick2' : 'stucco';
        // spread the newer styles through the same mix, so neighbors on a block rarely match
        { const v = R(); if (kind === 'glass' && v < 0.45) kind = 'glass2'; else if (kind === 'stucco' && !bd.t && bd.r !== 5 && v < 0.35) kind = 'stucco2'; else if ((kind === 'brick' || kind === 'brick2') && v < 0.5) kind = bd.r === 3 || (bd.h < 16 && v < 0.2) ? 'warehouse' : 'brickArch'; }
        const f = FAC[kind];
        const tint = col(kind === 'stucco' ? STUCCO_TINTS[Math.floor(R() * STUCCO_TINTS.length)] : kind === 'glass' ? '#ffffff' : BRICK_TINTS[Math.floor(R() * BRICK_TINTS.length)]);
        // tiers: [scale about the centre, bottom, top]. Most buildings are one tier; a few
        // landmarks step back (Sterick), carry a tower (Crosstown) or are a pyramid.
        const cx0 = bd.p.reduce((a, v, k) => (k % 2 ? a : a + v), 0) / (bd.p.length / 2), cz0 = bd.p.reduce((a, v, k) => (k % 2 ? a + v : a), 0) / (bd.p.length / 2);
        const scaled = (s: number) => bd.p.map((v, k) => (k % 2 ? cz0 + (v - cz0) * s : cx0 + (v - cx0) * s));
        const tiers: [number, number, number][] = bd.r === 5 ? [[1, 0, bd.h * 0.8], [0.78, bd.h * 0.8, bd.h * 0.9]] : bd.r === 4 ? [] : [[1, 0, bd.h]];
        if (bd.t) tiers.push([0.3, bd.h, bd.t]);
        // the highest wall top (the roof everyone sees) and how tall its parapet is; pyramids and their crowns have none
        const shops = !downtown.dressed.has(bi) && bd.r !== 3 && bd.r !== 4 && bd.r !== 5 && !bd.t && bd.h >= 4.5 && bd.h <= 30 && !(bd.n && NOT_SHOPS.test(bd.n)) && Math.abs(signedArea(bd.p)) < 9000;
        const topY = tiers.reduce((a, t) => Math.max(a, t[2]), 0), par = bd.r === 4 || bd.r === 5 ? 0 : bd.h >= 6 ? Math.min(1.1, 0.5 + bd.h * 0.01) : 0.35;
        for (const [sc, y0, y1] of tiers) {
          const p = sc === 1 ? bd.p : scaled(sc), n = p.length / 2, ccw = signedArea(p) > 0;
          let u = 0;
          for (let e = 0; e < n; e++) {
            const ax = p[e * 2], az = p[e * 2 + 1], ex = p[((e + 1) % n) * 2], ez = p[((e + 1) % n) * 2 + 1];
            const len = Math.hypot(ex - ax, ez - az); if (len < 0.05) continue;
            // outward normal. signedArea > 0 means the outline runs clockwise as seen from above (x east, z south),
            // and then the outside is to the left of travel; otherwise it is to the right
            let nx = (ez - az) / len, nz = -(ex - ax) / len; if (!ccw) { nx = -nx; nz = -nz; }
            // the top tier gets a parapet: the wall runs on past the roof, with an inside face, so the roof has a lip
            const top = y1 === topY && par > 0 ? y1 + par : y1;
            // a storefront ground floor where this wall faces a commercial street across the sidewalk
            // (strip malls sit back behind their parking lots, so allow a deep gap as long as the wall looks toward the street)
            let shop = false;
            if (shops && y0 === 0 && len >= 4.5) { const mx = (ax + ex) / 2, mz = (az + ez) / 2, g0 = curbGap(mx + nx * 0.5, mz + nz * 0.5); shop = g0 < SW + 9 || (g0 < SW + 40 && curbGap(mx + nx * 8, mz + nz * 8) < g0 - 5); }
            const yb = shop ? STORE_H : y0;
            const u0 = u / (f.bw * f.cols), u1 = (u + len) / (f.bw * f.cols), v0 = yb / (f.bh * f.rows), v1 = top / (f.bh * f.rows);
            W[kind].quad([ax, yb, az], [ex, yb, ez], [ex, top, ez], [ax, top, az], [u0, v0], [u1, v0], [u1, v1], [u0, v1], [nx, 0, nz], tint);
            if (shop) {
              const bays = Math.max(1, Math.round(len / STORE_BAY)), dx = (ex - ax) / bays, dz = (ez - az) / bays, yaw = Math.atan2(ez - az, ex - ax);
              for (let q = 0; q < bays; q++) {
                const sx = ax + dx * q, sz = az + dz * q, k = Math.floor(R() * SHOPS.length), cv = 1 - Math.floor(k / 4) / 2;
                // the sign reads left to right from the street: start the cell at whichever end is on the viewer's left
                const lr = dx * nz - dz * nx > 0, ua = (k % 4) / 4 + (lr ? 0 : 0.25), ub = (k % 4) / 4 + (lr ? 0.25 : 0);
                G.store.quad([sx, 0, sz], [sx + dx, 0, sz + dz], [sx + dx, STORE_H, sz + dz], [sx, STORE_H, sz], [ua, cv - 0.5], [ub, cv - 0.5], [ub, cv], [ua, cv], [nx, 0, nz]);
                if (R() < 0.55) {
                  // an awning: the canopy and a valance hanging off its front edge
                  const ac = AWN[Math.floor(R() * AWN.length)], aw = Math.hypot(dx, dz) * 0.82, mx = sx + dx / 2, mz = sz + dz / 2;
                  G.clutter.box(mx + nx * 0.7, 3.05, mz + nz * 0.7, aw, 0.14, 1.3, yaw, ac, true);
                  G.clutter.box(mx + nx * 1.33, 2.6, mz + nz * 1.33, aw, 0.45, 0.06, yaw, ac, true);
                }
              }
              // a ledge between the shops and the floors above
              G.clutter.box((ax + ex) / 2 + nx * 0.12, STORE_H - 0.05, (az + ez) / 2 + nz * 0.12, len, 0.3, 0.28, yaw, tint.clone().multiplyScalar(0.75), true);
            }
            if (top > y1) {
              G.parapet.quad([ax, y1, az], [ex, y1, ez], [ex, top, ez], [ax, top, az], [0, 0], [len / 3, 0], [len / 3, par / 3], [0, par / 3], [-nx, 0, -nz], tint);
              const ix = -nx * 0.3, iz = -nz * 0.3;
              G.parapet.quad([ax, top, az], [ex, top, ez], [ex + ix, top, ez + iz], [ax + ix, top, az + iz], [0, 0], [len / 3, 0], [len / 3, 0.1], [0, 0.1], UP, tint);
            }
            u += len;
          }
          const pts: THREE.Vector2[] = []; for (let k = 0; k < n; k++) pts.push(new THREE.Vector2(p[k * 2], p[k * 2 + 1]));
          try {
            for (const [a, bb, cc] of THREE.ShapeUtils.triangulateShape(pts, [])) G.flatRoof.tri([pts[a].x, y1, pts[a].y], [pts[bb].x, y1, pts[bb].y], [pts[cc].x, y1, pts[cc].y], [pts[a].x / 4, pts[a].y / 4], [pts[bb].x / 4, pts[bb].y / 4], [pts[cc].x / 4, pts[cc].y / 4], UP, WHITE);
          } catch {
            // a broken outline: close it with a fan from the middle so it never shows an open top
            const mx = pts.reduce((a, v) => a + v.x, 0) / n, mz = pts.reduce((a, v) => a + v.y, 0) / n;
            for (let k = 0; k < n; k++) { const a = pts[k], bb = pts[(k + 1) % n]; G.flatRoof.tri([mx, y1, mz], [a.x, y1, a.y], [bb.x, y1, bb.y], [mx / 4, mz / 4], [a.x / 4, a.y / 4], [bb.x / 4, bb.y / 4], UP, WHITE); }
          }
        }
        if (bd.r !== 4 && bd.r !== 5) rooftop(bd, R, cx0, cz0);
        if (bd.r === 4 || bd.r === 5) {
          // a pyramid (the Pyramid itself, or the Sterick's crown): every edge slopes to a point
          const s0 = bd.r === 5 ? 0.78 : 1, y0 = bd.r === 5 ? bd.h * 0.9 : 0;
          const p = s0 === 1 ? bd.p : scaled(s0), n = p.length / 2, c = [cx0, bd.h, cz0];
          for (let e = 0; e < n; e++) {
            const a = [p[e * 2], y0, p[e * 2 + 1]], b2 = [p[((e + 1) % n) * 2], y0, p[((e + 1) % n) * 2 + 1]];
            const ux = b2[0] - a[0], uz = b2[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
            let nx = -uz * vy, ny = uz * vx - ux * vz, nz = ux * vy; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
            if (nx * ((a[0] + b2[0]) / 2 - cx0) + nz * ((a[2] + b2[2]) / 2 - cz0) < 0) { nx = -nx; ny = -ny; nz = -nz; }
            W.glass.tri(a, b2, c, [0, 0], [Math.hypot(ux, uz) / 12, 0], [0.5, bd.h / 12], [nx, ny, nz], PYR);
          }
        }
      }
    }
    // street lamps: both sides of the big streets (staggered), one side of the neighborhood ones
    if (b) {
      const L = { pole: new Geo(), head: new Geo(), pool: new Geo(), prop: new Geo() }, POLE = col('#5e6066');
      const SB = new StreetBatch(C), shrubs: Shrub[] = [];
      const WOOD = col('#6a5440'), BIN = col('#2f5a3a'), BINLID = col('#24442c'), MAIL = col('#2a4a8a'), GLASS = col('#a8c0d0'), BENCH = col('#4a4a50');
      const NEWS = [col('#c8282e'), col('#e8e0d0'), col('#2a6aa8'), col('#e8b828')];
      const wires: number[] = [];
      const held = (x: number, z: number, r: number) => { const ck = `${Math.round(x * 4)},${Math.round(z * 4)}`; if (!lampHeld.has(ck)) { lampHeld.add(ck); C.addCircle(x, z, r); } };
      // placed here on an earlier build of this chunk: its own collider is in the way of the free() test now, so it
      // must go back exactly where it was (skipping it would leave an invisible pole for cars to hit)
      const was = (x: number, z: number) => lampHeld.has(`${Math.round(x * 4)},${Math.round(z * 4)}`);
      const free = (x: number, z: number, r: number) => C.free(x - r, z - r, x + r, z + r) && paveGap(x, z) > Math.min(r, 0.3) && !roofed(x, z) && !bridgeOver(x, z);
      const seen2 = new Set<number>();
      for (const code of b.roads) {
        const ri = Math.floor(code / 100000), k = code % 100000, r = D.roads[ri];
        if (r.k > 4 || r.b2 || seen2.has(code)) continue; seen2.add(code);
        const ax = r.p[k], az = r.p[k + 1], ex = r.p[k + 2], ez = r.p[k + 3], len = Math.hypot(ex - ax, ez - az); if (len < 8) continue;
        const ux = (ex - ax) / len, uz = (ez - az) / len, gap = r.k <= 2 ? 30 : r.k === 3 ? 36 : 52;
        // the spacing runs on from a fixed origin, so lamps line up across segments and chunks
        const start = (gap - ((ax * 0.37 + az * 0.61) % gap) + gap) % gap;
        let n = Math.floor((ax * 0.37 + az * 0.61) / gap);
        for (let t = Math.max(start, 3); t < len - 3; t += gap, n++) {
          const sides = r.k <= 3 ? [n % 2 ? 1 : -1] : [1];
          for (const sd of sides) {
            const off = r.w / 2 + 0.55, x = ax + ux * t - uz * off * sd, z = az + uz * t + ux * off * sd;
            if (!was(x, z) && !free(x, z, 0.3)) continue;
            const ox = uz * sd, oz = -ux * sd, yaw = Math.atan2(-ox, oz); // from the pole out over the road; a box's depth runs along it
            L.pole.box(x, 0, z, 0.22, 7.6, 0.22, yaw, POLE);
            L.pole.box(x + ox * 1.1, 7.35, z + oz * 1.1, 0.12, 0.12, 2.2, yaw, POLE);
            L.head.box(x + ox * 2.1, 7.1, z + oz * 2.1, 0.5, 0.22, 0.9, yaw, WHITE, true);
            const px = x + ox * 2.6, pz = z + oz * 2.6, R0 = 7.5;
            L.pool.quad([px - R0, 0.05, pz - R0], [px + R0, 0.05, pz - R0], [px + R0, 0.05, pz + R0], [px - R0, 0.05, pz + R0], [0, 0], [1, 0], [1, 1], [0, 1], UP);
            held(x, z, 0.2);
            // Downtown's sidewalks (the 2027 look): the black slatted cans, parking meters at the curb, bike racks,
            // benches and concrete planters, the way the Downtown Memphis streets are furnished
            const dt = !OLD_LOOK;
            if (dt) dressStreet(L.prop, SB, FURNITURE[kitCity.areaAt(x, z).district], x, z, ux, uz, ox, oz, yaw, n, r.k, was, free, held, shrubs);
            // the sidewalk things around a lamp on the bigger streets: a trash can, a corner of mailbox and news boxes, a bus stop
            if (r.k <= 3) {
              const at = (along: number, back: number): [number, number] => [x + ux * along - ox * back, z + uz * along - oz * back];
              if (n % 2 === 0 && !dt) { const [bx, bz] = at(2.4, 0.2); if (was(bx, bz) || free(bx, bz, 0.4)) { L.prop.cyl(bx, 0, bz, 0.32, 0.95, 8, BIN); L.prop.cyl(bx, 0.95, bz, 0.36, 0.06, 8, BINLID, 0.08); held(bx, bz, 0.4); } }
              if (n % 5 === 1) {
                const [mx, mz] = at(-2.6, 0.3);
                if (was(mx, mz) || free(mx, mz, 0.5)) {
                  L.prop.box(mx, 0, mz, 0.12, 0.7, 0.12, yaw, BENCH); L.prop.box(mx, 0.7, mz, 0.55, 0.75, 0.5, yaw, MAIL); L.prop.cyl(mx, 1.45, mz, 0.27, 0.01, 8, MAIL, 0.2); held(mx, mz, 0.4);
                  for (let q = 0; q < 2; q++) { const [nx2, nz2] = at(-3.4 - q * 0.6, 0.3); L.prop.box(nx2, 0, nz2, 0.5, 1.1, 0.45, yaw, NEWS[(n + q) % 4]); }
                }
              }
              if (r.k <= 2 && n % 9 === 4) {
                const [sx, sz] = at(6, 0.9);
                if (was(sx, sz) || free(sx, sz, 1.6)) {
                  // a bus stop: a bench under a glass shelter, the back panel away from the curb
                  const sy = Math.atan2(-ux, uz); // depth along the street, width out from the curb
                  L.prop.box(sx, 2.4, sz, 1.6, 0.08, 3.2, sy, BENCH);
                  for (const e of [-1.5, 1.5]) L.prop.box(sx - ox * 0.7 + ux * e, 0, sz - oz * 0.7 + uz * e, 0.08, 2.4, 0.08, sy, BENCH);
                  L.prop.box(sx - ox * 0.75, 0.3, sz - oz * 0.75, 0.04, 2.0, 3.0, sy, GLASS, true);
                  L.prop.box(sx - ox * 0.3, 0.42, sz - oz * 0.3, 0.45, 0.06, 2.2, sy, BENCH, true);
                  held(sx, sz, 1.2);
                }
              }
            }
          }
        }
        // wooden utility poles and their sagging wires on the other side of the neighborhood and mid-size streets
        if (r.k === 3 || r.k === 4) {
          const pg = 40, st = (pg - ((ax * 0.53 + az * 0.29) % pg) + pg) % pg, sd = -1;
          let prev: number[] | null = null;
          for (let t = Math.max(st, 2); t < len - 2; t += pg) {
            const off = r.w / 2 + SW - 0.4, x = ax + ux * t - uz * off * sd, z = az + uz * t + ux * off * sd;
            if (!was(x, z) && !free(x, z, 0.4)) { prev = null; continue; }
            const pyaw = Math.atan2(-uz * sd, -ux * sd);
            L.prop.cyl(x, 0, z, 0.16, 9.6, 6, WOOD);
            L.prop.box(x, 8.9, z, 0.12, 0.14, 2.2, pyaw, WOOD);
            held(x, z, 0.22);
            // the crossarm runs across the street direction: its ends are at +-0.95 along the street normal
            const ends = [-0.95, 0, 0.95].map((e) => [x - uz * sd * e, 9.0 + (e === 0 ? 0.5 : 0), z + ux * sd * e]);
            if (prev) for (let w = 0; w < 3; w++) {
              const a = prev.slice(w * 3, w * 3 + 3), bE = ends[w];
              for (let q = 0; q < 6; q++) {
                const t0 = q / 6, t1 = (q + 1) / 6, sag = (u: number) => -1.1 * 4 * u * (1 - u);
                wires.push(a[0] + (bE[0] - a[0]) * t0, a[1] + (bE[1] - a[1]) * t0 + sag(t0), a[2] + (bE[2] - a[2]) * t0, a[0] + (bE[0] - a[0]) * t1, a[1] + (bE[1] - a[1]) * t1 + sag(t1), a[2] + (bE[2] - a[2]) * t1);
              }
            }
            prev = ends.flat();
          }
        }
      }
      if (!L.prop.empty) g.add(L.prop.build(propMat, !lowSpec));
      { const sh = kit.bakeShrubs(shrubs); if (sh) g.add(sh); }
      for (const im of SB.build(!lowSpec)) g.add(im);
      if (wires.length) { const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); g.add(new THREE.LineSegments(wg, wireMat)); }
      if (!L.pole.empty) { g.add(L.pole.build(lampPoleMat, !lowSpec)); g.add(L.head.build(lampHeadMat)); const pm = L.pool.build(lampPoolMat); pm.renderOrder = 2; pm.receiveShadow = false; g.add(pm); }
    }
    const shadow = !lowSpec;
    const add = (geo: Geo, m: THREE.Material, cast = false) => { if (!geo.empty) g.add(geo.build(m, cast && shadow)); };
    add(G.park, M.park); add(G.pitch, M.park); add(G.lot, M.lot); add(G.paved2, M.paved);
    add(G.grass, M.grass); add(G.paved, M.paved); add(G.asphalt, M.asphalt); add(G.walk, M.walk); add(G.curb, M.walk); add(G.paintW, M.paintW); add(G.paintY, M.paintY);
    add(G.gravel, M.gravel); add(G.rail, M.rail); add(G.decal, decalMat);
    // the buildings go up rigid, each by its own footing (terrain.ts setFooting), not bent over the ground
    const b0 = g.children.length;
    add(G.roof, M.roof, true); add(G.flatRoof, M.flatRoof); add(G.parapet, M.parapet); add(G.clutter, M.clutter, true); add(G.store, storeMat);
    for (const k of Object.keys(W) as (keyof typeof FAC)[]) add(W[k], wallMat[k], true);
    for (let q = b0; q < g.children.length; q++) g.children[q].userData.rigid = true;
    for (const [geo, m, cast] of [[GA.deck, M.asphalt, false], [GA.rail, M.rail, false], [GA.side, M.walk, true], [GA.walk, M.walk, false]] as const) if (!geo.empty) { const me = geo.build(m, cast && shadow); me.userData.abs = true; g.add(me); }
    if (KT) sites.lots(KT, i, j);
    if (KT) { const k0 = g.children.length; parts = kitCity.finish(KT, g); for (let q = k0; q < g.children.length; q++) g.children[q].userData.rigid = true; }
    // trees: along the neighborhood streets and in the parks
    if (b) addTrees(g, b, i, j);
    // everything lies on the real ground (terrain.ts); the bridges were built at their own height
    settle(g);
    return { g, parts };
  }

  // ---------- trees with real foliage (see trees.ts): along the neighborhood streets and through the parks
  { const kt = kitBlocks.plantTrees(kit, C, !lowSpec); if (kt) settle(kt); } // the yard trees on the kit blocks
  // park trees, scattered on a jittered grid inside every park, bucketed by chunk
  const parkTrees = new Map<number, [number, number, number][]>();
  {
    const R = T.rng(4242);
    for (const a of D.areas) {
      if (a.t !== 'p') continue;
      if ((a.n && /Football/i.test(a.n)) || a.s === 'skateboard' || mound.keepClear.includes(a.p)) continue; // no trees on a football field or in a skatepark
      const p = a.p; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); z0 = Math.min(z0, p[k + 1]); z1 = Math.max(z1, p[k + 1]); }
      const step = lowSpec ? 22 : 16;
      for (let x = x0 + step / 2; x < x1; x += step) for (let z = z0 + step / 2; z < z1; z += step) {
        if (R() < 0.3) continue;
        const px = x + (R() - 0.5) * step * 0.8, pz = z + (R() - 0.5) * step * 0.8;
        let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > pz) !== (p[j + 1] > pz) && px < p[j] + ((pz - p[j + 1]) * (p[i] - p[j])) / (p[i + 1] - p[j + 1])) c = !c;
        if (!c) continue;
        const kk = key(cx(px), cx(pz)); (parkTrees.get(kk) ?? parkTrees.set(kk, []).get(kk)!).push([px, pz, R()]);
      }
    }
  }
  function addTrees(g: THREE.Group, b: Bucket, i: number, j: number) {
    // a chunk built again (it streamed out and back in) plants the same trees: worked out fresh, the trees' own
    // colliders would block their spots and leave invisible trunks behind
    const kept = treeSpots.get(key(i, j));
    const spots: [number, number, number][] = kept ? [...kept] : [];
    if (kept) { plant(g, spots, kept.before, i, j); return; }
    const R = T.rng(key(i, j) + 77);
    const seen = new Set<number>();
    const segs: number[][] = [];
    for (const code of b.roads) { const ri = Math.floor(code / 100000), k = code % 100000, r = D.roads[ri]; segs.push([r.p[k], r.p[k + 1], r.p[k + 2], r.p[k + 3], r.w / 2 + 1.2]); }
    const onRoad = (x: number, z: number) => segs.some(([ax, az, ex, ez, h]) => {
      const dx = ex - ax, dz = ez - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(x - ax - dx * t, z - az - dz * t) < h;
    });
    for (const code of b.roads) {
      const ri = Math.floor(code / 100000); if (seen.has(ri)) continue; seen.add(ri);
      const r = D.roads[ri]; if (r.k !== 4 || r.b2) continue;
      for (const side of [1, -1]) {
        const l = offsetLine(r.p, side * (r.w / 2 + SW + 1.2));
        for (let k = 0; k + 3 < l.length; k += 2) {
          const len = Math.hypot(l[k + 2] - l[k], l[k + 3] - l[k + 1]);
          for (let s = 6 + R() * 6; s < len - 6; s += 11 + R() * 10) {
            const x = l[k] + ((l[k + 2] - l[k]) * s) / len, z = l[k + 1] + ((l[k + 3] - l[k + 1]) * s) / len;
            if (cx(x) !== i || cx(z) !== j || R() < 0.35) continue;
            if (!C.free(x - 1.2, z - 1.2, x + 1.2, z + 1.2) || onRoad(x, z) || roofed(x, z)) continue;
            spots.push([x, z, R()]);
          }
        }
      }
    }
    // the kit's yard trees, front and back (planned the same whether this chunk is near or far)
    for (const t of kitCity.yardTrees(b.bld)) if (cx(t.x) === i && cx(t.z) === j && C.free(t.x - 1, t.z - 1, t.x + 1, t.z + 1) && !onRoad(t.x, t.z) && !roofed(t.x, t.z)) spots.push([t.x, t.z, t.kind === 'oak' ? 0.1 + R() * 0.3 : 0.95]);
    const before = spots.length;
    for (const [x, z, r] of parkTrees.get(key(i, j)) ?? []) if (C.free(x - 1.5, z - 1.5, x + 1.5, z + 1.5) && !onRoad(x, z) && !roofed(x, z)) spots.push([x, z, r]);
    treeSpots.set(key(i, j), Object.assign([...spots], { before }));
    plant(g, spots, before, i, j);
  }
  const treeSpots = new Map<number, [number, number, number][] & { before: number }>();
  function plant(g: THREE.Group, spots: [number, number, number][], before: number, i: number, j: number) {
    if (!spots.length) return;
    // street trees: mostly oaks, some crepe myrtles by the curb, a few magnolias; parks lean to big oaks
    const list = spots.map(([x, z, r], k) => {
      const park = k >= before, u = (r * 7.31) % 1;
      const kind: Species = park ? (u < 0.72 ? 'oak' : u < 0.9 ? 'magnolia' : 'myrtle') : u < 0.5 ? 'oak' : u < 0.78 ? 'myrtle' : 'magnolia';
      const scale = kind === 'oak' ? (park ? 0.95 + r * 0.45 : 0.75 + r * 0.35) : 0.85 + r * 0.3;
      return { x, z, kind, scale, yaw: r * 40, tint: (r * 3.7) % 1 };
    });
    for (const me of kit.bake(list, !lowSpec)) g.add(me);
    // each trunk's collider knows how thick the bark is at chest height (where a blaster leaves a wet mark: main.ts)
    if (!treeCols.has(key(i, j))) { treeCols.add(key(i, j)); for (const t of list) C.addCircle(t.x, t.z, 0.3).tree = t.kind === 'oak' ? 0.375 * t.scale : t.kind === 'magnolia' ? 0.235 * t.scale : 0; }
  }
  const UPV = new THREE.Vector3(0, 1, 0);
  const treeCols = new Set<number>(); // chunks whose trees are already in the collision map

  // ---------- streaming: keep the chunks near you built
  // chunks each way (3 = 600 m). Phones keep one ring (the fog closes in by 220 m there): every chunk is a lot of memory
  const RAD = lowSpec ? 1 : 3;
  // chunks each way built with the kit's buildings (the rest keep the plain boxes). On phones only the chunk you're in:
  // the kit chunks cost a lot of memory and iPhones close the tab when the page runs high
  const NEAR = lowSpec ? 0 : 1;
  const isNear = (i: number, j: number) => Math.max(Math.abs(i - lastI), Math.abs(j - lastJ)) <= NEAR;
  let lastI = NaN, lastJ = NaN;
  const queue: number[] = [];
  // aloft: flying high over the city (the Skymane, main.ts): the kit's close-up buildings aren't worth building for a
  // look from 60 m up, so new chunks come in plain and none is rebuilt either way until it's back down
  let wasAloft = false;
  function stream(x: number, z: number, aloft = false) {
    mound.update(x, z);
    kitBlocks.update(x, z);
    oPark.update(x, z);
    const ci = cx(x), cj = cx(z);
    if (aloft !== wasAloft) { wasAloft = aloft; lastI = NaN; }
    if (ci !== lastI || cj !== lastJ) {
      lastI = ci; lastJ = cj;
      // drop the far ones
      for (const [k, ch] of chunks) {
        if (Math.abs(ch.i - ci) > RAD + 1 || Math.abs(ch.j - cj) > RAD + 1) {
          root.remove(ch.g);
          ch.g.traverse(dropMesh);
          chunks.delete(k);
        }
      }
      // queue the near ones, closest first
      queue.length = 0;
      const want: [number, number, number][] = [];
      for (let i = ci - RAD; i <= ci + RAD; i++) for (let j = cj - RAD; j <= cj + RAD; j++) {
        const ch = chunks.get(key(i, j)), d2 = (i - ci) ** 2 + (j - cj) ** 2;
        if (!ch) want.push([i, j, d2]);
        else if (!aloft && ch.near !== isNear(i, j)) want.push([i, j, ch.near ? 100 + d2 : d2]); // rebuilt with or without the kit (going plain can wait)
      }
      want.sort((a, b) => a[2] - b[2]);
      for (const [i, j] of want) queue.push(i, j);
    }
    // build a few per frame (all of them at the very start; on phones just the one you're in, so the start doesn't
    // spike memory past what an iPhone allows, and the rest stream in one a frame behind the title screen)
    let n = chunks.size === 0 ? (lowSpec ? 1 : 999) : 1, built = false;
    while (queue.length && n-- > 0) {
      built = true;
      const i = queue.shift()!, j = queue.shift()!;
      const old = chunks.get(key(i, j)), near = !wasAloft && isNear(i, j);
      if (old && old.near === near) continue;
      const { g: gr, parts } = buildChunk(i, j, near); chunks.set(key(i, j), { g: gr, i, j, near, parts }); root.add(gr);
      if (old) { root.remove(old.g); old.g.traverse(dropMesh); }
    }
    // the kit's small pieces (walks, awnings, lamps, trim paint) only close up
    for (const ch of chunks.values()) if (ch.parts.length) { const d = Math.hypot((ch.i + 0.5) * CH - x, (ch.j + 0.5) * CH - z) - CH * 0.71; for (const me of ch.parts) if (me.userData.detail) me.visible = d < 180; }
    // anything added to the city since (a landmark, a prop) gets set on the ground too; what's already settled is skipped
    if (built) settle(root);
  }

  // ---------- the spots the activities need
  const roadsBy = (name: RegExp) => D.roads.filter((r) => r.n && name.test(r.n));
  const nodeOf = (a: RegExp, b: RegExp) => {
    const A2 = new Set(roadsBy(a).flatMap((r) => [r.a, r.b]));
    for (const r of roadsBy(b)) for (const n of [r.a, r.b]) if (A2.has(n)) return { x: D.nodes[n * 2], z: D.nodes[n * 2 + 1] };
    return null;
  };
  // you start on Beale Street at Main, looking east up Beale
  const bealeMain = nodeOf(/^Beale Street$/, /^South Main Street$/) ?? { x: -4990, z: -1140 };
  const bealeSec = nodeOf(/^Beale Street$/, /^South 2nd Street$|^2nd Street$/) ?? { x: bealeMain.x + 120, z: bealeMain.z + 10 };
  const yawE = Math.atan2(bealeSec.x - bealeMain.x, bealeSec.z - bealeMain.z);
  const playerSpawn = { x: bealeMain.x + Math.sin(yawE) * 14, z: bealeMain.z + Math.cos(yawE) * 14, yaw: yawE };
  const carSpawn = { x: bealeMain.x + Math.sin(yawE) * 30 + Math.cos(yawE) * 3, z: bealeMain.z + Math.cos(yawE) * 30 - Math.sin(yawE) * 3, yaw: yawE };
  // deliveries: real named places (local spots keep their names)
  // a brand's name is its approved game name (brands.ts), never the real one
  const deliveries: Spot[] = D.pois.filter((p) => !p.b && (p.a === 'restaurant' || p.a === 'cafe' || p.a === 'bar' || p.s)).slice(0, 40).map((p) => ({ name: (gameName(p.n) ?? p.n).toUpperCase(), x: p.x, z: p.z, who: 'the counter', line: 'Right on time. Thank you!' }));
  // hydrants and curb parking along the neighborhood streets
  const hydrants: { x: number; z: number }[] = [], parking: { x: number; z: number; yaw: number }[] = [], canSpots: [number, number][] = [];
  {
    const R = T.rng(901);
    for (const r of D.roads) {
      if (r.k > 4 || r.p.length < 4) continue;
      const len = Math.hypot(r.p[2] - r.p[0], r.p[3] - r.p[1]); if (len < 40) continue;
      const ux = (r.p[2] - r.p[0]) / len, uz = (r.p[3] - r.p[1]) / len, mx = (r.p[0] + r.p[2]) / 2, mz = (r.p[1] + r.p[3]) / 2;
      const u = R();
      if (u < 0.05) hydrants.push({ x: mx + uz * (r.w / 2 + 1), z: mz - ux * (r.w / 2 + 1) });
      if (u > 0.92 && r.k === 4) parking.push({ x: mx - uz * (r.w / 2 - 1.3), z: mz + ux * (r.w / 2 - 1.3), yaw: Math.atan2(ux, uz) });
      if (u > 0.4 && u < 0.43) canSpots.push([mx - uz * (r.w / 2 + SW / 2), mz + ux * (r.w / 2 + SW / 2)]);
    }
  }
  // the river, the harbor and the lakes, for the boats and for swimming: inside a water area, or out past the riverbank.
  // Only water big enough to swim in counts: real swimming pools, and ponds and lakes of 400 m² or more. Fountains,
  // reflecting pools and the little water features in front of buildings are just for looking at (Jack, 30 Nov 2026)
  const swimmable = (a: RealData['areas'][number]) => {
    if (a.n && /fountain|reflect|water feature|cascade/i.test(a.n)) return false;
    if (a.s === 'swimming' || (a.n && /\bpool\b/i.test(a.n))) return true;
    let s = 0; const p = a.p, n = p.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i++) s += p[j * 2] * p[i * 2 + 1] - p[i * 2] * p[j * 2 + 1];
    return Math.abs(s) / 2 >= 400;
  };
  const waters = D.areas.filter((a) => a.t === 'w' && swimmable(a)).map((a) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = 0; k < a.p.length; k += 2) { x0 = Math.min(x0, a.p[k]); x1 = Math.max(x1, a.p[k]); z0 = Math.min(z0, a.p[k + 1]); z1 = Math.max(z1, a.p[k + 1]); }
    // the sheet's level as drawn above (the lowest the ground gets round its edge): where the ground's own map has no
    // water and the ground comes up to the sheet or above it, there's no water to see, so none to swim in (a stream
    // down a slope, the zoo's run behind the obelisk, had Mane swimming on dry ground)
    let lv = Infinity; for (let k = 0; k < a.p.length; k += 2) lv = Math.min(lv, surfaceY(a.p[k], a.p[k + 1]));
    return { p: a.p, x0, x1, z0, z1, lv };
  });
  // the river sheet's level (as drawn above): west of the bank line it's only the river where the ground is down at
  // that level. The plain "x < bank line" took in Riverside Drive, Tom Lee Park and the west edge of South Memphis:
  // the car wouldn't move there and Mane swam on dry land (found by the drive-around sweep)
  const riverLv = (() => { let lv = Infinity; for (let z = bz0; z <= bz1; z += 200) lv = Math.min(lv, surfaceY(bx0 + 60, z)); return Number.isFinite(lv) ? lv : 0; })();
  const waterAt = (x: number, z: number) => {
    if (x < bx0 + 300 && surfaceY(x, z) < riverLv + 0.5) return true;
    for (const w of waters) {
      if (x < w.x0 || x > w.x1 || z < w.z0 || z > w.z1) continue;
      { const sy = surfaceY(x, z); if (sy < groundY(x, z) + 0.15 && sy > w.lv - 0.05) continue; } // no water in the ground's own map, and none drawn above it
      let inside = false; const p = w.p, n = p.length / 2;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const xi = p[i * 2], zi = p[i * 2 + 1], xj = p[j * 2], zj = p[j * 2 + 1];
        if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
      }
      if (inside) return true;
    }
    return false;
  };
  stream(playerSpawn.x, playerSpawn.z);

  // for the developer inspector (?inspect): why a building has no site kit
  const heroWhy = (bi: number) => moon.replaced.has(bi) || mingle.replaced.has(bi) || mound.skip.has(bi) || amph.skip.has(bi) || court.skip.has(bi) || ballpark.skip.has(bi) || sterick.skip.has(bi) || commerce.skip.has(bi) || kingCotton.skip.has(bi) || lincoln.skip.has(bi) || horizon.skip.has(bi) || cross.skip.has(bi) || mlgw.skip.has(bi) || hundred.skip.has(bi) || peabody.skip.has(bi) || handy.skip.has(bi) || forum.skip.has(bi) || pyramid.skip.has(bi) || civil.skip.has(bi) || overton.skip.has(bi) || zoo.skip.has(bi) || oPark.skip.has(bi) || cy.skip.has(bi) ? 'hero landmark or handcrafted block'
    : kitBlocks.skip.has(bi) ? 'hand-surveyed kit block' : downtown.dressed.has(bi) ? 'dressed Downtown facade' : noCollide.has(bi) ? 'drawn by a landmark builder' : null;
  return {
    inspect: { D, sites, taken: heroWhy, areaAt: kitCity.areaAt },
    waterAt, bridgeTraffic, setVista: vista.set, floors: [...handy.floors, ...overton.floors, ...mlgw.floors],
    root, colliders: C, deliveries, canSpots: canSpots.slice(0, 100), shops: [],
    playerSpawn, carSpawn,
    runStart: { x: playerSpawn.x + 6, z: playerSpawn.z },
    pitCounter: { x: playerSpawn.x - 6, z: playerSpawn.z },
    smoke: { x: playerSpawn.x, y: -50, z: playerSpawn.z },
    animate: () => bridge.tick(),
    minimap: drawRealMap(D),
    hydrants, parking,
    wetMats: [M.asphalt, M.lot, M.walk],
    photoMaps,
    setLook: (night: number, wet: number) => {
      for (const m of Object.values(wallMat)) m.emissiveIntensity = night * 0.8;
      storeMat.emissiveIntensity = 0.08 + night * 1.1;
      lampPoolMat.opacity = night * (OLD_LOOK ? 0.7 : 0.6); lampHeadMat.emissiveIntensity = night * 3;
      downtown.setNight(night);
      fairgrounds.setNight(night);
      moon.setNight(night);
      mingle.setNight(night);
      mound.setNight(night);
      court.setNight(night);
      ballpark.setNight(night);
      sterick.setNight(night);
      commerce.setNight(night);
      hundred.setNight(night);
      kingCotton.setNight(night);
      lincoln.setNight(night);
      horizon.setNight(night);
      cross.setNight(night);
      mlgw.setNight(night);
      peabody.setNight(night);
      handy.setNight(night);
      bluff.setNight(night);
      forum.setNight(night);
      pyramid.setNight(night);
      civil.setNight(night);
      overton.setNight(night);
      zoo.setNight(night);
      cy.setNight(night);
      bridge.setNight(night);
      bridgeTraffic.setNight(night);
      vista.setNight(night);
      southUptown.setNight(night);
      kitBlocks.setNight(night);
      control?.setNight(night);
      for (const [m, c] of [[M.asphalt, '#b0b0b4'], [M.lot, '#c4c4c8'], [M.walk, '#d8d4cc']] as const) {
        m.roughness = 1 - wet * 0.72; m.color.set(c).multiplyScalar(1 - wet * 0.35);
        m.userData.rmap ??= m.roughnessMap;
        const want = wet > 0.5 ? null : m.userData.rmap;
        if (m.roughnessMap !== want) { m.roughnessMap = want; m.needsUpdate = true; }
      }
    },
    stream,
    control,
    credit: D.credit,
  };
}

// ---------- the HUD map, from the real streets
export let REAL_MAP_SCALE = 0.25;
function drawRealMap(D: RealData) {
  const [x0, z0, x1, z1] = D.box;
  const S = REAL_MAP_SCALE;
  const W = Math.ceil((x1 - x0) * S), H = Math.ceil((z1 - z0) * S);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const X = (x: number) => (x - x0) * S, Z = (z: number) => (z - z0) * S;
  g.fillStyle = '#26361e'; g.fillRect(0, 0, W, H);
  const poly = (p: number[]) => { g.beginPath(); for (let k = 0; k < p.length; k += 2) (k ? g.lineTo : g.moveTo).call(g, X(p[k]), Z(p[k + 1])); g.closePath(); };
  g.fillStyle = '#2a5a7a'; g.fillRect(0, 0, X(x0 + 300), H);
  for (const a of [...D.areas].sort((a, b) => (b.t === 'c' ? 1 : 0) - (a.t === 'c' ? 1 : 0))) { g.fillStyle = a.t === 'w' ? '#2a5a7a' : a.t === 'k' ? '#3a3a40' : a.t === 'c' ? '#3a3a34' : '#2f4a26'; poly(a.p); g.fill(); }
  g.fillStyle = '#4a4440'; for (const b of D.buildings) { if (b.h < 8 && b.r) continue; poly(b.p); g.fill(); }
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const k of [5, 4, 3, 2, 1]) {
    g.strokeStyle = k <= 2 ? '#e8e0c0' : k === 5 ? '#7a7a80' : '#c8c8d0';
    for (const r of D.roads) {
      if (r.k !== k) continue;
      g.lineWidth = Math.max(1, r.w * S * (k === 5 ? 0.7 : 1));
      g.beginPath(); for (let i = 0; i < r.p.length; i += 2) (i ? g.lineTo : g.moveTo).call(g, X(r.p[i]), Z(r.p[i + 1])); g.stroke();
    }
  }
  g.strokeStyle = '#8a5a5a'; g.lineWidth = 1.2;
  for (const r of D.rails) { g.beginPath(); for (let i = 0; i < r.p.length; i += 2) (i ? g.lineTo : g.moveTo).call(g, X(r.p[i]), Z(r.p[i + 1])); g.stroke(); }
  // outside the play area: off the map
  g.fillStyle = '#14181c'; g.beginPath(); g.rect(0, 0, W, H);
  for (let k = 0; k < D.area.length; k += 2) (k ? g.lineTo : g.moveTo).call(g, X(D.area[k]), Z(D.area[k + 1]));
  g.closePath(); g.fill('evenodd');
  return c;
}
export function setRealMapScale(s: number) { REAL_MAP_SCALE = s; }

// ---------- names for the big map
export const REAL_ZONES: [string, number, number, number?][] = [
  ['RIVERFRONT', -5380, -700], ['DOWNTOWN', -4750, -1750], ['BEALE STREET', -4760, -1060], ['SOUTH MAIN', -5000, -250],
  ['MEDICAL DISTRICT', -3300, -1300], ['MIDTOWN', -1200, -1000], ['CROSSTOWN', -2300, -1900], ['OVERTON PARK', 700, -2150],
  ['OVERTON SQUARE', 950, -600], ['COOPER-YOUNG', 700, 1150], ['THE FAIRGROUNDS', 1900, 850], ['ORANGE MOUND', 2450, 2350],
  // the fill (30 Nov): Uptown / The Pinch in the upper gap; South Memphis's neighborhoods in the lower one
  // (the fourth number, 1, means the name shows on the big map only zoomed in; it still names where Mane is)
  ['UPTOWN', -3400, -2550], ['THE PINCH', -4350, -2700, 1],
  ['FRENCH FORT', -5350, 1100, 1], ['SOULSVILLE', -2950, 1450, 1], ['ELMWOOD', -2610, 800, 1], ['GLENVIEW', -150, 2150, 1], ['SOUTH MEMPHIS', -3600, 2900, 1],
];
// broad names on the zoomed-out big map
export const REAL_WIDE: [string, number, number][] = [['SOUTH MEMPHIS', -2900, 2000]];
export function realStreetLabels(D: RealData): [string, number, number, number, number][] {
  const out: [string, number, number, number, number][] = [];
  const placed = new Map<string, [number, number][]>();
  const pieces = D.roads.filter((r) => r.n && r.k <= 4).map((r) => {
    let len = 0; for (let i = 2; i < r.p.length; i += 2) len += Math.hypot(r.p[i] - r.p[i - 2], r.p[i + 1] - r.p[i - 1]);
    return { r, len };
  }).sort((a, b) => b.len - a.len);
  for (const { r, len } of pieces) {
    if (len < 70) break;
    // the middle of the piece
    let half = len / 2, i = 2;
    for (; i < r.p.length; i += 2) { const l = Math.hypot(r.p[i] - r.p[i - 2], r.p[i + 1] - r.p[i - 1]); if (half <= l) break; half -= l; }
    i = Math.min(i, r.p.length - 2);
    const ax = r.p[i - 2], az = r.p[i - 1], bx = r.p[i], bz = r.p[i + 1], l = Math.hypot(bx - ax, bz - az) || 1;
    const x = ax + ((bx - ax) * half) / l, z = az + ((bz - az) * half) / l;
    const name = r.n!.toUpperCase().replace(/\bSTREET\b/, 'ST').replace(/\bAVENUE\b/, 'AVE').replace(/\bBOULEVARD\b/, 'BLVD').replace(/\bDRIVE\b/, 'DR').replace(/\bPARKWAY\b/, 'PKWY').replace(/^NORTH /, 'N ').replace(/^SOUTH /, 'S ').replace(/^EAST /, 'E ').replace(/^WEST /, 'W ');
    const near = placed.get(name) ?? [];
    if (near.some(([px, pz]) => Math.hypot(px - x, pz - z) < 450)) continue;
    near.push([x, z]); placed.set(name, near);
    out.push([name, x, z, Math.atan2(bz - az, bx - ax), len]);
  }
  return out;
}
