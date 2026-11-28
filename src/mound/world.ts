// Builds the town: ground, streets, sidewalks, the tracks, rows of houses and shops, trees, lamps, street signs,
// and the landmarks. Returns the meshes plus the collision map and the named spots the activities use.
import * as THREE from 'three';
import { Mesher, at, col, type V3 } from './geo';
import { Colliders } from './collide';
import { BOUNDS, LANDMARKS, RAIL_Z, ROADS, SIDEWALK, crossings, inside, overlaps, rect, roadRect, styleAt, type Rect, type Road } from './layout';
import * as T from './textures';

export interface Spot { name: string; x: number; z: number; who: string; line: string }

export interface World {
  root: THREE.Group;
  colliders: Colliders;
  deliveries: Spot[];
  canSpots: [number, number][];
  playerSpawn: { x: number; z: number; yaw: number };
  carSpawn: { x: number; z: number; yaw: number };
  pitCounter: { x: number; z: number };
  runStart: { x: number; z: number };
  smoke: { x: number; y: number; z: number };
  animate(t: number): void;
  minimap: HTMLCanvasElement; // top-down picture of the streets for the HUD
}

const lam = (opts: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(opts);

export function buildWorld(lowSpec: boolean): World {
  const root = new THREE.Group();
  const C = new Colliders();
  const R = T.rng(1890); // the year Orange Mound was founded

  // ---------- materials
  const M = {
    grass: lam({ map: T.grassTex() }),
    road2: lam({ map: T.roadTex(2) }),
    road4: lam({ map: T.roadTex(4) }),
    asphalt: lam({ map: T.asphaltTex() }),
    walk: lam({ map: T.sidewalkTex() }),
    lot: lam({ map: T.lotTex() }),
    rail: lam({ map: T.railTex() }),
    dirt: lam({ map: T.dirtTex() }),
    sidingFront: lam({ map: T.sidingTex(), vertexColors: true }),
    sidingSide: lam({ map: sidingSideTex(), vertexColors: true }),
    roof: lam({ map: T.roofTex(), vertexColors: true }),
    plain: lam({ vertexColors: true }),
    shopFront: lam({ map: T.shopTex(), vertexColors: true }),
    stucco: lam({ map: stuccoTex(), vertexColors: true }),
    brick: lam({ map: T.brickTex(), vertexColors: true }),
  };
  const mesh: Record<string, Mesher> = {};
  const m = (k: keyof typeof M | string) => (mesh[k] ??= new Mesher());
  // one material per sign text; signs share meshes by text
  const signMats = new Map<string, THREE.Material>();
  const sign = (text: string, bg: string, fg: string, border?: string, w = 256, h = 64) => {
    const key = `sign:${text}:${bg}`;
    if (!signMats.has(key)) signMats.set(key, lam({ map: T.signTex(text, bg, fg, { border, w, h }) }));
    return key;
  };
  const extraMats = new Map<string, THREE.Material>();
  const mat = (key: string, make: () => THREE.Material) => { if (!extraMats.has(key)) extraMats.set(key, make()); return key; };

  // ---------- ground
  const gx0 = BOUNDS.x0 - 260, gx1 = BOUNDS.x1 + 260, gz0 = BOUNDS.z0 - 260, gz1 = BOUNDS.z1 + 260;
  for (let x = gx0; x < gx1; x += 60) for (let z = gz0; z < gz1; z += 60) m('grass').ground(x, z, Math.min(gx1, x + 60), Math.min(gz1, z + 60), -0.02, 8);

  // ---------- streets
  const Y_ROAD = 0.03, Y_X = 0.045, Y_WALK = 0.06, Y_RAIL = 0.055;
  for (const r of ROADS) {
    const h = r.w / 2, L = r.b - r.a;
    const mm = m(r.lanes === 4 ? 'road4' : 'road2');
    // short pieces: one giant quad loses depth precision on phones and the grass shows through
    void L;
    for (let t0 = r.a; t0 < r.b - 0.01; t0 += 24) {
      const t1 = Math.min(r.b, t0 + 24), u0 = (t0 - r.a) / r.w, u1 = (t1 - r.a) / r.w;
      if (r.axis === 'x') mm.raw([t0, Y_ROAD, r.c + h], [t1, Y_ROAD, r.c + h], [t1, Y_ROAD, r.c - h], [t0, Y_ROAD, r.c - h], [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
      else mm.raw([r.c - h, Y_ROAD, t1], [r.c + h, Y_ROAD, t1], [r.c + h, Y_ROAD, t0], [r.c - h, Y_ROAD, t0], [[u1, 1], [u1, 0], [u0, 0], [u0, 1]]);
    }
    // sidewalks both sides, broken where a street crosses
    const cuts = ROADS.filter((o) => o.axis !== r.axis && o.c > r.a - 1 && o.c < r.b + 1 && r.c > o.a - 1 - o.w && r.c < o.b + 1 + o.w).map((o) => [o.c - o.w / 2, o.c + o.w / 2] as const);
    for (const s of [-1, 1]) {
      let t = r.a;
      const segs: [number, number][] = [];
      for (const [c0, c1] of cuts.sort((a, b) => a[0] - b[0])) { if (c0 > t) segs.push([t, c0]); t = Math.max(t, c1); }
      if (t < r.b) segs.push([t, r.b]);
      for (const [t0, t1] of segs) {
        const o0 = r.c + s * h, o1 = r.c + s * (h + SIDEWALK);
        if (r.axis === 'x') m('walk').ground(t0, Math.min(o0, o1), t1, Math.max(o0, o1), Y_WALK, 2);
        else m('walk').ground(Math.min(o0, o1), t0, Math.max(o0, o1), t1, Y_WALK, 2);
      }
    }
  }
  // intersections: plain asphalt over the lane lines
  const intersections: { x: number; z: number; rx: Road; rz: Road }[] = [];
  for (const rx of ROADS.filter((r) => r.axis === 'x')) for (const rz of ROADS.filter((r) => r.axis === 'z')) {
    if (rz.c >= rx.a - 1 && rz.c <= rx.b + 1 && rx.c >= rz.a - 1 && rx.c <= rz.b + 1) {
      intersections.push({ x: rz.c, z: rx.c, rx, rz });
      m('asphalt').ground(rz.c - rz.w / 2 - SIDEWALK, rx.c - rx.w / 2 - SIDEWALK, rz.c + rz.w / 2 + SIDEWALK, rx.c + rx.w / 2 + SIDEWALK, Y_X, 4);
      // crosswalk stripes
      for (const s of [-1, 1]) for (let i = -rz.w / 2 + 1; i < rz.w / 2 - 0.5; i += 1.4) m('plain').ground(rz.c + i, rx.c + s * (rx.w / 2 + 1.2) - 0.9, rz.c + i + 0.7, rx.c + s * (rx.w / 2 + 1.2) + 0.9, Y_X + 0.004, 1, col('#e6e2d6'));
      for (const s of [-1, 1]) for (let i = -rx.w / 2 + 1; i < rx.w / 2 - 0.5; i += 1.4) m('plain').ground(rz.c + s * (rz.w / 2 + 1.2) - 0.9, rx.c + i, rz.c + s * (rz.w / 2 + 1.2) + 0.9, rx.c + i + 0.7, Y_X + 0.004, 1, col('#e6e2d6'));
    }
  }
  // the railroad along the north edge of the Mound
  for (let x = BOUNDS.x0 - 200; x < BOUNDS.x1 + 200; x += 40) {
    const u0 = (x - BOUNDS.x0) / 5, u1 = u0 + 8;
    m('rail').raw([x, Y_RAIL, RAIL_Z + 2.5], [x + 40, Y_RAIL, RAIL_Z + 2.5], [x + 40, Y_RAIL, RAIL_Z - 2.5], [x, Y_RAIL, RAIL_Z - 2.5], [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
    m('dirt').ground(x, RAIL_Z - 4.5, x + 40, RAIL_Z + 4.5, 0.02, 4);
  }
  for (const r of ROADS.filter((r) => r.axis === 'z' && r.a < RAIL_Z && r.b > RAIL_Z)) {
    for (const s of [-1, 1]) crossbuck(r.c + s * (r.w / 2 + 1.5), RAIL_Z - s * 4, s);
  }

  // ---------- the places
  const reserved: Rect[] = Object.values(LANDMARKS);
  buildPit();
  buildChurch();
  buildMoundHigh();
  buildMoundPark();
  buildMill();
  buildFairgrounds();
  buildFairNorth();
  buildOvertonPark();
  buildSquare();
  buildMemorial();
  buildTrestle();
  billboard(410, -110, -Math.PI / 2, 'river');
  billboard(-140, 230, Math.PI / 2, 'river');
  billboard(-410, -60, Math.PI / 2, 'river');

  // ---------- houses and shops along every street (the big streets first, so their corners get the shops)
  const roadsByWidth = [...ROADS].sort((a, b) => b.w - a.w);
  const nearRoad = (rc: Rect) => ROADS.some((o) => overlaps(rc, roadRect(o, SIDEWALK + 0.5)));
  const SHOP_NAMES = ['WINGS', 'BEAUTY SUPPLY', 'CORNER STORE', 'TAX PREP', 'PHONE REPAIR', 'FISH & CHICKEN', 'BARBER', 'SNO-BALLS', 'TAMALES', 'RECORDS', 'COFFEE', 'TACOS', 'VINTAGE', 'BIKES', 'LAUNDRY', 'SOUL FOOD', 'HOT WINGS', 'BOOKS', 'PLANTS', 'GROCERY'];
  const HOUSE_COLORS = ['#f4f1ea', '#e8d7a0', '#a9c8e0', '#c9dcb0', '#e8b8a8', '#d8d0e8', '#f0e0c0', '#b8d8d0', '#e0c890', '#f4f1ea', '#cfd8e0'];
  const ROOF_COLORS = ['#4a4a52', '#5a3a2e', '#3e4a5a', '#6a5a4a', '#3a3a3a', '#7a3a2a', '#4a5a3a'];
  for (const r of roadsByWidth) {
    for (const s of [-1, 1] as const) {
      let t = r.a + 4;
      while (t < r.b - 4) {
        const style = styleAt(r.axis === 'x' ? t : r.c + s * 20, r.axis === 'x' ? r.c + s * 20 : t, r);
        if (style === 'none') { t += 10; continue; }
        const dims = style === 'shotgun' ? { w: 5.4 + R() * 0.8, d: 13 + R() * 3, set: 3 + R() * 2, gap: 2.5 + R() * 3 }
          : style === 'bungalow' ? { w: 9 + R() * 2, d: 10 + R() * 3, set: 5 + R() * 3, gap: 4 + R() * 5 }
          : { w: 10 + R() * 8, d: 13 + R() * 4, set: 0.3, gap: R() < 0.6 ? 0.2 : 3 + R() * 6 };
        const off = r.w / 2 + SIDEWALK + dims.set;
        const tc = t + dims.w / 2;
        let cx: number, cz: number, yaw: number, rc: Rect;
        if (r.axis === 'x') {
          cx = tc; cz = r.c + s * (off + dims.d / 2); yaw = s < 0 ? 0 : Math.PI;
          rc = rect(cx - dims.w / 2, cz - dims.d / 2, cx + dims.w / 2, cz + dims.d / 2);
        } else {
          cz = tc; cx = r.c + s * (off + dims.d / 2); yaw = s < 0 ? Math.PI / 2 : -Math.PI / 2;
          rc = rect(cx - dims.d / 2, cz - dims.w / 2, cx + dims.d / 2, cz + dims.w / 2);
        }
        const grown = rect(rc.x0 - 1, rc.z0 - 1, rc.x1 + 1, rc.z1 + 1);
        const ok = rc.x0 > BOUNDS.x0 + 2 && rc.x1 < BOUNDS.x1 - 2 && rc.z0 > BOUNDS.z0 + 2 && rc.z1 < BOUNDS.z1 - 2
          && !nearRoad(grown) && !reserved.some((q) => overlaps(q, grown)) && !overlaps(grown, rect(BOUNDS.x0, RAIL_Z - 6, BOUNDS.x1, RAIL_Z + 6)) && C.free(grown.x0, grown.z0, grown.x1, grown.z1);
        if (ok) {
          if (style === 'shotgun') shotgun(cx, cz, yaw, dims.w, dims.d);
          else if (style === 'bungalow') bungalow(cx, cz, yaw, dims.w, dims.d);
          else shop(cx, cz, yaw, dims.w, dims.d, SHOP_NAMES[Math.floor(R() * SHOP_NAMES.length)]);
          C.addBox(rc.x0, rc.z0, rc.x1, rc.z1, style === 'shop' ? 8 : 6);
          t += dims.w + dims.gap;
        } else t += 3;
      }
    }
  }

  function shotgun(x: number, z: number, yaw: number, w: number, d: number) {
    const tint = col(HOUSE_COLORS[Math.floor(R() * HOUSE_COLORS.length)]);
    const roof = col(ROOF_COLORS[Math.floor(R() * ROOF_COLORS.length)]);
    const lift = 0.7, h = 3.4;
    const pl = at(x, lift, z, yaw);
    const porch = 2.2;
    // body sits back from the porch
    const body = at(x, lift, z, yaw);
    m('sidingFront').box(w, h, d - porch, shift(body, 0, -porch / 2), tint, { faces: 'f', front: { u0: 0, v0: 0, u1: 1, v1: 1 } });
    m('sidingSide').box(w, h, d - porch, shift(body, 0, -porch / 2), tint, { faces: 'blr', side: { u0: 0, v0: 0, u1: (d - porch) / 4, v1: 1 }, back: { u0: 0, v0: 0, u1: w / 4, v1: 1 } });
    m('sidingSide').gableEnds(w, d - porch, h, 2.2, shift(pl, 0, -porch / 2), tint);
    m('roof').gable(w, d, h, 2.2, shift(pl, 0, 0), roof, 0.4);
    // piers/skirt, porch floor, posts, steps
    m('plain').box(w - 0.2, lift, d - 0.2, at(x, 0, z, yaw), col('#6a6258'), { top: null });
    m('plain').box(w, 0.15, porch, shift(at(x, lift - 0.15, z, yaw), 0, d / 2 - porch / 2), col('#bdb5a3'));
    for (const px of [-w / 2 + 0.2, w / 2 - 0.2]) m('plain').box(0.18, h, 0.18, shift(at(x, lift, z, yaw), px, d / 2 - 0.2), col('#f4f4f0'), { top: null });
    m('plain').box(1.4, 0.35, 0.8, shift(at(x, 0, z, yaw), 0, d / 2 + 0.4), col('#9a948a'));
    m('plain').box(1.4, 0.7, 0.4, shift(at(x, 0, z, yaw), 0, d / 2 + 0.2), col('#9a948a'));
    // a porch chair now and then
    if (R() < 0.35) m('plain').box(0.6, 0.9, 0.6, shift(at(x, lift, z, yaw), w / 2 - 1, d / 2 - 1), col(R() < 0.5 ? '#d43a3a' : '#2a5bb8'), { top: null });
  }

  function bungalow(x: number, z: number, yaw: number, w: number, d: number) {
    const brick = R() < 0.35;
    const tint = brick ? col('#ffffff') : col(HOUSE_COLORS[Math.floor(R() * HOUSE_COLORS.length)]);
    const roof = col(ROOF_COLORS[Math.floor(R() * ROOF_COLORS.length)]);
    const lift = 0.5, h = 3.3, porch = 2.6;
    const pl = at(x, lift, z, yaw);
    m('sidingFront').box(w, h, d - porch, shift(pl, 0, -porch / 2), brick ? col('#c98a70') : tint, { faces: 'f' });
    if (brick) m('brick').box(w, h, d - porch, shift(pl, 0, -porch / 2), tint, { faces: 'blr', repeat: 2.5 });
    else m('sidingSide').box(w, h, d - porch, shift(pl, 0, -porch / 2), tint, { faces: 'blr', side: { u0: 0, v0: 0, u1: (d - porch) / 4, v1: 1 }, back: { u0: 0, v0: 0, u1: w / 4, v1: 1 } });
    // ridge runs across the front for a bungalow
    m('roof').gable(d, w, h, 2.4, { ...shift(pl, 0, 0), yaw: yaw + Math.PI / 2 }, roof, 0.6);
    m(brick ? 'brick' : 'sidingSide').gableEnds(d - porch, w, h, 2.4, { ...shift(pl, 0, -porch / 2), yaw: yaw + Math.PI / 2 }, brick ? col('#ffffff') : tint);
    m('plain').box(w - 0.2, lift, d - 0.2, at(x, 0, z, yaw), col('#6a5a50'), { top: null });
    m('plain').box(w, 0.15, porch, shift(at(x, lift - 0.15, z, yaw), 0, d / 2 - porch / 2), col('#bdb5a3'));
    for (const px of [-w / 2 + 0.3, -1, 1, w / 2 - 0.3]) m('plain').box(0.35, h, 0.35, shift(at(x, lift, z, yaw), px, d / 2 - 0.3), col(brick ? '#a86a50' : '#f4f4f0'), { top: null });
    m('plain').box(1.8, 0.3, 0.9, shift(at(x, 0, z, yaw), 0, d / 2 + 0.45), col('#9a948a'));
    // a walk from the steps to the sidewalk
    const front = shift(at(x, 0.05, z, yaw), 0, d / 2 + 2);
    m('plain').box(1.2, 0.02, 3, front, col('#a9a69c'));
  }

  function shop(x: number, z: number, yaw: number, w: number, d: number, name: string) {
    const two = R() < 0.4;
    const h = two ? 7.5 : 4.6;
    const brick = R() < 0.45;
    const tint = col(brick ? '#ffffff' : ['#f2e6b8', '#e8b8a8', '#a9c8e0', '#c9dcb0', '#f0d080', '#e8e0d0', '#d8a0c0'][Math.floor(R() * 7)]);
    const pl = at(x, 0, z, yaw);
    // storefront panel on the front, then the rest of the building
    m('shopFront').box(w, 4, d, pl, col('#ffffff'), { faces: 'f', front: { u0: 0, v0: 0.05, u1: Math.max(1, Math.round(w / 8)), v1: 1 } });
    if (two) m('shopFront').box(w, 3.5, d, shift(at(x, 4, z, yaw), 0, 0), tint, { faces: 'f', front: { u0: 0, v0: 0.62, u1: Math.max(1, Math.round(w / 8)), v1: 1 } });
    m(brick ? 'brick' : 'stucco').box(w, h, d, pl, brick ? col(['#ffffff', '#e0c8b8', '#c8a890'][Math.floor(R() * 3)]) : tint, { faces: 'blrt', repeat: brick ? 2.5 : 4 });
    // parapet and awning
    m('plain').box(w + 0.3, 0.5, 0.3, shift(at(x, h, z, yaw), 0, d / 2 - 0.15), col('#d8d2c0'));
    const awn = col(['#d43a3a', '#2a5bb8', '#3e8a4a', '#f5c542', '#7a3a8a', '#e07030'][Math.floor(R() * 6)]);
    m('plain').box(w - 0.6, 0.25, 1.6, shift(at(x, 3.6, z, yaw), 0, d / 2 + 0.8), awn);
    // the sign over the awning
    const bg = ['#1a1020', '#8e2430', '#1c3f84', '#f5c542', '#2b4029', '#4a2f6b'][Math.floor(R() * 6)];
    const fg = bg === '#f5c542' ? '#1a1020' : ['#fff1a8', '#ffffff', '#5ce1ff', '#ff9ab0'][Math.floor(R() * 4)];
    const sw = Math.min(w - 1, 9);
    m(sign(name, bg, fg)).box(sw, sw / 4.5, 0.2, shift(at(x, 4.0, z, yaw), 0, d / 2 + 0.12), col('#ffffff'), { faces: 'f', top: null });
  }

  // ---------- trees: thick in the parks, scattered in yards
  const trees: { x: number; z: number; s: number; c: THREE.Color; kind: number }[] = [];
  const treeOK = (x: number, z: number, r: number) => {
    const rc = rect(x - r, z - r, x + r, z + r);
    if (ROADS.some((o) => overlaps(rc, roadRect(o, SIDEWALK + 0.6)))) return false;
    if (Math.abs(z - RAIL_Z) < 7) return false;
    if (Math.hypot(x + 78, z + 100) < 20 || Math.hypot(x + 300, z + 310) < 30) return false; // keep the water tower and the shell lawn open
    for (const [k, q] of Object.entries(LANDMARKS)) if (!['overtonPark', 'fairNorth', 'moundPark'].includes(k) && overlaps(rc, q)) return false;
    return C.free(rc.x0, rc.z0, rc.x1, rc.z1);
  };
  const addTree = (x: number, z: number, big = false) => {
    const s = (big ? 1.2 : 0.8) + R() * 0.6;
    if (!treeOK(x, z, 1.6 * s)) return;
    trees.push({ x, z, s, c: col(['#3f6a2e', '#4d7a34', '#5a8a3a', '#355a28', '#6a8a3a'][Math.floor(R() * 5)]), kind: R() < 0.2 ? 1 : 0 });
    C.addCircle(x, z, 0.5 * s);
  };
  for (let i = 0; i < (lowSpec ? 1100 : 1700); i++) addTree(BOUNDS.x0 + R() * (BOUNDS.x1 - BOUNDS.x0), BOUNDS.z0 + R() * (BOUNDS.z1 - BOUNDS.z0));
  for (const [k, n] of [['overtonPark', 160], ['fairNorth', 50], ['moundPark', 40]] as const) { const q = LANDMARKS[k]; for (let i = 0; i < n; i++) addTree(q.x0 + R() * (q.x1 - q.x0), q.z0 + R() * (q.z1 - q.z0), true); }
  // a wall of trees just past the edge so the town fades into the fog instead of stopping
  for (let i = 0; i < 500; i++) {
    const side = Math.floor(R() * 4), u = R();
    const x = side < 2 ? BOUNDS.x0 - 10 + u * (BOUNDS.x1 - BOUNDS.x0 + 20) : side === 2 ? BOUNDS.x0 - 4 - R() * 30 : BOUNDS.x1 + 4 + R() * 30;
    const z = side >= 2 ? BOUNDS.z0 - 10 + u * (BOUNDS.z1 - BOUNDS.z0 + 20) : side === 0 ? BOUNDS.z0 - 4 - R() * 30 : BOUNDS.z1 + 4 + R() * 30;
    trees.push({ x, z, s: 1.2 + R() * 0.8, c: col(['#3f6a2e', '#355a28', '#4d7a34'][Math.floor(R() * 3)]), kind: 0 });
  }
  {
    const trunkG = new THREE.CylinderGeometry(0.22, 0.32, 3, 5); trunkG.translate(0, 1.5, 0);
    const leafG = new THREE.IcosahedronGeometry(2.4, 0); leafG.translate(0, 4.6, 0);
    const coneG = new THREE.ConeGeometry(2.2, 6, 6); coneG.translate(0, 5, 0);
    const trunk = new THREE.InstancedMesh(trunkG, lam({ color: '#5a4030' }), trees.length);
    const leaves = new THREE.InstancedMesh(leafG, lam({ color: '#ffffff' }), trees.length);
    const cones = new THREE.InstancedMesh(coneG, lam({ color: '#ffffff' }), trees.length);
    const o = new THREE.Object3D();
    let li = 0, ci = 0;
    trees.forEach((t, i) => {
      o.position.set(t.x, 0, t.z); o.rotation.set(0, R() * 6.28, 0); o.scale.set(t.s, t.s * (0.9 + R() * 0.3), t.s); o.updateMatrix();
      trunk.setMatrixAt(i, o.matrix);
      if (t.kind === 0) { leaves.setMatrixAt(li, o.matrix); leaves.setColorAt(li++, t.c); } else { cones.setMatrixAt(ci, o.matrix); cones.setColorAt(ci++, t.c.clone().multiplyScalar(0.8)); }
    });
    leaves.count = li; cones.count = ci;
    for (const im of [trunk, leaves, cones]) { im.castShadow = true; im.receiveShadow = true; root.add(im); }
  }

  // ---------- street lamps and signs
  {
    const lamps: { x: number; z: number; yaw: number }[] = [];
    for (const r of ROADS) {
      const xs = crossings(r);
      for (const s of [-1, 1]) for (let t = r.a + 15; t < r.b - 5; t += 34) {
        if (xs.some((c) => Math.abs(c - t) < 14)) continue;
        const off = r.c + s * (r.w / 2 + 0.7);
        const x = r.axis === 'x' ? t : off, z = r.axis === 'x' ? off : t;
        if (reserved.some((q) => inside(q, x, z)) && !inside(LANDMARKS.fairgrounds, x, z)) { /* landmarks' own edges are fine */ }
        lamps.push({ x, z, yaw: r.axis === 'x' ? (s < 0 ? 0 : Math.PI) : s < 0 ? Math.PI / 2 : -Math.PI / 2 });
        C.addCircle(x, z, 0.2);
      }
    }
    const poleG = new THREE.CylinderGeometry(0.09, 0.12, 7, 5); poleG.translate(0, 3.5, 0);
    const armG = new THREE.BoxGeometry(0.12, 0.12, 2); armG.translate(0, 6.9, 1);
    const headG = new THREE.BoxGeometry(0.4, 0.18, 0.8); headG.translate(0, 6.8, 2);
    const pole = new THREE.InstancedMesh(poleG, lam({ color: '#6a6a72' }), lamps.length);
    const arm = new THREE.InstancedMesh(armG, lam({ color: '#6a6a72' }), lamps.length);
    const head = new THREE.InstancedMesh(headG, new THREE.MeshBasicMaterial({ color: '#ffe0a0' }), lamps.length);
    const o = new THREE.Object3D();
    lamps.forEach((l, i) => { o.position.set(l.x, 0, l.z); o.rotation.set(0, l.yaw, 0); o.updateMatrix(); pole.setMatrixAt(i, o.matrix); arm.setMatrixAt(i, o.matrix); head.setMatrixAt(i, o.matrix); });
    pole.castShadow = true;
    root.add(pole, arm, head);

    // green street-name blades at each corner
    for (const it of intersections) {
      const x = it.x + it.rz.w / 2 + 1.6, z = it.z - it.rx.w / 2 - 1.6;
      m('plain').box(0.12, 3.6, 0.12, at(x, 0, z), col('#8a8a92'), { top: null });
      C.addCircle(x, z, 0.15);
      const kx = sign(it.rx.name, '#1f6b3a', '#ffffff', '#ffffff', 256, 40);
      const kz = sign(it.rz.name, '#1f6b3a', '#ffffff', '#ffffff', 256, 40);
      m(kx).box(3, 0.48, 0.04, at(x - 1.2, 3.1, z), col('#ffffff'), { faces: 'fb', front: { u0: 0, v0: 0, u1: 1, v1: 1 }, back: { u0: 0, v0: 0, u1: 1, v1: 1 } });
      m(kz).box(3, 0.48, 0.04, at(x, 3.6, z + 1.2, Math.PI / 2), col('#ffffff'), { faces: 'fb', front: { u0: 0, v0: 0, u1: 1, v1: 1 }, back: { u0: 0, v0: 0, u1: 1, v1: 1 } });
    }
  }

  // ---------- landmark builders
  function buildPit() {
    // Uncle T's Pit: a little strip on the corner, the Pit in the middle, the lot out front
    const z0 = 106, z1 = 134, x0 = 330, x1 = 392;
    m('lot').ground(322, 134, 394, 152, 0.04, 6);
    for (let x = 334; x < 392; x += 4) m('plain').ground(x, 138, x + 0.15, 146, 0.05, 1, col('#e6e2d6'));
    m('stucco').box(x1 - x0, 6, z1 - z0, at((x0 + x1) / 2, 0, (z0 + z1) / 2), col('#9a9aa8'), { repeat: 4 });
    m('stucco').box(26, 8, z1 - z0 - 4, at(358, 0, (z0 + z1) / 2 - 2), col('#b0b0bc'), { repeat: 4 });
    // storefronts
    const units: [number, number, string, string, string][] = [[330, 346, 'BEAUTY SUPPLY', '#1a1020', '#ff6ab0'], [346, 371, '', '', ''], [371, 382, 'PHONE REPAIR', '#1a1020', '#5ce1ff'], [382, 392, 'TAX PREP', '#1a1020', '#9ac08a']];
    for (const [a, b, name, bg, fg] of units) {
      const cx = (a + b) / 2, w = b - a - 0.4;
      m('shopFront').box(w, 4, 0.1, at(cx, 0, z1 + 0.05), col(name ? '#ffffff' : '#fff3d0'), { faces: 'f', front: { u0: 0, v0: 0.05, u1: Math.round(w / 7), v1: 1 } });
      if (name) m(sign(name, bg, fg)).box(w - 1, 1, 0.1, at(cx, 4.4, z1 + 0.1), col('#ffffff'), { faces: 'f' });
    }
    m(sign("UNCLE T'S PIT", '#fff3d0', '#b02020', '#b02020', 512, 96)).box(16, 3, 0.3, at(358.5, 4.6, z1 + 0.2), col('#ffffff'), { faces: 'f' });
    m(sign('BAR-B-Q · WINGS · OPEN LATE', '#1a1020', '#f5c542', undefined, 512, 48)).box(14, 0.9, 0.2, at(358.5, 3.9, z1 + 1.9), col('#ffffff'), { faces: 'f' });
    m('plain').box(24, 0.25, 1.8, at(358.5, 3.6, z1 + 0.9), col('#b02020'));
    C.addBox(x0, z0, x1, z1, 9);
    // a pole sign by the street
    m('plain').box(0.4, 8, 0.4, at(326, 0, 150), col('#8a8a92'), { top: null });
    m(sign('RIBS · TIPS · WINGS', '#b02020', '#fff3d0', '#fff3d0', 256, 96)).box(5, 2, 0.4, at(326, 8, 150), col('#ffffff'), { faces: 'fb', back: { u0: 0, v0: 0, u1: 1, v1: 1 } });
    C.addCircle(326, 150, 0.4);
    // the smoker out back (smoke is animated)
    m('plain').box(5, 1.8, 2.2, at(350, 0.6, 101), col('#2a2a2e'));
    m('plain').box(0.5, 3.5, 0.5, at(352, 2.4, 101), col('#1a1a1e'), { top: null });
    C.addBox(347.5, 99.9, 352.5, 102.1, 3);
    // a bench out front
    m('plain').box(3, 0.5, 0.8, at(340, 0, 136.5), col('#6a4a2e'));
  }

  function buildChurch() {
    const cx = 286, z0 = 112, z1 = 144;
    const pl = at(cx, 0, (z0 + z1) / 2);
    m('brick').box(24, 9, z1 - z0, pl, col('#ffffff'), { repeat: 2.5 });
    m('roof').gable(24, z1 - z0, 9, 6, pl, col('#3a3a3e'), 0.6);
    m('brick').gableEnds(24, z1 - z0, 9, 6, pl, col('#ffffff'));
    // steeple at the front
    m('brick').box(6, 15, 6, at(cx, 0, z1 + 1), col('#ffffff'), { repeat: 2.5 });
    m('plain').box(6.4, 0.5, 6.4, at(cx, 15, z1 + 1), col('#f4f1ea'));
    m('plain').box(4.4, 4, 4.4, at(cx, 15.5, z1 + 1), col('#f4f1ea'));
    const spire = new THREE.Mesh(new THREE.ConeGeometry(3, 9, 4), lam({ color: '#f4f1ea' }));
    spire.position.set(cx, 24, z1 + 1); spire.rotation.y = Math.PI / 4; spire.castShadow = true; root.add(spire);
    // doors and windows: dark tall panels
    m('plain').box(2.6, 4.2, 0.1, at(cx, 0, z1 + 4.05), col('#5a2a1a'), { faces: 'f' });
    for (const z of [116, 123, 130, 137]) for (const s of [-1, 1]) m('plain').box(0.1, 4.5, 2, at(cx + s * 12.05, 2.5, z), col('#5a4a9a'), { faces: 'lr' });
    m(sign('NEW HOPE CHURCH', '#f4f1ea', '#1a1020', '#5a2a1a', 384, 64)).box(7, 1.2, 0.3, at(cx - 9, 0.8, 150), col('#ffffff'), { faces: 'fb', back: { u0: 0, v0: 0, u1: 1, v1: 1 } });
    C.addBox(cx - 12, z0, cx + 12, z1, 12); C.addBox(cx - 3, z1, cx + 3, z1 + 4, 20); C.addBox(cx - 12.6, 149.8, cx - 5.4, 150.2, 2);
  }

  function buildMoundHigh() {
    // the high school field: gold and black stands, the cats' end zones, a scoreboard
    const fx0 = 150, fx1 = 214, fz0 = 190, fz1 = 292;
    m('plain').ground(118, 170, 244, 188, 0.05, 1, col('#b8b2a4'));
    m('dirt').ground(fx0 - 6, fz0 - 4, fx1 + 6, fz1 + 2, 0.03, 4);
    m(mat('field', () => lam({ map: fieldTex() }))).raw([fx0, 0.05, fz1], [fx1, 0.05, fz1], [fx1, 0.05, fz0], [fx0, 0.05, fz0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    for (const [sx, dir] of [[fx1 + 8, 1], [fx0 - 8, -1]] as const) {
      for (let i = 0; i < 6; i++) m('plain').box(5 - 0, 1 + i * 0.9, 70, at(sx + dir * i * 1.4, 0, 241), col(i % 2 ? '#f5c542' : '#1a1020'));
      C.addBox(Math.min(sx, sx + dir * 9) - 2.5, 206, Math.max(sx, sx + dir * 9) + 2.5, 276, 8);
    }
    m('plain').box(8, 3, 6, at(fx1 + 16, 6.4, 241), col('#2a2a2e'));
    // goal posts
    for (const z of [fz0 + 1, fz1 - 1]) {
      m('plain').box(0.2, 3, 0.2, at(182, 0, z), col('#f5c542'), { top: null });
      m('plain').box(6, 0.2, 0.2, at(182, 3, z), col('#f5c542'));
      for (const s of [-1, 1]) m('plain').box(0.2, 6, 0.2, at(182 + s * 2.9, 3, z), col('#f5c542'), { top: null });
    }
    // scoreboard at the south end
    m('plain').box(0.6, 8, 0.6, at(176, 0, 296), col('#4a4a52')); m('plain').box(0.6, 8, 0.6, at(188, 0, 296), col('#4a4a52'));
    m(sign('MOUND HIGH  HOME  21 - VISITORS  14', '#1a1020', '#f5c542', '#f5c542', 512, 128)).box(16, 4, 0.5, at(182, 8, 296), col('#ffffff'), { faces: 'b', back: { u0: 1, v0: 0, u1: 0, v1: 1 } });
    C.addCircle(176, 296, 0.5); C.addCircle(188, 296, 0.5);
    m(sign('HOME OF THE GOLDEN CATS', '#f5c542', '#1a1020', '#1a1020', 512, 64)).box(14, 1.8, 0.3, at(182, 1, 176), col('#ffffff'), { faces: 'fb', back: { u0: 0, v0: 0, u1: 1, v1: 1 } });
    C.addBox(175, 175.8, 189, 176.2, 3);
  }

  function buildMoundPark() {
    // community center with the Orange Mound mural on the side facing Southern Ave
    const cx = 364, cz = 20;
    m('brick').box(44, 7, 26, at(cx, 0, cz), col('#e8c8b0'), { repeat: 2.5 });
    m('plain').box(44.4, 0.5, 26.4, at(cx, 7, cz), col('#d8d2c0'));
    // the mural sits just off the north wall, the doors and windows on the south
    m(mat('mural:mound', () => lam({ map: T.muralTex('mound') }))).box(28, 6.4, 26.12, at(cx, 0.3, cz), col('#ffffff'), { faces: 'b', back: { u0: 0, v0: 0, u1: 1, v1: 1 }, top: null });
    m('shopFront').box(14, 4, 26.1, at(cx, 0, cz), col('#ffffff'), { faces: 'f', front: { u0: 0, v0: 0.05, u1: 2, v1: 1 } });
    m(sign('ORANGE MOUND COMMUNITY CENTER', '#1a1020', '#f08a2e', '#f08a2e', 512, 64)).box(18, 1.4, 0.2, at(cx, 4.4, cz + 13.15), col('#ffffff'), { faces: 'f' });
    C.addBox(cx - 22, cz - 13, cx + 22, cz + 13, 8);
    // basketball court
    const k0 = 266, k1 = 296, kz0 = 8, kz1 = 46;
    m(mat('court', () => lam({ map: courtTex() }))).raw([k0, 0.05, kz1], [k1, 0.05, kz1], [k1, 0.05, kz0], [k0, 0.05, kz0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    for (const [z, dir] of [[kz0 + 1, 1], [kz1 - 1, -1]] as const) {
      m('plain').box(0.25, 3.05, 0.25, at(281, 0, z), col('#4a4a52'), { top: null });
      m('plain').box(1.8, 1.1, 0.1, at(281, 3, z + dir * 0.4), col('#f4f4f8'));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.03, 4, 10), lam({ color: '#e07030' }));
      ring.rotation.x = Math.PI / 2; ring.position.set(281, 3.05, z + dir * 0.75); root.add(ring);
      C.addCircle(281, z, 0.3);
    }
    // benches and a little playground
    for (const z of [12, 26, 40]) m('plain').box(0.8, 0.5, 3, at(262, 0, z), col('#6a4a2e'));
    m('plain').box(0.2, 3, 0.2, at(310, 0, 40), col('#d43a3a'), { top: null }); m('plain').box(0.2, 3, 0.2, at(316, 0, 40), col('#d43a3a'), { top: null });
    m('plain').box(6.2, 0.2, 0.2, at(313, 3, 40), col('#d43a3a'));
    m('plain').box(3, 1.6, 2, at(322, 0, 44), col('#2a5bb8'));
    C.addBox(320.5, 43, 323.5, 45, 1.6);
  }

  function buildMill() {
    // the old feed mill by the tracks: silos, the tall elevator, a tin shed
    const metal = col('#a8a8b0'), rust = col('#9a6a4a');
    for (const [i, x] of [140, 154, 168].entries()) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 24, 12), lam({ color: i === 1 ? '#c8c0b0' : '#b8b0a0' }));
      s.position.set(x, 12, 12); s.castShadow = s.receiveShadow = true; root.add(s);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(6.2, 3, 12), lam({ color: '#8a8a92' }));
      cap.position.set(x, 25.5, 12); cap.castShadow = true; root.add(cap);
      C.addCircle(x, 12, 6);
    }
    m('stucco').box(12, 32, 12, at(190, 0, 10), metal, { repeat: 4 });
    m('plain').box(13, 4, 13, at(190, 32, 10), rust);
    C.addBox(184, 4, 196, 16, 36);
    m('stucco').box(70, 8, 16, at(165, 0, 44), rust, { repeat: 4 });
    C.addBox(130, 36, 200, 52, 8);
    m(sign('FEED & SEED', '#9a6a4a', '#f4f1ea', undefined, 256, 64)).box(10, 2.2, 0.2, at(190, 26, 16.1), col('#ffffff'), { faces: 'f' });
  }

  function buildFairgrounds() {
    // the big stadium in the middle of town, a lawn north of it, a lot on Park Ave
    const sx = -20, sz = 66;
    m('lot').ground(-142, 128, 102, 152, 0.04, 6);
    m('plain').ground(-142, -7, 102, 2, 0.04, 1, col('#b8b2a4'));
    // the bowl: an outer wall, stands sloping in, a field, light towers
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(56, 56, 16, 40, 1, true), lam({ map: T.brickTex('#b8b0a0'), side: THREE.DoubleSide }));
    (outer.material as THREE.MeshLambertMaterial).map!.repeat.set(30, 4);
    outer.position.set(sx, 8, sz); outer.castShadow = outer.receiveShadow = true; root.add(outer);
    const prof: THREE.Vector2[] = [new THREE.Vector2(30, 0.2), new THREE.Vector2(32, 1.5), new THREE.Vector2(54, 15.5), new THREE.Vector2(56, 16)];
    const stands = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), lam({ color: '#5a6a92', side: THREE.DoubleSide }));
    stands.position.set(sx, 0, sz); stands.receiveShadow = true; root.add(stands);
    const fieldM = new THREE.Mesh(new THREE.CircleGeometry(30, 32), lam({ map: fieldTex() }));
    fieldM.rotation.x = -Math.PI / 2; fieldM.position.set(sx, 0.08, sz); fieldM.receiveShadow = true; root.add(fieldM);
    for (const a of [0.6, 2.5, 3.8, 5.6]) {
      const x = sx + Math.cos(a) * 60, z = sz + Math.sin(a) * 60;
      m('plain').box(1, 34, 1, at(x, 0, z), col('#8a8a92'), { top: null });
      m('plain').box(6, 3, 1, at(x, 34, z, -a + Math.PI / 2), col('#f4f4f0'));
      C.addCircle(x, z, 0.8);
    }
    C.addCircle(sx, sz, 56);
    m(sign('THE BOWL', '#1c3f84', '#ffffff', '#f5c542', 256, 64)).box(16, 4, 0.4, at(sx, 16.5, sz + 56.5), col('#ffffff'), { faces: 'f' });
  }

  function buildFairNorth() {
    // the round coliseum (Mission 3 happened in there) and the MEMPHYS water tower
    const cx = 52, cz = -100;
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 12, 32), lam({ map: T.brickTex('#c8b8a0') }));
    (drum.material as THREE.MeshLambertMaterial).map!.repeat.set(24, 3);
    drum.position.set(cx, 6, cz); drum.castShadow = drum.receiveShadow = true; root.add(drum);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(27, 32, 8, 0, Math.PI * 2, 0, Math.PI / 5), lam({ color: '#d8d8d0' }));
    dome.scale.y = 0.9; dome.position.set(cx, -3, cz); dome.castShadow = true; root.add(dome);
    m(sign('COLISEUM', '#d43a3a', '#ffffff', '#ffffff', 256, 64)).box(12, 3, 0.4, at(cx, 7, cz + 26.3), col('#ffffff'), { faces: 'f' });
    m('lot').ground(14, -72, 96, -46, 0.04, 6);
    C.addCircle(cx, cz, 26);
    // water tower
    const wx = -78, wz = -100;
    for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 30, 6), lam({ color: '#c8c8d0' }));
      leg.position.set(wx + dx, 15, wz + dz); leg.castShadow = true; root.add(leg);
      C.addCircle(wx + dx, wz + dz, 0.6);
    }
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 9, 24), lam({ map: towerTex() }));
    tank.position.set(wx, 34, wz); tank.castShadow = true; root.add(tank);
    const top = new THREE.Mesh(new THREE.ConeGeometry(8.4, 4, 24), lam({ color: '#f5c542' }));
    top.position.set(wx, 40.5, wz); top.castShadow = true; root.add(top);
    const bot = new THREE.Mesh(new THREE.SphereGeometry(8, 24, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lam({ color: '#f2e6b8' }));
    bot.scale.y = 0.4; bot.position.set(wx, 29.5, wz); root.add(bot);
  }

  function buildOvertonPark() {
    // the band shell: a white quarter dome over a stage, facing the lawn
    const x = -300, z = -322;
    const shell = new THREE.Mesh(new THREE.SphereGeometry(11, 20, 10, -Math.PI / 2, Math.PI, 0, Math.PI / 2), lam({ color: '#f4f1ea', side: THREE.DoubleSide }));
    shell.position.set(x, 1.2, z); shell.rotation.y = Math.PI; shell.castShadow = shell.receiveShadow = true; root.add(shell);
    m('plain').box(24, 1.2, 12, at(x, 0, z), col('#d8d2c0'));
    C.addBox(x - 12, z - 6, x + 12, z + 1, 1.3);
    m('plain').ground(x - 30, z + 6, x + 30, z + 30, 0.04, 1, col('#6d9a42'));
    m(sign('THE SHELL', '#f4f1ea', '#1c3f84', '#1c3f84', 256, 64)).box(6, 1.4, 0.2, at(x, 1.4, z + 6.2), col('#ffffff'), { faces: 'f' });
    // a path from Madison to the shell
    m('plain').ground(x - 1.5, z + 6, x + 1.5, -286, 0.05, 1, col('#c8c0a8'));
  }

  function buildSquare() {
    // the Square: a brick courtyard, a clock tower, and the 901 wall
    const q = LANDMARKS.clockSquare;
    m('walk').ground(q.x0, q.z0, q.x1, q.z1, 0.065, 2, col('#e8c0a8'));
    const tx = -314, tz = -262;
    m('brick').box(4.5, 18, 4.5, at(tx, 0, tz), col('#e0b8a0'), { repeat: 2.5 });
    m('plain').box(5.4, 0.6, 5.4, at(tx, 18, tz), col('#f4f1ea'));
    const clockKey = mat('clock', () => lam({ map: clockTex() }));
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) m(clockKey).box(3, 3, 4.6, at(tx, 13.5, tz, yaw), col('#ffffff'), { faces: 'f', top: null });
    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.6, 4, 4), lam({ color: '#2b4029' }));
    cap.position.set(tx, 20.6, tz); cap.rotation.y = Math.PI / 4; cap.castShadow = true; root.add(cap);
    C.addBox(tx - 2.25, tz - 2.25, tx + 2.25, tz + 2.25, 20);
    // the 901 wall faces Madison
    m(mat('mural:901', () => lam({ map: T.muralTex('keepers') }))).box(26, 7, 0.6, at(-334, 0, -236, Math.PI), col('#ffffff'), { faces: 'f' });
    m('brick').box(26, 7, 0.6, at(-334, 0, -236), col('#ffffff'), { faces: 'flrt', repeat: 2.5 });
    C.addBox(-347, -236.3, -321, -235.7, 7);
    for (const [x, z] of [[-346, -264], [-328, -264], [-346, -246], [-316, -246]]) { m('plain').box(2.4, 0.6, 2.4, at(x, 0, z), col('#a86a50')); C.addBox(x - 1.2, z - 1.2, x + 1.2, z + 1.2, 0.6); }
  }

  function buildMemorial() {
    const x = -166, z = -176;
    m('plain').box(3.2, 2.6, 3.2, at(x, 0, z), col('#3a4a7a'));
    const bronze = col('#7a5a30');
    m('plain').box(0.5, 1.1, 0.5, at(x - 0.3, 2.6, z), bronze); m('plain').box(0.5, 1.1, 0.5, at(x + 0.3, 2.6, z), bronze);
    m('plain').box(1.2, 1.3, 0.7, at(x, 3.7, z), bronze);
    m('plain').box(0.6, 0.6, 0.6, at(x, 5, z), bronze);
    m('plain').box(1.1, 0.12, 1.1, at(x, 5.55, z), bronze);
    C.addBox(x - 1.6, z - 1.6, x + 1.6, z + 1.6, 6);
  }

  function buildTrestle() {
    // the Cooper-Young trestle: a steel truss over Cooper St with little houses and shops cut along the top
    const x = -400, z = 30, half = 10.5;
    const steel = col('#3a3e48');
    for (const s of [-1, 1]) { m('plain').box(1, 8, 1.4, at(x + s * half, 0, z), steel); C.addBox(x + s * half - 0.6, z - 0.8, x + s * half + 0.6, z + 0.8, 9); }
    m('plain').box(half * 2 + 1, 0.6, 1.4, at(x, 6.6, z), steel);
    m('plain').box(half * 2 + 1, 0.4, 1.4, at(x, 8, z), steel);
    for (let i = -half + 1; i < half; i += 2) m('plain').box(0.25, 1.4, 0.25, at(x + i, 6.8, z), steel);
    const shapes = [[2.4, 1.6, 1], [1.6, 2.4, 0], [2.2, 1.4, 1], [1.4, 2, 1], [2.6, 1.2, 0], [1.8, 1.8, 1], [2, 1.5, 1], [1.6, 2.6, 0]];
    let cx = x - half + 0.3;
    for (const [w, h, roof] of shapes) {
      m('plain').box(w, h, 0.4, at(cx + w / 2, 8.4, z), steel);
      if (roof) m('plain').gable(w, 0.4, 8.4 + h, 0.8, at(cx + w / 2, 0, z), steel, 0.1), m('plain').gableEnds(w, 0.4, 8.4 + h, 0.8, at(cx + w / 2, 0, z), steel);
      cx += w + 0.3;
    }
    m(sign('COOPER-YOUNG', '#3a3e48', '#f5c542', undefined, 256, 48)).box(8, 1, 0.1, at(x, 7, z + 0.75), col('#ffffff'), { faces: 'f' });
    m(sign('COOPER-YOUNG', '#3a3e48', '#f5c542', undefined, 256, 48)).box(8, 1, 0.1, at(x, 7, z - 0.75, Math.PI), col('#ffffff'), { faces: 'f' });
  }

  function crossbuck(x: number, z: number, s: number) {
    m('plain').box(0.15, 3.6, 0.15, at(x, 0, z), col('#e6e6ea'), { top: null });
    const key = sign('RAILROAD CROSSING', '#f4f4f0', '#1a1020', '#1a1020', 256, 40);
    for (const a of [0.6, -0.6]) {
      const g = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.38), signMats.get(key)!);
      g.position.set(x, 3.3, z); g.rotation.set(0, s > 0 ? 0 : Math.PI, a); root.add(g);
    }
    C.addCircle(x, z, 0.15);
  }

  function billboard(x: number, z: number, yaw: number, kind: 'river' | 'mound') {
    const key = mat('mural:' + kind, () => lam({ map: T.muralTex(kind) }));
    m(key).box(14, 5.2, 0.4, at(x, 6, z, yaw), col('#ffffff'), { faces: 'f' });
    m('plain').box(14.4, 5.6, 0.3, shift(at(x, 5.8, z, yaw), 0, -0.3), col('#2a2a2e'));
    for (const s of [-1, 1]) {
      const p = shift(at(x, 0, z, yaw), s * 5, -0.4);
      m('plain').box(0.4, 6, 0.4, p, col('#5a5a62'), { top: null });
      C.addCircle(p.x, p.z, 0.3);
    }
  }

  // ---------- put the meshes together
  for (const [k, ms] of Object.entries(mesh)) {
    if (ms.empty) continue;
    const material = (M as Record<string, THREE.Material>)[k] ?? signMats.get(k) ?? extraMats.get(k)!;
    const flat = ['grass', 'road2', 'road4', 'asphalt', 'walk', 'lot', 'rail', 'dirt', 'field', 'court'].includes(k);
    root.add(ms.build(material, !flat));
  }

  // ---------- spots the activities use (customers stand on the curb, the marker sits in the lane)
  const deliveries: Spot[] = [
    { name: 'COOPER-YOUNG TRESTLE', x: -397, z: 12, who: 'MS. GLADYS', line: 'Lemon pepper, extra wet? Baby, you a blessing.' },
    { name: 'THE SQUARE', x: -330, z: -277, who: 'DJ SPOONS', line: 'Ribs for the whole crew. We on at nine, mane.' },
    { name: 'THE SHELL', x: -268, z: -283, who: 'STAGE CREW', line: 'Soundcheck runs on barbecue. Appreciate you.' },
    { name: 'THE BOWL', x: -20, z: 140, who: 'TAILGATE TONY', line: 'Mustard slaw on top? Uncle T know me.' },
    { name: 'THE COLISEUM', x: 52, z: -58, who: 'OLD-TIMER', line: 'I saw a can knock out a bottle in there. True story.' },
    { name: 'THE WATER TOWER', x: -78, z: -70, who: 'MAINTENANCE', line: 'Up there all day. Water and wings, that\'s it.' },
    { name: 'MOUND HIGH', x: 182, z: 176, who: 'COACH', line: 'Wings for the team. Golden Cats eat first!' },
    { name: 'COMMUNITY CENTER', x: 330, z: 60, who: 'MISS PEARL', line: 'Tips for the after-school kids. You on time, baby.' },
    { name: 'NEW HOPE CHURCH', x: 300, z: 156, who: 'DEACON RAY', line: 'Choir practice runs long. Bless that sauce.' },
    { name: 'THE FEED MILL', x: 160, z: -12, who: 'MR. EARL', line: '...where my car? Oh. Ribs. Thank you, little can.' },
    { name: 'CENTRAL AVE PORCH', x: -260, z: -163, who: 'AUNTIE BEE', line: 'Took you long enough. I\'m playin\'. Come here.' },
    { name: 'PENDLETON PORCH', x: 253, z: 236, who: 'LIL D', line: 'Mama said tip you good. Here go a dolla.' },
    { name: 'AIRWAYS & SOUTHERN', x: 404, z: -40, who: 'TRUCKER', line: 'Best plate on Airways. Don\'t tell the other spot.' },
  ];

  const canSpots: [number, number][] = [
    [356, 96], // behind the Pit, by the smoker
    [-78, -100], // under the water tower
    [-404, 31], // under the trestle
    [281, 27], // center court
    [182, 241], // the fifty-yard line
    [-300, -316], // on the band shell stage
    [-330, -244], // the Square, by the 901 wall
    [154, 30], // between the silos
    [-20, -2], // the lawn by the Bowl
    [310, -38], // on the tracks
    [-166, -179], // at the soldier's feet
    [452, 280], // the far corner of the Mound
  ];

  return {
    root, colliders: C, deliveries, canSpots,
    playerSpawn: { x: 368, z: 147, yaw: Math.PI },
    runStart: { x: 337, z: 145 },
    carSpawn: { x: 350, z: 142, yaw: Math.PI / 2 },
    pitCounter: { x: 358, z: 139 },
    smoke: { x: 352, y: 6, z: 101 },
    animate: () => { /* the town itself is still; actors move */ },
    minimap: drawMinimap(intersections),
  };
}

