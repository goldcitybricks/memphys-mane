// The real ground of Memphis: the Chickasaw Bluff falling to the river, the Wolf River bottoms, the rail embankments
// and the gentle rises of Midtown, from the USGS 3DEP elevation model (public domain), baked by
// tools/mound/terrain_build.py into a 10 m grid.
//
// How the world sits on it: the game's logic stays flat (x, z, and a height above the local ground), so collision,
// traffic and every system keep working as they did. What changes is what you see:
// - everything built once (the streets, the buildings, the landmarks) is bent onto the ground when it is built
//   (settle): its triangles are cut along the grid's folds and every point is raised by the ground under it, so a road
//   lies exactly on the grass beside it and a wall meets the ground all along its foot;
// - everything that moves (Mane, cars, people, pickups) is raised to the ground just for the frame being drawn
//   (liftFrame, then dropFrame), and cars tip to the slope under their wheels;
// - bridges (from OpenStreetMap) carry their decks straight across from one end to the other, over the low ground
//   below, and whatever is on a deck stays on it while whatever passes underneath stays down on the ground.
// The ground is a set of flat triangles (two per grid cell), so the same height is worked out the same way everywhere.
import * as THREE from 'three';

declare const __BUILD__: string;

interface Meta { x0: number; z0: number; step: number; w: number; h: number; unit: number; base: number }
let M: Meta | null = null;
let G: Float32Array = new Float32Array(1); // the ground (a river or lake bed sits a meter under the water)
let S: Float32Array = new Float32Array(1); // the surface: the water's top where there is water, else the ground
const BED = 1.0;

export const terrainOn = () => M !== null;

// load the heightmap; on any trouble the world just stays flat
export async function loadTerrain() {
  try {
    const [meta, blob] = await Promise.all([
      fetch(`assets/mound/terrain.json?v=${__BUILD__}`).then((r) => { if (!r.ok) throw new Error('terrain ' + r.status); return r.json() as Promise<Meta>; }),
      fetch(`assets/mound/terrain.png?v=${__BUILD__}`).then((r) => { if (!r.ok) throw new Error('terrain ' + r.status); return r.blob(); }),
    ]);
    const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(bmp, 0, 0);
    const px = g.getImageData(0, 0, bmp.width, bmp.height).data;
    const n = meta.w * meta.h;
    G = new Float32Array(n); S = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const h = ((px[i * 4] << 8) + px[i * 4 + 1] - 32768) * meta.unit;
      S[i] = h; G[i] = px[i * 4 + 2] > 127 ? h - BED : h;
    }
    M = meta;
  } catch (e) {
    console.warn('flat ground:', e);
    M = null;
  }
}

// ---------- the fine tiles: where an underpass is dug, the ground there is kept on a 2 m grid (in 50 m tiles), so the
// dig can be as narrow as the street and stop at the bridge's ends. Each tile starts as the survey's own surface (the
// same flat triangles, folded the same way), so where nothing was dug the two grids agree exactly
const FS = 2, TN = 25, TS = FS * TN;
interface Tile { g: Float32Array; s: Float32Array; g0: Float32Array; sv: Float32Array }
const tiles: Tile[] = [];
let TW = 0, TH = 0, tileOf = new Int32Array(0);
function tileAt(ti: number, tj: number, make: boolean): Tile | null {
  if (ti < 0 || tj < 0 || ti >= TW || tj >= TH) return null;
  let k = tileOf[tj * TW + ti];
  if (k < 0) {
    if (!make) return null;
    const n = (TN + 1) * (TN + 1), t: Tile = { g: new Float32Array(n), s: new Float32Array(n), g0: new Float32Array(n), sv: new Float32Array(n) };
    for (let j = 0; j <= TN; j++) for (let i = 0; i <= TN; i++) { const x = M!.x0 + ti * TS + i * FS, z = M!.z0 + tj * TS + j * FS, q = j * (TN + 1) + i; t.g[q] = t.g0[q] = t.sv[q] = coarse(G, x, z); t.s[q] = coarse(S, x, z); }
    k = tiles.length; tiles.push(t); tileOf[tj * TW + ti] = k;
  }
  return tiles[k];
}
// the fine point (I, J) of the whole map: its ground, and setting it (in every tile it's a corner of)
function fineG(I: number, J: number): number {
  const ti = Math.min(TW - 1, Math.floor(I / TN)), tj = Math.min(TH - 1, Math.floor(J / TN)), t = tileAt(ti, tj, false);
  return t ? t.g[(J - tj * TN) * (TN + 1) + (I - ti * TN)] : coarse(G, M!.x0 + I * FS, M!.z0 + J * FS);
}
// the survey's ground at a fine point (kept with the tile, so it isn't worked out again and again)
function fineSv(I: number, J: number): number {
  const ti = Math.min(TW - 1, Math.floor(I / TN)), tj = Math.min(TH - 1, Math.floor(J / TN)), t = ti >= 0 && tj >= 0 ? tileAt(ti, tj, false) : null;
  return t ? t.sv[(J - tj * TN) * (TN + 1) + (I - ti * TN)] : coarse(G, M!.x0 + I * FS, M!.z0 + J * FS);
}
function setFine(I: number, J: number, y: number, fill = false) {
  for (const ti of I % TN === 0 ? [I / TN - 1, I / TN] : [Math.floor(I / TN)]) for (const tj of J % TN === 0 ? [J / TN - 1, J / TN] : [Math.floor(J / TN)]) {
    const t = tileAt(ti, tj, true); if (!t) continue;
    const q = (J - tj * TN) * (TN + 1) + (I - ti * TN);
    if (t.g[q] <= y && !fill) continue; // digs only lower the ground; a level pad (levelPad) may fill it too
    const wet = t.s[q] - t.g[q] > 0.5; t.g[q] = y; t.s[q] = wet ? Math.min(t.s[q], y + BED) : y;
  }
}
/** is this spot on a fine tile (bend cuts the ground finer there) */
const onTile = (x: number, z: number) => tiles.length > 0 && tileOf.length > 0 && (() => { const ti = Math.floor((x - M!.x0) / TS), tj = Math.floor((z - M!.z0) / TS); return ti >= 0 && tj >= 0 && ti < TW && tj < TH && tileOf[tj * TW + ti] >= 0; })();
// the retaining walls along the dug streets: [ax, az, bx, bz, foot at a, foot at b, top at a, top at b, nx, nz, under a deck]
// (real.ts draws them, and makes the ones out in the open solid)
export const dipWalls: number[][] = [];

function sample(A: Float32Array, x: number, z: number) {
  const m = M!;
  if (tiles.length) {
    const ti = Math.floor((x - m.x0) / TS), tj = Math.floor((z - m.z0) / TS);
    if (ti >= 0 && tj >= 0 && ti < TW && tj < TH) {
      const k = tileOf[tj * TW + ti];
      if (k >= 0) {
        const t = tiles[k], F = A === G ? t.g : A === S ? t.s : A === G0 ? t.g0 : null;
        if (F) {
          let fx = (x - m.x0 - ti * TS) / FS, fz = (z - m.z0 - tj * TS) / FS;
          fx = fx < 0 ? 0 : fx > TN - 1e-6 ? TN - 1e-6 : fx; fz = fz < 0 ? 0 : fz > TN - 1e-6 ? TN - 1e-6 : fz;
          const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, q = j * (TN + 1) + i;
          const h00 = F[q], h10 = F[q + 1], h01 = F[q + TN + 1], h11 = F[q + TN + 2];
          return u >= v ? h00 + u * (h10 - h00) + v * (h11 - h10) : h00 + v * (h01 - h00) + u * (h11 - h01);
        }
      }
    }
  }
  return coarse(A, x, z);
}
function coarse(A: Float32Array, x: number, z: number) {
  const m = M!;
  let fx = (x - m.x0) / m.step, fz = (z - m.z0) / m.step;
  fx = fx < 0 ? 0 : fx > m.w - 1.000001 ? m.w - 1.000001 : fx;
  fz = fz < 0 ? 0 : fz > m.h - 1.000001 ? m.h - 1.000001 : fz;
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * m.w + i;
  const h00 = A[k], h10 = A[k + 1], h01 = A[k + m.w], h11 = A[k + m.w + 1];
  // the cell's two triangles meet along the diagonal from its (0,0) corner to its (1,1) corner
  return u >= v ? h00 + u * (h10 - h00) + v * (h11 - h10) : h00 + v * (h01 - h00) + u * (h11 - h01);
}
// the ground's height
export const groundY = (x: number, z: number) => (M ? sample(G, x, z) : 0);
// where something floating or standing ends up: the water's top over water, else the ground
export const surfaceY = (x: number, z: number) => (M ? sample(S, x, z) : 0);
// the ground's slope (rise per meter east, rise per meter south), smoothed over a cell each way
export function slopeAt(x: number, z: number): [number, number] {
  if (!M) return [0, 0];
  const s = M.step;
  return [(sample(G, x + s, z) - sample(G, x - s, z)) / (2 * s), (sample(G, x, z + s) - sample(G, x, z - s)) / (2 * s)];
}

// ---------- bending built geometry onto the ground
// cut a convex polygon (each vertex a flat list of attribute values, x y z first) at every grid fold it crosses
type Vtx = number[];
const famX = (v: Vtx) => (v[0] - M!.x0) / M!.step;
const famZ = (v: Vtx) => (v[2] - M!.z0) / M!.step;
const famD = (v: Vtx) => (v[0] - M!.x0 - (v[2] - M!.z0)) / M!.step;
const fineX = (v: Vtx) => (v[0] - M!.x0) / FS;
const fineZ = (v: Vtx) => (v[2] - M!.z0) / FS;
const fineD = (v: Vtx) => (v[0] - M!.x0 - (v[2] - M!.z0)) / FS;
function cutAt(poly: Vtx[], f: (v: Vtx) => number, k: number): [Vtx[], Vtx[]] {
  const lo: Vtx[] = [], hi: Vtx[] = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n], fa = f(a) - k, fb = f(b) - k;
    if (fa <= 0) lo.push(a); if (fa >= 0) hi.push(a);
    if ((fa < 0 && fb > 0) || (fa > 0 && fb < 0)) {
      const t = fa / (fa - fb), v = new Array(a.length);
      for (let q = 0; q < a.length; q++) v[q] = a[q] + (b[q] - a[q]) * t;
      lo.push(v); hi.push(v);
    }
  }
  return [lo, hi];
}
function cutAll(polys: Vtx[][], f: (v: Vtx) => number): Vtx[][] {
  const out: Vtx[][] = [];
  for (let p of polys) {
    let lo = Infinity, hi = -Infinity;
    for (const v of p) { const x = f(v); if (x < lo) lo = x; if (x > hi) hi = x; }
    for (let k = Math.floor(lo + 1e-6) + 1; k < hi - 1e-6; k++) {
      const [a, b] = cutAt(p, f, k);
      if (a.length >= 3) out.push(a);
      p = b; if (p.length < 3) break;
    }
    if (p.length >= 3) out.push(p);
  }
  return out;
}

