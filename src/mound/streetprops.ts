// Sidewalk furniture a ride can plow through: trash cans, parking meters, bike racks and benches. Each kind is one
// shared model; a chunk draws its copies as one InstancedMesh per kind, and every copy is a soft collider (collide.ts
// Soft), so a car knocks it flat the way it does a one-way sign (main.ts knockProp). A trash can's lid comes off and
// its trash spills (main.ts spillCan). Planters are not here: they stay solid, in the chunk's prop mesh (real.ts).
// Where each district puts what: FURNITURE below; the placing is real.ts dressStreet.
import * as THREE from 'three';
import { addEdges } from './skatespots';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { District } from './kit';
import type { Colliders, Soft } from './collide';

export type PropKind = 'can' | 'lid' | 'meter' | 'rack' | 'bench' | 'hydrant' | 'crate';

// ---------- the models: built once, colored per vertex (a can's body is near-white, tinted per copy by instance color)
function part(g: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, ry = 0) {
  const n = g.index ? g.toNonIndexed() : g;
  n.rotateY(ry); n.translate(x, y, z);
  const c = new THREE.Color(color), a = new Float32Array(n.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; }
  n.setAttribute('color', new THREE.BufferAttribute(a, 3));
  n.deleteAttribute('uv');
  return n;
}
const box = (w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0) => part(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z);
const cyl = (r0: number, r1: number, h: number, seg: number, color: string, x = 0, y = 0, z = 0) => part(new THREE.CylinderGeometry(r1, r0, h, seg), color, x, y + h / 2, z);

let GEO: Record<PropKind, THREE.BufferGeometry> | null = null;
function models() {
  if (GEO) return GEO;
  // a slatted steel can: a dark liner inside 14 upright slats between two bands (the slats take the instance color)
  const slats: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2; // each slat's width runs along the can's rim
    slats.push(part(new THREE.BoxGeometry(0.07, 0.86, 0.035).translate(0, 0.43, 0), '#ffffff', Math.cos(a) * 0.31, 0.04, Math.sin(a) * 0.31, -a - Math.PI / 2));
  }
  GEO = {
    can: mergeGeometries([cyl(0.27, 0.27, 0.88, 10, '#202124', 0, 0.03), ...slats, cyl(0.335, 0.335, 0.07, 14, '#d8d8d8', 0, 0.14), cyl(0.335, 0.335, 0.07, 14, '#d8d8d8', 0, 0.76)])!,
    lid: mergeGeometries([cyl(0.35, 0.3, 0.1, 14, '#d0d0d0', 0, 0.9), cyl(0.3, 0.12, 0.1, 14, '#d0d0d0', 0, 1.0)])!,
    meter: mergeGeometries([box(0.07, 1.05, 0.07, '#2c2e33'), box(0.2, 0.34, 0.16, '#4a4e56', 0, 1.05), box(0.14, 0.08, 0.17, '#7fa8c8', 0, 1.25), cyl(0.1, 0.02, 0.06, 8, '#4a4e56', 0, 1.39)])!,
    rack: mergeGeometries([-0.45, 0.45].flatMap((e) => [box(0.05, 0.85, 0.05, '#18191b', -0.35, 0, e), box(0.05, 0.85, 0.05, '#18191b', 0.35, 0, e), box(0.75, 0.05, 0.05, '#18191b', 0, 0.82, e)]))!,
    // a bench along local z: seat, back toward -x, two cast legs
    bench: mergeGeometries([box(0.45, 0.06, 1.8, '#2a3a30', 0, 0.42), box(0.05, 0.42, 1.8, '#2a3a30', -0.24, 0.48), box(0.42, 0.42, 0.06, '#151617', 0, 0, -0.75), box(0.42, 0.42, 0.06, '#151617', 0, 0, 0.75)])!,
    // a fire hydrant: silver barrel on a flange, a red bonnet, two hose outlets and the big pumper outlet toward the street (+x)
    hydrant: mergeGeometries([cyl(0.17, 0.17, 0.06, 10, '#8c9096'), cyl(0.12, 0.11, 0.52, 10, '#b8bcc2', 0, 0.06), cyl(0.15, 0.15, 0.05, 10, '#a8acb2', 0, 0.56),
      cyl(0.13, 0.03, 0.14, 10, '#c42a22', 0, 0.61), cyl(0.03, 0.03, 0.06, 6, '#c42a22', 0, 0.75),
      part(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 8).rotateX(Math.PI / 2), '#c42a22', 0, 0.42, 0.15), part(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 8).rotateX(Math.PI / 2), '#c42a22', 0, 0.42, -0.15),
      part(new THREE.CylinderGeometry(0.075, 0.075, 0.12, 8).rotateZ(Math.PI / 2), '#c42a22', 0.15, 0.36, 0)])!,
    // a stack of wooden produce crates by a shop door: two on the ground, one on top, dark gaps between the slats
    crate: mergeGeometries([[-0.33, 0, 0], [0.33, 0, 0.03], [0, 0.42, -0.02]].flatMap(([x, y, z], i) => [
      box(0.6, 0.4, 0.42, i === 2 ? '#a88452' : '#b8945e', x, y, z), box(0.62, 0.035, 0.44, '#5a4128', x, y + 0.13, z), box(0.62, 0.035, 0.44, '#5a4128', x, y + 0.27, z)]))!,
  };
  return GEO;
}
let MAT: THREE.MeshStandardMaterial | null = null;
const mat = () => (MAT ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 }));

