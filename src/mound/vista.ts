// The view off the I-40 bridge. The city is streamed in around you (600 m or so), and the fog sits close; up on the
// bridge the fog is pulled back (main.ts) and this fills in what's past the streamed city: the downtown skyline
// (every tall building as a plain block with windows, tucked just inside its real one so the real one wins where it's
// built) on a coarse version of the ground, and across the river the Arkansas side: low green land, a sandbar and a
// tree line along the bank.
import * as THREE from 'three';
import { groundY } from './terrain';
import type { Species, TreeKit } from './trees';

interface Bld { h: number; p: number[] }
export interface Vista { root: THREE.Group; set(k: number): void; setNight(n: number): void }

const WATER = -18.6;
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export function buildVista(buildings: Bld[], skip: Set<number>, lowSpec: boolean, kit: TreeKit): Vista {
  const root = new THREE.Group(); root.userData.abs = true;
  const far = new THREE.Group(); far.visible = false; root.add(far);

  // ---------- the skyline
  const [wc, wg] = [document.createElement('canvas'), null as unknown as CanvasRenderingContext2D];
  void wg; wc.width = 64; wc.height = 64; const g = wc.getContext('2d')!;
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#5a6470'; for (let y = 10; y < 64; y += 32) for (let x = 6; x < 64; x += 16) g.fillRect(x, y, 10, 16); // the windows, two floors a tile
  const wt = new THREE.CanvasTexture(wc); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.colorSpace = THREE.SRGBColorSpace;
  const [ec] = [document.createElement('canvas')]; ec.width = 64; ec.height = 64; const eg = ec.getContext('2d')!;
  eg.fillStyle = '#000'; eg.fillRect(0, 0, 64, 64);
  for (let y = 10; y < 64; y += 32) for (let x = 6; x < 64; x += 16) { eg.fillStyle = Math.random() < 0.55 ? '#ffd890' : '#1a1a1a'; eg.fillRect(x, y, 10, 16); }
  const et = new THREE.CanvasTexture(ec); et.wrapS = et.wrapT = THREE.RepeatWrapping; et.colorSpace = THREE.SRGBColorSpace;
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [];
  const PAL = ['#c8bca4', '#a8a8a8', '#8a7060', '#9aa8b4', '#d8d0c0', '#6a7888', '#b0a090', '#7c8c94'].map((c) => new THREE.Color(c));
  const push = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, c: THREE.Color) => { pos.push(x, y, z); nor.push(nx, ny, nz); uv.push(u, v); col.push(c.r, c.g, c.b); };
  buildings.forEach((b, i) => {
    if (b.h < 12 || skip.has(i)) return;
    const p = b.p; let cx = 0, cz = 0; const n = p.length / 2;
    for (let k = 0; k < p.length; k += 2) { cx += p[k]; cz += p[k + 1]; }
    cx /= n; cz /= n;
    if (cx < -5300 || cx > -3300 || cz < -4400 || cz > -500) return;
    // tuck it in: 1.2 m inside its footprint all round, and a meter under its roof
    const q: number[] = [];
    for (let k = 0; k < p.length; k += 2) { const dx = p[k] - cx, dz = p[k + 1] - cz, d = Math.hypot(dx, dz) || 1, f = Math.max(0.3, 1 - 1.2 / d); q.push(cx + dx * f, cz + dz * f); }
    const base = groundY(cx, cz) - 1, top = base + b.h;
    const c = PAL[Math.floor(hash(i) * PAL.length)];
    // which way round the outline goes, so the walls face out
    let area = 0; for (let k = 0, j = q.length - 2; k < q.length; j = k, k += 2) area += (q[j] - q[k]) * (q[j + 1] + q[k + 1]);
    const ccw = area > 0;
    let run = 0;
    for (let k = 0; k < q.length; k += 2) {
      const k2 = (k + 2) % q.length;
      let ax = q[k], az = q[k + 1], bx = q[k2], bz = q[k2 + 1];
      if (!ccw) { [ax, az, bx, bz] = [bx, bz, ax, az]; }
      const L = Math.hypot(bx - ax, bz - az); if (L < 0.1) continue;
      const nx = (bz - az) / L, nz = -(bx - ax) / L;
      const u0 = run / 8, u1 = (run + L) / 8, v0 = 0, v1 = (top - base) / 7; run += L;
      push(ax, base, az, nx, 0, nz, u0, v0, c); push(bx, base, bz, nx, 0, nz, u1, v0, c); push(bx, top, bz, nx, 0, nz, u1, v1, c);
      push(ax, base, az, nx, 0, nz, u0, v0, c); push(bx, top, bz, nx, 0, nz, u1, v1, c); push(ax, top, az, nx, 0, nz, u0, v1, c);
    }
    // the roof
    const pts = []; for (let k = 0; k < q.length; k += 2) pts.push(new THREE.Vector2(q[k], q[k + 1]));
    const roof = c.clone().multiplyScalar(0.7);
    for (const [a, b2, c2] of THREE.ShapeUtils.triangulateShape(pts, [])) {
      const A = pts[a], B = pts[b2], Cc = pts[c2];
      // keep it facing up
      const up = (B.x - A.x) * (Cc.y - A.y) - (B.y - A.y) * (Cc.x - A.x) < 0;
      for (const P of up ? [A, B, Cc] : [A, Cc, B]) push(P.x, top, P.y, 0, 1, 0, 0.01, 0.01, roof);
    }
  });
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const skyM = new THREE.MeshStandardMaterial({ vertexColors: true, map: wt, emissiveMap: et, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.8 });
  far.add(new THREE.Mesh(sg, skyM));

  // ---------- the ground under it, coarse, and a little under the real ground so the streamed city covers it
  {
    const X0 = -5400, X1 = -3300, Z0 = -4500, Z1 = -500, ST = lowSpec ? 60 : 40;
    const nx = Math.round((X1 - X0) / ST), nz = Math.round((Z1 - Z0) / ST);
    const gp: number[] = [], gc: number[] = [], idx: number[] = [];
    const green = new THREE.Color('#5f7048'), town = new THREE.Color('#7e7c74'), cc = new THREE.Color();
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = X0 + i * ST, z = Z0 + j * ST, y = groundY(x, z);
      gp.push(x, y - 1.2, z);
      cc.copy(green).lerp(town, 0.3 + 0.5 * hash(i * 7 + j * 131)); gc.push(cc.r, cc.g, cc.b);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      // not over the river (it has its own water)
      if (Math.min(gp[a * 3 + 1], gp[b * 3 + 1], gp[c * 3 + 1], gp[d * 3 + 1]) < WATER) continue;
      idx.push(a, c, b, b, c, d);
    }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gg.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3)); gg.setIndex(idx); gg.computeVertexNormals();
    far.add(new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
  }

  // ---------- Arkansas: low green land past the west bank (always there; the fog hides it from town)
  {
    const BANK = -6245, LAND = WATER + 4.5;
    const lg = new THREE.PlaneGeometry(9000, 16000, 1, 1); lg.rotateX(-Math.PI / 2);
    const [c, g2] = [document.createElement('canvas'), 0]; void g2; c.width = 256; c.height = 256; const x = c.getContext('2d')!;
    x.fillStyle = '#5e7a3a'; x.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 18; k++) { x.fillStyle = ['#6a8640', '#557034', '#7a8a48', '#4e6a32'][k % 4]; x.fillRect(Math.random() * 256, Math.random() * 256, 30 + Math.random() * 90, 20 + Math.random() * 60); } // fields
    const lt = new THREE.CanvasTexture(c); lt.wrapS = lt.wrapT = THREE.RepeatWrapping; lt.repeat.set(18, 32); lt.colorSpace = THREE.SRGBColorSpace;
    const land = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ map: lt, roughness: 1 }));
    land.position.set(BANK - 4500 - 40, LAND, -2600); root.add(land);
    // the sandbar sloping down into the water
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(16000, 60).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c8b48a', roughness: 1 }));
    sand.position.set(BANK - 10, (LAND + WATER) / 2 + 0.3, -2600);
    { const a = sand.geometry.attributes.position as THREE.BufferAttribute; for (let k = 0; k < a.count; k++) a.setY(k, a.getX(k) > 0 ? -2.4 : 2.2); a.needsUpdate = true; sand.geometry.computeVertexNormals(); }
    root.add(sand);
    // the tree line along the bank: cottonwoods and willows, drawn with the city's own leafy trees (trees.ts), one
    // InstancedMesh per tree shape so a thousand trees share a handful of geometries. Each has a soft dark-green core in its
    // crown, so from far off, where the leaf cards thin out, it still reads as a full round tree. Only drawn from the
    // bridge (the fog hides the far bank from town)
    const woods = new THREE.Group(); far.add(woods);
    const N = lowSpec ? 360 : 900, kinds: Species[] = ['oak', 'oak', 'oak', 'magnolia'], V = Math.min(kit.variants, 2);
    type T = { x: number; z: number; s: number; yaw: number; tint: number };
    const sets = new Map<string, T[]>();
    for (let k = 0; k < N; k++) {
      const z = -8000 + (k / N) * 11000 + (hash(k) - 0.5) * 12, xx = BANK - 45 - hash(k + 9) * 70;
      const kind = kinds[Math.floor(hash(k + 11) * kinds.length)], v = Math.floor(hash(k + 13) * V), key = `${kind}|${v}`;
      (sets.get(key) ?? sets.set(key, []).get(key)!).push({ x: xx, z, s: (kind === 'oak' ? 1.5 : 1.7) + hash(k + 3) * 0.9, yaw: hash(k + 7) * Math.PI * 2, tint: hash(k + 5) });
    }
    const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), tc = new THREE.Color();
    const coreM = new THREE.MeshStandardMaterial({ color: '#36522a', roughness: 1 }), coreG = new THREE.IcosahedronGeometry(1, 2);
    const cores = new THREE.InstancedMesh(coreG, coreM, N); let ci = 0;
    for (const [key, list] of sets) {
      const [kind, v] = key.split('|') as [Species, string], G = kit.geo(kind, +v);
      const bark = new THREE.InstancedMesh(G.bark, kit.barkMat, list.length), leaf = new THREE.InstancedMesh(G.leaf, kit.leafMat, list.length);
      list.forEach((t, i) => {
        q.setFromAxisAngle(Y, t.yaw); ps.set(t.x, LAND - 0.3, t.z); sc.setScalar(t.s); mx.compose(ps, q, sc);
        bark.setMatrixAt(i, mx); leaf.setMatrixAt(i, mx);
        leaf.setColorAt(i, tc.setRGB(0.9 + t.tint * 0.15, 0.95 + t.tint * 0.08, 0.85 + (1 - t.tint) * 0.1));
        // the core sits inside the crown: wide and flattened in an oak, tall and egg-shaped in the denser kind
        if (kind === 'oak') { ps.set(t.x, LAND - 0.3 + 6.6 * t.s, t.z); sc.set(3.3 * t.s, 1.8 * t.s, 3.3 * t.s); }
        else { ps.set(t.x, LAND - 0.3 + 4.8 * t.s, t.z); sc.set(2.3 * t.s, 3.0 * t.s, 2.3 * t.s); }
        mx.compose(ps, q, sc); cores.setMatrixAt(ci++, mx);
      });
      for (const m of [bark, leaf]) { m.computeBoundingSphere(); m.matrixAutoUpdate = false; woods.add(m); }
    }
    cores.computeBoundingSphere(); cores.matrixAutoUpdate = false; woods.add(cores);
  }

  return {
    root,
    set(k) { far.visible = k > 0.05; },
    setNight(n) { skyM.emissiveIntensity = n * 1.4; skyM.color.setScalar(1 - n * 0.6); },
  };
}