function shift(p: { x: number; y: number; z: number; yaw: number }, dx: number, dz: number) {
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  return { x: p.x + dx * c + dz * s, y: p.y, z: p.z - dx * s + dz * c, yaw: p.yaw };
}

// windows only, for the sides and backs of houses (one window per 4 m)
function sidingSideTex() {
  return T.canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d9d5cc'; for (let y = 3; y < h; y += 5) g.fillRect(0, y, w, 1);
    g.fillStyle = '#ffffff'; g.fillRect(23, 17, 18, 22);
    g.fillStyle = '#2b3550'; g.fillRect(25, 19, 14, 18);
    g.fillStyle = '#5a6a92'; g.fillRect(25, 19, 6, 8);
    g.fillStyle = '#ffffff'; g.fillRect(25, 27, 14, 1);
  }, { repeat: true, pixel: true });
}
function stuccoTex() {
  return T.canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#f2efe8'; g.fillRect(0, 0, w, h);
    const r = T.rng(77);
    for (let i = 0; i < 500; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.3)'; g.fillRect(r() * w, r() * h, 2, 2); }
    g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, 0, w, 2);
  }, { repeat: true });
}
function fieldTex() {
  return T.canvasTex(128, 256, (g, w, h) => {
    for (let i = 0; i < 20; i++) { g.fillStyle = i % 2 ? '#4f8a34' : '#5a9a3c'; g.fillRect(0, (i * h) / 20, w, h / 20); }
    g.fillStyle = '#f5c542'; g.fillRect(0, 0, w, h / 10); g.fillRect(0, h - h / 10, w, h / 10);
    g.fillStyle = '#1a1020'; g.font = '900 16px Impact, sans-serif'; g.textAlign = 'center'; g.fillText('CATS', w / 2, h / 20 + 6); g.fillText('CATS', w / 2, h - h / 20 + 6);
    g.fillStyle = '#ffffff'; for (let i = 1; i < 10; i++) g.fillRect(0, (i * h) / 10, w, 1);
    g.fillRect(0, 0, 1, h); g.fillRect(w - 1, 0, 1, h);
  });
}
function courtTex() {
  return T.canvasTex(128, 160, (g, w, h) => {
    g.fillStyle = '#2a5bb8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d43a3a'; g.fillRect(40, 0, 48, 34); g.fillRect(40, h - 34, 48, 34);
    g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.strokeRect(4, 4, w - 8, h - 8);
    g.beginPath(); g.moveTo(4, h / 2); g.lineTo(w - 4, h / 2); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, 14, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(w / 2, 10, 44, 0, Math.PI); g.stroke();
    g.beginPath(); g.arc(w / 2, h - 10, 44, Math.PI, 0); g.stroke();
  });
}
function towerTex() {
  return T.canvasTex(512, 96, (g, w, h) => {
    g.fillStyle = '#f2e6b8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c8901e'; g.fillRect(0, h - 14, w, 14); g.fillRect(0, 0, w, 8);
    g.fillStyle = '#c8901e'; g.font = '900 52px Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('MEMPHYS', w / 4, h / 2); g.fillText('MEMPHYS', (3 * w) / 4, h / 2);
  });
}
function clockTex() {
  return T.canvasTex(64, 64, (g) => {
    g.fillStyle = '#e0b8a0'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#f4f1ea'; g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#1a1020'; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(32, 32); g.lineTo(32, 14); g.moveTo(32, 32); g.lineTo(44, 36); g.stroke();
  });
}

