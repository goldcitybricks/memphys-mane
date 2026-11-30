// The grand hotel block: Union Ave, B.B. King Blvd, Peabody Place and 2nd St, from Jack's aerials and street shots
// (30 Nov 2026). Modeled and painted in our own style; no photo pixels are used.
//
//  the hotel (THE MALLARD): thirteen floors of tan brick, a U open to the south with gray hip roofs on its arms, the
//    ornate top floors with arched windows, a two-story cream stone base with a balustrade and a row of urns, maroon and
//    white striped awnings, the black canopy with its white scalloped edge and curtains over the Union door, the
//    skyway penthouse on the roof and the big lit sign on its steel frame
//  the office and shopping block south of it (the old pest-control headquarters): pale gray, five floors, the rotunda on
//    the B.B. King and Peabody Place corner with the dark glass band, the big green name and the ring of columns on top,
//    the bell tower with its open top, solar panels on the roof, and the glass skywalks over B.B. King and Peabody Place
//    to the garages across the street (the map had one of them as a building standing in the road)
//  across 2nd: the catfish place's tall blade sign with the flying catfish on top
//
// Every business here is a real brand, so each carries a game name (the hotel's name approved by Jack, 30 Nov).
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import { G, col, canvas, tex, frame, W, Wd, rng, signedArea, type Fr, type P2 } from './orangemound';
import { brickCanvas, textTex } from './ballpark';
import { gridTex, storeTex } from './sterick';

export const PEABODY_NAMES = {
  hotel: 'THE MALLARD', // The Peabody (Jack chose, 30 Nov)
  hotelShort: 'MALLARD',
  center: 'EXTERMIX', // the old Terminix headquarters (proposed)
  centerSub: 'EPICENTRAL', // EPIcenter (proposed)
  catfish: "FLYIN' CATFISH", // Flying Fish (proposed)
};

// the ballpark's local frame: a runs east along Union, b runs north along B.B. King
// (here Union's curb is at b = -69, 2nd's at a = -225, B.B. King's at a = -118, Peabody Place's at b = -302)
const ORIGIN: P2 = [-4528, -1410];
const ANG = 0.31128;
const F0: Fr = frame(ORIGIN[0], ORIGIN[1], Math.sin(ANG), -Math.cos(ANG));
const L = (a: number, b: number) => W(F0, a, b);
const dirW = (da: number, db: number): P2 => Wd(F0, da, db);
const V = (a: number, b: number, y: number) => { const [x, z] = L(a, b); return [x, y, z]; };
const loc = (x: number, z: number): P2 => { const dx = x - F0.ox, dz = z - F0.oz; return [dx * F0.ux + dz * F0.uz, dx * F0.nx + dz * F0.nz]; };

const findAt = (D: RealData, a: number, b: number, name?: string) => {
  if (name) { const i = D.buildings.findIndex((q) => q.n === name); if (i >= 0) return i; }
  const [x, z] = L(a, b);
  return D.buildings.findIndex((q) => { let s = false; const p = q.p; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) s = !s; return s; });
};
// the hotel, the office block, and the skywalk the map drew as a building in B.B. King
function ids(D: RealData) {
  const hotel = findAt(D, -170, -90, 'The Peabody Memphis'), center = findAt(D, -170, -230, 'Peabody Place'), walk = findAt(D, -100, -198);
  return { hotel, center, walk };
}
const has = (D: RealData) => D.buildings.some((b) => b.n === 'The Peabody Memphis');
export const peabodyIds = (D: RealData) => { if (!has(D)) return new Set<number>(); const k = ids(D); return new Set([k.hotel, k.center, k.walk].filter((i) => i >= 0)); };
// buildings that must not block the ground: the skywalk over B.B. King
export const peabodyNoCollide = (D: RealData) => { if (!has(D)) return new Set<number>(); const w = ids(D).walk; return new Set(w >= 0 ? [w] : []); };

