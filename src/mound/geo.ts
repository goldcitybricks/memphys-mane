// A tiny mesh builder: the whole town is built from quads into a few big meshes (one per material), so a phone
// draws the neighborhood in a handful of draw calls.
import * as THREE from 'three';
import { lean } from './lean';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V3 = [number, number, number];
export interface UVRect { u0: number; v0: number; u1: number; v1: number }
export const FULL: UVRect = { u0: 0, v0: 0, u1: 1, v1: 1 };

// a placement: rotate by yaw (radians, around y) then move
export interface Place { x: number; y: number; z: number; yaw: number }
export const at = (x: number, y: number, z: number, yaw = 0): Place => ({ x, y, z, yaw });

export class Mesher {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  col: number[] = [];

  private tf(p: V3, pl: Place): V3 {
    const c = Math.cos(pl.yaw), s = Math.sin(pl.yaw);
    return [pl.x + p[0] * c + p[2] * s, pl.y + p[1], pl.z - p[0] * s + p[2] * c];
  }

  // a quad from four corners (counter-clockwise seen from the front), with a uv rect and a color
  quad(a: V3, b: V3, c: V3, d: V3, pl: Place, uv: UVRect = FULL, color: THREE.Color = WHITE) {
    const A = this.tf(a, pl), B = this.tf(b, pl), C = this.tf(c, pl), D = this.tf(d, pl);
    const n = normal(A, B, C);
    const uvs: [number, number][] = [[uv.u0, uv.v0], [uv.u1, uv.v0], [uv.u1, uv.v1], [uv.u0, uv.v1]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const p = [A, B, C, D][i];
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(n[0], n[1], n[2]);
      this.uv.push(uvs[i][0], uvs[i][1]);
      this.col.push(color.r, color.g, color.b);
    }
  }

  tri(a: V3, b: V3, c: V3, pl: Place, uvs: [number, number][], color: THREE.Color = WHITE) {
    const A = this.tf(a, pl), B = this.tf(b, pl), C = this.tf(c, pl);
    const n = normal(A, B, C);
    [A, B, C].forEach((p, i) => { this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.uv.push(uvs[i][0], uvs[i][1]); this.col.push(color.r, color.g, color.b); });
  }

