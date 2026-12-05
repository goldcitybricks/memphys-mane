// Builds the town: ground, streets, sidewalks, the tracks, rows of houses and shops, trees, lamps, street signs,
// and the landmarks. Returns the meshes plus the collision map and the named spots the activities use.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Mesher, at, col, type V3 } from './geo';
import { Colliders } from './collide';
import { BOUNDS, LANDMARKS, RAIL_Z, ROADS, SIDEWALK, crossings, inside, overlaps, rect, roadRect, signalAt, styleAt, zoneAt, type Rect, type Road } from './layout';
import { FEATURES, PLAZA, PLAZA_DOORS, RAILS, type Feature } from './skate';
import { addEdges } from './skatespots';
import * as T from './textures';
import type { Assets, Surface } from './assets';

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
  setVista?: (k: number) => void; // up on the I-40 bridge (0..1): the skyline and the far ground show past the streamed city
  bridgeTraffic?: import('./bridgetraffic').BridgeTraffic; // the I-40 bridge's trucks and cars, and its work-zone cones
  waterAt?: (x: number, z: number) => boolean; // the real map's river and harbor, where boats can go
  floors?: { p: number[]; h: number }[]; // raised ground you stand on (Handy Park's lawn, steps and stage), outline x,z and height
  minimap: HTMLCanvasElement; // top-down picture of the streets for the HUD
  hydrants: { x: number; z: number }[]; // refill your blaster here
  shops: { x: number; z: number; yaw: number }[]; // the sidewalk in front of each shop door, facing out
  parking: { x: number; z: number; yaw: number }[]; // curb spots for parked cars
  // night 0 (day) to 1 (full dark): lamps, lit windows and glowing shops; wet 0 to 1: shiny streets after rain
  setLook(night: number, wet: number): void;
  wetMats: THREE.MeshStandardMaterial[]; // the pavement that shines in the rain
  photoMaps: { s: Surface; tex: THREE.Texture }[]; // every photo color map, so High can swap in the sharper photos
}

const lam = (opts: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...opts });

