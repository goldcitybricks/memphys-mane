// The Overton Park Shell (1928 Veterans Plaza Dr, Overton Park) and the park's limestone gates at Poplar & Tucker,
// from Jack's photos and the venue map (5 Dec 2026). Modeled and painted in our own style; no photo pixels are used.
//
//  the Shell: the white concentric arches stepping back into the half dome, OVERTON PARK SHELL along the outer arch
//    (its current name), the stepped dome over the back, the angled white wings with roll-up doors and LED screens and
//    their tall fins, the raised stage with its curved apron, the paved dance floor, the two light and speaker towers;
//    at night the arches glow in washes of color that roll slowly from ring to ring
//  the back on the Veterans Plaza side: the plain white wall with the row of X-pattern windows, the green door on its
//    landing and the twin stairs down to the drive
//  the lawn bowl rising to Museum Dr (the real ground does the rising): the center walkway, the loop and cross paths,
//    rows of black benches, lamp posts; the concessions, restrooms and BAR on the west side, the SHELL BAR and the
//    food-truck concourse in the east lot, the wooden boardwalk decks, the big trees around it
//  the black steel arch of welded car frames by Museum Dr, framing the Shell
//  the gates: the two limestone piers either side of the drive off Poplar (pediments on each face, bronze plaques,
//    stepped tops, carved eagles), the low balustrades ending in urns, the small median island with its signs
//
// Sponsors (the stage's naming, beer and bank banners) become MEMPHYS WATER; the food trucks are made up. The Shell
// and the park keep their real names.
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import { G, col, canvas, tex, W, Wd, rng, type Fr, type P2 } from './orangemound';
import { makeTreeKit, type Species } from './trees';
import { inLanes } from './lanes';

// the Shell's frame, from the map's footprint: a runs along the back wall (east-north-east), b runs out from the back
// wall over the stage and up the lawn toward Museum Dr. (0, 0) is the middle of the back wall.
const OX = 472.9, OZ = -1741.1, EX = 0.9297, EZ = -0.3667;
const F: Fr = { ox: OX, oz: OZ, ux: EX, uz: EZ, nx: -EZ, nz: EX };
const P = (a: number, b: number): P2 => W(F, a, b);
const V = (a: number, b: number, y: number) => { const [x, z] = P(a, b); return [x, y, z]; };
const H = (a: number, y: number, b: number) => { const [x, z] = Wd(F, a, b); return [x, y, z]; }; // a direction
const at = (x: number, z: number): P2 => { const dx = x - OX, dz = z - OZ; return [dx * EX + dz * EZ, dx * -EZ + dz * EX]; };
// a frame at a spot, turned by `ang` (radians, toward +a) from facing up the lawn; same handedness as F
const FA = (a: number, b: number, ang = 0): Fr => {
  const [ox, oz] = P(a, b), [nx, nz] = Wd(F, Math.sin(ang), Math.cos(ang));
  return { ox, oz, nx, nz, ux: nz, uz: -nx };
};
const frameN = (ox: number, oz: number, nx: number, nz: number): Fr => ({ ox, oz, nx, nz, ux: nz, uz: -nx });

// the map's Shell and the little buildings beside it (rebuilt here as the annex, restrooms and bar)
export const overtonShellIds = (D: RealData) => {
  const out = new Set<number>();
  if (!D.buildings.some((b) => b.n === 'Levitt Shell' || b.n === 'Overton Park Shell')) return out;
  D.buildings.forEach((b, i) => {
    let a = 0, bb = 0; const n = b.p.length / 2;
    for (let k = 0; k < b.p.length; k += 2) { const [u, v] = at(b.p[k], b.p[k + 1]); a += u; bb += v; }
    a /= n; bb /= n; if (a > -42 && a < 42 && bb > -8 && bb < 45) out.add(i);
  });
  return out;
};

function textCut(t: string, color: string, font: string, w: number, h: number, bg = '') {
  const [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  for (const ctx of [g, lg]) { ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font; ctx.fillText(t, w / 2, h / 2, w * 0.94); }
  return { map: tex(c), lit: tex(l) };
}

// a box from p to q (world points), w wide and h tall across it
function beam(g: G, p: number[], q: number[], w: number, h: number, k: THREE.Color) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(d[0], d[1], d[2]) || 1; d[0] /= L; d[1] /= L; d[2] /= L;
  const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let s = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const sl = Math.hypot(s[0], s[1], s[2]); s = s.map((v) => v / sl);
  const t = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]];
  const c = (o: number[], i: number, j: number) => [o[0] + s[0] * w * 0.5 * i + t[0] * h * 0.5 * j, o[1] + s[1] * w * 0.5 * i + t[1] * h * 0.5 * j, o[2] + s[2] * w * 0.5 * i + t[2] * h * 0.5 * j];
  const z = [0, 0], o = [1, 0], oo = [1, 1], zo = [0, 1];
  const sides: [number, number, number, number, number[]][] = [[1, -1, 1, 1, s], [-1, 1, -1, -1, s.map((v) => -v)], [-1, 1, 1, 1, t], [1, -1, -1, -1, t.map((v) => -v)]];
  for (const [i0, j0, i1, j1, n] of sides) g.quad(c(p, i0, j0), c(q, i0, j0), c(q, i1, j1), c(p, i1, j1), z, o, oo, zo, n, k);
  g.quad(c(p, 1, 1), c(p, -1, 1), c(p, -1, -1), c(p, 1, -1), z, o, oo, zo, d.map((v) => -v), k);
  g.quad(c(q, 1, 1), c(q, -1, 1), c(q, -1, -1), c(q, 1, -1), z, o, oo, zo, d, k);
}

export interface Floor { p: number[]; h: number }
export interface OvertonShell { root: THREE.Group; skip: Set<number>; floors: Floor[]; setNight(n: number): void }

