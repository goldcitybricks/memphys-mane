// One Commerce Square, 40 S Main St, from Jack's aerials and street shots (5 Dec 2026). Modeled and painted in our own
// style; no photo pixels are used.
//
//  the tower: 121 m of off-white concrete, a deep-set band of glass on every floor between solid sill bands, solid
//    corner piers, a tall solid parapet band at the top carrying the red circle sign on all four faces, mechanical
//    units and masts on the roof, and a two-story colonnade at the foot (square columns in front of a recessed lobby)
//  the bank hall at Monroe and Second (the Annex): granite, giant columns along the two street fronts over a plinth,
//    a deep entablature, an attic story, the green copper roof edge round a flat roof with a skylight grid
//  the parking garage behind it on Second toward Union: open concrete decks, a stair tower on the roof
//  the plaza on the Main Street side: granite paving, three flags
//
// The real sign is a bank brand: the game name is in NAMES (Jack chose "i trust", 5 Dec 2026), the red circle stays.
// One Commerce Square is the building's name and stays.
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import { G, col, canvas, tex, frame, W, Wd, rng, type Fr, type P2 } from './orangemound';

export const COMMERCE_NAMES = {
  mark: 'i', // in the red circle
  word: 'trust', // beside it (the real sign says "bank")
  tower: 'ONE COMMERCE SQUARE',
};

// local frame: a runs east along Monroe, b runs north along Main; the origin is the tower's corner at Main and Monroe.
// From the map: the tower a 0..34.1, b -43.3..0; the bank hall a 38.2..84.3, b -45..2; the garage a 38.7..84.7,
// b -93..-45; Monroe's centerline at b 9.4, Second's at a 94.5, Main's mall at a -27.
const N: P2 = [0.32719, -0.9447];
const F0: Fr = frame(-4822.3, -1553.7, N[0], N[1]);
const L = (a: number, b: number) => W(F0, a, b);
const dirW = (da: number, db: number): P2 => Wd(F0, da, db);
const V = (a: number, b: number, y: number) => { const [x, z] = L(a, b); return [x, y, z]; };

const NAMES_OSM = ['One Commerce Square', 'The Annex at One Commerce Square', 'One Commerce Square Garage'];
const ids = (D: RealData) => NAMES_OSM.map((n) => D.buildings.findIndex((b) => b.n === n)).filter((i) => i >= 0);
export const commerceIds = (D: RealData) => new Set(ids(D).length === 3 ? ids(D) : []);