export function buildWorld(lowSpec: boolean, A: Assets): World {
  const root = new THREE.Group();
  const C = new Colliders();
  const R = T.rng(1890); // the year Orange Mound was founded

  // ---------- materials: photo textures (color, bumps, roughness) wherever it counts
  const photoMaps: { s: Surface; tex: THREE.Texture }[] = [];
  const pbrTex = (s: Surface, rx = 1, ry = rx) => {
    const map = new THREE.Texture(A.surf[s].color); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8; map.needsUpdate = true;
    const normalMap = A.surf[s].normal.clone(), roughnessMap = A.surf[s].rough.clone();
    for (const t of [map, normalMap, roughnessMap]) t.repeat.set(rx, ry);
    photoMaps.push({ s, tex: map });
    return { map, normalMap, roughnessMap };
  };
  const pbr = (s: Surface, o: THREE.MeshStandardMaterialParameters & { rx?: number; ry?: number } = {}) => {
    const { rx, ry, ...rest } = o;
    return lam({ ...pbrTex(s, rx ?? 1, ry ?? rx ?? 1), ...rest });
  };
  const M = {
    grass: pbr('grass', { color: '#b8d890' }),
    asphalt: pbr('asphalt', { color: '#b0b0b4' }),
    patch: pbr('asphalt', { vertexColors: true }),
    walk: pbr('sidewalk', { color: '#d8d4cc' }),
    lot: pbr('lot', { color: '#c4c4c8' }),
    rail: lam({ map: T.railTex() }),
    dirt: pbr('dirt', { color: '#e0d0b8' }),
    gravel: pbr('gravel', { color: '#c8c0b4' }),
    sidingFront: lam({ emissive: '#ffffff', emissiveMap: litFrontTex(), emissiveIntensity: 0, map: sidingFrontTex(A.surf.siding.color), normalMap: repeatOf(A.surf.siding.normal, 3, 2), vertexColors: true, roughness: 0.7 }),
    sidingSide: lam({ emissive: '#ffffff', emissiveMap: litSideTex(), emissiveIntensity: 0, map: sidingSideTex(A.surf.siding.color), normalMap: repeatOf(A.surf.siding.normal, 2, 2), vertexColors: true, roughness: 0.75 }),
    roof: pbr('roof', { vertexColors: true, rx: 0.5 }),
    plain: lam({ vertexColors: true }),
    paint: lam({ vertexColors: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    shopFront: (() => { const t = T.shopTex(); return lam({ map: t, emissive: '#ffe8c0', emissiveMap: t, emissiveIntensity: 0, vertexColors: true, roughness: 0.35, metalness: 0.1 }); })(),
    stucco: pbr('stucco', { vertexColors: true, rx: 0.5 }),
    brick: pbr('brick', { vertexColors: true }),
  };
  void lowSpec;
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
  const shops: { x: number; z: number; yaw: number }[] = [];
  const mat = (key: string, make: () => THREE.Material) => { if (!extraMats.has(key)) extraMats.set(key, make()); return key; };

  // ---------- ground
  const gx0 = BOUNDS.x0 - 260, gx1 = BOUNDS.x1 + 260, gz0 = BOUNDS.z0 - 260, gz1 = BOUNDS.z1 + 260;
  for (let x = gx0; x < gx1; x += 60) for (let z = gz0; z < gz1; z += 60) m('grass').ground(x, z, Math.min(gx1, x + 60), Math.min(gz1, z + 60), -0.02, 5);

  // ---------- streets
  const Y_ROAD = 0.03, Y_X = 0.045, Y_WALK = 0.06, Y_RAIL = 0.055;
  const PAINT_W = col('#e8e6de'), PAINT_Y = col('#e0b020');
  for (const r of ROADS) {
    const h = r.w / 2;
    // short pieces: one giant quad loses depth precision on phones and the grass shows through
    const S = 7; // asphalt photo repeats every 7 m
    for (let t0 = r.a; t0 < r.b - 0.01; t0 += 24) {
      const t1 = Math.min(r.b, t0 + 24);
      if (r.axis === 'x') m('asphalt').raw([t0, Y_ROAD, r.c + h], [t1, Y_ROAD, r.c + h], [t1, Y_ROAD, r.c - h], [t0, Y_ROAD, r.c - h], [[t0 / S, (r.c + h) / S], [t1 / S, (r.c + h) / S], [t1 / S, (r.c - h) / S], [t0 / S, (r.c - h) / S]]);
      else m('asphalt').raw([r.c - h, Y_ROAD, t1], [r.c + h, Y_ROAD, t1], [r.c + h, Y_ROAD, t0], [r.c - h, Y_ROAD, t0], [[(r.c - h) / S, t1 / S], [(r.c + h) / S, t1 / S], [(r.c + h) / S, t0 / S], [(r.c - h) / S, t0 / S]]);
    }
    // painted lines between the intersections: white edges, double yellow down the middle, dashed lanes on the big streets
    const gaps = ROADS.filter((o) => o.axis !== r.axis && o.c > r.a - 1 && o.c < r.b + 1 && r.c > o.a - 1 && r.c < o.b + 1).map((o) => [o.c - o.w / 2 - SIDEWALK, o.c + o.w / 2 + SIDEWALK] as const).sort((a, b) => a[0] - b[0]);
    const runs: [number, number][] = [];
    { let t = r.a; for (const [g0, g1] of gaps) { if (g0 > t + 1) runs.push([t, g0]); t = Math.max(t, g1); } if (t < r.b - 1) runs.push([t, r.b]); }
    const line = (t0: number, t1: number, off: number, w: number, c: THREE.Color) => {
      if (r.axis === 'x') m('paint').ground(t0, r.c + off - w / 2, t1, r.c + off + w / 2, Y_ROAD + 0.004, 1, c);
      else m('paint').ground(r.c + off - w / 2, t0, r.c + off + w / 2, t1, Y_ROAD + 0.004, 1, c);
    };
    for (const [t0, t1] of runs) {
      for (const sd of [-1, 1]) line(t0, t1, sd * (h - 0.45), 0.14, PAINT_W);
      line(t0, t1, -0.16, 0.11, PAINT_Y); line(t0, t1, 0.16, 0.11, PAINT_Y);
      if (r.lanes === 4) for (const sd of [-1, 1]) for (let t = t0 + 2; t < t1 - 3; t += 9) line(t, t + 3, sd * (r.w / 4 + 0.1), 0.12, PAINT_W);
      // stop bars before each corner, across the incoming lanes
      const bar = (t: number, sd: number) => { if (r.axis === 'x') m('paint').ground(t - 0.25, r.c + (sd > 0 ? 0.3 : -h + 0.5), t + 0.25, r.c + (sd > 0 ? h - 0.5 : -0.3), Y_ROAD + 0.004, 1, PAINT_W); else m('paint').ground(r.c + (sd > 0 ? 0.3 : -h + 0.5), t - 0.25, r.c + (sd > 0 ? h - 0.5 : -0.3), t + 0.25, Y_ROAD + 0.004, 1, PAINT_W); };
      if (t1 < r.b - 1) bar(t1 - 1, r.axis === 'x' ? 1 : -1);
      if (t0 > r.a + 1) bar(t0 + 1, r.axis === 'x' ? -1 : 1);
      // patched asphalt, Memphis style
      for (let t = t0 + 6; t < t1 - 6; t += 14 + R() * 30) {
        const len = 2 + R() * 6, wid = 1 + R() * (r.w / 2 - 1.5), off = (R() - 0.5) * (r.w - wid - 1), shade = col(R() < 0.5 ? '#707078' : '#9a9aa0');
        if (r.axis === 'x') m('patch').raw([t, Y_ROAD + 0.002, r.c + off + wid / 2], [t + len, Y_ROAD + 0.002, r.c + off + wid / 2], [t + len, Y_ROAD + 0.002, r.c + off - wid / 2], [t, Y_ROAD + 0.002, r.c + off - wid / 2], [[0, 0], [len / 7, 0], [len / 7, wid / 7], [0, wid / 7]], shade);
        else m('patch').raw([r.c + off - wid / 2, Y_ROAD + 0.002, t + len], [r.c + off + wid / 2, Y_ROAD + 0.002, t + len], [r.c + off + wid / 2, Y_ROAD + 0.002, t], [r.c + off - wid / 2, Y_ROAD + 0.002, t], [[0, 0], [wid / 7, 0], [wid / 7, len / 7], [0, len / 7]], shade);
      }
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
        if (r.axis === 'x') m('walk').ground(t0, Math.min(o0, o1), t1, Math.max(o0, o1), Y_WALK, 3.5);
        else m('walk').ground(Math.min(o0, o1), t0, Math.max(o0, o1), t1, Y_WALK, 3.5, undefined, true);
      }
    }
  }
  // intersections: plain asphalt over the lane lines
  const intersections: { x: number; z: number; rx: Road; rz: Road }[] = [];
  for (const rx of ROADS.filter((r) => r.axis === 'x')) for (const rz of ROADS.filter((r) => r.axis === 'z')) {
    if (rz.c >= rx.a - 1 && rz.c <= rx.b + 1 && rx.c >= rz.a - 1 && rx.c <= rz.b + 1) {
      intersections.push({ x: rz.c, z: rx.c, rx, rz });
      m('asphalt').ground(rz.c - rz.w / 2 - SIDEWALK, rx.c - rx.w / 2 - SIDEWALK, rz.c + rz.w / 2 + SIDEWALK, rx.c + rx.w / 2 + SIDEWALK, Y_X, 7);
      // crosswalk stripes
      for (const s of [-1, 1]) for (let i = -rz.w / 2 + 1; i < rz.w / 2 - 0.5; i += 1.4) m('paint').ground(rz.c + i, rx.c + s * (rx.w / 2 + 1.2) - 0.9, rz.c + i + 0.7, rx.c + s * (rx.w / 2 + 1.2) + 0.9, Y_X + 0.006, 1, col('#e6e2d6'));
      for (const s of [-1, 1]) for (let i = -rx.w / 2 + 1; i < rx.w / 2 - 0.5; i += 1.4) m('paint').ground(rz.c + s * (rz.w / 2 + 1.2) - 0.9, rx.c + i, rz.c + s * (rz.w / 2 + 1.2) + 0.9, rx.c + i + 0.7, Y_X + 0.006, 1, col('#e6e2d6'));
    }
  }
  // the railroad along the north edge of the Mound
  for (let x = BOUNDS.x0 - 200; x < BOUNDS.x1 + 200; x += 40) {
    const u0 = (x - BOUNDS.x0) / 5, u1 = u0 + 8;
    m('rail').raw([x, Y_RAIL, RAIL_Z + 2.5], [x + 40, Y_RAIL, RAIL_Z + 2.5], [x + 40, Y_RAIL, RAIL_Z - 2.5], [x, Y_RAIL, RAIL_Z - 2.5], [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
    m('gravel').ground(x, RAIL_Z - 4.5, x + 40, RAIL_Z + 4.5, 0.02, 3);
  }
  for (const r of ROADS.filter((r) => r.axis === 'z' && r.a < RAIL_Z && r.b > RAIL_Z)) {
    for (const s of [-1, 1]) crossbuck(r.c + s * (r.w / 2 + 1.5), RAIL_Z - s * 4, s);
  }

  // ---------- the places
  const reserved: Rect[] = Object.values(LANDMARKS);
  const treeClear: Rect[] = [];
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
  buildSkatePlaza();
  buildChimes();
  buildLoveWall();
  buildZooGate();
  // from Jack's flyover: tall new buildings around the Square, a museum in the park, turf fields at the Fairgrounds
  midrise(-372, -250, 26, 18, 7, '#eceae4');
  midrise(-428, -254, 20, 16, 5, '#d8cfc0');
  midrise(-196, -248, 22, 18, 6, '#f2f0ea');
  buildMuseum();
  buildTurf();
  billboard(412, 214, -Math.PI / 2, 'memphys');
  billboard(387, -252, Math.PI / 2, 'memphys');
  billboard(410, -110, -Math.PI / 2, 'river');
  billboard(-140, 230, Math.PI / 2, 'memphys');
  billboard(-410, -60, Math.PI / 2, 'river');

  // ---------- houses and shops along every street (the big streets first, so their corners get the shops)
  const roadsByWidth = [...ROADS].sort((a, b) => b.w - a.w);
  const nearRoad = (rc: Rect) => ROADS.some((o) => overlaps(rc, roadRect(o, SIDEWALK + 0.5)));
  const SHOP_NAMES = ['WINGS', 'BEAUTY SUPPLY', 'CORNER STORE', 'TAX PREP', 'PHONE REPAIR', 'FISH & CHICKEN', 'BARBER', 'FREEZE CUPS', 'TAMALES', 'RECORDS', 'COFFEE', 'TACOS', 'VINTAGE', 'BIKES', 'LAUNDRY', 'SOUL FOOD', 'HOT WINGS', 'BOOKS', 'PLANTS', 'GROCERY'];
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
          : { w: 10 + R() * 8, d: 13 + R() * 4, set: 1.6, gap: R() < 0.6 ? 0.2 : 3 + R() * 6 };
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

  // the warehouse strip along the tracks (big white boxes with rusty roofs, like the flyover shows)
  for (let x = -140; x < 470; x += 8) {
    const len = 30 + R() * 34, dep = 16 + R() * 10;
    const z1 = RAIL_Z - 8, z0 = z1 - dep;
    const rc = rect(x, z0, x + len, z1);
    const grown = rect(rc.x0 - 2, rc.z0 - 2, rc.x1 + 2, rc.z1 + 2);
    if (nearRoad(grown) || reserved.some((q) => overlaps(q, grown)) || !C.free(grown.x0, grown.z0, grown.x1, grown.z1) || rc.x1 > BOUNDS.x1 - 4) continue;
    warehouse(x + len / 2, (z0 + z1) / 2, len, dep);
    C.addBox(rc.x0, rc.z0, rc.x1, rc.z1, 9);
    x += len + 6;
  }
  function warehouse(cx: number, cz: number, w: number, d: number) {
    const h = 6.5 + R() * 2.5;
    const wall = col(['#e8e6e0', '#d8d8d4', '#c8ccd0', '#e0d8c8'][Math.floor(R() * 4)]);
    m('stucco').box(w, h, d, at(cx, 0, cz), wall, { faces: 'fblr', repeat: 4 });
    m('roof').box(w + 0.4, 0.3, d + 0.4, at(cx, h, cz), col(R() < 0.6 ? '#9a6a48' : '#a8a8ac'), { repeat: 3 });
    // loading doors facing the tracks
    for (let i = -w / 2 + 4; i < w / 2 - 3; i += 7) m('plain').box(3.6, 4, 0.1, at(cx + i, 0, cz + d / 2 + 0.05), col('#6a6e74'), { faces: 'f' });
    m('lot').ground(cx - w / 2, cz + d / 2, cx + w / 2, cz + d / 2 + 4, 0.035, 6);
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
    shops.push({ x: x + Math.sin(yaw) * (d / 2 + 1.2), z: z + Math.cos(yaw) * (d / 2 + 1.2), yaw });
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
    if (treeClear.some((q) => overlaps(rc, q))) return false;
    if (Math.hypot(x + 78, z + 100) < 20 || Math.hypot(x + 300, z + 310) < 30 || Math.hypot(x + 200, z + 302) < 16) return false; // keep the water tower, the shell lawn and the zoo gate open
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
    const leafG = leafCluster();
    const coneG = new THREE.ConeGeometry(2.2, 6, 6); coneG.translate(0, 5, 0);
    const trunk = new THREE.InstancedMesh(trunkG, lam({ color: '#5a4030' }), trees.length);
    const leaves = new THREE.InstancedMesh(leafG, lam({ color: '#ffffff', vertexColors: true, roughness: 0.9 }), trees.length);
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
  const lampHead = new THREE.MeshBasicMaterial({ color: '#d8d0b8' });
  const poolMat = new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  let poolMesh: THREE.InstancedMesh | null = null;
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
    const head = new THREE.InstancedMesh(headG, lampHead, lamps.length);
    // warm pools of light on the street under each lamp (they fade in at dusk)
    const poolG = new THREE.CircleGeometry(6.5, 20); poolG.rotateX(-Math.PI / 2); poolG.translate(0, 0.06, 2.3);
    const pools = new THREE.InstancedMesh(poolG, poolMat, lamps.length);
    pools.frustumCulled = false; pools.renderOrder = 2;
    const o = new THREE.Object3D();
    lamps.forEach((l, i) => { o.position.set(l.x, 0, l.z); o.rotation.set(0, l.yaw, 0); o.updateMatrix(); pole.setMatrixAt(i, o.matrix); arm.setMatrixAt(i, o.matrix); head.setMatrixAt(i, o.matrix); pools.setMatrixAt(i, o.matrix); });
    pools.visible = false; root.add(pools); poolMesh = pools;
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


  // ---------- from Jack's videos: wooden utility poles and sagging wires, span-wire traffic lights, hydrants
  const wires: number[] = [];
  const sag = (a: V3, b: V3, drop: number, n = 6) => {
    const p = (k: number): V3 => { const u = k / n; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - drop * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u]; };
    for (let i = 0; i < n; i++) wires.push(...p(i), ...p(i + 1));
  };
  const WOOD = col('#5e4a38');
  for (const r of ROADS) {
    const xs = crossings(r);
    const off = r.c + (r.w / 2 + SIDEWALK - 0.35);
    let prev: { x: number; z: number } | null = null;
    let n = 0;
    for (let t = r.a + 18; t < r.b - 5; t += 38) {
      if (xs.some((c) => Math.abs(c - t) < 11)) continue;
      const x = r.axis === 'x' ? t : off, z = r.axis === 'x' ? off : t;
      if (!C.free(x - 0.3, z - 0.3, x + 0.3, z + 0.3)) { prev = null; continue; }
      const yaw = r.axis === 'x' ? Math.PI / 2 : 0;
      m('plain').box(0.28, 10.4, 0.28, at(x, 0, z), WOOD);
      m('plain').box(2.6, 0.14, 0.14, at(x, 9.1, z, yaw), WOOD);
      if (n++ % 3 === 1) m('plain').box(0.55, 0.9, 0.55, at(x + (r.axis === 'z' ? 0.45 : 0), 7.2, z + (r.axis === 'x' ? 0.45 : 0)), col('#8a8e94'));
      C.addCircle(x, z, 0.2);
      if (prev && Math.hypot(x - prev.x, z - prev.z) < 90) {
        const across = (q: { x: number; z: number }, d: number, y: number): V3 => [q.x + (r.axis === 'z' ? d : 0), y, q.z + (r.axis === 'x' ? d : 0)];
        const L = Math.hypot(x - prev.x, z - prev.z), dr = 0.35 + L * 0.012;
        for (const [d, y] of [[-1.15, 9.25], [1.15, 9.25], [0, 10.35], [0.2, 6.9]] as const) sag(across(prev, d, y), across({ x, z }, d, y), dr);
      }
      prev = { x, z };
    }
  }
  const sigMat: Record<string, THREE.MeshStandardMaterial> = {};
  for (const ax of ['x', 'z']) for (const [c, on, off] of [['r', '#ff2a1a', '#3a0e0a'], ['y', '#ffb020', '#3a2a08'], ['g', '#30ff80', '#0a2a14']]) {
    const key = `sig:${ax}:${c}`;
    const mm = new THREE.MeshStandardMaterial({ color: off, emissive: on, emissiveIntensity: 0, roughness: 0.25 });
    sigMat[key] = mm; extraMats.set(key, mm);
  }
  for (const it of intersections) {
    const ax = it.rz.w / 2 + 2.4, az = it.rx.w / 2 + 2.4;
    const A: V3 = [it.x - ax, 7.6, it.z - az], B: V3 = [it.x + ax, 7.6, it.z + az];
    for (const q of [A, B]) { if (!C.free(q[0] - 0.3, q[2] - 0.3, q[0] + 0.3, q[2] + 0.3)) continue; m('plain').box(0.34, 8.3, 0.34, at(q[0], 0, q[2]), WOOD); C.addCircle(q[0], q[2], 0.22); }
    sag(A, B, 0.55, 8); sag([A[0], 7.0, A[2]], [B[0], 7.0, B[2]], 0.5, 8);
    for (const [u, yaw, axis] of [[0.36, Math.PI, 'z'], [0.45, -Math.PI / 2, 'x'], [0.55, Math.PI / 2, 'x'], [0.64, 0, 'z']] as const) {
      const hx = A[0] + (B[0] - A[0]) * u, hz = A[2] + (B[2] - A[2]) * u;
      const wy = 7.6 - 0.55 * 4 * u * (1 - u);
      const top = wy - 0.35, y0 = top - 1.25;
      wires.push(hx, wy, hz, hx, top, hz);
      m('plain').box(0.46, 1.25, 0.34, at(hx, y0, hz, yaw), col('#c9a21e'));
      m('plain').box(0.6, 1.4, 0.04, shift(at(hx, y0 - 0.07, hz, yaw), 0, -0.19), col('#1a1a1e'));
      for (const [i, c] of [[2, 'r'], [1, 'y'], [0, 'g']] as const) {
        m(`sig:${axis}:${c}`).box(0.28, 0.28, 0.04, shift(at(hx, y0 + 0.1 + i * 0.38, hz, yaw), 0, 0.18), col('#ffffff'), { faces: 'f' });
        m('plain').box(0.32, 0.04, 0.14, shift(at(hx, y0 + 0.4 + i * 0.38, hz, yaw), 0, 0.24), col('#c9a21e'));
      }
    }
  }
  {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
    const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#1e1e22', transparent: true, opacity: 0.85 }));
    root.add(lines);
  }
  const hydrants: { x: number; z: number }[] = [];
  const hydrant = (x: number, z: number) => {
    if (!C.free(x - 0.35, z - 0.35, x + 0.35, z + 0.35)) return;
    const red = col('#c8302a');
    m('plain').box(0.42, 0.1, 0.42, at(x, 0.06, z), red);
    m('plain').box(0.32, 0.62, 0.32, at(x, 0.06, z), red);
    m('plain').box(0.26, 0.16, 0.26, at(x, 0.68, z), col('#e0c020'));
    m('plain').box(0.6, 0.12, 0.12, at(x, 0.42, z), red);
    m('plain').box(0.14, 0.16, 0.48, at(x, 0.4, z), red);
    C.addCircle(x, z, 0.24); hydrants.push({ x, z });
  };
  for (const it of intersections) hydrant(it.x - it.rz.w / 2 - 1.3, it.z + it.rx.w / 2 + 1.3);
  hydrant(330, 150.4); hydrant(46.2, 60); hydrant(-326, -268); hydrant(-205, -292);

  // curb spots for parked cars: busy in Cooper-Young and the Square, a few elsewhere
  const parking: { x: number; z: number; yaw: number }[] = [];
  for (const r of ROADS) {
    if (r.lanes !== 2) continue;
    const xs = crossings(r);
    for (const sd of [-1, 1] as const) {
      for (let t = r.a + 12; t < r.b - 12; t += 6.4 + R() * 7) {
        const x = r.axis === 'x' ? t : r.c + sd * (r.w / 2 - 1.0), z = r.axis === 'x' ? r.c + sd * (r.w / 2 - 1.0) : t;
        const zone = zoneAt(x, z);
        const busy = zone === 'COOPER-YOUNG' || zone === 'OVERTON SQUARE' ? 0.75 : zone === 'ORANGE MOUND' ? 0.22 : zone === 'MIDTOWN' ? 0.3 : 0;
        if (R() > busy) continue;
        if (xs.some((c) => Math.abs(c - t) < 16)) continue;
        if (Math.abs(z - RAIL_Z) < 12) continue;
        const yaw = r.axis === 'x' ? (sd > 0 ? Math.PI / 2 : -Math.PI / 2) : sd > 0 ? Math.PI : 0;
        parking.push({ x, z, yaw });
      }
    }
  }

  // ---------- landmark builders

  function midrise(x: number, z: number, w: number, d: number, floors: number, color: string) {
    // a new apartment/hotel block: shops on the ground floor, rows of windows above
    const fh = 3.3, h = 4.5 + floors * fh;
    m('shopFront').box(w, 4.5, d, at(x, 0, z), col('#ffffff'), { faces: 'fblr', front: { u0: 0, v0: 0.05, u1: Math.max(1, Math.round(w / 8)), v1: 1 } });
    m(mat('windows', () => lam({ map: windowsTex(), emissive: '#ffffff', emissiveMap: litWindowsTex(), emissiveIntensity: 0, vertexColors: true, roughness: 0.3, metalness: 0.2 }))).box(w, h - 4.5, d, at(x, 4.5, z), col(color), { faces: 'fblr', front: { u0: 0, v0: 0, u1: w / 4, v1: floors }, side: { u0: 0, v0: 0, u1: d / 4, v1: floors }, back: { u0: 0, v0: 0, u1: w / 4, v1: floors } });
    m('plain').box(w + 0.4, 0.6, d + 0.4, at(x, h, z), col('#b8b4ac'));
    C.addBox(x - w / 2, z - d / 2, x + w / 2, z + d / 2, h);
    reserved.push(rect(x - w / 2 - 1, z - d / 2 - 1, x + w / 2 + 1, z + d / 2 + 1));
  }
  function buildMuseum() {
    // a round white museum building at the park's west end
    const x = -430, z = -316;
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 8, 32), pbr('stucco', { color: '#f4f2ec', rx: 8, ry: 1 }));
    drum.position.set(x, 4, z); drum.castShadow = drum.receiveShadow = true; root.add(drum);
    m('stucco').box(26, 6.5, 12, at(x + 14, 0, z - 4), col('#eeece6'), { repeat: 4 });
    m('plain').box(8, 0.4, 2, at(x + 14, 6.5, z - 4), col('#3a6ab8'));
    C.addCircle(x, z, 9); C.addBox(x + 1, z - 10, x + 27, z + 2, 7);
    m('walk').ground(x - 2, z + 9, x + 2, -286.5, 0.05, 3.5);
    treeClear.push(rect(x - 14, z - 14, x + 32, z + 30));
  }
  function buildTurf() {
    // green turf practice fields north of the Bowl
    const x0 = -58, x1 = 14, z0 = -150, z1 = -116;
    m(mat('turf', () => lam({ map: turfTex(), roughness: 0.9 }))).raw([x0, 0.05, z1], [x1, 0.05, z1], [x1, 0.05, z0], [x0, 0.05, z0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    treeClear.push(rect(x0 - 3, z0 - 3, x1 + 3, z1 + 3));
  }

  function buildSkatePlaza() {
    // the skate plaza on the Fairgrounds lawn: a low wall with gaps you can roll through (cars can't), and the features
    const P = PLAZA;
    m('walk').ground(P.x0, P.z0, P.x1, P.z1, 0.05, 3.5);
    const WALL = col('#c8c4bc');
    const wall = (x0: number, z0: number, x1: number, z1: number) => {
      const w = Math.abs(x1 - x0) || 0.4, d = Math.abs(z1 - z0) || 0.4;
      m('stucco').box(w, 0.7, d, at((x0 + x1) / 2, 0, (z0 + z1) / 2), WALL, { repeat: 4 });
      C.addBox(Math.min(x0, x1) - (x0 === x1 ? 0.2 : 0), Math.min(z0, z1) - (z0 === z1 ? 0.2 : 0), Math.max(x0, x1) + (x0 === x1 ? 0.2 : 0), Math.max(z0, z1) + (z0 === z1 ? 0.2 : 0), 0.7);
    };
    const side = (s: 'w' | 'e' | 'n' | 's') => {
      const along = s === 'w' || s === 'e' ? [P.z0, P.z1] : [P.x0, P.x1];
      const gaps = PLAZA_DOORS.filter((d) => d.side === s).map((d) => d.at).sort((a, b) => a - b);
      let t = along[0];
      for (const g of [...gaps, along[1] + 0.8]) {
        const e = Math.min(along[1], g - 0.8);
        if (e > t) {
          if (s === 'w') wall(P.x0, t, P.x0, e); else if (s === 'e') wall(P.x1, t, P.x1, e);
          else if (s === 'n') wall(t, P.z0, e, P.z0); else wall(t, P.z1, e, P.z1);
        }
        t = g + 0.8;
      }
    };
    side('w'); side('e'); side('n'); side('s');
    for (const f of FEATURES) skateFeature(f);
    addEdges(RAILS); // the plaza's rails, ledges and coping are grindable (only on this map: on the real map that lawn is bare)
    const steel = col('#8a8e96');
    for (const r of RAILS) {
      const len = Math.hypot(r.bx - r.ax, r.bz - r.az), cx = (r.ax + r.bx) / 2, cz = (r.az + r.bz) / 2, yaw = Math.atan2(r.bz - r.az, r.bx - r.ax);
      if (r.kind === 'rail') {
        m(mat('chrome', () => lam({ color: '#d0d0d8', metalness: 1, roughness: 0.25 }))).box(len, 0.07, 0.07, at(cx, r.h - 0.07, cz, -yaw), col('#ffffff'));
        const base = r.h > 1.2 ? 1.0 : 0;
        for (let k = 0; k <= Math.floor(len / 3); k++) { const u = k / Math.floor(len / 3); m('plain').box(0.06, r.h - base - 0.07, 0.06, at(r.ax + (r.bx - r.ax) * u, base, r.az + (r.bz - r.az) * u), steel, { top: null }); }
      } else m('plain').box(len, 0.05, 0.08, at(cx, r.h - 0.03, cz + (r.az === r.bz ? 0 : 0), -yaw), steel);
    }
    // a sign at the west door
    for (const z of [55.6, 60.4]) { m('plain').box(0.14, 2.4, 0.14, at(42.6, 0, z), col('#4a4a52'), { top: null }); C.addCircle(42.6, z, 0.12); }
    m(sign('SKATE PLAZA', '#1c3f84', '#f5c542', '#f5c542')).box(5.2, 1.3, 0.12, at(42.6, 1.4, 58, -Math.PI / 2), col('#ffffff'), { faces: 'fb', back: { u0: 1, v0: 0, u1: 0, v1: 1 } });
  }
  function skateFeature(f: Feature) {
    const key = f.color ? 'stucco' : 'walk';
    const c = col(f.color ?? '#ffffff');
    if (f.k === 'box') { m(key).box(f.x1 - f.x0, f.h0, f.z1 - f.z0, at((f.x0 + f.x1) / 2, 0, (f.z0 + f.z1) / 2), c, { repeat: 3.5 }); return; }
    // a ramp: sloped top, two trapezoid sides, a back wall at the tall end
    const H = (x: number, z: number) => { const u = f.axis === 'x' ? (x - f.x0) / (f.x1 - f.x0) : (z - f.z0) / (f.z1 - f.z0); return f.h0 + (f.h1 - f.h0) * u; };
    const face = (pts: V3[], out: V3) => {
      const tris: [V3, V3, V3][] = [[pts[0], pts[1], pts[2]], [pts[0], pts[2], pts[3]]];
      for (let [a, b, cc] of tris) {
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = cc[0] - a[0], vy = cc[1] - a[1], vz = cc[2] - a[2];
        const n: V3 = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
        const l = Math.hypot(...n); if (l < 1e-5) continue;
        if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) [b, cc] = [cc, b];
        const uv = (p: V3): [number, number] => out[1] > 0.5 ? [p[0] / 3.5, p[2] / 3.5] : Math.abs(out[0]) > 0.5 ? [p[2] / 3.5, p[1] / 3.5] : [p[0] / 3.5, p[1] / 3.5];
        m(key).tri(a, b, cc, at(0, 0, 0), [uv(a), uv(b), uv(cc)], c);
      }
    };
    const { x0, z0, x1, z1 } = f;
    face([[x0, H(x0, z1), z1], [x1, H(x1, z1), z1], [x1, H(x1, z0), z0], [x0, H(x0, z0), z0]], [0, 1, 0]);
    if (f.axis === 'x') {
      face([[x0, 0, z1], [x1, 0, z1], [x1, H(x1, z1), z1], [x0, H(x0, z1), z1]], [0, 0, 1]);
      face([[x1, 0, z0], [x0, 0, z0], [x0, H(x0, z0), z0], [x1, H(x1, z0), z0]], [0, 0, -1]);
      const xe = f.h1 > f.h0 ? x1 : x0, he = Math.max(f.h0, f.h1);
      face([[xe, 0, z0], [xe, 0, z1], [xe, he, z1], [xe, he, z0]], [f.h1 > f.h0 ? 1 : -1, 0, 0]);
    } else {
      face([[x1, 0, z0], [x1, 0, z1], [x1, H(x1, z1), z1], [x1, H(x1, z0), z0]], [1, 0, 0]);
      face([[x0, 0, z1], [x0, 0, z0], [x0, H(x0, z0), z0], [x0, H(x0, z1), z1]], [-1, 0, 0]);
      const ze = f.h1 > f.h0 ? z1 : z0, he = Math.max(f.h0, f.h1);
      face([[x0, 0, ze], [x1, 0, ze], [x1, he, ze], [x0, he, ze]], [0, 0, f.h1 > f.h0 ? 1 : -1]);
    }
  }

  function buildChimes() {
    // a yellow-green arch over the walk into the Square, with a row of chimes hanging under it
    const x = -332, z = -270.6, half = 4.6, H = 5.0;
    const gk = mat('chimeGreen', () => lam({ color: '#b9c93a', roughness: 0.45, metalness: 0.35 }));
    const ck = mat('chrome', () => lam({ color: '#d0d0d8', metalness: 1, roughness: 0.25 }));
    for (const s of [-1, 1]) {
      m(gk).box(0.55, H, 0.55, at(x + s * half, 0, z), col('#ffffff'));
      m(gk).box(0.95, 0.5, 0.95, at(x + s * half, 0, z), col('#ffffff'));
      m(gk).box(0.75, 0.25, 0.75, at(x + s * half, H, z), col('#ffffff'));
      C.addCircle(x + s * half, z, 0.5);
    }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(half, 0.2, 8, 32, Math.PI), extraMats.get(gk)!);
    arch.position.set(x, H, z); arch.scale.set(1, 0.42, 1); arch.castShadow = true; root.add(arch);
    for (let i = -4; i <= 4; i++) {
      const dx = i * 0.82, archY = H + 0.42 * Math.sqrt(Math.max(0, half * half - dx * dx)) - 0.15;
      const len = 0.7 + (4 - Math.abs(i)) * 0.18;
      m('plain').box(0.02, 0.35, 0.02, at(x + dx, archY - 0.35, z), col('#2a2a2e'), { top: null });
      m(ck).box(0.09, len, 0.09, at(x + dx, archY - 0.35 - len, z), col('#ffffff'));
    }
  }

  function buildLoveWall() {
    // a brick wall in the Square covered in love locks, in the shape of a big heart
    const x = -350.5, z = -251;
    m('brick').box(14, 3.4, 0.5, at(x, 0, z, Math.PI / 2), col('#ffffff'), { repeat: 2.5 });
    m('plain').box(14.2, 0.2, 0.6, at(x, 3.4, z, Math.PI / 2), col('#d8d2c0'));
    m(mat('locks', () => lam({ map: lockHeartTex(), transparent: true, alphaTest: 0.4, metalness: 0.7, roughness: 0.3 }))).box(5.4, 3.2, 0.54, at(x, 0.1, z, Math.PI / 2), col('#ffffff'), { faces: 'f', top: null });
    C.addBox(x - 0.25, z - 7, x + 0.25, z + 7, 3.4);
  }

  function buildZooGate() {
    // a tall stone gate on the park's south edge, Egyptian style, with white animal statues out front
    const x = -200, z = -300;
    const stone = pbr('stucco', { color: '#e6d6ae', rx: 1.5, ry: 2 });
    for (const s of [-1, 1]) {
      const g = new THREE.CylinderGeometry(1.7, 2.2, 8.5, 4); g.rotateY(Math.PI / 4); g.scale(1.3, 1, 0.9);
      const py = new THREE.Mesh(g, stone); py.position.set(x + s * 5.6, 4.25, z); py.castShadow = py.receiveShadow = true; root.add(py);
      m('stucco').box(4.6, 0.7, 3.4, at(x + s * 5.6, 8.4, z), col('#e0cfa4'), { repeat: 4 });
      C.addBox(x + s * 5.6 - 2.1, z - 1.6, x + s * 5.6 + 2.1, z + 1.6, 9);
    }
    m('stucco').box(7.4, 1.3, 2.2, at(x, 6.2, z), col('#e0cfa4'), { repeat: 4 });
    m('stucco').box(8.2, 0.4, 2.6, at(x, 7.5, z), col('#d8c494'), { repeat: 4 });
    m('plain').box(1.6, 0.6, 0.06, at(x, 6.55, z + 1.12), col('#c8901e'));
    m('walk').ground(x - 1.8, z - 14, x + 1.8, -286.5, 0.05, 3.5);
    const white = lam({ color: '#f2f0ea', roughness: 0.55 });
    const add = (geo: THREE.BufferGeometry, px: number, py: number, pz: number, sx = 1, sy = 1, sz = 1, rx = 0) => { const o = new THREE.Mesh(geo, white); o.position.set(px, py, pz); o.scale.set(sx, sy, sz); o.rotation.x = rx; o.castShadow = o.receiveShadow = true; root.add(o); };
    // an elephant on the west plinth
    {
      const ex = x - 10.5, ez = z + 3.5, b = 1.6;
      m('stucco').box(3.2, 1.2, 4.2, at(ex, 0, ez), col('#e0cfa4'), { repeat: 4 }); C.addBox(ex - 1.6, ez - 2.1, ex + 1.6, ez + 2.1, 4);
      const sph = new THREE.SphereGeometry(1, 16, 12);
      add(sph, ex, b + 1.4, ez, 1.0, 0.9, 1.45);
      add(sph, ex, b + 1.9, ez + 1.45, 0.7, 0.7, 0.65);
      for (const s of [-1, 1]) add(sph, ex + s * 0.75, b + 1.9, ez + 1.15, 0.12, 0.6, 0.5);
      add(new THREE.CylinderGeometry(0.16, 0.26, 1.6, 10), ex, b + 1.0, ez + 2.05, 1, 1, 1, 0.25);
      for (const [dx, dz] of [[-0.55, 0.8], [0.55, 0.8], [-0.55, -0.8], [0.55, -0.8]]) add(new THREE.CylinderGeometry(0.3, 0.32, 1.2, 10), ex + dx, b + 0.6, ez + dz);
      for (const s of [-1, 1]) add(new THREE.ConeGeometry(0.07, 0.6, 6), ex + s * 0.35, b + 1.45, ez + 2.0, 1, 1, 1, 1.9);
    }
    // a lion lying on the east plinth
    {
      const lx = x + 10.5, lz = z + 3.5, b = 1.2;
      m('stucco').box(3.2, 1.2, 4.2, at(lx, 0, lz), col('#e0cfa4'), { repeat: 4 }); C.addBox(lx - 1.6, lz - 2.1, lx + 1.6, lz + 2.1, 3);
      const sph = new THREE.SphereGeometry(1, 16, 12);
      add(sph, lx, b + 0.55, lz - 0.2, 0.75, 0.55, 1.5);
      add(sph, lx, b + 1.25, lz + 1.1, 0.75, 0.8, 0.6);
      add(sph, lx, b + 1.15, lz + 1.55, 0.42, 0.45, 0.45);
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.3, 0.25, 1.1), lx + s * 0.35, b + 0.13, lz + 1.6);
    }
  }

  function buildPit() {
    // Uncle T's Pit: a little strip on the corner, the Pit in the middle, the lot out front
    const z0 = 106, z1 = 134, x0 = 330, x1 = 392;
    m('lot').ground(322, 134, 394, 152, 0.04, 6);
    for (let x = 334; x < 392; x += 4) m('paint').ground(x, 138, x + 0.15, 146, 0.05, 1, col('#e6e2d6'));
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
    m('walk').ground(118, 170, 244, 188, 0.05, 3.5);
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
    m('walk').ground(-142, -7, 102, 2, 0.04, 3.5);
    // the bowl: an outer wall, stands sloping in, a field, light towers
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(56, 56, 16, 40, 1, true), pbr('stucco', { color: '#c8c8cc', rx: 30, ry: 3, side: THREE.DoubleSide }));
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
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 12, 32), pbr('stucco', { color: '#e8e2d8', rx: 24, ry: 2 }));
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
    m(sign('THE SHELL', '#f4f1ea', '#1c3f84', '#1c3f84', 256, 64)).box(6, 1.4, 0.2, at(x, 1.4, z + 6.2), col('#ffffff'), { faces: 'f' });
    // a path from Madison to the shell
    m('walk').ground(x - 1.5, z + 6, x + 1.5, -286, 0.05, 3.5);
  }

  function buildSquare() {
    // the Square: a brick courtyard, a clock tower, and the 901 wall
    const q = LANDMARKS.clockSquare;
    m('brick').ground(q.x0, q.z0, q.x1, q.z1, 0.065, 2.5, col('#d8a890'));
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

  function billboard(x: number, z: number, yaw: number, kind: 'river' | 'mound' | 'memphys') {
    const key = mat('mural:' + kind, () => lam({ map: kind === 'memphys' ? A.board : T.muralTex(kind), roughness: 0.6 }));
    const bh = kind === 'memphys' ? 7.4 : 5.2, bw = kind === 'memphys' ? 13.2 : 14;
    m(key).box(bw, bh, 0.4, at(x, 6, z, yaw), col('#ffffff'), { faces: 'f' });
    m('plain').box(bw + 0.4, bh + 0.4, 0.3, shift(at(x, 5.8, z, yaw), 0, -0.3), col('#2a2a2e'));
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
    const flat = ['grass', 'asphalt', 'patch', 'paint', 'walk', 'lot', 'rail', 'dirt', 'field', 'court', 'turf'].includes(k);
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
    // and 88 more, spread over every part of the map (one in each block of a grid, then the gaps), all reachable on foot
    [-470, -290], [-388, -316], [-217, -267], [-137, -328], [-112, -266], [121, -262], [156, -331], [387, -283],
    [438, -332], [-430, -191], [-369, -197], [-250, -194], [-183, -229], [-45, -200], [42, -205], [119, -181],
    [214, -195], [289, -203], [381, -183], [474, -196], [-389, -107], [-304, -120], [-232, -117], [-161, -101],
    [-96, -170], [5, -125], [87, -103], [189, -115], [277, -115], [355, -107], [440, -108], [-471, -45],
    [-326, -24], [-224, -26], [-135, -33], [-70, -36], [33, -53], [123, -44], [198, -33], [257, -27],
    [387, -35], [469, -24], [-474, 26], [-306, 53], [-240, 49], [-139, 57], [-96, 12], [43, 4],
    [92, 3], [208, 22], [242, 4], [380, 37], [450, 29], [-457, 126], [-357, 125], [-267, 126],
    [-184, 121], [-48, 137], [38, 130], [129, 125], [212, 109], [286, 99], [325, 136], [462, 125],
    [-411, 215], [-307, 205], [-217, 195], [-130, 190], [-48, 207], [40, 207], [120, 198], [204, 176],
    [285, 215], [377, 203], [466, 203], [-435, 288], [-360, 290], [-179, 294], [-103, 286], [93, 294],
    [213, 279], [283, 295], [366, 286], [417, 238], [-423, 103], [-325, -289], [-434, -68], [-131, -229],
  ];

  return {
    root, colliders: C, deliveries, canSpots, shops,
    playerSpawn: { x: 368, z: 147, yaw: Math.PI },
    runStart: { x: 337, z: 145 },
    carSpawn: { x: 350, z: 142, yaw: Math.PI / 2 },
    pitCounter: { x: 358, z: 139 },
    smoke: { x: 352, y: 6, z: 101 },
    animate: (t: number) => {
      // the traffic lights
      for (const ax of ['x', 'z'] as const) { const st = signalAt(ax, t); for (const c of ['r', 'y', 'g']) sigMat[`sig:${ax}:${c}`].emissiveIntensity = st === c ? 2.4 : 0; }
    },
    minimap: drawMinimap(intersections),
    hydrants, parking,
    wetMats: [M.asphalt, M.patch, M.lot, M.walk] as THREE.MeshStandardMaterial[],
    photoMaps,
    setLook: (night: number, wet: number) => {
      lampHead.color.set(night > 0.3 ? '#fff0c0' : '#d8d0b8');
      (lampHead as THREE.MeshBasicMaterial & { toneMapped: boolean }).toneMapped = night <= 0.3;
      poolMat.opacity = night * 0.2;
      if (poolMesh) poolMesh.visible = night > 0.02;
      M.sidingFront.emissiveIntensity = night * 0.85; M.sidingSide.emissiveIntensity = night * 0.7;
      M.shopFront.emissiveIntensity = night * 0.5;
      const win = extraMats.get('windows') as THREE.MeshStandardMaterial | undefined; if (win) win.emissiveIntensity = night * 0.6;
      // wet streets: smoother (so they catch the sky and the lights) and a little darker
      for (const [k, base, c] of [['asphalt', 1, '#b0b0b4'], ['patch', 1, '#ffffff'], ['lot', 1, '#c0c0c4'], ['walk', 1, '#d8d4cc']] as const) {
        const mm = M[k] as THREE.MeshStandardMaterial;
        mm.roughness = base - wet * 0.72; mm.color.set(c).multiplyScalar(1 - wet * 0.35);
        mm.userData.rmap ??= mm.roughnessMap;
        const want = wet > 0.5 ? null : mm.userData.rmap;
        if (mm.roughnessMap !== want) { mm.roughnessMap = want; mm.needsUpdate = true; }
      }
    },
  };
}