// ---------- what each district puts out. can: the slats' color; every: a can at every lamp (else every other one on the
// big streets); meters/racks/benches/planters: one every N lamps (0 = none). Downtown is the 2027 Downtown Memphis
// look (black slatted cans, smart meters at the curb); the shop streets of Midtown get green cans, racks and benches;
// the neighborhoods keep a can now and then and a bench at the corner
export interface Furniture { can: string; every: boolean; meters: boolean; racks: number; benches: number; planters: number; hydrants: number; crates: number }
const DT: Furniture = { can: '#1c1d20', every: true, meters: true, racks: 3, benches: 4, planters: 5, hydrants: 3, crates: 7 };
const SHOPS: Furniture = { can: '#2f5a3a', every: true, meters: true, racks: 4, benches: 6, planters: 7, hydrants: 3, crates: 5 };
const MID: Furniture = { can: '#2f5a3a', every: false, meters: false, racks: 5, benches: 7, planters: 0, hydrants: 4, crates: 0 };
const HOOD: Furniture = { can: '#2f5a3a', every: false, meters: false, racks: 0, benches: 9, planters: 0, hydrants: 4, crates: 0 };
const RIVER: Furniture = { can: '#1c1d20', every: true, meters: false, racks: 4, benches: 3, planters: 0, hydrants: 5, crates: 0 };
export const FURNITURE: Record<District, Furniture> = {
  downtown: DT, beale: DT, southMain: DT, uptown: DT,
  overtonSquare: SHOPS, cooperYoung: SHOPS, medical: { ...SHOPS, can: '#1e2c50', planters: 0 },
  midtown: MID, crosstown: MID, fairgrounds: MID,
  riverfront: RIVER, mudIsland: RIVER,
  orangeMound: HOOD, southMemphis: HOOD, overtonPark: { ...HOOD, benches: 4 },
};

// ---------- one chunk's copies
interface Place { kind: Exclude<PropKind, 'lid'>; x: number; z: number; yaw: number; tint: THREE.Color | null; key: string; r: number }
const SOFT_R: Record<Place['kind'], number> = { can: 0.38, meter: 0.12, rack: 0.6, bench: 0.85, hydrant: 0.2, crate: 0.6 };
// every copy ever placed, by spot: a chunk that's rebuilt points the same soft collider at its new meshes, and a copy
// that was knocked over stays gone
const placed = new Map<string, Soft>();
// every hydrant standing or knocked, for the blaster refill (main.ts) without looking through all the furniture
export const HYDRANTS: Soft[] = [];