// the buildings' own footing: for a point on or close to a building, the height that whole building stands at, so it
// goes up as one rigid piece (the foot of its walls still meets the ground). Set by real.ts from the map's footprints
let footing: ((x: number, z: number) => number | undefined) | null = null;
export function setFooting(fn: typeof footing) { footing = fn; }
// the height the building at (x, z) stands at (its footing), if there's one there
export const footingAt = (x: number, z: number) => footing?.(x, z);
// a copy of the geometry (world coordinates) lying on the ground. Triangles bigger than `fine` meters across are
// cut along the grid so they follow the ground exactly; smaller ones just have their points raised.
// rigid (buildings): every point near a footprint is raised by that building's footing instead of the ground under
// the point. Bent point by point, a facade on a slope zigzagged and its windows and storefronts sheared (Jack, 4 Dec 2026)
// The footing is looked up once per source triangle (its middle, nudged in behind its face), so every piece of one
// wall goes up by the same building, never half by the neighbor's. A wall's foot does not stretch down to the low
// ground any more (that pulled the bottom windows tall and sheared them, Jack 5 Dec 2026): the wall stays its own size
// and a skirt below it carries the facade on down (`wrap(material)`: the texture repeats) or the bottom row of it.
export function bend(src: THREE.BufferGeometry, fine = 2.5, rigid = false, wrap: (mi: number) => boolean = () => true): THREE.BufferGeometry {
  if (!M) return src;
  const g = src.index ? src.toNonIndexed() : src;
  const names = Object.keys(g.attributes).filter((k) => k === 'position' || !(g.attributes[k] as unknown as { isInterleavedBufferAttribute?: boolean }).isInterleavedBufferAttribute);
  const at = names.map((k) => g.attributes[k] as THREE.BufferAttribute);
  // position first
  const pi = names.indexOf('position'); if (pi > 0) { [names[0], names[pi]] = [names[pi], names[0]]; [at[0], at[pi]] = [at[pi], at[0]]; }
  const sizes = at.map((a) => a.itemSize), W = sizes.reduce((a, b) => a + b, 0);
  const out: number[][] = at.map(() => []);
  const count = at[0].count;
  const vtx = (i: number) => { const v: number[] = []; for (let a = 0; a < at.length; a++) { const arr = at[a].array, s = sizes[a]; for (let q = 0; q < s; q++) v.push(arr[i * s + q]); } return v; };
  const emit = (v: Vtx) => { let o = 0; for (let a = 0; a < at.length; a++) { const s = sizes[a]; for (let q = 0; q < s; q++) out[a].push(v[o + q]); o += s; } };
  const pa = at[0].array;
  const ni = names.indexOf('normal');
  // materials by group (a box or an extruded wall with a material per side): each triangle keeps its group
  const tg = g.groups.length ? new Int32Array(Math.floor(count / 3)).fill(-1) : null;
  if (tg) for (const gr of g.groups) for (let v = gr.start; v < Math.min(count, gr.start + gr.count); v += 3) tg[Math.floor(v / 3)] = gr.materialIndex ?? 0;
  const groups: { start: number; count: number; materialIndex: number }[] = [];
  const mark = (from: number, mi: number) => {
    const to = out[0].length / 3; if (to <= from) return;
    const last = groups[groups.length - 1];
    if (last && last.materialIndex === mi && last.start + last.count === from) last.count += to - from;
    else groups.push({ start: from, count: to - from, materialIndex: mi });
  };
  const copy = (i: number) => { for (let a = 0; a < at.length; a++) { const arr = at[a].array, s = sizes[a], o = out[a]; for (let q = 0; q < s; q++) o.push(arr[i * s + q]); } };
  // per output point: the footing it goes up by (NaN: on the ground) and how (1 = level with the building,
  // 2 = a flat piece at the foot: down to the ground where it falls away)
  const vf: number[] = [], vm: number[] = [];
  let ft = NaN, wrapT = true;
  const tag = (n: number, m: number) => { for (let q = 0; q < n; q++) { vf.push(ft); vm.push(m); } };
  for (let t = 0; t + 2 < count; t += 3) {
    const mi = tg ? tg[t / 3] : 0;
    if (tg && mi < 0) continue;
    const from = out[0].length / 3;
    wrapT = wrap(mi);
    tri(t);
    if (tg) mark(from, mi);
  }
  function footAt(t: number) {
    if (!rigid || !footing) return NaN;
    const cx = (pa[t * 3] + pa[t * 3 + 3] + pa[t * 3 + 6]) / 3, cz = (pa[t * 3 + 2] + pa[t * 3 + 5] + pa[t * 3 + 8]) / 3;
    // in behind the face (a wall's normal points out of its building), else the middle itself
    const ux = pa[t * 3 + 3] - pa[t * 3], uy = pa[t * 3 + 4] - pa[t * 3 + 1], uz = pa[t * 3 + 5] - pa[t * 3 + 2];
    const wx = pa[t * 3 + 6] - pa[t * 3], wy = pa[t * 3 + 7] - pa[t * 3 + 1], wz = pa[t * 3 + 8] - pa[t * 3 + 2];
    let nx = uy * wz - uz * wy, nz = ux * wy - uy * wx; const l = Math.hypot(nx, nz);
    if (l > 1e-6) { nx /= l; nz /= l; const f = footing(cx - nx * 0.3, cz - nz * 0.3); if (f !== undefined) return f; }
    const f = footing(cx, cz);
    return f === undefined ? NaN : f;
  }
  function tri(t: number) {
    const x0 = pa[t * 3], x1 = pa[t * 3 + 3], x2 = pa[t * 3 + 6], z0 = pa[t * 3 + 2], z1 = pa[t * 3 + 5], z2 = pa[t * 3 + 8];
    ft = footAt(t);
    const y0 = pa[t * 3 + 1], y1 = pa[t * 3 + 4], y2 = pa[t * 3 + 7];
    // upright (a wall): its height spread is big next to how much it lies flat
    const ex = Math.max(x0, x1, x2) - Math.min(x0, x1, x2), ez = Math.max(z0, z1, z2) - Math.min(z0, z1, z2);
    const ux = x1 - x0, uy = y1 - y0, uz = z1 - z0, wx = x2 - x0, wy = y2 - y0, wz = z2 - z0;
    const ny = uz * wx - ux * wz, nl = Math.hypot(uy * wz - uz * wy, ny, ux * wy - uy * wx) || 1;
    const wall = !isNaN(ft) && Math.abs(ny / nl) < 0.2;
    const mode = isNaN(ft) ? 0 : wall ? 1 : 2;
    // (on a fine tile, where a street was dug, the ground folds every 2 m: cut finer there)
    // (a rigid building goes up by its footing, not point by point: no need)
    const tile = !rigid && tiles.length > 0 && (onTile(x0, z0) || onTile(x1, z1) || onTile(x2, z2) || onTile((x0 + x1 + x2) / 3, (z0 + z1 + z2) / 3));
    const f = tile ? Math.min(fine, FS * 0.6) : fine;
    if (ex < f && ez < f) { copy(t); copy(t + 1); copy(t + 2); tag(3, mode); if (wall) skirt(vtx(t), vtx(t + 1), vtx(t + 2)); return; }
    const A = vtx(t), B = vtx(t + 1), C = vtx(t + 2);
    let polys: Vtx[][] = [[A, B, C]];
    polys = cutAll(polys, famX); polys = cutAll(polys, famZ); polys = cutAll(polys, famD);
    if (tiles.length && !rigid) {
      // each piece of a coarse cell that lies on a tile is cut along the fine folds too
      const out: Vtx[][] = [];
      for (const pg of polys) {
        let cx = 0, cz = 0; for (const v of pg) { cx += v[0]; cz += v[2]; }
        if (!onTile(cx / pg.length, cz / pg.length)) { out.push(pg); continue; }
        let q = [pg]; q = cutAll(q, fineX); q = cutAll(q, fineZ); q = cutAll(q, fineD);
        out.push(...q);
      }
      polys = out;
    }
    for (const p of polys) for (let k = 1; k + 1 < p.length; k++) { emit(p[0]); emit(p[k]); emit(p[k + 1]); tag(3, mode); if (wall) skirt(p[0], p[k], p[k + 1]); }
  }
  // below a wall piece whose bottom edge stands on its building's foot (y 0) where the ground is lower: a skirt down
  // into the ground, the facade carried on down past the edge at the same scale (or its bottom row, not repeating)
  function skirt(a: Vtx, b: Vtx, c: Vtx) {
    const vs = [a, b, c];
    for (let e = 0; e < 3; e++) {
      const P = vs[e], Q = vs[(e + 1) % 3], T = vs[(e + 2) % 3];
      if (Math.abs(P[1]) > 0.05 || Math.abs(Q[1]) > 0.05 || T[1] < 0.3) continue;
      const dp = ft - sample(G, P[0], P[2]) + 0.3, dq = ft - sample(G, Q[0], Q[2]) + 0.3;
      if (dp < 0.35 && dq < 0.35) return;
      // how each value changes going down the wall: from the edge under T up to T
      const hx = Q[0] - P[0], hz = Q[2] - P[2], hl = hx * hx + hz * hz || 1;
      const s = Math.max(0, Math.min(1, ((T[0] - P[0]) * hx + (T[2] - P[2]) * hz) / hl)), hy = T[1] - (P[1] + (Q[1] - P[1]) * s);
      const down = (V: Vtx, d: number) => {
        const o = V.slice(); o[1] = V[1] - Math.max(0, d);
        if (wrapT) for (let k = 3; k < o.length; k++) { const under = P[k] + (Q[k] - P[k]) * s; o[k] = V[k] - ((T[k] - under) / hy) * Math.max(0, d); }
        if (ni >= 0) { const o3 = 3 + sizes.slice(1, ni).reduce((x, y) => x + y, 0); o[o3] = V[o3]; o[o3 + 1] = V[o3 + 1]; o[o3 + 2] = V[o3 + 2]; }
        return o;
      };
      const Pb = down(P, dp), Qb = down(Q, dq);
      emit(Q); emit(P); emit(Pb); emit(Q); emit(Pb); emit(Qb); tag(6, 1);
      return;
    }
  }
  void W;
  const ng = new THREE.BufferGeometry();
  const P = out[0];
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], z = P[i + 2], m = vm[i / 3];
    const f = m ? vf[i / 3] : undefined;
    // (a flat piece at the foot, a stoop, reaches down to the ground where it falls away)
    P[i + 1] += f === undefined ? sample(G, x, z) : m === 2 && P[i + 1] < 0.05 ? Math.min(f, sample(G, x, z)) : f;
    if (ni >= 0 && f === undefined) {
      // the normal follows the slope: a flat face tips with the ground, a wall stays upright
      const N = out[ni], [gx, gz] = slopeAt(x, z), ny = N[i + 1];
      const nx = N[i] - gx * ny, nz = N[i + 2] - gz * ny, l = Math.hypot(nx, ny, nz) || 1;
      N[i] = nx / l; N[i + 1] = ny / l; N[i + 2] = nz / l;
    }
  }
  names.forEach((k, a) => ng.setAttribute(k, new THREE.Float32BufferAttribute(out[a], sizes[a])));
  for (const gr of groups) ng.addGroup(gr.start, gr.count, gr.materialIndex);
  ng.computeBoundingSphere(); ng.computeBoundingBox();
  return ng;
}

