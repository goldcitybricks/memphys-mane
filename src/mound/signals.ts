// Traffic control on the real map, from OpenStreetMap: working traffic lights at the real signalized
// junctions (cars stop on red), stop signs where OSM has them, one-way and speed limit signs, and green
// street-name blades with the real names at the corners. Everything is instanced, so the whole city's
// signs and signals are a handful of draw calls.
import * as THREE from 'three';
import type { RealData } from './real';
import type { Colliders, Soft } from './collide';
import { nodeDeck, roofed } from './terrain';

export type Light = 'g' | 'y' | 'r';
export interface Control {
  root: THREE.Group;
  // the light facing a car arriving at this junction node while heading along (fx, fz); null when there is none
  light(node: number, fx: number, fz: number): Light | null;
  // must a car on this road piece stop at this end (stop sign)
  stopAt(ri: number, end: 'a' | 'b'): boolean;
  update(dt: number): void;
  // after dark the street-name blades shine a little, the way the reflective sheeting catches the lights
  setNight(night: number): void;
}

const ABBR: [RegExp, string][] = [[/\bAvenue\b/, 'Ave'], [/\bStreet\b/, 'St'], [/\bRoad\b/, 'Rd'], [/\bDrive\b/, 'Dr'], [/\bBoulevard\b/, 'Blvd'], [/\bLane\b/, 'Ln'], [/\bParkway\b/, 'Pkwy'], [/\bPlace\b/, 'Pl'], [/\bCove\b/, 'Cv'], [/\bCircle\b/, 'Cir'], [/\bCourt\b/, 'Ct'], [/\bTerrace\b/, 'Ter'], [/\bHighway\b/, 'Hwy'], [/^North /, 'N '], [/^South /, 'S '], [/^East /, 'E '], [/^West /, 'W ']];
const short = (n: string) => ABBR.reduce((s, [a, b]) => s.replace(a, b), n);

// cycle: phase A green, yellow, all red, phase B green, yellow, all red
const GA = 16, GB = 12, YL = 3, AR = 1.5, CYCLE = GA + YL + AR + GB + YL + AR;

