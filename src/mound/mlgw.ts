// The utility headquarters block downtown: the MLGW building (220 S Main, the whole block between Beale and Dr. MLK Jr
// Ave (Linden), Main and Second), its lawns, the MLK Reflection Park with the "I've Been to the Mountaintop" sculpture
// at the Linden and Second corner, and the Elvis statue on its round fenced plinth on Beale by Main. From Jack's street,
// lawn, drone and aerial photos (6 Dec 2026). Modeled and painted in our own style; no photo pixels are used.
//
//  the building: the map's outline (68.5 m along Main, 50.4 m deep). A glass ground floor set back behind the legs of
//    the precast piers, which flare out wider and deeper to the ground; six floors of dark glass bays between deep white
//    piers every 4.57 m (15 bays along Main and the back, 11 on the ends), a slim white sill under each bay; a white
//    band all round the top, the name in big letters with the logo square on the top band at the Beale-and-Main corner
//    (both faces), a flat roof with the mechanical penthouse, roof units, antennas and dishes. The map says 18 m; the
//    photos show a ground floor plus six (28.6 m to the top of the band), so it goes up to that
//  the grounds: the front lawn on Main with the flagpole and the walk to the doors, the walks round the building
//  MLK Reflection Park (Linden and Second): a paved plaza, the rust-steel Mountaintop sculpture (a tall leaning peak,
//    low wedges and two arches, the bronze plaque), the red steel shade canopies on black posts, curved seat walls
//  the Elvis statue: three round concrete steps, the black iron fence ring, the round granite pedestal, the bronze
//    figure mid-strum with his guitar, legs wide, the little plaque on its stand
//
// The utility's name is a real one: the game name is in MLGW_NAMES (the sign's letters; the logo is
// our own drawing; Jack chose RIVER CITY LIGHT & WATER, 6 Dec 2026). Historic names (Dr. King's words, Elvis) stay real.
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import { G, col, canvas, tex, frame, W, Wd, rng, centroid, type P2 } from './orangemound';

export const MLGW_NAMES = {
  sign: 'RCLW', // the letters on the top band (the real sign: MLGW); Jack's pick, 6 Dec 2026
  name: 'RIVER CITY LIGHT & WATER',
  short: 'RIVER CITY LIGHT & WATER BUILDING',
  address: '220 S. MAIN',
};

// local frame: from the building's northwest corner (toward Beale and Main), a runs south along Main, b east into the
// block. From the map: the building a 0..68.5, b 0..50.4. Main's centerline at b -29.3; Beale crosses from (a -49, b
// -31) to (a -77, b 89); Dr. MLK Jr Ave (Linden) from (a 125, b -29) to (a 133, b 116); Second from (a -77, b 89) to
// (a 133, b 116). The Elvis statue (the map's Elvis Presley Memorial) at a -42.5, b 28.8; the Mountaintop sculpture
// at a 110.5, b 95.4.
const F0 = frame(-4988.1, -1081.5, 0.8587, 0.5126);
const L = (a: number, b: number) => W(F0, a, b);
const dirW = (da: number, db: number): P2 => Wd(F0, da, db);
const V = (a: number, b: number, y: number) => { const [x, z] = L(a, b); return [x, y, z]; };

export const MLGW_SPOTS = { building: L(34, 25), elvis: L(-42.5, 28.8), peak: L(110.5, 95.4), flag: L(30, -14) };

const MAP = 'David F. Hansen Administration Building';
function find(D: RealData) {
  return D.buildings.findIndex((b) => { if (b.n !== MAP) return false; const [x, z] = centroid(b.p); return Math.hypot(x - -4984, z - -1039) < 40; });
}
export const mlgwIds = (D: RealData) => { const i = find(D); return new Set(i >= 0 ? [i] : []); };

// the heights
const Y0 = 4.8; // the ground floor
const FH = 3.7, FL = 6; // the office floors
const YT = Y0 + FL * FH; // 27: the last floor's top, the top band's foot
const YB = YT + 1.6; // 28.6: the top of the band (the parapet)
const ROOF = YB - 0.3; // the roof deck, just under the parapet's cap
const A0 = 0, A1 = 68.5, B0 = 0, B1 = 50.4;
export const MLGW_ROOF = ROOF;