export function buildOvertonShell(D: RealData, C: Colliders, lowSpec: boolean): OvertonShell {
  const root = new THREE.Group(); root.name = 'overton-park';
  const skip = overtonShellIds(D), floors: Floor[] = [];
  const night: [THREE.MeshStandardMaterial, number, number][] = [], shadow = !lowSpec, r = rng(1928);
  const lit = (o: THREE.MeshStandardMaterialParameters, glow = 0.9, day = 0) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.8, emissive: '#ffffff', emissiveIntensity: day, ...o }); night.push([m, glow, day]); return m; };
  const flatM = (f: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f, ...o });
  const vcM = (o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...o });
  const St = new G(), Mt = new G(), Wd2 = new G(); // stucco and stone (plain colors), dark metal, wood
  const WHITE = col('#f1eee6'), WHITE2 = col('#e4e0d6'), GREEN = col('#2f6a3c'), BLACK = col('#1b1c1e'), STEEL = col('#6e7276');
  const rect = (a0: number, a1: number, b0: number, b1: number) => [...P(a0, b0), ...P(a1, b0), ...P(a1, b1), ...P(a0, b1)];
  const solid = (a0: number, a1: number, b0: number, b1: number, h: number) => C.addPoly(rect(a0, a1, b0, b1), h);
  const fl = (p: number[], h: number) => floors.push({ p, h });
  const box = (g: G, a0: number, a1: number, b0: number, b1: number, y: number, h: number, k: THREE.Color) => g.box(FA((a0 + a1) / 2, (b0 + b1) / 2), 0, 0, y, a1 - a0, h, b1 - b0, k);
  const sign = (t: { map: THREE.Texture; lit: THREE.Texture }, F2: Fr, u: number, n: number, y: number, w: number, h: number, glow = 0.9, day = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit({ map: t.map, emissiveMap: t.lit, transparent: true, alphaTest: 0.3 }, glow, day));
    const [x, z] = W(F2, u, n); m.position.set(x, y, z); m.rotation.y = Math.atan2(F2.nx, F2.nz); root.add(m); return m;
  };
  // is a spot clear of the streets (lanes and sidewalks)
  const offStreet = (x: number, z: number, pad = 2) => !inLanes(D, x, z, -(2.6 + pad));
  const has = skip.size > 0;
  const wash = { set: (_n: number) => {} }; // the arches' colored light, set up with the Shell

  if (has) {
    // ---------- the Shell: the arches stepping back into the half dome
    const RS = [10.4, 9.0, 7.7, 6.4, 5.1, 3.9], BS = [13, 11.4, 9.8, 8.2, 6.6, 5.0], SEG = lowSpec ? 24 : 40;
    const pt = (rr: number, th: number, b: number) => V(rr * Math.cos(th), b, rr * Math.sin(th));
    // a half ring in the plane b, from r0 out to r1, facing nb (+1 up the lawn, -1 back)
    const ring = (g: G, r0: number, r1: number, b: number, nb: number, v0: number, v1: number) => {
      for (let i = 0; i < SEG; i++) {
        const t0 = (Math.PI * i) / SEG, t1 = (Math.PI * (i + 1)) / SEG, u0 = 1 - i / SEG, u1 = 1 - (i + 1) / SEG;
        g.quad(pt(r0, t0, b), pt(r0, t1, b), pt(r1, t1, b), pt(r1, t0, b), [u0, v0], [u1, v0], [u1, v1], [u0, v1], H(0, 0, nb));
      }
    };
    // a half cylinder of radius rr from b0 to b1, facing in (toward the stage) or out
    const drum = (g: G, rr: number, b0: number, b1: number, inward: boolean, v0: number, v1: number, k?: THREE.Color) => {
      for (let i = 0; i < SEG; i++) {
        const t0 = (Math.PI * i) / SEG, t1 = (Math.PI * (i + 1)) / SEG, tm = (t0 + t1) / 2, sgn = inward ? -1 : 1;
        g.quad(pt(rr, t0, b0), pt(rr, t1, b0), pt(rr, t1, b1), pt(rr, t0, b1), [1 - i / SEG, v0], [1 - (i + 1) / SEG, v0], [1 - (i + 1) / SEG, v1], [1 - i / SEG, v1], H(sgn * Math.cos(tm), sgn * Math.sin(tm), 0), k);
      }
    };
    // inside: every ring a stripe of the glow map (v = which ring), so the washes roll from ring to ring at night
    const In = new G(), NS = 6, sv = (s: number, t: number) => (s + 0.08 + t * 0.84) / NS;
    for (let k = 0; k < 5; k++) {
      drum(In, RS[k + 1], BS[k], BS[k + 1], true, sv(k, 0), sv(k, 1));
      if (k > 0) ring(In, RS[k + 1], RS[k], BS[k], 1, sv(k, 0.2), sv(k, 0.9));
    }
    for (let i = 0; i < SEG; i++) { // the back of the dome
      const t0 = (Math.PI * i) / SEG, t1 = (Math.PI * (i + 1)) / SEG;
      In.tri(V(0, BS[5], 0), pt(RS[5], t0, BS[5]), pt(RS[5], t1, BS[5]), [0.5, sv(5, 0)], [1 - i / SEG, sv(5, 1)], [1 - (i + 1) / SEG, sv(5, 1)], H(0, 0, 1));
    }
    const [gc, gg] = canvas(8, 192, true), WASH = ['#ff3a7a', '#ff9a2a', '#ffe64a', '#3aff9a', '#3a8aff', '#b04aff'];
    const grad = gg.createLinearGradient(0, 0, 0, 192); WASH.forEach((c, i) => grad.addColorStop(1 - (i + 0.5) / NS, c));
    gg.fillStyle = grad; gg.fillRect(0, 0, 8, 192);
    const washT = tex(gc, true); washT.wrapS = THREE.ClampToEdgeWrapping;
    const washM = new THREE.MeshStandardMaterial({ color: '#f4f2ee', roughness: 0.7, emissive: '#ffffff', emissiveMap: washT, emissiveIntensity: 0 });
    const inside = In.build(washM, shadow); inside.userData.keep = true; // left out of the merge: its glow rolls
    let glowOn = 0;
    inside.onBeforeRender = () => { if (glowOn > 0) washT.offset.y = (performance.now() / 24000) % 1; };
    wash.set = (n) => { glowOn = n; washM.emissiveIntensity = n * 1.15; };
    root.add(inside);
    // the outer arch's face, with the name along the top
    const [ac, ag] = canvas(2048, 112), [al, alg] = canvas(2048, 112);
    ag.fillStyle = '#f3f1eb'; ag.fillRect(0, 0, 2048, 112); alg.fillStyle = '#ffd6e6'; alg.fillRect(0, 0, 2048, 112);
    const NAME = 'OVERTON PARK SHELL';
    for (const ctx of [ag, alg]) {
      ctx.fillStyle = '#26282a'; ctx.font = '700 74px Georgia, "Times New Roman", serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      [...NAME].forEach((ch, i) => ctx.fillText(ch, 2048 * (0.255 + (0.49 * (i + 0.5)) / NAME.length), 58));
    }
    const Af = new G(); ring(Af, RS[1], RS[0], BS[0], 1, 0, 1);
    root.add(Af.build(lit({ map: tex(ac), emissiveMap: tex(al), roughness: 0.75 }, 0.35), shadow));
    // outside: the dome stepping down over the back building
    const EXT: [number, number, number][] = [[10.4, 13, 10.2], [9.7, 10.2, 7.4], [9.0, 7.4, 4.6], [8.2, 4.6, 0.4]];
    EXT.forEach(([rr, b0, b1], i) => { drum(St, rr, b0, b1, false, 0, 1, i % 2 ? WHITE2 : WHITE); if (i < 3) ring(St, EXT[i + 1][0], rr, b1, -1, 0, 1); });
    for (let i = 0; i < SEG; i++) { const t0 = (Math.PI * i) / SEG, t1 = (Math.PI * (i + 1)) / SEG; St.tri(V(0, 0.4, 0), pt(8.2, t0, 0.4), pt(8.2, t1, 0.4), [0, 0], [1, 0], [0, 1], H(0, 0, -1), WHITE2); }
    // the arches are solid where they stand: each step from the stage out to the outer arch
    for (let k = 0; k < 5; k++) for (const s of [-1, 1]) { const a0 = RS[k + 1] + 0.1, a1 = 10.6; solid(s > 0 ? a0 : -a1, s > 0 ? a1 : -a0, BS[k + 1], BS[k], 12); }

    // ---------- the back building: white stucco, taller ends, the X windows, the green door and twin stairs
    box(St, -15, 15, 0, 4.8, 0, 7.2, WHITE);
    for (const s of [-1, 1]) box(St, s < 0 ? -15.3 : 11.3, s < 0 ? -11.3 : 15.3, -0.15, 5.4, 0, 8.6, WHITE2);
    box(St, -11.3, 11.3, -0.12, 0.2, 7.2, 0.35, WHITE2); // the coping
    solid(-15.3, 15.3, -0.2, 4.9, 9);
    {
      const [bc, bg] = canvas(1024, 256), sx = 1024 / 22.6, sy = 256 / 7.2, X = (a: number) => (a + 11.3) * sx, Y = (y: number) => (7.2 - y) * sy;
      bg.fillStyle = '#efebe2'; bg.fillRect(0, 0, 1024, 256);
      for (let i = 0; i < 2500; i++) { bg.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.05)'; bg.fillRect(r() * 1024, r() * 256, 2, 2); }
      bg.fillStyle = '#cfcabe'; bg.fillRect(0, Y(0.55), 1024, 256 - Y(0.55));
      const win = (a: number, y: number, w: number, h: number) => {
        bg.fillStyle = '#d8d3c8'; bg.fillRect(X(a - w / 2) - 3, Y(y + h) - 3, w * sx + 6, h * sy + 6);
        bg.fillStyle = '#39454a'; bg.fillRect(X(a - w / 2), Y(y + h), w * sx, h * sy);
        bg.strokeStyle = '#f2efe8'; bg.lineWidth = 3; bg.beginPath();
        bg.moveTo(X(a - w / 2), Y(y + h)); bg.lineTo(X(a + w / 2), Y(y)); bg.moveTo(X(a + w / 2), Y(y + h)); bg.lineTo(X(a - w / 2), Y(y)); bg.stroke();
        bg.strokeRect(X(a - w / 2), Y(y + h), w * sx, h * sy);
      };
      for (const a of [-9.6, -7.6, -5.6, -3.6, 3.6, 5.6, 7.6, 9.6]) win(a, 4.2, 1.1, 1.1);
      for (const a of [-8.6, -5.6, 5.6, 8.6]) win(a, 1.2, 0.9, 1.0);
      bg.fillStyle = '#e4e0d6'; bg.fillRect(X(-1.2), Y(5.0), 2.4 * sx, 2.8 * sy); // the door's surround
      bg.fillStyle = '#4f9a48'; bg.fillRect(X(-0.75), Y(4.6), 1.5 * sx, 2.4 * sy);
      bg.fillStyle = '#3c7a37'; bg.fillRect(X(-0.65), Y(4.4), 1.3 * sx, 0.9 * sy); bg.fillRect(X(-0.65), Y(3.3), 1.3 * sx, 0.9 * sy);
      const Bk = new G(); Bk.wall(P(11.3, -0.04), P(-11.3, -0.04), 0, 7.2, Wd(F, 0, -1) as P2, 0, 1, 0, 1);
      root.add(Bk.build(new THREE.MeshStandardMaterial({ map: tex(bc), roughness: 0.9 }), shadow));
      // the landing and the twin stairs down to the drive, the black rails
      box(St, -2.1, 2.1, -1.9, -0.05, 0, 2.2, WHITE2); fl(rect(-2.1, 2.1, -1.9, -0.05), 2.2);
      for (const s of [-1, 1]) {
        for (let k = 0; k < 8; k++) {
          const a0 = 2.1 + k * 0.55, a1 = a0 + 0.55, h = (2.2 * (8 - k)) / 9;
          box(St, s > 0 ? a0 : -a1, s > 0 ? a1 : -a0, -1.6, -0.2, 0, h, WHITE2); fl(rect(s > 0 ? a0 : -a1, s > 0 ? a1 : -a0, -1.6, -0.2), h);
        }
        beam(Mt, V(s * 2.1, -1.65, 3.15), V(s * 6.5, -1.65, 1.0), 0.06, 0.06, BLACK);
        beam(Mt, V(s * 6.5, -1.65, 0), V(s * 6.5, -1.65, 1.0), 0.06, 0.06, BLACK);
      }
      beam(Mt, V(-2.1, -1.88, 3.15), V(2.1, -1.88, 3.15), 0.06, 0.06, BLACK);
      for (const a of [-2.1, -0.7, 0.7, 2.1]) beam(Mt, V(a, -1.88, 2.2), V(a, -1.88, 3.15), 0.05, 0.05, BLACK);
    }

    // ---------- the wings: angled white walls with roll-up doors, LED screens and the tall fins
    {
      const [dc, dg] = canvas(256, 332);
      dg.fillStyle = '#f0ede5'; dg.fillRect(0, 0, 256, 332);
      const sx = 256 / 6, sy = 332 / 7.8;
      dg.fillStyle = '#d9d6ce'; dg.fillRect(1.15 * sx, 332 - 4.5 * sy, 3.7 * sx, 4.5 * sy);
      dg.fillStyle = '#c4c1b9'; for (let y = 332 - 4.5 * sy; y < 332; y += 6) dg.fillRect(1.15 * sx, y, 3.7 * sx, 1.5);
      dg.fillStyle = '#b7b3aa'; dg.fillRect(1.05 * sx, 332 - 4.7 * sy, 3.9 * sx, 0.2 * sy);
      const doorM = new THREE.MeshStandardMaterial({ map: tex(dc), roughness: 0.85 });
      const [sc, sg] = canvas(256, 176, true);
      const sgr = sg.createLinearGradient(0, 0, 256, 176); sgr.addColorStop(0, '#0a5aa8'); sgr.addColorStop(1, '#16b4e0'); sg.fillStyle = sgr; sg.fillRect(0, 0, 256, 176);
      sg.fillStyle = '#ffffff'; sg.textAlign = 'center'; sg.font = '900 40px Arial, Helvetica, sans-serif'; sg.fillText('MEMPHYS', 128, 70); sg.fillText('WATER', 128, 112);
      sg.font = '700 17px Arial, Helvetica, sans-serif'; sg.fillText('STAY HYDRATED AT THE SHELL', 128, 148);
      sg.fillStyle = '#111'; sg.fillRect(0, 0, 256, 5); sg.fillRect(0, 171, 256, 5); sg.fillRect(0, 0, 5, 176); sg.fillRect(251, 0, 5, 176);
      const scrT = tex(sc), scrM = lit({ map: scrT, emissiveMap: scrT, roughness: 0.4 }, 0.8, 0.45);
      const Dg = new G();
      for (const s of [-1, 1]) {
        const ang = s * 0.42, Fw = FA(s * 13.5, 8.4, ang);
        St.box(Fw, 0, 0, 0, 6, 7.8, 7, WHITE);
        St.box(Fw, s * 3.15, 1.6, 0, 0.4, 9.6, 4.2, WHITE2); // the fin
        Dg.wall(W(Fw, -3, 3.52), W(Fw, 3, 3.52), 0, 7.8, [Fw.nx, Fw.nz], 0, 1, 0, 1);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.3), scrM); const [x, z] = W(Fw, 0, 3.58); m.position.set(x, 6.1, z); m.rotation.y = Math.atan2(Fw.nx, Fw.nz); root.add(m);
        C.addPoly([...W(Fw, -3.2, -3.5), ...W(Fw, 3.4, -3.5), ...W(Fw, 3.4, 3.6), ...W(Fw, -3.2, 3.6)], 10);
      }
      root.add(Dg.build(doorM, shadow));
    }

    // ---------- the stage: the deck under the arches with its curved apron
    {
      const poly: P2[] = [[-12, 5], [12, 5], [12, 14.5]];
      for (let i = 1; i < 16; i++) { const f = (Math.PI * i) / 16; poly.push([12 * Math.cos(f), 14.5 + 4.6 * Math.sin(f)]); }
      poly.push([-12, 14.5]);
      const top = col('#8d877c'), side = col('#5a5650');
      for (let i = 0; i < poly.length; i++) {
        const j = (i + 1) % poly.length;
        St.tri(V(0, 10, 1.2), V(...poly[i], 1.2), V(...poly[j], 1.2), [0, 0], [1, 0], [0, 1], [0, 1, 0], top);
        if (i > 1) { const [x0, z0] = P(...poly[i]), [x1, z1] = P(...poly[j]), nx = z1 - z0, nz = -(x1 - x0), cxm = (x0 + x1) / 2 - P(0, 10)[0], czm = (z0 + z1) / 2 - P(0, 10)[1]; St.wall([x0, z0], [x1, z1], 0, 1.2, (nx * cxm + nz * czm > 0 ? [nx, nz] : [-nx, -nz]) as P2, 0, 1, 0, 1, side); }
      }
      fl(poly.flatMap(([a, b]) => P(a, b)), 1.2);
      // the steps up at the apron's corners
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
        const a0 = s * (12.2 + (2 - k) * 0.45), a1 = a0 + s * 0.45, h = 0.3 * (k + 1);
        box(St, Math.min(a0, a1), Math.max(a0, a1), 13.4, 15.2, 0, h, side); fl(rect(Math.min(a0, a1), Math.max(a0, a1), 13.4, 15.2), h);
      }
    }

    // ---------- the dance floor and the lawn bowl
    {
      const fill = (g: G, poly: P2[], y: number, k: THREE.Color, uS: number) => {
        const tris = THREE.ShapeUtils.triangulateShape(poly.map(([a, b]) => new THREE.Vector2(a, b)), []);
        for (const [i, j, l] of tris) g.tri(V(...poly[i], y), V(...poly[j], y), V(...poly[l], y), [poly[i][0] / uS, poly[i][1] / uS], [poly[j][0] / uS, poly[j][1] / uS], [poly[l][0] / uS, poly[l][1] / uS], [0, 1, 0], k);
      };
      const [pc, pg] = canvas(128, 128); pg.fillStyle = '#c9c4b8'; pg.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 600; i++) { pg.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.08)'; pg.fillRect(r() * 128, r() * 128, 2, 2); }
      pg.fillStyle = '#a9a498'; pg.fillRect(0, 0, 128, 2); pg.fillRect(0, 0, 2, 128);
      const Dn = new G(); fill(Dn, [[-17, 11.5], [17, 11.5], [20.5, 22], [23, 30.5], [-23, 30.5], [-20.5, 22]], 0.06, WHITE, 3);
      root.add(Dn.build(new THREE.MeshStandardMaterial({ map: tex(pc, true), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })));
      const [lc, lg] = canvas(128, 128); lg.fillStyle = '#5a7f3a'; lg.fillRect(0, 0, 128, 128); lg.fillStyle = '#618a40'; lg.fillRect(0, 0, 64, 128);
      for (let i = 0; i < 1800; i++) { lg.fillStyle = r() < 0.5 ? 'rgba(30,50,15,0.22)' : 'rgba(200,230,140,0.13)'; lg.fillRect(r() * 128, r() * 128, 1, 2); }
      const Lw = new G(); fill(Lw, [[-23, 30.4], [23, 30.4], [35, 50], [38, 70], [36, 93], [16, 88.5], [0, 82.5], [-20, 74.5], [-36, 66], [-42, 54], [-29.5, 41]], 0.04, WHITE, 9);
      root.add(Lw.build(new THREE.MeshStandardMaterial({ map: tex(lc, true), roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
      // the walks: up the middle, around the bowl, across it, out to Museum Dr
      const Pa = new G(), walk = col('#cdc7b9');
      const path = (pts: P2[], w: number) => {
        for (let i = 0; i + 1 < pts.length; i++) {
          const [a0, b0] = pts[i], [a1, b1] = pts[i + 1], L = Math.hypot(a1 - a0, b1 - b0), na = (-(b1 - b0) / L) * (w / 2), nb = ((a1 - a0) / L) * (w / 2);
          const e0 = i > 0 ? 0.6 : 0, e1 = i + 2 < pts.length ? 0.6 : 0, da = ((a1 - a0) / L), db = ((b1 - b0) / L);
          Pa.quad(V(a0 + na - da * e0, b0 + nb - db * e0, 0.08), V(a1 + na + da * e1, b1 + nb + db * e1, 0.08), V(a1 - na + da * e1, b1 - nb + db * e1, 0.08), V(a0 - na - da * e0, b0 - nb - db * e0, 0.08), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], walk);
        }
      };
      path([[0, 30], [0, 88]], 2.6);
      path([[-22, 30], [-30, 42], [-38, 55], [-33, 66], [-18, 75], [0, 83]], 2);
      path([[22, 30], [33, 47], [36, 66], [34, 86], [18, 89], [0, 84]], 2);
      path([[-37, 55], [35, 55]], 1.8);
      root.add(Pa.build(flatM(-5)));
      // the black benches facing the stage, both sides of the walk
      for (const b of [34, 38.5]) for (const s of [-1, 1]) for (let k = 0; k < 6; k++) {
        const a = s * (3.6 + k * 3.25), Fb = FA(a, b);
        Mt.box(Fb, 0, 0, 0.42, 2.4, 0.07, 0.48, BLACK); Mt.box(Fb, 0, 0.24, 0.5, 2.4, 0.42, 0.05, BLACK);
        for (const u of [-1.05, 0, 1.05]) Mt.box(Fb, u, 0, 0, 0.06, 0.42, 0.44, BLACK);
        solid(a - 1.2, a + 1.2, b - 0.26, b + 0.28, 0.95);
      }
      // lamp posts along the walk
      const lampM = lit({ color: '#f5f0e0' }, 1.5);
      for (const b of [44, 60, 72, 82]) for (const s of [-1, 1]) {
        const [x, z] = P(s * 2.1, b);
        Mt.cyl(x, 0, z, 0.09, 0.06, 4.2, 6, BLACK);
        const g = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.48, 0.34), lampM); g.position.set(x, 4.45, z); root.add(g);
        C.addCircle(x, z, 0.25);
      }
    }

    // ---------- the light and speaker towers either side of the dance floor
    {
      const headM = lit({ color: '#30302e' }, 2.2);
      for (const s of [-1, 1]) {
        const a0 = s * 19.5, b0 = 17;
        box(St, a0 - 0.75, a0 + 0.75, b0 - 0.75, b0 + 0.75, 0, 0.6, col('#b9b4aa'));
        const cs: P2[] = [[-0.28, -0.28], [0.28, -0.28], [0.28, 0.28], [-0.28, 0.28]];
        for (const [da, db] of cs) beam(Mt, V(a0 + da, b0 + db, 0.6), V(a0 + da, b0 + db, 13), 0.07, 0.07, STEEL);
        for (let y = 1.2; y < 12.6; y += 1.2) for (let e = 0; e < 4; e++) { const [p0, p1] = [cs[e], cs[(e + 1) % 4]]; beam(Mt, V(a0 + p0[0], b0 + p0[1], y), V(a0 + p1[0], b0 + p1[1], y + 0.6), 0.04, 0.04, STEEL); }
        // the speakers hung toward the lawn, the lights on the cross arm, pointed at the stage
        const Fs = FA(a0, b0 + 0.75, -s * 0.35);
        Mt.box(Fs, 0, 0.4, 8.2, 1.1, 2.6, 0.9, BLACK);
        Mt.box(FA(a0, b0), 0, 0, 12.9, 2.6, 0.12, 0.3, STEEL); Mt.box(FA(a0, b0), 0, 0, 13.9, 2.6, 0.12, 0.3, STEEL);
        for (const u of [-1, -0.33, 0.33, 1]) for (const y of [13.15, 13.6]) {
          const g = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), headM); const [x, z] = W(FA(a0, b0), u, -0.1); g.position.set(x, y, z); root.add(g);
        }
        const [x, z] = P(a0, b0); C.addCircle(x, z, 0.9);
      }
    }

    // ---------- the west side: the concessions annex, the restrooms, the BAR on the lawn
    {
      const awn = (a0: number, a1: number, b: number, y: number, out: number, k: THREE.Color, dirA = 0) => {
        if (dirA) { St.quad(V(b, a0, y), V(b, a1, y), V(b + dirA * out, a1, y - 0.5), V(b + dirA * out, a0, y - 0.5), [0, 0], [1, 0], [1, 1], [0, 1], H(dirA * 0.3, 1, 0), k); return; }
        St.quad(V(a0, b, y), V(a1, b, y), V(a1, b + out, y - 0.5), V(a0, b + out, y - 0.5), [0, 0], [1, 0], [1, 1], [0, 1], H(0, 1, 0.3), k);
      };
      const glass = col('#33403f');
      // concessions, facing the dance floor
      box(St, -27, -17, 5, 15, 0, 4.6, WHITE); box(St, -27.1, -16.9, 4.9, 15.1, 4.1, 0.5, GREEN); solid(-27, -17, 5, 15, 5);
      for (const a of [-25, -22, -19]) box(St, a - 1.1, a + 1.1, 15, 15.06, 1.0, 1.4, glass);
      awn(-27, -17, 15.1, 3.4, 1.6, GREEN);
      sign(textCut('CONCESSIONS', '#f4f1e8', '900 64px Arial, Helvetica, sans-serif', 512, 96), FA(-22, 15.13), 0, 0, 4.35, 4.8, 0.45, 0.7);
      // restrooms
      box(St, -37, -29, 7, 15, 0, 3.4, WHITE2); solid(-37, -29, 7, 15, 4);
      for (const a of [-35, -31]) box(St, a - 0.55, a + 0.55, 15, 15.05, 0, 2.2, GREEN);
      sign(textCut('RESTROOMS', '#26282a', '900 64px Arial, Helvetica, sans-serif', 512, 96), FA(-33, 15.08), 0, 0, 2.8, 3.6, 0.5, 0.3);
      // the BAR on the west edge of the lawn, its counter toward the stage and the lawn
      box(St, -39, -32, 26, 37, 0, 3.6, WHITE); box(St, -39.1, -31.9, 25.9, 37.1, 3.2, 0.45, GREEN); solid(-39, -32, 26, 37, 4.5);
      box(St, -31.98, -31.9, 27, 36, 1.0, 1.3, glass);
      awn(27, 36, -31.9, 3.0, 1.7, GREEN, 1);
      const Fb = FA(-31.86, 31.5, Math.PI / 2);
      sign(textCut('BAR', '#f4f1e8', '900 90px Arial, Helvetica, sans-serif', 256, 112), Fb, 0, 0, 3.42, 2.2, 0.4, 0.9);
    }

    // ---------- the east side: the SHELL BAR, the food trucks in the lot, string lights, picnic tables
    {
      box(St, 25, 31, 16, 23, 0, 3.4, WHITE); box(St, 24.9, 31.1, 15.9, 23.1, 3.0, 0.45, GREEN); solid(25, 31, 16, 23, 4.2);
      box(St, 24.94, 25.0, 17, 22, 1.0, 1.2, col('#33403f'));
      sign(textCut('SHELL BAR', '#f4f1e8', '900 76px Arial, Helvetica, sans-serif', 512, 112), FA(24.86, 19.5, -Math.PI / 2), 0, 0, 3.22, 3.4, 0.42, 0.9);
      const NAMES: [string, string, string][] = [['RIVER RIBS', '#c63a26', '#f2d24a'], ['TACO LOOP', '#2a7fc4', '#ffffff'], ['SNO BALL BUS', '#e8a81e', '#2a2a2a']];
      const spots: P2[] = [[24, -1], [31.5, -3.5], [39, -6]];
      spots.forEach(([a, b], i) => {
        const [x, z] = P(a, b); if (!offStreet(x, z, 1)) return;
        const Ft = FA(a, b), [nm, body, ink] = NAMES[i], K = col(body);
        St.box(Ft, -0.7, 0, 0.55, 4.8, 2.8, 2.3, K); St.box(Ft, 2.4, 0, 0.55, 1.5, 1.9, 2.2, K);
        St.box(Ft, 3.12, 0, 1.6, 0.06, 0.7, 2.0, col('#2c3a40')); // windshield
        St.box(Ft, -0.9, 1.16, 1.5, 2.8, 1.0, 0.05, col('#2a2622')); // the serving window
        St.quad(V(a - 2.4, b + 1.16, 2.7), V(a + 0.6, b + 1.16, 2.7), V(a + 0.6, b + 2.3, 2.45), V(a - 2.4, b + 2.3, 2.45), [0, 0], [1, 0], [1, 1], [0, 1], H(0, 1, 0.2), col(ink));
        for (const [u, n] of [[-2.2, -1], [-2.2, 1], [2.4, -1], [2.4, 1]]) Mt.box(Ft, u, n * 1.05, 0, 0.8, 0.75, 0.3, BLACK);
        sign(textCut(nm, ink, '900 70px Arial, Helvetica, sans-serif', 512, 96, body), Ft, -0.7, 1.2, 2.95, 3.6, 0.6, 0.5);
        solid(a - 3.2, a + 3.2, b - 1.3, b + 1.3, 3.5);
      });
      // picnic tables between the trucks and the bar
      for (const [a, b] of [[27, 7], [33, 5], [39, 3]] as P2[]) {
        const Ft = FA(a, b); Wd2.box(Ft, 0, 0, 0.7, 1.9, 0.07, 0.8, col('#8a6a46'));
        for (const n of [-0.65, 0.65]) Wd2.box(Ft, 0, n, 0.42, 1.9, 0.06, 0.3, col('#7a5c3c'));
        for (const u of [-0.8, 0.8]) Wd2.box(Ft, u, 0, 0, 0.08, 0.7, 1.5, col('#6a4e32'));
        solid(a - 1, a + 1, b - 0.85, b + 0.85, 0.9);
      }
      // the string of lights across the concourse
      const bulbM = lit({ color: '#fff4d0' }, 2.0), Bl = new G();
      const p0 = V(20, 4, 4.6), p1 = V(42, -2, 4.6);
      for (const p of [p0, p1]) { Mt.cyl(p[0], 0, p[2], 0.07, 0.07, 4.8, 6, BLACK); C.addCircle(p[0], p[2], 0.2); }
      for (let i = 0; i <= 24; i++) {
        const t = i / 24, x = p0[0] + (p1[0] - p0[0]) * t, z = p0[2] + (p1[2] - p0[2]) * t, y = 4.6 - Math.sin(Math.PI * t) * 0.9;
        Bl.box({ ox: x, oz: z, ux: 1, uz: 0, nx: 0, nz: 1 }, 0, 0, y - 0.18, 0.14, 0.18, 0.14);
      }
      root.add(Bl.build(bulbM));
    }

    // ---------- the boardwalk decks: wooden plank floors with a rail around three sides
    {
      const [wc, wg] = canvas(128, 128); wg.fillStyle = '#9a7650'; wg.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 128; y += 16) { wg.fillStyle = 'rgba(40,25,10,0.5)'; wg.fillRect(0, y, 128, 2); wg.fillStyle = `rgba(255,230,190,${0.05 + r() * 0.08})`; wg.fillRect(0, y + 2, 128, 14); }
      const Dk = new G(), rail = col('#6e5236'), skirt = col('#5e4530');
      const deck = (a0: number, a1: number, b0: number, b1: number, open: 'a0' | 'a1' | 'b0' | 'b1') => {
        const h = 0.45;
        Dk.quad(V(a0, b0, h), V(a1, b0, h), V(a1, b1, h), V(a0, b1, h), [a0 / 2, b0 / 2], [a1 / 2, b0 / 2], [a1 / 2, b1 / 2], [a0 / 2, b1 / 2], [0, 1, 0]);
        box(Wd2, a0, a1, b0, b1, 0, h - 0.02, skirt);
        fl(rect(a0, a1, b0, b1), h);
        const edges: [string, P2, P2][] = [['b0', [a0, b0], [a1, b0]], ['a1', [a1, b0], [a1, b1]], ['b1', [a1, b1], [a0, b1]], ['a0', [a0, b1], [a0, b0]]];
        for (const [nm, p, q] of edges) {
          if (nm === open) { // a step up on the open side, the length of it
            const ia = nm[0] === 'a', out = nm === 'a0' || nm === 'b0' ? -1 : 1, c0 = ia ? p[0] : p[1];
            const s0 = c0, s1 = c0 + out * 0.6;
            const r2 = ia ? rect(Math.min(s0, s1), Math.max(s0, s1), Math.min(p[1], q[1]), Math.max(p[1], q[1])) : rect(Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(s0, s1), Math.max(s0, s1));
            if (ia) box(Wd2, Math.min(s0, s1), Math.max(s0, s1), Math.min(p[1], q[1]), Math.max(p[1], q[1]), 0, 0.22, skirt); else box(Wd2, Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(s0, s1), Math.max(s0, s1), 0, 0.22, skirt);
            fl(r2, 0.22); continue;
          }
          const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 1.8));
          for (let i = 0; i <= n; i++) { const t = i / n, a = p[0] + (q[0] - p[0]) * t, b = p[1] + (q[1] - p[1]) * t; beam(Wd2, V(a, b, h), V(a, b, h + 1.05), 0.12, 0.12, rail); }
          beam(Wd2, V(...p, h + 1.0), V(...q, h + 1.0), 0.14, 0.08, rail); beam(Wd2, V(...p, h + 0.5), V(...q, h + 0.5), 0.1, 0.05, rail);
          const [x0, z0] = P(...p), [x1, z1] = P(...q), dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, nx = -dz / l * 0.1, nz = dx / l * 0.1;
          C.addPoly([x0 + nx, z0 + nz, x1 + nx, z1 + nz, x1 - nx, z1 - nz, x0 - nx, z0 - nz], h + 1.1);
        }
      };
      deck(39, 47, 43, 57, 'a0'); // the big deck on the east edge of the lawn
      deck(-16, -6, 79, 84, 'b0'); // the community decks along Museum Dr
      deck(24, 33, 90, 95.5, 'b0');
      root.add(Dk.build(new THREE.MeshStandardMaterial({ map: tex(wc, true), roughness: 0.9 }), shadow));
    }

    // ---------- the steel arch of welded car frames by Museum Dr, looking up the lawn at the Shell
    {
      const ca = 42, cb = 84, toS = Math.atan2(0 - ca, 12 - cb), Fs = FA(ca, cb, toS), K = col('#1d1e20'), Sc = new G(), rs = rng(66);
      const NI = 10, NJ = 3, R0 = 4.3, node: number[][][] = [];
      for (let i = 0; i <= NI; i++) {
        node.push([]);
        for (let j = 0; j <= NJ; j++) {
          const th = (Math.PI * i) / NI + (i > 0 && i < NI ? (rs() - 0.5) * 0.18 : 0), rr = R0 + (rs() - 0.5) * 0.9, d = -1.7 + (3.4 * j) / NJ + (rs() - 0.5) * 0.5;
          const [x, z] = W(Fs, rr * Math.cos(th), d); node[i].push([x, i === 0 || i === NI ? 0 : rr * Math.sin(th) * 1.15, z]);
        }
      }
      const fr = (p: number[], q: number[]) => beam(Sc, p, q, 0.3, 0.2, K);
      for (let i = 0; i <= NI; i++) for (let j = 0; j <= NJ; j++) {
        if (i < NI) fr(node[i][j], node[i + 1][j]);
        if (j < NJ && rs() < 0.8) fr(node[i][j], node[i][j + 1]);
        if (i < NI && j < NJ && rs() < 0.55) fr(node[i][j], node[i + 1][j + 1]);
        if (i < NI && j > 0 && rs() < 0.35) fr(node[i][j], node[i + 1][j - 1]);
      }
      for (let k = 0; k < 14; k++) { // the kinked frame rails poking out of the weave
        const i = 1 + Math.floor(rs() * (NI - 1)), j = Math.floor(rs() * (NJ + 1)), p = node[i][j];
        const q = [p[0] + (rs() - 0.5) * 2.2, Math.max(0.3, p[1] + (rs() - 0.3) * 1.6), p[2] + (rs() - 0.5) * 2.2]; fr(p, q);
      }
      root.add(Sc.build(vcM({ roughness: 0.55, metalness: 0.55 }), shadow));
      for (const i of [0, NI]) for (const n of node[i]) C.addCircle(n[0], n[2], 0.45);
    }

    // ---------- the big trees around the bowl
    {
      const spots: P2[] = [[-46, 36], [-52, 48], [-47, 62], [-44, 20], [-56, 30], [46, 36], [50, 64], [44, 76], [48, 92], [52, 50],
        [-28, 82], [8, 94], [-24, -4], [24, -18], [-36, 0], [56, 24], [-58, 62], [-2, 92]];
      const trees: { x: number; z: number; kind: Species; scale: number; yaw: number; tint: number }[] = [];
      for (const [a, b] of spots) {
        const [x, z] = P(a + (r() - 0.5) * 3, b + (r() - 0.5) * 3);
        if (!offStreet(x, z, 3) || !C.free(x - 1.5, z - 1.5, x + 1.5, z + 1.5)) continue;
        const q = r(); trees.push({ x, z, kind: q < 0.75 ? 'oak' : 'magnolia', scale: 1.1 + q * 0.5, yaw: q * 90, tint: (q * 5.3) % 1 });
        C.addCircle(x, z, 0.8);
      }
      for (const me of makeTreeKit(lowSpec).bake(trees, shadow)) root.add(me);
    }
  }

  // ---------- the gates at Poplar & Tucker: the two limestone piers either side of the park drive, their
  // balustrades and urns, the small median island just inside
  {
    const ken = D.roads.filter((rd) => rd.n === 'Kenilworth Place' && rd.o).map((rd) => rd.p);
    const near = ken.some((p) => { for (let i = 0; i < p.length; i += 2) if (Math.hypot(p[i] - 349, p[i + 1] + 1361) < 3) return true; return false; });
    if (near) {
      const Gs = new G(), STONE = col('#d9d1bf'), STONE2 = col('#cbc2ae'), BRONZE = col('#3a3226');
      const nx0 = 0.1099, nz0 = 0.9939; // facing Poplar
      const pier = (x: number, z: number, out: number) => {
        const Fp = frameN(x, z, nx0, nz0);
        Gs.box(Fp, 0, 0, 0, 2.8, 0.5, 2.8, STONE2);
        Gs.box(Fp, 0, 0, 0.5, 2.3, 3.6, 2.3, STONE);
        Gs.box(Fp, 0, 0, 0.5, 2.5, 0.35, 2.5, STONE2);
        for (const [du, dn] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { // the plaque on each face, in a raised frame
          const fu = du * 1.15, fn = dn * 1.15;
          Gs.box(Fp, fu + du * 0.02, fn + dn * 0.02, 1.35, du ? 0.06 : 1.35, 2.0, dn ? 0.06 : 1.35, STONE2);
          Gs.box(Fp, fu + du * 0.05, fn + dn * 0.05, 1.5, du ? 0.06 : 1.0, 1.7, dn ? 0.06 : 1.0, BRONZE);
        }
        Gs.box(Fp, 0, 0, 4.1, 2.65, 0.32, 2.65, STONE2); // the cornice
        // the small pediments on each face: two gables crossed over the top
        for (const ridgeN of [true, false]) for (const e of Gs.gable(Fp, -1.2, 1.2, -1.2, 1.2, 4.42, 0.55, 0.05, ridgeN, STONE, 1)) Gs.tri(e.v[0], e.v[1], e.v[2], [0, 0], [1, 0], [0.5, 1], e.n, STONE);
        Gs.box(Fp, 0, 0, 4.42, 1.5, 0.75, 1.5, STONE2); // the stepped top
        Gs.box(Fp, 0, 0, 5.17, 1.05, 0.3, 1.05, STONE);
        Gs.box(Fp, 0, 0, 5.47, 0.75, 0.22, 0.75, STONE2);
        // the eagle, wings half up, looking out over Poplar
        const E = (u: number, n: number, y: number) => { const [ex, ez] = W(Fp, u, n); return [ex, y, ez]; };
        beam(Gs, E(0, -0.18, 5.75), E(0, 0.12, 6.45), 0.36, 0.42, STONE);
        Gs.box(frameN(...W(Fp, 0, 0.2), nx0, nz0), 0, 0, 6.42, 0.2, 0.24, 0.26, STONE);
        Gs.box(frameN(...W(Fp, 0, 0.36), nx0, nz0), 0, 0, 6.47, 0.08, 0.08, 0.14, STONE2);
        for (const s of [-1, 1]) beam(Gs, E(s * 0.12, -0.05, 6.15), E(s * 0.7, -0.2, 6.75), 0.5, 0.07, STONE);
        beam(Gs, E(0, -0.2, 5.85), E(0, -0.55, 5.7), 0.3, 0.06, STONE);
        C.addCircle(x, z, 1.55);
        // the balustrade running off away from the drive, the end block and urn
        const L = 7.2, B0 = 1.4 * out, B1 = (1.4 + L) * out, mid = (B0 + B1) / 2;
        Gs.box(Fp, mid, -0.3, 0, L, 0.28, 0.55, STONE2);
        Gs.box(Fp, mid, -0.3, 0.86, L, 0.14, 0.5, STONE);
        const [ux, uz] = W(Fp, B1 + out * 0.4, -0.3);
        Gs.box(frameN(ux, uz, nx0, nz0), 0, 0, 0, 0.75, 1.05, 0.75, STONE2);
        Gs.cyl(ux, 1.05, uz, 0.16, 0.3, 0.3, 10, STONE); Gs.cyl(ux, 1.35, uz, 0.36, 0.26, 0.35, 10, STONE); Gs.cyl(ux, 1.7, uz, 0.2, 0.05, 0.22, 10, STONE);
        const [a0x, a0z] = W(Fp, B0, -0.3), [a1x, a1z] = W(Fp, B1 + out * 0.8, -0.3);
        C.addPoly([a0x - nx0 * 0.3, a0z - nz0 * 0.3, a1x - nx0 * 0.3, a1z - nz0 * 0.3, a1x + nx0 * 0.3, a1z + nz0 * 0.3, a0x + nx0 * 0.3, a0z + nz0 * 0.3], 1.1);
        return [W(Fp, B0, -0.3), W(Fp, B1, -0.3)] as [P2, P2];
      };
      const runs = [pier(337.3, -1383.2, 1), pier(366.6, -1381.5, -1)]; // u runs west here: +1 heads off west, -1 east
      // the balusters: one cut-out band along each run, seen from both sides
      const [bc, bg] = canvas(128, 64); bg.clearRect(0, 0, 128, 64);
      for (let x = 0; x < 128; x += 16) { bg.fillStyle = '#d6ceba'; bg.beginPath(); bg.ellipse(x + 8, 36, 4.5, 14, 0, 0, Math.PI * 2); bg.fill(); bg.fillRect(x + 5, 4, 6, 60); }
      const Bs = new G();
      for (const [p, q] of runs) Bs.wall(p, q, 0.28, 0.86, [nx0, nz0], 0, Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.9, 0, 1);
      root.add(Bs.build(new THREE.MeshStandardMaterial({ map: tex(bc, true), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 })));
      // the median island between the two halves of the drive, its keep-right sign and the yellow diamond
      const Md = new G(), isl: P2[] = [[351.3, -1372.5], [352.0, -1372.6], [353.6, -1386.5], [352.9, -1386.5]];
      {
        const curb = col('#c9c4ba');
        Md.quad([isl[0][0], 0.16, isl[0][1]], [isl[1][0], 0.16, isl[1][1]], [isl[2][0], 0.16, isl[2][1]], [isl[3][0], 0.16, isl[3][1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], curb);
        for (let i = 0; i < 4; i++) { const p = isl[i], q = isl[(i + 1) % 4], cxm = (p[0] + q[0]) / 2 - 352.45, czm = (p[1] + q[1]) / 2 + 1379.5; Md.wall(p, q, 0, 0.16, [cxm, czm], 0, 1, 0, 1, curb); }
        const post = (x: number, z: number) => { Mt.cyl(x, 0.16, z, 0.04, 0.04, 2.3, 5, STEEL); };
        post(351.75, -1373.4); post(352.0, -1375.2);
        const [kc, kg] = canvas(64, 96); kg.fillStyle = '#fff'; kg.fillRect(0, 0, 64, 96); kg.strokeStyle = '#111'; kg.lineWidth = 3; kg.strokeRect(2, 2, 60, 92);
        kg.fillStyle = '#111'; kg.beginPath(); kg.moveTo(20, 80); kg.lineTo(20, 46); kg.lineTo(40, 26); kg.lineTo(30, 26); kg.lineTo(44, 10); kg.lineTo(52, 30); kg.lineTo(44, 30); kg.lineTo(28, 50); kg.lineTo(28, 80); kg.fill();
        const km = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.9), new THREE.MeshStandardMaterial({ map: tex(kc), roughness: 0.6, side: THREE.DoubleSide }));
        km.position.set(351.75, 2.05, -1373.35); km.rotation.y = Math.atan2(nx0, nz0); root.add(km);
        const dm = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55), new THREE.MeshStandardMaterial({ color: '#e8b020', roughness: 0.6, side: THREE.DoubleSide }));
        dm.position.set(352.0, 1.6, -1375.15); dm.rotation.set(0, Math.atan2(nx0, nz0), Math.PI / 4); root.add(dm);
        root.add(Md.build(vcM({ roughness: 0.9 })));
      }
      root.add(Gs.build(vcM({ roughness: 0.92 }), shadow));
    }
  }

  if (!St.empty) root.add(St.build(vcM({ roughness: 0.88 }), shadow));
  if (!Mt.empty) root.add(Mt.build(vcM({ roughness: 0.45, metalness: 0.6 }), shadow));
  if (!Wd2.empty) root.add(Wd2.build(vcM({ roughness: 0.9 }), shadow));
  return {
    root, skip, floors,
    setNight(n) {
      for (const [m, k, day] of night) m.emissiveIntensity = day + n * k;
      wash.set(n);
    },
  };
}