export function buildControl(D: RealData, C: Colliders, lowSpec: boolean): Control {
  const root = new THREE.Group();
  const N = D.nodes.length / 2;
  const ends: number[][] = Array.from({ length: N }, () => []); // node → road pieces that end there
  D.roads.forEach((r, i) => { if (r.k <= 5) { ends[r.a].push(i); if (r.b !== r.a) ends[r.b].push(i); } });
  const NX = (n: number) => D.nodes[n * 2], NZ = (n: number) => D.nodes[n * 2 + 1];
  // which way a road piece heads into a node (unit vector), from its second-last point
  const into = (ri: number, n: number) => {
    const p = D.roads[ri].p, atB = D.roads[ri].b === n;
    const [x0, z0, x1, z1] = atB ? [p[p.length - 4], p[p.length - 3], p[p.length - 2], p[p.length - 1]] : [p[2], p[3], p[0], p[1]];
    const l = Math.hypot(x1 - x0, z1 - z0) || 1; return [(x1 - x0) / l, (z1 - z0) / l];
  };
  const len = (ri: number) => { const p = D.roads[ri].p; let s = 0; for (let k = 0; k + 3 < p.length; k += 2) s += Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]); return s; };

  // ---------- signalized junctions: snap each OSM signal to the nearest junction, merge the close ones
  const grid = new Map<number, number[]>(); const gk = (x: number, z: number) => Math.floor(x / 40) * 100003 + Math.floor(z / 40);
  for (let n = 0; n < N; n++) if (ends[n].length >= 3) { const k = gk(NX(n), NZ(n)); (grid.get(k) ?? grid.set(k, []).get(k)!).push(n); }
  const near = (x: number, z: number, r: number) => {
    const out: number[] = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const n of grid.get((Math.floor(x / 40) + i) * 100003 + Math.floor(z / 40) + j) ?? []) if (Math.hypot(NX(n) - x, NZ(n) - z) < r) out.push(n);
    return out;
  };
  interface X { nodes: number[]; x: number; z: number; ax: number; az: number; off: number }
  const xs: X[] = [], xOf = new Map<number, X>();
  const sig = (D as RealData & { sig?: number[] }).sig ?? [];
  for (let k = 0; k < sig.length; k += 2) {
    const x = sig[k] / 10, z = sig[k + 1] / 10;
    const ns = near(x, z, 30).sort((a, b) => Math.hypot(NX(a) - x, NZ(a) - z) - Math.hypot(NX(b) - x, NZ(b) - z));
    if (!ns.length) continue;
    const n0 = ns[0];
    let X0 = xOf.get(n0);
    if (!X0) {
      // join a junction already made within 35 m (divided roads have two or four junction nodes)
      X0 = xs.find((q) => Math.hypot(q.x - NX(n0), q.z - NZ(n0)) < 35);
      if (!X0) {
        // phase A runs along the biggest road through it
        const main = [...ends[n0]].sort((a, b) => D.roads[a].k - D.roads[b].k || D.roads[b].w - D.roads[a].w)[0];
        const [ax, az] = into(main, n0);
        X0 = { nodes: [], x: NX(n0), z: NZ(n0), ax, az, off: ((NX(n0) * 0.13 + NZ(n0) * 0.07) % CYCLE + CYCLE) % CYCLE };
        xs.push(X0);
      }
      X0.nodes.push(n0); xOf.set(n0, X0);
      X0.x = X0.nodes.reduce((s, n) => s + NX(n), 0) / X0.nodes.length; X0.z = X0.nodes.reduce((s, n) => s + NZ(n), 0) / X0.nodes.length;
    }
  }
  let clock = 0;
  const phase = (X: X, along: boolean): Light => {
    const t = (clock + X.off) % CYCLE;
    if (along) return t < GA ? 'g' : t < GA + YL ? 'y' : 'r';
    const u = t - (GA + YL + AR);
    return u >= 0 && u < GB ? 'g' : u >= GB && u < GB + YL ? 'y' : 'r';
  };
  const lightFor = (X: X, fx: number, fz: number): Light => phase(X, Math.abs(fx * X.ax + fz * X.az) > 0.7071);

  // ---------- shared shapes
  const poleM = new THREE.MeshStandardMaterial({ color: '#7a7c80', roughness: 0.5, metalness: 0.6 });
  const yellowM = new THREE.MeshStandardMaterial({ color: '#c8a020', roughness: 0.6 });
  const o3 = new THREE.Object3D();
  const inst = (g: THREE.BufferGeometry, m: THREE.Material, mats: THREE.Matrix4[], cast = false) => {
    if (!mats.length) return null;
    const im = new THREE.InstancedMesh(g, m, mats.length); mats.forEach((mm, i) => im.setMatrixAt(i, mm));
    im.castShadow = cast && !lowSpec; im.receiveShadow = true; im.computeBoundingSphere(); root.add(im); return im;
  };
  const M4 = (x: number, y: number, z: number, yaw: number, sx = 1, sy = 1, sz = 1) => { o3.position.set(x, y, z); o3.rotation.set(0, yaw, 0); o3.scale.set(sx, sy, sz); o3.updateMatrix(); return o3.matrix.clone(); };
  const yawOf = (dx: number, dz: number) => Math.atan2(dx, dz); // local +z along (dx, dz)

  // (x, z) inside a street's paved width (plus a little for the pole)
  const inStreet = (x: number, z: number, r: { p: number[]; w: number }) => {
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const ax = r.p[i], az = r.p[i + 1], ex = r.p[i + 2] - ax, ez = r.p[i + 3] - az, l2 = ex * ex + ez * ez || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2));
      if (Math.hypot(ax + ex * t - x, az + ez * t - z) < r.w / 2 + 0.5) return true;
    }
    return false;
  };
  // ---------- traffic lights: a mast arm on the near right corner of each approach, the heads over the lanes
  const poles: THREE.Matrix4[] = [], arms: THREE.Matrix4[] = [], heads: THREE.Matrix4[] = [];
  const lamps: { m: THREE.Matrix4; X: X; fx: number; fz: number; c: 0 | 1 | 2 }[] = [];
  for (const X of xs) {
    const seen: number[][] = [];
    for (const n of X.nodes) for (const ri of ends[n]) {
      const r = D.roads[ri]; if (r.k > 5) continue;
      if (r.o && ((r.a === n) as boolean)) continue; // a one-way leaving the junction has no approach
      const [dx, dz] = into(ri, n);
      if (seen.some(([sx, sz]) => sx * dx + sz * dz > 0.9)) continue; seen.push([dx, dz]);
      const rx = -dz, rz = dx; // the driver's right
      const cross = Math.max(6, ...ends[n].filter((q) => q !== ri).map((q) => D.roads[q].w / 2)) + 2.5;
      let px = NX(n) - dx * cross + rx * (r.w / 2 + 1.3), pz = NZ(n) - dz * cross + rz * (r.w / 2 + 1.3);
      // a street coming in on a slant can pass right over that corner: step the pole back off the corner (out to the
      // right, then back down the approach) until it clears every street at the junction (the sweep found masts in lanes)
      for (let k = 0; k < 6 && X.nodes.some((nn) => ends[nn].some((q) => q !== ri && D.roads[q].k <= 5 && inStreet(px, pz, D.roads[q]))); k++) { px += rx * 0.8 - dx * 1.2; pz += rz * 0.8 - dz * 1.2; }
      const reach = Math.max(3, r.w / 2 + 0.5), yaw = yawOf(-dx, -dz); // heads face the approaching drivers
      // a junction up on a bridge, or a corner under one: no mast there (it would stand on the ground through the deck)
      if (nodeDeck.has(n) || roofed(px, pz) || roofed(px - rx * reach, pz - rz * reach)) continue;
      poles.push(M4(px, 0, pz, 0)); C.addCircle(px, pz, 0.25);
      arms.push(M4(px - rx * reach / 2, 6.1, pz - rz * reach / 2, yawOf(rx, rz), 1, 1, reach));
      for (const at of [reach * 0.55, reach]) {
        const hx = px - rx * at, hz = pz - rz * at;
        heads.push(M4(hx, 5.25, hz, yaw));
        for (let c = 0; c < 3; c++) lamps.push({ m: M4(hx - dx * 0.2, 6.03 - c * 0.38, hz - dz * 0.2, yaw), X, fx: dx, fz: dz, c: c as 0 | 1 | 2 });
      }
      // a small one on the pole itself, at eye level for whoever is first in line
      heads.push(M4(px - dx * 0.05, 3.0, pz - dz * 0.05, yaw));
      for (let c = 0; c < 3; c++) lamps.push({ m: M4(px - dx * 0.25, 3.78 - c * 0.38, pz - dz * 0.25, yaw), X, fx: dx, fz: dz, c: c as 0 | 1 | 2 });
    }
  }
  const poleG = new THREE.CylinderGeometry(0.13, 0.17, 6.4, 8); poleG.translate(0, 3.2, 0);
  const armG = new THREE.CylinderGeometry(0.07, 0.07, 1, 6); armG.rotateX(Math.PI / 2);
  const headG = new THREE.BoxGeometry(0.42, 1.22, 0.3); headG.translate(0, 0.4, 0);
  const lampG = new THREE.CircleGeometry(0.14, 12); // faces local +z, toward the drivers
  inst(poleG, poleM, poles, true); inst(armG, poleM, arms); inst(headG, yellowM, heads, true);
  const lampM = new THREE.MeshBasicMaterial({ toneMapped: false });
  const lampIM = lamps.length ? new THREE.InstancedMesh(lampG, lampM, lamps.length) : null;
  const ON = [new THREE.Color(3, 0.25, 0.15), new THREE.Color(3, 2.1, 0.2), new THREE.Color(0.3, 3, 1.2)];
  const OFF = [new THREE.Color(0.22, 0.04, 0.03), new THREE.Color(0.22, 0.17, 0.03), new THREE.Color(0.03, 0.2, 0.08)];
  if (lampIM) { lamps.forEach((l, i) => { lampIM.setMatrixAt(i, l.m); lampIM.setColorAt(i, OFF[l.c]); }); lampIM.computeBoundingSphere(); root.add(lampIM); }

  // ---------- sign faces, drawn here
  const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; draw(g);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  const stopTex = canvasTex(128, 128, (g) => {
    const oct = (r: number) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i * Math.PI) / 4; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.closePath(); };
    oct(63); g.fillStyle = '#ffffff'; g.fill(); oct(57); g.fillStyle = '#c8202a'; g.fill();
    g.fillStyle = '#ffffff'; g.font = 'bold 38px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STOP', 64, 66);
  });
  const oneTex = canvasTex(256, 96, (g) => {
    g.fillStyle = '#111'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#fff'; g.fillRect(4, 4, 248, 88);
    g.fillStyle = '#111'; g.beginPath(); g.moveTo(14, 36); g.lineTo(190, 36); g.lineTo(190, 14); g.lineTo(244, 48); g.lineTo(190, 82); g.lineTo(190, 60); g.lineTo(14, 60); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.font = 'bold 22px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ONE WAY', 100, 49);
  });
  const limitTex = new Map<number, THREE.Texture>();
  const limitFor = (v: number) => limitTex.get(v) ?? limitTex.set(v, canvasTex(96, 128, (g) => {
    g.fillStyle = '#111'; g.fillRect(0, 0, 96, 128); g.fillStyle = '#fff'; g.fillRect(4, 4, 88, 120);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 17px Arial, sans-serif'; g.fillText('SPEED', 48, 22); g.fillText('LIMIT', 48, 42);
    g.font = 'bold 50px Arial, sans-serif'; g.fillText(String(v), 48, 90);
  })).get(v)!;
  // a two-sided plate: the face reads correctly from the front, the back is plain metal
  const plate = (w: number, h: number) => {
    const f = new THREE.PlaneGeometry(w, h), b = new THREE.PlaneGeometry(w, h); b.rotateY(Math.PI);
    const uvb = b.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uvb.count; i++) uvb.setXY(i, 0.01, 0.01);
    const g = new THREE.BufferGeometry();
    const merge = (name: string, n: number) => { const a = f.attributes[name].array as Float32Array, c = b.attributes[name].array as Float32Array; const o = new Float32Array(a.length + c.length); o.set(a); o.set(c, a.length); g.setAttribute(name, new THREE.BufferAttribute(o, n)); };
    merge('position', 3); merge('normal', 3); merge('uv', 2);
    const ia = f.index!.array, ib = b.index!.array, idx: number[] = [...ia]; for (const v of ib) idx.push(v + f.attributes.position.count); g.setIndex(idx);
    return g;
  };
  const signM = (t: THREE.Texture) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, metalness: 0.1, transparent: false, alphaTest: 0.5 });
  const postG = new THREE.CylinderGeometry(0.045, 0.045, 2.6, 6); postG.translate(0, 1.3, 0);
  const posts: THREE.Matrix4[] = [];
  // a sign on a post at the right curb of a road piece, near one end, facing (fx, fz)
  const stops: THREE.Matrix4[] = [], ones: THREE.Matrix4[] = [], limits = new Map<number, THREE.Matrix4[]>();
  const taken: number[][] = [];
  // each sign post is soft: a ride knocks it flat (main.ts). Its pieces are listed by array and index until the meshes exist
  const softs: { soft: Soft; refs: [unknown[], number][] }[] = [];
  let sp: (typeof softs)[number] | null = null;
  const spot = (x: number, z: number) => {
    if (roofed(x, z)) return false; if (taken.some(([a, b]) => Math.hypot(a - x, b - z) < 2)) return false; taken.push([x, z]);
    const soft: Soft = { x, z, parts: [] }; C.addCircle(x, z, 0.12).soft = soft; sp = { soft, refs: [] }; softs.push(sp); return true;
  };
  const put = <T,>(arr: T[], m: T) => { sp!.refs.push([arr, arr.length]); arr.push(m); };
  D.roads.forEach((r, ri) => {
    if (r.k > 5) return;
    for (const end of ['a', 'b'] as const) {
      const key = end === 'a' ? (r as { sa?: number }).sa : (r as { sb?: number }).sb; if (!key) continue;
      const n = end === 'a' ? r.a : r.b, [dx, dz] = into(ri, n), rx = -dz, rz = dx;
      const cross = Math.max(5, ...ends[n].filter((q) => q !== ri).map((q) => D.roads[q].w / 2)) + 1.5;
      const x = NX(n) - dx * cross + rx * (r.w / 2 + 1), z = NZ(n) - dz * cross + rz * (r.w / 2 + 1);
      if (!spot(x, z)) continue;
      put(posts, M4(x, 0, z, 0)); put(stops, M4(x, 2.35, z, yawOf(-dx, -dz)));
    }
    const L = len(ri);
    if (r.o && L > 35 && r.k <= 4) {
      // at the start of a one-way, on the right, its face toward the cross street, the arrow pointing the way to go
      const p = r.p, l0 = Math.hypot(p[2] - p[0], p[3] - p[1]) || 1, dx = (p[2] - p[0]) / l0, dz = (p[3] - p[1]) / l0, rx = -dz, rz = dx;
      const x = p[0] + dx * 7 + rx * (r.w / 2 + 1), z = p[1] + dz * 7 + rz * (r.w / 2 + 1);
      if (spot(x, z)) { put(posts, M4(x, 0, z, 0)); put(ones, M4(x, 2.45, z, Math.atan2(-dz, dx))); } // its face to the right, the arrow pointing the way to go
    }
    const v = (r as { v?: number }).v;
    if (v && L > 140 && r.k <= 3) {
      for (const fwd of r.o ? [true] : [true, false]) {
        const p = r.p, m = p.length;
        const [x0, z0, x1, z1] = fwd ? [p[0], p[1], p[2], p[3]] : [p[m - 2], p[m - 1], p[m - 4], p[m - 3]];
        const l0 = Math.hypot(x1 - x0, z1 - z0) || 1, dx = (x1 - x0) / l0, dz = (z1 - z0) / l0, rx = -dz, rz = dx;
        const x = x0 + dx * 18 + rx * (r.w / 2 + 1), z = z0 + dz * 18 + rz * (r.w / 2 + 1);
        if (spot(x, z)) { put(posts, M4(x, 0, z, 0)); put(limits.get(v) ?? limits.set(v, []).get(v)!, M4(x, 2.2, z, yawOf(-dx, -dz))); }
      }
    }
  });

  // every drivable road piece, bucketed on a 50 m grid, to keep the name posts off the pavement
  const segG = new Map<number, number[]>(), sk = (i: number, j: number) => i * 100003 + j;
  D.roads.forEach((r) => {
    if (r.k > 5) return;
    for (let k = 0; k + 3 < r.p.length; k += 2) {
      const x0 = Math.min(r.p[k], r.p[k + 2]) - r.w, x1 = Math.max(r.p[k], r.p[k + 2]) + r.w, z0 = Math.min(r.p[k + 1], r.p[k + 3]) - r.w, z1 = Math.max(r.p[k + 1], r.p[k + 3]) + r.w;
      for (let i = Math.floor(x0 / 50); i <= Math.floor(x1 / 50); i++) for (let j = Math.floor(z0 / 50); j <= Math.floor(z1 / 50); j++) {
        const a = segG.get(sk(i, j)) ?? segG.set(sk(i, j), []).get(sk(i, j))!; a.push(r.p[k], r.p[k + 1], r.p[k + 2], r.p[k + 3], r.w / 2 + 1);
      }
    }
  });
  const onRoad = (x: number, z: number) => {
    const a = segG.get(sk(Math.floor(x / 50), Math.floor(z / 50))); if (!a) return false;
    for (let k = 0; k < a.length; k += 5) {
      const ax = a[k], az = a[k + 1], dx = a[k + 2] - ax, dz = a[k + 3] - az, l = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l));
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < a[k + 4]) return true;
    }
    return false;
  };
  let bladeM: THREE.MeshStandardMaterial | null = null;
  // ---------- street-name blades: green, white letters, two on a post at a corner where two named streets meet
  const names: string[] = [], nameIx = new Map<string, number>();
  const blades: { m: THREE.Matrix4; i: number }[] = [];
  for (let n = 0; n < N; n++) {
    if (ends[n].length < 3) continue;
    const named = ends[n].filter((ri) => D.roads[ri].n && D.roads[ri].k <= 4).sort((a, b) => D.roads[a].k - D.roads[b].k);
    if (named.length < 2) continue;
    const A = named[0], [ax, az] = into(A, n);
    // the other street has to really cross: a street that changes its name at the junction (N 2nd St into S 2nd St, or
    // Airways where the honorary 8Ball Blvd stretch starts) runs straight on, and its "corner" lands in the middle of the road
    const Bn = named.find((ri) => { if (short(D.roads[ri].n!) === short(D.roads[A].n!)) return false; const [bx, bz] = into(ri, n); return Math.abs(ax * bx + az * bz) < 0.8; });
    if (Bn === undefined) continue;
    const ra = D.roads[A], rb = D.roads[Bn];
    const [bx, bz] = into(Bn, n);
    // the corner between the two streets: back along each from the middle, out on the sidewalk. Try the four corners and
    // take the first one that's off every road piece nearby (a divided road's other half, a slip lane), a little further
    // out if the corner is tight, or no sign at all
    let x = NaN, z = NaN;
    for (const m of [2.2, 4]) for (const [sa, sb] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      if (!Number.isNaN(x)) break;
      const cx = NX(n) - sa * ax * (rb.w / 2 + m) - sb * bx * (ra.w / 2 + m), cz = NZ(n) - sa * az * (rb.w / 2 + m) - sb * bz * (ra.w / 2 + m);
      if (!onRoad(cx, cz)) { x = cx; z = cz; }
    }
    if (Number.isNaN(x)) continue;
    if (Math.hypot(x - NX(n), z - NZ(n)) > 40) continue; // before spot(), which adds the post's collider
    if (!spot(x, z)) continue;
    put(posts, M4(x, 0, z, 0, 1, 1.18, 1)); // the post stops under the blades, so it never cuts across the names
    for (const [ri, y, dx, dz] of [[A, 3.22, ax, az], [Bn, 3.51, bx, bz]] as [number, number, number, number][]) {
      const nm = short(D.roads[ri].n!); let ix = nameIx.get(nm); if (ix === undefined) { ix = names.length; names.push(nm); nameIx.set(nm, ix); }
      put(blades, { m: M4(x, y, z, yawOf(-dz, dx)), i: ix }); // the blade runs along its street
    }
  }
  const meshOf = new Map<unknown[], THREE.InstancedMesh>();
  const keep = (arr: unknown[], im: THREE.InstancedMesh | null) => { if (im) meshOf.set(arr, im); };
  keep(posts, inst(postG, poleM, posts));
  keep(stops, inst(plate(0.76, 0.76), signM(stopTex), stops));
  keep(ones, inst(plate(1.1, 0.4), signM(oneTex), ones));
  for (const [v, ms] of limits) keep(ms, inst(plate(0.6, 0.8), signM(limitFor(v)), ms));
  if (blades.length) {
    // one atlas of every street name, 8 across; each blade picks its cell through a per-instance offset. Phones get it at
    // half size (a quarter of the memory; the full one is 2048 x 4096)
    const k = lowSpec ? 0.5 : 1, COLS = 8, CW = 256 * k, CHh = 36 * k, rows = Math.ceil(names.length / COLS);
    const H = Math.min(4096 * k, THREE.MathUtils.ceilPowerOfTwo(rows * CHh));
    const atlas = canvasTex(COLS * CW, H, (g) => {
      g.fillStyle = '#1f6b3a'; g.fillRect(0, 0, COLS * CW, H); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      names.forEach((nm, i) => {
        const x = (i % COLS) * CW, y = Math.floor(i / COLS) * CHh;
        g.strokeStyle = '#ffffff'; g.lineWidth = 2 * k; g.strokeRect(x + 3 * k, y + 3 * k, CW - 6 * k, CHh - 6 * k);
        let fs = 24 * k; g.font = `bold ${fs}px Arial, sans-serif`; while (g.measureText(nm).width > CW - 18 * k && fs > 12 * k) g.font = `bold ${--fs}px Arial, sans-serif`;
        g.fillText(nm, x + CW / 2, y + CHh / 2 + k);
      });
    });
    // a thin blade with the name on both faces (each reads the right way round from its own side); the edges are plain green
    const g = new THREE.BoxGeometry(1.9, 0.27, 0.025);
    const uvs = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < 16; i++) uvs.setXY(i, 0.006, 0.5);
    const off = new Float32Array(blades.length * 2);
    blades.forEach((b, k) => { off[k * 2] = (b.i % COLS) / COLS; off[k * 2 + 1] = 1 - (Math.floor(b.i / COLS) + 1) * CHh / H; });
    g.setAttribute('uvOff', new THREE.InstancedBufferAttribute(off, 2));
    const m = new THREE.MeshStandardMaterial({ map: atlas, emissive: '#ffffff', emissiveMap: atlas, emissiveIntensity: 0.06, roughness: 0.5 });
    bladeM = m;
    const su = 1 / COLS, sv = CHh / H;
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 uvOff;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vMapUv * vec2(${su.toFixed(6)}, ${sv.toFixed(6)}) + uvOff;\nvEmissiveMapUv = vMapUv;`);
    };
    m.customProgramCacheKey = () => 'blade-atlas';
    keep(blades, inst(g, m, blades.map((b) => b.m)));
  }
  for (const q of softs) for (const [arr, i] of q.refs) { const im = meshOf.get(arr); if (im) q.soft.parts.push([im, i]); }

  // ---------- run the lights
  let lastKey = '';
  return {
    root,
    light(node, fx, fz) { const X = xOf.get(node); return X ? lightFor(X, fx, fz) : null; },
    stopAt(ri, end) { const r = D.roads[ri] as { sa?: number; sb?: number }; return !!(end === 'a' ? r.sa : r.sb); },
    setNight(night) { if (bladeM) bladeM.emissiveIntensity = 0.06 + night * 0.5; },
    update(dt) {
      clock += dt;
      if (!lampIM) return;
      const key = String(Math.floor(clock * 2)); if (key === lastKey) return; lastKey = key;
      lamps.forEach((l, i) => { const s = lightFor(l.X, l.fx, l.fz), on = (s === 'r' && l.c === 0) || (s === 'y' && l.c === 1) || (s === 'g' && l.c === 2); lampIM.setColorAt(i, on ? ON[l.c] : OFF[l.c]); });
      lampIM.instanceColor!.needsUpdate = true;
    },
  };
}