export class StreetBatch {
  private list: Place[] = [];
  constructor(private C: Colliders) {}
  // already standing here from an earlier build of this chunk (its collider is in the way of a free() test now)
  had(x: number, z: number) { return placed.has(key(x, z)); }
  add(kind: Place['kind'], x: number, z: number, yaw: number, tint?: string) {
    const k = key(x, z), s = placed.get(k);
    if (s?.hit) return; // knocked over earlier: it isn't put back
    this.list.push({ kind, x, z, yaw, tint: tint ? new THREE.Color(tint) : null, key: k, r: SOFT_R[kind] });
  }
  build(shadows: boolean): THREE.InstancedMesh[] {
    if (!this.list.length) return [];
    const G = models(), out: THREE.InstancedMesh[] = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3();
    const kinds: PropKind[] = ['can', 'lid', 'meter', 'rack', 'bench', 'hydrant', 'crate'];
    const meshes = new Map<PropKind, THREE.InstancedMesh>();
    for (const kd of kinds) {
      const n = this.list.filter((pl) => (kd === 'lid' ? pl.kind === 'can' : pl.kind === kd)).length;
      if (!n) continue;
      const im = new THREE.InstancedMesh(G[kd], mat(), n);
      im.count = 0; im.castShadow = shadows && kd !== 'lid'; im.receiveShadow = true; im.matrixAutoUpdate = false;
      im.userData.shared = true; // its model is shared by every chunk: never dispose the geometry with the chunk
      meshes.set(kd, im); out.push(im);
    }
    for (const pl of this.list) {
      const parts: [THREE.InstancedMesh, number][] = [];
      for (const kd of pl.kind === 'can' ? (['can', 'lid'] as const) : [pl.kind]) {
        const im = meshes.get(kd)!, i = im.count++;
        im.setMatrixAt(i, m.compose(p.set(pl.x, 0, pl.z), q.setFromAxisAngle(up, pl.yaw), one));
        if (pl.tint) im.setColorAt(i, pl.tint); else if (im.instanceColor) im.setColorAt(i, WHITE); // a can's lid matches its slats
        parts.push([im, i]);
      }
      let s = placed.get(pl.key);
      if (!s) { const ns: Soft = { x: pl.x, z: pl.z, parts, kind: pl.kind }; placed.set(pl.key, ns); this.C.addCircle(pl.x, pl.z, pl.r).soft = ns; if (pl.kind === 'hydrant') HYDRANTS.push(ns);
        // a bench's seat is a ledge for the board (skate.ts grinds), until a ride knocks it over
        if (pl.kind === 'bench') { const ux = Math.sin(pl.yaw) * 0.8, uz = Math.cos(pl.yaw) * 0.8; addEdges([{ ax: pl.x - ux, az: pl.z - uz, bx: pl.x + ux, bz: pl.z + uz, h: 0.45, kind: 'bench', gone: () => !!ns.hit }]); } }
      else s.parts = parts;
    }
    for (const im of out) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); }
    return out;
  }
}
const WHITE = new THREE.Color(1, 1, 1);
const key = (x: number, z: number) => `${Math.round(x * 4)},${Math.round(z * 4)}`;

// ---------- a can's trash on the street: crumpled paper, cups, a bag, a bottle, all sharing a few small models
export function trashModels() {
  const paper = new THREE.IcosahedronGeometry(0.12, 0), cup = new THREE.CylinderGeometry(0.06, 0.045, 0.15, 7), bag = new THREE.IcosahedronGeometry(0.24, 1), bottle = new THREE.CylinderGeometry(0.04, 0.04, 0.24, 6), box = new THREE.BoxGeometry(0.22, 0.05, 0.16);
  bag.scale(1, 0.7, 1);
  const M = (c: string, r = 0.8, mt = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt });
  return [
    { g: paper, m: M('#e8e4d8') }, { g: paper, m: M('#d8d0b8') }, { g: cup, m: M('#c8282e', 0.6) }, { g: cup, m: M('#f2f0ea', 0.6) },
    { g: bag, m: M('#18181a', 0.35) }, { g: bottle, m: M('#3a7a4a', 0.15, 0.1) }, { g: box, m: M('#b08850') }, { g: paper, m: M('#f0f0f0') },
  ];
}
// a crate broken apart: loose slats
export const plankModel = () => new THREE.BoxGeometry(0.6, 0.03, 0.09);
export const plankMaterial = () => new THREE.MeshStandardMaterial({ color: '#a8844e', roughness: 0.85 });
export const lidModel = () => mergeGeometries([cyl(0.35, 0.3, 0.1, 14, '#d0d0d0', 0, -0.05), cyl(0.3, 0.12, 0.1, 14, '#d0d0d0', 0, 0.05)])!;
export const propMaterial = mat;

// ?dev: the furniture standing near a spot (for tests: drive into a can and watch it spill)
export function furnitureNear(x: number, z: number, r: number) {
  const out: { kind: string; x: number; z: number; hit: boolean }[] = [];
  for (const s of placed.values()) if (Math.hypot(s.x - x, s.z - z) < r) out.push({ kind: s.kind ?? '', x: s.x, z: s.z, hit: !!s.hit });
  return out;
}
