// The National Civil Rights Museum at the Lorraine Motel, 450 Mulberry Street, from Jack's photos (30 Nov 2026).
// Modeled and painted in our own style; no photo pixels are used. A memorial: it keeps its real names.
//
//  the motel: two floors of rooms facing west over the courtyard, teal doors and curtained windows between tan
//    pilasters, the AC units, the second-floor balcony on teal posts with its rectangle-pattern railing, the white
//    canopy roof and gutters, the two teal stairs, the white core between 306 and 307, the wreath on the rail at 306
//  the LORRAINE MOTEL block at the south end, the museum's tan building behind and the entrance pavilion at the north
//    end with its glass, its lettering and the curved metal roof
//  out front: the parking strip behind a low tan brick wall and teal fence, the two white 1960s cars, the plaque,
//    the red brick courtyard, the lawn along Mulberry, benches, and the Lorraine sign (teal frame, red arrow, yellow
//    oval, MOTEL in five white discs, the marquee)
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import { G, col, canvas, tex, frame, W, Wd, type Fr, type P2 } from './orangemound';
import { makeVehicle } from './vehicles';

// the motel's frame: from the south end of its front line; a runs north along the rooms, b runs west, out over the
// courtyard toward Mulberry
const OX = -5259.5, OZ = -461.8, NX = -0.9576, NZ = -0.2879;
const F: Fr = frame(OX, OZ, NX, NZ);
const L = (a: number, b: number) => W(F, a, b);
const V = (a: number, b: number, y: number) => { const [x, z] = L(a, b); return [x, y, z]; };
const dirW = (da: number, db: number): P2 => Wd(F, da, db);
const LF = (a: number, b: number): Fr => { const [x, z] = L(a, b); return frame(x, z, NX, NZ); };
const at = (x: number, z: number): [number, number] => { const dx = x - OX, dz = z - OZ; return [dx * F.ux + dz * F.uz, dx * NX + dz * NZ]; };

// the map's museum and the balcony strip in front of it
export const civilRightsIds = (D: RealData) => {
  const out = new Set<number>();
  D.buildings.forEach((b, i) => {
    let a = 0, bb = 0; const n = b.p.length / 2;
    for (let k = 0; k < b.p.length; k += 2) { const [u, v] = at(b.p[k], b.p[k + 1]); a += u; bb += v; }
    a /= n; bb /= n; if (a > -3 && a < 100 && bb > -36 && bb < 18) out.add(i);
  });
  return out;
};

const A0 = 7, A1 = 46; // the room rows: 309 at the south end to 301 at the north
const CORE0 = 19, CORE1 = 22; // the white stair core between 306 and 307
const FL = 3.0, TOP = 6.0, BAL = 2.2; // the balcony floor, the roof, how deep the balcony is
const ROOMS: [number, number, number][] = []; // [a0, a1, number on the upper floor]
{
  let a = A0, n = 9;
  while (a < A1 - 0.1) { if (a >= CORE0 - 0.01 && a < CORE1) { a = CORE1; continue; } ROOMS.push([a, a + 4, n--]); a += 4; }
}

// the Dr. King memorial slab: on the low wall in front of 306, in a gap in the railing. MLK_MARKER is where it's read
// from (explore/markers.ts puts HMDB marker 296992 here, and this file draws it; the map point is up by 302)
const MLK_A = 24, MLK_B = 8.6;
export const MLK_MARKER = (() => { const [x, z] = L(MLK_A, MLK_B + 0.95), d = dirW(0, 1); return { x, z, yaw: Math.atan2(d[0], d[1]) }; })();
// the inscription as it is cut in the marble (Jack's photo, Dec 2026), line by line
export const MLK_LINES = ['MARTIN LUTHER KING, JR.', 'JAN. 15, 1929 — APR. 4, 1968', 'FOUNDING PRESIDENT', 'SOUTHERN CHRISTIAN LEADERSHIP CONFERENCE',
  '“THEY SAID ONE TO ANOTHER,', 'BEHOLD, HERE COMETH THE DREAMER…', 'LET US SLAY HIM…', 'AND WE SHALL SEE WHAT WILL BECOME OF HIS DREAMS”',
  'GENESIS 37: 19–20', 'RALPH DAVID ABERNATHY, PRESIDENT'];

export interface CivilRights { root: THREE.Group; skip: Set<number>; setNight(n: number): void }