// ---------- painted textures
// the tower's glass: one floor of glass a row, a mullion every 1.5 m; a tile is 6 m x 4 floors
function bandGlassTex() {
  const [c, g] = canvas(256, 256), [l, lg] = canvas(256, 256), r = rng(41);
  lg.fillStyle = '#000'; lg.fillRect(0, 0, 256, 256);
  for (let f = 0; f < 4; f++) {
    const y = f * 64, gr = g.createLinearGradient(0, y, 0, y + 64);
    gr.addColorStop(0, '#1a2229'); gr.addColorStop(0.35, '#3e4e5a'); gr.addColorStop(1, '#27323b');
    g.fillStyle = gr; g.fillRect(0, y, 256, 64);
    for (let k = 0; k < 4; k++) {
      g.fillStyle = '#8a8f92'; g.fillRect(k * 64, y, 3, 64);
      if (r() < 0.55) { lg.fillStyle = r() < 0.5 ? '#ffe2a8' : '#f4f0e0'; lg.fillRect(k * 64 + 3, y + 22, 61, 42); }
    }
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(0, y + 22, 256, 2);
  }
  return { map: tex(c, true), lit: tex(l, true) };
}
// the lobby behind the colonnade: tall dark glass in bronze frames, warm inside at night
function lobbyTex() {
  const [c, g] = canvas(256, 256), [l, lg] = canvas(256, 256);
  g.fillStyle = '#3a3026'; g.fillRect(0, 0, 256, 256); lg.fillStyle = '#000'; lg.fillRect(0, 0, 256, 256);
  for (const x of [6, 134]) {
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#202830'); gr.addColorStop(1, '#55646e');
    g.fillStyle = gr; g.fillRect(x, 8, 116, 240); g.fillStyle = '#3a3026'; g.fillRect(x, 120, 116, 5);
    lg.fillStyle = '#ffdca0'; lg.fillRect(x, 8, 116, 240);
  }
  return { map: tex(c, true), lit: tex(l, true) };
}
// the sign: the red circle with a white i, the word in a dark serif beside it, on the parapet's off-white
function signTex(bg: string) {
  const w = 1024, h = 256, [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  g.fillStyle = bg; g.fillRect(0, 0, w, h); lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  for (const [cx, fill, lfill] of [[150, '#c8102e', '#ff2a3a']] as const) {
    for (const [q, f] of [[g, fill], [lg, lfill]] as const) { q.fillStyle = f; q.beginPath(); q.arc(cx, 128, 104, 0, Math.PI * 2); q.fill(); }
    for (const q of [g, lg]) {
      q.fillStyle = '#ffffff'; q.beginPath(); q.arc(cx, 72, 17, 0, Math.PI * 2); q.fill();
      q.font = '900 150px Georgia, "Times New Roman", serif'; q.textAlign = 'center'; q.textBaseline = 'alphabetic'; q.fillText('ı', cx, 212);
    }
  }
  g.font = '700 190px Georgia, "Times New Roman", serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#2a2a2e'; g.fillText(COMMERCE_NAMES.word, 290, 196);
  lg.font = g.font; lg.textAlign = 'left'; lg.textBaseline = 'alphabetic'; lg.fillStyle = '#e8e4dc'; lg.fillText(COMMERCE_NAMES.word, 290, 196);
  return { map: tex(c), lit: tex(l) };
}
// the bank hall's wall, one bay (5.1 m) by 16 m: granite courses, a tall window over two floors with a bronze
// spandrel, the attic's small window, pilaster strips at the bay edges
function bankTex() {
  const w = 128, h = 512, [c, g] = canvas(w, h), [l, lg] = canvas(w, h), r = rng(17);
  g.fillStyle = '#d2cbbb'; g.fillRect(0, 0, w, h); lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(0,0,0,0.07)'; g.fillRect(0, y, w, 1.5); }
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${(r() * 0.06).toFixed(3)})`; g.fillRect(r() * w, r() * h, 2, 2); }
  const Y = (m: number) => h - (m / 16) * h; // meters up -> pixel row
  g.fillStyle = '#bdb5a3'; g.fillRect(0, Y(1.4), w, Y(0) - Y(1.4)); // the plinth
  // the tall window: 2.3 m to 10.2 m, a bronze spandrel at 6 m
  const x0 = 34, x1 = 94;
  g.fillStyle = '#a89f8c'; g.fillRect(x0 - 5, Y(10.5), x1 - x0 + 10, Y(2.0) - Y(10.5));
  const gr = g.createLinearGradient(0, Y(10.2), 0, Y(2.3)); gr.addColorStop(0, '#2a333b'); gr.addColorStop(1, '#4d5a63');
  g.fillStyle = gr; g.fillRect(x0, Y(10.2), x1 - x0, Y(2.3) - Y(10.2));
  g.fillStyle = '#5a4a36'; g.fillRect(x0, Y(6.4), x1 - x0, Y(5.6) - Y(6.4));
  g.fillStyle = '#6a5a44'; for (const x of [x0 + 19, x0 + 40]) g.fillRect(x, Y(10.2), 2, Y(2.3) - Y(10.2));
  lg.fillStyle = '#ffd9a0'; lg.fillRect(x0, Y(10.2), x1 - x0, Y(6.4) - Y(10.2)); lg.fillRect(x0, Y(5.6), x1 - x0, Y(2.3) - Y(5.6));
  // the attic window
  g.fillStyle = '#2c343a'; g.fillRect(44, Y(14.6), 40, Y(13.2) - Y(14.6));
  { lg.fillStyle = '#806a48'; lg.fillRect(44, Y(14.6), 40, Y(13.2) - Y(14.6)); }
  g.fillStyle = '#c4bcaa'; g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h);
  return { map: tex(c, true), lit: tex(l, true) };
}
// the garage's open decks: a slab band, a low wall, the dark open strip; piers every 8 m; tile 8 m x 4 decks (14 m)
function garageTex() {
  const [c, g] = canvas(128, 256), [l, lg] = canvas(128, 256), r = rng(23);
  g.fillStyle = '#c9c3b6'; g.fillRect(0, 0, 128, 256); lg.fillStyle = '#000'; lg.fillRect(0, 0, 128, 256);
  for (let k = 0; k < 4; k++) {
    const y = k * 64;
    g.fillStyle = '#1e2124'; g.fillRect(10, y + 4, 108, 30);
    for (let i = 0; i < 3; i++) if (r() < 0.6) { g.fillStyle = ['#7a2a2a', '#3a4a5a', '#8a8a86', '#2a2a2c'][Math.floor(r() * 4)]; g.fillRect(14 + i * 34 + r() * 8, y + 24, 22, 10); }
    lg.fillStyle = '#c8d8d0'; lg.fillRect(10, y + 6, 108, 3); lg.fillStyle = '#20282a'; lg.fillRect(10, y + 9, 108, 24);
    g.fillStyle = 'rgba(0,0,0,0.1)'; g.fillRect(0, y + 62, 128, 2);
  }
  g.fillStyle = '#d4cec2'; g.fillRect(0, 0, 10, 256); g.fillRect(118, 0, 10, 256);
  return { map: tex(c, true), lit: tex(l, true) };
}
function skylightTex() {
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#c9bc98'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) for (let x = 0; x < 128; x += 16) { g.fillStyle = '#2c3236'; g.fillRect(x + 2, y + 2, 12, 12); }
  return tex(c, true);
}
function flagTex(kind: 'us' | 'tn' | 'co') {
  const [c, g] = canvas(192, 128);
  if (kind === 'us') {
    for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#b22234'; g.fillRect(0, (i * 128) / 13, 192, 128 / 13 + 1); }
    g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, 80, 69); g.fillStyle = '#fff';
    for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) g.fillRect(6 + x * 12 + (y % 2) * 6, 6 + y * 13, 3, 3);
  } else if (kind === 'tn') {
    g.fillStyle = '#cc0000'; g.fillRect(0, 0, 192, 128); g.fillStyle = '#ffffff'; g.fillRect(172, 0, 4, 128); g.fillStyle = '#002868'; g.fillRect(176, 0, 16, 128);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(86, 64, 36, 0, Math.PI * 2); g.fill(); g.fillStyle = '#002868'; g.beginPath(); g.arc(86, 64, 32, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; for (const [x, y] of [[86, 44], [68, 76], [104, 76]]) { g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill(); }
  } else {
    g.fillStyle = '#c8102e'; g.fillRect(0, 0, 192, 128); g.fillStyle = '#fff'; g.beginPath(); g.arc(96, 64, 40, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c8102e'; g.beginPath(); g.arc(96, 46, 7, 0, Math.PI * 2); g.fill(); g.fillRect(90, 58, 12, 34);
  }
  return tex(c);
}

export interface CommerceSquare { root: THREE.Group; skip: Set<number>; setNight(n: number): void }

export function buildCommerceSquare(D: RealData, C: Colliders, lowSpec: boolean): CommerceSquare {
  const root = new THREE.Group(); root.name = 'commerce-square';
  const skip = commerceIds(D);
  if (!skip.size) return { root, skip, setNight() {} };
  const night: [THREE.MeshStandardMaterial, number][] = [];
  const shadow = !lowSpec;
  const lit = (o: THREE.MeshStandardMaterialParameters, glow = 0.85) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0, ...o }); night.push([m, glow]); return m; };
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  const NS: P2[] = [dirW(0, -1), dirW(1, 0), dirW(0, 1), dirW(-1, 0)];
  // a rigid building piece (goes up level by its footprint's footing, terrain.ts setFooting)
  const add = (g: G, m: THREE.Material, cast = shadow) => { if (g.empty) return null; const me = g.build(m, cast); me.userData.rigid = true; root.add(me); return me; };
  // the four walls of a local rectangle, face by face [south, east, north, west]; uvs in meters over (uS, vS)
  const walls = (gs: (G | null)[], a0: number, a1: number, b0: number, b1: number, y0: number, y1: number, uS: number, vS: number, k?: THREE.Color, inward = false) => {
    const c = [L(a0, b0), L(a1, b0), L(a1, b1), L(a0, b1)], ls = [a1 - a0, b1 - b0, a1 - a0, b1 - b0];
    for (let e = 0; e < 4; e++) { const n = inward ? [-NS[e][0], -NS[e][1]] as P2 : NS[e]; gs[e]?.wall(c[e], c[(e + 1) % 4], y0, y1, n, 0, ls[e] / uS, y0 / vS, y1 / vS, k); }
  };
  const top = (g: G, a0: number, a1: number, b0: number, b1: number, y: number, k: THREE.Color, down = false, s = 0) =>
    g.quad(V(a0, b0, y), V(a1, b0, y), V(a1, b1, y), V(a0, b1, y), [0, 0], [s ? (a1 - a0) / s : 1, 0], [s ? (a1 - a0) / s : 1, s ? (b1 - b0) / s : 1], [0, s ? (b1 - b0) / s : 1], [0, down ? -1 : 1, 0], k);
  // a flat ring between an outer and an inner rectangle, facing up or down
  const ring = (g: G, o: number[], i: number[], y: number, k: THREE.Color, down = false) => {
    const O = [V(o[0], o[2], y), V(o[1], o[2], y), V(o[1], o[3], y), V(o[0], o[3], y)], I = [V(i[0], i[2], y), V(i[1], i[2], y), V(i[1], i[3], y), V(i[0], i[3], y)];
    for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; g.quad(O[e], O[f], I[f], I[e], [0, 0], [1, 0], [1, 1], [0, 1], [0, down ? -1 : 1, 0], k); }
  };
  const sign = (t: { map: THREE.Texture; lit: THREE.Texture }, a: number, b: number, y: number, w: number, h: number, n: P2, glow = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit({ map: t.map, emissiveMap: t.lit }, glow));
    const [x, z] = L(a, b), d = dirW(n[0], n[1]); m.position.set(x, y, z); m.rotation.y = Math.atan2(d[0], d[1]); m.userData.rigid = true; root.add(m); return m;
  };

  // ---------- the tower
  {
    const A0 = 0, A1 = 34.1, B0 = -43.3, B1 = 0, H = 121, Y0 = 9, YT = 113, FL = 28, FH = (YT - Y0) / FL;
    const IN = 0.8, PIER = 1.7, LOB = 3.4, SILL = 1.35;
    const off = col('#e4ded1'), offD = col('#d3ccbd'), soffit = col('#b9b2a4');
    const Tw = new G(), Gl = new G(), Lb = new G(), Rf = new G();
    // the glass, set back behind the sill bands and the piers, the whole height of the office floors
    walls([Gl, Gl, Gl, Gl], A0 + IN, A1 - IN, B0 + IN, B1 - IN, Y0, YT, 6, FH * 4);
    // a sill band on every floor: out to the face, its top and underside back to the glass
    const out = [A0, A1, B0, B1], inn = [A0 + IN, A1 - IN, B0 + IN, B1 - IN];
    for (let f = 0; f < FL; f++) {
      const y = Y0 + f * FH;
      walls([Tw, Tw, Tw, Tw], A0, A1, B0, B1, y, y + SILL, 4, 4, off);
      ring(Tw, out, inn, y + SILL, offD);
      if (f > 0) ring(Tw, out, inn, y, soffit, true);
    }
    // the corner piers, flush with the bands, the whole shaft
    for (const [a, b] of [[A0, B0], [A1, B0], [A1, B1], [A0, B1]] as P2[]) {
      const ca = a + (a === A0 ? PIER / 2 : -PIER / 2), cb = b + (b === B0 ? PIER / 2 : -PIER / 2);
      Tw.box(F0, ca, cb, Y0, PIER, YT - Y0, PIER, off);
    }
    // the parapet band: solid, out at the face, from the last floor to the top; its inner face and cap; the roof deck
    walls([Tw, Tw, Tw, Tw], A0, A1, B0, B1, YT, H, 4, 4, off);
    walls([Tw, Tw, Tw, Tw], A0 + 0.5, A1 - 0.5, B0 + 0.5, B1 - 0.5, H - 4.5, H, 4, 4, offD, true);
    ring(Tw, out, [A0 + 0.5, A1 - 0.5, B0 + 0.5, B1 - 0.5], H, col('#cfc8b8'));
    top(Rf, A0 + 0.5, A1 - 0.5, B0 + 0.5, B1 - 0.5, H - 4.5, col('#8e8a82'));
    // on the roof: the mechanical penthouse, the cooling units, two masts
    const mech = col('#c4beb2'), unit = col('#9a9c9a');
    Rf.box(F0, 17, -21.6, H - 4.5, 15, 7.5, 18, mech);
    Rf.box(F0, 17, -21.6, H + 3, 9, 2.2, 11, col('#b6b0a4'));
    for (const [a, b] of [[5, -6], [5, -12], [29, -6], [29, -12], [5, -32], [29, -32], [29, -38]] as P2[]) Rf.box(F0, a, b, H - 4.5, 3.6, 3.2, 3.6, unit);
    for (const [a, b, h] of [[12, -15, 12], [22, -28, 9]] as const) { const [x, z] = L(a, b); Rf.cyl(x, H + 5.2, z, 0.25, 0.12, h, 6, col('#7a7c7e')); }
    // the foot: two floors of square columns at the face in front of the lobby glass, set back LOB
    walls([Lb, Lb, Lb, Lb], A0 + LOB, A1 - LOB, B0 + LOB, B1 - LOB, 0, Y0, 6.4, Y0);
    ring(Tw, out, [A0 + LOB, A1 - LOB, B0 + LOB, B1 - LOB], Y0, soffit, true);
    walls([Tw, Tw, Tw, Tw], A0, A1, B0, B1, Y0 - 0.9, Y0, 4, 4, off); // the beam over the columns
    const colAt = (a0: number, a1: number, b0: number, b1: number, n: number) => { for (let i = 0; i <= n; i++) { const t = i / n; Tw.box(F0, a0 + (a1 - a0) * t, b0 + (b1 - b0) * t, 0, 1.1, Y0 - 0.9, 1.1, off); } };
    colAt(A0 + 0.55, A1 - 0.55, B0 + 0.55, B0 + 0.55, 5); colAt(A0 + 0.55, A1 - 0.55, B1 - 0.55, B1 - 0.55, 5);
    colAt(A0 + 0.55, A0 + 0.55, B0 + 0.55, B1 - 0.55, 6); colAt(A1 - 0.55, A1 - 0.55, B0 + 0.55, B1 - 0.55, 6);
    top(Tw, A0 + 0.05, A1 - 0.05, B0 + 0.05, B1 - 0.05, 0.06, col('#a8a196')); // the arcade's paving
    const gt = bandGlassTex(), lt = lobbyTex();
    add(Tw, paint); add(Rf, paint);
    add(Gl, lit({ map: gt.map, emissiveMap: gt.lit, roughness: 0.25, metalness: 0.5 }, 0.55));
    add(Lb, lit({ map: lt.map, emissiveMap: lt.lit, roughness: 0.3 }, 0.8), false);
    // the sign on all four faces of the parapet
    const st = signTex('#e4ded1'), ys = (YT + H) / 2;
    sign(st, (A0 + A1) / 2, B1 + 0.06, ys, 24, 6, [0, 1]);
    sign(st, (A0 + A1) / 2, B0 - 0.06, ys, 24, 6, [0, -1]);
    sign(st, A0 - 0.06, (B0 + B1) / 2, ys, 24, 6, [-1, 0]);
    sign(st, A1 + 0.06, (B0 + B1) / 2, ys, 24, 6, [1, 0]);
    // the small sign at the foot on the Monroe side, between the first columns
    const lowS = signTex('#c8102e');
    const ctx = (lowS.map.image as HTMLCanvasElement).getContext('2d')!;
    ctx.fillStyle = '#c8102e'; ctx.fillRect(0, 0, 1024, 256); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(150, 128, 100, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c8102e'; ctx.beginPath(); ctx.arc(150, 72, 17, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(136, 104, 28, 104);
    ctx.font = '700 190px Georgia, serif'; ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(COMMERCE_NAMES.word, 290, 196); lowS.map.needsUpdate = true;
    sign(lowS, 10, B1 + 0.62, 7.2, 5.2, 1.3, [0, 1], 0.9);
  }

  // ---------- the link to the bank hall: a glass bridge over the drive between them
  {
    const Lk = new G(), Lg = new G();
    walls([Lg, null, Lg, null], 34.1, 38.2, -37.3, -7.9, 5, 9.5, 3, 4.5);
    top(Lk, 34.1, 38.2, -37.3, -7.9, 9.5, col('#cfc8b8')); top(Lk, 34.1, 38.2, -37.3, -7.9, 5, col('#a8a196'), true);
    walls([null, Lk, null, Lk], 34.1, 38.2, -37.3, -7.9, 4.4, 5, 3, 3, col('#cfc8b8'));
    walls([null, Lk, null, Lk], 34.1, 38.2, -37.3, -7.9, 9.5, 10.2, 3, 3, col('#cfc8b8'));
    const lt = lobbyTex();
    add(Lk, paint); add(Lg, lit({ map: lt.map, emissiveMap: lt.lit, roughness: 0.3 }, 0.5));
  }

  // ---------- the bank hall: granite, giant columns on the Monroe and Second fronts, copper roof
  {
    const A0 = 38.2, A1 = 84.2, B0 = -45, B1 = 1.9, HW = 15.2, BAY = (A1 - A0) / 9, BAYB = (B1 - B0) / 9;
    const granite = col('#d6cfbf'), graniteD = col('#c2baa8'), copper = col('#5f9a84'), copperD = col('#4c8070');
    const Bw = new G(), St = new G(), Cu = new G(), Sk = new G();
    walls([Bw, Bw, Bw, Bw], A0, A1, B0, B1, 0, 16, BAY, 16);
    // the plinth and steps along the two fronts, the columns standing on it
    const PO = 2.0; // how far the colonnade stands out from the wall
    St.box(F0, (A0 + A1) / 2 + PO / 2, B1 + PO / 2, 0, A1 - A0 + PO, 1.4, PO, graniteD);
    St.box(F0, A1 + PO / 2, (B0 + B1) / 2, 0, PO, 1.4, B1 - B0, graniteD);
    for (let i = 1; i < 9; i++) {
      for (const [a, b] of [[A0 + i * BAY, B1 + PO * 0.55], [A1 + PO * 0.55, B0 + i * BAYB]] as P2[]) {
        const [x, z] = L(a, b);
        St.cyl(x, 1.4, z, 0.62, 0.54, 9.0, 12, granite);
        St.box(F0, a, b, 1.4, 1.5, 0.5, 1.5, graniteD); // the base
        St.box(F0, a, b, 10.2, 1.6, 0.6, 1.6, granite); // the capital's block
      }
    }
    // square antae at the corners of the colonnade
    St.box(F0, A0 + 0.9, B1 + PO * 0.55, 1.4, 1.6, 9.4, 1.6, granite);
    St.box(F0, A1 + PO * 0.55, B1 + PO * 0.55, 1.4, 1.6, 9.4, 1.6, granite);
    St.box(F0, A1 + PO * 0.55, B0 + 0.9, 1.4, 1.6, 9.4, 1.6, granite);
    // the entablature over the columns, out over the two fronts; the attic and its cornice
    walls([St, St, St, St], A0 - 0.3, A1 + PO + 0.3, B0 - 0.3, B1 + PO + 0.3, 10.8, 12.8, 4, 4, granite);
    top(St, A0 - 0.3, A1 + PO + 0.3, B0 - 0.3, B1 + PO + 0.3, 10.8, col('#a8a090'), true);
    ring(St, [A0 - 0.3, A1 + PO + 0.3, B0 - 0.3, B1 + PO + 0.3], [A0, A1, B0, B1], 12.8, graniteD);
    walls([St, St, St, St], A0 - 0.5, A1 + 0.5, B0 - 0.5, B1 + 0.5, HW - 0.6, HW, 4, 4, granite);
    // the copper roof edge, the flat roof and its skylight grid
    const yt = Cu.hip(F0, A0, A1, B0, B1, HW, 0.75, 2.4, 0.4, copper);
    top(St, A0 + 3.8, A1 - 3.8, B0 + 3.8, B1 - 3.8, yt + 0.03, col('#cdbf9c'));
    top(Sk, (A0 + A1) / 2 - 10, (A0 + A1) / 2 + 10, (B0 + B1) / 2 - 10, (B0 + B1) / 2 + 10, yt + 0.6, copperD, false, 2.5);
    walls([St, St, St, St], (A0 + A1) / 2 - 10, (A0 + A1) / 2 + 10, (B0 + B1) / 2 - 10, (B0 + B1) / 2 + 10, yt, yt + 0.6, 4, 4, col('#b7ab8a'));
    const bt = bankTex();
    add(Bw, lit({ map: bt.map, emissiveMap: bt.lit }, 0.6));
    add(St, paint);
    add(Cu, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.25 }));
    add(Sk, new THREE.MeshStandardMaterial({ map: skylightTex(), roughness: 0.5 }), false);
    // the columns and the plinth are solid (the map's outline stops at the wall)
    C.addPoly([...L(A0, B1), ...L(A1 + PO, B1), ...L(A1 + PO, B1 + PO), ...L(A0, B1 + PO)], 12);
    C.addPoly([...L(A1, B0), ...L(A1 + PO, B0), ...L(A1 + PO, B1), ...L(A1, B1)], 12);
  }

  // ---------- the garage on Second toward Union: open decks, a stair tower on the roof
  {
    const A0 = 38.7, A1 = 84.7, B0 = -93, B1 = -45.1, H = 35;
    const Gw = new G(), Gr = new G();
    walls([Gw, Gw, Gw, Gw], A0, A1, B0, B1, 0, H, 8, 14);
    ring(Gr, [A0, A1, B0, B1], [A0 + 0.3, A1 - 0.3, B0 + 0.3, B1 - 0.3], H + 1.1, col('#d2ccc0'));
    walls([Gr, Gr, Gr, Gr], A0, A1, B0, B1, H, H + 1.1, 4, 4, col('#d2ccc0'));
    walls([Gr, Gr, Gr, Gr], A0 + 0.3, A1 - 0.3, B0 + 0.3, B1 - 0.3, H, H + 1.1, 4, 4, col('#bab4a8'), true);
    top(Gr, A0 + 0.3, A1 - 0.3, B0 + 0.3, B1 - 0.3, H + 0.02, col('#8c8a86'));
    for (let i = 1; i < 8; i++) { const a = A0 + 3 + i * 5; Gr.quad(V(a, B0 + 6, H + 0.06), V(a + 0.15, B0 + 6, H + 0.06), V(a + 0.15, B0 + 20, H + 0.06), V(a, B0 + 20, H + 0.06), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#e8e4d8')); }
    Gr.box(F0, A1 - 5, B1 - 5, H, 7, 5, 7, col('#c9c3b6'));
    const gt = garageTex();
    add(Gw, lit({ map: gt.map, emissiveMap: gt.lit }, 0.5)); add(Gr, paint);
  }

  // ---------- the plaza on the Main Street side: granite paving and three flags
  {
    const Pz = new G(), Fp = new G();
    top(Pz, -16, -0.1, -43.3, -2, 0.07, col('#b4aca0'));
    const flags: ['us' | 'tn' | 'co', number][] = [['us', -14], ['tn', -18], ['co', -22]];
    for (const [k, b] of flags) {
      const [x, z] = L(-6, b);
      Fp.cyl(x, 0, z, 0.12, 0.07, 12, 6, col('#c8ccd0'));
      C.addCircle(x, z, 0.3);
      const fm = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.8), new THREE.MeshStandardMaterial({ map: flagTex(k), side: THREE.DoubleSide, roughness: 0.8 }));
      const [fx, fz] = L(-6 - 1.4, b), d = dirW(0, 1); fm.position.set(fx, 10.9, fz); fm.rotation.y = Math.atan2(d[0], d[1]); root.add(fm);
    }
    root.add(Pz.build(paint)); root.add(Fp.build(paint, shadow));
  }

  return { root, skip, setNight(n) { for (const [m, k] of night) m.emissiveIntensity = n * k; } };
}
