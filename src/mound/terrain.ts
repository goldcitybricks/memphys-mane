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

function sample(A: Float32Array, x: number, z: number) {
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
    if (ex < fine && ez < fine) { copy(t); copy(t + 1); copy(t + 2); tag(3, mode); if (wall) skirt(vtx(t), vtx(t + 1), vtx(t + 2)); return; }
    const A = vtx(t), B = vtx(t + 1), C = vtx(t + 2);
    let polys: Vtx[][] = [[A, B, C]];
    polys = cutAll(polys, famX); polys = cutAll(polys, famZ); polys = cutAll(polys, famD);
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

interface DeckData { nodes: number[]; roads: { a: number; b: number; p: number[]; w: number; b2?: 1 }[]; rails: { p: number[]; b?: 1; t?: number }[] }
export function setupDecks(D: DeckData) {
  decks.clear(); roadDeck.clear(); railDeck.clear(); nodeDeck.clear();
  if (!M) return;
  const len = (p: number[]) => { const L = [0]; for (let i = 2; i < p.length; i += 2) L.push(L[L.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])); return L; };
  // which junctions touch ground (a road that isn't a bridge): those hold the deck's ends at the ground
  const onGround = new Set<number>(), bridgeAt = new Map<number, number[]>();
  D.roads.forEach((r, i) => {
    if (!r.b2) { onGround.add(r.a); onGround.add(r.b); return; }
    for (const n of [r.a, r.b]) (bridgeAt.get(n) ?? bridgeAt.set(n, []).get(n)!).push(i);
  });
  const H = new Map<number, number>();
  for (const n of bridgeAt.keys()) H.set(n, sample(G, D.nodes[n * 2], D.nodes[n * 2 + 1]));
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
  // a straight run between the two ends, never under the ground it crosses
  const along = (p: number[], ya: number, yb: number) => { const L = len(p), T = L[L.length - 1] || 1; return L.map((l, i) => Math.max(ya + ((yb - ya) * l) / T, sample(G, p[i * 2], p[i * 2 + 1]))); };
  D.roads.forEach((r, i) => { if (!r.b2) return; const ys = along(r.p, H.get(r.a)!, H.get(r.b)!); roadDeck.set(i, ys); addDeck(r.p, ys, r.w / 2 + 0.6); });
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
  // the ground as surveyed, before the underpasses are dug: the railroad keeps to it (below)
  G0 = G.slice();
  // underpasses: where a street or track runs under a bridge, its ground dips so there's a truck's height of room
  // under the slab (the 10 m survey grid rounds off the real dips), easing back up at an 8% grade
  const ROOM = 6.2, GRADE = 0.08, m = M;
  const under = (p: number[], hw: number) => {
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
        const X = ax + ux * t, Z = az + uz * t, need = d.ay + (d.by - d.ay) * s2 - ROOM;
        const drop = sample(G, X, Z) - need; if (drop <= 0) continue;
        const flat = d.hw + 6, reach = flat + drop / GRADE + m.step;
        const i0 = Math.max(0, Math.floor((X - reach - m.x0) / m.step)), i1 = Math.min(m.w - 1, Math.ceil((X + reach - m.x0) / m.step));
        const j0 = Math.max(0, Math.floor((Z - reach - m.z0) / m.step)), j1 = Math.min(m.h - 1, Math.ceil((Z + reach - m.z0) / m.step));
        for (let jj = j0; jj <= j1; jj++) for (let ii = i0; ii <= i1; ii++) {
          const vx = m.x0 + ii * m.step - X, vz = m.z0 + jj * m.step - Z, al = Math.abs(vx * ux + vz * uz), lat = Math.abs(vx * uz - vz * ux);
          if (lat > hw + 4 || al > reach) continue;
          const k = jj * m.w + ii, want = need + GRADE * Math.max(0, al - flat);
          if (G[k] > want) { const wet = S[k] - G[k] > 0.5; G[k] = want; S[k] = wet ? Math.min(S[k], want + BED) : want; }
        }
      }
    }
  };
  D.roads.forEach((r) => { if (!r.b2) under(r.p, r.w / 2); });
  D.rails.forEach((r) => { if (!r.b) under(r.p, 2.5); });
  // where a street's underpass was dug out across the railroad near a bridge (the map's bridge stops short of the dip),
  // the track doesn't go down into it: it carries straight over at the surveyed height, on a short deck of its own
  // (real.ts draws it raised, trains.ts runs on it). That was the trains rolling down off their bridge onto the street
  const g0 = G0;
  D.rails.forEach((r) => {
    if (r.b || r.t) return;
    let run: number[] = [], ys: number[] = [];
    const flush = () => { if (run.length >= 4) addDeck(run, ys, 2.4); run = []; ys = []; };
    for (let k = 0; k + 3 < r.p.length; k += 2) {
      const ax = r.p[k], az = r.p[k + 1], ex = r.p[k + 2], ez = r.p[k + 3], n = Math.max(1, Math.ceil(Math.hypot(ex - ax, ez - az) / 4));
      for (let q = k ? 1 : 0; q <= n; q++) {
        const x = ax + ((ex - ax) * q) / n, z = az + ((ez - az) * q) / n;
        if (railDug(x, z) > 0.3) { if (!run.length && (k || q)) { const px = ax + ((ex - ax) * (q - 1)) / n, pz = az + ((ez - az) * (q - 1)) / n; run.push(px, pz); ys.push(sample(g0, px, pz)); } run.push(x, z); ys.push(sample(g0, x, z)); }
        else if (run.length) { run.push(x, z); ys.push(sample(g0, x, z)); flush(); }
      }
    }
    flush();
  });
}
let G0: Float32Array | null = null;
/** the ground under the railroad: as surveyed, not dug out for a street's underpass */
export const railGround = (x: number, z: number) => (M ? sample(G0 ?? G, x, z) : 0);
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
