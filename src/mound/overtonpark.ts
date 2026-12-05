// Overton Park's grounds, from Jack's two aerials (5 Dec 2026) and OpenStreetMap (overtonspots.ts, made by
// tools/mound/overton.py): the Old Forest, the Greensward with Lenox Bayou and Overton Bark, and Overton Park 9.
// It's a city park, so everything keeps its real name.
//
//  the Old Forest State Natural Area: old-growth hardwoods over the middle and east of the park, a closed canopy of
//    tall oaks with magnolias under them, leaf litter on the floor, the paved and dirt trails through it, the East
//    Parkway Pavilion at its east edge and the trailhead signs where the Old Forest Trail goes in
//  the Greensward: the open lawn south of the zoo lot, kept clear; Lenox Bayou beside it (OSM still calls the pond
//    Rainbow Lake); Overton Bark, the fenced dog park at the Old Forest Lane end
//  Overton Park 9: the nine holes along Poplar, Golf Dr and Veterans Plaza Dr: the greens and tees and bunkers OSM
//    has, fairways mown along each hole's line where OSM has none, a flag on every green, trees between the holes,
//    the sign by the Abe Goodman clubhouse
//
// Cheap on purpose (a polish thread is cutting phone draw calls): every tree in the park is a handful of shared
// InstancedMeshes. Close to Mane they are the city's leafy trees (trees.ts); past NEAR they are one round crown on a
// trunk each, all in one draw; past FAR (inside the fog) nothing. The lists are refilled when Mane has moved 12 m.
// The ground (forest floor, turf, trails) is two merged meshes, the props one, the fence one, the signs one.
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import { G, col, canvas, tex, inside, centroid, orientedRect, frame, W, rng, type P2 } from './orangemound';
import { makeTreeKit, type Species } from './trees';
import { groundY } from './terrain';
import { PARK, FOREST, ZOO, GOLF_BOUNDS, GOLF, HOLES, CARTPATHS, TRAILS, DOG_PARK } from './overtonspots';

const PAVILION = /^East Parkway Pav[ai]l[io]on$/;
export const overtonParkIds = (D: RealData) => new Set(D.buildings.flatMap((b, i) => (b.n && PAVILION.test(b.n) ? [i] : [])));
// the Shell thread's grounds (overtonshell.ts): its lawn bowl, trees and food trucks; nothing of ours goes in there
const SHELL_BOX = [405, -1795, 545, -1635];

export interface OvertonPark { root: THREE.Group; skip: Set<number>; setNight(n: number): void; update(x: number, z: number): void }

interface Tree { x: number; z: number; y: number; s: number; yaw: number; tint: number; key: number; under: boolean }

