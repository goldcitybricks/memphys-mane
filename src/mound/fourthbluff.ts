// Fourth Bluff Park, on Front St between Court and Jefferson, from Jack's photos and aerial (6 Dec 2026). A civic park,
// so it keeps its real name. Modeled and painted in our own style; no photo pixels are used.
//
//  the bluff top: leveled (terrain.ts levelPad, fourthBluffPad) out to the edge walk, so the plaza and lawns sit flat
//    and the ground falls away past the iron fence down the grassy bluff to the rails and Riverside Dr
//  the walks: a walk along each side street and along the bluff edge, two big curved walks from the Front St corners
//    into the plaza, two straight radial walks off the side walks, a mulch trail through the lawn
//  the plaza: a wide walk in from Front, a round end with a dark circle of colorful café tables and chairs, then a long
//    paved court out to the bluff edge
//  green lamp posts with white globes (lit at night), green benches with wood slats, big oaks on the dry-grass lawns
//  the white FOURTH BLUFF sign (FOURTH up a quarter arch, BLUFF in a block under it) on the lawn by Front and Court
//  the green bronze cannon on its black carriage on a concrete pad by the fence, aimed at the river
//  the steel footbridge at the Court St corner, over Court Ave from the bluff edge, with its stair down on the far side
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import { G, col, canvas, tex, frame, W, Wd, rng, type P2 } from './orangemound';
import { groundY, levelPad } from './terrain';
import { makeTreeKit } from './trees';

export const FOURTH_BLUFF_NAME = 'Fourth Bluff Park';

// local frame: from the park's corner at Front and Court, a runs north up Front toward Jefferson, b runs west from the
// Front St curb out to the bluff. From the map: Front's curb at b 0.3 (its centerline at b -7), Court Ave's centerline
// at a -15, Jefferson's at a 143; the rails cross at b 98 (a 0) to b 76 (a 115). The bluff edge (the fence) runs from
// b 66 at Court to b 48 at Jefferson: the park is deeper at the Court end, as in the aerial.
const F0 = frame(-4907.3, -1806.1, -0.9509, -0.3094);
const L = (a: number, b: number) => W(F0, a, b);
const dirW = (da: number, db: number): P2 => Wd(F0, da, db);
const E = (a: number) => 66 - 0.14 * a; // the bluff edge
const A0 = 4, A1 = 127; // the side walks' centerlines (Court end, Jefferson end)
const TOP = 1.8; // the bluff top's height (the survey says 1.6 to 1.9 along Front)

export const FOURTH_BLUFF_SPOTS = { plaza: L(70, 30), sign: L(22, 9), cannon: L(36, E(36) - 6), bridge: L(-12, 67) };

const WHITE = new THREE.Color('#f4f2ea');
const has = (D: RealData) => D.areas.some((a) => a.n === FOURTH_BLUFF_NAME);

// the bluff top leveled out to just past the fence (call after setupDecks, before the ground is drawn)
export function fourthBluffPad(D: RealData) {
  if (!has(D)) return;
  levelPad([...L(3, 3), ...L(A1 + 1, 3), ...L(A1 + 1, E(A1 + 1) + 1), ...L(3, E(3) + 1)], TOP, 4);
}