function shift(p: { x: number; y: number; z: number; yaw: number }, dx: number, dz: number) {
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  return { x: p.x + dx * c + dz * s, y: p.y, z: p.z - dx * s + dz * c, yaw: p.yaw };
}

// house siding from the plank photo, with real-looking windows and a door painted on (front) or one window (sides)
function paintWindow(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  g.fillStyle = '#f4f2ec'; g.fillRect(x - 5, y - 5, w + 10, h + 10); // trim
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x - 5, y + h + 5, w + 10, 3); // sill shadow
  const gl = g.createLinearGradient(x, y, x + w, y + h);
  gl.addColorStop(0, '#9fb8d0'); gl.addColorStop(0.45, '#3a4a60'); gl.addColorStop(1, '#1e2836');
  g.fillStyle = gl; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(240,230,210,0.55)'; g.fillRect(x + 2, y + 2, w * 0.28, h - 4); g.fillRect(x + w * 0.72 - 2, y + 2, w * 0.28, h - 4); // curtains
  g.fillStyle = '#f4f2ec'; g.fillRect(x, y + h / 2 - 2, w, 4); g.fillRect(x + w / 2 - 2, y, 4, h); // muntins
}
function plankBase(g: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number, nx: number, ny: number) {
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) g.drawImage(img, (i * w) / nx, (j * h) / ny, w / nx + 1, h / ny + 1);
}
function sidingFrontTex(img: HTMLImageElement) {
  return T.canvasTex(512, 512, (g, w, h) => {
    plankBase(g, img, w, h, 3, 2);
    paintWindow(g, 40, 150, 110, 170); paintWindow(g, w - 150, 150, 110, 170);
    // door with a little window and a knob
    g.fillStyle = '#f4f2ec'; g.fillRect(w / 2 - 66, 156, 132, h - 156);
    g.fillStyle = '#6a3a24'; g.fillRect(w / 2 - 54, 168, 108, h - 168);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(w / 2 - 44, 300, 88, 3); g.fillRect(w / 2 - 44, 400, 88, 3);
    g.fillStyle = '#3a4a60'; g.fillRect(w / 2 - 34, 190, 68, 70);
    g.fillStyle = '#d8b040'; g.beginPath(); g.arc(w / 2 + 38, 360, 6, 0, Math.PI * 2); g.fill();
    // porch light
    g.fillStyle = '#2a2a2a'; g.fillRect(w / 2 + 80, 170, 16, 26); g.fillStyle = '#ffe8b0'; g.fillRect(w / 2 + 83, 176, 10, 14);
  });
}
function sidingSideTex(img: HTMLImageElement) {
  return T.canvasTex(256, 256, (g, w, h) => {
    plankBase(g, img, w, h, 2, 2);
    paintWindow(g, w / 2 - 40, 70, 80, 110);
  }, { repeat: true });
}
function repeatOf(t: THREE.Texture, rx: number, ry: number) { const c = t.clone(); c.repeat.set(rx, ry); return c; }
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