const isIdentity = (m: THREE.Matrix4) => { const e = m.elements; return e[0] === 1 && e[5] === 1 && e[10] === 1 && e[1] === 0 && e[2] === 0 && e[4] === 0 && e[6] === 0 && e[8] === 0 && e[9] === 0 && e[12] === 0 && e[13] === 0 && e[14] === 0; };
const box = new THREE.Box3();
// does this material's picture repeat up and down (a facade), or is it one cell of an atlas (storefront signs)?
const wrapOf = (m: THREE.Mesh) => (mi: number) => {
  const mt = (Array.isArray(m.material) ? m.material[mi] : m.material) as THREE.MeshStandardMaterial | undefined;
  return !!mt?.map && mt.map.wrapT === THREE.RepeatWrapping;
};
// one piece inside something bent in place, raised by the ground under it (worked out in world space)
function raise(c: THREE.Object3D) {
  if (!c.parent) return;
  const p = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld);
  p.y += sample(G, p.x, p.z);
  c.position.copy(c.parent.worldToLocal(p));
  c.updateMatrix(); c.updateMatrixWorld(true);
}
// sit a built thing on the ground, once. Merged meshes in world coordinates are bent onto it; a thing standing on
// its own spot (a sign, a statue, a whole little building) is raised as one piece, by the low side of its footprint,
// so it never floats. Marked userData.abs: already placed at its true height (bridges, water), left alone.
export function settle(o: THREE.Object3D) {
  if (!M || o.userData.settled || o.userData.abs) return;
  o.updateMatrixWorld(true);
  visit(o);
  function visit(n: THREE.Object3D) {
    if (n.userData.settled || n.userData.abs) return;
    const ident = isIdentity(n.matrixWorld);
    const mesh = n as THREE.Mesh;
    if (ident && (mesh as unknown as THREE.InstancedMesh).isInstancedMesh) {
      const im = n as THREE.InstancedMesh, e = im.instanceMatrix.array as Float32Array;
      for (let i = 0; i < im.count; i++) e[i * 16 + 13] += sample(G, e[i * 16 + 12], e[i * 16 + 14]);
      im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.computeBoundingBox?.();
      n.userData.settled = true; return;
    }
    if (ident && (mesh.isMesh || (n as THREE.LineSegments).isLine || (n as THREE.Points).isPoints) && mesh.geometry) {
      mesh.geometry = bend(mesh.geometry, mesh.isMesh ? 2.5 : 1e9, !!n.userData.rigid, wrapOf(mesh));
      n.userData.settled = true;
      for (const c of n.children) visit(c);
      return;
    }
    // a plain group: look inside (every time, so pieces added to it later get settled too)
    if (ident || (n as THREE.Scene).isScene) { for (const c of n.children) visit(c); return; }
    // a piece standing on its own spot
    box.setFromObject(n);
    if (!box.isEmpty() && (box.max.x - box.min.x > 8 || box.max.z - box.min.z > 8)) {
      // something big built in place (a row of storefronts, a stadium): bent onto the ground like the streets, so it
      // meets the walls and sidewalks around it all along its length
      n.traverse((c) => {
        const me = c as THREE.Mesh;
        if ((me as unknown as THREE.InstancedMesh).isInstancedMesh || (c as THREE.Sprite).isSprite) { raise(c); return; }
        if (!(me.isMesh || (c as THREE.Line).isLine) || !me.geometry || c.userData.abs) return;
        const w = me.matrixWorld, g = me.geometry.clone().applyMatrix4(w);
        const bent = bend(g, me.isMesh ? 2.5 : 1e9, !!(c.userData.rigid || n.userData.rigid), wrapOf(me)); bent.applyMatrix4(new THREE.Matrix4().copy(w).invert());
        bent.computeBoundingSphere(); me.geometry = bent;
      });
      n.userData.settled = true; return;
    }
    let y: number;
    if (box.isEmpty()) { const p = new THREE.Vector3().setFromMatrixPosition(n.matrixWorld); y = sample(G, p.x, p.z); }
    else {
      const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
      y = sample(G, cx, cz);
      if (box.max.x - box.min.x > 3 || box.max.z - box.min.z > 3) for (const [x, z] of [[box.min.x, box.min.z], [box.max.x, box.min.z], [box.min.x, box.max.z], [box.max.x, box.max.z]]) y = Math.min(y, sample(G, x, z));
    }
    // the lift is in world space; the parent chain above is plain (or it would have been bent as one piece)
    n.position.y += y;
    n.updateMatrix(); n.updateMatrixWorld(true);
    n.userData.settled = true;
  }
}

// ---------- bridges: decks carried across from one end to the other
interface Deck { ax: number; az: number; ay: number; bx: number; bz: number; by: number; hw: number; id: number }
let deckIds = 0;
const DCELL = 40;
const decks = new Map<number, Deck[]>();
const dkey = (i: number, j: number) => i * 100003 + j;
// the deck heights for every bridge piece of road (by road index) and rail (by rail index): one per point of its line
export const roadDeck = new Map<number, number[]>();
export const railDeck = new Map<number, number[]>();
// junctions in the middle of a bridge (every road there is a bridge): their deck height
export const nodeDeck = new Map<number, number>();

// one deck: a line of points, a deck height per point, half its width. setupDecks adds the map's bridges; a landmark
// bridge built by hand (bridge.ts) adds its own after that
export function addDeck(p: number[], ys: number[], hw: number) {
  const id = deckIds++;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const d: Deck = { ax: p[i], az: p[i + 1], ay: ys[i / 2], bx: p[i + 2], bz: p[i + 3], by: ys[i / 2 + 1], hw, id };
    const i0 = Math.floor((Math.min(d.ax, d.bx) - hw) / DCELL), i1 = Math.floor((Math.max(d.ax, d.bx) + hw) / DCELL);
    const j0 = Math.floor((Math.min(d.az, d.bz) - hw) / DCELL), j1 = Math.floor((Math.max(d.az, d.bz) + hw) / DCELL);
    for (let a = i0; a <= i1; a++) for (let b = j0; b <= j1; b++) { const k = dkey(a, b); (decks.get(k) ?? decks.set(k, []).get(k)!).push(d); }
  }
}