// ---------- painted textures
// the glass bays: one tile is a bay (4.57 m) by the six office floors; each floor dark glass in two lights, a thin
// sill under it, then the dark spandrel
function bayTex() {
  const w = 128, h = 384, fh = h / FL, r = rng(220);
  const [c, g] = canvas(w, h), [l, lg] = canvas(w / 2, h / 2);
  lg.fillStyle = '#000'; lg.fillRect(0, 0, w / 2, h / 2);
  for (let f = 0; f < FL; f++) {
    const y0 = f * fh, gy = y0 + fh * 0.72; // glass y0..gy, sill + spandrel gy..y0+fh
    const gr = g.createLinearGradient(0, y0, 0, gy);
    gr.addColorStop(0, '#121c28'); gr.addColorStop(0.5, '#233548'); gr.addColorStop(1, '#16202c');
    g.fillStyle = gr; g.fillRect(0, y0, w, gy - y0);
    g.fillStyle = 'rgba(170,200,225,0.10)'; g.fillRect(0, y0 + 4, w, 3); // the sky in the top of the glass
    g.fillStyle = '#5c646a'; g.fillRect(0, y0, w, 2); g.fillRect(w / 2 - 1, y0, 3, gy - y0); g.fillRect(0, y0, 3, gy - y0); g.fillRect(w - 3, y0, 3, gy - y0);
    for (const k of [0, 1]) if (r() < 0.45) { lg.fillStyle = r() < 0.6 ? '#ffe2b0' : '#eef1f0'; lg.fillRect((k * 64 + 4) / 2, (y0 + 6) / 2, 28, (gy - y0 - 8) / 2); }
    g.fillStyle = '#c9c6be'; g.fillRect(0, gy, w, 5); // the sill
    g.fillStyle = '#1d252e'; g.fillRect(0, gy + 5, w, y0 + fh - gy - 5); // the spandrel, dark like the glass
    g.fillStyle = 'rgba(255,255,255,0.04)'; g.fillRect(0, gy + 5, w, 2);
  }
  return { map: tex(c, true), lit: tex(l, true) };
}
// the lobby glass behind the piers' legs: tall panes in dark frames, warm inside at night
function lobbyTex() {
  const [c, g] = canvas(128, 128), [l, lg] = canvas(128, 128);
  g.fillStyle = '#2a2e32'; g.fillRect(0, 0, 128, 128); lg.fillStyle = '#000'; lg.fillRect(0, 0, 128, 128);
  for (const x of [3, 67]) {
    const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#1b2530'); gr.addColorStop(1, '#4a5864');
    g.fillStyle = gr; g.fillRect(x, 4, 58, 120); lg.fillStyle = '#ffdca4'; lg.fillRect(x, 4, 58, 120);
  }
  return { map: tex(c, true), lit: tex(l, true) };
}
// the logo square: our own drawing, a red square, a white drop with a bolt cut through it
function drawLogo(g: CanvasRenderingContext2D, x: number, y: number, s: number, lit: boolean) {
  g.fillStyle = lit ? '#ff4a3a' : '#c8291e'; g.fillRect(x, y, s, s);
  g.fillStyle = '#ffffff'; g.beginPath();
  const cx = x + s / 2, cy = y + s * 0.6, r = s * 0.26;
  g.moveTo(cx, y + s * 0.14); g.quadraticCurveTo(cx + r * 0.2, cy - r * 1.1, cx + r, cy); g.arc(cx, cy, r, 0, Math.PI); g.quadraticCurveTo(cx - r * 0.2, cy - r * 1.1, cx, y + s * 0.14); g.fill();
  g.fillStyle = lit ? '#ff4a3a' : '#c8291e'; g.beginPath();
  g.moveTo(cx + r * 0.25, cy - r * 0.9); g.lineTo(cx - r * 0.45, cy + r * 0.1); g.lineTo(cx - r * 0.02, cy + r * 0.1); g.lineTo(cx - r * 0.3, cy + r * 0.95); g.lineTo(cx + r * 0.45, cy - r * 0.15); g.lineTo(cx + r * 0.02, cy - r * 0.15); g.closePath(); g.fill();
}
// the name on the top band: the logo square and the letters, cut out (transparent round them); at night they glow
function signTex() {
  const w = 512, h = 128, [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  for (const [q, lit] of [[g, false], [lg, true]] as const) {
    drawLogo(q, 6, 22, 84, lit);
    q.fillStyle = lit ? '#bff4ff' : '#2f6272'; q.font = '900 104px "Arial Black", "Helvetica Neue", Arial, sans-serif'; q.textBaseline = 'alphabetic'; q.textAlign = 'left';
    q.fillText(MLGW_NAMES.sign, 104, 110, w - 112);
  }
  return { map: tex(c), lit: tex(l) };
}
// the name stone on the Main lawn: dark granite, white letters
function stoneTex() {
  const w = 512, h = 96, [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  g.fillStyle = '#2f3134'; g.fillRect(0, 0, w, h); lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  for (const [q, lit] of [[g, false], [lg, true]] as const) {
    drawLogo(q, 14, 14, 68, lit);
    q.fillStyle = '#f2f2ee'; q.font = '900 34px "Arial Black", Arial, sans-serif'; q.textBaseline = 'alphabetic'; q.textAlign = 'left';
    q.fillText(MLGW_NAMES.name, 98, 52, 400); q.font = '700 22px Arial, sans-serif'; q.fillText(MLGW_NAMES.address, 98, 80);
  }
  return { map: tex(c), lit: tex(l) };
}
// a plaque: bronze, raised border, lines of text (the real words for Dr. King's and Elvis's, short)
function plaqueTex(title: string, lines: string[], bronze = '#5d4a2c') {
  const w = 256, h = 192, [c, g] = canvas(w, h);
  g.fillStyle = bronze; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9a86a'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
  g.fillStyle = '#e6cf98'; g.textAlign = 'center'; g.font = '700 22px Georgia, serif'; g.fillText(title, w / 2, 46, w - 30);
  g.font = '15px Georgia, serif'; lines.forEach((t, i) => g.fillText(t, w / 2, 80 + i * 22, w - 34));
  return tex(c);
}
// the plaza pavers: pale squares in a running bond
function paverTex() {
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#cfc9bd'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) for (let x = -32; x < 128; x += 32) { const o = (y / 16) % 2 ? 16 : 0; g.fillStyle = (x + y) % 64 ? '#d8d2c6' : '#c6bfb2'; g.fillRect(x + o + 1, y + 1, 30, 14); }
  return tex(c, true);
}

export interface Mlgw { root: THREE.Group; skip: Set<number>; floors: { p: number[]; h: number }[]; setNight(n: number): void }

export function buildMlgw(D: RealData, C: Colliders, lowSpec: boolean, grass?: THREE.Material): Mlgw {
  const root = new THREE.Group(); root.name = 'mlgw';
  const skip = mlgwIds(D);
  const floors: { p: number[]; h: number }[] = [];
  if (!skip.size) return { root, skip, floors, setNight() {} };
  const night: [THREE.MeshStandardMaterial, number][] = [];
  const shadow = !lowSpec;
  const lit = (o: THREE.MeshStandardMaterialParameters, glow = 0.85) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0, ...o }); night.push([m, glow]); return m; };
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const NS: P2[] = [dirW(0, -1), dirW(1, 0), dirW(0, 1), dirW(-1, 0)];
  const add = (g: G, m: THREE.Material, cast = shadow, rigid = true) => { if (g.empty) return null; const me = g.build(m, cast); me.userData.rigid = rigid; root.add(me); return me; };
  // the four walls of a local rectangle [Main side (b0), south (a1), back (b1), north (a0)]
  const walls = (g: G, a0: number, a1: number, b0: number, b1: number, y0: number, y1: number, uS: number, vS: number, k?: THREE.Color, vBase = 0, inward = false) => {
    const c = [L(a0, b0), L(a1, b0), L(a1, b1), L(a0, b1)], ls = [a1 - a0, b1 - b0, a1 - a0, b1 - b0];
    for (let e = 0; e < 4; e++) { const n = inward ? [-NS[e][0], -NS[e][1]] as P2 : NS[e]; g.wall(c[e], c[(e + 1) % 4], y0, y1, n, 0, ls[e] / uS, (y0 - vBase) / vS, (y1 - vBase) / vS, k); }
  };
  const top = (g: G, a0: number, a1: number, b0: number, b1: number, y: number, k: THREE.Color, down = false) =>
    g.quad(V(a0, b0, y), V(a1, b0, y), V(a1, b1, y), V(a0, b1, y), [0, 0], [(a1 - a0) / 4, 0], [(a1 - a0) / 4, (b1 - b0) / 4], [0, (b1 - b0) / 4], [0, down ? -1 : 1, 0], k);
  const ring = (g: G, o: number[], i: number[], y: number, k: THREE.Color, down = false) => {
    const O = [V(o[0], o[2], y), V(o[1], o[2], y), V(o[1], o[3], y), V(o[0], o[3], y)], I = [V(i[0], i[2], y), V(i[1], i[2], y), V(i[1], i[3], y), V(i[0], i[3], y)];
    for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; g.quad(O[e], O[f], I[f], I[e], [0, 0], [1, 0], [1, 1], [0, 1], [0, down ? -1 : 1, 0], k); }
  };
  // a prism from a bottom rectangle to a top rectangle (local, [a0, a1, b0, b1]): four sloped sides and a lid
  const prism = (g: G, lo: number[], hi: number[], y0: number, y1: number, k: THREE.Color, lid = true) => {
    const B = [V(lo[0], lo[2], y0), V(lo[1], lo[2], y0), V(lo[1], lo[3], y0), V(lo[0], lo[3], y0)], T = [V(hi[0], hi[2], y1), V(hi[1], hi[2], y1), V(hi[1], hi[3], y1), V(hi[0], hi[3], y1)];
    for (let e = 0; e < 4; e++) { const f = (e + 1) % 4, n = NS[e]; g.quad(B[e], B[f], T[f], T[e], [0, y0 / 4], [1, y0 / 4], [1, y1 / 4], [0, y1 / 4], [n[0], 0.15, n[1]], k); }
    if (lid) g.quad(T[0], T[1], T[2], T[3], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], k);
  };
  const plane = (t: { map: THREE.Texture; lit?: THREE.Texture } | THREE.Texture, a: number, b: number, y: number, w: number, h: number, n: P2, glow = 1, cut = false) => {
    const tt = (t as THREE.Texture).isTexture ? { map: t as THREE.Texture } : t as { map: THREE.Texture; lit?: THREE.Texture };
    const m = tt.lit ? lit({ map: tt.map, emissiveMap: tt.lit, roughness: 0.6, transparent: cut, alphaTest: cut ? 0.4 : 0 }, glow) : new THREE.MeshStandardMaterial({ map: tt.map, roughness: 0.6, metalness: 0.3 });
    const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    const [x, z] = L(a, b), d = dirW(n[0], n[1]); me.position.set(x, y, z); me.rotation.y = Math.atan2(d[0], d[1]); me.userData.rigid = true; root.add(me); return me;
  };
  const solid = (a0: number, a1: number, b0: number, b1: number, h: number) => C.addPoly([L(a0, b0), L(a1, b0), L(a1, b1), L(a0, b1)].flat(), h);
  const white = col('#dcd8cd'), whiteD = col('#c6c2b7'), soffit = col('#a19e95'), roofC = col('#8f8d88');

  // ---------- the building
  {
    const Pr = new G(), Gl = new G(), Lb = new G(), Rf = new G();
    // the glass and its spandrels the whole height of the office floors, on the face line
    walls(Gl, A0, A1, B0, B1, Y0, YT, (A1 - A0) / 15, FL * FH, undefined, Y0);
    // the ground floor: glass set back LOB behind the piers' legs, the soffit over it
    const LOB = 2.2;
    walls(Lb, A0 + LOB, A1 - LOB, B0 + LOB, B1 - LOB, 0, Y0 - 0.5, 3.4, Y0 - 0.5);
    ring(Pr, [A0, A1, B0, B1], [A0 + LOB, A1 - LOB, B0 + LOB, B1 - LOB], Y0 - 0.5, soffit, true);
    walls(Pr, A0, A1, B0, B1, Y0 - 0.5, Y0, 4, 4, whiteD); // the slab edge over the lobby
    top(Pr, A0 + 0.05, A1 - 0.05, B0 + 0.05, B1 - 0.05, 0.05, col('#b8b3a8')); // the lobby floor showing through
    // the piers: proud of the glass by DP, 0.85 wide, from the top band down; under the first floor they flare out to
    // the ground, wider and deeper (the legs)
    const DP = 1.15, PW = 0.85;
    const pier = (a: number, b: number, na: number, nb: number) => {
      // along: the direction along the face; out: the way the face looks
      const along = na ? [0, 1] : [1, 0], at = (u: number, o: number) => [a + along[0] * u + na * o, b + along[1] * u + nb * o];
      const rect = (w: number, d: number) => { const p = at(-w / 2, 0), q = at(w / 2, d); return [Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[1], q[1])]; };
      prism(Pr, rect(PW, DP), rect(PW, DP), Y0 + 0.6, YT, white, false);
      prism(Pr, rect(1.9, DP + 0.55), rect(PW, DP), 0, Y0 + 0.6, white, false);
    };
    const nA = 15, nB = 11;
    for (let i = 1; i < nA; i++) { const a = A0 + ((A1 - A0) * i) / nA; pier(a, B0, 0, -1); pier(a, B1, 0, 1); }
    for (let j = 1; j < nB; j++) { const b = B0 + ((B1 - B0) * j) / nB; pier(A0, b, -1, 0); pier(A1, b, 1, 0); }
    // the corners: one deep pier wrapping both faces
    for (const [a, b] of [[A0, B0], [A1, B0], [A1, B1], [A0, B1]] as P2[]) {
      const sa = a === A0 ? -1 : 1, sb = b === B0 ? -1 : 1;
      const r = (d: number, w: number) => [Math.min(a - sa * w, a + sa * d), Math.max(a - sa * w, a + sa * d), Math.min(b - sb * w, b + sb * d), Math.max(b - sb * w, b + sb * d)];
      prism(Pr, r(DP, 0.5), r(DP, 0.5), Y0 + 0.6, YT, white, false);
      prism(Pr, r(DP + 0.55, 1.1), r(DP, 0.5), 0, Y0 + 0.6, white, false);
    }
    // the sill band at the first floor's foot, between the piers' legs, out on the face line
    walls(Pr, A0 - 0.12, A1 + 0.12, B0 - 0.12, B1 + 0.12, Y0, Y0 + 0.6, 4, 4, white);
    ring(Pr, [A0 - 0.12, A1 + 0.12, B0 - 0.12, B1 + 0.12], [A0, A1, B0, B1], Y0, soffit, true);
    // the top band: all round, out flush with the piers' faces; the cap, the roof deck inside it
    const o = [A0 - DP, A1 + DP, B0 - DP, B1 + DP];
    walls(Pr, o[0], o[1], o[2], o[3], YT, YB, 4, 4, white);
    ring(Pr, o, [A0, A1, B0, B1], YT, soffit, true);
    ring(Pr, o, [A0 + 0.5, A1 - 0.5, B0 + 0.5, B1 - 0.5], YB, whiteD);
    walls(Pr, A0 + 0.5, A1 - 0.5, B0 + 0.5, B1 - 0.5, ROOF, YB, 4, 4, whiteD, 0, true);
    top(Rf, A0 + 0.5, A1 - 0.5, B0 + 0.5, B1 - 0.5, ROOF, roofC);
    // the penthouse (the elevator and mechanical room) and what stands on the roof (from the drone shot)
    const PA0 = 24, PA1 = 46, PB0 = 18, PB1 = 33, PH = 4.4;
    walls(Rf, PA0, PA1, PB0, PB1, ROOF, ROOF + PH, 4, 4, col('#c4c0b6'));
    walls(Rf, PA0 - 0.2, PA1 + 0.2, PB0 - 0.2, PB1 + 0.2, ROOF + PH - 0.5, ROOF + PH, 4, 4, white);
    top(Rf, PA0 - 0.2, PA1 + 0.2, PB0 - 0.2, PB1 + 0.2, ROOF + PH, col('#9a9892'));
    for (const [a, b, w, d, h] of [[12, 12, 4.2, 3, 1.8], [56, 12, 4.2, 3, 1.8], [12, 38, 3.2, 3.2, 1.4], [56, 38, 5, 3, 2.1], [35, 8, 6, 2.4, 1.2], [35, 42, 3, 3, 1.6]] as number[][]) Rf.box(F0, a, b, ROOF, w, h, d, col('#a7a9a8'));
    for (const [a, b] of [[30, 22], [41, 29]] as P2[]) { const [x, z] = L(a, b); Rf.cyl(x, ROOF + PH, z, 0.12, 0.06, 7, 6, col('#7d8084')); }
    // two dishes on the penthouse roof, facing south
    for (const [a, b] of [[27, 30], [43, 21]] as P2[]) {
      const [x, z] = L(a, b), d = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 6, 0, Math.PI * 2, 0, 0.9), new THREE.MeshStandardMaterial({ color: '#dcdcd8', roughness: 0.6, side: THREE.DoubleSide }));
      d.scale.set(1, 0.35, 1); d.position.set(x, ROOF + PH + 1.4, z); const s = dirW(1, 0); d.rotation.set(-1.1 * s[1], 0, 1.1 * s[0]); d.userData.rigid = true; root.add(d);
      Rf.cyl(x, ROOF + PH, z, 0.1, 0.1, 1.2, 6, col('#77797b'));
    }
    // the name on the top band at the Beale-and-Main corner, on the Main face and the Beale (north) face
    const sg = signTex(), sw = 9.2, sh = 2.3, sy = YT + 0.8;
    plane(sg, 10.5, B0 - DP - 0.06, sy, sw, sh, [0, -1], 1.2, true);
    plane(sg, A0 - DP - 0.06, 11.5, sy, sw, sh, [-1, 0], 1.2, true);

    const bt = bayTex(), lt = lobbyTex();
    add(Pr, paint); add(Rf, paint, false);
    add(Gl, lit({ map: bt.map, emissiveMap: bt.lit, roughness: 0.2, metalness: 0.55 }, 0.6));
    add(Lb, lit({ map: lt.map, emissiveMap: lt.lit, roughness: 0.3 }, 0.8), false);
    // solid: the building to its roof (stand on it: game/pit.ts groundAt), the penthouse over it
    solid(A0 - 0.3, A1 + 0.3, B0 - 0.3, B1 + 0.3, ROOF);
    solid(PA0, PA1, PB0, PB1, ROOF + PH);
    for (const [a, b, w, d, h] of [[12, 12, 4.2, 3, 1.8], [56, 12, 4.2, 3, 1.8], [12, 38, 3.2, 3.2, 1.4], [56, 38, 5, 3, 2.1], [35, 8, 6, 2.4, 1.2], [35, 42, 3, 3, 1.6]] as number[][]) solid(a - w / 2, a + w / 2, b - d / 2, b + d / 2, ROOF + h);
  }

  // ---------- the grounds: the lawns, the walks, the front entrance on Main, the flagpole and the name stone
  // the map paves a city block this built-up; this one is lawn all round the building (the drone and aerial shots),
  // all but the parking lot toward Beale and Second. The lot's outline from the map (its landuse), the lot and the two
  // parks (drawn green by the map already) left out; laid in 1.5 m rows
  if (grass) {
    const inP = (q: P2[], a: number, b: number) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > b) !== (q[j][1] > b) && a < q[j][0] + ((b - q[j][1]) * (q[i][0] - q[j][0])) / (q[i][1] - q[j][1])) c = !c; return c; };
    const BLOCK: P2[] = [[-22, 93.7], [-64.1, 83.6], [-69.1, 77.7], [-61.6, 45.6], [-35.9, 27.6], [-45.3, -3.6], [-48.7, -9.3], [-47.1, -15.5], [-43.8, -20.4], [-40.3, -22.7], [-33.4, -22.9], [-11.5, -21.4], [115.8, -21.4], [118.6, -17.2], [118.9, 62.4], [58.8, 78.6], [49.1, 108], [20.6, 103.6]];
    const LOT: P2[] = [[-41.7, 86.1], [-26.9, 68.6], [-18.9, 68.9], [-10, 73.8], [-5.9, 70.3], [26, 76.1], [22, 81.5], [32.6, 102.7], [20.6, 100.1], [15.6, 89.8], [13.9, 89.6], [15.7, 98.9], [-21.8, 90.5], [-24.5, 77.5], [-35.5, 87.5]];
    const ELV: P2[] = [[-45.3, -3.6], [-48.7, -9.3], [-61.6, 45.6], [-58.5, 46], [-47, 33.9], [-39.5, 34.5], [-35.9, 27.6]];
    const lawn = (a: number, b: number) => inP(BLOCK, a, b) && !inP(LOT, a, b) && !inP(ELV, a, b) && !(a > -4.5 && a < 73 && b > -4.5 && b < 55) && !(Math.abs(a - 34) < 2.8 && b < -4 && b > -25) && !(b > 68 && a < 30 && a > -30);
    const Gr = new G(), S = 1.5, k = col('#ffffff');
    for (let b = -24; b < 110; b += S) {
      let run = -1;
      for (let a = -70; a <= 122; a += S) {
        const on = a < 122 - S && lawn(a + S / 2, b + S / 2);
        if (on && run < 0) run = a;
        if (!on && run >= 0) {
          const q = [V(run, b, 0.03), V(a, b, 0.03), V(a, b + S, 0.03), V(run, b + S, 0.03)];
          Gr.quad(q[0], q[1], q[2], q[3], [q[0][0] / 5, q[0][2] / 5], [q[1][0] / 5, q[1][2] / 5], [q[2][0] / 5, q[2][2] / 5], [q[3][0] / 5, q[3][2] / 5], [0, 1, 0], k);
          run = -1;
        }
      }
    }
    if (!Gr.empty) { const me = Gr.build(grass, false); root.add(me); }
  }
  {
    const Wk = new G(), walk = col('#c2bdb2');
    const flat = (pts: P2[], y = 0.05, k = walk) => { const q = pts.map(([a, b]) => V(a, b, y)); Wk.quad(q[0], q[1], q[2], q[3], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], k); };
    const strip = (a0: number, b0: number, a1: number, b1: number, w: number) => {
      const l = Math.hypot(a1 - a0, b1 - b0), na = -(b1 - b0) / l * w / 2, nb = (a1 - a0) / l * w / 2;
      flat([[a0 + na, b0 + nb], [a1 + na, b1 + nb], [a1 - na, b1 - nb], [a0 - na, b0 - nb]]);
    };
    // round the building, a ring of walk
    flat([[-4, -4], [72.5, -4], [72.5, -1.2], [-4, -1.2]]); flat([[-4, 51.6], [72.5, 51.6], [72.5, 54.4], [-4, 54.4]]);
    flat([[-4, -1.2], [-1.2, -1.2], [-1.2, 51.6], [-4, 51.6]]); flat([[69.7, -1.2], [72.5, -1.2], [72.5, 51.6], [69.7, 51.6]]);
    // the front walk from Main to the doors, the entrance landing
    strip(34, -24, 34, -4, 5); flat([[27, -6], [41, -6], [41, -1.2], [27, -1.2]], 0.07, col('#b4afa4'));
    // across the lawn: from Beale by the statue, from the park, from Second
    strip(-34, 26, -4, 22, 2.6); strip(72.5, 40, 100, 80, 2.6); strip(40, 54.4, 30, 85, 2.4);
    root.add(Wk.build(paint, false));
    // the flagpole on the Main lawn
    const Fp = new G(); const [fx, fz] = L(30, -14);
    Fp.cyl(fx, 0, fz, 0.9, 0.9, 0.35, 12, col('#9a958b')); Fp.cyl(fx, 0.35, fz, 0.14, 0.07, 18, 8, col('#d9dbdd')); Fp.cyl(fx, 18.35, fz, 0.16, 0.16, 0.25, 8, col('#c9a84a'));
    add(Fp, paint, shadow, false);
    const flagC = document.createElement('canvas'); flagC.width = 76; flagC.height = 40; const fg = flagC.getContext('2d')!;
    for (let i = 0; i < 13; i++) { fg.fillStyle = i % 2 ? '#f4f4f0' : '#b22234'; fg.fillRect(0, (i * 40) / 13, 76, 40 / 13 + 0.5); }
    fg.fillStyle = '#3c3b6e'; fg.fillRect(0, 0, 30, 21.5); fg.fillStyle = '#fff'; for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) fg.fillRect(2.5 + x * 4.6 + (y % 2) * 2.3, 2 + y * 4, 1, 1);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.8, 8, 1), new THREE.MeshStandardMaterial({ map: tex(flagC), roughness: 0.8, side: THREE.DoubleSide }));
    { const pa = flag.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i) + 1.7; pa.setZ(i, Math.sin(x * 1.6) * 0.14 * (x / 3.4)); } flag.geometry.computeVertexNormals(); }
    { const d = dirW(1, 0); flag.position.set(fx + d[0] * 1.75, 17.2, fz + d[1] * 1.75); flag.rotation.y = Math.atan2(d[1], -d[0]) + Math.PI; flag.userData.rigid = true; root.add(flag); }
    C.addCircle(fx, fz, 0.9);
    // the name stone at the head of the front walk, facing Main
    const Ns = new G(); Ns.box(F0, 34, -21, 0, 7.4, 0.35, 1.2, col('#8d897f')); Ns.box(F0, 34, -21, 0.35, 6.8, 1.3, 0.8, col('#2f3134')); add(Ns, paint);
    plane(stoneTex(), 34, -21.42, 1.0, 6.6, 1.2, [0, -1], 0.7);
    solid(30.3, 37.7, -21.6, -20.4, 1.65);
  }

  // ---------- MLK Reflection Park (Dr. MLK Jr Ave and Second): the plaza, the Mountaintop sculpture, the red canopies
  const PK: P2 = [110.5, 95.4];
  {
    const pc = PK, R = 15;
    // the plaza: a round of pale pavers, a darker ring at its edge
    const pv = new THREE.Mesh(new THREE.CircleGeometry(R, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: paverTex(), roughness: 0.9 }));
    { const t = (pv.material as THREE.MeshStandardMaterial).map!; t.repeat.set(R / 2.5, R / 2.5); }
    { const [x, z] = L(pc[0], pc[1]); pv.position.set(x, 0.05, z); pv.receiveShadow = true; root.add(pv); }
    const Pk = new G(), rust = col('#6b3a24'), rustD = col('#52301f'), conc = col('#bdb8ad');
    // the edge ring and the curved seat walls round the back (toward the building), leaving the corner open
    const arcWall = (r0: number, r1: number, t0: number, t1: number, y0: number, y1: number, k: THREE.Color) => {
      const n = Math.max(4, Math.round((t1 - t0) * r1 / 1.5));
      for (let i = 0; i < n; i++) {
        const a0 = t0 + ((t1 - t0) * i) / n, a1 = t0 + ((t1 - t0) * (i + 1)) / n;
        const P = (r: number, t: number) => L(pc[0] + Math.cos(t) * r, pc[1] + Math.sin(t) * r);
        const o0 = P(r1, a0), o1 = P(r1, a1), i0 = P(r0, a0), i1 = P(r0, a1), am = (a0 + a1) / 2, out = dirW(Math.cos(am), Math.sin(am));
        Pk.wall(o0, o1, y0, y1, out, 0, 1, 0, 1, k); Pk.wall(i0, i1, y0, y1, [-out[0], -out[1]], 0, 1, 0, 1, k);
        Pk.quad([o0[0], y1, o0[1]], [o1[0], y1, o1[1]], [i1[0], y1, i1[1]], [i0[0], y1, i0[1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], k);
      }
    };
    arcWall(R - 0.25, R, 0, Math.PI * 2, 0, 0.12, col('#8c867a'));
    // the corner is southeast (+a, +b): the seat walls wrap the north and west of the plaza
    arcWall(R - 2.4, R - 1.8, Math.PI * 0.85, Math.PI * 1.45, 0, 0.5, conc);
    arcWall(R - 2.4, R - 1.8, Math.PI * 1.55, Math.PI * 1.95, 0, 0.5, conc);
    // the sculpture: on its low base, facing the corner. A tall leaning peak (the mountaintop), two low wedges
    // climbing to it, two half-round arches, a broken slab; the plaque on the front of the base
    const K = 1.3; // the pieces below are drawn at 1/1.3 scale
    const sc = (u: number, v: number): P2 => { const c = Math.cos(-0.6), s = Math.sin(-0.6); u *= K; v *= K; return [pc[0] + u * c - v * s, pc[1] + u * s + v * c]; };
    const Sc = new G();
    const slab = (pts: [number, number, number][], th: number, k: THREE.Color) => {
      // a plate: a flat polygon in a vertical plane (u along, y up) at offset v, th thick
      pts = pts.map(([u, v, y]) => [u, v, yb + (y - yb) * K]); th *= K;
      const n = pts.length, F = pts.map(([u, v, y]) => { const [a, b] = sc(u, v - th / 2); return V(a, b, y); }), B = pts.map(([u, v, y]) => { const [a, b] = sc(u, v + th / 2); return V(a, b, y); });
      const nf = dirW(...(() => { const q = sc(0, -1), o = sc(0, 0); return [q[0] - o[0], q[1] - o[1]] as P2; })());
      for (let i = 1; i < n - 1; i++) { Sc.tri(F[0], F[i], F[i + 1], [0, 0], [1, 0], [1, 1], [nf[0], 0, nf[1]], k); Sc.tri(B[0], B[i], B[i + 1], [0, 0], [1, 0], [1, 1], [-nf[0], 0, -nf[1]], k); }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, mx = (F[i][0] + F[j][0]) / 2 - (F[0][0] + F[1][0] + F[2][0]) / 3, mz = (F[i][2] + F[j][2]) / 2 - (F[0][2] + F[1][2] + F[2][2]) / 3, my = (F[i][1] + F[j][1]) / 2 - (F[0][1] + F[1][1] + F[2][1]) / 3; Sc.quad(F[i], F[j], B[j], B[i], [0, 0], [1, 0], [1, 1], [0, 1], [mx, my, mz], k); }
    };
    Pk.box(F0, ...sc(0, 0), 0.05, 7.6 * K, 0.3, 4.4 * K, col('#8f897d'));
    const yb = 0.35;
    slab([[-2.6, -0.2, yb], [0.9, -0.2, yb], [0.2, -0.2, yb + 2.2], [-0.4, -0.2, yb + 4.3], [-1.1, -0.2, yb + 4.0]], 0.9, rust); // the peak, its folded hood
    slab([[-0.6, 0.55, yb + 3.0], [0.3, 0.55, yb + 2.1], [-0.4, 0.55, yb + 4.25]], 0.5, rustD);
    slab([[-3.7, 0.9, yb], [-0.4, 0.9, yb], [-1.5, 0.9, yb + 1.8]], 0.35, rustD); // a wedge climbing to it from behind
    slab([[0.6, -1.1, yb], [2.6, -1.1, yb], [0.8, -1.1, yb + 1.6]], 0.7, rust); // the front wedge with the plaque
    slab([[-1.6, 1.4, yb], [1.0, 1.4, yb], [0.2, 1.4, yb + 2.6], [-0.6, 1.4, yb + 2.6]], 0.3, rust); // the shoulder behind
    const arch = (cu: number, cv: number, r: number, th: number) => {
      const pts: [number, number, number][] = []; for (let i = 0; i <= 10; i++) { const t = (i / 10) * Math.PI; pts.push([cu - Math.cos(t) * r, cv, yb + Math.sin(t) * r * 0.75]); }
      slab(pts, th, rust);
    };
    arch(2.4, 0.6, 1.5, 0.25); arch(-2.9, -0.9, 1.1, 0.25);
    root.add(Sc.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.35 }), shadow));
    { const me = root.children[root.children.length - 1]; me.userData.rigid = true; }
    // the plaque on the front wedge: Dr. King's words (the real inscription is longer; these lines are his)
    { const [a, b] = sc(1.2, -1.47), d = dirW(...(() => { const q = sc(0, -1), o = sc(0, 0); return [q[0] - o[0], q[1] - o[1]] as P2; })());
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.6), new THREE.MeshStandardMaterial({ map: plaqueTex('I\'VE BEEN TO THE MOUNTAINTOP', ['"I may not get there with you.', 'But I want you to know tonight', 'that we, as a people, will get', 'to the promised land."', 'Dr. Martin Luther King, Jr.', 'April 3, 1968'], '#3f5a48'), roughness: 0.5, metalness: 0.5 }));
      const [x, z] = L(a, b); pl.position.set(x, yb + 0.55 * K, z); pl.scale.setScalar(K); pl.rotation.y = Math.atan2(d[0], d[1]); pl.userData.rigid = true; root.add(pl); }
    { const c = [sc(-3.8, -2.2), sc(3.8, -2.2), sc(3.8, 2.2), sc(-3.8, 2.2)].map(([a, b]) => L(a, b)); C.addPoly(c.flat(), 5.9); }
    // the red canopies: flat steel shades on black posts, tipped a little, round the plaza and along the walk to it
    const Cn = new G(), red = col('#c8312c'), post = col('#1f2124');
    const canopy = (a: number, b: number, yaw: number, w: number, d: number) => {
      const ca = Math.cos(yaw), sa = Math.sin(yaw), P = (u: number, v: number): P2 => [a + u * ca - v * sa, b + u * sa + v * ca];
      const hy = 3.4, tilt = 0.35, q = [P(-w / 2, -d / 2), P(w / 2, -d / 2), P(w / 2, d / 2), P(-w / 2, d / 2)], ys = [hy + tilt, hy + tilt, hy - tilt, hy - tilt];
      const T = q.map(([qa, qb], i) => V(qa, qb, ys[i])), Bt = q.map(([qa, qb], i) => V(qa, qb, ys[i] - 0.14));
      Cn.quad(T[0], T[1], T[2], T[3], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], red); Cn.quad(Bt[0], Bt[1], Bt[2], Bt[3], [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], col('#a52824'));
      for (let e = 0; e < 4; e++) { const f = (e + 1) % 4, m = P(...([[0, -1], [1, 0], [0, 1], [-1, 0]][e] as P2)), o = [m[0] - a, m[1] - b] as P2, n = dirW(o[0], o[1]); Cn.quad(Bt[e], Bt[f], T[f], T[e], [0, 0], [1, 0], [1, 1], [0, 1], [n[0], 0, n[1]], red); }
      for (const [u, v] of [[-w / 2 + 0.4, 0], [w / 2 - 0.4, 0]] as P2[]) { const [pa, pb] = P(u, v), [x, z] = L(pa, pb); Cn.cyl(x, 0, z, 0.09, 0.09, hy, 6, post); C.addCircle(x, z, 0.14); }
    };
    canopy(pc[0] - 13, pc[1] - 6, 0.5, 5.5, 3); canopy(pc[0] - 8, pc[1] - 13, -0.3, 5.5, 3); canopy(pc[0] - 21, pc[1] - 12, 0.9, 5, 2.8); canopy(pc[0] - 4, pc[1] + 12, 0.2, 5, 2.8);
    // little round ground lights in the pavers, round the sculpture
    for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2, [x, z] = L(pc[0] + Math.cos(t) * 6, pc[1] + Math.sin(t) * 6); Pk.cyl(x, 0.05, z, 0.16, 0.16, 0.05, 8, col('#8a7a55')); }
    add(Pk, paint, false, false); add(Cn, paint, shadow, true);
    // the seat walls are low ledges to sit or hop on
    for (const [t0, t1] of [[0.85, 1.45], [1.55, 1.95]]) for (let i = 0; i < 6; i++) {
      const t = Math.PI * (t0 + ((t1 - t0) * (i + 0.5)) / 6), [a, b] = [pc[0] + Math.cos(t) * (R - 2.1), pc[1] + Math.sin(t) * (R - 2.1)];
      const span = (Math.PI * (t1 - t0) * (R - 2.1)) / 6 / 2, ta = -Math.sin(t), tb = Math.cos(t), ra = Math.cos(t) * 0.3, rb = Math.sin(t) * 0.3;
      C.addPoly([L(a - ta * span - ra, b - tb * span - rb), L(a + ta * span - ra, b + tb * span - rb), L(a + ta * span + ra, b + tb * span + rb), L(a - ta * span + ra, b - tb * span + rb)].flat(), 0.5);
    }
  }

  // ---------- the Elvis statue on Beale by Main
  const EL: P2 = [-42.5, 28.8];
  {
    const [ex, ez] = L(EL[0], EL[1]);
    const St = new G(), stepC = col('#b9b3a6'), granite = col('#b49f86');
    // three round steps, the fence ring, the round pedestal
    St.cyl(ex, 0, ez, 4.4, 4.4, 0.18, 32, stepC); St.cyl(ex, 0.18, ez, 4.0, 4.0, 0.18, 32, stepC); St.cyl(ex, 0.36, ez, 3.6, 3.6, 0.18, 32, col('#c4beb2'));
    // lids for the steps (the cylinder sides are open)
    const lids = new G();
    for (const [r, y] of [[4.4, 0.18], [4.0, 0.36], [3.6, 0.54]] as P2[]) for (let i = 0; i < 32; i++) { const a0 = (i / 32) * Math.PI * 2, a1 = ((i + 1) / 32) * Math.PI * 2; lids.tri([ex, y, ez], [ex + Math.cos(a0) * r, y, ez + Math.sin(a0) * r], [ex + Math.cos(a1) * r, y, ez + Math.sin(a1) * r], [0, 0], [1, 0], [1, 1], [0, 1, 0], i % 2 ? stepC : col('#c0baae')); }
    // the pedestal: round, rough granite, a cap
    St.cyl(ex, 0.54, ez, 0.95, 0.95, 1.55, 16, granite); St.cyl(ex, 2.09, ez, 1.02, 1.02, 0.08, 16, col('#a8937a'));
    for (let i = 0; i < 16; i++) { const a0 = (i / 16) * Math.PI * 2, a1 = ((i + 1) / 16) * Math.PI * 2; lids.tri([ex, 2.17, ez], [ex + Math.cos(a0) * 1.02, 2.17, ez + Math.sin(a0) * 1.02], [ex + Math.cos(a1) * 1.02, 2.17, ez + Math.sin(a1) * 1.02], [0, 0], [1, 0], [1, 1], [0, 1, 0], col('#a8937a')); }
    // the fence: black posts every so often, two rails, bars between; an opening toward Beale for the plaque stand
    const iron = col('#1c1d20'), FR = 3.3;
    for (let i = 0; i < 64; i++) {
      const t = (i / 64) * Math.PI * 2, x = ex + Math.cos(t) * FR, z = ez + Math.sin(t) * FR;
      St.box({ ox: x, oz: z, ux: -Math.sin(t), uz: Math.cos(t), nx: Math.cos(t), nz: Math.sin(t) }, 0, 0, 0.54, i % 8 ? 0.035 : 0.1, i % 8 ? 1.05 : 1.12, i % 8 ? 0.035 : 0.1, iron);
    }
    for (const y of [0.62, 1.52]) for (let i = 0; i < 32; i++) {
      const a0 = (i / 32) * Math.PI * 2, a1 = ((i + 1) / 32) * Math.PI * 2;
      const p0: P2 = [ex + Math.cos(a0) * FR, ez + Math.sin(a0) * FR], p1: P2 = [ex + Math.cos(a1) * FR, ez + Math.sin(a1) * FR], m = (a0 + a1) / 2;
      St.wall(p0, p1, y, y + 0.06, [Math.cos(m), Math.sin(m)], 0, 1, 0, 1, iron); St.wall(p0, p1, y, y + 0.06, [-Math.cos(m), -Math.sin(m)], 0, 1, 0, 1, iron);
      St.quad([p0[0], y + 0.06, p0[1]], [p1[0], y + 0.06, p1[1]], [p1[0] - Math.cos(m) * 0.05, y + 0.06, p1[1] - Math.sin(m) * 0.05], [p0[0] - Math.cos(m) * 0.05, y + 0.06, p0[1] - Math.sin(m) * 0.05], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], iron);
    }
    add(St, paint); add(lids, paint, false);
    // the plaque on its stand, outside the fence toward Beale
    { const d = dirW(-1, 0.25), [px, pz] = [ex + d[0] * 3.75 / Math.hypot(...d), ez + d[1] * 3.75 / Math.hypot(...d)];
      const sp = new G(); sp.cyl(px, 0.54, pz, 0.05, 0.05, 0.85, 6, iron); add(sp, paint, false);
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.42), new THREE.MeshStandardMaterial({ map: plaqueTex('ELVIS PRESLEY', ['1935 - 1977', 'The King of Rock \'n\' Roll', 'got his start right here', 'on Beale Street']), roughness: 0.5, metalness: 0.4 }));
      pl.position.set(px, 1.48, pz); pl.rotation.set(-0.5, Math.atan2(d[0], d[1]), 0, 'YXZ'); pl.userData.rigid = true; root.add(pl); }
    // the figure: bronze, about 2.6 m, facing Beale. Legs spread wide, his left knee bent, leaning into the strum;
    // the guitar across his body, its neck up to his left; the jacket, the pompadour
    const bronze = new THREE.MeshStandardMaterial({ color: '#4d4b44', roughness: 0.45, metalness: 0.65 });
    const fig = new THREE.Group(); fig.position.set(ex, 2.17, ez); { const d = dirW(-1, 0.25); fig.rotation.y = Math.atan2(d[0], d[1]); }
    const S = 1.45; // the figure is a bit over life size
    const limb = (a: number[], b: number[], r0: number, r1 = r0) => {
      const va = new THREE.Vector3(a[0], a[1], a[2]).multiplyScalar(S), vb = new THREE.Vector3(b[0], b[1], b[2]).multiplyScalar(S), len = va.distanceTo(vb);
      const g = new THREE.CylinderGeometry(r1 * S, r0 * S, len, 8, 1); const me = new THREE.Mesh(g, bronze);
      me.position.copy(va).add(vb).multiplyScalar(0.5); me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()); fig.add(me);
      const j = new THREE.Mesh(new THREE.SphereGeometry(r1 * S, 8, 6), bronze); j.position.copy(vb); fig.add(j);
    };
    const blob = (p: number[], s: number[], rot: number[] = [0, 0, 0]) => { const me = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), bronze); me.position.set(p[0] * S, p[1] * S, p[2] * S); me.scale.set(s[0] * S, s[1] * S, s[2] * S); me.rotation.set(rot[0], rot[1], rot[2]); fig.add(me); return me; };
    // x: his left, y: up, z: forward (toward Beale)
    limb([0.36, 0.06, 0.08], [0.24, 0.5, 0.12], 0.075, 0.085); limb([0.24, 0.5, 0.12], [0.12, 0.98, 0.02], 0.085, 0.1); // left leg, knee bent forward
    limb([-0.42, 0.06, -0.1], [-0.27, 0.52, -0.05], 0.075, 0.085); limb([-0.27, 0.52, -0.05], [-0.12, 0.98, 0.0], 0.085, 0.1); // right leg, straight and wide
    blob([0.38, 0.04, 0.16], [0.07, 0.05, 0.15]); blob([-0.44, 0.04, -0.04], [0.07, 0.05, 0.15], [0, 0.4, 0]); // the shoes
    blob([0, 1.02, 0.0], [0.2, 0.13, 0.13]); // the hips
    limb([0, 1.0, 0.0], [0.03, 1.42, 0.05], 0.17, 0.2); // the jacket over the chest
    blob([0.02, 1.25, 0.03], [0.21, 0.27, 0.15]);
    blob([0.03, 1.44, 0.05], [0.25, 0.07, 0.14]); // the shoulders
    limb([0.03, 1.47, 0.05], [0.04, 1.56, 0.06], 0.055); // the neck
    blob([0.05, 1.66, 0.09], [0.1, 0.12, 0.11]); // the head, tipped down a little
    blob([0.05, 1.75, 0.07], [0.1, 0.06, 0.13], [0.3, 0, 0]); // the pompadour
    // the arms: his right strums at the guitar's body, his left holds the neck out to his left
    limb([-0.23, 1.43, 0.05], [-0.3, 1.18, 0.16], 0.055, 0.06); limb([-0.3, 1.18, 0.16], [-0.06, 1.08, 0.26], 0.05, 0.045);
    limb([0.27, 1.43, 0.05], [0.42, 1.24, 0.2], 0.055, 0.06); limb([0.42, 1.24, 0.2], [0.5, 1.38, 0.34], 0.05, 0.045);
    // the guitar: a flattened body in front of his hips, the neck up across to his left hand, the headstock
    blob([-0.04, 1.12, 0.22], [0.2, 0.16, 0.05], [0, 0, 0.45]);
    blob([0.1, 1.2, 0.22], [0.15, 0.12, 0.05], [0, 0, 0.45]);
    limb([0.12, 1.2, 0.24], [0.55, 1.42, 0.36], 0.025, 0.022); blob([0.6, 1.45, 0.37], [0.06, 0.035, 0.02], [0, 0, 0.45]);
    fig.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = shadow; o.userData.rigid = true; } });
    root.add(fig);
    C.addCircle(ex, ez, FR + 0.1);
    // the steps are a raised floor (game/pit.ts groundAt): you can walk up them to the fence
    const ringP = (r: number) => { const p: number[] = []; for (let i = 0; i < 24; i++) { const t = (i / 24) * Math.PI * 2; p.push(ex + Math.cos(t) * r, ez + Math.sin(t) * r); } return p; };
    floors.push({ p: ringP(4.4), h: 0.18 }, { p: ringP(4.0), h: 0.36 }, { p: ringP(3.6), h: 0.54 });
  }

  return { root, skip, floors, setNight(n) { for (const [m, k] of night) m.emissiveIntensity = n * k; } };
}