// ---------- painted textures
// the hotel's shaft: tan brick, two windows a bay with cream sills and heads, a cream pier at each bay's edge; 6 m x two floors
function hotelTex() {
  const [c, g] = canvas(192, 256), [l, lg] = canvas(192, 256), r = rng(41);
  brickCanvas(192, 256, '#d6b276', g, 0, 0, 12, 5); lg.fillStyle = '#000'; lg.fillRect(0, 0, 192, 256);
  for (const y0 of [0, 128]) for (const x of [40, 116]) {
    g.fillStyle = '#e6d8b8'; g.fillRect(x - 5, y0 + 18, 46, 8); g.fillRect(x - 4, y0 + 98, 44, 6);
    g.fillStyle = '#2a3038'; g.fillRect(x, y0 + 26, 36, 72); g.fillStyle = '#cfc6b0'; g.fillRect(x + 17, y0 + 26, 2, 72); g.fillRect(x, y0 + 58, 36, 3);
    g.fillStyle = 'rgba(120,80,40,0.25)'; g.fillRect(x - 10, y0 + 104, 56, 12); // the brick panel under each window
    if (r() < 0.6) { lg.fillStyle = r() < 0.5 ? '#ffd28a' : '#ffe6b8'; lg.fillRect(x, y0 + 26, 36, 72); }
  }
  g.fillStyle = '#e2d4b2'; g.fillRect(0, 0, 10, 256); g.fillRect(182, 0, 10, 256);
  return { map: tex(c, true), lit: tex(l, true) };
}
// the hotel's top floors: arched windows under round heads, cream terra cotta between, a frieze and the cornice; 6 m x 9 m
function crownTex() {
  const [c, g] = canvas(192, 288), [l, lg] = canvas(192, 288), r = rng(43);
  brickCanvas(192, 288, '#d6b276', g, 0, 0, 12, 5); lg.fillStyle = '#000'; lg.fillRect(0, 0, 192, 288);
  g.fillStyle = '#e8dcbe'; g.fillRect(0, 0, 192, 34); g.fillRect(0, 34, 192, 6); g.fillStyle = '#cfc2a0'; for (let x = 4; x < 192; x += 12) g.fillRect(x, 8, 6, 18); // the cornice and its brackets
  g.fillStyle = '#e2d4b2'; g.fillRect(0, 150, 192, 10); g.fillRect(0, 262, 192, 10);
  for (const x of [26, 82, 138]) {
    // the arcade floor
    g.fillStyle = '#e6d8b8'; g.beginPath(); g.moveTo(x - 6, 146); g.lineTo(x - 6, 66); g.arc(x + 14, 66, 20, Math.PI, 0); g.lineTo(x + 34, 146); g.fill();
    g.fillStyle = '#262c34'; g.beginPath(); g.moveTo(x, 142); g.lineTo(x, 66); g.arc(x + 14, 66, 14, Math.PI, 0); g.lineTo(x + 28, 142); g.fill();
    if (r() < 0.6) { lg.fillStyle = '#ffd28a'; lg.fillRect(x, 66, 28, 76); }
    // the floor below, square heads in cream surrounds, a shell over each
    g.fillStyle = '#e6d8b8'; g.fillRect(x - 4, 172, 36, 84); g.fillStyle = '#262c34'; g.fillRect(x, 180, 28, 70);
    g.fillStyle = '#d8c8a0'; g.beginPath(); g.arc(x + 14, 172, 12, Math.PI, 0); g.fill();
    if (r() < 0.6) { lg.fillStyle = '#ffd28a'; lg.fillRect(x, 180, 28, 70); }
  }
  for (let x = 0; x < 192; x += 16) { g.fillStyle = 'rgba(150,120,70,0.35)'; g.fillRect(x + 4, 44, 8, 8); } // the diaper pattern under the cornice
  return { map: tex(c, true), lit: tex(l, true) };
}
// the base: cream stone in courses, the big shop windows, the mezzanine windows above; 6 m x 10 m
function baseTex() {
  const [c, g] = canvas(192, 320), [l, lg] = canvas(192, 320), r = rng(47);
  g.fillStyle = '#ddd3bf'; g.fillRect(0, 0, 192, 320); lg.fillStyle = '#000'; lg.fillRect(0, 0, 192, 320);
  for (let y = 0; y < 320; y += 16) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, y, 192, 2); for (let x = (y / 16) % 2 ? 0 : 24; x < 192; x += 48) g.fillRect(x, y, 2, 16); }
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(0,0,0,${(r() * 0.05).toFixed(3)})`; g.fillRect(r() * 192, r() * 320, 3, 3); }
  g.fillStyle = '#c8bca4'; g.fillRect(0, 0, 192, 12); g.fillRect(0, 178, 192, 8); // the cornice and the belt
  // the mezzanine: one wide window of many panes
  g.fillStyle = '#e8e0cc'; g.fillRect(28, 70, 136, 100); g.fillStyle = '#20262c'; g.fillRect(34, 76, 124, 88);
  g.fillStyle = '#3a4048'; for (let k = 1; k < 6; k++) g.fillRect(34 + (124 * k) / 6, 76, 2, 88); for (let k = 1; k < 4; k++) g.fillRect(34, 76 + 22 * k, 124, 2);
  lg.fillStyle = '#ffd28a'; if (r() < 0.7) lg.fillRect(34, 76, 124, 88);
  // the shop window under the awning
  g.fillStyle = '#1e2228'; g.fillRect(24, 214, 144, 96); g.fillStyle = '#4a5260'; g.fillRect(24, 214, 144, 18);
  lg.fillStyle = '#ffdca0'; lg.fillRect(24, 232, 144, 78);
  return { map: tex(c, true), lit: tex(l, true) };
}
// the office block: pale gray, banded piers, office windows; 8 m x two floors
function centerTex() {
  const [c, g] = canvas(256, 256), [l, lg] = canvas(256, 256), r = rng(53);
  g.fillStyle = '#dedcd6'; g.fillRect(0, 0, 256, 256); lg.fillStyle = '#000'; lg.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 10) { g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(0, y, 256, 2); }
  for (const y0 of [0, 128]) {
    g.fillStyle = '#ecebe6'; g.fillRect(0, y0 + 100, 256, 10);
    for (const x of [30, 140]) { g.fillStyle = '#5a6874'; g.fillRect(x, y0 + 24, 86, 70); g.fillStyle = '#c8ccd0'; g.fillRect(x + 42, y0 + 24, 3, 70); g.fillRect(x, y0 + 56, 86, 3); if (r() < 0.55) { lg.fillStyle = '#fff0d0'; lg.fillRect(x, y0 + 24, 86, 70); } }
  }
  g.fillStyle = '#c8c6c0'; g.fillRect(0, 0, 14, 256); g.fillRect(242, 0, 14, 256);
  return { map: tex(c, true), lit: tex(l, true) };
}
// the rotunda's floors: ribbon windows between white bands; 6 m x 4 m
function ribbonTex() {
  const [c, g] = canvas(128, 128), [l, lg] = canvas(128, 128);
  g.fillStyle = '#e8e8e4'; g.fillRect(0, 0, 128, 128); lg.fillStyle = '#000'; lg.fillRect(0, 0, 128, 128);
  g.fillStyle = '#4e5c68'; g.fillRect(0, 34, 128, 62); g.fillStyle = '#d0d4d6'; for (const x of [0, 42, 84]) g.fillRect(x, 34, 4, 62);
  lg.fillStyle = '#fff0d0'; lg.fillRect(0, 34, 128, 62);
  g.fillStyle = '#d6d6d0'; g.fillRect(0, 104, 128, 6);
  return { map: tex(c, true), lit: tex(l, true) };
}
// the maroon and white awning cloth
function awningTex() {
  const [c, g] = canvas(128, 64);
  g.fillStyle = '#7a2238'; g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#f2ece2'; g.fillRect(14, 0, 10, 64); g.fillRect(104, 0, 10, 64);
  g.fillStyle = 'rgba(0,0,0,0.15)'; for (let x = 0; x < 128; x += 8) g.fillRect(x, 0, 1, 64);
  return tex(c, true);
}
// the canopy's scalloped white edge
function scallopTex() {
  const [c, g] = canvas(128, 32);
  g.fillStyle = '#1a1a1c'; g.fillRect(0, 0, 128, 32);
  g.fillStyle = '#f2ece2'; for (let x = 0; x < 128; x += 16) { g.beginPath(); g.moveTo(x, 8); g.lineTo(x + 16, 8); g.lineTo(x + 16, 18); g.arc(x + 8, 18, 8, 0, Math.PI); g.fill(); }
  g.fillStyle = '#c8a040'; g.fillRect(0, 2, 128, 3);
  return tex(c, true);
}
// the balustrade: a rail, a base, the turned balusters between (cut out with alpha)
function balusterTex() {
  const [c, g] = canvas(128, 64);
  g.fillStyle = '#e6dcc6';
  g.fillRect(0, 0, 128, 10); g.fillRect(0, 54, 128, 10);
  for (let x = 4; x < 128; x += 16) { g.beginPath(); g.ellipse(x + 4, 32, 5, 13, 0, 0, Math.PI * 2); g.fill(); g.fillRect(x + 2, 10, 4, 44); }
  return tex(c, true);
}
// the rooftop sign: big red serif letters on the open frame, a duck over them (alpha cut)
function roofSignTex() {
  const [c, g] = canvas(1024, 256), [l, lg] = canvas(1024, 256);
  for (const ctx of [g, lg]) {
    ctx.fillStyle = '#d8281e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 64px Georgia, "Times New Roman", serif'; ctx.fillText('THE', 512, 50);
    let s = 170; ctx.font = `bold ${s}px Georgia, "Times New Roman", serif`; while (ctx.measureText(PEABODY_NAMES.hotelShort).width > 980 && s > 40) { s -= 4; ctx.font = `bold ${s}px Georgia, "Times New Roman", serif`; }
    ctx.fillText(PEABODY_NAMES.hotelShort, 512, 170);
    // the duck, waddling along the top
    ctx.fillStyle = '#d8281e'; ctx.beginPath(); ctx.ellipse(800, 50, 34, 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(832, 26, 13, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(843, 24); ctx.lineTo(862, 30); ctx.lineTo(843, 32); ctx.fill();
  }
  const m = tex(c), e = tex(l); return { map: m, lit: e };
}
// the vertical blade sign on 2nd: black, a cream border, the name down it in red
function bladeTex(word: string, top: string) {
  const n = word.length, H = 140 + n * 100;
  const [c, g] = canvas(160, H), [l, lg] = canvas(160, H);
  g.fillStyle = '#16161a'; g.fillRect(0, 0, 160, H); lg.fillStyle = '#000'; lg.fillRect(0, 0, 160, H);
  g.strokeStyle = '#e8dcc0'; g.lineWidth = 8; g.strokeRect(8, 8, 144, H - 16);
  for (const ctx of [g, lg]) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f2e6c8'; ctx.font = 'italic bold 48px Georgia, serif'; ctx.fillText(top, 80, 70);
    ctx.fillStyle = '#ff6a6a'; ctx.font = 'bold 84px Georgia, serif'; [...word].forEach((ch, i) => ctx.fillText(ch, 80, 160 + i * 100));
  }
  return { map: tex(c), lit: tex(l), aspect: 160 / H };
}

export interface Peabody { root: THREE.Group; skip: Set<number>; setNight(n: number): void }

export function buildPeabody(D: RealData, C: Colliders, lowSpec: boolean): Peabody {
  const root = new THREE.Group(); root.name = 'peabody-block';
  if (!has(D)) return { root, skip: new Set(), setNight() {} };
  const K = ids(D), skip = peabodyIds(D);
  const night: [THREE.MeshStandardMaterial, number][] = [];
  const shadow = !lowSpec;
  const lit = (o: THREE.MeshStandardMaterialParameters, glow = 0.85) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0, ...o }); night.push([m, glow]); return m; };
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide });
  const Pt = new G(), Mt = new G();
  const NS: P2[] = [dirW(0, -1), dirW(1, 0), dirW(0, 1), dirW(-1, 0)];
  // a local rectangle's walls, face by face: [Peabody Place side, B.B. King side, Union side, 2nd side]
  const walls = (gs: (G | null)[], a0: number, a1: number, b0: number, b1: number, y0: number, y1: number, uS: number, vS: number, k?: THREE.Color) => {
    const c = [L(a0, b0), L(a1, b0), L(a1, b1), L(a0, b1)], ls = [a1 - a0, b1 - b0, a1 - a0, b1 - b0];
    for (let e = 0; e < 4; e++) gs[e]?.wall(c[e], c[(e + 1) % 4], y0, y1, NS[e], 0, ls[e] / uS, y0 / vS, y1 / vS, k);
  };
  const top = (g: G, a0: number, a1: number, b0: number, b1: number, y: number, k: THREE.Color) => g.quad(V(a0, b0, y), V(a1, b0, y), V(a1, b1, y), V(a0, b1, y), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], k);
  // a map outline, pushed up: each edge gets the wall (outward), uvs in meters over (uS, vS); returns the edges
  const extrude = (g: G | ((e: { p: P2; q: P2; n: P2; len: number }) => G | null), p: number[], y0: number, y1: number, uS: number, vS: number, k?: THREE.Color) => {
    const n = p.length / 2, ccw = signedArea(p) > 0, out: { p: P2; q: P2; n: P2; len: number }[] = [];
    for (let e = 0; e < n; e++) {
      const ax = p[e * 2], az = p[e * 2 + 1], ex = p[((e + 1) % n) * 2], ez = p[((e + 1) % n) * 2 + 1], len = Math.hypot(ex - ax, ez - az); if (len < 0.05) continue;
      let nx = (ez - az) / len, nz = -(ex - ax) / len; if (!ccw) { nx = -nx; nz = -nz; }
      const E = { p: [ax, az] as P2, q: [ex, ez] as P2, n: [nx, nz] as P2, len }; out.push(E);
      const t = typeof g === 'function' ? g(E) : g; t?.wall(E.p, E.q, y0, y1, E.n, 0, len / uS, y0 / vS, y1 / vS, k);
    }
    return out;
  };
  const flat = (g: G, p: number[], y: number, k: THREE.Color) => {
    const pts: THREE.Vector2[] = []; for (let i = 0; i < p.length; i += 2) pts.push(new THREE.Vector2(p[i], p[i + 1]));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) g.tri([pts[a].x, y, pts[a].y], [pts[b].x, y, pts[b].y], [pts[c].x, y, pts[c].y], [0, 0], [1, 0], [0, 1], [0, 1, 0], k);
  };
  const sign = (t: { map: THREE.Texture; lit: THREE.Texture }, a: number, b: number, y: number, w: number, h: number, na: number, nb: number, glow = 0.8, o: THREE.MeshStandardMaterialParameters = {}) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit({ map: t.map, emissiveMap: t.lit, ...o }, glow));
    const [x, z] = L(a, b), d = dirW(na, nb); m.position.set(x, y, z); m.rotation.y = Math.atan2(d[0], d[1]); root.add(m); return m;
  };
  const store = storeTex(), storeM = lit({ map: store.map, emissiveMap: store.lit }, 0.7);

  // =========================================================== THE HOTEL
  if (K.hotel >= 0) {
    const hp = D.buildings[K.hotel].p, BASE = 10, H1 = 41, H = 50;
    // the base, on the map's outline: stone, shop windows, the mezzanine; the roof of the base behind the tower
    const bt = baseTex(), Bg = new G();
    const edges = extrude(Bg, hp, 0, BASE, 6, BASE);
    root.add(Bg.build(lit({ map: bt.map, emissiveMap: bt.lit }, 0.7), shadow));
    flat(Pt, hp, BASE + 0.6, col('#b8ae9c'));
    extrude(Pt, hp, BASE, BASE + 0.6, 1, 1, col('#d6ccb6'));
    // the balustrade and its urns all along the street faces; awnings under the mezzanine
    const bal = new G(), Aw = new G(), urns = new G(), r = rng(61);
    for (const E of edges) {
      const [mx, mz] = [(E.p[0] + E.q[0]) / 2, (E.p[1] + E.q[1]) / 2], [la, lb] = loc(mx, mz);
      const street = la < -219 || lb > -76 || la > -125; // 2nd, Union, B.B. King
      const o = (d: number, P: P2): P2 => [P[0] + E.n[0] * d, P[1] + E.n[1] * d];
      bal.wall(o(-0.3, E.p), o(-0.3, E.q), BASE + 0.6, BASE + 1.6, E.n, 0, E.len / 2, 0, 1);
      bal.wall(o(-0.3, E.q), o(-0.3, E.p), BASE + 0.6, BASE + 1.6, [-E.n[0], -E.n[1]], 0, E.len / 2, 0, 1);
      const nU = Math.max(1, Math.round(E.len / 3.2));
      if (!lowSpec || street) for (let k = 0; k <= nU; k++) { const t = k / nU, [ux, uz] = o(-0.3, [E.p[0] + (E.q[0] - E.p[0]) * t, E.p[1] + (E.q[1] - E.p[1]) * t]); urns.cyl(ux, BASE + 1.6, uz, 0.12, 0.26, 0.32, 6, col('#e2d8c2')); urns.cyl(ux, BASE + 1.92, uz, 0.26, 0.08, 0.32, 6, col('#e2d8c2')); }
      if (!street || E.len < 8) continue;
      // awnings: one a bay, skipping the door bay on Union
      const nB = Math.floor(E.len / 6);
      for (let k = 0; k < nB; k++) {
        const t0 = (k + 0.12) / nB, t1 = (k + 0.88) / nB, [ca, cb] = loc(E.p[0] + (E.q[0] - E.p[0]) * ((t0 + t1) / 2), E.p[1] + (E.q[1] - E.p[1]) * ((t0 + t1) / 2));
        if (lb > -76 && Math.abs(ca + 172) < 6) continue;
        if (r() < 0.12) continue;
        const A: P2 = [E.p[0] + (E.q[0] - E.p[0]) * t0, E.p[1] + (E.q[1] - E.p[1]) * t0], B: P2 = [E.p[0] + (E.q[0] - E.p[0]) * t1, E.p[1] + (E.q[1] - E.p[1]) * t1];
        const A2 = o(1.5, A), B2 = o(1.5, B);
        Aw.quad([A[0], 4.0, A[1]], [B[0], 4.0, B[1]], [B2[0], 3.0, B2[1]], [A2[0], 3.0, A2[1]], [0, 0], [1, 0], [1, 1], [0, 1], [E.n[0], 1.5, E.n[1]]);
        Aw.wall(A2, B2, 2.65, 3.0, E.n, 0, 1, 0, 0.3);
        void cb;
      }
    }
    root.add(bal.build(new THREE.MeshStandardMaterial({ map: balusterTex(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 })), urns.build(paint, shadow));
    root.add(Aw.build(new THREE.MeshStandardMaterial({ map: awningTex(), roughness: 0.9, side: THREE.DoubleSide }), shadow));

    // the tower: a U open to the south, the arms under gray hip roofs
    const ht = hotelTex(), ct = crownTex(), Tg = new G(), Cg = new G();
    const arms: [number, number, number, number][] = [[-219, -126, -97, -75.5], [-219, -197, -122, -97], [-148, -126, -150, -97]];
    // which faces of each arm are open to the air (the arms meet the bar along its south side)
    const open: boolean[][] = [[true, true, true, true], [true, true, false, true], [true, true, false, true]];
    arms.forEach(([a0, a1, b0, b1], i) => {
      const o = open[i];
      walls([Tg, Tg, Tg, Tg].map((g, e) => (o[e] ? g : null)), a0, a1, b0, b1, BASE, H1, 6, 7.2);
      walls([Cg, Cg, Cg, Cg].map((g, e) => (o[e] ? g : null)), a0, a1, b0, b1, H1, H, 6, 9);
      walls([Pt, Pt, Pt, Pt].map((g, e) => (o[e] ? g : null)), a0 - 0.5, a1 + 0.5, b0 - 0.5, b1 + 0.5, H, H + 0.7, 1, 1, col('#e8dcbe'));
      Pt.hip(F0, a0, a1, b0, b1, H + 0.7, 0.42, 4.5, 0.5, col('#6c6a66'));
      C.addPoly([...L(a0, b0), ...L(a1, b0), ...L(a1, b1), ...L(a0, b1)], H);
    });
    root.add(Tg.build(lit({ map: ht.map, emissiveMap: ht.lit }, 0.6), shadow), Cg.build(lit({ map: ct.map, emissiveMap: ct.lit }, 0.6), shadow));
    // the skyway penthouse on the bar and the sign on its steel frame, facing Union and the river both ways
    const PA0 = -206, PA1 = -176, PB0 = -93, PB1 = -80, PY = H + 4.2;
    const pent = gridTex({ base: '#e6dcc4', cols: 3, floors: 1, ww: 0.5, wh: 0.6, arch: true, trim: '#d4c8aa', glass: '#405060' }), Pg = new G();
    walls([Pg, Pg, Pg, Pg], PA0, PA1, PB0, PB1, H + 1, PY + 0.4, 6, PY + 0.4 - H - 1); top(Pt, PA0, PA1, PB0, PB1, PY + 0.4, col('#7a7672'));
    root.add(Pg.build(lit({ map: pent.map, emissiveMap: pent.lit }, 0.8), shadow));
    const SW = 22, SH = 6, sy = PY + 0.4, sa = (PA0 + PA1) / 2, sb = (PB0 + PB1) / 2;
    for (const k of [-1, -0.5, 0, 0.5, 1]) { const [x, z] = L(sa + (k * SW) / 2, sb); Mt.cyl(x, sy, z, 0.12, 0.12, SH + 0.6, 4, col('#6a4a3a')); }
    for (const y of [sy + 0.3, sy + SH * 0.5, sy + SH + 0.4]) { const A = L(sa - SW / 2, sb), B = L(sa + SW / 2, sb); Mt.wall(A, B, y, y + 0.14, NS[2], 0, 1, 0, 1, col('#6a4a3a')); }
    if (!lowSpec) for (let k = 0; k < 8; k++) { const t0 = -SW / 2 + (k * SW) / 8, t1 = t0 + SW / 8, A = V(sa + t0, sb, sy + 0.3), B = V(sa + t1, sb, sy + SH + 0.4), h = 0.06; Mt.quad([A[0] - h, A[1], A[2]], [A[0] + h, A[1], A[2]], [B[0] + h, B[1], B[2]], [B[0] - h, B[1], B[2]], [0, 0], [1, 0], [1, 1], [0, 1], [NS[2][0], 0, NS[2][1]], col('#6a4a3a')); }
    const rs = roofSignTex();
    for (const s of [1, -1]) sign(rs, sa, sb + s * 0.25, sy + SH / 2 + 0.3, SW, SW / 4, 0, s, 1.4, { transparent: true, alphaTest: 0.4, side: THREE.FrontSide, color: '#ffffff' });
    // the Union door: the black canopy with its white scalloped edge, the gold tie rods, the maroon curtains, the name plaque
    {
      const ca = -172, cb = -72.3, F = frame(...L(ca, cb - 0 + 2.2), NS[2][0], NS[2][1]);
      Pt.box(F, 0, 0, 4.2, 8.4, 0.7, 4.4, col('#1a1a1c'));
      const sc = new G(); const fa = L(ca - 4.2, cb + 4.4), fb = L(ca + 4.2, cb + 4.4);
      sc.wall(fa, fb, 3.75, 4.25, NS[2], 0, 6, 0, 1); sc.wall(L(ca - 4.2, cb), fa, 3.75, 4.25, NS[3], 0, 3, 0, 1); sc.wall(fb, L(ca + 4.2, cb), 3.75, 4.25, NS[1], 0, 3, 0, 1);
      root.add(sc.build(new THREE.MeshStandardMaterial({ map: scallopTex(), roughness: 0.6 })));
      for (const s of [-1, 1]) {
        const A = V(ca + s * 3.4, cb + 4.2, 4.9), B = V(ca + s * 2.6, cb + 0.1, 8.6), h = 0.07;
        Mt.quad([A[0] - h, A[1], A[2]], [A[0] + h, A[1], A[2]], [B[0] + h, B[1], B[2]], [B[0] - h, B[1], B[2]], [0, 0], [1, 0], [1, 1], [0, 1], [NS[2][0], 0, NS[2][1]], col('#c8a040'));
        Pt.box(frame(...L(ca + s * 3.6, cb + 0.5), NS[2][0], NS[2][1]), 0, 0, 0, 0.7, 3.75, 0.25, col('#6a1e2c'));
      }
      const door = new G(); door.wall(L(ca - 2.4, cb + 0.06), L(ca + 2.4, cb + 0.06), 0, 3.6, NS[2], 0, 1, 0, 1); root.add(door.build(storeM));
      const pl = textTex([{ t: PEABODY_NAMES.hotel, size: 70, color: '#e8c870', y: 48, font: 'Georgia, serif' }], 512, 96, '#1a1a1c');
      sign(pl, ca, cb + 4.42, 4.55, 5, 0.9, 0, 1, 0.9);
    }
  }

  // =========================================================== THE OFFICE BLOCK
  if (K.center >= 0) {
    const cp = D.buildings[K.center].p, H = 20;
    const ot = centerTex(), Og = new G(), Sg = new G();
    // shop windows under a gray band on the street faces, offices above; leave the rotunda's arc to the rotunda
    const RC: P2 = [-136.9, -276.9], RR = 21.8; // fitted to the map's curved corner
    const onArc = (E: { p: P2; q: P2 }) => { const [a, b] = loc((E.p[0] + E.q[0]) / 2, (E.p[1] + E.q[1]) / 2); return Math.hypot(a - RC[0], b - RC[1]) < RR + 2.5 && a > -150 && b < -262; };
    extrude((E) => (onArc(E) ? null : Sg), cp, 0, 4.6, 6, 4.6);
    extrude((E) => (onArc(E) ? null : Og), cp, 4.6, H, 8, 8);
    extrude((E) => (onArc(E) ? null : Pt), cp, H, H + 0.8, 1, 1, col('#ecebe6'));
    root.add(Sg.build(storeM), Og.build(lit({ map: ot.map, emissiveMap: ot.lit, side: THREE.DoubleSide }, 0.6), shadow));
    flat(Pt, cp, H + 0.05, col('#d8d6d0'));
    // the set-back top floor, the machinery, the solar panels in their sawtooth rows
    walls([Pt, Pt, Pt, Pt], -205, -150, -250, -205, H, H + 4.5, 1, 1, col('#e6e5e0')); top(Pt, -205, -150, -250, -205, H + 4.5, col('#c8c6c0'));
    for (const [a, b] of [[-180, -190], [-160, -235], [-200, -275]] as P2[]) Pt.box(frame(...L(a, b), NS[0][0], NS[0][1]), 0, 0, H, 7, 2.6, 5, col('#a8a8a4'));
    const sol = new G();
    for (let k = 0; k < 9; k++) {
      const b0 = -262 + k * 3.4, a0 = -196 + k * 2.2, a1 = -150 - k * 0.5;
      sol.quad(V(a0, b0, H + 0.3), V(a1, b0, H + 0.3), V(a1, b0 + 2.6, H + 1.3), V(a0, b0 + 2.6, H + 1.3), [0, 0], [(a1 - a0) / 2, 0], [(a1 - a0) / 2, 1], [0, 1], [0, 1, 0]);
    }
    const [sc, sgx] = canvas(64, 64); sgx.fillStyle = '#1e2a44'; sgx.fillRect(0, 0, 64, 64); sgx.fillStyle = '#7a8aa8'; sgx.fillRect(0, 0, 64, 2); sgx.fillRect(0, 0, 2, 64); sgx.fillRect(31, 0, 2, 64);
    root.add(sol.build(new THREE.MeshStandardMaterial({ map: tex(sc, true), roughness: 0.3, metalness: 0.5 })));
    // the rotunda: a gray base, five floors of ribbon windows, the dark glass band with the name, the ring of columns
    {
      const [cx, cz] = L(RC[0], RC[1]), N = lowSpec ? 18 : 28, rib = ribbonTex(), Rg = new G(), Bd = new G(), Bs = new G();
      // the name faces the corner: u = 0.5 of the band points along +a, -b (out to B.B. King and Peabody Place)
      const face = dirW(1, -1), base = Math.atan2(face[1], face[0]) - Math.PI;
      const ring = (g: G | null, r0: number, y0: number, y1: number, uS: number, vS: number | null, k?: THREE.Color, inward = false) => {
        for (let i = 0; i < N; i++) {
          const t0 = base + (i / N) * Math.PI * 2, t1 = base + ((i + 1) / N) * Math.PI * 2, tm = (t0 + t1) / 2;
          const p0: P2 = [cx + Math.cos(t0) * r0, cz + Math.sin(t0) * r0], p1: P2 = [cx + Math.cos(t1) * r0, cz + Math.sin(t1) * r0];
          const s = inward ? -1 : 1, seg = (Math.PI * 2 * r0) / N;
          g?.wall(p0, p1, y0, y1, [s * Math.cos(tm), s * Math.sin(tm)], vS === null ? 1 - i / N : (i * seg) / uS, vS === null ? 1 - (i + 1) / N : ((i + 1) * seg) / uS, vS === null ? 0 : y0 / vS, vS === null ? 1 : y1 / vS, k);
        }
      };
      ring(Bs, RR, 0, 4.6, 6, 4.6);
      ring(Pt, RR + 0.5, 4.6, 5.4, 1, 1, col('#e6e4de'));
      ring(Rg, RR, 5.4, 21.4, 6, 4);
      ring(Pt, RR + 0.4, 21.4, 22.2, 1, 1, col('#ecebe6'));
      // the band: dark glass, the name across the corner in green
      const [bc, bg] = canvas(2048, 128), [bl, blg] = canvas(2048, 128);
      bg.fillStyle = '#3e4a54'; bg.fillRect(0, 0, 2048, 128); blg.fillStyle = '#000'; blg.fillRect(0, 0, 2048, 128);
      bg.fillStyle = 'rgba(255,255,255,0.08)'; for (let x = 0; x < 2048; x += 64) bg.fillRect(x, 0, 3, 128);
      for (const ctx of [bg, blg]) { ctx.save(); ctx.translate(1024, 66); ctx.transform(1, 0, -0.22, 1, 0, 0); ctx.fillStyle = '#1e8a4a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '900 104px Impact, "Arial Black", sans-serif'; ctx.fillText(PEABODY_NAMES.center, 0, 0, 640); ctx.restore(); }
      ring(Bd, RR - 0.6, 22.2, 26.4, 1, null);
      root.add(Bd.build(lit({ map: tex(bc), emissiveMap: tex(bl), roughness: 0.3, metalness: 0.4 }, 0.9)));
      ring(Pt, RR - 0.6, 22.2, 26.4, 1, 1, col('#3e4a54'), true);
      root.add(Rg.build(lit({ map: rib.map, emissiveMap: rib.lit }, 0.6), shadow), Bs.build(storeM));
      // the roof inside the band, and the ring of columns standing on the band's edge, the ring beam over them
      const rt = new G(); for (let i = 0; i < N; i++) { const t0 = (i / N) * Math.PI * 2, t1 = ((i + 1) / N) * Math.PI * 2; rt.tri([cx, 22.2, cz], [cx + Math.cos(t0) * RR, 22.2, cz + Math.sin(t0) * RR], [cx + Math.cos(t1) * RR, 22.2, cz + Math.sin(t1) * RR], [0, 0], [1, 0], [0, 1], [0, 1, 0], col('#d8d6d0')); }
      root.add(rt.build(paint));
      for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2; Pt.cyl(cx + Math.cos(t) * (RR + 0.6), 22.2, cz + Math.sin(t) * (RR + 0.6), 0.45, 0.45, 7.2, 6, col('#ecebe6')); }
      ring(Pt, RR + 0.6, 29.4, 30.6, 1, 1, col('#ecebe6')); ring(Pt, RR + 0.1, 29.4, 30.6, 1, 1, col('#dcdad4'), true);
      // the small sign over the corner door
      const cs = textTex([{ t: PEABODY_NAMES.centerSub, size: 64, color: '#2a3a5a', y: 40 }], 512, 80, '#e8e6e0');
      const d = dirW(1, -1), dl = Math.hypot(...d); sign(cs, RC[0] + (RR + 0.1) * 0.7071, RC[1] - (RR + 0.1) * 0.7071, 5.0, 5.5, 0.86, 1, -1, 0.7); void dl;
      C.addCircle(cx, cz, RR);
    }
    // the bell tower by B.B. King: a white shaft, the open top on four piers, the cap
    {
      const ta = -117, tb = -251.5, Fa = frame(...L(ta, tb), NS[0][0], NS[0][1]), tw = gridTex({ base: '#ecebe6', cols: 2, floors: 2, ww: 0.32, wh: 0.5, glass: '#3e4a54' }), Tg = new G();
      walls([Tg, Tg, Tg, Tg], ta - 4.5, ta + 4.5, tb - 4.5, tb + 4.5, 0, 30, 9, 8); root.add(Tg.build(lit({ map: tw.map, emissiveMap: tw.lit }, 0.6), shadow));
      Pt.box(Fa, 0, 0, 30, 10.2, 1.0, 10.2, col('#e2e0da'));
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) Pt.box(Fa, s * 3.6, t * 3.6, 31, 1.8, 7.5, 1.8, col('#ecebe6'));
      Pt.box(Fa, 0, 0, 38.5, 9.6, 1.4, 9.6, col('#ecebe6')); Pt.box(Fa, 0, 0, 39.9, 6.4, 1.2, 6.4, col('#e2e0da'));
      { const [x, z] = L(ta, tb); Mt.cyl(x, 31, z, 0.9, 0.9, 6, 8, col('#3a4a48')); } // the bell frame inside
    }
  }

  // =========================================================== THE SKYWALKS: glass sides in a steel truss, a gray roof
  {
    const [tc, tg] = canvas(256, 64), [tl, tlg] = canvas(256, 64);
    tg.fillStyle = '#7a8c98'; tg.fillRect(0, 0, 256, 64); tlg.fillStyle = '#000'; tlg.fillRect(0, 0, 256, 64);
    tlg.fillStyle = '#fff0d0'; tlg.fillRect(0, 10, 256, 44);
    tg.strokeStyle = '#e8e8e4'; tg.lineWidth = 5; for (let x = 0; x < 256; x += 64) { tg.beginPath(); tg.moveTo(x, 60); tg.lineTo(x + 32, 4); tg.lineTo(x + 64, 60); tg.stroke(); }
    tg.fillStyle = '#e8e8e4'; tg.fillRect(0, 0, 256, 8); tg.fillRect(0, 56, 256, 8);
    const SkM = lit({ map: tex(tc, true), emissiveMap: tex(tl, true), roughness: 0.3, metalness: 0.3, side: THREE.DoubleSide }, 0.5), Sk = new G();
    // along a (east over B.B. King) or along b (south over Peabody Place): [from, to, cross, half width, deck, top]
    const walk = (alongA: boolean, s0: number, s1: number, c: number, hw: number, y0: number, y1: number) => {
      const P = (s: number, d: number): P2 => (alongA ? L(s, c + d) : L(c + d, s));
      const n1 = alongA ? NS[2] : NS[1], n0: P2 = [-n1[0], -n1[1]], len = Math.abs(s1 - s0);
      Sk.wall(P(s0, hw), P(s1, hw), y0 + 0.4, y1, n1, 0, len / 8, 0, 1); Sk.wall(P(s0, -hw), P(s1, -hw), y0 + 0.4, y1, n0, 0, len / 8, 0, 1);
      const q = [P(s0, -hw), P(s1, -hw), P(s1, hw), P(s0, hw)];
      Pt.quad([q[0][0], y0, q[0][1]], [q[1][0], y0, q[1][1]], [q[2][0], y0, q[2][1]], [q[3][0], y0, q[3][1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], col('#c8c6c0'));
      Pt.wall(P(s0, hw + 0.2), P(s1, hw + 0.2), y0, y0 + 0.4, n1, 0, 1, 0, 1, col('#e2e0da')); Pt.wall(P(s0, -hw - 0.2), P(s1, -hw - 0.2), y0, y0 + 0.4, n0, 0, 1, 0, 1, col('#e2e0da'));
      // a shallow gable roof
      const r0 = P(s0, -hw - 0.3), r1 = P(s1, -hw - 0.3), r2 = P(s1, hw + 0.3), r3 = P(s0, hw + 0.3), m0 = P(s0, 0), m1 = P(s1, 0);
      Pt.quad([r0[0], y1, r0[1]], [r1[0], y1, r1[1]], [m1[0], y1 + 0.9, m1[1]], [m0[0], y1 + 0.9, m0[1]], [0, 0], [1, 0], [1, 1], [0, 1], [n0[0], 3, n0[1]], col('#d8d6d0'));
      Pt.quad([r3[0], y1, r3[1]], [r2[0], y1, r2[1]], [m1[0], y1 + 0.9, m1[1]], [m0[0], y1 + 0.9, m0[1]], [0, 0], [1, 0], [1, 1], [0, 1], [n1[0], 3, n1[1]], col('#d8d6d0'));
    };
    // the wide one over B.B. King into the Peabody Place garage, on two concrete piers
    walk(true, -123, -92.5, -214, 4.5, 6.4, 10); // into the garage's west face
    for (const b of [-210.4, -217.6]) Pt.box(frame(...L(-100, b), NS[0][0], NS[0][1]), 0, 0, 0, 1.3, 6.4, 1.3, col('#c4c0b6'));
    Pt.box(frame(...L(-100, -214), NS[0][0], NS[0][1]), 0, 0, 5.6, 1.4, 0.8, 9.4, col('#c4c0b6'));
    for (const b of [-210.4, -217.6]) C.addCircle(...L(-100, b), 0.8);
    walk(true, -112.6, -93, -251.5, 2.2, 7, 9.8); // the tube from the bell tower into the same garage
    walk(false, -297.5, -321, -141.5, 2.4, 6.4, 9.6); // south over Peabody Place
    root.add(Sk.build(SkM, shadow));
    // the far ends: a stair tower each where there is no building to meet
    for (const [a, b] of [] as P2[]) { const s = new G(); walls([s, s, s, s], a - 3.5, a + 3.5, b - 3.5, b + 3.5, 0, 11.5, 1, 1, col('#dcd8cc')); top(Pt, a - 3.8, a + 3.8, b - 3.8, b + 3.8, 11.6, col('#8a8680')); root.add(s.build(paint, shadow)); C.addPoly([...L(a - 3.5, b - 3.5), ...L(a + 3.5, b - 3.5), ...L(a + 3.5, b + 3.5), ...L(a - 3.5, b + 3.5)], 11.5); }
    // the hotel's blade sign on the 2nd Street face of the block
    const bl = bladeTex(PEABODY_NAMES.hotelShort, 'The'), bw = 1.7, bh = bw / bl.aspect;
    for (const s of [1, -1]) sign(bl, -225.2, -186 + s * 0.2, 8 + bh / 2, bw, bh, 0, s, 1.1);
    Pt.box(frame(...L(-225.2, -186), NS[2][0], NS[2][1]), 0, 0, 8 - 0.2, 1.9, bh + 0.4, 0.34, col('#16161a'));
  }

  // =========================================================== ACROSS 2ND: the catfish place's blade sign and awnings
  {
    const ff = D.buildings.findIndex((b) => b.n === 'Flying Fish');
    if (ff >= 0) {
      const ap = -240.4, bp = -155.5; // its 2nd Street face
      const [c, g] = canvas(128, 768), [l, lg] = canvas(128, 768);
      g.fillStyle = '#2a4a9a'; g.fillRect(0, 0, 128, 768); lg.fillStyle = '#000'; lg.fillRect(0, 0, 128, 768);
      for (const ctx of [g, lg]) { ctx.fillStyle = '#f2f2f2'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '900 66px Impact, "Arial Black", sans-serif'; [...'CATFISH'].forEach((ch, i) => ctx.fillText(ch, 64, 70 + i * 96)); }
      g.strokeStyle = '#ffd23a'; g.lineWidth = 6; g.strokeRect(6, 6, 116, 756);
      const bh = 8;
      for (const s of [1, -1]) sign({ map: tex(c), lit: tex(l) }, ap + 1.4, bp + s * 0.16, 4 + bh / 2, bh / 6, bh, 0, s, 1.0);
      const sub = textTex([{ t: PEABODY_NAMES.catfish, size: 60, color: '#2a2a2a', y: 40 }], 512, 80, '#ffd23a');
      for (const s of [1, -1]) sign(sub, ap + 1.4, bp + s * 0.16, 3.6, 2.6, 0.42, 0, s, 0.9);
      Pt.box(frame(...L(ap + 1.4, bp), NS[2][0], NS[2][1]), 0, 0, 3.3, 1.5, bh + 0.8, 0.28, col('#1e2e6a'));
      // the flying catfish on top: a silver fish body with wings and a propeller
      const [fx, fz] = L(ap + 1.4, bp), fy = 4 + bh + 1.2, Fg = new G(), d = dirW(0, 1), sd = dirW(1, 0);
      const pt = (u: number, v: number, y: number) => [fx + d[0] * u + sd[0] * v, y, fz + d[1] * u + sd[1] * v];
      Fg.quad(pt(-1.8, 0, fy - 0.4), pt(1.6, 0, fy - 0.3), pt(1.6, 0, fy + 0.3), pt(-1.8, 0, fy + 0.5), [0, 0], [1, 0], [1, 1], [0, 1], [sd[0], 0, sd[1]], col('#a8b0b4'));
      Fg.tri(pt(-1.8, 0, fy - 0.4), pt(-1.8, 0, fy + 0.5), pt(-2.6, 0, fy + 0.9), [0, 0], [1, 0], [0, 1], [sd[0], 0, sd[1]], col('#8a9296')); // the tail
      Fg.quad(pt(-0.4, -2.2, fy), pt(0.6, -2.2, fy), pt(0.6, 2.2, fy), pt(-0.4, 2.2, fy), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#b8c0c4')); // the wings
      Fg.quad(pt(1.62, 0, fy - 0.7), pt(1.62, 0, fy + 0.7), pt(1.62, 0.08, fy + 0.7), pt(1.62, 0.08, fy - 0.7), [0, 0], [1, 0], [1, 1], [0, 1], [d[0], 0, d[1]], col('#3a3a3a'));
      for (const s of [-1, 1]) Fg.quad(pt(1.5, 0, fy - 0.1), pt(2.4, s * 0.5, fy - 0.5), pt(2.4, s * 0.52, fy - 0.45), pt(1.5, 0, fy - 0.05), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#3a3a3a')); // whiskers
      root.add(Fg.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.7, side: THREE.DoubleSide }), shadow));
      // the green awnings along its front
      const Ag = new G();
      for (const [b0, b1] of [[-161.5, -157], [-156, -151.5]] as P2[]) {
        const A = L(ap, b0), B = L(ap, b1), A2 = L(ap + 1.6, b0), B2 = L(ap + 1.6, b1);
        Ag.quad([A[0], 4.3, A[1]], [B[0], 4.3, B[1]], [B2[0], 3.0, B2[1]], [A2[0], 3.0, A2[1]], [0, 0], [1, 0], [1, 1], [0, 1], [NS[1][0], 1.5, NS[1][1]], col('#1e5a3a'));
        Ag.wall(A2, B2, 2.6, 3.0, NS[1], 0, 1, 0, 1, col('#1e5a3a'));
      }
      root.add(Ag.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })));
    }
  }

  root.add(Pt.build(paint, shadow), Mt.build(metal, shadow));
  return { root, skip, setNight(n) { for (const [m, k] of night) m.emissiveIntensity = n * k; } };
}
