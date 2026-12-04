// Trees with real foliage: a tapered trunk and a few limbs, and a crown of crossed leaf cards cut out of a
// painted leaf texture (alpha-tested, so they cast leafy shadows). Three Memphis kinds: a big spreading oak,
// a dense dark magnolia, and a small many-stemmed crepe myrtle in bloom. Everything is drawn here in code.
// A chunk's trees are baked into two meshes (bark and leaves), so a whole block of trees is two draw calls.
import * as THREE from 'three';

export type Species = 'oak' | 'magnolia' | 'myrtle';
export const SPECIES: Species[] = ['oak', 'magnolia', 'myrtle'];

interface Part { pos: number[]; nor: number[]; uv: number[]; col: number[] }
const part = (): Part => ({ pos: [], nor: [], uv: [], col: [] });

// ---------- the 2027 look: real leaves and bark (CC0 Poly Haven, packed by tools/mound/look.py), set before the city is
// built. Without it (?oldlook) the leaves are painted ovals and the bark is drawn, as before.
export interface TreeLook { bark: THREE.Texture; barkNor: THREE.Texture; leaves: HTMLImageElement }
let LOOK: TreeLook | null = null;
export const setTreeLook = (l: TreeLook | null) => { LOOK = l; kits.clear(); };
// where each leaf sits in leaves.png, per kind (printed by look.py): narrow willow oak leaves, glossy magnolia, small myrtle
const LEAF_SPRITES = [[[26, 2, 33, 124], [111, 2, 32, 124], [194, 2, 37, 123], [31, 130, 23, 124], [116, 130, 23, 124], [203, 130, 19, 124]], [[270, 2, 57, 124], [363, 2, 40, 124], [441, 2, 54, 124], [282, 130, 32, 124], [364, 130, 38, 124], [443, 130, 51, 124]], [[514, 12, 81, 104], [599, 18, 81, 92], [684, 19, 81, 89], [514, 167, 81, 50], [599, 151, 81, 81], [696, 130, 57, 124]]];
const LEAF_USE = [[0, 1, 2, 0, 1, 2, 4], [0, 1, 2, 3, 4, 5], [0, 1, 2, 4, 5]]; // the willow's dry brown leaves only now and then
// each leaf in three lights: the shaded inside of the crown, as photographed, and sunlit on top
function leafStamps(img: HTMLImageElement) {
  return LEAF_SPRITES.map((kind, ki) => kind.map(([x, y, w, h]) => [['rgba(10,30,5,0.42)', 'source-atop'], null, ['rgba(235,255,170,0.12)', 'source-atop']].map((o) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
    g.drawImage(img, x, y, w, h, 0, 0, w, h);
    g.globalCompositeOperation = 'source-atop';
    if (ki === 0) { g.fillStyle = 'rgba(44,90,20,0.5)'; g.fillRect(0, 0, w, h); } // the willow leaves were shot pale: a Memphis-summer green
    if (ki === 1) { g.fillStyle = 'rgba(16,44,12,0.34)'; g.fillRect(0, 0, w, h); } // magnolia: darker, waxier
    if (o) { g.globalCompositeOperation = o[1] as GlobalCompositeOperation; g.fillStyle = o[0]; g.fillRect(0, 0, w, h); }
    return c;
  })));
}