const SIDEWALK = 2.6; // real.ts's sidewalk width
// the point and heading at arc length s along a line (L: arc length at each point)
function along2(p: number[], L: number[], s: number): [number, number, number, number] {
  let i = 0; while (i + 2 < L.length && L[i + 1] < s) i++;
  const ax = p[i * 2], az = p[i * 2 + 1], ex = p[i * 2 + 2], ez = p[i * 2 + 3], l = Math.hypot(ex - ax, ez - az) || 1, t = Math.max(0, Math.min(1, (s - L[i]) / l));
  return [ax + (ex - ax) * t, az + (ez - az) * t, (ex - ax) / l, (ez - az) / l];
}
// dig one cut into the fine tiles: every fine point within its half width (and a bit) goes down to the height wanted
// at that spot along it, but never below what a bridge's end there allows (guard)
function digCut(q: { p: number[]; L: number[]; c: number; cw: number; road: number; want: Float32Array; lo?: number; hi?: number }, guard: (x: number, z: number) => number, held?: (by: number) => void, keep?: (x: number, z: number, self: number) => number) {
  // (past the wall line the ground climbs back up steeply, along the cut: a clean bank behind the wall, not a stair
  // step at every fine point the cut's edge happens to cross)
  const m = M!, p = q.p, W = q.c + 0.7, R = W + 3;
  const wantAt = (s: number) => { const f = Math.max(0, Math.min(q.want.length - 1.001, s / FS)), k = Math.floor(f); return q.want[k] + (q.want[k + 1] - q.want[k]) * (f - k); };
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], ex = p[i + 2], ez = p[i + 3], dx = ex - ax, dz = ez - az, l2 = dx * dx + dz * dz || 1, sl = Math.sqrt(l2);
    // (in short pieces, and only where the cut is dug at all: a long track is dug for a few hundred meters of it)
    const nP = Math.max(1, Math.ceil(sl / 8));
    for (let pc = 0; pc < nP; pc++) {
    const f0 = pc / nP, f1 = (pc + 1) / nP, s0 = q.L[i / 2] + f0 * sl, s1 = q.L[i / 2] + f1 * sl;
    // (and only where it changed since it was last dug: the ramp's reach, a street pulled down further)
    const r0 = Math.floor(s0 / FS) - 1, r1 = Math.ceil(s1 / FS) + 1;
    if (q.lo !== undefined && (r1 < q.lo - 2 || r0 > (q.hi ?? 1e9) + 2)) continue;
    let wmin = Infinity; for (let k = Math.max(0, r0); k <= Math.min(q.want.length - 1, r1); k++) wmin = Math.min(wmin, q.want[k]);
    // (wanted no lower than the ground here: nothing to dig)
    if (!isFinite(wmin) || wmin > coarse(G, ax + dx * (f0 + f1) / 2, az + dz * (f0 + f1) / 2) + 4) continue;
    const px0 = ax + dx * f0, pz0 = az + dz * f0, px1 = ax + dx * f1, pz1 = az + dz * f1;
    const J0 = Math.ceil((Math.min(pz0, pz1) - R - m.z0) / FS), J1 = Math.floor((Math.max(pz0, pz1) + R - m.z0) / FS);
    for (let J = Math.max(0, J0); J <= J1; J++) {
      // (this row's stretch across the piece's corridor)
      const zr = m.z0 + J * FS; let xa = Infinity, xb = -Infinity;
      for (let u = 0; u <= 4; u++) { const cx2 = px0 + ((px1 - px0) * u) / 4, cz2 = pz0 + ((pz1 - pz0) * u) / 4, h = R * R - (zr - cz2) * (zr - cz2); if (h < 0) continue; const r2 = Math.sqrt(h); xa = Math.min(xa, cx2 - r2); xb = Math.max(xb, cx2 + r2); }
      if (xa > xb) continue;
      const I0 = Math.ceil((xa - m.x0) / FS) - 1, I1 = Math.floor((xb - m.x0) / FS) + 1;
      for (let I = Math.max(0, I0); I <= I1; I++) {
      const x = m.x0 + I * FS, z = m.z0 + J * FS, tr = ((x - ax) * dx + (z - az) * dz) / l2, t = Math.max(0, Math.min(1, tr));
      // (each fine point once: by the piece its foot on the line falls in)
      if ((pc > 0 && tr < f0) || (pc < nP - 1 && tr >= f1)) continue;
      const lat = Math.hypot(x - ax - dx * t, z - az - dz * t); if (lat > R) continue;
      let w = wantAt(q.L[i / 2] + t * Math.sqrt(l2)); if (!isFinite(w)) continue;
      w += 3 * Math.max(0, lat - W);
      if (w >= fineG(I, J) - 0.01) continue; // (already that low: the floors below can only raise it)
      // (past its own lanes, the dig stops short of a street kept up beside it)
      if (keep && lat > q.cw + 0.5) w = Math.max(w, keep(x, z, q.road));
      const gw = guard(x, z); if (gw > w + 1) held?.(gw - w); w = Math.max(w, gw);
      if (w >= fineG(I, J) - 0.01) continue;
      if (w < fineG(I, J) - 0.01) setFine(I, J, w);
      }
    }
    }
  }
}
// ---------- bridges too short for what runs under them. The map's bridge often stops right at the street it crosses
// (or a ramp from it runs down beside the street below), so there's nowhere to dig under its end without leaving the
// end in mid air. prepareDecks works the digs out once, finds every end that held a dig up, and fixes the map before
// the city is built: a bridge that ends on the street it crosses is carried on along the road it lands on until it's
// past that street; a short street from a bridge's end down into a dug one becomes a ramp, a deck down to the dip.
// Then setupDecks runs on the fixed map.
const heldEnds = new Map<number, number>(); // bridge end node -> how far it held a dig up
const feet = new Map<number, number>(); // the foot of a ramp: down in the dip, at the dug ground's height
let lastCuts: Map<string, { p: number[]; L: number[]; c: number; cw: number; want: Float32Array; road: number }> = new Map();
export function prepareDecks(D: DeckData) {
  feet.clear();
  setupDecks(D, true);
  if (!M || !heldEnds.size) return;
  const lenOf = (p: number[]) => { const L = [0]; for (let i = 2; i < p.length; i += 2) L.push(L[L.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])); return L; };
  const at = new Map<number, number[]>(); D.roads.forEach((r, i) => { for (const n of [r.a, r.b]) (at.get(n) ?? at.set(n, []).get(n)!).push(i); });
  // is a spot inside a dig (a street or track other than `skip`, dug more than half a meter there)
  const inDig = (x: number, z: number, skip: number) => {
    for (const q of lastCuts.values()) {
      if (q.road === skip && skip >= 0) continue;
      for (let i = 0; i + 3 < q.p.length; i += 2) {
        const ax = q.p[i], az = q.p[i + 1], dx = q.p[i + 2] - ax, dz = q.p[i + 3] - az, l2 = dx * dx + dz * dz || 1;
        if (Math.abs(x - ax) > 40 + Math.abs(dx) || Math.abs(z - az) > 40 + Math.abs(dz)) continue;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
        if (Math.hypot(x - ax - dx * t, z - az - dz * t) > q.c + 1) continue;
        const sA = q.L[i / 2] + t * Math.sqrt(l2), f = Math.max(0, Math.min(q.want.length - 1.001, sA / FS)), k = Math.floor(f), w = q.want[k] + (q.want[k + 1] - q.want[k]) * (f - k);
        if (isFinite(w) && w < coarse(G, x, z) - 0.5) return true;
      }
    }
    return false;
  };
  const split: { ri: number; n: number; s: number }[] = [], ramps = new Set<number>();
  for (const n of heldEnds.keys()) {
    const ground = (at.get(n) ?? []).filter((i) => !D.roads[i].b2);
    if (!ground.length) continue;
    if (ground.length === 1) {
      // carried on along the one road it lands on: to 5 m past the last of the dig there
      const ri = ground[0], r = D.roads[ri], p = r.a === n ? r.p : rev(r.p), L = lenOf(p), T = L[L.length - 1];
      let last = -1;
      for (let s2 = 0; s2 <= Math.min(T, 90); s2 += 2) { const [x, z] = along2(p, L, s2); if (inDig(x, z, ri)) last = s2; }
      if (last < 0) continue;
      split.push({ ri, n, s: last + 6 });
      continue;
    }
    // at a junction: each short street from it that goes down into a dig is a ramp
    for (const ri of ground) {
      const r = D.roads[ri], m = r.a === n ? r.b : r.a, p = r.a === n ? r.p : rev(r.p), L = lenOf(p), T = L[L.length - 1];
      if (T > 160) continue;
      const fx = D.nodes[m * 2], fz = D.nodes[m * 2 + 1], foot = sample(G, fx, fz);
      if (coarse(G, fx, fz) - foot < 1 || !inDig(fx, fz, ri)) continue;
      ramps.add(ri); feet.set(m, foot);
    }
  }
  // a short street from a bridge's end that the dig still leaves steep or leaning (squeezed between the bridge's end
  // and a dug street beside it): it's carried as a deck too, from the bridge's end to its other end (down in the dip
  // if that's dug)
  const pinnedNodes = new Set<number>(); D.roads.forEach((r, i) => { if (r.b2 && roadDeck.has(i)) for (const n of [r.a, r.b]) if (!nodeDeck.has(n)) pinnedNodes.add(n); });
  for (const n of pinnedNodes) for (const ri of at.get(n) ?? []) {
    const r = D.roads[ri]; if (r.b2 || ramps.has(ri)) continue;
    const L = lenOf(r.p), T = L[L.length - 1]; if (T > 90) continue;
    let bad = false;
    for (let s2 = FS, py = sample(G, r.p[0], r.p[1]), p0 = coarse(G, r.p[0], r.p[1]); s2 <= T + 0.01 && !bad; s2 += FS) {
      const [x, z, ux, uz] = along2(r.p, L, Math.min(s2, T)), y = sample(G, x, z), y0 = coarse(G, x, z), hw = r.w / 2;
      const lean = Math.abs(sample(G, x - uz * hw, z + ux * hw) - sample(G, x + uz * hw, z - ux * hw)) / (2 * hw);
      const lean0 = Math.abs(coarse(G, x - uz * hw, z + ux * hw) - coarse(G, x + uz * hw, z - ux * hw)) / (2 * hw);
      bad = Math.abs(y - py) / FS > Math.max(0.2, Math.abs(y0 - p0) / FS + 0.05) || lean > Math.max(0.15, lean0 + 0.05);
      py = y; p0 = y0;
    }
    if (!bad) continue;
    ramps.add(ri);
    const m = r.a === n ? r.b : r.a, fx = D.nodes[m * 2], fz = D.nodes[m * 2 + 1], foot = sample(G, fx, fz);
    if (coarse(G, fx, fz) - foot > 0.3) feet.set(m, foot);
  }
  for (const ri of ramps) D.roads[ri].b2 = 1;
  for (const { ri, n, s: s0 } of split) {
    const r = D.roads[ri], fwd = r.a === n, p = fwd ? r.p : rev(r.p), L = lenOf(p), T = L[L.length - 1];
    if (s0 >= T - 4) { r.b2 = 1; continue; }
    // a new junction where the bridge comes down: the first piece is bridge, the rest the road as it was
    const [x, z] = along2(p, L, s0); let k = 1; while (k < L.length - 1 && L[k] <= s0) k++;
    const a = [...p.slice(0, k * 2), x, z], b = [x, z, ...p.slice(k * 2)], m = D.nodes.length / 2;
    D.nodes.push(x, z);
    const deckPart = { ...r, p: fwd ? a : rev(a), a: fwd ? n : m, b: fwd ? m : n, b2: 1 as const };
    const rest = { ...r, p: fwd ? b : rev(b), a: fwd ? m : r.a, b: fwd ? r.b : m };
    D.roads[ri] = rest; D.roads.push(deckPart);
  }
}
const rev = (p: number[]) => { const o: number[] = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; };
interface DeckData { nodes: number[]; roads: { a: number; b: number; p: number[]; w: number; k: number; b2?: 1; n?: string }[]; rails: { p: number[]; b?: 1; t?: number }[] }
export function setupDecks(D: DeckData, quick = false) {
  decks.clear(); roadDeck.clear(); railDeck.clear(); nodeDeck.clear();
  tiles.length = 0; dipWalls.length = 0; G0 = null;
  if (!M) return;
  TW = Math.ceil(((M.w - 1) * M.step) / TS); TH = Math.ceil(((M.h - 1) * M.step) / TS); tileOf = new Int32Array(TW * TH).fill(-1);
  // every road by the tiles its line (and sidewalks) passes over, so the digs only look at the streets near them
  const roadsIn = new Map<number, number[]>();
  D.roads.forEach((r, i) => {
    const R = r.w / 2 + SIDEWALK + 1;
    for (let k = 0; k + 3 < r.p.length; k += 2) {
      const i0 = Math.floor((Math.min(r.p[k], r.p[k + 2]) - R - M!.x0) / TS), i1 = Math.floor((Math.max(r.p[k], r.p[k + 2]) + R - M!.x0) / TS);
      const j0 = Math.floor((Math.min(r.p[k + 1], r.p[k + 3]) - R - M!.z0) / TS), j1 = Math.floor((Math.max(r.p[k + 1], r.p[k + 3]) + R - M!.z0) / TS);
      for (let a = i0; a <= i1; a++) for (let b = j0; b <= j1; b++) { const kk = b * 100003 + a, l = roadsIn.get(kk) ?? roadsIn.set(kk, []).get(kk)!; if (l[l.length - 1] !== i) l.push(i); }
    }
  });
  // the roads over any of the tiles made so far
  const nearTiles = () => { const out = new Set<number>(); for (let tj = 0; tj < TH; tj++) for (let ti = 0; ti < TW; ti++) if (tileOf[tj * TW + ti] >= 0) for (const i of roadsIn.get(tj * 100003 + ti) ?? []) out.add(i); return [...out].sort((a, b) => a - b); };
  const len = (p: number[]) => { const L = [0]; for (let i = 2; i < p.length; i += 2) L.push(L[L.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])); return L; };
  // which junctions touch ground (a road that isn't a bridge): those hold the deck's ends at the ground
  const onGround = new Set<number>(), bridgeAt = new Map<number, number[]>();
  D.roads.forEach((r, i) => {
    if (!r.b2) { onGround.add(r.a); onGround.add(r.b); return; }
    for (const n of [r.a, r.b]) (bridgeAt.get(n) ?? bridgeAt.set(n, []).get(n)!).push(i);
  });
  const H = new Map<number, number>();
  for (const n of bridgeAt.keys()) H.set(n, feet.get(n) ?? sample(G, D.nodes[n * 2], D.nodes[n * 2 + 1]));
  // the junctions out on a bridge take the average of their neighbors along it, weighted by nearness: a straight run
  // between the two ends (and the top of a long ramp where pieces meet in the air)
  const free = [...bridgeAt.keys()].filter((n) => !onGround.has(n));
  const roadLen = new Map<number, number>();
  for (const n of free) for (const ri of bridgeAt.get(n)!) if (!roadLen.has(ri)) { const L = len(D.roads[ri].p); roadLen.set(ri, Math.max(1, L[L.length - 1])); }
  // a bridge with no end on the ground (cut off at the edge of the map): hold it at its highest end
  const comp = new Map<number, number>();
  for (const n of bridgeAt.keys()) {
    if (comp.has(n)) continue;
    const stack = [n], list: number[] = []; comp.set(n, n);
    while (stack.length) { const c = stack.pop()!; list.push(c); for (const ri of bridgeAt.get(c)!) { const r = D.roads[ri]; for (const m of [r.a, r.b]) if (!comp.has(m)) { comp.set(m, n); stack.push(m); } } }
    if (!list.some((c) => onGround.has(c))) { const top = Math.max(...list.map((c) => H.get(c)!)); for (const c of list) { H.set(c, top); onGround.add(c); } }
  }
  for (let it = 0; it < 400; it++) {
    for (const n of free) {
      if (onGround.has(n)) continue;
      let s = 0, w = 0;
      for (const ri of bridgeAt.get(n)!) { const r = D.roads[ri], m = r.a === n ? r.b : r.a; if (m === n) continue; const k = 1 / roadLen.get(ri)!; s += H.get(m)! * k; w += k; }
      if (w > 0) H.set(n, s / w);
    }
  }
  for (const n of free) if (!onGround.has(n)) nodeDeck.set(n, H.get(n)!);
  // a straight run between the two ends, never under the ground it crosses: not at its points, and not between them
  // either (a point out on the span is raised where the ground rises over the straight line from it to the next)
  const along = (p: number[], ya: number, yb: number) => {
    const L = len(p), T = L[L.length - 1] || 1, ys = L.map((l, i) => Math.max(ya + ((yb - ya) * l) / T, sample(G, p[i * 2], p[i * 2 + 1])));
    for (let i = 0; i + 1 < ys.length; i++) {
      const sl = L[i + 1] - L[i], n = Math.ceil(sl / 2); let over = 0;
      for (let q = 1; q < n; q++) { const t = q / n; over = Math.max(over, sample(G, p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * t, p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * t) + 0.05 - (ys[i] + (ys[i + 1] - ys[i]) * t)); }
      if (over <= 0) continue;
      if (i > 0) ys[i] += over; if (i + 1 < ys.length - 1) ys[i + 1] += over;
    }
    return ys;
  };
  // (a city street's deck carries its sidewalks across too: real.ts draws them)
  D.roads.forEach((r, i) => { if (!r.b2) return; const ys = along(r.p, H.get(r.a)!, H.get(r.b)!); roadDeck.set(i, ys); addDeck(r.p, ys, r.w / 2 + (r.k <= 4 ? SIDEWALK + 0.3 : 0.6)); });
  // the rail bridges: the same, with their ends joined where they meet. A long viaduct comes in the map as several
  // bridge pieces end to end; on its own each one ran from the ground at one end to the ground at the other, so the
  // track dipped to the street at every joint out in the air and the trains rode down onto the road and back up
  {
    const rk = (x: number, z: number) => `${Math.round(x / 3)},${Math.round(z / 3)}`;
    const ends = new Map<string, { ri: number; bridge: boolean }[]>();
    const endKeys = (p: number[]) => [rk(p[0], p[1]), rk(p[p.length - 2], p[p.length - 1])];
    D.rails.forEach((r, ri) => { if (r.p.length < 4) return; for (const k of endKeys(r.p)) (ends.get(k) ?? ends.set(k, []).get(k)!).push({ ri, bridge: !!r.b }); });
    const RH = new Map<string, number>(), ground = new Set<string>(), rlen = new Map<number, number>();
    D.rails.forEach((r, ri) => {
      if (!r.b || r.p.length < 4) return;
      const L = len(r.p); rlen.set(ri, Math.max(1, L[L.length - 1]));
      endKeys(r.p).forEach((k, e) => {
        if (!RH.has(k)) RH.set(k, sample(G, r.p[e ? r.p.length - 2 : 0], r.p[e ? r.p.length - 1 : 1]));
        // an end on plain track (or the end of the line) sits on the ground; one that only meets more bridge is free
        const here = ends.get(k)!;
        if (here.some((o) => !o.bridge) || here.length < 2) ground.add(k);
      });
    });
    // a viaduct with no end on the ground (cut off at the map's edge): held at its highest end
    const nbr = (k: string) => ends.get(k)!.filter((o) => o.bridge).map((o) => { const p = D.rails[o.ri].p, [a, b] = endKeys(p); return { k: a === k ? b : a, w: 1 / rlen.get(o.ri)! }; });
    const seen = new Set<string>();
    for (const k0 of RH.keys()) {
      if (seen.has(k0)) continue;
      const list: string[] = [], st = [k0]; seen.add(k0);
      while (st.length) { const c = st.pop()!; list.push(c); for (const { k } of nbr(c)) if (!seen.has(k)) { seen.add(k); st.push(k); } }
      if (!list.some((c) => ground.has(c))) { const top = Math.max(...list.map((c) => RH.get(c)!)); for (const c of list) { RH.set(c, top); ground.add(c); } }
    }
    for (let it = 0; it < 300; it++) for (const k of RH.keys()) {
      if (ground.has(k)) continue;
      let sm = 0, w = 0; for (const o of nbr(k)) { if (o.k === k) continue; sm += RH.get(o.k)! * o.w; w += o.w; }
      if (w > 0) RH.set(k, sm / w);
    }
    D.rails.forEach((r, i) => {
      if (!r.b || r.p.length < 4) return; const [a, b] = endKeys(r.p);
      const ys = along(r.p, RH.get(a)!, RH.get(b)!); railDeck.set(i, ys); addDeck(r.p, ys, 2.4);
    });
  }
  // ---------- underpasses: where a street or track runs under a bridge, it's dug down so there's room under the slab
  // (the survey's 10 m grid rounds off the real cuts). The dig is kept on the fine 2 m tiles (below), only as wide as
  // the street and its sidewalks, with a retaining wall each side, easing back up at an 8% grade along the street. A
  // street that meets a dug one inside its dip goes down with it and climbs back out the same way, so a crossing in the
  // dip is level and nothing leans. A bridge's end on the ground is never dug out from under it (that was the deck
  // ending in mid air over a pit, and the trench's edge bleeding 10 m out across the streets beside it)
  const GRADE = 0.08, m = M;
  const sw = (k: number) => (k <= 4 ? SIDEWALK + 0.4 : 1.2);
  // a deck's ends on the ground: the abutments. Behind one (on the street leading onto the bridge) nothing is dug; in
  // front of it, under the deck, the ground drops away steeply (the abutment's face)
  const pins: { x: number; z: number; ux: number; uz: number; y: number; hw: number; n: number }[] = [];
  D.roads.forEach((r, i) => {
    if (!r.b2) return; const ys = roadDeck.get(i)!, p = r.p, L = p.length;
    for (const [n, e] of [[r.a, 0], [r.b, 1]] as const) {
      if (nodeDeck.has(n)) continue;
      const x = e ? p[L - 2] : p[0], z = e ? p[L - 1] : p[1], x2 = e ? p[L - 4] : p[2], z2 = e ? p[L - 3] : p[3], l = Math.hypot(x2 - x, z2 - z) || 1;
      pins.push({ x, z, ux: (x2 - x) / l, uz: (z2 - z) / l, y: e ? ys[ys.length - 1] : ys[0], hw: r.w / 2 + sw(r.k) + 1.5, n });
    }
  });
  const pinned = new Map<number, number>(); for (const q of pins) pinned.set(q.n, Math.max(pinned.get(q.n) ?? -Infinity, q.y));
  // (a bridge's end that held a dig up by more than a meter: prepareDecks lengthens that bridge or makes a ramp of it)
  heldEnds.clear();
  const hold = (by: number) => { if (holder) heldEnds.set(holder.n, Math.max(heldEnds.get(holder.n) ?? 0, by)); };
  let holder: (typeof pins)[number] | null = null;
  const pinGrid = new Map<number, typeof pins>();
  for (const q of pins) for (let a = Math.floor((q.x - 40) / 40); a <= Math.floor((q.x + 40) / 40); a++) for (let b = Math.floor((q.z - 40) / 40); b <= Math.floor((q.z + 40) / 40); b++) { const kk = dkey(a, b); (pinGrid.get(kk) ?? pinGrid.set(kk, []).get(kk)!).push(q); }
  const guard = (x: number, z: number) => {
    let lo = -Infinity; holder = null;
    for (const q of pinGrid.get(dkey(Math.floor(x / 40), Math.floor(z / 40))) ?? []) {
      const vx = x - q.x, vz = z - q.z; if (Math.abs(vx) > 40 || Math.abs(vz) > 40) continue;
      const a = vx * q.ux + vz * q.uz, lat = Math.abs(vx * q.uz - vz * q.ux);
      if (lat > q.hw + 2 || a > 8.5) continue;
      const y = q.y - 3 * Math.max(0, a - 2.5) - 3 * Math.max(0, lat - q.hw); if (y > lo) { lo = y; holder = q; }
    }
    return lo;
  };
  // each line to dig: its points, its arc length at each, the half width of the cut, and the height wanted along it
  // every 2 m (Infinity = not dug)
  interface Cut { p: number[]; L: number[]; c: number; cw: number; want: Float32Array; road: number; grade: number; dirty: boolean; lo: number; hi: number; gnd: Float32Array }
  const cuts = new Map<string, Cut>(); lastCuts = cuts;
  const cutOf = (key: string, p: number[], c: number, road: number, grade: number) => {
    const cw = road >= 0 ? D.roads[road].w / 2 : 2.2;
    let q = cuts.get(key);
    if (!q) { const L = len(p); const n = Math.max(2, Math.ceil(L[L.length - 1] / FS) + 1), gnd = new Float32Array(n);
      // (the lowest of the ground along it, within its cut, at each 2 m: where a lower want can dig at all)
      for (let k = 0, i = 0; k < n; k++) {
        const s2 = Math.min(k * FS, L[L.length - 1]); while (i + 2 < L.length && L[i + 1] < s2) i++;
        const ax = p[i * 2], az = p[i * 2 + 1], ex = p[i * 2 + 2], ez = p[i * 2 + 3], l = Math.hypot(ex - ax, ez - az) || 1, t = Math.max(0, Math.min(1, (s2 - L[i]) / l)), x = ax + (ex - ax) * t, z = az + (ez - az) * t, nx = -(ez - az) / l, nz = (ex - ax) / l;
        gnd[k] = Math.min(sample(G, x, z), sample(G, x + nx * c, z + nz * c), sample(G, x - nx * c, z - nz * c));
      }
      q = { p, L, c, cw, road, grade, dirty: false, lo: 1e9, hi: -1, gnd, want: new Float32Array(n).fill(Infinity) }; cuts.set(key, q); }
    return q;
  };
  // a ramp along a cut: at height y at s0 (level for `flat` each way), up at the cut's grade; true if it lowered anything
  const ramp = (q: Cut, s0: number, y: number, flat: number) => {
    let ch = false;
    // (no dig is deeper than ~12 m, so nothing changes further out than the ramp back up from that)
    const k0 = Math.max(0, Math.floor((s0 - flat - 12 / q.grade) / FS)), k1 = Math.min(q.want.length - 1, Math.ceil((s0 + flat + 12 / q.grade) / FS));
    for (let k = k0; k <= k1; k++) { const w = y + q.grade * Math.max(0, Math.abs(k * FS - s0) - flat); if (w < q.want[k] - 0.01) { q.want[k] = w; ch = true; if (w < q.gnd[k] + 0.5) { q.lo = Math.min(q.lo, k); q.hi = Math.max(q.hi, k); } } }
    if (ch) q.dirty = true;
    return ch;
  };
  const wantAt = (q: Cut, s: number) => { const f = Math.max(0, Math.min(q.want.length - 1.001, s / FS)), k = Math.floor(f); return q.want[k] + (q.want[k + 1] - q.want[k]) * (f - k); };
  const under = (key: string, p: number[], c: number, road: number, room: number, grade: number) => {
    const L = len(p);
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], ex = p[i + 2], ez = p[i + 3], sl = Math.hypot(ex - ax, ez - az); if (sl < 0.1) continue;
      const ux = (ex - ax) / sl, uz = (ez - az) / sl;
      const cand = new Set<Deck>();
      for (let a = Math.floor(Math.min(ax, ex) / DCELL); a <= Math.floor(Math.max(ax, ex) / DCELL); a++) for (let b = Math.floor(Math.min(az, ez) / DCELL); b <= Math.floor(Math.max(az, ez) / DCELL); b++) for (const d of decks.get(dkey(a, b)) ?? []) cand.add(d);
      for (const d of cand) {
        // where the two lines cross
        const dx = d.bx - d.ax, dz = d.bz - d.az, den = ux * dz - uz * dx; if (Math.abs(den) < 1e-6) continue;
        const t = ((d.ax - ax) * dz - (d.az - az) * dx) / den, s2 = ((d.ax - ax) * uz - (d.az - az) * ux) / den;
        // (a street that starts or ends on the bridge's line is its approach, not a way under it)
        if (t < 0.3 || t > sl - 0.3 || s2 < 0 || s2 > 1) continue;
        const X = ax + ux * t, Z = az + uz * t, need = d.ay + (d.by - d.ay) * s2 - room;
        if (sample(G, X, Z) - need <= 0) continue;
        // level all the way under the deck (crossing at a slant, that's further along this line), then the ramps
        const sin = Math.abs(den) / (Math.hypot(dx, dz) || 1), flat = Math.min(45, (d.hw + c * Math.sqrt(Math.max(0, 1 - sin * sin))) / Math.max(0.25, sin) + 3);
        const cq = cutOf(key, p, c, road, grade);
        ramp(cq, L[i / 2] + t, need, flat);
        // (the most a junction held up by a bigger street may lift it: the room under the deck stays)
        const cap = (cq as Cut & { cap?: Float32Array }).cap ??= new Float32Array(cq.want.length).fill(Infinity), s0 = L[i / 2] + t;
        for (let k = 0; k < cap.length; k++) cap[k] = Math.min(cap[k], need + grade * Math.max(0, Math.abs(k * FS - s0) - flat));
      }
    }
  };
  // tracks first (the trains run on the track's own ground, dug or not), then the streets
  D.rails.forEach((r, i) => { if (!r.b && !r.t) under('r' + i, r.p, 3.2, -1, 6.2, 0.06); });
  // a dip near the end of one piece of track goes on into the next
  {
    const rk = (x: number, z: number) => `${Math.round(x / 3)},${Math.round(z / 3)}`;
    const at = new Map<string, number[]>();
    D.rails.forEach((r, i) => { if (r.b || r.t || r.p.length < 4) return; for (const k of [rk(r.p[0], r.p[1]), rk(r.p[r.p.length - 2], r.p[r.p.length - 1])]) (at.get(k) ?? at.set(k, []).get(k)!).push(i); });
    for (let it = 0, ch = true; ch && it < 12; it++) {
      ch = false;
      for (const [key, q] of [...cuts]) {
        if (q.road >= 0) continue;
        const ri = +key.slice(1), p = D.rails[ri].p;
        for (const e of [0, 1]) {
          const y = e ? q.want[q.want.length - 1] : q.want[0]; if (!isFinite(y)) continue;
          const x = e ? p[p.length - 2] : p[0], z = e ? p[p.length - 1] : p[1];
          if (y > sample(G, x, z) - 0.05) continue;
          for (const o of at.get(rk(x, z)) ?? []) {
            if (o === ri) continue; const op = D.rails[o].p, oe = Math.hypot(op[0] - x, op[1] - z) < 4 ? 0 : 1, oq = cutOf('r' + o, op, 3.2, -1, 0.06), oL = oq.L[oq.L.length - 1];
            if (ramp(oq, oe ? oL : 0, y, 0)) ch = true;
          }
        }
      }
    }
  }
  for (const q of cuts.values()) { digCut(q, guard, hold); q.dirty = false; q.lo = 1e9; q.hi = -1; }
  // the ground the trains run on: dug for the tracks, not for the streets (below)
  for (const t of tiles) t.g0.set(t.g);
  G0 = G.slice();
  // the streets: dug under the decks, then whatever meets them inside the dip, out along each street from the junction
  D.roads.forEach((r, i) => { if (!r.b2) under('s' + i, r.p, r.w / 2 + sw(r.k), i, 5.6, GRADE); });
  // a street from a bridge's end that doesn't itself pass under anything stays up at street level (a frontage road
  // between two overpasses, beside the sunken street): nothing pulls it down, and a dig beside it stops at its edge
  const kept = new Set<number>();
  D.roads.forEach((r, i) => { if (!r.b2 && !cuts.has('s' + i) && (pinned.has(r.a) || pinned.has(r.b))) kept.add(i); });
  // (a kept street's ends hold up whatever meets it there, like a bridge's end does)
  for (const i of kept) for (const n of [D.roads[i].a, D.roads[i].b]) if (!pinned.has(n)) pinned.set(n, coarse(G, D.nodes[n * 2], D.nodes[n * 2 + 1]));
  const keptGrid = new Map<number, number[]>();
  const heldKept = new Set<number>(); // kept by the junction rule in spread (below)
  const addKept = (i: number) => { const p = D.roads[i].p; for (let k = 0; k + 3 < p.length; k += 2) for (let a = Math.floor((Math.min(p[k], p[k + 2]) - 12) / 40); a <= Math.floor((Math.max(p[k], p[k + 2]) + 12) / 40); a++) for (let b = Math.floor((Math.min(p[k + 1], p[k + 3]) - 12) / 40); b <= Math.floor((Math.max(p[k + 1], p[k + 3]) + 12) / 40); b++) { const kk = dkey(a, b); (keptGrid.get(kk) ?? keptGrid.set(kk, []).get(kk)!).push(i * 100000 + k); } };
  for (const i of kept) addKept(i);
  const keep = (x: number, z: number, self: number) => {
    let lo = -Infinity;
    for (const code of keptGrid.get(dkey(Math.floor(x / 40), Math.floor(z / 40))) ?? []) {
      const i = Math.floor(code / 100000), k = code % 100000; if (i === self) continue;
      const r = D.roads[i], ax = r.p[k], az = r.p[k + 1], dx = r.p[k + 2] - ax, dz = r.p[k + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      // (a street kept because a smaller street's dip met it: the dig beside it eases down at 15%, not a sheer cut, since
      // the smaller street climbing up to it may not make it all the way at the 10% the streets are smoothed to)
      lo = Math.max(lo, sample(G0!, ax + dx * t, az + dz * t) - (heldKept.has(i) ? 0.15 : 3) * Math.max(0, d - r.w / 2 - (r.k <= 4 ? SIDEWALK : 0) - 0.5));
    }
    return lo;
  };
  {
    const at = new Map<number, number[]>();
    D.roads.forEach((r, i) => { if (r.b2) return; for (const n of [r.a, r.b]) (at.get(n) ?? at.set(n, []).get(n)!).push(i); });
    const roadCut = (i: number) => { const r = D.roads[i]; return cutOf('s' + i, r.p, r.w / 2 + sw(r.k), i, GRADE); };
    const held = new Set<number>(); // junctions held at a bigger street's level
    const spread = () => {
      for (let it = 0, ch = true; ch && it < 30; it++) {
        ch = false;
        for (const q of [...cuts.values()]) {
          if (q.road < 0) continue;
          const r = D.roads[q.road], T = q.L[q.L.length - 1];
          // a street ends at a bridge's end: it climbs back to the deck by the time it gets there (to a junction held at a
          // bigger street's level, under the 10% the last pass smooths streets to, or that pass pulls the climb down into a step)
          for (const [n, s] of [[r.a, 0], [r.b, T]] as const) { const py = pinned.get(n); if (py !== undefined) for (let k = Math.max(0, Math.floor((s - 110) / FS)), k1 = Math.min(q.want.length - 1, Math.ceil((s + 110) / FS)); k <= k1; k++) { const v = Math.max(q.want[k], held.has(n) ? Math.min(py - 0.095 * Math.max(0, Math.abs(k * FS - s) - 2), (q as Cut & { cap?: Float32Array }).cap?.[k] ?? Infinity) : py - 0.12 * Math.max(0, Math.abs(k * FS - s) - 2)); if (v !== q.want[k]) q.want[k] = v; } }
          // (a held junction's climb carries back past the dug street's far end, so the street before it climbs too and
          // the two meet without a step)
          for (const [n, f, fs] of [[r.a, r.b, T], [r.b, r.a, 0]] as const) if (held.has(n) && (held.has(f) || !pinned.has(f))) { const v = wantAt(q, fs); if (v > (pinned.get(f) ?? -Infinity) + 0.01) { pinned.set(f, v); held.add(f); ch = true; } }
          for (const [n, s] of [[r.a, 0], [r.b, T]] as const) {
            const y = wantAt(q, s); if (!isFinite(y) || y > sample(G, D.nodes[n * 2], D.nodes[n * 2 + 1]) - 0.05) continue;
            // (bigger streets first: one of them may hold the junction up for the rest)
            for (const o of [...at.get(n)!].sort((a, b) => D.roads[a].k - D.roads[b].k)) {
              if (o === q.road || kept.has(o)) continue; const or = D.roads[o];
              // a bigger street that isn't dug itself isn't pulled down into a smaller street's dip: it's kept at its level
              // (its ends hold, a dig beside it stops at its edge), the junction holds with it and the smaller street
              // climbs back up to it (Beale under the riverfront rail bridge used to drag South Front and Peabody Place
              // five meters down with it)
              // (not where this street must be down there anyway, to clear a deck right beside the junction)
              // (and only where this street can climb all the way back up to it, gently, without losing its room under its deck,
              // and not for a highway or trunk road (Danny Thomas): their ramps and service roads tangle into a step; anywhere
              // else the junction digs down with it, as before)
              const gy = sample(G0!, D.nodes[n * 2], D.nodes[n * 2 + 1]), cap = (q as Cut & { cap?: Float32Array }).cap;
              let fits = gy - y > 1 && or.k >= 2;
              if (fits && cap) for (let k = 0; k < cap.length; k++) if (cap[k] < gy - 0.095 * Math.max(0, Math.abs(k * FS - s) - 2) - 0.3) { fits = false; break; }
              if (or.k < r.k && !cuts.has('s' + o) && fits) {
                kept.add(o); heldKept.add(o); addKept(o);
                for (const e of [or.a, or.b]) pinned.set(e, Math.max(pinned.get(e) ?? -Infinity, sample(G0!, D.nodes[e * 2], D.nodes[e * 2 + 1])));
                if (pinned.has(n)) held.add(n);
                ch = true; continue;
              }
              // (a held junction: the other streets here meet it at its held level)
              const yy = held.has(n) ? Math.max(y, pinned.get(n)!) : y; if (yy > sample(G, D.nodes[n * 2], D.nodes[n * 2 + 1]) - 0.05) continue;
              const oq = roadCut(o);
              if (ramp(oq, or.a === n ? 0 : oq.L[oq.L.length - 1], yy, 0)) ch = true;
            }
          }
        }
      }
    };
    spread();
    for (const q of cuts.values()) if (q.road >= 0 && q.dirty) { digCut(q, guard, hold, keep); q.dirty = false; q.lo = 1e9; q.hi = -1; }
    // any other street that runs into a dug one (or a track's cut) without a junction there, or along its bank: it
    // goes down to meet it too, so no street drops off the edge of a dig or leans across its bank
    for (let round = 0; round < 8; round++) {
      let more = false;      for (const i of nearTiles()) {
        const r = D.roads[i];
        if (r.b2 || kept.has(i)) continue;
        const L = len(r.p), hw = r.w / 2;
        for (let k = 0; k + 3 < r.p.length; k += 2) {
          const ax = r.p[k], az = r.p[k + 1], ex = r.p[k + 2], ez = r.p[k + 3], sl = L[k / 2 + 1] - L[k / 2]; if (sl < 0.01) continue;
          // (only the stretches over a tile)
          let any = false;
          for (let a = Math.floor((Math.min(ax, ex) - hw - m.x0) / TS); a <= Math.floor((Math.max(ax, ex) + hw - m.x0) / TS) && !any; a++) for (let b = Math.floor((Math.min(az, ez) - hw - m.z0) / TS); b <= Math.floor((Math.max(az, ez) + hw - m.z0) / TS) && !any; b++) any = a >= 0 && b >= 0 && a < TW && b < TH && tileOf[b * TW + a] >= 0;
          if (!any) continue;
          const ux = (ex - ax) / sl, uz = (ez - az) / sl;
          for (let t = 0; t <= sl + 0.01; t += FS) {
            const x = ax + ux * Math.min(t, sl), z = az + uz * Math.min(t, sl);
            // the street's middle and both its edges: the lowest of them
            let y = Infinity, dug = 0;
            for (const o of [0, hw, -hw]) { const px = x - uz * o, pz = z + ux * o, g = sample(G, px, pz); if (g < y) y = g; dug = Math.max(dug, coarse(G, px, pz) - g); }
            if (dug > 0.25 && ramp(roadCut(i), L[k / 2] + Math.min(t, sl), y, 0)) more = true;
          }
        }
      }
      if (!more) break;
      spread();
      for (const q of cuts.values()) if (q.road >= 0 && q.dirty) { digCut(q, guard, hold, keep); q.dirty = false; q.lo = 1e9; q.hi = -1; }
    }
  }
  // (a quick pass, only to find what prepareDecks has to fix, stops here)
  if (quick) return;
  // last, the streets' own surfaces in and around the digs: no fine step between two neighbors steeper than 10% where
  // the survey there isn't that steep (two dug carriageways side by side, a street running along a dig's edge). The
  // higher side comes down; a kept street and a bridge's end stay where they are
  {
    const mask: number[] = [], seen = new Map<Tile, Uint8Array>(), FW = Math.round(((M.w - 1) * M.step) / FS) + 1;
    // (a fine point's own tile, and its place in it: the one tile it's inside of, or the last one along an edge)
    const own = (I: number, J: number): [Tile | null, number] => { const ti = Math.min(TW - 1, Math.floor(I / TN)), tj = Math.min(TH - 1, Math.floor(J / TN)), t = tileAt(ti, tj, false); return [t, (J - tj * TN) * (TN + 1) + (I - ti * TN)]; };
    for (const i of nearTiles()) {
      const r = D.roads[i];
      if (r.b2 || kept.has(i)) continue;
      const R = r.w / 2 + (r.k <= 4 ? SIDEWALK : 0);
      for (let k = 0; k + 3 < r.p.length; k += 2) {
        const ax = r.p[k], az = r.p[k + 1], dx = r.p[k + 2] - ax, dz = r.p[k + 3] - az, l2 = dx * dx + dz * dz || 1;
        const J0 = Math.ceil((Math.min(az, az + dz) - R - m.z0) / FS), J1 = Math.floor((Math.max(az, az + dz) + R - m.z0) / FS);
        for (let J = Math.max(0, J0); J <= J1; J++) {
          const zr = m.z0 + J * FS; let xa = Infinity, xb = -Infinity;
          const nU = Math.max(2, Math.ceil(Math.sqrt(l2) / 4));
          for (let u = 0; u <= nU; u++) { const cx2 = ax + (dx * u) / nU, cz2 = az + (dz * u) / nU, h = R * R - (zr - cz2) * (zr - cz2); if (h < 0) continue; const r2 = Math.sqrt(h); xa = Math.min(xa, cx2 - r2); xb = Math.max(xb, cx2 + r2); }
          if (xa > xb) continue;
          for (let I = Math.max(0, Math.ceil((xa - m.x0) / FS) - 1); I <= Math.floor((xb - m.x0) / FS) + 1; I++) {
          const x = m.x0 + I * FS, z = m.z0 + J * FS; if (!onTile(x, z)) continue;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
          if (Math.hypot(x - ax - dx * t, z - az - dz * t) > R) continue;
          const [tl, li] = own(I, J); if (!tl) continue;
          const sn = seen.get(tl) ?? seen.set(tl, new Uint8Array((TN + 1) * (TN + 1))).get(tl)!; if (sn[li]) continue; sn[li] = 1; mask.push(J * FW + I);
          }
        }
      }
    }
    const SL = 0.1, nb = [[1, 0, FS], [-1, 0, FS], [0, 1, FS], [0, -1, FS], [1, 1, FS * Math.SQRT2], [-1, -1, FS * Math.SQRT2], [1, -1, FS * Math.SQRT2], [-1, 1, FS * Math.SQRT2]];
    const list = mask.sort((a, b) => a - b), N = list.length, cnA = new Float32Array(N * 8);
    const where = new Map<Tile, Int32Array>();
    list.forEach((id, q) => { const I = id % FW, J = (id - I) / FW, [tl, li] = own(I, J); (where.get(tl!) ?? where.set(tl!, new Int32Array((TN + 1) * (TN + 1)).fill(-1)).get(tl!)!)[li] = q; });
    const at2 = { get: (id: number) => { const I = id % FW, J = (id - I) / FW, [tl, li] = own(I, J); if (!tl) return undefined; const w = where.get(tl); const v = w ? w[li] : -1; return v >= 0 ? v : undefined; } };
    // each point's ground and survey, and its neighbors' (a neighbor off the streets never changes here)
    const g = new Float32Array(N), c0 = new Float32Array(N), nbI = new Int32Array(N * 8), nbG = new Float32Array(N * 8), nbOk = new Uint8Array(N * 8);
    for (let q = 0; q < N; q++) {
      const id = list[q], I = id % FW, J = (id - I) / FW, x = m.x0 + I * FS, z = m.z0 + J * FS;
      g[q] = fineG(I, J); c0[q] = fineSv(I, J);
      nb.forEach(([a2, b2, d], e) => {
        const o = at2.get((J + b2) * FW + I + a2), cn = fineSv(I + a2, J + b2);
        nbI[q * 8 + e] = o ?? -1; nbG[q * 8 + e] = o === undefined ? fineG(I + a2, J + b2) : 0;
        nbOk[q * 8 + e] = c0[q] - cn < SL * d ? 1 : 0; // (the survey itself isn't that steep there)
        if (o === undefined && !(nbG[q * 8 + e] < cn - 0.05)) nbOk[q * 8 + e] = 0; // (only a dug neighbor pulls)
        cnA[q * 8 + e] = cn;
      });
    }
    const floor = new Float32Array(N).fill(NaN);
    for (let pass = 0; pass < 8; pass++) {
      let ch = 0;
      for (let k = 0; k < N; k++) {
        const q = pass % 2 ? N - 1 - k : k;
        let lo = g[q];
        for (let e = 0; e < 8; e++) {
          if (!nbOk[q * 8 + e]) continue;
          const o = nbI[q * 8 + e], gn = o >= 0 ? g[o] : nbG[q * 8 + e];
          if (o >= 0 && !(gn < cnA[q * 8 + e] - 0.05)) continue;
          const v = gn + SL * nb[e][2]; if (v < lo) lo = v;
        }
        if (lo < g[q] - 0.02) {
          if (Number.isNaN(floor[q])) { const id = list[q], I = id % FW, J = (id - I) / FW, x = m.x0 + I * FS, z = m.z0 + J * FS; floor[q] = Math.max(guard(x, z), keep(x, z, -1)); }
          lo = Math.max(lo, floor[q]); if (lo < g[q] - 0.02) { g[q] = lo; ch++; }
        }
      }
      if (!ch) break;
    }
    for (let q = 0; q < N; q++) { const id = list[q], I = id % FW, J = (id - I) / FW; if (g[q] < fineG(I, J) - 0.01) setFine(I, J, g[q]); }
  }
  // the retaining walls along each side of a dug street or track, where the ground beside it stands well above it.
  // The top follows the bank's top, evened out over a few meters (the fine points make it ragged), never below the
  // ground just behind the wall
  dipWalls.length = 0;
  // (no wall across a street's lanes, where it joins or crosses the dig, or its own round a tight bend: open to it; a deck's
  // only where the wall stops under its slab)
  const inLanes = (x: number, z: number, own: number, under: boolean) => {
    for (const i of roadsIn.get(Math.floor((z - M!.z0) / TS) * 100003 + Math.floor((x - M!.x0) / TS)) ?? []) {
      if (under && i !== own && roadDeck.has(i)) continue;
      const r = D.roads[i], p = r.p, hw = r.w / 2;
      for (let k = 0; k + 3 < p.length; k += 2) {
        const ax = p[k], az = p[k + 1], dx = p[k + 2] - ax, dz = p[k + 3] - az, l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
        if (Math.hypot(x - ax - dx * t, z - az - dz * t) < hw) return true;
      }
    }
    return false;
  };
  for (const q of cuts.values()) {
    const p = q.p, T = q.L[q.L.length - 1], n = Math.floor(T / FS) + 1;
    for (const sd of [1, -1]) {
      const pt: number[][] = [];
      for (let k = 0; k < n; k++) {
        const s2 = Math.min(k * FS, T), [x, z, ux, uz] = along2(p, q.L, s2), nx = -uz * sd, nz = ux * sd;
        // the wall stands where the dig's bank starts: its own (just past its sidewalks), or nearer where it stopped
        // short of a street kept up beside it (the same lines the dig followed, so the wall runs straight)
        const w0 = wantAt(q, s2);
        let ow = q.c + 0.7;
        if (isFinite(w0) && q.road >= 0) for (let o = q.cw + 0.5; o < ow; o += 0.25) if (keep(x + nx * o, z + nz * o, q.road) > w0 + 0.3) { ow = o; break; }
        const hi = Math.max(sample(G, x + nx * (ow + 1.5), z + nz * (ow + 1.5)), sample(G, x + nx * (ow + 3), z + nz * (ow + 3)), sample(G, x + nx * (ow + 4.5), z + nz * (ow + 4.5)));
        pt.push([x, z, ow, hi, nx, nz, isFinite(w0) ? 1 : 0, w0]);
      }
      // (the nearer of the neighbors' wall lines, so it doesn't zigzag between two lines a fine point apart)
      const ows = pt.map((_, k) => { let o = Infinity; for (let d = -2; d <= 2; d++) o = Math.min(o, pt[Math.max(0, Math.min(n - 1, k + d))][2]); return o; });
      // (its foot down at the dig's floor, buried wherever the fine ground beside it is higher; under a bridge it stops
      // under the slab instead of standing up through the deck)
      pt.forEach((r, k) => {
        const o = ows[k]; r[0] += r[4] * o; r[1] += r[5] * o; r[2] = Math.min(isFinite(r[7]) ? r[7] : Infinity, sample(G, r[0] - r[4] * 0.3, r[1] - r[5] * 0.3));
        r[8] = Infinity; for (const d of decksAt(r[0], r[1])) if (d > r[2] + 1.5) r[8] = Math.min(r[8], d - 1.15);
      });
      const top0 = pt.map((_, k) => { let h = -Infinity; for (let o = -4; o <= 4; o++) { const r = pt[Math.max(0, Math.min(n - 1, k + o))]; h = Math.max(h, r[3]); } return h; });
      const top = top0.map((_, k) => { let a = 0; for (let o = -2; o <= 2; o++) a += top0[Math.max(0, Math.min(n - 1, k + o))]; return Math.max(top0[k] - 0.3, a / 5); });
      for (let k = 0; k + 1 < n; k++) {
        const A = pt[k], B = pt[k + 1];
        if (!A[6] || !B[6] || Math.max(A[3] - A[2], B[3] - B[2]) < 0.45 || Math.hypot(B[0] - A[0], B[1] - A[1]) < 0.2) continue;
        let open = false; for (let t = 0; t <= 1 && !open; t += 0.25) open = inLanes(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, q.road, isFinite(A[8]) || isFinite(B[8]));
        if (open) continue;
        dipWalls.push([A[0], A[1], B[0], B[1], A[2] - 0.4, B[2] - 0.4, Math.min(top[k] + 0.9, A[8]), Math.min(top[k + 1] + 0.9, B[8]), -A[4], -A[5], isFinite(A[8]) || isFinite(B[8]) ? 1 : 0]);
      }
    }
  }
}
let G0: Float32Array | null = null;
/** the ground under the railroad: as surveyed, not dug out for a street's underpass */
// a pit dug under a landmark that sits below grade (the bowls at Tobey Skate Park): every fine point inside the outline
// goes `depth` under the ground as surveyed. Call after setupDecks; the landmark builds its own surface over it from
// railGround (the ground before this dig) and hands the game its own ground function
export function digPit(p: number[], depth: number) {
  if (!M) return;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); z0 = Math.min(z0, p[k + 1]); z1 = Math.max(z1, p[k + 1]); }
  const I0 = Math.max(0, Math.ceil((x0 - M.x0) / FS)), I1 = Math.floor((x1 - M.x0) / FS), J0 = Math.max(0, Math.ceil((z0 - M.z0) / FS)), J1 = Math.floor((z1 - M.z0) / FS);
  for (let J = J0; J <= J1; J++) for (let I = I0; I <= I1; I++) {
    const x = M.x0 + I * FS, z = M.z0 + J * FS;
    let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < p[j] + ((z - p[j + 1]) * (p[i] - p[j])) / (p[i + 1] - p[j + 1])) c = !c;
    if (c) setFine(I, J, fineSv(I, J) - depth);
  }
}
// a level pad for a landmark built on a flat slab over ground the survey has sloping (Al Town's old foundation): every
// fine point inside the outline goes to height y, and the ground eases back to the survey over `feather` meters around
// it. Call after setupDecks, before the ground is drawn
export function levelPad(p: number[], y: number, feather: number) {
  if (!M) return;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); z0 = Math.min(z0, p[k + 1]); z1 = Math.max(z1, p[k + 1]); }
  x0 -= feather; x1 += feather; z0 -= feather; z1 += feather;
  const I0 = Math.max(0, Math.ceil((x0 - M.x0) / FS)), I1 = Math.floor((x1 - M.x0) / FS), J0 = Math.max(0, Math.ceil((z0 - M.z0) / FS)), J1 = Math.floor((z1 - M.z0) / FS);
  for (let J = J0; J <= J1; J++) for (let I = I0; I <= I1; I++) {
    const x = M.x0 + I * FS, z = M.z0 + J * FS;
    let c = false, d = Infinity;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      if ((p[i + 1] > z) !== (p[j + 1] > z) && x < p[j] + ((z - p[j + 1]) * (p[i] - p[j])) / (p[i + 1] - p[j + 1])) c = !c;
      const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], l2 = ex * ex + ez * ez || 1, u = Math.max(0, Math.min(1, ((x - p[j]) * ex + (z - p[j + 1]) * ez) / l2));
      d = Math.min(d, Math.hypot(x - p[j] - ex * u, z - p[j + 1] - ez * u));
    }
    const w = c ? 1 : d >= feather ? 0 : (() => { const v = 1 - d / feather; return v * v * (3 - 2 * v); })();
    if (w > 0) { const sv = fineSv(I, J); setFine(I, J, sv + (y - sv) * w, true); }
  }
}
export const railGround = (x: number, z: number) => (M ? sample(G0 ?? G, x, z) : 0);
/** the ground as surveyed, before any underpass was dug (check-decks.mjs measures the digs against it) */
export const surveyY = (x: number, z: number) => (M ? coarse(G, x, z) : 0);
/** how deep the street's underpass was dug at a spot (0 where nothing was) */
export const railDug = (x: number, z: number) => (M && G0 ? sample(G0, x, z) - sample(G, x, z) : 0);
// the decks over a spot: their heights. Each piece of a deck reaches its half width past its ends too (so a bend has
// no gap on its outside), but where the next piece of the same deck runs on, that piece's height is the one: with the
// DeSoto's 13.5 m half width over 10 m pieces, the round ends of the pieces ahead used to win, and a car climbing the
// ramp rode up the deck in stair steps half a meter high over Mud Island
const deckOut: number[] = [], deckAlign: number[] = [];
const rawH: number[] = [], rawA: number[] = [], rawId: number[] = [], rawEnd: boolean[] = [];
export function decksAt(x: number, z: number, fx = 0, fz = 0): number[] {
  deckOut.length = 0; deckAlign.length = 0;
  const L = decks.get(dkey(Math.floor(x / DCELL), Math.floor(z / DCELL)));
  if (!L) return deckOut;
  let n = 0;
  for (const d of L) {
    const dx = d.bx - d.ax, dz = d.bz - d.az, l2 = dx * dx + dz * dz || 1, t0 = ((x - d.ax) * dx + (z - d.az) * dz) / l2, t = Math.max(0, Math.min(1, t0));
    if (Math.hypot(x - d.ax - dx * t, z - d.az - dz * t) <= d.hw) { rawH[n] = d.ay + (d.by - d.ay) * t; rawA[n] = Math.abs(dx * fx + dz * fz) / Math.sqrt(l2); rawId[n] = d.id; rawEnd[n] = t0 < -1e-6 || t0 > 1 + 1e-6; n++; }
  }
  for (let i = 0; i < n; i++) {
    // past a piece's end, with a piece of the same deck right here at about the same height: that piece has it
    if (rawEnd[i]) { let other = false; for (let k = 0; k < n && !other; k++) other = k !== i && !rawEnd[k] && rawId[k] === rawId[i] && Math.abs(rawH[k] - rawH[i]) < 2; if (other) continue; }
    deckOut.push(rawH[i]); deckAlign.push(rawA[i]);
  }
  return deckOut;
}
// a bridge deck over this spot (higher than the ground by more than `gap`): no lamp, sign or pole goes here, or it
// would stick up through the deck
export function roofed(x: number, z: number, gap = 0.3): boolean {
  if (!M) return false;
  const g = sample(G, x, z);
  return decksAt(x, z).some((d) => d > g + gap);
}
// what something at a spot stands on: the ground (or the water), or a bridge deck. `prev` is where it stood last
// frame, so a car crossing a bridge stays on the deck and one passing under it stays on the road below. Something
// new on the map (prev unknown) heading along a bridge (fx, fz) starts out on its deck
const STEP = 0.6;
export function standY(x: number, z: number, prev?: number, fx = 0, fz = 0): number {
  if (!M) return 0;
  const g = sample(S, x, z);
  const ds = decksAt(x, z, fx, fz);
  if (!ds.length) return g;
  if (prev === undefined) { let best = g; for (let i = 0; i < ds.length; i++) if (deckAlign[i] > 0.85 && ds[i] > best) best = ds[i]; return best; }
  // the highest surface it can step onto from where it was: up a ramp onto a deck as the deck climbs off the ground,
  // along the deck once it's up, and still on the road under a bridge (the deck far overhead is out of reach)
  let best = -Infinity;
  if (g <= prev + STEP) best = g;
  for (const d of ds) if (d <= prev + STEP && d > best) best = d;
  if (best === -Infinity) { best = g; for (const d of ds) if (d < best) best = d; }
  return best;
}