  // an axis box with its base centered at the placement. faces: front is +z. uv per face (or a world-scaled repeat)
  box(w: number, h: number, d: number, pl: Place, color: THREE.Color = WHITE, opts: { front?: UVRect; side?: UVRect; back?: UVRect; top?: UVRect | null; bottom?: boolean; repeat?: number; faces?: string } = {}) {
    const F = opts.faces ?? 'fblrt';
    const x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2, y0 = 0, y1 = h;
    const rep = opts.repeat;
    const R = (u: number, v: number): UVRect => ({ u0: 0, v0: 0, u1: u / rep!, v1: v / rep! });
    const front = rep ? R(w, h) : opts.front ?? FULL;
    const back = rep ? R(w, h) : opts.back ?? opts.side ?? front;
    const side = rep ? R(d, h) : opts.side ?? front;
    if (F.includes('f')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], pl, front, color);
    if (F.includes('b')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], pl, back, color);
    if (F.includes('r')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], pl, side, color);
    if (F.includes('l')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], pl, side, color);
    if (F.includes('t') && opts.top !== null) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], pl, rep ? R(w, d) : opts.top ?? { u0: 0, v0: 0, u1: 0.05, v1: 0.05 }, color);
    if (opts.bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], pl, FULL, color);
  }

  // a gable roof over a w x d footprint at height y, ridge running along z (front to back), overhang o
  gable(w: number, d: number, y: number, rise: number, pl: Place, color: THREE.Color, o = 0.5) {
    const x0 = -w / 2 - o, x1 = w / 2 + o, z0 = -d / 2 - o, z1 = d / 2 + o, top = y + rise;
    const sl = Math.hypot(w / 2 + o, rise) / 2, dl = (d + 2 * o) / 2;
    this.quad([x1, y, z1], [x1, y, z0], [0, top, z0], [0, top, z1], pl, { u0: 0, v0: 0, u1: dl, v1: sl }, color);
    this.quad([x0, y, z0], [x0, y, z1], [0, top, z1], [0, top, z0], pl, { u0: 0, v0: 0, u1: dl, v1: sl }, color);
    // the triangle ends are painted the wall color by the caller (see gableEnds)
  }
  gableEnds(w: number, d: number, y: number, rise: number, pl: Place, color: THREE.Color) {
    const x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2;
    const uv: [number, number][] = [[0, 0.02], [0.02, 0.02], [0.01, 0.03]];
    this.tri([x0, y, z1], [x1, y, z1], [0, y + rise, z1], pl, uv, color);
    this.tri([x1, y, z0], [x0, y, z0], [0, y + rise, z0], pl, uv, color);
  }

  // a flat ground quad (y up), world-scaled uvs so textures tile evenly
  ground(x0: number, z0: number, x1: number, z1: number, y: number, scale: number, color: THREE.Color = WHITE, rotUV = false) {
    const pl = at(0, 0, 0);
    const uv: UVRect = rotUV ? { u0: z0 / scale, v0: x0 / scale, u1: z1 / scale, v1: x1 / scale } : { u0: x0 / scale, v0: z0 / scale, u1: x1 / scale, v1: z1 / scale };
    if (rotUV) {
      const A: V3 = [x0, y, z1], B: V3 = [x1, y, z1], C: V3 = [x1, y, z0], D: V3 = [x0, y, z0];
      const n: V3 = [0, 1, 0];
      const uvs: [number, number][] = [[uv.u1, uv.v0], [uv.u1, uv.v1], [uv.u0, uv.v1], [uv.u0, uv.v0]];
      for (const i of [0, 1, 2, 0, 2, 3]) { const p = [A, B, C, D][i]; this.pos.push(...p); this.nor.push(...n); this.uv.push(...uvs[i]); this.col.push(color.r, color.g, color.b); }
      return;
    }
    this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], pl, uv, color);
  }

  // a quad in world coordinates with explicit uvs per corner
  raw(A: V3, B: V3, C: V3, D: V3, uvs: [number, number][], color: THREE.Color = WHITE) {
    const n = normal(A, B, C);
    for (const i of [0, 1, 2, 0, 2, 3]) { const p = [A, B, C, D][i]; this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.uv.push(uvs[i][0], uvs[i][1]); this.col.push(color.r, color.g, color.b); }
  }

  build(mat: THREE.Material, shadows = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere(); lean(g);
    const m = new THREE.Mesh(g, mat);
    m.castShadow = shadows; m.receiveShadow = true;
    m.matrixAutoUpdate = false; m.updateMatrix();
    return m;
  }
  get empty() { return this.pos.length === 0; }
}

const WHITE = new THREE.Color(1, 1, 1);

function normal(a: V3, b: V3, c: V3): V3 {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}

export const col = (hex: string | number) => new THREE.Color(hex);