// ---------- the leaf atlas: three columns, one per kind
function leafAtlas(lowSpec: boolean) {
  const S = LOOK && !lowSpec ? 512 : 256, c = document.createElement('canvas'); c.width = S * 3; c.height = S; const g = c.getContext('2d')!;
  const stamps = LOOK ? leafStamps(LOOK.leaves) : null;
  g.scale(S / 256, S / 256); // everything below is laid out on a 256 cell
  const rng = (() => { let s = 1234567; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const kinds: { greens: string[]; leaf: [number, number]; n: number; bloom?: string[] }[] = [
    { greens: ['#3f6a2a', '#4f7d30', '#5f8f38', '#365c24', '#6a9a40', '#2e5020'], leaf: [9, 5], n: 620 },
    { greens: ['#24401c', '#2e4e22', '#365a28', '#1e3418', '#40682e'], leaf: [15, 7], n: 360 },
    { greens: ['#4a7a30', '#5a8a38', '#3e6a28'], leaf: [7, 4], n: 380, bloom: ['#e070b0', '#d050a0', '#f090c8', '#c84898'] },
  ];
  kinds.forEach((k, col) => {
    const ox = col * 256, cx = ox + 128, cy = 128;
    // a couple of twigs under the leaves
    g.strokeStyle = '#4a3a2a'; g.lineWidth = 3;
    for (let t = 0; t < 5; t++) { const a = rng() * Math.PI * 2; g.beginPath(); g.moveTo(cx, cy + 20); g.lineTo(cx + Math.cos(a) * 90, cy + Math.sin(a) * 90); g.stroke(); }
    // leaves in clumps, dense in the middle, ragged at the edge
    const clumps = Array.from({ length: 7 }, () => { const a = rng() * Math.PI * 2, r = rng() * 62; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.9]; });
    for (let t = 0, n = stamps ? Math.round(k.n * 1.7) : k.n; t < n; t++) {
      const [qx, qy] = clumps[Math.floor(rng() * clumps.length)];
      const a = rng() * Math.PI * 2, r = Math.pow(rng(), 0.7) * 58;
      const x = qx + Math.cos(a) * r, y = qy + Math.sin(a) * r;
      if (Math.hypot(x - cx, y - cy) > 118) continue;
      const shade = (y - cy) / 120; // lighter on top
      g.fillStyle = k.greens[Math.floor(rng() * k.greens.length)];
      g.save(); g.translate(x, y); g.rotate(rng() * Math.PI);
      if (stamps) {
        // a real leaf, about as long as the painted one was wide, lit by where it sits in the clump
        const use = LEAF_USE[col], st = stamps[col][use[Math.floor(rng() * use.length)]];
        const im = st[shade < -0.2 && rng() < 0.6 ? 2 : shade > 0.25 && rng() < 0.6 ? 0 : 1], len = k.leaf[0] * 2.3 * (0.75 + rng() * 0.5);
        g.drawImage(im, -len * (im.width / im.height) / 2, -len / 2, len * (im.width / im.height), len);
      } else {
        g.globalAlpha = 1; g.beginPath(); g.ellipse(0, 0, k.leaf[0] * (0.7 + rng() * 0.6), k.leaf[1] * (0.7 + rng() * 0.6), 0, 0, Math.PI * 2); g.fill();
        if (shade < -0.2 && rng() < 0.5) { g.fillStyle = 'rgba(220,240,160,0.25)'; g.fill(); }
        if (shade > 0.3 && rng() < 0.5) { g.fillStyle = 'rgba(0,20,0,0.25)'; g.fill(); }
      }
      g.restore();
    }
    if (k.bloom) for (let t = 0; t < 520; t++) {
      const [qx, qy] = clumps[Math.floor(rng() * clumps.length)];
      const a = rng() * Math.PI * 2, r = Math.pow(rng(), 0.8) * 50, x = qx + Math.cos(a) * r, y = qy + Math.sin(a) * r - 6;
      if (Math.hypot(x - cx, y - cy) > 110) continue;
      if (stamps) {
        // a crepe myrtle bloom is a cone of crinkled little flowers: a few small dots, lit from above
        const c0 = k.bloom[Math.floor(rng() * k.bloom.length)];
        for (let f = 0; f < 4; f++) { g.fillStyle = f === 3 ? 'rgba(255,220,240,0.7)' : c0; g.beginPath(); g.arc(x + (rng() - 0.5) * 4, y + (rng() - 0.5) * 4 - (f === 3 ? 1 : 0), f === 3 ? 0.8 : 1 + rng() * 1.2, 0, Math.PI * 2); g.fill(); }
      } else { g.fillStyle = k.bloom[Math.floor(rng() * k.bloom.length)]; g.beginPath(); g.arc(x, y, 2 + rng() * 2.5, 0, Math.PI * 2); g.fill(); }
    }
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true;
  return t;
}

function barkTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d')!;
  g.fillStyle = '#5a4634'; g.fillRect(0, 0, 64, 128);
  for (let i = 0; i < 70; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(30,20,12,0.5)' : 'rgba(140,120,96,0.35)'; g.fillRect(Math.random() * 64, Math.random() * 128, 2 + Math.random() * 3, 10 + Math.random() * 30); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// ---------- templates: each kind built once in its own space (base at 0,0,0), then copied into chunks
interface Template { bark: Part; leaf: Part; r: number }
function cylinder(p: Part, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, seg: number) {
  const d = b.clone().sub(a), len = d.length(); d.normalize();
  const side = Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const u = new THREE.Vector3().crossVectors(d, side).normalize(), v = new THREE.Vector3().crossVectors(d, u).normalize();
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const n0 = u.clone().multiplyScalar(Math.cos(a0)).addScaledVector(v, Math.sin(a0)), n1 = u.clone().multiplyScalar(Math.cos(a1)).addScaledVector(v, Math.sin(a1));
    const p00 = a.clone().addScaledVector(n0, r0), p01 = a.clone().addScaledVector(n1, r0), p10 = b.clone().addScaledVector(n0, r1), p11 = b.clone().addScaledVector(n1, r1);
    const U0 = i / seg, U1 = (i + 1) / seg, V = len / 2;
    for (const [q, n, uu, vv] of [[p00, n0, U0, 0], [p01, n1, U1, 0], [p11, n1, U1, V], [p00, n0, U0, 0], [p11, n1, U1, V], [p10, n0, U0, V]] as [THREE.Vector3, THREE.Vector3, number, number][]) {
      p.pos.push(q.x, q.y, q.z); p.nor.push(n.x, n.y, n.z); p.uv.push(uu, vv); p.col.push(1, 1, 1);
    }
  }
}
// a cluster of three crossed cards around a point; normals point out from the crown's middle for soft, round shading
function cluster(p: Part, at: THREE.Vector3, size: number, col: number, mid: THREE.Vector3, rnd: () => number, shade: number) {
  const out = at.clone().sub(mid); out.y *= 0.6; out.normalize().add(new THREE.Vector3(0, 0.9, 0)).normalize();
  const u0 = col / 3 + 0.004, u1 = (col + 1) / 3 - 0.004, h = size / 2;
  const spin = rnd() * Math.PI;
  for (let k = 0; k < 3; k++) {
    const yaw = spin + (k * Math.PI) / 3, tilt = (rnd() - 0.5) * 0.7;
    const ax = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)), up = new THREE.Vector3(0, 1, 0).applyAxisAngle(ax, tilt);
    if (k === 2) up.set(0, 0, 0).add(new THREE.Vector3(-Math.sin(yaw), 0.15, Math.cos(yaw))).normalize(); // one card lies nearly flat, so the crown reads from above
    const c = [at.clone().addScaledVector(ax, -h).addScaledVector(up, -h), at.clone().addScaledVector(ax, h).addScaledVector(up, -h), at.clone().addScaledVector(ax, h).addScaledVector(up, h), at.clone().addScaledVector(ax, -h).addScaledVector(up, h)];
    const uv = [[u0, 0], [u1, 0], [u1, 1], [u0, 1]];
    for (const i of [0, 1, 2, 0, 2, 3]) { p.pos.push(c[i].x, c[i].y, c[i].z); p.nor.push(out.x, out.y, out.z); p.uv.push(uv[i][0], uv[i][1]); p.col.push(shade, shade, shade); }
  }
}
// a planter bush: leaf clusters packed into a low dome, base at 0 (the soil), about 0.9 m across and 0.6 m tall
function shrub(col: number, seed: number): Part {
  let s = seed * 9301 + 49297; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const leaf = part(), mid = new THREE.Vector3(0, 0.12, 0);
  for (let k = 0; k < 9; k++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.3, y = 0.2 + rnd() * 0.25 - r * 0.3;
    cluster(leaf, new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), 0.5 + rnd() * 0.18, col, mid, rnd, 0.78 + y * 0.4);
  }
  return leaf;
}
function template(kind: Species, seed: number): Template {
  let s = seed * 9301 + 49297; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const bark = part(), leaf = part();
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  if (kind === 'oak') {
    // a thick trunk splitting into four or five spreading limbs, a wide rounded crown
    const fork = V(0, 3.2, 0); cylinder(bark, V(0, 0, 0), fork, 0.42, 0.3, 7);
    const mid = V(0, 6.6, 0), limbs = 4 + Math.floor(rnd() * 2);
    for (let l = 0; l < limbs; l++) {
      const a = (l / limbs) * Math.PI * 2 + rnd() * 0.6, end = V(Math.cos(a) * (2.6 + rnd()), 6 + rnd() * 1.6, Math.sin(a) * (2.6 + rnd()));
      cylinder(bark, fork, end, 0.24, 0.1, 5);
    }
    for (let k = 0; k < 28; k++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 4.2, y = 5.2 + rnd() * 3.6 - (r / 4.2) * 1.2;
      cluster(leaf, V(Math.cos(a) * r, y, Math.sin(a) * r), 3.6 + rnd() * 1.3, 0, mid, rnd, 0.75 + (y - 5) * 0.08);
    }
    return { bark, leaf, r: 4.8 };
  }
  if (kind === 'magnolia') {
    // a straight trunk under a dense, dark, egg-shaped crown that comes nearly to the ground
    cylinder(bark, V(0, 0, 0), V(0, 6.5, 0), 0.26, 0.12, 6);
    const mid = V(0, 4.8, 0);
    for (let k = 0; k < 24; k++) {
      const y = 1.6 + rnd() * 6.6, w = 2.9 * Math.sin(Math.min(1, (y - 1.2) / 7.4) * Math.PI) + 0.4, a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * w;
      cluster(leaf, V(Math.cos(a) * r, y, Math.sin(a) * r), 2.4 + rnd() * 0.8, 1, mid, rnd, 0.7 + (y - 1.6) * 0.05);
    }
    return { bark, leaf, r: 3.2 };
  }
  // crepe myrtle: four thin smooth stems leaning out, a vase of pink-flowered crown
  const mid = V(0, 3.6, 0);
  for (let l = 0; l < 4; l++) { const a = (l / 4) * Math.PI * 2 + rnd() * 0.5; cylinder(bark, V(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12), V(Math.cos(a) * 1.1, 3.3, Math.sin(a) * 1.1), 0.09, 0.05, 5); }
  for (let k = 0; k < 12; k++) {
    const a = rnd() * Math.PI * 2, r = 0.4 + Math.sqrt(rnd()) * 1.8, y = 3 + rnd() * 1.8;
    cluster(leaf, V(Math.cos(a) * r, y, Math.sin(a) * r), 1.9 + rnd() * 0.6, 2, mid, rnd, 0.85 + rnd() * 0.15);
  }
  return { bark, leaf, r: 2.2 };
}

