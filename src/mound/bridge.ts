// The Hernando DeSoto Bridge: I-40 over the Mississippi, between the Pyramid and the convention center, from Jack's
// photos (30 Nov 2026). Modeled and painted in our own style; no photo pixels are used.
//
//  the line: on at Bass Pro Drive, climbing west over the harbor and Mud Island between Harbor Town and the park,
//    out over the river; the two 275 m arch spans begin a little off Mud Island's bank and meet on the middle pier
//  the arches: the "M". Two pale steel through-trusses on each side of the deck, a deep truss at the piers thinning to
//    the crown, Warren webs, ladder beams and X bracing overhead, a hanger cable down to the deck edge at every panel
//  the deck: six lanes and a median barrier, concrete parapets, the green steel girders under it, street lights;
//    the approach piers in pairs, the big block pier on the Tennessee side, the twin round piers with their wall in the
//    water under the middle and the west end
//  the far end: Arkansas isn't built yet. The welcome sign on the middle pier says so, and at the end of the arches the
//    road stops at barricades, a concrete barrier, cones and flashers, a big ROAD CLOSED sign, the deck running out to
//    bare rebar and a crane
//  the Mighty Lights: bulbs along both chords of every truss and strings down every hanger, slowly changing color
//    at night (gold, rose, purple, blue, green)
//
// Driving: the deck is a deck (terrain.ts) so cars and Mane ride on it; bridgeKeep holds them between the parapets,
// off the median and short of the barricades, and bridgeOpen lets the bridge reach past the map's west edge.
import * as THREE from 'three';
import { G, col, canvas, tex, type P2 } from './orangemound';
import { addDeck, groundY } from './terrain';

// the line: from the ramp's foot west toward the arches. s runs along it (meters), u across (u > 0 is the north side,
// where the westbound lanes are)
const A: P2 = [-4782, -2651];
const DL = Math.hypot(-1023, 142), DX = -1023 / DL, DZ = 142 / DL, QX = -DZ, QZ = DX;
const PW = (s: number, u: number): P2 => [A[0] + DX * s + QX * u, A[1] + DZ * s + QZ * u];
const toSU = (x: number, z: number): P2 => { const dx = x - A[0], dz = z - A[1]; return [dx * DX + dz * DZ, dx * QX + dz * QZ]; };

const WATER = -18.6, BED = -24, YD = WATER + 33; // the river's top, its bed, and the deck over the channel
const SE = 680, SC = 955, SW = 1230; // the Tennessee pier, the middle pier, the west pier
const STOP = 1500, END = 1565; // the barricades, and where the deck runs out
const HW = 13.5, PAR = 12.6, TRUSS = 14.6, KEEP = 11.6, MED = 1.5; // deck edge, parapet face, truss planes, how far a car may go, median
const RISE = 60; // the lower chord's rise over the deck at the crown

let g0 = -11.7;
const deckY = (s: number) => {
  if (s <= 0) return g0;
  if (s < SE) { const t = s / SE; return g0 + (YD - g0) * t * t * (3 - 2 * t); }
  if (s < SW) { const t = (s - SC) / (SW - SC); return YD + 1.2 * (1 - t * t); }
  return YD;
};

// ---------- driving: where the bridge is, and keeping things on it
export function bridgeOpen(x: number, z: number) { const [s, u] = toSU(x, z); return s > -5 && s < END + 5 && Math.abs(u) < HW + 3; }
/** hold something that is up on the deck (lift = how far its stand is over the ground under it) between the parapets,
 *  off the median and short of the barricades. Returns true when it hit one. */
export function bridgeKeep(p: { x: number; z: number }, lift: number, prev: { x: number; z: number }) {
  const [s, u] = toSU(p.x, p.z);
  if (s < 60 || s > END + 5 || Math.abs(u) > HW + 3 || lift < 2.5) return false;
  let ns = s, nu = u, hit = false;
  if (Math.abs(nu) > KEEP) { nu = Math.sign(nu) * KEEP; hit = true; }
  if (s > 120 && Math.abs(nu) < MED) { const pu = toSU(prev.x, prev.z)[1]; nu = (Math.sign(pu) || 1) * MED; hit = true; }
  if (ns > STOP - 2.5) { ns = STOP - 2.5; hit = true; }
  if (hit) { const [x, z] = PW(ns, nu); p.x = x; p.z = z; }
  return hit;
}