// ---------- one draw per look, not one per piece: a hand-built landmark is hundreds of little meshes (a cornice, a
// lamp, a sign), each its own draw call; on a phone that was most of the frame (Moon Studio alone was 450 draws seen
// from anywhere downtown). This bakes a finished, settled, static group into one mesh per material per patch of
// ground. Materials that look the same are shared; any with a glow of its own (setNight turns those up at night) is
// kept as it is, so it still answers to its owner. Only for groups nothing moves or looks up afterwards.
const SKIP_KEYS = new Set(['uuid', 'id', 'name', 'version', 'userData', 'onBeforeCompile', 'customProgramCacheKey']);
function matKey(m: THREE.Material, glows?: Map<THREE.Material, string>): string {
  const s = m as THREE.MeshStandardMaterial;
  // a glow: left for its owner to dim and light, unless the owner says how it's lit (then look-alikes lit the same
  // way share one)
  const gk = glows?.get(m);
  if (s.emissive && s.emissive.getHex() !== 0 && gk === undefined) return 'id:' + m.uuid;
  if (m.onBeforeCompile && m.onBeforeCompile.toString() !== THREE.Material.prototype.onBeforeCompile.toString()) return 'id:' + m.uuid;
  const parts: string[] = [m.type];
  for (const k of Object.keys(m).sort()) {
    if (SKIP_KEYS.has(k) || k.startsWith('_')) continue;
    const v = (m as unknown as Record<string, unknown>)[k];
    if (v === null || v === undefined || typeof v === 'function') continue;
    if (typeof v === 'object') { const o = v as { isColor?: boolean; getHex?: () => number; uuid?: string; isVector2?: boolean; x?: number; y?: number }; parts.push(k + ':' + (o.isColor ? o.getHex!() : o.uuid ? o.uuid : o.isVector2 ? `${o.x},${o.y}` : 'o')); }
    else parts.push(k + ':' + v);
  }
  return (gk ? 'glow ' + gk + '|' : '') + parts.join('|');
}
// ---------- sign sheets: one-off pictures (each storefront sign is its own little canvas, so its own draw) packed into
// shared sheets, the uvs moved onto each one's spot. Only pictures that don't repeat (clamped, uvs inside 0..1)
type Sheet = { ck: string; ak: string; mat: THREE.MeshStandardMaterial; orig: THREE.Texture; em: THREE.Texture | null; piece: THREE.BufferGeometry; cast: boolean; recv: boolean };
const SHEET = 2048, PAD = 2;
type Pic = CanvasImageSource & { width: number; height: number };
const picOf = (t: THREE.Texture | null) => t && (t.image as Pic | undefined);
function atlasable(m: THREE.Material) {
  const s = m as THREE.MeshStandardMaterial;
  if (!s.isMeshStandardMaterial || m.transparent || !s.map) return false;
  const ok = (t: THREE.Texture | null) => {
    if (!t) return true;
    const im = picOf(t);
    return !!im && im.width > 0 && im.width <= 1024 && im.height <= 1024 && typeof HTMLCanvasElement !== 'undefined' && (im instanceof HTMLCanvasElement || (typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap) || (im instanceof HTMLImageElement && im.complete)) &&
      t.wrapS === THREE.ClampToEdgeWrapping && t.wrapT === THREE.ClampToEdgeWrapping && t.repeat.x === 1 && t.repeat.y === 1 && t.offset.x === 0 && t.offset.y === 0 && t.rotation === 0 && t.flipY;
  };
  return ok(s.map) && ok(s.emissiveMap) && !s.normalMap && !s.alphaMap && !s.roughnessMap && !s.aoMap && !s.bumpMap;
}
function inUnit(g: THREE.BufferGeometry) {
  const u = g.attributes.uv.array as Float32Array;
  for (let i = 0; i < u.length; i++) if (u[i] < -0.001 || u[i] > 1.001) return false;
  return true;
}
function packSheets(list: Sheet[], kept: Set<THREE.Material>, put: (k: string, m: THREE.Material, g: THREE.BufferGeometry, cast: boolean, recv: boolean) => void) {
  const byKey = new Map<string, Sheet[]>();
  for (const q of list) (byKey.get(q.ak) ?? byKey.set(q.ak, []).get(q.ak)!).push(q);
  for (const [ak, qs] of byKey) {
    // each picture once (pieces share them), tallest first, in shelves across the sheet
    const pics = [...new Set(qs.map((q) => q.orig))];
    if (pics.length < 2) { for (const q of qs) put(q.ck + '|' + ak, q.mat, q.piece, q.cast, q.recv); continue; }
    const emOf = new Map<THREE.Texture, THREE.Texture | null>(qs.map((q) => [q.orig, q.em]));
    pics.sort((a, b) => picOf(b)!.height - picOf(a)!.height);
    const spot = new Map<THREE.Texture, [number, number, number]>(); // [sheet, x, y]
    let sh = 0, x = PAD, y = PAD, rowH = 0;
    for (const t of pics) {
      const w = picOf(t)!.width, h = picOf(t)!.height;
      if (x + w + PAD > SHEET) { x = PAD; y += rowH + PAD * 2; rowH = 0; }
      if (y + h + PAD > SHEET) { sh++; x = PAD; y = PAD; rowH = 0; }
      spot.set(t, [sh, x, y]); x += w + PAD * 2; rowH = Math.max(rowH, h);
    }
    const anyEm = pics.some((t) => emOf.get(t));
    const mats: THREE.MeshStandardMaterial[] = [], heights: number[] = [];
    for (let n = 0; n <= sh; n++) {
      const used = pics.filter((t) => spot.get(t)![0] === n);
      const H = Math.min(SHEET, THREE.MathUtils.ceilPowerOfTwo(Math.max(...used.map((t) => spot.get(t)![2] + picOf(t)!.height + PAD))));
      const draw = (which: (t: THREE.Texture) => THREE.Texture, k = 1) => {
        const c = document.createElement('canvas'); c.width = SHEET * k; c.height = H * k;
        const g2 = c.getContext('2d')!; g2.scale(k, k);
        for (const t of used) {
          // (a glow picture can be smaller than its sign: stretched onto the sign's spot)
          const [, sx, sy] = spot.get(t)!, im = picOf(which(t))!, iw = im.width, ih = im.height, w = picOf(t)!.width, h = picOf(t)!.height;
          g2.drawImage(im, 0, 0, iw, ih, sx, sy, w, h);
          // the edges run on into the padding, so a far-off (mipmapped) sign doesn't pick up its neighbor
          g2.drawImage(im, 0, 0, 1, ih, sx - PAD, sy, PAD, h); g2.drawImage(im, iw - 1, 0, 1, ih, sx + w, sy, PAD, h);
          g2.drawImage(im, 0, 0, iw, 1, sx, sy - PAD, w, PAD); g2.drawImage(im, 0, ih - 1, iw, 1, sx, sy + h, w, PAD);
        }
        const tx = new THREE.CanvasTexture(c); const t0 = used[0];
        tx.colorSpace = t0.colorSpace; tx.anisotropy = t0.anisotropy; tx.magFilter = t0.magFilter; tx.minFilter = t0.minFilter; tx.generateMipmaps = t0.generateMipmaps;
        return tx;
      };
      // the first look stands for the sheet (so whoever dims and lights it still holds it)
      const usedSet = new Set(used);
      const rep = qs.find((q) => usedSet.has(q.orig) && !kept.has(q.mat) && !mats.includes(q.mat))?.mat ?? (qs.find((q) => q.orig === used[0])!.mat.clone() as THREE.MeshStandardMaterial);
      rep.map = draw((t) => t);
      rep.emissiveMap = anyEm ? draw((t) => emOf.get(t) ?? t, 0.5) : null; // (the glow at half size: it was mostly that already)
      rep.needsUpdate = true;
      mats[n] = rep;
      heights[n] = H;
    }
    // move every piece's uvs onto its picture's spot (by the picture it had before the swap)
    for (const q of qs) {
      const src = q.orig, [n, sx, sy] = spot.get(src)!, w = picOf(src)!.width, h = picOf(src)!.height, H = heights[n];
      const u = q.piece.attributes.uv.array as Float32Array;
      const uv = new Float32Array(u.length);
      for (let i = 0; i < u.length; i += 2) { uv[i] = (sx + u[i] * w) / SHEET; uv[i + 1] = 1 - (sy + (1 - u[i + 1]) * h) / H; }
      const pc = Object.assign(new THREE.BufferGeometry(), { attributes: { ...q.piece.attributes } });
      pc.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      put(q.ck + '|' + ak + '#' + n, mats[n], pc, q.cast, q.recv);
    }
  }
}
// a look with nothing but a color (no picture, glow, see-through or custom shader): bakeable into vertex colors
function plain(m: THREE.Material, glows?: Map<THREE.Material, string>) {
  const s = m as THREE.MeshStandardMaterial;
  if (!(s.isMeshStandardMaterial || (m as THREE.MeshLambertMaterial).isMeshLambertMaterial || (m as THREE.MeshPhongMaterial).isMeshPhongMaterial) || !s.color) return false;
  if (s.map || s.alphaMap || s.normalMap || s.bumpMap || s.emissiveMap || s.roughnessMap || s.metalnessMap || s.aoMap || s.lightMap || s.envMap) return false;
  if (m.transparent || m.opacity < 1 || m.alphaTest > 0 || glows?.has(m) || (s.emissive && s.emissive.getHex() !== 0)) return false;
  return !(m.onBeforeCompile && m.onBeforeCompile.toString() !== THREE.Material.prototype.onBeforeCompile.toString());
}
export function mergeStatic(root: THREE.Object3D, cell = 80, glowList?: [THREE.Material, ...number[]][]): { before: number; after: number } {
  const glows = glowList ? new Map(glowList.map(([m, ...k]) => [m, k.join(',')] as [THREE.Material, string])) : undefined;
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), M = new THREE.Matrix4(), P = new THREE.Vector3();
  const buckets = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; cast: boolean; recv: boolean }>();
  const shared = new Map<string, THREE.Material>();
  const gone: THREE.Mesh[] = [];
  const sheets: Sheet[] = [], kept = new Set<THREE.Material>();
  let before = 0;
  root.traverse((o) => {
    const me = o as THREE.Mesh;
    if (!me.isMesh || (me as unknown as THREE.InstancedMesh).isInstancedMesh || (me as unknown as THREE.SkinnedMesh).isSkinnedMesh || !me.geometry?.attributes.position) return;
    if (me.morphTargetInfluences || o.userData.keep || o.userData.abs || o.renderOrder) return;
    let vis = true; for (let q: THREE.Object3D | null = o; q && q !== root; q = q.parent) if (!q.visible) vis = false;
    if (!vis) return;
    const mats = Array.isArray(me.material) ? me.material : [me.material];
    if (mats.some((m) => (m as THREE.MeshStandardMaterial).vertexColors || (m as THREE.ShaderMaterial).isShaderMaterial)) return;
    before += mats.length;
    M.multiplyMatrices(inv, me.matrixWorld);
    const flip = M.determinant() < 0;
    let g = me.geometry.index ? me.geometry.toNonIndexed() : me.geometry.clone();
    g.applyMatrix4(M);
    if (!g.attributes.normal) g.computeVertexNormals();
    // the same set of attributes on everything merged together
    const n = g.attributes.position.count;
    const keep = new THREE.BufferGeometry();
    keep.setAttribute('position', g.attributes.position); keep.setAttribute('normal', g.attributes.normal);
    keep.setAttribute('uv', g.attributes.uv ?? new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (flip) { // a mirrored piece: put its triangles back the right way round
      for (const a of [keep.attributes.position, keep.attributes.normal, keep.attributes.uv] as THREE.BufferAttribute[]) {
        const s = a.itemSize, arr = a.array as Float32Array;
        for (let t = 0; t < n; t += 3) for (let c = 0; c < s; c++) { const x = arr[(t + 1) * s + c]; arr[(t + 1) * s + c] = arr[(t + 2) * s + c]; arr[(t + 2) * s + c] = x; }
      }
    }
    me.geometry.computeBoundingSphere(); P.copy(me.geometry.boundingSphere!.center).applyMatrix4(me.matrixWorld);
    const ck = `${Math.floor(P.x / cell)},${Math.floor(P.z / cell)}|${me.castShadow ? 1 : 0}${me.receiveShadow ? 1 : 0}|${o.userData.rigid ? 1 : 0}`;
    const groups = Array.isArray(me.material) && g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }];
    for (const gr of groups) {
      const mat = mats[gr.materialIndex ?? 0]; if (!mat || mat.visible === false) continue;
      let mk = matKey(mat, glows), sh: THREE.Material;
      let piece = groups.length > 1 ? sub(keep, gr.start, Math.min(gr.count, n - gr.start)) : keep;
      if (plain(mat, glows)) {
        // a plain painted look: its color goes into the vertices, so every plain look that differs only by color
        // shares one draw
        mk = 'vc|' + mk.replace(/\|color:\d+/, '');
        sh = shared.get(mk) ?? (() => { const c = mat.clone() as THREE.MeshStandardMaterial; c.color.setRGB(1, 1, 1); c.vertexColors = true; shared.set(mk, c); return c; })();
        const pc = piece === keep ? Object.assign(new THREE.BufferGeometry(), { attributes: { ...keep.attributes } }) : piece;
        const cnt = pc.attributes.position.count, arr = new Float32Array(cnt * 3), cl = (mat as THREE.MeshStandardMaterial).color;
        for (let i = 0; i < cnt; i++) { arr[i * 3] = cl.r; arr[i * 3 + 1] = cl.g; arr[i * 3 + 2] = cl.b; }
        pc.setAttribute('color', new THREE.BufferAttribute(arr, 3)); piece = pc;
      } else if (atlasable(mat) && inUnit(piece)) {
        // a one-off picture (a storefront sign): packed into a shared sheet below, with its look-alikes
        const ak = 'atlas|' + mk.replace(/\|(map|emissiveMap):[^|]*/g, '') + '|em:' + ((mat as THREE.MeshStandardMaterial).emissiveMap ? 1 : 0);
        sheets.push({ ck, ak, mat: mat as THREE.MeshStandardMaterial, orig: (mat as THREE.MeshStandardMaterial).map!, em: (mat as THREE.MeshStandardMaterial).emissiveMap, piece, cast: me.castShadow, recv: me.receiveShadow });
        continue;
      } else { sh = shared.get(mk) ?? (shared.set(mk, mat), mat); kept.add(sh); }
      const k = ck + '|' + mk;
      const b = buckets.get(k) ?? buckets.set(k, { mat: sh, geos: [], cast: me.castShadow, recv: me.receiveShadow }).get(k)!;
      b.geos.push(piece);
    }
    g.dispose();
    gone.push(me);
  });
  packSheets(sheets, kept, (k, mat, piece, cast, recv) => {
    const b = buckets.get(k) ?? buckets.set(k, { mat, geos: [], cast, recv }).get(k)!;
    b.geos.push(piece);
  });
  const goneSet = new Set<THREE.Object3D>(gone);
  for (const me of gone) {
    // anything hung on a merged piece that isn't merged itself (a light, a sprite) stays where it is in the world
    for (const c of [...me.children]) if (!goneSet.has(c)) root.attach(c);
    me.removeFromParent();
  }
  let after = 0;
  for (const b of buckets.values()) {
    const g = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false);
    if (!g) continue;
    g.computeBoundingSphere(); g.computeBoundingBox(); lean(g); // (phones: the JS copy goes once it's on the GPU)
    const m = new THREE.Mesh(g, b.mat); m.castShadow = b.cast; m.receiveShadow = b.recv;
    m.userData.settled = true; m.userData.merged = true; m.matrixAutoUpdate = false;
    root.add(m); after++;
  }
  // drop the groups left empty
  const empty: THREE.Object3D[] = [];
  root.traverse((o) => { if (o !== root && !(o as THREE.Mesh).isMesh && o.children.length === 0 && o.type === 'Group') empty.push(o); });
  for (const o of empty) o.removeFromParent();
  return { before, after };
}
function sub(g: THREE.BufferGeometry, start: number, count: number) {
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) { const a = g.attributes[name] as THREE.BufferAttribute; out.setAttribute(name, new THREE.BufferAttribute((a.array as Float32Array).slice(start * a.itemSize, (start + count) * a.itemSize), a.itemSize)); }
  return out;
}