// ---------- painted textures
// the lawn: dry, straw-colored grass with green coming through
function lawnTex(r: () => number) {
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#8f8c58'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.55 ? 'rgba(196,176,120,0.35)' : 'rgba(84,108,48,0.35)'; g.fillRect(r() * 128, r() * 128, 2 + r() * 5, 2 + r() * 5); }
  for (let i = 0; i < 1800; i++) { g.fillStyle = r() < 0.5 ? 'rgba(60,70,30,0.3)' : 'rgba(220,206,150,0.25)'; g.fillRect(r() * 128, r() * 128, 1, 2); }
  return tex(c, true);
}
// the truss on the footbridge's sides: chords, posts and diagonals, cut out
function trussTex() {
  const [c, g] = canvas(256, 64);
  g.clearRect(0, 0, 256, 64); g.fillStyle = '#c9ccc8'; g.strokeStyle = '#c9ccc8'; g.lineWidth = 4;
  g.fillRect(0, 0, 256, 6); g.fillRect(0, 54, 256, 10);
  for (let x = 0; x <= 256; x += 64) { g.fillRect(x - 3, 0, 6, 64); g.beginPath(); g.moveTo(x, 60); g.lineTo(x + 32, 3); g.lineTo(x + 64, 60); g.stroke(); }
  g.fillRect(0, 28, 256, 3); // the hand rail
  return tex(c, true);
}
// the iron fence: two rails, bars, spear tops
function fenceTex() {
  const [c, g] = canvas(128, 64);
  g.clearRect(0, 0, 128, 64); g.fillStyle = '#141617';
  g.fillRect(0, 8, 128, 3); g.fillRect(0, 54, 128, 3);
  for (let x = 2; x < 128; x += 8) { g.fillRect(x, 4, 2, 60); g.beginPath(); g.moveTo(x - 1.5, 6); g.lineTo(x + 1, 0); g.lineTo(x + 3.5, 6); g.fill(); }
  return tex(c, true);
}
// the sign's letters: FOURTH up the arch (tops pointing out), cut out of a clear sheet that covers the arch's face
function archTextTex() {
  const [c, g] = canvas(512, 384);
  g.clearRect(0, 0, 512, 384);
  const s = 512 / 2.5, px = (x: number) => (x + 1.8) * s, py = (y: number) => (1.875 - y) * s;
  g.fillStyle = '#121212'; g.font = '900 96px "Arial Black", "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const word = 'FOURTH', a0 = 180, a1 = 75, rm = (ARC.ro + ARC.ri) / 2;
  [...word].forEach((ch, i) => {
    const th = ((a0 - ((a0 - a1) * (i + 0.5)) / word.length) * Math.PI) / 180;
    g.save(); g.translate(px(ARC.cx + Math.cos(th) * rm), py(ARC.cy + Math.sin(th) * rm)); g.rotate(Math.PI / 2 - th); g.fillText(ch, 0, 4); g.restore();
  });
  return tex(c);
}
function wordTex(t: string) {
  const [c, g] = canvas(512, 154);
  g.clearRect(0, 0, 512, 154); g.fillStyle = '#121212'; g.font = '900 120px "Arial Black", "Helvetica Neue", Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 256, 82, 490);
  return tex(c);
}
// the arch's shape in the sign's own plane (x right, y up, meters): a quarter ring from the ground on the left up over
// to the top, the BLUFF block tucked under its end
const ARC = { cx: 0.1, cy: 0.1, ro: 1.6, ri: 0.95, end: (75 * Math.PI) / 180 };

export interface FourthBluff { root: THREE.Group; bridge: THREE.Group; skip: Set<number>; floors: { p: number[]; h: number }[]; setNight(n: number): void }