// the lit-window versions (black everywhere but the glass), used as emissive maps at night
function litFrontTex() {
  return T.canvasTex(512, 512, (g, w) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#ffcf80'; g.fillRect(40, 150, 110, 170);
    g.fillStyle = '#7a5a30'; g.fillRect(w - 150, 150, 110, 170);
    g.fillStyle = '#ffd890'; g.fillRect(w / 2 - 34, 190, 68, 70);
    g.fillStyle = '#fff0c0'; g.fillRect(w / 2 + 83, 176, 10, 14);
  });
}
function litSideTex() {
  return T.canvasTex(256, 256, (g, w) => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#a07840'; g.fillRect(w / 2 - 40, 70, 80, 110); }, { repeat: true });
}
function litWindowsTex() {
  return T.canvasTex(128, 128, (g, w) => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#ffcf80'; g.fillRect(14, 22, w - 28, 74); }, { repeat: true });
}
function windowsTex() {
  return T.canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    const gl = g.createLinearGradient(0, 20, 0, 100); gl.addColorStop(0, '#9fb8d0'); gl.addColorStop(1, '#2a3a50');
    g.fillStyle = gl; g.fillRect(14, 22, w - 28, 74);
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(w / 2 - 2, 22, 4, 74);
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(10, 98, w - 20, 5);
  }, { repeat: true });
}
function turfTex() {
  return T.canvasTex(256, 128, (g, w, h) => {
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#3f8a3a' : '#469a40'; g.fillRect((i * w) / 16, 0, w / 16, h); }
    g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.strokeRect(6, 6, w - 12, h - 12);
    g.beginPath(); g.moveTo(w / 2, 6); g.lineTo(w / 2, h - 6); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, 14, 0, Math.PI * 2); g.stroke();
  });
}