export interface Bridge { root: THREE.Group; setNight(n: number): void; tick(): void }

export function buildBridge(lowSpec: boolean): Bridge {
  const root = new THREE.Group(); root.name = 'hernando-desoto'; root.userData.abs = true;
  const shadow = !lowSpec;
  g0 = groundY(...A);
  // the deck, for the cars: a point every 10 m along the middle
  { const p: number[] = [], ys: number[] = []; for (let s = 0; s <= END; s += 10) { p.push(...PW(s, 0)); ys.push(deckY(s)); } addDeck(p, ys, HW); }
  const V = (s: number, u: number, y: number) => { const [x, z] = PW(s, u); return [x, y, z]; };
  const night: [THREE.MeshStandardMaterial, number][] = [];
  const lit = (o: THREE.MeshStandardMaterialParameters, k = 1) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.8, emissive: '#ffffff', emissiveIntensity: 0, ...o }); night.push([m, k]); return m; };

  // ---------- members: boxes from point to point, one instanced mesh per color
  type Beam = [number[], number[], number, number];
  const beams: Record<string, Beam[]> = { arch: [], green: [], cable: [] };
  const beam = (kind: string, a: number[], b: number[], w: number, h = w) => beams[kind].push([a, b, w, h]);
  const flush = (kind: string, m: THREE.Material, cast: boolean) => {
    const list = beams[kind]; if (!list.length) return;
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), m, list.length);
    const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), z = new THREE.Vector3(0, 0, 1), dir = new THREE.Vector3();
    list.forEach(([a, b, w, h], i) => {
      dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = dir.length(); dir.normalize();
      q.setFromUnitVectors(z, dir); pos.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); sc.set(w, h, len);
      mx.compose(pos, q, sc); im.setMatrixAt(i, mx);
    });
    im.castShadow = cast; im.receiveShadow = true; im.userData.abs = true; root.add(im);
  };

  // ---------- the arches: two spans, a truss on each side of the deck
  const bulbs: number[][] = [], hangers: [number, number, number, number][] = []; // bulbs: x,y,z; hangers: s,u,y0,y1
  const N = 24;
  for (const [s0, s1] of [[SE, SC], [SC, SW]]) {
    const L = s1 - s0, sm = (s0 + s1) / 2;
    const pts = [...Array(N + 1)].map((_, i) => {
      const s = s0 + (L * i) / N, t = (s - sm) / (L / 2), yl = deckY(s) + RISE * (1 - t * t), depth = 7 + 9 * t * t;
      return { s, yl, yu: yl + depth };
    });
    for (const side of [-1, 1]) {
      const u = side * TRUSS;
      for (let i = 0; i <= N; i++) {
        const p = pts[i], lo = V(p.s, u, p.yl), up = V(p.s, u, p.yu);
        beam('arch', lo, up, 0.7, 0.9); // the vertical
        if (i < N) {
          const n = pts[i + 1], lo2 = V(n.s, u, n.yl), up2 = V(n.s, u, n.yu);
          beam('arch', lo, lo2, 1.3, 1.8); beam('arch', up, up2, 1.3, 1.8); // the chords
          beam('arch', i < N / 2 ? lo : up, i < N / 2 ? up2 : lo2, 0.6, 0.8); // the web, Warren, mirrored at the crown
          // bulbs every third of a panel along both chords, on the outer face
          for (let k = 0; k < 3; k++) { const f = k / 3; bulbs.push([...V(p.s + (n.s - p.s) * f, u + side * 0.9, p.yu + (n.yu - p.yu) * f + 0.9)]); bulbs.push([...V(p.s + (n.s - p.s) * f, u + side * 0.9, p.yl + (n.yl - p.yl) * f - 0.6)]); }
        }
        // hangers: one at every panel point and one between, from the lower chord to the deck's edge
        for (const [hs, hy] of i < N ? [[p.s, p.yl], [(p.s + pts[i + 1].s) / 2, (p.yl + pts[i + 1].yl) / 2]] : [[p.s, p.yl]]) {
          const y0 = deckY(hs) + 0.4; if (hy - y0 > 2.5) hangers.push([hs, u, y0, hy]);
        }
      }
    }
    // overhead: a ladder beam across at every panel, X bracing between, on the top chords; on the bottom chords too
    // where they are high enough over the road
    for (let i = 0; i <= N; i++) {
      const p = pts[i];
      beam('arch', V(p.s, -TRUSS, p.yu), V(p.s, TRUSS, p.yu), 0.7, 0.9);
      const low = p.yl - deckY(p.s) > 7.5;
      if (low) beam('arch', V(p.s, -TRUSS, p.yl), V(p.s, TRUSS, p.yl), 0.6, 0.8);
      if (i < N) {
        const n = pts[i + 1];
        beam('arch', V(p.s, -TRUSS, p.yu), V(n.s, TRUSS, n.yu), 0.4); beam('arch', V(p.s, TRUSS, p.yu), V(n.s, -TRUSS, n.yu), 0.4);
        if (low && n.yl - deckY(n.s) > 7.5) { beam('arch', V(p.s, -TRUSS, p.yl), V(n.s, TRUSS, n.yl), 0.35); beam('arch', V(p.s, TRUSS, p.yl), V(n.s, -TRUSS, n.yl), 0.35); }
        // the K under the top ladder: a little V that reads from the road
        beam('arch', V((p.s + n.s) / 2, 0, (p.yu + n.yu) / 2 - 1.4), V(p.s, -TRUSS * 0.5, p.yu), 0.3); beam('arch', V((p.s + n.s) / 2, 0, (p.yu + n.yu) / 2 - 1.4), V(p.s, TRUSS * 0.5, p.yu), 0.3);
      }
      // the ladder beams carry bulbs too, across the top
      for (const f of [-0.5, 0, 0.5]) bulbs.push([...V(p.s, TRUSS * f, p.yu + 0.8)]);
    }
  }
  for (const [s, u, y0, y1] of hangers) beam('cable', V(s, u, y0), V(s, u, y1), 0.14);

  // ---------- the deck: concrete road on green steel girders, parapets, a median barrier, retaining walls at the ramp
  {
    const [rc, rg] = canvas(512, 256);
    rg.fillStyle = '#82817d'; rg.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 2600; i++) { rg.fillStyle = `rgba(${Math.random() < 0.5 ? '40,40,40' : '200,200,196'},${(Math.random() * 0.12).toFixed(3)})`; rg.fillRect(Math.random() * 512, Math.random() * 256, 2, 2); }
    const U = (u: number) => ((u + HW) / (2 * HW)) * 512;
    rg.fillStyle = 'rgba(60,58,54,0.12)'; for (const u of [-10.2, -6.6, -3, 3, 6.6, 10.2]) rg.fillRect(U(u) - 12, 0, 24, 256); // the wheel tracks
    rg.fillStyle = '#f2f0e8'; for (const u of [-8.4, -4.8, 4.8, 8.4]) rg.fillRect(U(u) - 2, 0, 5, 64); // dashed lane lines, 3 m in 12
    for (const u of [-12.0, 12.0]) rg.fillRect(U(u) - 3, 0, 6, 256); // the white edge lines
    rg.fillStyle = '#e8c23a'; for (const u of [-1.2, 1.2]) rg.fillRect(U(u) - 3, 0, 6, 256); // the yellow lines by the median
    rg.fillStyle = 'rgba(20,20,20,0.5)'; for (let v = 0; v < 256; v += 64) rg.fillRect(0, v, 512, 2); // the expansion joints' tar
    const roadM = new THREE.MeshStandardMaterial({ map: tex(rc, true), roughness: 0.92 });
    const R = new G(), Cn = new G(), Gr = new G();
    const conc = col('#b8b4ac'), green = col('#5e8a72'), dkGreen = col('#3e6452');
    for (let s = 0; s < END; s += 10) {
      const s2 = Math.min(END, s + 10), y = deckY(s), y2 = deckY(s2);
      R.quad(V(s, -HW, y), V(s2, -HW, y2), V(s2, HW, y2), V(s, HW, y), [0, s / 12], [0, s2 / 12], [1, s2 / 12], [1, s / 12], [0, 1, 0]);
      for (const sd of [-1, 1]) {
        // the parapet: a concrete wall a meter high, inside face, top, outer face down past the slab
        Cn.quad(V(s, sd * PAR, y), V(s2, sd * PAR, y2), V(s2, sd * PAR, y2 + 1.1), V(s, sd * PAR, y + 1.1), [0, 0], [1, 0], [1, 1], [0, 1], [...dirN(-sd), 0].length ? [QX * -sd, 0, QZ * -sd] : [0, 0, 0], conc);
        Cn.quad(V(s, sd * PAR, y + 1.1), V(s2, sd * PAR, y2 + 1.1), V(s2, sd * HW, y2 + 1.1), V(s, sd * HW, y + 1.1), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], conc);
        Cn.quad(V(s, sd * HW, y + 1.1), V(s2, sd * HW, y2 + 1.1), V(s2, sd * HW, y2 - 1.4), V(s, sd * HW, y - 1.4), [0, 0], [1, 0], [1, 1], [0, 1], [QX * sd, 0, QZ * sd], conc);
        // the green girders under the slab
        Gr.quad(V(s, sd * (HW - 0.6), y - 1.4), V(s2, sd * (HW - 0.6), y2 - 1.4), V(s2, sd * (HW - 0.6), y2 - 4.0), V(s, sd * (HW - 0.6), y - 4.0), [0, 0], [1, 0], [1, 1], [0, 1], [QX * sd, 0, QZ * sd], green);
        // where the deck is low over the ground (the ramp's foot), its sides go all the way down as a retaining wall
        const gy = groundY(...PW(s, sd * HW)), gy2 = groundY(...PW(s2, sd * HW));
        if (y - gy < 6 || y2 - gy2 < 6) Cn.quad(V(s, sd * HW, y - 1.4), V(s2, sd * HW, y2 - 1.4), V(s2, sd * HW, Math.min(gy2, y2 - 1.4)), V(s, sd * HW, Math.min(gy, y - 1.4)), [0, 0], [1, 0], [1, 1], [0, 1], [QX * sd, 0, QZ * sd], conc);
      }
      Gr.quad(V(s, -HW + 0.6, y - 4.0), V(s2, -HW + 0.6, y2 - 4.0), V(s2, HW - 0.6, y2 - 4.0), V(s, HW - 0.6, y - 4.0), [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], dkGreen);
      // the median barrier out on the elevated part
      if (s >= 120 && s < STOP + 20) {
        for (const sd of [-1, 1]) Cn.quad(V(s, sd * 0.5, y), V(s2, sd * 0.5, y2), V(s2, sd * 0.25, y2 + 0.9), V(s, sd * 0.25, y + 0.9), [0, 0], [1, 0], [1, 1], [0, 1], [QX * sd, 0.5, QZ * sd], conc);
        Cn.quad(V(s, -0.25, y + 0.9), V(s2, -0.25, y2 + 0.9), V(s2, 0.25, y2 + 0.9), V(s, 0.25, y + 0.9), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], conc);
      }
      // the floor beams across under the deck every 10 m
      beam('green', V(s, -HW + 0.6, y - 3.2), V(s, HW - 0.6, y - 3.2), 0.6, 1.6);
    }
    root.add(R.build(roadM), Cn.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), shadow), Gr.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide }), shadow));
  }

  // ---------- the piers
  {
    const P = new G(), conc = col('#a8a49a'), dark = col('#8e8a80');
    const box = (s: number, u: number, y0: number, y1: number, ws: number, wu: number, k = conc) => {
      const c = [PW(s - ws / 2, u - wu / 2), PW(s + ws / 2, u - wu / 2), PW(s + ws / 2, u + wu / 2), PW(s - ws / 2, u + wu / 2)];
      const ns: P2[] = [[-QX, -QZ], [DX, DZ], [QX, QZ], [-DX, -DZ]];
      // walls: -u side, +s side, +u side, -s side
      const order: [number, number, P2][] = [[0, 1, ns[0]], [1, 2, ns[1]], [2, 3, ns[2]], [3, 0, ns[3]]];
      for (const [a, b, n] of order) P.wall(c[a], c[b], y0, y1, n, 0, 1, 0, 1, k);
      P.quad([c[0][0], y1, c[0][1]], [c[1][0], y1, c[1][1]], [c[2][0], y1, c[2][1]], [c[3][0], y1, c[3][1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], k);
    };
    const foot = (s: number, u: number) => { const g = groundY(...PW(s, u)); return g <= WATER + 0.5 ? BED : g - 0.5; };
    // the approach piers in pairs, a cap across under the girders
    const approach = (s: number) => {
      const y = deckY(s); if (y - groundY(...PW(s, 0)) < 6) return;
      for (const u of [-8, 8]) box(s, u, foot(s, u), y - 4.6, 2.6, 2.6);
      box(s, 0, y - 5.8, y - 4.0, 2.8, 2 * HW - 2, dark);
    };
    for (let s = 60; s < SE - 30; s += 55) approach(s);
    for (let s = SW + 60; s <= END - 20; s += 60) approach(s);
    // the Tennessee pier: a big block in the water
    box(SE, 0, BED, deckY(SE) - 4.0, 10, 2 * HW + 4);
    box(SE, 0, WATER - 1, WATER + 2.2, 13, 2 * HW + 8, dark);
    // the middle and west piers: two round columns on a wall in the water, a cap on top
    for (const s of [SC, SW]) {
      const y = deckY(s);
      for (const u of [-11, 11]) { const [x, z] = PW(s, u); P.cyl(x, BED, z, 3.4, 3.2, y - 4.0 - BED, 16, conc); }
      box(s, 0, BED, WATER + 9, 4.5, 22, dark);
      box(s, 0, y - 6, y - 4.0, 8, 2 * HW + 4, conc);
    }
    root.add(P.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), shadow));
  }

  // ---------- street lights on the parapets, a pair every 60 m, staggered
  const lampHeads: number[][] = [];
  {
    const Pl = new G(), pole = col('#9aa0a4');
    for (let s = 40; s < STOP; s += 60) for (const sd of [-1, 1]) {
      const ss = s + (sd > 0 ? 30 : 0), y = deckY(ss), [x, z] = PW(ss, sd * 13.0);
      Pl.cyl(x, y + 1.1, z, 0.16, 0.11, 11, 6, pole);
      const [hx, hz] = PW(ss, sd * 10.4); beam('green', [x, y + 12, z], [hx, y + 12.3, hz], 0.18);
      lampHeads.push([hx, y + 12.1, hz]);
    }
    root.add(Pl.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.5 }), shadow));
    const hm = lit({ color: '#dcd6c4', emissive: '#ffc070' }, 3);
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.3, 0.6), hm, lampHeads.length), mx = new THREE.Matrix4();
    lampHeads.forEach((h, i) => { mx.makeTranslation(h[0], h[1], h[2]); im.setMatrixAt(i, mx); }); im.userData.abs = true; root.add(im);
  }

  // ---------- signs: the green Mississippi River sign before the arches, the welcome sign on the middle pier
  const signPlane = (t: THREE.Texture, s: number, u: number, y: number, w: number, h: number, facing: number, glow = 0.6) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit({ map: t, emissiveMap: t, side: THREE.DoubleSide }, glow));
    const [x, z] = PW(s, u); m.position.set(x, y, z); m.rotation.y = Math.atan2(DX * facing, DZ * facing); m.userData.abs = true; root.add(m); return m;
  };
  {
    const [c, g] = canvas(512, 256); g.fillStyle = '#1f6a3a'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#f2f2ee'; g.lineWidth = 8; g.strokeRect(10, 10, 492, 236);
    g.fillStyle = '#f2f2ee'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 74px "Arial Narrow", Arial, sans-serif'; g.fillText('Mississippi', 256, 92, 470); g.fillText('River', 256, 176, 470);
    // the gantry over the westbound lanes, just before the arches
    const s = SE - 45, y = deckY(s);
    for (const u of [1.0, 13.0]) beam('green', V(s, u, y + 1.1), V(s, u, y + 8.4), 0.45);
    beam('green', V(s, 0.6, y + 8.4), V(s, 13.4, y + 8.4), 0.55, 0.9);
    signPlane(tex(c), s - 0.4, 7.2, y + 6.6, 7, 3.5, -1, 0.5);
    // and the eastbound side gets one too, coming home
    for (const u of [-1.0, -13.0]) beam('green', V(SW + 45, u, deckY(SW + 45) + 1.1), V(SW + 45, u, deckY(SW + 45) + 8.4), 0.45);
    beam('green', V(SW + 45, -0.6, deckY(SW + 45) + 8.4), V(SW + 45, -13.4, deckY(SW + 45) + 8.4), 0.55, 0.9);
    signPlane(tex(c), SW + 45.4, -7.2, deckY(SW + 45) + 6.6, 7, 3.5, 1, 0.5);
  }
  {
    // the welcome sign's frame and colors, with the news on it
    const [c, g] = canvas(1024, 512);
    g.fillStyle = '#1d6ea8'; g.fillRect(0, 0, 1024, 512);
    g.fillStyle = '#f4f0d8'; g.fillRect(24, 96, 976, 300);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 54px Georgia, "Times New Roman", serif'; g.fillText('WELCOME TO', 512, 52);
    g.fillStyle = '#1a1a1a'; g.font = 'italic 700 150px Georgia, "Times New Roman", serif'; g.fillText('Arkansas', 512, 210, 940);
    g.font = '700 54px Georgia, "Times New Roman", serif'; g.fillStyle = '#7a2a1a'; g.fillText('IS UNDER CONSTRUCTION', 512, 340, 940);
    g.fillStyle = '#ffffff'; g.font = '700 50px Georgia, "Times New Roman", serif'; g.fillText('PLEASE TURN AROUND', 512, 452);
    const y = deckY(SC);
    // hung on the middle pier's truss, over the westbound lanes, facing the drivers coming from Memphis
    beam('arch', V(SC - 0.6, 1.2, y + 9.4), V(SC - 0.6, 13.6, y + 9.4), 0.5, 0.7);
    for (const u of [3, 11]) beam('arch', V(SC - 0.6, u, y + 9.4), V(SC - 0.6, u, y + 13), 0.3);
    signPlane(tex(c), SC - 1.0, 7.4, y + 6.6, 11, 5.5, -1, 0.7);
  }

  // ---------- the end of the road: barricades, a concrete barrier, cones, flashers, the big sign, the deck running out
  const flashers: THREE.Mesh[] = [];
  {
    const y = deckY(STOP), P = new G();
    // a row of concrete barriers right across, both sides of the median
    for (let u = -12.2; u <= 12.2; u += 3.0) { if (Math.abs(u) < 0.8) continue; const [x, z] = PW(STOP + 1.5, u); P.box({ ox: x, oz: z, ux: QX, uz: QZ, nx: DX, nz: DZ }, 0, 0, y, 2.9, 0.9, 0.6, col('#d0ccc2')); }
    // orange and white barricades in front, with an amber flasher on each
    const [bc, bg] = canvas(256, 64); for (let k = -2; k < 10; k++) { bg.fillStyle = k % 2 ? '#f6f4ee' : '#f2701c'; bg.beginPath(); bg.moveTo(k * 32, 64); bg.lineTo(k * 32 + 32, 64); bg.lineTo(k * 32 + 64, 0); bg.lineTo(k * 32 + 32, 0); bg.fill(); }
    const barM = new THREE.MeshStandardMaterial({ map: tex(bc, true), roughness: 0.6, side: THREE.DoubleSide });
    const flashM = lit({ color: '#ffb020', emissive: '#ffb020' }, 3);
    for (const u0 of [-9.5, -4.5, 4.5, 9.5]) {
      for (const yy of [0.7, 1.35]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.4), barM); const [x, z] = PW(STOP - 1.2, u0); m.position.set(x, y + yy, z); m.rotation.y = Math.atan2(DX, DZ); m.userData.abs = true; root.add(m); }
      for (const du of [-1.9, 1.9]) { const [x, z] = PW(STOP - 1.2, u0 + du); P.cyl(x, y, z, 0.07, 0.07, 1.6, 4, col('#e8e4dc')); }
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), flashM); const [x, z] = PW(STOP - 1.2, u0 - 1.9); f.position.set(x, y + 1.85, z); f.userData.abs = true; root.add(f); flashers.push(f);
    }
    // cones, tapering the lanes in over the last stretch
    const coneM = new THREE.MeshStandardMaterial({ color: '#f26a18', roughness: 0.6 });
    const cg = new THREE.ConeGeometry(0.28, 0.8, 10); cg.translate(0, 0.4, 0);
    const cones: P2[] = [];
    for (const sd of [-1, 1]) for (let k = 0; k < 14; k++) cones.push([STOP - 8 - k * 6, sd * (1.8 + k * 0.7)]);
    const ci = new THREE.InstancedMesh(cg, coneM, cones.length), mx = new THREE.Matrix4();
    cones.forEach(([s, u], i) => { const [x, z] = PW(s, u); mx.makeTranslation(x, deckY(s), z); ci.setMatrixAt(i, mx); }); ci.userData.abs = true; root.add(ci);
    // the big sign on its posts behind the barrier
    const [c, g] = canvas(1024, 512);
    g.fillStyle = '#f2701c'; g.fillRect(0, 0, 1024, 512); g.strokeStyle = '#141414'; g.lineWidth = 16; g.strokeRect(14, 14, 996, 484);
    g.fillStyle = '#141414'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 96px Arial, Helvetica, sans-serif'; g.fillText('ROAD CLOSED', 512, 104, 940);
    g.font = '900 84px Arial, Helvetica, sans-serif'; g.fillText('ARKANSAS IS', 512, 250, 940); g.fillText('UNDER CONSTRUCTION', 512, 352, 960);
    g.font = '700 44px Arial, Helvetica, sans-serif'; g.fillText('TURN AROUND · BACK TO MEMPHYS', 512, 450, 940);
    for (const u of [-6, 6]) { const [x, z] = PW(STOP + 4, u); P.cyl(x, y, z, 0.18, 0.18, 9.5, 6, col('#6a6c70')); }
    signPlane(tex(c), STOP + 3.6, 0, y + 6.6, 14, 7, -1, 0.5);
    // past the sign the deck just runs out: rebar sticking out of the cut end, and a crane on the last pier
    const reb = new G();
    for (let u = -HW + 0.6; u < HW; u += 0.9) { const [x, z] = PW(END - 0.2, u); const [x2, z2] = PW(END + 1.6 + Math.random() * 1.2, u + (Math.random() - 0.5) * 0.4); beam('green', [x, y - 0.4, z], [x2, y - 0.2 - Math.random() * 0.6, z2], 0.06); void reb; }
    const crane = col('#e8b41c'), cs = END - 25, [cx, cz] = PW(cs, -8);
    for (const [du, ds] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [x, z] = PW(cs + ds * 1.1, -8 + du * 1.1); P.cyl(x, y, z, 0.18, 0.18, 42, 4, crane); }
    for (let h = 3; h < 42; h += 3) P.box({ ox: cx, oz: cz, ux: QX, uz: QZ, nx: DX, nz: DZ }, 0, 0, y + h, 2.6, 0.2, 2.6, crane);
    beam('cable', [cx, y + 42, cz], [...PW(cs + 30, -8)].flatMap((v, i) => (i === 0 ? [v, y + 43] : [v])), 0.9, 1.2);
    beam('cable', [cx, y + 42, cz], [...PW(cs - 10, -8)].flatMap((v, i) => (i === 0 ? [v, y + 43] : [v])), 0.9, 1.2);
    root.add(P.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), shadow));
  }

  flush('arch', new THREE.MeshStandardMaterial({ color: '#cfd8d2', roughness: 0.55, metalness: 0.35 }), shadow);
  flush('green', new THREE.MeshStandardMaterial({ color: '#5e8a72', roughness: 0.6, metalness: 0.3 }), shadow);
  flush('cable', new THREE.MeshStandardMaterial({ color: '#b8c0bc', roughness: 0.5, metalness: 0.5 }), false);

  // ---------- the Mighty Lights: bulbs on the chords and the ladders, strings down the hangers, a glow around each bulb
  const bulbM = new THREE.MeshStandardMaterial({ color: '#d8d4c8', emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.4 });
  const bi = new THREE.InstancedMesh(new THREE.SphereGeometry(0.32, 6, 4), bulbM, bulbs.length);
  { const mx = new THREE.Matrix4(); bulbs.forEach((b, i) => { mx.makeTranslation(b[0], b[1], b[2]); bi.setMatrixAt(i, mx); }); bi.userData.abs = true; root.add(bi); }
  const [gc, gg] = canvas(64, 64);
  { const gr = gg.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); gg.fillStyle = gr; gg.fillRect(0, 0, 64, 64); gg.fillStyle = 'rgba(255,255,255,0.5)'; gg.fillRect(31, 0, 2, 64); gg.fillRect(0, 31, 64, 2); }
  const glowGeo = new THREE.BufferGeometry(); glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(bulbs.flat(), 3));
  const glowM = new THREE.PointsMaterial({ map: tex(gc), size: 5, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffb347' });
  const glow = new THREE.Points(glowGeo, glowM); glow.userData.abs = true; glow.frustumCulled = false; root.add(glow);
  // the hanger strings: little lights all the way down each cable
  const [hc, hg] = canvas(8, 64); hg.fillStyle = '#000'; hg.fillRect(0, 0, 8, 64); hg.fillStyle = '#fff'; for (let y = 4; y < 64; y += 16) hg.fillRect(1, y, 6, 6);
  const hTex = tex(hc, true); const Hs = new G();
  for (const [s, u, y0, y1] of hangers) {
    const [x, z] = PW(s, u + Math.sign(u) * 0.12), [ax, az] = PW(s - 0.25, u + Math.sign(u) * 0.12), [bx, bz] = PW(s + 0.25, u + Math.sign(u) * 0.12);
    void x; void z;
    Hs.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], [0, 0], [1, 0], [1, (y1 - y0) / 1.6], [0, (y1 - y0) / 1.6], [QX * Math.sign(u), 0, QZ * Math.sign(u)]);
  }
  const hM = new THREE.MeshBasicMaterial({ map: hTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, color: '#a66bff' });
  const hMesh = Hs.build(hM); hMesh.userData.abs = true; root.add(hMesh);

  // the show: a slow walk through the colors, the hangers a step behind the arches
  const SHOW = ['#ffb347', '#ff6ec7', '#a66bff', '#5aa0ff', '#5aff8a', '#ffb347'].map((c) => new THREE.Color(c));
  const tmp = new THREE.Color(), tmp2 = new THREE.Color();
  const showAt = (t: number, out: THREE.Color) => { const k = ((t % 5) + 5) % 5, i = Math.floor(k), f = k - i, e = f * f * (3 - 2 * f); return out.copy(SHOW[i]).lerp(SHOW[i + 1], e); };
  let NIGHT = 0, flashOn = -1;
  const show = () => {
    const t = performance.now() / 9000;
    showAt(t, tmp); showAt(t + 2, tmp2);
    bulbM.emissive.copy(tmp); glowM.color.copy(tmp); hM.color.copy(tmp2);
  };
  return {
    root,
    setNight(n) {
      NIGHT = n;
      for (const [m, k] of night) m.emissiveIntensity = n * k;
      bulbM.emissiveIntensity = n * 2.2;
      glowM.opacity = n * 0.9; glow.visible = n > 0.02;
      hM.opacity = n * 0.85; hMesh.visible = n > 0.02;
      show(); flashOn = -1;
    },
    // every frame: the light show walks on, the barricade flashers blink
    tick() {
      if (NIGHT > 0.02) show();
      const on = Math.floor(performance.now() / 500) % 2;
      if (on !== flashOn) { flashOn = on; for (const f of flashers) (f.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? Math.max(0.6, NIGHT * 3) : 0.05; }
    },
  };
}
const dirN = (sd: number) => [QX * sd, QZ * sd];