// ---------- the kit: shared materials and templates, and a baker for a chunk's worth of trees
export interface TreeKit { barkMat: THREE.MeshStandardMaterial; leafMat: THREE.MeshStandardMaterial; bake(list: { x: number; z: number; kind: Species; scale: number; yaw: number; tint: number }[], shadows: boolean): THREE.Mesh[]; radius(kind: Species): number;
  // one tree's own bark and leaf geometry, for an InstancedMesh of many copies (far-off woods: shared, so no per-tree memory)
  geo(kind: Species, variant: number): { bark: THREE.BufferGeometry; leaf: THREE.BufferGeometry }; variants: number;
  // the plants in the sidewalk planters: the same leaf photos as the trees, as small bushes (one mesh per chunk)
  bakeShrubs(list: { x: number; y: number; z: number; yaw: number; v: number }[]): THREE.Mesh | null }
// one kit per quality, shared by every builder that plants trees (one leaf atlas in memory, not one per landmark)
const kits = new Map<boolean, TreeKit>();
export function makeTreeKit(lowSpec: boolean): TreeKit {
  let k = kits.get(lowSpec);
  if (!k) { k = newTreeKit(lowSpec); kits.set(lowSpec, k); }
  return k;
}
function newTreeKit(lowSpec: boolean): TreeKit {
  const bark = LOOK ? LOOK.bark : barkTex(), atlas = leafAtlas(lowSpec);
  const barkMat = new THREE.MeshStandardMaterial({ map: bark, vertexColors: true, roughness: 1, ...(LOOK && !lowSpec ? { normalMap: LOOK.barkNor } : {}) });
  const leafMat = new THREE.MeshStandardMaterial({ map: atlas, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 });
  // both sides of a leaf card keep the crown's outward normal (no dark backsides): skip three's flip for back faces
  leafMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '')); };
  leafMat.customProgramCacheKey = () => 'leaf-no-flip';
  // a few variants of each kind, so neighbors don't match
  const T: Record<Species, Template[]> = { oak: [], magnolia: [], myrtle: [] };
  for (const k of SPECIES) for (let v = 0; v < (lowSpec ? 2 : 4); v++) T[k].push(template(k, v * 31 + k.length * 7));
  const tints = [new THREE.Color(1, 1, 1), new THREE.Color(0.92, 1, 0.86), new THREE.Color(1, 0.96, 0.84), new THREE.Color(0.86, 0.94, 0.9)];
  function bake(list: { x: number; z: number; kind: Species; scale: number; yaw: number; tint: number }[], shadows: boolean) {
    const B = part(), L = part();
    const add = (dst: Part, src: Part, x: number, z: number, s: number, cy: number, sy: number, tc: THREE.Color | null) => {
      for (let i = 0; i < src.pos.length; i += 3) {
        const px = src.pos[i] * s, py = src.pos[i + 1] * s, pz = src.pos[i + 2] * s;
        dst.pos.push(x + px * cy - pz * sy, py, z + px * sy + pz * cy);
        const nx = src.nor[i], nz = src.nor[i + 2];
        dst.nor.push(nx * cy - nz * sy, src.nor[i + 1], nx * sy + nz * cy);
        dst.col.push(src.col[i] * (tc ? tc.r : 1), src.col[i + 1] * (tc ? tc.g : 1), src.col[i + 2] * (tc ? tc.b : 1));
      }
      dst.uv.push(...src.uv);
    };
    for (const t of list) {
      const vs = T[t.kind], tp = vs[Math.floor(t.tint * 97) % vs.length], cy = Math.cos(t.yaw), sy = Math.sin(t.yaw);
      add(B, tp.bark, t.x, t.z, t.scale, cy, sy, null);
      add(L, tp.leaf, t.x, t.z, t.scale, cy, sy, tints[Math.floor(t.tint * 13) % tints.length]);
    }
    const mesh = (p: Part, m: THREE.Material, cast: boolean) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(p.col, 3));
      g.computeBoundingSphere();
      const me = new THREE.Mesh(g, m); me.castShadow = cast; me.receiveShadow = true; me.matrixAutoUpdate = false; return me;
    };
    return list.length ? [mesh(B, barkMat, shadows), mesh(L, leafMat, shadows)] : [];
  }
  const geos = new Map<string, { bark: THREE.BufferGeometry; leaf: THREE.BufferGeometry }>();
  const toGeo = (p: Part) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(p.col, 3));
    g.computeBoundingSphere(); return g;
  };
  const geo = (k: Species, v: number) => {
    const key = `${k}${v}`; let o = geos.get(key);
    if (!o) { const tp = T[k][v % T[k].length]; o = { bark: toGeo(tp.bark), leaf: toGeo(tp.leaf) }; geos.set(key, o); }
    return o;
  };
  // planter plants: a dense boxwood-like mound (the oak column's small leaves), and a flowering one (the crepe
  // myrtle column's pink blooms), a few variants each
  const SH = Array.from({ length: lowSpec ? 4 : 6 }, (_, v) => shrub(v % 2 === 0 ? 0 : 2, v * 17 + 5));
  function bakeShrubs(list: { x: number; y: number; z: number; yaw: number; v: number }[]) {
    if (!list.length) return null;
    const L = part();
    for (const t of list) {
      const src = SH[t.v % SH.length], cy = Math.cos(t.yaw), sy = Math.sin(t.yaw);
      for (let i = 0; i < src.pos.length; i += 3) {
        const px = src.pos[i], pz = src.pos[i + 2], nx = src.nor[i], nz = src.nor[i + 2];
        L.pos.push(t.x + px * cy - pz * sy, t.y + src.pos[i + 1], t.z + px * sy + pz * cy);
        L.nor.push(nx * cy - nz * sy, src.nor[i + 1], nx * sy + nz * cy);
      }
      L.uv.push(...src.uv); L.col.push(...src.col);
    }
    const me = new THREE.Mesh(toGeo(L), leafMat); me.castShadow = !lowSpec; me.receiveShadow = true; me.matrixAutoUpdate = false;
    return me;
  }
  return { barkMat, leafMat, bake, radius: (k) => T[k][0].r, geo, variants: T.oak.length, bakeShrubs };
}