// ---------- raising what moves, for one frame
let curb: (x: number, z: number) => number = () => 0;
// how high the sidewalk is at a spot (real.ts knows where the sidewalks are)
export function setCurb(fn: (x: number, z: number) => number) { curb = fn; }
// up on a sidewalk: 0.14 m, else 0
export const curbY = (x: number, z: number) => curb(x, z);
// (a tipped one gets its rotation back as the angles it was set with, not as a quaternion: turned back into angles,
// a car facing more than 90 degrees off +z came back as (180, 180 - yaw, 180), and the next frame's `rotation.y = yaw`
// on top of that drew it at 180 - yaw. Every other frame a police unit swung between its heading and that mirror)
const saved: { o: THREE.Object3D; y: number; r?: [number, number, number, THREE.EulerOrder] }[] = [];
const savedInst: { m: THREE.InstancedMesh; ys: Float32Array }[] = [];
const tq = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3();
function lift(o: THREE.Object3D, skip: Set<THREE.Object3D>) {
  if (!o.visible || skip.has(o) || o.userData.abs) return;
  const p = o.position;
  const mesh = o as THREE.InstancedMesh;
  const plain = p.x === 0 && p.y === 0 && p.z === 0 && o.rotation.x === 0 && o.rotation.y === 0 && o.rotation.z === 0 && o.scale.x === 1 && o.scale.y === 1 && o.scale.z === 1;
  if (plain && mesh.isInstancedMesh) {
    // drops, wet spots, potholes: each one on the ground under it
    const e = mesh.instanceMatrix.array as Float32Array, ys = new Float32Array(mesh.count);
    for (let i = 0; i < mesh.count; i++) { ys[i] = e[i * 16 + 13]; e[i * 16 + 13] += sample(S, e[i * 16 + 12], e[i * 16 + 14]); }
    mesh.instanceMatrix.needsUpdate = true; savedInst.push({ m: mesh, ys });
    return;
  }
  if (plain && !(o as THREE.Mesh).isMesh && !(o as THREE.Line).isLine && !(o as THREE.Points).isPoints && !(o as THREE.Light).isLight) {
    for (const c of o.children) lift(c, skip);
    return;
  }
  if (plain) return; // drawn in world coordinates around the camera (the rain): it moves with the camera
  const prev = o.userData.standY as number | undefined;
  const t = o.userData.tilt as [number, number] | undefined;
  let y: number;
  if (t) {
    // a car on its four wheels: the height between them, tipped to the slope they sit on
    const yaw = o.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw), hl = t[0] * 0.4, hw = t[1] * 0.4;
    const c = standY(p.x, p.z, prev, fx, fz);
    // a wheel never sits far from the middle of the car: one over a deck's edge or a curb stays level with the rest
    const W = (x: number, z: number) => { const v = standY(x, z, c); return Math.abs(v - c) > 0.6 ? c : v; };
    const f = W(p.x + fx * hl, p.z + fz * hl), b = W(p.x - fx * hl, p.z - fz * hl);
    const l = W(p.x + fz * hw, p.z - fx * hw), r = W(p.x - fz * hw, p.z + fx * hw);
    y = (f + b + l + r) / 4;
    // slope along the car and across it, as a normal
    const sf = (f - b) / (2 * hl), ss = (l - r) / (2 * hw);
    nrm.set(-(fx * sf + fz * ss), 1, -(fz * sf - fx * ss)).normalize();
    tq.setFromUnitVectors(up, nrm);
    const e = o.rotation; saved.push({ o, y: p.y, r: [e.x, e.y, e.z, e.order] });
    o.quaternion.premultiply(tq);
  } else {
    y = standY(p.x, p.z, prev);
    if (y === sample(S, p.x, p.z)) y += curb(p.x, p.z); // on the ground (not a deck): up on the curb if it's a sidewalk
    saved.push({ o, y: p.y });
  }
  o.userData.standY = y;
  p.y += y;
  if (!o.matrixAutoUpdate) o.updateMatrix();
}
let camSaved: number | null = null;
// raise everything that moves (the scene's own children, less the built world) and the camera, for this frame's draw.
// actor: whatever the camera follows (Mane or the car), so the camera rides at the same height
export function liftFrame(scene: THREE.Scene, camera: THREE.Camera, actor: THREE.Object3D | null, skip: Set<THREE.Object3D>) {
  if (!M) return 0;
  for (const c of scene.children) lift(c, skip);
  const ay = actor ? ((actor.userData.standY as number | undefined) ?? surfaceY(actor.position.x, actor.position.z)) : surfaceY(camera.position.x, camera.position.z);
  camSaved = camera.position.y;
  // the camera rides with the actor, but never dips under the ground behind (looking up a hill)
  camera.position.y = Math.max(camera.position.y + ay, sample(S, camera.position.x, camera.position.z) + Math.max(0.6, camSaved - 1));
  camera.updateMatrixWorld();
  return ay;
}
export function dropFrame(camera: THREE.Camera) {
  for (const s of saved) { s.o.position.y = s.y; if (s.r) s.o.rotation.set(s.r[0], s.r[1], s.r[2], s.r[3]); if (!s.o.matrixAutoUpdate) s.o.updateMatrix(); }
  saved.length = 0;
  for (const s of savedInst) { const e = s.m.instanceMatrix.array as Float32Array; for (let i = 0; i < s.ys.length; i++) e[i * 16 + 13] = s.ys[i]; s.m.instanceMatrix.needsUpdate = true; }
  savedInst.length = 0;
  if (camSaved !== null) { camera.position.y = camSaved; camera.updateMatrixWorld(); camSaved = null; }
}