export function buildCivilRights(D: RealData, C: Colliders, lowSpec: boolean): CivilRights {
  const root = new THREE.Group(); root.name = 'civilrights';
  const skip = civilRightsIds(D);
  if (!skip.size) return { root, skip, setNight() {} };
  const night: [THREE.MeshStandardMaterial, number][] = [], shadow = !lowSpec;
  let nF: Fr = F; // the north wing's frame (set where it's built)
  const lit = (o: THREE.MeshStandardMaterialParameters, glow = 0.85) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0, ...o }); night.push([m, glow]); return m; };
  const tan = col('#e2c696'), tanD = col('#c8a676'), white = col('#f0ede4'), teal = col('#2e7a78'), tealL = col('#58b8b0'), conc = col('#bdb6a6'), brick = col('#c89a5a');
  const S = new G(); // solid, vertex-colored
  const plane = (t: THREE.Texture, a: number, b: number, y: number, w: number, h: number, na: number, nb: number, m?: THREE.Material) => {
    const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m ?? new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }));
    const [x, z] = L(a, b), d = dirW(na, nb); me.position.set(x, y, z); me.rotation.y = Math.atan2(d[0], d[1]); root.add(me); return me;
  };

  // ---------- the room fronts, one long painted strip per floor
  const PX = 56; // pixels a meter
  const floorTex = (upper: boolean) => {
    const w = Math.ceil((A1 - A0) * PX), h = Math.ceil(FL * PX);
    const [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
    g.fillStyle = '#d8a860'; g.fillRect(0, 0, w, h); lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
    // seen from the courtyard (looking east) the rooms run north to south left to right, so the strip runs from A1
    const X = (a: number) => (A1 - a) * PX;
    // the white core
    g.fillStyle = '#f2efe6'; g.fillRect(X(CORE1), 0, (CORE1 - CORE0) * PX, h);
    if (!upper) { g.fillStyle = '#e8e4da'; g.fillRect(X(CORE1) + 30, h * 0.25, 60, h * 0.75); } // a utility door
    for (const [, a1, num] of ROOMS) {
      const x0 = X(a1);
      // the pilaster at the room's edge, orange-tan
      g.fillStyle = '#e09a48'; g.fillRect(x0, 0, 10, h);
      // the window: curtains behind glass, a dark frame; most nights a lamp on behind them
      const wx = x0 + 14, ww = 2.35 * PX, wy = h * 0.08, wh = h * 0.6;
      g.fillStyle = '#3a3a36'; g.fillRect(wx, wy, ww, wh);
      g.fillStyle = '#f2f0ea'; g.fillRect(wx + 4, wy + 4, ww - 8, wh - 8);
      g.fillStyle = 'rgba(160,150,130,0.35)'; for (let x = wx + 8; x < wx + ww - 6; x += 9) g.fillRect(x, wy + 4, 3, wh - 8); // pleats
      g.fillStyle = '#3a3a36'; g.fillRect(wx + ww / 2 - 2, wy, 4, wh);
      if (Math.sin(num * 12.9 + (upper ? 1 : 0)) > -0.2) { lg.fillStyle = '#ffdca0'; lg.fillRect(wx + 4, wy + 4, ww - 8, wh - 8); }
      // the AC unit under the window
      g.fillStyle = '#b8bcc0'; g.fillRect(wx + ww * 0.3, wy + wh + 10, ww * 0.38, h * 0.2);
      g.fillStyle = '#80868c'; for (let y = wy + wh + 14; y < wy + wh + 8 + h * 0.2; y += 5) g.fillRect(wx + ww * 0.3 + 4, y, ww * 0.38 - 8, 2);
      g.fillStyle = '#d8a860';
      // the teal door with its number
      const dx = x0 + 14 + ww + 10, dw = 0.95 * PX;
      g.fillStyle = '#5cb8a8'; g.fillRect(dx, h * 0.06, dw, h * 0.94);
      g.fillStyle = '#3e8a80'; g.fillRect(dx, h * 0.06, 3, h * 0.94); g.fillRect(dx + dw - 3, h * 0.06, 3, h * 0.94);
      g.fillStyle = '#1e2a28'; g.font = '700 15px Arial, sans-serif'; g.textAlign = 'center'; g.fillText(String((upper ? 300 : 200) + num), dx + dw / 2, h * 0.22);
      g.fillStyle = '#c8c0a0'; g.beginPath(); g.arc(dx + dw - 9, h * 0.6, 3, 0, Math.PI * 2); g.fill();
      // a little light by the door
      g.fillStyle = '#f2f0ea'; g.fillRect(dx + dw + 4, h * 0.05, 8, 10); lg.fillStyle = '#ffe8b0'; lg.fillRect(dx + dw + 4, h * 0.05, 8, 10);
    }
    return { map: tex(c), lit: tex(l) };
  };
  for (const upper of [false, true]) {
    const t = floorTex(upper), y0 = upper ? FL + 0.25 : 0, g = new G();
    g.wall(L(A1, -0.05), L(A0, -0.05), y0, y0 + FL - 0.25, dirW(0, 1), 0, 1, 0, 1);
    root.add(g.build(lit({ map: t.map, emissiveMap: t.lit }, 0.9), shadow));
  }
  // the motel's body: the rooms run back 9 m; the end walls tan
  S.box(F, (A0 + A1) / 2, -4.6, 0, A1 - A0, TOP, 9, tan);

  // ---------- the balcony: the floor on teal posts, the railing, and the white canopy over it all
  {
    S.box(F, (A0 + A1) / 2, BAL / 2 - 0.05, FL, A1 - A0 + 0.6, 0.25, BAL + 0.1, conc);
    S.box(F, (A0 + A1) / 2, BAL - 0.05, FL - 0.05, A1 - A0 + 0.6, 0.35, 0.12, white); // its white edge
    for (let a = A0 + 0.3; a <= A1; a += 4) S.box(F, a, BAL - 0.25, 0, 0.14, FL, 0.14, teal);
    // the canopy: a deep white overhang on the roof, its fascia, and a gutter
    S.box(F, (A0 + A1) / 2, 1.2, TOP - 0.15, A1 - A0 + 1.2, 0.3, 2.6, white);
    S.box(F, (A0 + A1) / 2, 2.48, TOP - 0.45, A1 - A0 + 1.2, 0.5, 0.1, white);
    for (const a of [A0 + 0.2, CORE0 + 0.4, A1 - 0.4]) S.box(F, a, 2.4, 0, 0.12, TOP - 0.4, 0.12, white); // downspouts
    // a lamp under the canopy at every door
    // the railing: the teal rectangle pattern, cut out
    const [rc, rg] = canvas(512, 128);
    rg.strokeStyle = '#2e7a78'; rg.lineWidth = 7;
    rg.strokeRect(4, 4, 504, 120); // top and bottom rails, the posts at the ends
    for (let x = 0; x < 512; x += 128) { // the interlocking rectangles
      rg.strokeRect(x + 14, 30, 70, 62); rg.strokeRect(x + 56, 52, 70, 40);
    }
    const rt = tex(rc, true); rt.repeat.set(1, 1);
    const railM = new THREE.MeshStandardMaterial({ map: rt, alphaTest: 0.5, transparent: false, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.3 });
    const Rg = new G();
    const rail = (a0: number, a1: number, b: number, y: number, h: number) => Rg.wall(L(a0, b), L(a1, b), y, y + h, dirW(0, 1), 0, (a1 - a0) / 4, 0, 1);
    rail(A0, A1, BAL, FL + 0.2, 1.05);
    // the low wall and fence out front, round the parking strip (with a gap to walk in by the stairs)
    rail(A0, 13, 8.6, 0.95, 0.95); rail(15.5, MLK_A - 0.75, 8.6, 0.95, 0.95); rail(MLK_A + 0.75, A1, 8.6, 0.95, 0.95); // the gap: the MLK slab
    root.add(Rg.build(railM, shadow));
    const [bc, bg] = canvas(256, 64); bg.fillStyle = '#c89a5a'; bg.fillRect(0, 0, 256, 64);
    for (let y = 0, r = 0; y < 64; y += 8, r++) { bg.fillStyle = 'rgba(80,50,20,0.25)'; bg.fillRect(0, y, 256, 1); for (let x = (r % 2) * 12; x < 256; x += 24) bg.fillRect(x, y, 1, 8); }
    bg.fillStyle = '#5a5048'; bg.fillRect(110, 30, 26, 12); // a vent
    const brickM = new THREE.MeshStandardMaterial({ map: tex(bc, true), roughness: 0.9 });
    const Bk = new G(), bF = LF(0, 8.6);
    Bk.box(bF, (A0 + 13) / 2, 0, 0, 13 - A0, 0.95, 0.5, WHITE_, 2); Bk.box(bF, (15.5 + A1) / 2, 0, 0, A1 - 15.5, 0.95, 0.5, WHITE_, 2);
    root.add(Bk.build(brickM, shadow));
    C.addPoly(quadAt(A0, 8.3, 13, 8.9), 1.9); C.addPoly(quadAt(15.5, 8.3, A1, 8.9), 1.9);
  }

  // ---------- the stairs: teal steel, up from the parking strip to the balcony (one by 308, one by 301)
  const stair = (a0: number, dir: number) => {
    const n = 14, run = 5.6, w = 1.2, b = BAL + 0.75;
    for (let k = 0; k < n; k++) {
      const a = a0 + dir * (run - (k + 0.5) * (run / n)), y = (k + 1) * (FL / n);
      S.box(F, a, b, y - 0.06, run / n + 0.04, 0.06, w, teal);
    }
    for (const db of [-w / 2, w / 2]) { // the stringers and the rails, sloped
      const p0 = V(a0 + dir * run, b + db, 0), p1 = V(a0, b + db, FL), n0 = dirW(0, Math.sign(db));
      S.quad(p0, p1, [p1[0], p1[1] - 0.3, p1[2]], [p0[0], p0[1] - 0.3, p0[2]], [0, 0], [1, 0], [1, 1], [0, 1], [n0[0], 0, n0[1]], teal);
      S.quad([p0[0], 1.0, p0[2]], [p1[0], FL + 1.0, p1[2]], [p1[0], FL + 1.08, p1[2]], [p0[0], 1.08, p0[2]], [0, 0], [1, 0], [1, 1], [0, 1], [n0[0], 0, n0[1]], teal);
      for (let k = 0; k <= 4; k++) { const t = k / 4, a = a0 + dir * run * (1 - t); S.box(F, a, b + db, t * FL, 0.06, 1.05, 0.06, teal); }
    }
    S.box(F, a0 + dir * run, b, 0, 0.12, 0.6, w + 0.2, teal); // the foot
    S.box(F, a0 - dir * 0.6, b, 0, 0.14, FL, 0.14, teal); // the landing post
  };
  stair(A0 + 0.4, 1);
  stair(A1 + 0.2, -1);
  // the stairs are solid steel: you walk round them, not up through the treads (from the foot to the landing post)
  C.addPoly(quadAt(A0 + 0.4 - 0.7, BAL + 0.75 - 0.75, A0 + 0.4 + 5.6 + 0.1, BAL + 0.75 + 0.75), FL + 1.1);
  C.addPoly(quadAt(A1 + 0.2 - 5.6 - 0.1, BAL + 0.75 - 0.75, A1 + 0.2 + 0.7, BAL + 0.75 + 0.75), FL + 1.1);
  // and the balcony's teal posts
  for (let a = A0 + 0.3; a <= A1; a += 4) C.addCircle(...L(a, BAL - 0.25), 0.16);

  // ---------- the wreath on the balcony rail outside 306
  {
    const r306 = ROOMS.find((r) => r[2] === 6)!, a = r306[0] + 0.6;
    const wr = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.16, 8, 20), new THREE.MeshStandardMaterial({ color: '#f4f2ee', roughness: 0.9 }));
    wr.add(ring);
    const roseG = new THREE.SphereGeometry(0.07, 6, 4), roseM = new THREE.MeshStandardMaterial({ color: '#b81828', roughness: 0.7 });
    for (let k = 0; k < 8; k++) { const t = -0.9 + k * 0.08, r = new THREE.Mesh(roseG, roseM); r.position.set(Math.cos(t * 3 + 1.6) * 0.55, Math.sin(t * 3 + 1.6) * 0.55, 0.14); wr.add(r); }
    const leafM = new THREE.MeshStandardMaterial({ color: '#2e5a2a' }); for (let k = 0; k < 4; k++) { const lf = new THREE.Mesh(roseG, leafM); lf.scale.set(1.4, 0.7, 0.7); lf.position.set(Math.cos(1.2 + k * 0.25) * 0.6, Math.sin(1.2 + k * 0.25) * 0.6, 0.1); wr.add(lf); }
    const [x, z] = L(a, BAL + 0.12), d = dirW(0, 1); wr.position.set(x, FL + 0.95, z); wr.rotation.y = Math.atan2(d[0], d[1]);
    root.add(wr);
  }

  // ---------- the LORRAINE MOTEL block at the south end, and the white wall beside it
  {
    S.box(F, 3.5, -3.8, 0, 7, 8.4, 11.2, tan);
    S.box(F, 3.5, 1.9, 8.2, 7.4, 0.3, 0.3, tanD);
    S.box(F, A0 + 0.4, -0.5, 0, 0.8, TOP + 0.6, 4.5, white);
    const [c, g] = canvas(1024, 160); g.fillStyle = '#141414'; g.fillRect(0, 0, 1024, 160); g.strokeStyle = '#f0ede4'; g.lineWidth = 6; g.strokeRect(8, 8, 1008, 144);
    g.fillStyle = '#f4f2ec'; g.font = '700 96px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LORRAINE MOTEL', 512, 84, 980);
    const [l, lg] = canvas(1024, 160); lg.fillStyle = '#000'; lg.fillRect(0, 0, 1024, 160); lg.fillStyle = '#fff'; lg.font = g.font; lg.textAlign = 'center'; lg.textBaseline = 'middle'; lg.fillText('LORRAINE MOTEL', 512, 84, 980);
    const m = lit({ map: tex(c), emissiveMap: tex(l) }, 1.2);
    plane(tex(c), 3.5, 1.83, 6.4, 6.6, 1.03, 0, 1, m);
    // and round the south side too, facing Butler
    plane(tex(c), -0.03, -3.0, 6.4, 6.6, 1.03, -1, 0, m);
  }

  // ---------- the museum behind: tan, a darker band, flat roof with its units
  {
    S.box(F, 27, -20.5, 0, 46, 10.5, 23, tan);
    S.box(F, 27, -20.5, 10.5, 46.4, 0.5, 23.4, tanD);
    for (const [a, b] of [[14, -16], [22, -24], [34, -18], [40, -26]]) S.box(F, a, b, 11, 2.6, 1.4, 2.2, col('#c8ccd0'));
    // the north wing on to Huling, the same tan
    nF = frame(...L(82, -16), NX, NZ);
    S.box(nF, 0, 0, 0, 30, 10.5, 34, tan); S.box(nF, 0, 0, 10.5, 30.4, 0.5, 34.4, tanD);
    S.box(nF, -2, 5, 11, 3, 1.4, 3, col('#c8ccd0'));
  }

  // ---------- the entrance pavilion at the north end: tan walls, the glass, the lettering, the curved metal roof
  {
    const pa0 = A1 + 1.5, pa1 = 67, pb0 = -9, pb1 = 14;
    S.box(F, (pa0 + pa1) / 2, (pb0 + pb1) / 2, 0, pa1 - pa0, 9, pb1 - pb0, tan);
    // the glass entrance, on the courtyard side (facing south), and the glass band on the Mulberry side
    const glass = lit({ color: '#2c3c48', roughness: 0.12, metalness: 0.6 }, 0.5);
    const gG = new G();
    gG.wall(L(pa0 - 0.05, 2), L(pa0 - 0.05, 12), 0, 4.2, dirW(-1, 0), 0, 1, 0, 1);
    gG.wall(L(pa0 + 2, pb1 + 0.05), L(pa1 - 3, pb1 + 0.05), 3.2, 7.2, dirW(0, 1), 0, 1, 0, 1);
    root.add(gG.build(glass, false));
    S.box(F, pa0 - 1.6, 7, 4.2, 3.2, 0.3, 11, white); // the canopy over the doors
    // the name, cut into the tan wall beside the doors
    const [c, g] = canvas(512, 256); g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, 512, 256);
    g.fillStyle = '#5a4026'; g.font = '700 50px Georgia, "Times New Roman", serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText('NATIONAL', 12, 50); g.fillText('CIVIL RIGHTS', 12, 120); g.fillText('MUSEUM', 12, 190);
    const nm = new THREE.MeshStandardMaterial({ map: tex(c), transparent: true, roughness: 0.9 });
    plane(tex(c), pa0 - 0.06, 7.5, 6.9, 6.4, 3.2, -1, 0, nm);
    // the curved metal roof: a long barrel rising toward the street, with the round skylight on it
    const roofM = new THREE.MeshStandardMaterial({ color: '#8a949e', roughness: 0.45, metalness: 0.6, side: THREE.DoubleSide });
    const R = new G(), N = 16, ca = (pa0 + pa1) / 2, rx = (pa1 - pa0) / 2, ry = 4.8;
    for (let k = 0; k < N; k++) {
      const t0 = (k / N) * Math.PI, t1 = ((k + 1) / N) * Math.PI;
      const a0 = ca + Math.cos(t0) * rx, a1 = ca + Math.cos(t1) * rx, y0 = 9 + Math.sin(t0) * ry, y1 = 9 + Math.sin(t1) * ry;
      const hint = dirW(Math.cos((t0 + t1) / 2), 0);
      R.quad(V(a0, pb0 + 2, y0), V(a1, pb0 + 2, y1), V(a1, pb1, y1 + 1.2 * Math.sin((t0 + t1) / 2)), V(a0, pb1, y0 + 1.2 * Math.sin((t0 + t1) / 2)), [0, 0], [1, 0], [1, 1], [0, 1], [hint[0], Math.sin((t0 + t1) / 2), hint[1]]);
    }
    // its ends
    for (const b of [pb0 + 2, pb1]) for (let k = 0; k < N; k++) {
      const t0 = (k / N) * Math.PI, t1 = ((k + 1) / N) * Math.PI, lift = b === pb1 ? 1.2 : 0;
      R.tri(V(ca, b, 9), V(ca + Math.cos(t0) * rx, b, 9 + Math.sin(t0) * (ry + lift)), V(ca + Math.cos(t1) * rx, b, 9 + Math.sin(t1) * (ry + lift)), [0, 0], [1, 0], [1, 1], [...(b === pb1 ? [dirW(0, 1)[0], 0, dirW(0, 1)[1]] : [dirW(0, -1)[0], 0, dirW(0, -1)[1]])]);
    }
    root.add(R.build(roofM, shadow));
    const sky = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.5, 20), new THREE.MeshStandardMaterial({ color: '#d8dee4', roughness: 0.3, metalness: 0.5 }));
    const [sx, sz] = L(ca, pb1 - 4); sky.position.set(sx, 9 + ry + 0.9, sz); root.add(sky);
    C.addPoly([L(pa0, pb0), L(pa1, pb0), L(pa1, pb1), L(pa0, pb1)].flat(), 14);
  }

  // ---------- out front: the parking strip, the courtyard's red brick, the lawn along Mulberry
  {
    const Gr = new G();
    // the aggregate parking strip in front of the rooms
    Gr.quad(V(A0, 0.05, 0.03), V(A1, 0.05, 0.03), V(A1, 8.4, 0.03), V(A0, 8.4, 0.03), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#a89c88'));
    root.add(Gr.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), false));
    // the brick courtyard out to the lawn strip, in a herringbone
    const [c, g] = canvas(256, 256); g.fillStyle = '#7a4a36'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) for (let x = 0; x < 256; x += 16) {
      g.fillStyle = ['#9a5e48', '#8a5040', '#a46850', '#86503e'][((x + y) / 16) % 4]; const h = ((x + y) / 16) % 2 === 0;
      g.fillRect(x + 1, y + 1, h ? 30 : 14, h ? 14 : 30);
    }
    g.fillStyle = 'rgba(225,215,200,0.7)'; g.fillRect(0, 127, 256, 2); // the pale bands across it
    const bt = tex(c, true); bt.repeat.set(1, 1);
    const Ct = new G();
    const lawnB = (a: number) => { const t = Math.max(0, Math.min(1, (a + 6) / 74)); return 33 + (14 - 33) * t; }; // the lawn strip's inner edge (Mulberry angles in to the north)
    for (let a = -6; a < A1 + 1; a += 4) {
      const a2 = Math.min(A1 + 1, a + 4);
      Ct.quad(V(a, 9, 0.04), V(a2, 9, 0.04), V(a2, lawnB(a2) - 5, 0.04), V(a, lawnB(a) - 5, 0.04), [a / 4, 9 / 4], [a2 / 4, 9 / 4], [a2 / 4, (lawnB(a2) - 5) / 4], [a / 4, (lawnB(a) - 5) / 4], [0, 1, 0]);
    }
    root.add(Ct.build(new THREE.MeshStandardMaterial({ map: bt, roughness: 0.95 }), false));
    // a concrete curb round the lawn, benches and bins along it, bollards at the walk
    const benchK = col('#3a3e3a'), binK = col('#2a2c2a');
    for (let a = -2; a < A1; a += 9) {
      const b = lawnB(a) - 5.6;
      const bf = LF(a, b); S.box(bf, 0, 0, 0.42, 1.8, 0.08, 0.5, benchK); S.box(bf, -0.8, 0, 0, 0.08, 0.42, 0.45, benchK); S.box(bf, 0.8, 0, 0, 0.08, 0.42, 0.45, benchK);
      const [bx, bz] = L(a + 2, b); S.cyl(bx, 0, bz, 0.28, 0.28, 0.9, 8, binK);
    }
    for (let a = A1 - 3; a < A1 + 2; a += 1.6) { const [px, pz] = L(a, 9.6); S.cyl(px, 0, pz, 0.12, 0.12, 0.9, 6, col('#2a2a2a')); }
  }

  // ---------- the Dr. King slab: grey-white marble with the words cut in, tilted back on a dark steel stand that sits
  // on the low wall in front of 306 (Jack's photo). Solid, and read from the courtyard side
  {
    const SW_ = 1.3, SH = 1.0, TILT = 0.85, TOP = 0.95; // slab size, lean back from upright, the wall's top
    const ly = Math.cos(TILT), lz = Math.sin(TILT); // a step up the slab's face, in height and in depth
    const y0 = TOP + 0.2, z0 = 0.42; // the slab's lower edge, over the courtyard side of the wall
    const g = new THREE.Group(), [gx, gz] = L(MLK_A, MLK_B), d = dirW(0, 1);
    g.position.set(gx, 0, gz); g.rotation.y = Math.atan2(d[0], d[1]); // +z out to the courtyard
    const steel = new THREE.MeshStandardMaterial({ color: '#23211f', roughness: 0.5, metalness: 0.6 });
    // the marble: a lit face so it reads at night under the balcony lights
    const [c, cg] = canvas(1040, 800);
    cg.fillStyle = '#d9d4cf'; cg.fillRect(0, 0, 1040, 800);
    for (let k = 0; k < 140; k++) { // veins and weathering
      const x = (k * 337) % 1040, y = (k * 211) % 800, r = 40 + ((k * 53) % 140);
      cg.fillStyle = k % 3 ? 'rgba(150,140,135,0.06)' : 'rgba(255,255,255,0.08)'; cg.beginPath(); cg.ellipse(x, y, r, r * 0.35, k, 0, Math.PI * 2); cg.fill();
    }
    cg.strokeStyle = 'rgba(120,112,108,0.25)'; cg.lineWidth = 1.5;
    for (let k = 0; k < 9; k++) { cg.beginPath(); cg.moveTo((k * 131) % 1040, 0); for (let y = 0; y <= 800; y += 80) cg.lineTo((k * 131 + Math.sin(y * 0.01 + k) * 60 + y * 0.2) % 1040, y); cg.stroke(); }
    // cut letters: a dark groove with a light lip below it
    const cut = (txt: string, x: number, y: number, size: number, max = 940) => {
      cg.font = `${size}px "Trajan Pro", "Times New Roman", Georgia, serif`; cg.textAlign = 'center'; cg.textBaseline = 'alphabetic';
      cg.fillStyle = 'rgba(255,255,255,0.75)'; cg.fillText(txt, x + 1.5, y + 2, max);
      cg.fillStyle = '#4e4844'; cg.fillText(txt, x, y, max);
    };
    const groove = (draw: () => void) => { cg.save(); cg.translate(1.5, 2); cg.strokeStyle = 'rgba(255,255,255,0.75)'; draw(); cg.restore(); cg.strokeStyle = '#4e4844'; draw(); };
    cg.lineWidth = 4;
    groove(() => { cg.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 18 : 44, a = -Math.PI / 2 + (k * Math.PI) / 5; cg.lineTo(260 + Math.cos(a) * r, 80 + Math.sin(a) * r); } cg.closePath(); cg.stroke(); });
    groove(() => { cg.strokeRect(500, 30, 30, 140); cg.strokeRect(445, 62, 140, 26); });
    const L_ = MLK_LINES;
    cut(L_[0], 520, 248, 50); cut(L_[1].replace(' \u2014 ', '      \u2014      '), 520, 302, 40);
    cut(L_[2], 520, 356, 34); cut(L_[3], 520, 404, 38);
    cut(L_[4], 520, 462, 36); cut(L_[5], 520, 512, 36); cut(L_[6], 520, 562, 36); cut(L_[7], 520, 612, 36, 960);
    cg.textAlign = 'right'; cut(L_[8], 880, 676, 36); cut(L_[9], 520, 730, 38);
    const face = new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.35, metalness: 0.05, emissive: '#ffffff', emissiveIntensity: 0 });
    night.push([face, 0.12]);
    const slab = new THREE.Group(); slab.position.set(0, y0 + (SH / 2) * ly, z0 - (SH / 2) * lz); slab.rotation.x = -TILT; g.add(slab);
    const stone = new THREE.Mesh(new THREE.BoxGeometry(SW_, SH, 0.06), new THREE.MeshStandardMaterial({ color: '#cfc9c3', roughness: 0.4 })); slab.add(stone);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(SW_ + 0.05, SH + 0.05, 0.05), steel); fr.position.z = -0.03; slab.add(fr); // the steel tray it sits in
    const fm = new THREE.Mesh(new THREE.PlaneGeometry(SW_ - 0.02, SH - 0.02), face); fm.position.z = 0.031; slab.add(fm);
    // the stand: a steel frame under it, short at the front, tall at the back, on a base bar
    const under = (z: number) => y0 + ((z0 - z) / lz) * ly - 0.04; // the underside of the slab above depth z
    for (const x of [-0.5, 0.5]) for (const z of [0.28, -0.2]) { const h = under(z) - TOP; const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, 0.05), steel); leg.position.set(x, TOP + h / 2, z); g.add(leg); }
    for (const z of [0.28, -0.2]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.05, 0.05), steel); bar.position.set(0, TOP + 0.025, z); g.add(bar); }
    g.traverse((o) => { (o as THREE.Mesh).castShadow = shadow; });
    root.add(g);
    C.addPoly(quadAt(MLK_A - SW_ / 2 - 0.05, MLK_B - 0.3, MLK_A + SW_ / 2 + 0.05, MLK_B + z0 + 0.08), 1.9);
  }

  // ---------- the two white cars, parked where they were, below the balcony
  {
    const cars: [number, 'boxy' | 'sedan'][] = [[ROOMS.find((r) => r[2] === 5)![0] + 1.5, 'boxy'], [ROOMS.find((r) => r[2] === 4)![0] + 2.5, 'sedan']];
    for (const [a, kind] of cars) {
      const m = makeVehicle({ kind, body: '#f2f0ea', roof: '#f2f0ea' });
      const [x, z] = L(a, 4.4), d = dirW(0, 1); m.root.position.set(x, 0, z); m.root.rotation.y = Math.atan2(-d[0], -d[1]); // nose in
      root.add(m.root);
      C.addCircle(...L(a, 4.4 + 1.3), 1.2); C.addCircle(...L(a, 4.4 - 1.3), 1.2);
    }
  }

  // ---------- the Lorraine sign out on the courtyard by the lawn
  {
    const sg = new THREE.Group(), sa = 14, sb = 24; sg.name = 'lorraineSign';
    const tealM = new THREE.MeshStandardMaterial({ color: '#3aa8a8', roughness: 0.55 });
    const post = (x: number) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.55, 11, 0.3), tealM); p.position.set(x, 5.5, 0); p.castShadow = shadow; sg.add(p); };
    post(-1.35); post(1.35);
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.55, 0.3), tealM); top.position.set(0, 11, 0); sg.add(top);
    // the red arrow, up and to the left off the top
    const arrM = lit({ color: '#c8202a', emissive: '#ff3030' }, 1.1);
    const arr = new THREE.Shape(); arr.moveTo(0, 0); arr.lineTo(0.9, 0.25); arr.lineTo(1.5, 3.6); arr.lineTo(0.05, 1.0); arr.closePath();
    const ag = new THREE.ExtrudeGeometry(arr, { depth: 0.35, bevelEnabled: false }); ag.translate(-0.4, 0, -0.17);
    const am = new THREE.Mesh(ag, arrM); am.position.set(-0.4, 11.1, 0); am.rotation.z = 0.35; sg.add(am);
    // the yellow oval with the name
    const two = (tx: THREE.Texture, lx: THREE.Texture, w: number, h: number, y: number, z: number, glow: number, round = false) => {
      for (const s of [1, -1]) {
        const g = round ? new THREE.CircleGeometry(w / 2, 24) : new THREE.PlaneGeometry(w, h);
        const m = new THREE.Mesh(g, lit({ map: tx, emissiveMap: lx, transparent: true }, glow)); m.position.set(0, y, z * s); m.rotation.y = s > 0 ? 0 : Math.PI; sg.add(m);
      }
    };
    {
      const [c, g] = canvas(512, 192), [l, lg] = canvas(512, 192);
      lg.fillStyle = '#000'; lg.fillRect(0, 0, 512, 192);
      g.fillStyle = '#141414'; g.beginPath(); g.ellipse(256, 96, 252, 92, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#f2d020'; g.beginPath(); g.ellipse(256, 96, 238, 80, 0, 0, Math.PI * 2); g.fill();
      g.font = 'italic 700 104px "Brush Script MT", "Segoe Script", cursive, Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 8; g.strokeStyle = '#141414'; g.strokeText('Lorraine', 256, 100, 420); g.fillStyle = '#c8202a'; g.fillText('Lorraine', 256, 100, 420);
      lg.fillStyle = '#806a10'; lg.beginPath(); lg.ellipse(256, 96, 238, 80, 0, 0, Math.PI * 2); lg.fill(); lg.fillStyle = '#ff4040'; lg.font = g.font; lg.textAlign = 'center'; lg.textBaseline = 'middle'; lg.fillText('Lorraine', 256, 100, 420);
      const oval = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.5, 40), new THREE.MeshStandardMaterial({ color: '#141414' })); oval.scale.set(2.6, 1, 0.98); oval.rotation.x = Math.PI / 2; oval.position.set(0.3, 9.5, 0); sg.add(oval);
      // one texture for both faces: a second texture of the same canvas came out black on the back (the canvas is let
      // go once it's uploaded), so the back read blank
      const om = lit({ map: tex(c), emissiveMap: tex(l), transparent: true }, 1);
      const mk = (s: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 1.9), om); m.position.set(0.3, 9.5, 0.27 * s); m.rotation.y = s > 0 ? 0 : Math.PI; sg.add(m); };
      mk(1); mk(-1);
    }
    // MOTEL: five white discs with red letters. Each side spells it left to right as you look at it: the back faces
    // are turned round, so the disc that shows M from the front shows L from behind (it read LETOM back there)
    const WORD = 'MOTEL', disc = (ch: string) => {
      const [c, g] = canvas(128, 128), [l, lg] = canvas(128, 128);
      g.fillStyle = '#f4f2ec'; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#c8202a'; g.font = '900 84px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 64, 68);
      lg.fillStyle = '#000'; lg.fillRect(0, 0, 128, 128); lg.fillStyle = '#505050'; lg.beginPath(); lg.arc(64, 64, 62, 0, Math.PI * 2); lg.fill(); lg.fillStyle = '#ff3030'; lg.font = g.font; lg.textAlign = 'center'; lg.textBaseline = 'middle'; lg.fillText(ch, 64, 68);
      return lit({ map: tex(c), emissiveMap: tex(l), transparent: true }, 1);
    };
    const faces = new Map([...new Set(WORD)].map((ch) => [ch, disc(ch)]));
    WORD.split('').forEach((ch, k) => {
      const x = -2.2 + k * 1.1 + 0.2;
      const d = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.5, 28), new THREE.MeshStandardMaterial({ color: '#2a2a2a' })); d.rotation.x = Math.PI / 2; d.position.set(x, 7.6, 0); sg.add(d);
      for (const s of [1, -1]) {
        const m = new THREE.Mesh(new THREE.CircleGeometry(0.6, 24), faces.get(s > 0 ? ch : WORD[WORD.length - 1 - k])!);
        m.position.set(x, 7.6, 0.27 * s); m.rotation.y = s > 0 ? 0 : Math.PI; sg.add(m);
      }
    });
    void two;
    // the marquee box under it, and the loop of wire below
    {
      const mb = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.8, 0.5), new THREE.MeshStandardMaterial({ color: '#2a2a2a' })); mb.position.set(0, 5.6, 0); sg.add(mb);
      const [c, g] = canvas(256, 112); g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, 256, 112); g.fillStyle = '#c8c4b8'; for (let y = 10; y < 112; y += 12) g.fillRect(6, y, 244, 2);
      const mm = lit({ map: tex(c) }, 0.6);
      for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 1.55), mm); m.position.set(0, 5.6, 0.27 * s); m.rotation.y = s > 0 ? 0 : Math.PI; sg.add(m); }
    }
    sg.traverse((o) => { (o as THREE.Mesh).castShadow = shadow; });
    const [x, z] = L(sa, sb), d = dirW(-0.6, 0.8); sg.position.set(x, 0, z); sg.rotation.y = Math.atan2(d[0], d[1]);
    root.add(sg);
    // solid at both posts and the marquee between them (it hangs down to 4.7 m), not just a circle in the middle
    // that left the posts to walk through
    const ex = Math.cos(sg.rotation.y), ez = -Math.sin(sg.rotation.y);
    for (const k of [-1.35, -0.7, 0, 0.7, 1.35]) C.addCircle(x + ex * k, z + ez * k, 0.45);
  }

  root.add(S.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), shadow));
  // the motel and the museum behind it are solid, every block of it as drawn: the museum runs past the motel's north
  // end, the north wing on Huling had nothing, and the LORRAINE MOTEL block stands out past the rooms
  C.addPoly([L(0, 1.4), L(A1 + 1.5, 1.4), L(A1 + 1.5, -32), L(0, -32)].flat(), 10);
  C.addPoly(quadAt(4, -32, 50, -9), 11);
  C.addPoly([W(nF, -15, -17), W(nF, 15, -17), W(nF, 15, 17), W(nF, -15, 17)].flat(), 11);
  C.addPoly(quadAt(0, -9.4, 7, 1.85), 8.4);
  return { root, skip, setNight(n) { for (const [m, k] of night) m.emissiveIntensity = n * k; } };
}

const WHITE_ = new THREE.Color('#ffffff');
// a rectangle in the frame as a flat outline, for a collider
const quadAt = (a0: number, b0: number, a1: number, b1: number) => [L(a0, b0), L(a1, b0), L(a1, b1), L(a0, b1)].flat();