// the HUD's map: streets in light gray on the dark, parks green, landmarks gold
export const MAP_SCALE = 0.5; // pixels per meter
function drawMinimap(_its: unknown[]) {
  const W = (BOUNDS.x1 - BOUNDS.x0) * MAP_SCALE, H = (BOUNDS.z1 - BOUNDS.z0) * MAP_SCALE;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const X = (x: number) => (x - BOUNDS.x0) * MAP_SCALE, Z = (z: number) => (z - BOUNDS.z0) * MAP_SCALE;
  g.fillStyle = '#26361e'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#2f4a26';
  for (const k of ['overtonPark', 'fairNorth', 'moundPark', 'fairgrounds', 'moundHigh'] as const) { const q = LANDMARKS[k]; g.fillRect(X(q.x0), Z(q.z0), (q.x1 - q.x0) * MAP_SCALE, (q.z1 - q.z0) * MAP_SCALE); }
  g.fillStyle = '#6b5e50'; g.fillRect(0, Z(RAIL_Z) - 1, W, 2);
  g.fillStyle = '#c8c8d0';
  for (const r of ROADS) { const q = roadRect(r); g.fillRect(X(q.x0), Z(q.z0), (q.x1 - q.x0) * MAP_SCALE, (q.z1 - q.z0) * MAP_SCALE); }
  return c;
}

export type { V3 };