export function buildOvertonPark(D: RealData, C: Colliders, lowSpec: boolean): OvertonPark {
  const root = new THREE.Group(); root.name = 'overton-grounds';
  const skip = overtonParkIds(D);
  if (!PARK.length || !D.roads.some((r) => r.n === 'Veterans Plaza Drive')) return { root, skip, setNight() {}, update() {} };
  const R = rng(1926), shadow = !lowSpec;
  const [px0, pz0, px1, pz1] = bounds(PARK.flat());

  // ---------- what's in the way: streets, trails, water, lots, buildings
  type Seg = [number, number, number, number, number];
  const segGrid = new Map<string, Seg[]>(), SC = 40;
  const addSeg = (s: Seg) => {
    const pad = s[4] + 4;
    for (let i = Math.floor((Math.min(s[0], s[2]) - pad) / SC); i <= Math.floor((Math.max(s[0], s[2]) + pad) / SC); i++)
      for (let j = Math.floor((Math.min(s[1], s[3]) - pad) / SC); j <= Math.floor((Math.max(s[1], s[3]) + pad) / SC); j++) (segGrid.get(i + ',' + j) ?? segGrid.set(i + ',' + j, []).get(i + ',' + j)!).push(s);
  };
  for (const r of D.roads) {
    const [x0, z0, x1, z1] = bounds(r.p); if (x1 < px0 - 60 || x0 > px1 + 60 || z1 < pz0 - 60 || z0 > pz1 + 60) continue;
    for (let k = 0; k + 3 < r.p.length; k += 2) addSeg([r.p[k], r.p[k + 1], r.p[k + 2], r.p[k + 3], r.w / 2 + (r.k <= 4 ? 4.5 : 2.5)]);
  }
  for (const t of TRAILS) for (let k = 0; k + 3 < t.p.length; k += 2) addSeg([t.p[k], t.p[k + 1], t.p[k + 2], t.p[k + 3], t.w / 2 + 1.6]);
  for (const p of CARTPATHS) for (let k = 0; k + 3 < p.length; k += 2) addSeg([p[k], p[k + 1], p[k + 2], p[k + 3], 2.6]);
  // (how near a spot is to anything long: a street with its sidewalks, a trail, a cart path; negative = on it)
  const clearOf = (x: number, z: number) => {
    let best = Infinity;
    for (const [ax, az, ex, ez, h] of segGrid.get(Math.floor(x / SC) + ',' + Math.floor(z / SC)) ?? []) {
      const dx = ex - ax, dz = ez - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - h);
    }
    return best;
  };
  const near = (x0: number, z0: number, x1: number, z1: number, m: number) => (p: number[]) => { const b = bounds(p); return b[2] > x0 - m && b[0] < x1 + m && b[3] > z0 - m && b[1] < z1 + m; };
  const inPark = near(px0, pz0, px1, pz1, 30);
  const keepOut = [
    ...D.areas.filter((a) => (a.t === 'w' || a.t === 'k' || a.t === 'p' || a.t === 'c' || (a.n && /Greensward/i.test(a.n))) && inPark(a.p)).map((a) => a.p),
    ...ZOO, ...(DOG_PARK.length ? [DOG_PARK] : []),
    ...GOLF.filter((g) => g.k !== 'rough').map((g) => g.p),
    ...[...skip].map((bi) => grow(D.buildings[bi].p, 6)), // the pavilion (its map outline isn't solid: we build it open)
  ];
  const kBounds = keepOut.map(bounds);
  const outside = (x: number, z: number, m: number) => {
    if (x > SHELL_BOX[0] && x < SHELL_BOX[2] && z > SHELL_BOX[1] && z < SHELL_BOX[3]) return false;
    for (let q = 0; q < keepOut.length; q++) {
      const b = kBounds[q]; if (x < b[0] - m || x > b[2] + m || z < b[1] - m || z > b[3] + m) continue;
      const p = keepOut[q];
      if (inside(p, x, z) || inside(p, x + m, z) || inside(p, x - m, z) || inside(p, x, z + m) || inside(p, x, z - m)) return false;
    }
    return true;
  };
  const inAny = (rings: number[][], x: number, z: number) => rings.some((p) => inside(p, x, z));
  const holeLines = HOLES.map((h) => h.p);
  const holeD = (x: number, z: number) => { let d = Infinity; for (const p of holeLines) d = Math.min(d, segDist(p, x, z)); return d; };
  const clubhouse = D.buildings.find((b) => b.n === 'Abe Goodman Golf Clubhouse');

  // ---------- the trees: the Old Forest's canopy on a jittered grid, magnolias under it, and trees between the holes
  const trees: Tree[] = [];
  const V = makeTreeKit(lowSpec).variants;
  const keys: [Species, number][] = [];
  for (let v = 0; v < Math.min(V, lowSpec ? 2 : 3); v++) keys.push(['oak', v]);
  for (let v = 0; v < Math.min(V, 2); v++) keys.push(['magnolia', v]);
  const oakKeys = keys.filter((k) => k[0] === 'oak').length;
  const plant = (x: number, z: number, s: number, under: boolean, trunk: number) => {
    if (!C.free(x - trunk, z - trunk, x + trunk, z + trunk)) return false;
    const r = R();
    trees.push({ x, z, y: NaN, s, yaw: r * Math.PI * 2, tint: R(), key: under ? oakKeys + Math.floor(R() * (keys.length - oakKeys)) : Math.floor(R() * oakKeys), under });
    return true;
  };
  {
    const [fx0, fz0, fx1, fz1] = bounds(FOREST.flat());
    const step = lowSpec ? 16 : 11;
    for (let x = fx0 + step / 2; x < fx1; x += step) for (let z = fz0 + step / 2; z < fz1; z += step) {
      if (R() < 0.08) continue;
      const tx = x + (R() - 0.5) * step * 0.8, tz = z + (R() - 0.5) * step * 0.8;
      if (!inAny(FOREST, tx, tz) || inAny(GOLF_BOUNDS, tx, tz)) continue;
      if (clearOf(tx, tz) < 0 || !outside(tx, tz, 2.5)) continue;
      plant(tx, tz, 1.45 + R() * 0.7, false, 1.2);
    }
    // the understory: magnolias and young trees, only drawn close up
    const us = lowSpec ? 30 : 17;
    for (let x = fx0 + us / 2; x < fx1; x += us) for (let z = fz0 + us / 2; z < fz1; z += us) {
      const tx = x + (R() - 0.5) * us * 0.9, tz = z + (R() - 0.5) * us * 0.9;
      if (!inAny(FOREST, tx, tz) || inAny(GOLF_BOUNDS, tx, tz) || clearOf(tx, tz) < 0 || !outside(tx, tz, 2)) continue;
      plant(tx, tz, 0.7 + R() * 0.5, true, 0.9);
    }
    // the golf course: clumps between the holes, never in a fairway's line, on a green, tee or bunker
    const gs = lowSpec ? 26 : 20;
    const [gx0, gz0, gx1, gz1] = bounds(GOLF_BOUNDS.flat());
    for (let x = gx0 + gs / 2; x < gx1; x += gs) for (let z = gz0 + gs / 2; z < gz1; z += gs) {
      if (R() < 0.35) continue;
      const tx = x + (R() - 0.5) * gs * 0.8, tz = z + (R() - 0.5) * gs * 0.8;
      if (!inAny(GOLF_BOUNDS, tx, tz) || holeD(tx, tz) < 22 || clearOf(tx, tz) < 0 || !outside(tx, tz, 5)) continue;
      if (clubhouse && Math.hypot(tx - centroid(clubhouse.p)[0], tz - centroid(clubhouse.p)[1]) < 30) continue;
      plant(tx, tz, 1.1 + R() * 0.6, false, 1.2);
    }
  }
  // every trunk is solid (and knows its bark for the blasters' wet marks, as the city's trees do)
  for (const t of trees) C.addCircle(t.x, t.z, 0.3 + (t.under ? 0 : 0.15)).tree = keys[t.key][0] === 'oak' ? 0.375 * t.s : 0.235 * t.s;

  // the tree meshes: the full leafy tree per kind close up, one round crown on a trunk past that
  const kit = makeTreeKit(lowSpec);
  const counts = keys.map((_, k) => trees.filter((t) => t.key === k).length);
  const nearSets = keys.map(([kind, v], k) => {
    const g = kit.geo(kind, v), n = Math.max(1, counts[k]);
    const bark = new THREE.InstancedMesh(g.bark, kit.barkMat, n), leaf = new THREE.InstancedMesh(g.leaf, kit.leafMat, n);
    for (const m of [bark, leaf]) { m.count = 0; m.castShadow = shadow; m.receiveShadow = true; m.userData.abs = true; m.matrixAutoUpdate = false; root.add(m); }
    leaf.setColorAt(0, new THREE.Color(1, 1, 1));
    return { bark, leaf };
  });
  const cg = crownGeo();
  const far = new THREE.InstancedMesh(cg.crown, new THREE.MeshStandardMaterial({ map: crownTex(), vertexColors: true, roughness: 1 }), Math.max(1, trees.length));
  const farTrunk = new THREE.InstancedMesh(cg.trunk, new THREE.MeshStandardMaterial({ color: '#4a3c2e', roughness: 1 }), Math.max(1, trees.length));
  for (const m of [far, farTrunk]) { m.count = 0; m.castShadow = false; m.receiveShadow = !lowSpec; m.userData.abs = true; m.matrixAutoUpdate = false; root.add(m); }
  far.setColorAt(0, new THREE.Color(1, 1, 1));
  // (phones: the leafy trees' big alpha-tested cards are what a phone pays for, layer on layer looking up into a
  // forest, so only the nearest few are leafy there; the fog closes in by 220 m)
  const NEAR = lowSpec ? 32 : 130, FAR = lowSpec ? 210 : 560, UNDER = lowSpec ? 28 : NEAR;
  let lx = Infinity, lz = Infinity, nNear = 0, nFar = 0;
  const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), tc = new THREE.Color();
  function refill(x: number, z: number) {
    lx = x; lz = z;
    const n = keys.map(() => 0); let f = 0;
    for (const t of trees) {
      const d = Math.hypot(t.x - x, t.z - z);
      if (d > FAR || (t.under && d > UNDER)) continue;
      if (Number.isNaN(t.y)) t.y = groundY(t.x, t.z) - 0.15;
      q.setFromAxisAngle(Y, t.yaw); ps.set(t.x, t.y, t.z); sc.setScalar(t.s); mx.compose(ps, q, sc);
      tc.setRGB(0.88 + t.tint * 0.16, 0.94 + t.tint * 0.1, 0.84 + (1 - t.tint) * 0.12);
      if (d < NEAR) {
        const s = nearSets[t.key], i = n[t.key]++;
        s.bark.setMatrixAt(i, mx); s.leaf.setMatrixAt(i, mx); s.leaf.setColorAt(i, tc);
      } else { far.setMatrixAt(f, mx); farTrunk.setMatrixAt(f, mx); far.setColorAt(f, tc); f++; }
    }
    nearSets.forEach((s, k) => {
      for (const m of [s.bark, s.leaf]) { m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = true; if (n[k]) m.computeBoundingSphere(); }
      if (s.leaf.instanceColor) s.leaf.instanceColor.needsUpdate = true;
    });
    for (const m of [far, farTrunk]) { m.count = f; m.visible = f > 0; m.instanceMatrix.needsUpdate = true; if (f) m.computeBoundingSphere(); }
    if (far.instanceColor) far.instanceColor.needsUpdate = true;
    nNear = n.reduce((a, b) => a + b, 0); nFar = f;
  }

  // ---------- the ground: the forest floor, the golf turf, the trails and cart paths
  const floorG = new G(), turf = new G(), mown = new G(), props = new G(), fence = new G(), signs = new G();
  const fill = (g: G, p: number[], y: number, k: THREE.Color, s = 4) => {
    const pts = []; for (let i = 0; i < p.length; i += 2) pts.push(new THREE.Vector2(p[i], p[i + 1]));
    let tris: number[][]; try { tris = THREE.ShapeUtils.triangulateShape(pts, []); } catch { return; }
    for (const [a, b, c] of tris) g.tri([pts[a].x, y, pts[a].y], [pts[b].x, y, pts[b].y], [pts[c].x, y, pts[c].y], [pts[a].x / s, pts[a].y / s], [pts[b].x / s, pts[b].y / s], [pts[c].x / s, pts[c].y / s], [0, 1, 0], k);
  };
  // (heights over the ground: the park's lawns are at 4 mm, lots 8 mm, streets 30 mm; ours fit between)
  for (const p of FOREST) fill(floorG, p, 0.006, col('#ffffff'), 7);
  for (const g of GOLF) if (g.k === 'rough') fill(turf, g.p, 0.007, col('#5f7d3a'));
  // fairways: OSM's own where it has them, else a mown strip along the hole's line, from past the tee to the green
  const fairways = GOLF.filter((g) => g.k === 'fairway').map((g) => g.p);
  for (const h of HOLES) {
    const mid = along(h.p, lineLen(h.p) / 2);
    if (h.par <= 3 || fairways.some((p) => inside(p, mid[0], mid[1]))) continue;
    const L = lineLen(h.p), w = h.par >= 5 ? 17 : 15;
    const strip = corridor(h.p, Math.min(55, L * 0.28), L - 10, w);
    if (strip.length >= 6) fairways.push(strip);
  }
  for (const p of fairways) fill(mown, p, 0.012, col('#8fbf52'), 7);
  for (const g of GOLF) {
    if (g.k === 'green') { fill(mown, grow(g.p, 1.6), 0.014, col('#86b84c'), 7); fill(mown, g.p, 0.016, col('#7ccf5a'), 3); }
    else if (g.k === 'tee') fill(mown, g.p, 0.016, col('#86c457'), 2);
    else if (g.k === 'bunker') { fill(turf, grow(g.p, 0.5), 0.017, col('#b8a982'), 3); fill(turf, g.p, 0.018, col('#e2d3ad'), 3); }
  }
  const ribbon = (g: G, p: number[], w: number, y: number, k: THREE.Color) => {
    const n = p.length / 2; if (n < 2) return;
    const L: number[][] = [], Rr: number[][] = [];
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      let dx = p[b * 2] - p[a * 2], dz = p[b * 2 + 1] - p[a * 2 + 1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      L.push([p[i * 2] - dz * w / 2, y, p[i * 2 + 1] + dx * w / 2]); Rr.push([p[i * 2] + dz * w / 2, y, p[i * 2 + 1] - dx * w / 2]);
    }
    let u = 0;
    for (let i = 0; i + 1 < n; i++) {
      const du = Math.hypot(p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]) / 3;
      g.quad(L[i], Rr[i], Rr[i + 1], L[i + 1], [0, u], [w / 3, u], [w / 3, u + du], [0, u + du], [0, 1, 0], k); u += du;
    }
  };
  for (const t of TRAILS) ribbon(turf, t.p, t.w, 0.02, col(t.d ? '#8a6c48' : '#8e8a82'));
  for (const p of CARTPATHS) ribbon(turf, p, 2.2, 0.022, col('#9c978c'));

  // ---------- Overton Park 9: a flag on every green, tee markers at every hole
  for (const g of GOLF) if (g.k === 'green') {
    const [cx, cz] = centroid(g.p);
    props.cyl(cx, 0, cz, 0.022, 0.018, 2.3, 5, col('#f2f2ee'));
    const f = col(R() < 0.5 ? '#e8c020' : '#d8342c');
    props.quad([cx, 2.3, cz], [cx + 0.55, 2.18, cz], [cx + 0.55, 1.88, cz], [cx, 1.95, cz], [0, 0], [1, 0], [1, 1], [0, 1], [0, 0, 1], f);
    props.cyl(cx, 0, cz, 0.11, 0.11, 0.01, 8, col('#202020'));
  }
  for (const h of HOLES) {
    const [ax, az] = [h.p[0], h.p[1]], [bx, bz] = along(h.p, 4), dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1;
    for (const sd of [-1, 1]) props.cyl(ax + (-dz / l) * sd * 2.2 + (dx / l) * 2, 0, az + (dx / l) * sd * 2.2 + (dz / l) * 2, 0.09, 0.07, 0.22, 6, col('#2a5ad0'));
  }

  // ---------- Overton Bark: a black chain-link fence round the dog park, a gate on the side nearest the lane
  if (DOG_PARK.length >= 6) {
    const p = DOG_PARK, n = p.length / 2, [dcx, dcz] = centroid(p);
    let gate = 0, gd = Infinity;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, mxp = (p[i * 2] + p[j * 2]) / 2, mzp = (p[i * 2 + 1] + p[j * 2 + 1]) / 2, d = clearOf(mxp, mzp); if (d < gd && Math.hypot(p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1]) > 6) { gd = d; gate = i; } }
    const post = col('#1c1e1c');
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ax = p[i * 2], az = p[i * 2 + 1], ex = p[j * 2], ez = p[j * 2 + 1], L = Math.hypot(ex - ax, ez - az);
      if (L < 0.3) continue;
      const ux = (ex - ax) / L, uz = (ez - az) / L, out: P2 = [uz, -ux];
      const runs: [number, number][] = i === gate ? [[0, L / 2 - 0.8], [L / 2 + 0.8, L]] : [[0, L]];
      for (const [s0, s1] of runs) {
        if (s1 - s0 < 0.2) continue;
        const A: P2 = [ax + ux * s0, az + uz * s0], B: P2 = [ax + ux * s1, az + uz * s1];
        fence.wall(A, B, 0.04, 1.5, out, 0, (s1 - s0) / 1.2, 0, 1.25);
        props.wall(A, B, 1.48, 1.54, out, 0, 1, 0, 1, post); props.wall(B, A, 1.48, 1.54, [-out[0], -out[1]], 0, 1, 0, 1, post);
        const np = Math.max(1, Math.round((s1 - s0) / 3));
        for (let k = 0; k <= np; k++) { const s = s0 + ((s1 - s0) * k) / np; props.cyl(ax + ux * s, 0, az + uz * s, 0.04, 0.04, 1.58, 5, post); }
        C.addPoly([A[0] - out[0] * 0.06, A[1] - out[1] * 0.06, B[0] - out[0] * 0.06, B[1] - out[1] * 0.06, B[0] + out[0] * 0.06, B[1] + out[1] * 0.06, A[0] + out[0] * 0.06, A[1] + out[1] * 0.06], 1.6);
      }
    }
    // benches for the owners, a water bowl stand
    for (const [a, b] of [[-0.35, 0.2], [0.3, -0.25]] as const) {
      const bx = dcx + (p[0] - dcx) * a + (p[4] - dcx) * b, bz = dcz + (p[1] - dcz) * a + (p[5] - dcz) * b;
      const F = frame(bx, bz, 1, 0);
      props.box(F, 0, 0, 0.42, 1.8, 0.06, 0.45, col('#7a5a38')); props.box(F, -0.7, 0, 0, 0.08, 0.42, 0.4, post); props.box(F, 0.7, 0, 0, 0.08, 0.42, 0.4, post);
      C.addCircle(bx, bz, 0.5);
    }
    props.cyl(dcx, 0, dcz, 0.14, 0.12, 0.9, 6, col('#3a5a7a')); props.cyl(dcx, 0.9, dcz, 0.3, 0.32, 0.08, 8, col('#3a5a7a'));
    const [gx, gz] = [(p[gate * 2] + p[((gate + 1) % n) * 2]) / 2, (p[gate * 2 + 1] + p[((gate + 1) % n) * 2 + 1]) / 2];
    // its sign by the gate, beside the path in: outside if there's room before the lane, else just inside the fence
    const gl = Math.hypot(gx - dcx, gz - dcz) || 1, ox = (gx - dcx) / gl, oz = (gz - dcz) / gl;
    for (const [out, side] of [[2, 2.6], [2, -2.6], [-1.6, 2.6], [-1.6, -2.6]]) {
      const sx = gx + ox * out - oz * side, sz = gz + oz * out + ox * side;
      if (clearOf(sx, sz) > 1.8 || out < 0) { sign(signs, props, C, sx, sz, Math.atan2(ox, oz), 3); break; }
    }
  }

  // ---------- the East Parkway Pavilion (1925): an open shelter on stucco piers under a red tile hip roof
  for (const bi of skip) {
    const o = orientedRect(D.buildings[bi].p), F = frame(o.cx, o.cz, -Math.sin(o.yaw), Math.cos(o.yaw)), hw = o.w / 2, hd = o.d / 2;
    const stucco = col('#d8cbb0'), trim = col('#efe6d2'), tile = col('#8a3624'), floor = col('#a59c8c');
    props.box(F, 0, 0, 0, o.w + 1, 0.12, o.d + 1, floor);
    const piers: P2[] = [];
    const nx = Math.max(2, Math.round(o.w / 5.5)), nz = Math.max(2, Math.round(o.d / 5.5));
    for (let i = 0; i <= nx; i++) for (const b of [-hd, hd]) piers.push([-hw + (o.w * i) / nx, b]);
    for (let j = 1; j < nz; j++) for (const a of [-hw, hw]) piers.push([a, -hd + (o.d * j) / nz]);
    for (const [a, b] of piers) {
      const corner = Math.abs(Math.abs(a) - hw) < 0.1 && Math.abs(Math.abs(b) - hd) < 0.1, s = corner ? 1.1 : 0.7;
      props.box(F, a, b, 0.12, s, 3.2, s, stucco); props.box(F, a, b, 3.1, s + 0.2, 0.25, s + 0.2, trim);
      const [wx, wz] = W(F, a, b); C.addBox(wx - s / 2, wz - s / 2, wx + s / 2, wz + s / 2, 4.6);
    }
    // the band over the openings, all round, then the roof
    for (const [a0, a1, b0, b1] of [[-hw, hw, -hd, -hd], [-hw, hw, hd, hd], [-hw, -hw, -hd, hd], [hw, hw, -hd, hd]]) {
      const w = Math.max(0.5, a1 - a0), d = Math.max(0.5, b1 - b0);
      props.box(F, (a0 + a1) / 2, (b0 + b1) / 2, 3.35, w + 0.5, 0.9, d + 0.5, stucco);
    }
    props.hip(F, -hw, hw, -hd, hd, 4.25, 0.48, 9, 0.9, tile, 2, props, trim);
    // picnic tables under it
    for (let i = 0; i < 4; i++) {
      const a = (i % 2 ? 1 : -1) * hw * 0.42, b = (i < 2 ? 1 : -1) * hd * 0.4;
      props.box(F, a, b, 0.72, 2.2, 0.06, 0.85, col('#6e4e30')); props.box(F, a, b - 0.7, 0.42, 2.2, 0.05, 0.3, col('#6e4e30')); props.box(F, a, b + 0.7, 0.42, 2.2, 0.05, 0.3, col('#6e4e30'));
      props.box(F, a - 0.8, b, 0.12, 0.08, 0.6, 1.6, col('#3a3a38')); props.box(F, a + 0.8, b, 0.12, 0.08, 0.6, 1.6, col('#3a3a38'));
    }
    // its sign faces East Parkway
    const [sx, sz] = W(F, 0, hd + 6), [ex, ez] = W(F, 0, hd + 50), [wx2, wz2] = W(F, 0, -hd - 50);
    const east = clearOf(ex, ez) < clearOf(wx2, wz2) ? 1 : -1, [qx, qz] = W(F, 0, east * (hd + 6));
    void sx; void sz;
    if (clearOf(qx, qz) > 0) sign(signs, props, C, qx, qz, Math.atan2(F.nx * east, F.nz * east), 5);
  }

  // ---------- the signs: the Old Forest trailheads, the Greensward, Lenox Bayou, Overton Park 9
  {
    // by a street (the nearest spot that's 3 m clear of it), facing it
    const byStreet = (x: number, z: number, cell: number) => {
      for (let r = 0; r < 40; r += 2) for (let a = 0; a < 16; a++) {
        const tx = x + Math.cos((a / 16) * Math.PI * 2) * r, tz = z + Math.sin((a / 16) * Math.PI * 2) * r, d = clearOf(tx, tz);
        if (d > 1 && d < 4 && outside(tx, tz, 1) && C.free(tx - 1.4, tz - 0.5, tx + 1.4, tz + 0.5)) {
          // face the way the ground clears fastest toward the street
          let best = 0, bd = Infinity;
          for (let k = 0; k < 16; k++) { const dd = clearOf(tx + Math.cos((k / 16) * Math.PI * 2) * 3, tz + Math.sin((k / 16) * Math.PI * 2) * 3); if (dd < bd) { bd = dd; best = k; } }
          const ang = (best / 16) * Math.PI * 2;
          sign(signs, props, C, tx, tz, Math.atan2(Math.cos(ang), Math.sin(ang)), cell); return true;
        }
      }
      return false;
    };
    const oft = D.roads.filter((r) => r.n === 'Old Forest Trail').flatMap((r) => [[r.p[0], r.p[1]], [r.p[r.p.length - 2], r.p[r.p.length - 1]]]);
    if (oft.length) {
      const w = oft.reduce((a, b) => (b[0] < a[0] ? b : a)), e = oft.reduce((a, b) => (b[0] > a[0] ? b : a));
      byStreet(w[0], w[1], 0); byStreet(e[0], e[1], 0);
    }
    const gw = D.areas.find((a) => a.n && /Greensward/i.test(a.n));
    if (gw) { const [cx, cz] = centroid(gw.p); let b = [gw.p[0], gw.p[1]]; for (let k = 0; k < gw.p.length; k += 2) if (gw.p[k + 1] > b[1]) b = [gw.p[k], gw.p[k + 1]]; byStreet(b[0] + (cx - b[0]) * 0.05, b[1] + (cz - b[1]) * 0.05, 1); }
    const bayou = D.areas.find((a) => a.t === 'w' && a.n === 'Rainbow Lake');
    if (bayou && gw) {
      const [gx, gz] = centroid(gw.p); let b = [bayou.p[0], bayou.p[1]], bd = Infinity;
      for (let k = 0; k < bayou.p.length; k += 2) { const d = Math.hypot(bayou.p[k] - gx, bayou.p[k + 1] - gz); if (d < bd) { bd = d; b = [bayou.p[k], bayou.p[k + 1]]; } }
      const l = Math.hypot(gx - b[0], gz - b[1]) || 1, sx = b[0] + ((gx - b[0]) / l) * 5, sz = b[1] + ((gz - b[1]) / l) * 5;
      sign(signs, props, C, sx, sz, Math.atan2(gx - b[0], gz - b[1]), 2);
    }
    if (clubhouse) { const [cx, cz] = centroid(clubhouse.p); byStreet(cx, cz + 16, 4); }
  }

  // ---------- the materials and meshes
  const floorM = new THREE.MeshStandardMaterial({ map: floorTex(lowSpec, lowSpec ? 1 : 8), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const turfM = new THREE.MeshStandardMaterial({ map: groundTex(false, lowSpec ? 1 : 4), vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const mownM = new THREE.MeshStandardMaterial({ map: groundTex(true, lowSpec ? 1 : 4), vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const propM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  const fenceM = new THREE.MeshStandardMaterial({ map: chainTex(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.2 });
  const signM = new THREE.MeshStandardMaterial({ map: signAtlas(), roughness: 0.8 });
  for (const [g, m, cast] of [[floorG, floorM, false], [turf, turfM, false], [mown, mownM, false], [props, propM, shadow], [fence, fenceM, false], [signs, signM, shadow]] as const) if (!g.empty) root.add(g.build(m, cast));

  const stats = () => ({ draws: root.children.filter((c) => c.visible).length, at: [Math.round(lx), Math.round(lz)], trees: trees.length, near: nNear, far: nFar, under: trees.filter((t) => t.under).length, fairways: fairways.length });
  Object.defineProperty(root.userData, 'stats', { get: stats, enumerable: true });
  root.userData.signs = placed.slice();
  root.userData.trees = () => trees.map((t) => [Math.round(t.x), Math.round(t.z), t.under ? 1 : 0]);
  return {
    root, skip,
    setNight() {},
    update(x: number, z: number) { if (Math.hypot(x - lx, z - lz) > 12) refill(x, z); },
  };
}

// ---------- shapes
function bounds(p: number[]): [number, number, number, number] {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
  return [x0, z0, x1, z1];
}
function segDist(p: number[], x: number, z: number) {
  let d = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return d;
}
const lineLen = (p: number[]) => { let l = 0; for (let i = 0; i + 3 < p.length; i += 2) l += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); return l; };
function along(p: number[], s: number): P2 {
  for (let i = 0; i + 3 < p.length; i += 2) {
    const l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
    if (s <= l || i + 4 >= p.length) { const t = Math.min(1, s / (l || 1)); return [p[i] + (p[i + 2] - p[i]) * t, p[i + 1] + (p[i + 3] - p[i + 1]) * t]; }
    s -= l;
  }
  return [p[0], p[1]];
}
// a fairway: the hole's line from s0 to s1, w each side, its ends rounded (an outline, counterclockwise or not)
function corridor(p: number[], s0: number, s1: number, w: number) {
  if (s1 - s0 < 10) return [];
  const N = Math.max(2, Math.ceil((s1 - s0) / 12)), pts: P2[] = [];
  for (let k = 0; k <= N; k++) pts.push(along(p, s0 + ((s1 - s0) * k) / N));
  const dir = (k: number): P2 => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(N, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  // a little wider in the landing area (the middle), narrower off the tee and at the green
  const wid = (k: number) => w * (0.75 + 0.35 * Math.sin((k / N) * Math.PI));
  const L: number[] = [], Rr: number[] = [];
  for (let k = 0; k <= N; k++) { const [dx, dz] = dir(k), ww = wid(k); L.push(pts[k][0] - dz * ww, pts[k][1] + dx * ww); Rr.push(pts[k][0] + dz * ww, pts[k][1] - dx * ww); }
  const cap = (k: number, sgn: number) => {
    const [dx, dz] = dir(k), ww = wid(k), out: number[] = [];
    // from the left side (normal (-dz, dx)) round the end to the right side
    for (let a = 1; a < 6; a++) { const t = (a / 6) * Math.PI, c = Math.cos(t), s = Math.sin(t); out.push(pts[k][0] + (-dz * c + dx * s * sgn) * ww, pts[k][1] + (dx * c + dz * s * sgn) * ww); }
    return out;
  };
  // left side forward, round the far end, right side back, round the near end
  const out = [...L];
  const ce = cap(N, 1); for (let i = 0; i < ce.length; i += 2) out.push(ce[i], ce[i + 1]);
  for (let k = N; k >= 0; k--) out.push(Rr[k * 2], Rr[k * 2 + 1]);
  const cs = cap(0, -1); for (let i = cs.length - 2; i >= 0; i -= 2) out.push(cs[i], cs[i + 1]);
  return out;
}
// an outline pushed out about m meters (from its middle; the greens and bunkers are round enough)
function grow(p: number[], m: number) {
  const [cx, cz] = centroid(p), out: number[] = [];
  for (let i = 0; i < p.length; i += 2) { const dx = p[i] - cx, dz = p[i + 1] - cz, l = Math.hypot(dx, dz) || 1; out.push(p[i] + (dx / l) * m, p[i + 1] + (dz / l) * m); }
  return out;
}

// one round crown for the trees past NEAR (an oak's shape: the kit's oak is ~10 m tall, crown 4.8 m out), and its trunk
// (a separate mesh with a plain bark color, sharing the crowns' matrices)
function crownGeo() {
  const crown = new THREE.IcosahedronGeometry(1, 1); // (already one vertex per corner)
  const r = rng(77), pa = crown.attributes.position as THREE.BufferAttribute, cols: number[] = [], uvs: number[] = [];
  const bump = new Map<string, number>(), raw: number[] = [];
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), k = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    let b = bump.get(k); if (b === undefined) { b = 0.85 + r() * 0.3; bump.set(k, b); }
    raw.push(x, y, z);
    pa.setXYZ(i, x * 5.3 * b, 6.9 + y * 3.1 * b - (y < 0 ? 0.6 : 0), z * 5.3 * b);
    const lit = 0.62 + Math.max(0, y) * 0.38 + (b - 1) * 0.8;
    cols.push(lit, lit, lit);
  }
  // the leaf texture laid on each face from the side it faces most (no stretched streaks down the sides)
  for (let t = 0; t < pa.count; t += 3) {
    let nx = 0, ny = 0, nz = 0; for (let v = 0; v < 3; v++) { nx += raw[(t + v) * 3]; ny += raw[(t + v) * 3 + 1]; nz += raw[(t + v) * 3 + 2]; }
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    for (let v = 0; v < 3; v++) {
      const x = raw[(t + v) * 3], y = raw[(t + v) * 3 + 1], z = raw[(t + v) * 3 + 2];
      if (ay >= ax && ay >= az) uvs.push(x * 0.9, z * 0.9); else if (ax >= az) uvs.push(z * 0.9, y * 0.6); else uvs.push(x * 0.9, y * 0.6);
    }
  }
  crown.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  crown.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); crown.computeVertexNormals();
  const trunk = new THREE.CylinderGeometry(0.28, 0.42, 5.4, 5, 1, true).translate(0, 2.7, 0);
  trunk.deleteAttribute('uv');
  return { crown, trunk };
}

// ---------- painted textures: ground grain (leaf litter, turf), mowing stripes, chain link, the sign atlas
function groundTex(stripes: boolean, aniso: number) {
  const S = 128, [c, g] = canvas(S, S, true), r = rng(stripes ? 5 : 9);
  g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, S, S);
  if (stripes) { g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(0, 0, S, S / 2); g.fillStyle = 'rgba(200,208,190,0.45)'; g.fillRect(0, S / 2, S, S / 2); }
  for (let i = 0; i < 900; i++) { const v = 170 + Math.floor(r() * 85); g.fillStyle = `rgba(${v},${v},${v},0.35)`; g.fillRect(r() * S, r() * S, 1 + r() * 3, 1 + r() * 3); }
  return tex(c, true, aniso);
}
// the far crowns: clumps of leaves in light and shade (a repeating patch, no holes)
function crownTex() {
  const S = 128, [c, g] = canvas(S, S, true), r = rng(31);
  g.fillStyle = '#5a7a3a'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 700; i++) {
    const x = r() * S, y = r() * S, s = 2 + r() * 5, v = r();
    g.fillStyle = v < 0.3 ? '#3a5626' : v < 0.62 ? '#6a8c44' : v < 0.9 ? '#7e9c52' : '#a2b878';
    for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { g.beginPath(); g.ellipse(x + ox, y + oy, s, s * 0.7, r() * 3, 0, Math.PI * 2); g.fill(); }
  }
  return tex(c, true, 4);
}
// the Old Forest's floor: last fall's leaves, brown and tan, with patches of green (ferns, seedlings, moss), 7 m a repeat
function floorTex(lowSpec: boolean, aniso: number) {
  const S = lowSpec ? 256 : 512, [c, g] = canvas(S, S, true), r = rng(53);
  g.fillStyle = '#5a4a32'; g.fillRect(0, 0, S, S);
  const dab = (x: number, y: number, rx: number, ry: number, a: number) => { for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, a, 0, Math.PI * 2); g.fill(); } };
  // green patches first, then the leaves over them
  for (let i = 0; i < 14; i++) { const x = r() * S, y = r() * S; for (let k = 0; k < 40; k++) { g.fillStyle = ['#3e5a24', '#4a6a2a', '#35501e'][k % 3]; dab(x + (r() - 0.5) * S * 0.18, y + (r() - 0.5) * S * 0.18, S * 0.012 * (1 + r()), S * 0.008 * (1 + r()), r() * 3); } }
  const leaves = ['#6e5434', '#7c6038', '#5e4428', '#8a6a3e', '#4a3a24', '#93774a'];
  for (let i = 0; i < S * 9; i++) { g.fillStyle = leaves[Math.floor(r() * leaves.length)]; dab(r() * S, r() * S, S * 0.006 * (1 + r()), S * 0.0035 * (1 + r()), r() * 3); }
  for (let i = 0; i < 18; i++) { g.strokeStyle = '#3a2c1c'; g.lineWidth = S * 0.006; const x = r() * S, y = r() * S, a = r() * 3, l = S * (0.03 + r() * 0.05); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } // twigs
  return tex(c, true, aniso);
}
function chainTex() {
  const [c, g] = canvas(64, 64, true);
  g.strokeStyle = '#202422'; g.lineWidth = 2;
  for (let k = -64; k < 128; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 64, 64); g.stroke(); g.beginPath(); g.moveTo(k + 64, 0); g.lineTo(k, 64); g.stroke(); }
  return tex(c, true, 4);
}
const SIGN_TEXT: [string, string][] = [['OLD FOREST', 'STATE NATURAL AREA'], ['THE GREENSWARD', 'OVERTON PARK'], ['LENOX BAYOU', 'OVERTON PARK'], ['OVERTON BARK', 'DOG PARK'], ['OVERTON PARK 9', 'GOLF COURSE'], ['EAST PARKWAY', 'PAVILION']];
function signAtlas() {
  const w = 512, h = 128, [c, g] = canvas(w, h * SIGN_TEXT.length, true);
  SIGN_TEXT.forEach(([a, b], i) => {
    const y = i * h;
    g.fillStyle = '#4a3422'; g.fillRect(0, y, w, h);
    g.strokeStyle = '#e8dcc0'; g.lineWidth = 4; g.strokeRect(10, y + 10, w - 20, h - 20);
    g.fillStyle = '#f0e6cc'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 46px Georgia, serif'; g.fillText(a, w / 2, y + 50, w - 50);
    g.font = '26px Georgia, serif'; g.fillText(b, w / 2, y + 95, w - 60);
  });
  const t = tex(c, false, 8); return t;
}
// a park sign: a brown board on two posts, the same words on both faces; at (x, z), its face toward yaw
const placed: number[][] = [];
function sign(signs: G, props: G, C: Colliders, x: number, z: number, yaw: number, cell: number) {
  placed.push([Math.round(x), Math.round(z), cell]);
  const F = frame(x, z, Math.sin(yaw), Math.cos(yaw)), wood = col('#3a2818'), n = SIGN_TEXT.length;
  props.box(F, -1.1, 0, 0, 0.14, 1.9, 0.14, wood); props.box(F, 1.1, 0, 0, 0.14, 1.9, 0.14, wood);
  props.box(F, 0, 0, 0.7, 2.7, 1.0, 0.1, wood);
  const v0 = 1 - (cell + 1) / n, v1 = 1 - cell / n;
  for (const sd of [1, -1]) {
    const A = W(F, -1.3 * sd, 0.06 * sd), B = W(F, 1.3 * sd, 0.06 * sd);
    signs.quad([A[0], 0.75, A[1]], [B[0], 0.75, B[1]], [B[0], 1.65, B[1]], [A[0], 1.65, A[1]], [0, v0], [1, v0], [1, v1], [0, v1], [F.nx * sd, 0, F.nz * sd]);
  }
  for (const s of [-1.1, 1.1]) { const [px, pz] = W(F, s, 0); C.addCircle(px, pz, 0.12); }
}