// a tree's crown: a few lumpy balls merged, shaded darker underneath
function leafCluster() {
  const lobes: [number, number, number, number][] = [[0, 4.6, 0, 2.2], [1.3, 4.1, 0.5, 1.55], [-1.2, 4.2, -0.6, 1.6], [0.3, 5.7, -0.3, 1.45], [-0.4, 3.9, 1.2, 1.3]];
  const parts = lobes.map(([x, y, z, r]) => {
    let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(r, 1);
    g.deleteAttribute('uv'); g.deleteAttribute('normal');
    g = mergeVertices(g);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const n = 1 + 0.16 * Math.sin(vx * 3.1 + vy * 1.7) * Math.cos(vz * 2.3 - vy * 1.1) + 0.06 * Math.sin(vx * 7 + vz * 5);
      p.setXYZ(i, vx * n + x, vy * n * 0.9 + y, vz * n + z);
    }
    return g;
  });
  const g = mergeGeometries(parts)!;
  g.computeVertexNormals();
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = 0.5 + 0.5 * Math.min(1, Math.max(0, (p.getY(i) - 2.6) / 4.4)); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

// love locks in a heart: lots of little padlocks in bright colors, transparent everywhere else
function lockHeartTex() {
  return T.canvasTex(512, 300, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const r = T.rng(14);
    const inHeart = (x: number, y: number) => { const X = (x - w / 2) / (w * 0.3), Y = -(y - h * 0.48) / (h * 0.42); const a = X * X + Y * Y - 1; return a * a * a - X * X * Y * Y * Y < 0; };
    const cols = ['#d43a3a', '#f5c542', '#c8c8d0', '#2a5bb8', '#e07030', '#ff6ab0', '#8a6a44', '#3e8a4a'];
    for (let i = 0; i < 2600; i++) {
      const x = r() * w, y = r() * h;
      if (!inHeart(x, y)) continue;
      const c = cols[Math.floor(r() * cols.length)];
      g.strokeStyle = '#9a9aa2'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y - 3, 3, Math.PI, 0); g.stroke();
      g.fillStyle = c; g.fillRect(x - 4, y - 3, 8, 7);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x - 3, y - 2, 2, 5);
    }
  });
}

// the HUD's map: streets in light gray on the dark, parks green, landmarks gold
export let MAP_SCALE = 0.5; // pixels per meter (the real map is bigger, so it uses fewer)
export function setMapScale(v: number) { MAP_SCALE = v; }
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