export function buildFourthBluff(D: RealData, C: Colliders, lowSpec: boolean): FourthBluff {
  const root = new THREE.Group(); root.name = 'fourth-bluff';
  const bridge = new THREE.Group(); bridge.name = 'fourth-bluff-footbridge'; bridge.userData.abs = true;
  const out: FourthBluff = { root, bridge, skip: new Set(), floors: [], setNight() {} };
  if (!has(D)) return out;
  const night: [THREE.MeshStandardMaterial, number][] = [], shadow = !lowSpec, r = rng(4417);
  const lit = (o: THREE.MeshStandardMaterialParameters, glow = 1) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0, ...o }); night.push([m, glow]); return m; };
  const flatM = (f: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f, ...o });
  const V = (a: number, b: number, y: number) => { const [x, z] = L(a, b); return [x, y, z]; };
  const UP = [0, 1, 0];
  const Lawn = new G(), Walk = new G(), Dark = new G(), Mulch = new G(), Pt = new G(), Mt = new G(), Glo = new G();

  // ---------- the walks, the plaza (their outlines, kept to keep the trees and benches off them)
  type Path = { pts: P2[]; w: number };
  const paths: Path[] = [], discs: [number, number, number][] = [], rects: number[][] = [];
  const bez = (p0: P2, c: P2, p1: P2, n = 16): P2[] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]] as P2; });
  const ribbon = (g: G, pts: P2[], w: number, y: number, k: THREE.Color) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a0, b0] = pts[i], [a1, b1] = pts[i + 1], dl = Math.hypot(a1 - a0, b1 - b0) || 1, na = (-(b1 - b0) / dl) * w / 2, nb = ((a1 - a0) / dl) * w / 2;
      // a little past each end, so the pieces overlap round the bends
      const ea = ((a1 - a0) / dl) * 0.3, eb = ((b1 - b0) / dl) * 0.3;
      g.quad(V(a0 - ea + na, b0 - eb + nb, y), V(a1 + ea + na, b1 + eb + nb, y), V(a1 + ea - na, b1 + eb - nb, y), V(a0 - ea - na, b0 - eb - nb, y), [0, 0], [1, 0], [1, 1], [0, 1], UP, k);
    }
  };
  const disc = (g: G, a: number, b: number, rad: number, y: number, k: THREE.Color, seg = 28) => {
    for (let i = 0; i < seg; i++) { const t0 = (i / seg) * Math.PI * 2, t1 = ((i + 1) / seg) * Math.PI * 2; g.tri(V(a, b, y), V(a + Math.cos(t0) * rad, b + Math.sin(t0) * rad, y), V(a + Math.cos(t1) * rad, b + Math.sin(t1) * rad, y), [0, 0], [1, 0], [0, 1], UP, k); }
  };
  const rect = (g: G, a0: number, a1: number, b0: number, b1: number, y: number, k: THREE.Color) => g.quad(V(a0, b0, y), V(a1, b0, y), V(a1, b1, y), V(a0, b1, y), [0, 0], [1, 0], [1, 1], [0, 1], UP, k);
  const concrete = col('#cfc9bb'), dark = col('#686764'), darker = col('#5c5b58');
  const walk = (pts: P2[], w = 3) => { paths.push({ pts, w }); ribbon(Walk, pts, w, 0.05, concrete); };
  // the plaza: the walk in from Front, the round end, the long court out to the edge
  const PA = 70, PC: P2 = [PA, 22], PR = 11, PB1 = E(PA) - 1.5;
  rects.push([64, 76, -1, 12], [59.5, 80.5, 22, PB1]); discs.push([PC[0], PC[1], PR]);
  rect(Walk, 64, 76, 0.4, 13, 0.05, concrete); disc(Walk, PC[0], PC[1], PR, 0.05, concrete); rect(Walk, 59.5, 80.5, 22, PB1, 0.05, concrete);
  disc(Dark, PC[0], PC[1], 6.8, 0.07, dark); rect(Dark, 62.8, 77.2, 35, PB1 - 3, 0.07, darker);
  // the edge walk along the fence, the side walks along Court and Jefferson
  walk([[A0 - 1.5, E(A0) - 1.5], [A1 + 1.5, E(A1) - 1.5]]);
  walk([[A0, 0.4], [A0, E(A0) - 1.5]]);
  walk([[A1, 0.4], [A1, E(A1) - 1.5]]);
  // the two big curves from the Front St corners into the round end, the radials off the side walks
  walk(bez([118, 0.6], [92, 3], [80.5, 19]));
  walk(bez([12, 0.6], [46, 3], [59.5, 19]));
  walk([[A1, 27], [80.5, 38]]);
  walk([[A0, 30], [59.5, 44]]);
  // the mulch trail through the lawn toward Jefferson
  { const t = bez([80.5, 47], [97, 38], [112, E(112) - 2.5]); paths.push({ pts: t, w: 1.6 }); ribbon(Mulch, t, 1.6, 0.04, col('#6a4c34')); }

  const nearWalk = (a: number, b: number, m: number) => {
    for (const p of paths) for (let i = 0; i + 1 < p.pts.length; i++) {
      const [a0, b0] = p.pts[i], [a1, b1] = p.pts[i + 1], da = a1 - a0, db = b1 - b0, t = Math.max(0, Math.min(1, ((a - a0) * da + (b - b0) * db) / (da * da + db * db || 1)));
      if (Math.hypot(a - a0 - da * t, b - b0 - db * t) < p.w / 2 + m) return true;
    }
    for (const [ca, cb, rr] of discs) if (Math.hypot(a - ca, b - cb) < rr + m) return true;
    for (const [a0, a1, b0, b1] of rects) if (a > a0 - m && a < a1 + m && b > b0 - m && b < b1 + m) return true;
    return false;
  };

  // ---------- the lawn over the whole bluff top
  {
    const n = 24;
    for (let i = 0; i < n; i++) {
      const a0 = 2 + ((A1 + 1.5 - 2) * i) / n, a1 = 2 + ((A1 + 1.5 - 2) * (i + 1)) / n;
      Lawn.quad(V(a0, 0.4, 0.02), V(a1, 0.4, 0.02), V(a1, E(a1) + 0.3, 0.02), V(a0, E(a0) + 0.3, 0.02), [a0 / 6, 0.4 / 6], [a1 / 6, 0.4 / 6], [a1 / 6, (E(a1) + 0.3) / 6], [a0 / 6, (E(a0) + 0.3) / 6], UP);
    }
  }
  root.add(Lawn.build(new THREE.MeshStandardMaterial({ map: lawnTex(r), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })));
  root.add(Walk.build(flatM(-2)), Dark.build(flatM(-4)), Mulch.build(flatM(-3)));

  // ---------- the iron fence along the bluff edge, posts every few meters
  {
    const fb = (a: number) => E(a) + 0.3, p0 = L(A0 - 2, fb(A0 - 2)), p1 = L(A1 + 2, fb(A1 + 2)), len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const Fg = new G(); Fg.wall(p0, p1, 0, 1.25, dirW(0, 1), 0, len / 1.6, 0, 1);
    root.add(Fg.build(new THREE.MeshStandardMaterial({ map: fenceTex(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.3 })));
    const iron = col('#16181a');
    for (let a = A0 - 2; a <= A1 + 2.01; a += 3.2) { const [x, z] = L(a, fb(a)); Mt.cyl(x, 0, z, 0.05, 0.05, 1.35, 5, iron); }
    const o = dirW(0, 0.15);
    C.addPoly([p0[0] - o[0], p0[1] - o[1], p1[0] - o[0], p1[1] - o[1], p1[0] + o[0], p1[1] + o[1], p0[0] + o[0], p0[1] + o[1]], 1.3);
  }

  // ---------- green lamp posts with white globes
  const lampAt: P2[] = [];
  {
    const green = col('#2c5a3c');
    const lamp = (a: number, b: number) => {
      const [x, z] = L(a, b); lampAt.push([a, b]);
      Mt.cyl(x, 0, z, 0.16, 0.12, 0.5, 8, green); Mt.cyl(x, 0.5, z, 0.075, 0.055, 3.4, 8, green); Mt.cyl(x, 3.9, z, 0.12, 0.08, 0.2, 8, green);
      Glo.cyl(x, 4.1, z, 0.12, 0.22, 0.2, 10, WHITE); Glo.cyl(x, 4.3, z, 0.22, 0.2, 0.22, 10, WHITE); Glo.cyl(x, 4.52, z, 0.2, 0.06, 0.18, 10, WHITE);
      C.addCircle(x, z, 0.18);
    };
    for (const b of [2.5, 11]) { lamp(62.4, b); lamp(77.6, b); }
    for (let k = 0; k < 4; k++) { const t = ((k + 0.5) / 4) * Math.PI * 2 + Math.PI / 4; const a = PC[0] + Math.cos(t) * (PR + 1), b = PC[1] + Math.sin(t) * (PR + 1); if (!(Math.abs(a - PA) < 7 && b < PC[1])) lamp(a, b); }
    for (const b of [30, 42]) { lamp(58, b); lamp(82, b); }
    for (let a = 10; a < A1; a += 19) lamp(a, E(a) - 3.4);
    for (const b of [14, 38]) { lamp(A0 + 1.9, b); lamp(A1 - 1.9, b); }
    for (const [p, i] of [[bez([118, 0.6], [92, 3], [80.5, 19]), 8], [bez([12, 0.6], [46, 3], [59.5, 19]), 8]] as [P2[], number][]) { const [a, b] = p[i]; lamp(a, b + 2); }
  }

  // ---------- benches: green iron ends, wood slats
  {
    const iron = col('#2a4a34'), wood = col('#6e4f36');
    const bench = (a: number, b: number, fa: number, fb: number) => {
      const [x, z] = L(a, b), d = dirW(fa, fb), l = Math.hypot(d[0], d[1]), F = frame(x, z, d[0] / l, d[1] / l);
      for (const s of [-0.85, 0.85]) { Pt.box(F, s, 0, 0, 0.07, 0.44, 0.5, iron); Pt.box(F, s, -0.24, 0.4, 0.07, 0.48, 0.06, iron); }
      Pt.box(F, 0, 0.02, 0.42, 1.85, 0.05, 0.46, wood); Pt.box(F, 0, -0.25, 0.55, 1.85, 0.32, 0.04, wood);
      C.addCircle(x, z, 0.5);
    };
    // by the fence, looking back over the lawn (Jack's photo with the cannon)
    for (let a = 19; a < A1 - 4; a += 19) bench(a, E(a) - 0.2 + 0.0, 0, -1);
    // round the plaza's long court, facing in
    for (const b of [28, 46]) { bench(58.4, b, 1, 0); bench(81.6, b, -1, 0); }
    // along the side walks
    for (const b of [22, 46]) { bench(A0 + 1.9, b, 1, 0); bench(A1 - 1.9, b, -1, 0); }
  }

  // ---------- the café tables and colorful chairs in the dark circle
  {
    const cols = ['#d8342c', '#f2c12e', '#2a9bb8', '#f07a2a', '#4aa84a', '#3a5fc8', '#e85a9a'].map(col), leg = col('#2a2a2c');
    const chair = (a: number, b: number, ta: number, tb: number, k: THREE.Color) => {
      const [x, z] = L(a, b), d = dirW(ta - a, tb - b), l = Math.hypot(d[0], d[1]) || 1, F = frame(x, z, d[0] / l, d[1] / l);
      for (const [u, v] of [[-0.17, -0.17], [0.17, -0.17], [0.17, 0.17], [-0.17, 0.17]]) Pt.box(F, u, v, 0, 0.03, 0.44, 0.03, k);
      Pt.box(F, 0, 0, 0.43, 0.4, 0.04, 0.4, k); Pt.box(F, 0, -0.19, 0.47, 0.4, 0.4, 0.03, k);
    };
    const table = (a: number, b: number) => {
      const [x, z] = L(a, b); Mt.cyl(x, 0, z, 0.2, 0.04, 0.7, 6, leg); Mt.cyl(x, 0.7, z, 0.36, 0.36, 0.04, 10, leg);
      for (let k = 0; k < 4; k++) { const t = (k / 4) * Math.PI * 2 + r() * 0.6; chair(a + Math.cos(t) * 0.75, b + Math.sin(t) * 0.75, a, b, cols[Math.floor(r() * cols.length)]); }
      C.addCircle(x, z, 0.5);
    };
    table(PC[0], PC[1] + 1.2);
    for (let k = 0; k < 6; k++) { const t = (k / 6) * Math.PI * 2 + 0.3; table(PC[0] + Math.cos(t) * 4.2, PC[1] + Math.sin(t) * 4.2); }
    // a few loose chairs out on the long court
    for (let k = 0; k < 8; k++) { const a = 64 + r() * 12, b = 38 + r() * 14; chair(a, b, a + r() - 0.5, b - 1, cols[k % cols.length]); }
  }

  // ---------- big oaks on the lawns (and a few magnolias), kept off the walks
  {
    const trees: { x: number; z: number; kind: 'oak' | 'magnolia'; scale: number; yaw: number; tint: number }[] = [];
    const tries: P2[] = [];
    for (let a = 8; a < A1 - 3; a += 11) for (let b = 6; b < E(a) - 3; b += 11) tries.push([a + (r() - 0.5) * 7, b + (r() - 0.5) * 7]);
    for (const [a, b] of tries) {
      if (r() < 0.35 || b > E(a) - 4 || nearWalk(a, b, 2.4) || lampAt.some(([la, lb]) => Math.hypot(la - a, lb - b) < 3)) continue;
      const [x, z] = L(a, b), q = r();
      trees.push({ x, z, kind: q < 0.85 ? 'oak' : 'magnolia', scale: 1.05 + r() * 0.4, yaw: q * 40, tint: (q * 3.7) % 1 });
    }
    // and a row down the bluff, below the fence
    for (let a = 10; a < A1; a += 16 + r() * 8) { const b = E(a) + 7 + r() * 8, [x, z] = L(a, b), q = r(); trees.push({ x, z, kind: 'oak', scale: 1.0 + q * 0.35, yaw: q * 40, tint: (q * 3.7) % 1 }); }
    for (const me of makeTreeKit(lowSpec).bake(trees, shadow)) root.add(me);
    for (const t of trees) C.addCircle(t.x, t.z, 0.3).tree = t.kind === 'oak' ? 0.375 * t.scale : 0.235 * t.scale;
  }

  // ---------- the FOURTH BLUFF sign: the white arch with FOURTH up it, BLUFF in the block under its end
  {
    const g = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: '#f4f3ef', roughness: 0.55 });
    const sh = new THREE.Shape();
    sh.moveTo(ARC.cx - ARC.ro, ARC.cy); sh.absarc(ARC.cx, ARC.cy, ARC.ro, Math.PI, ARC.end, true);
    sh.lineTo(ARC.cx + Math.cos(ARC.end) * ARC.ri, ARC.cy + Math.sin(ARC.end) * ARC.ri); sh.absarc(ARC.cx, ARC.cy, ARC.ri, ARC.end, Math.PI, false); sh.closePath();
    const ag = new THREE.ExtrudeGeometry(sh, { depth: 0.32, bevelEnabled: false, curveSegments: 20 }); ag.translate(0, 0, -0.16);
    const arch = new THREE.Mesh(ag, white); arch.castShadow = shadow; g.add(arch);
    const block = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.78, 0.4), white); block.position.set(1.15, 0.49, 0.12); block.castShadow = shadow; g.add(block);
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.1, 0.9), new THREE.MeshStandardMaterial({ color: '#bdb8ac', roughness: 0.9 })); base.position.set(0.3, 0.05, 0.05); g.add(base);
    const words = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.875), new THREE.MeshStandardMaterial({ map: archTextTex(), transparent: true, alphaTest: 0.4, roughness: 0.6 }));
    words.position.set(-1.8 + 1.25, 1.875 / 2, 0.165); g.add(words);
    const bl = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.72), new THREE.MeshStandardMaterial({ map: wordTex('BLUFF'), transparent: true, alphaTest: 0.4, roughness: 0.6 }));
    bl.position.set(1.15, 0.49, 0.325); g.add(bl);
    const [x, z] = FOURTH_BLUFF_SPOTS.sign, d = dirW(0.35, -1);
    g.position.set(x, 0, z); g.rotation.y = Math.atan2(d[0], d[1]); root.add(g);
    const fw = dirW(1, 0.35), fl = Math.hypot(fw[0], fw[1]), ux = fw[0] / fl, uz = fw[1] / fl, nx = -uz, nz = ux;
    const pt = (u: number, v: number) => [x + ux * u + nx * v, z + uz * u + nz * v];
    C.addPoly([...pt(-1.7, -0.35), ...pt(2.5, -0.35), ...pt(2.5, 0.4), ...pt(-1.7, 0.4)], 1.7);
  }

  // ---------- the cannon: a green bronze barrel on a black carriage, two big spoked wheels, on its concrete pad
  {
    const g = new THREE.Group(), blk = new THREE.MeshStandardMaterial({ color: '#1c1d1e', roughness: 0.6, metalness: 0.4 });
    const bronze = new THREE.MeshStandardMaterial({ color: '#4f9a78', roughness: 0.45, metalness: 0.45 });
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.rotation.set(rx, ry, rz); me.castShadow = shadow; g.add(me); return me; };
    add(new THREE.BoxGeometry(3.0, 0.12, 4.0), new THREE.MeshStandardMaterial({ color: '#b9b4a8', roughness: 0.95 }), 0, 0.06, -0.4);
    const R0 = 0.7, wy = R0 + 0.12;
    for (const s of [-0.78, 0.78]) {
      add(new THREE.TorusGeometry(R0 - 0.04, 0.045, 6, 24), blk, s, wy, 0.15, 0, Math.PI / 2, 0);
      add(new THREE.TorusGeometry(0.14, 0.05, 6, 12), blk, s, wy, 0.15, 0, Math.PI / 2, 0);
      for (let k = 0; k < 12; k++) { const t = (k / 12) * Math.PI * 2; add(new THREE.BoxGeometry(0.04, R0 - 0.2, 0.05), blk, s, wy + Math.cos(t) * (R0 / 2 + 0.03), 0.15 + Math.sin(t) * (R0 / 2 + 0.03), t); }
    }
    add(new THREE.CylinderGeometry(0.06, 0.06, 1.75, 8), blk, 0, wy, 0.15, 0, 0, Math.PI / 2);
    // the trail: two cheeks off the axle, sloping back down to the ground
    const tl = 2.3, ang = Math.atan2(wy - 0.15, tl);
    for (const s of [-0.2, 0.2]) add(new THREE.BoxGeometry(0.08, 0.3, tl), blk, s, (wy + 0.15) / 2 + 0.05, 0.15 - tl / 2, -ang, 0, 0);
    add(new THREE.BoxGeometry(0.5, 0.12, 0.5), blk, 0, 0.18, 0.15 - tl + 0.1);
    // the barrel: breech to muzzle with its swell, the knob at the back, raised a touch
    const bar = new THREE.Group(); bar.position.set(0, wy + 0.22, 0.15); bar.rotation.x = -0.06; g.add(bar);
    const part = (geo: THREE.BufferGeometry, z: number) => { const me = new THREE.Mesh(geo, bronze); me.rotation.x = Math.PI / 2; me.position.z = z; me.castShadow = shadow; bar.add(me); };
    part(new THREE.CylinderGeometry(0.12, 0.17, 1.7, 14), 0.35); part(new THREE.CylinderGeometry(0.14, 0.12, 0.14, 14), 1.25); part(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 14), -0.55);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), bronze); knob.position.z = -0.7; bar.add(knob);
    const [x, z] = FOURTH_BLUFF_SPOTS.cannon, d = dirW(0, 1);
    g.position.set(x, 0, z); g.rotation.y = Math.atan2(d[0], d[1]); root.add(g);
    C.addCircle(x, z, 1.0); const [tx, tz] = L(36, E(36) - 8); C.addCircle(tx, tz, 0.4);
  }

  // ---------- the footbridge over Court Ave at the bluff edge: a deck between two steel trusses, a landing and a stair
  // down on the far side (at its own heights, not settled)
  {
    const BA = A0 - 1.5, BB = -27, b0 = E(A0) - 2.9, b1 = b0 + 2.8, y = groundY(...L(BA, (b0 + b1) / 2)) + 0.06;
    const Bg = new G(), Tr = new G(), steel = col('#b9bcb8'), conc = col('#a9a59c');
    const deckV = (a: number, b: number, yy: number) => { const [x, z] = L(a, b); return [x, yy, z]; };
    Bg.quad(deckV(BA, b0, y), deckV(BB, b0, y), deckV(BB, b1, y), deckV(BA, b1, y), [0, 0], [1, 0], [1, 1], [0, 1], UP, col('#c6c1b6'));
    Bg.quad(deckV(BA, b0, y - 0.55), deckV(BB, b0, y - 0.55), deckV(BB, b1, y - 0.55), deckV(BA, b1, y - 0.55), [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], steel);
    for (const bb of [b0, b1]) Bg.wall(L(BA, bb), L(BB, bb), y - 0.55, y, dirW(0, bb === b0 ? -1 : 1), 0, 1, 0, 1, steel);
    const span = BA - BB;
    for (const bb of [b0, b1]) Tr.wall(L(BB, bb), L(BA, bb), y - 0.55, y + 1.6, dirW(0, bb === b0 ? -1 : 1), 0, span / 4.2, 0, 1);
    // the landing on its pier and the stair down toward Front, on the Court side away from the park
    const LA0 = BB - 3.2, gy = groundY(...L(BB - 1.6, b0 - 1));
    const box = (a0: number, a1: number, c0: number, c1: number, y0: number, y1: number, k: THREE.Color) => {
      const c = [L(a0, c0), L(a1, c0), L(a1, c1), L(a0, c1)], ns = [dirW(0, -1), dirW(1, 0), dirW(0, 1), dirW(-1, 0)];
      for (let e = 0; e < 4; e++) Bg.wall(c[e], c[(e + 1) % 4], y0, y1, ns[e], 0, 1, 0, 1, k);
      Bg.quad(deckV(a0, c0, y1), deckV(a1, c0, y1), deckV(a1, c1, y1), deckV(a0, c1, y1), [0, 0], [1, 0], [1, 1], [0, 1], UP, k);
    };
    box(LA0, BB, b0, b1, gy - 0.5, y, conc);
    const rise = Math.max(0, y - gy), n = Math.max(1, Math.round(rise / 0.18)), st = rise / n;
    let steps = 0; // down until a step meets the ground (it rises toward Front)
    for (let i = 0; i < n; i++) {
      const top = y - (i + 1) * st; if (top <= groundY(...L((LA0 + BB) / 2, b0 - (i + 0.5) * 0.3)) + 0.05) break;
      box(LA0, BB, b0 - (i + 1) * 0.3, b0 - i * 0.3, gy - 0.5, top, conc); steps = i + 1;
    }
    // the park end: an abutment down the bank
    const ga = groundY(...L(BA - 1, (b0 + b1) / 2));
    box(BA - 1.2, BA, b0, b1, ga - 1.5, y, conc);
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.2 });
    bridge.add(Bg.build(m, shadow));
    const tm = new THREE.MeshStandardMaterial({ map: trussTex(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4 });
    bridge.add(Tr.build(tm, shadow));
    C.addPoly([...L(LA0, b0 - steps * 0.3), ...L(BB, b0 - steps * 0.3), ...L(BB, b1), ...L(LA0, b1)], Math.max(1, y - gy));
  }

  root.add(Pt.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), shadow), Mt.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.55 }), shadow));
  root.add(Glo.build(lit({ vertexColors: true, color: '#ffffff', emissive: '#fff1d0' }, 1.4)));
  out.setNight = (n) => { for (const [mm, k] of night) mm.emissiveIntensity = n * k; };
  return out;
}
