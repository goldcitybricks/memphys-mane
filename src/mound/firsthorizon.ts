// The First Horizon Tower (built 1964 as the First National Bank building), 165 Madison Ave at B.B. King, from Jack's
// street, skyline and sunset shots (5 Dec 2026). Modeled and painted in our own style; no photo pixels are used.
//
//  the tower: the map's outline (42.9 m along Madison, 36.9 m deep), 101 m to the top of the sign box. A tall lobby
//    behind a row of white columns, then 23 office floors: a white spandrel band on every floor, proud of the face,
//    over a ribbon of dark glass with thin mullions; thin white corner posts. Over the last floor, the band of closely
//    spaced white fins (the mechanical floors) up to the white roof edge, then the white sign box set in a little
//    from the edge with the flag logo and the stacked name on all four faces, lit at night
//  the banking pavilion behind it toward Monroe (the map calls it the bank's garage): two low floors of dark glass
//    ribbons between thin white bands and a deep white fascia, a flat roof with the light well in the middle; the low
//    glass link between the two
//  the plaza on Madison in front, and the low name slab at the corner of B.B. King
//
// The sign is a bank brand: the game name is in HORIZON_NAMES (Jack chose FIRST HYDRATION, 5 Dec 2026), the flag-and-star logo stays in our own
// drawing.
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import { G, col, canvas, tex, frame, W, Wd, rng, centroid, type P2 } from './orangemound';

export const HORIZON_NAMES = {
  top: 'FIRST', // the sign's two stacked lines (the real sign: FIRST / HORIZON)
  bottom: 'HYDRATION',
  tower: 'FIRST HYDRATION TOWER',
  address: '165 MADISON',
};

// local frame: a runs east along Madison from the tower's northwest corner, b runs north (toward Madison). From the
// map: the tower a 0..42.9, b -36.9..0 (the strip b -39.6..-36.9, a 4.3..38.5 is the link); the pavilion a 0..45,
// b -84.6..-39.6. Madison's centerline at b 21.6, B.B. King's at a 56.7, the alley (Maggie H. Isabell) at a -4.
const F0 = frame(-4639.6, -1604.6, 0.317, -0.9487);
const L = (a: number, b: number) => W(F0, a, b);
const dirW = (da: number, db: number): P2 => Wd(F0, da, db);
const V = (a: number, b: number, y: number) => { const [x, z] = L(a, b); return [x, y, z]; };

const MAP = ['First Tennessee Bank Building', 'First Tennessee Bank Parking Garage'];
function find(D: RealData) {
  const near = (i: number) => { const [x, z] = centroid(D.buildings[i].p); return Math.hypot(x - -4628, z - -1555) < 70; };
  return MAP.map((n) => D.buildings.findIndex((b, i) => b.n === n && near(i)));
}
// both or neither: if the map ever loses one, the plain boxes stay
export const horizonIds = (D: RealData) => { const f = find(D); return new Set(f.every((i) => i >= 0) ? f : []); };

// the heights
const Y0 = 6.6; // the lobby
const FH = 3.4, FL = 23; // the office floors
const YT = Y0 + FL * FH; // 84.8: the last floor's top, the fins' foot
const YF = 94.6; // the fins' top, the roof edge
const TOP = 101; // the sign box's top (the map's height)
const BAND = 1.0; // a spandrel band
const A0 = 0, A1 = 42.9, B0 = -36.9, B1 = 0;

// ---------- painted textures
// the shaft: one tile is 6 m (four mullion bays) by four floors; each floor the white band at its foot, dark glass over it
function shaftTex() {
  const w = 256, h = 512, fh = h / 4, bh = (BAND / FH) * fh, r = rng(165);
  const [c, g] = canvas(w, h), [l, lg] = canvas(w / 2, h / 2);
  lg.fillStyle = '#000'; lg.fillRect(0, 0, w / 2, h / 2);
  for (let f = 0; f < 4; f++) {
    const y0 = f * fh, gy = y0 + fh - bh; // glass y0..gy, band gy..y0+fh
    const gr = g.createLinearGradient(0, y0, 0, gy);
    gr.addColorStop(0, '#15202c'); gr.addColorStop(0.45, '#2c3d4e'); gr.addColorStop(1, '#1b2632');
    g.fillStyle = gr; g.fillRect(0, y0, w, gy - y0);
    g.fillStyle = 'rgba(160,190,215,0.10)'; g.fillRect(0, y0 + 6, w, 3); // the sky in the top of the glass
    for (let k = 0; k < 4; k++) {
      g.fillStyle = '#b9bdc0'; g.fillRect(k * 64, y0, 3, gy - y0); // a mullion
      if (r() < 0.5) { lg.fillStyle = r() < 0.55 ? '#ffe0a8' : '#eef0ee'; lg.fillRect((k * 64 + 3) / 2, (y0 + 10) / 2, 30, (gy - y0 - 12) / 2); }
    }
    g.fillStyle = '#eceae4'; g.fillRect(0, gy, w, bh);
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, gy, w, 2); g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(0, y0 + fh - 2, w, 2);
  }
  return { map: tex(c, true), lit: tex(l, true) };
}
// the lobby glass behind the columns: tall panes in dark frames, warm inside at night
function lobbyTex() {
  const [c, g] = canvas(128, 256), [l, lg] = canvas(128, 256);
  g.fillStyle = '#23272b'; g.fillRect(0, 0, 128, 256); lg.fillStyle = '#000'; lg.fillRect(0, 0, 128, 256);
  for (const x of [4, 68]) {
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#1c2630'); gr.addColorStop(1, '#4e5e6a');
    g.fillStyle = gr; g.fillRect(x, 6, 56, 244); g.fillStyle = '#23272b'; g.fillRect(x, 70, 56, 4);
    lg.fillStyle = '#ffdca0'; lg.fillRect(x, 6, 56, 244);
  }
  return { map: tex(c, true), lit: tex(l, true) };
}
// the pavilion: one tile 6 m by its whole height (9.5 m): two ribbons of dark glass with tight mullions between thin
// white bands, the deep white fascia on top
function pavilionTex() {
  const w = 128, h = 256, r = rng(38), [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  const Y = (m: number) => h - (m / 9.5) * h;
  g.fillStyle = '#f0eee8'; g.fillRect(0, 0, w, h); lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  for (const [y0, y1] of [[0.4, 3.9], [4.6, 7.8]]) {
    const gr = g.createLinearGradient(0, Y(y1), 0, Y(y0)); gr.addColorStop(0, '#141c24'); gr.addColorStop(1, '#2e3c48');
    g.fillStyle = gr; g.fillRect(0, Y(y1), w, Y(y0) - Y(y1));
    for (let x = 0; x < w; x += 16) { g.fillStyle = '#4a545c'; g.fillRect(x, Y(y1), 2, Y(y0) - Y(y1)); }
    for (let x = 0; x < w; x += 32) if (r() < 0.6) { lg.fillStyle = '#ffdcaa'; lg.fillRect(x + 2, Y(y1) + 2, 30, Y(y0) - Y(y1) - 4); }
  }
  g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, Y(7.8), w, 2);
  return { map: tex(c, true), lit: tex(l, true) };
}
// the fins' dark wall behind them
function finBackTex() {
  const [c, g] = canvas(64, 64);
  g.fillStyle = '#2a3038'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#353c44'; for (let y = 0; y < 64; y += 8) g.fillRect(0, y, 64, 2);
  return tex(c, true);
}
// the logo: a square flag, blue, a red stripe sweeping round its top left corner with a white gap, the white star
function drawFlag(g: CanvasRenderingContext2D, x: number, y: number, s: number, lit: boolean) {
  g.save(); g.translate(x, y);
  g.fillStyle = lit ? '#3a6ae0' : '#1d3f93'; g.fillRect(0, 0, s, s);
  g.beginPath(); g.rect(0, 0, s, s); g.clip();
  g.lineCap = 'butt';
  g.strokeStyle = '#ffffff'; g.lineWidth = s * 0.30; g.beginPath(); g.arc(-s * 0.08, -s * 0.08, s * 0.5, 0, Math.PI / 2); g.stroke();
  g.strokeStyle = lit ? '#ff3040' : '#d1202f'; g.lineWidth = s * 0.20; g.beginPath(); g.arc(-s * 0.08, -s * 0.08, s * 0.5, 0, Math.PI / 2); g.stroke();
  g.restore();
  // the star, lower right of the field
  const cx = x + s * 0.6, cy = y + s * 0.62, R = s * 0.25;
  g.fillStyle = '#ffffff'; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? R * 0.42 : R; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}
// a sign face as wide as the box's face: white, the logo and the two lines in bold blue; at night the box glows a
// little and the logo and the letters glow bright
function signTex(wm: number, hm: number) {
  const h = 160, w = Math.round((wm / hm) * h), [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  g.fillStyle = '#f2f1ec'; g.fillRect(0, 0, w, h); lg.fillStyle = '#8c8c88'; lg.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,0.06)'; for (let x = 0; x < w; x += Math.round(w / 12)) g.fillRect(x, 0, 2, h); // the panel joints
  const fs = 54, font = `900 ${fs}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
  g.font = font; const tw = Math.max(g.measureText(HORIZON_NAMES.top).width, g.measureText(HORIZON_NAMES.bottom).width);
  const s = 104, gap = 22, total = s + gap + tw, x0 = (w - total) / 2, ty = (h - s) / 2;
  for (const [q, lit] of [[g, false], [lg, true]] as const) {
    drawFlag(q, x0, ty, s, lit);
    q.font = font; q.textAlign = 'left'; q.textBaseline = 'alphabetic'; q.fillStyle = lit ? '#cfe0ff' : '#1d3f93';
    q.fillText(HORIZON_NAMES.top, x0 + s + gap, ty + s * 0.47);
    q.fillText(HORIZON_NAMES.bottom, x0 + s + gap, ty + s);
  }
  return { map: tex(c), lit: tex(l) };
}
// the name slab at the corner: dark granite, the logo and the name in white
function slabTex() {
  const w = 512, h = 128, [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  g.fillStyle = '#2b2d30'; g.fillRect(0, 0, w, h); lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  for (const [q, lit] of [[g, false], [lg, true]] as const) {
    drawFlag(q, 24, 24, 80, lit);
    q.fillStyle = '#f4f4f0'; q.font = '900 40px "Arial Black", Arial, sans-serif'; q.textBaseline = 'alphabetic'; q.textAlign = 'left';
    q.fillText(HORIZON_NAMES.top + ' ' + HORIZON_NAMES.bottom, 124, 70, 370);
    q.font = '700 24px Arial, sans-serif'; q.fillText(HORIZON_NAMES.address, 124, 102);
  }
  return { map: tex(c), lit: tex(l) };
}

export interface FirstHorizon { root: THREE.Group; skip: Set<number>; setNight(n: number): void }

export function buildFirstHorizon(D: RealData, C: Colliders, lowSpec: boolean): FirstHorizon {
  const root = new THREE.Group(); root.name = 'first-horizon';
  const skip = horizonIds(D);
  if (!skip.size) return { root, skip, setNight() {} };
  const night: [THREE.MeshStandardMaterial, number][] = [];
  const shadow = !lowSpec;
  const lit = (o: THREE.MeshStandardMaterialParameters, glow = 0.85) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0, ...o }); night.push([m, glow]); return m; };
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const NS: P2[] = [dirW(0, -1), dirW(1, 0), dirW(0, 1), dirW(-1, 0)];
  const add = (g: G, m: THREE.Material, cast = shadow) => { if (g.empty) return null; const me = g.build(m, cast); me.userData.rigid = true; root.add(me); return me; };
  // the four walls of a local rectangle [south, east, north, west]; u in meters over uS, v from vBase over vS
  const walls = (g: G, a0: number, a1: number, b0: number, b1: number, y0: number, y1: number, uS: number, vS: number, k?: THREE.Color, vBase = 0, inward = false) => {
    const c = [L(a0, b0), L(a1, b0), L(a1, b1), L(a0, b1)], ls = [a1 - a0, b1 - b0, a1 - a0, b1 - b0];
    for (let e = 0; e < 4; e++) { const n = inward ? [-NS[e][0], -NS[e][1]] as P2 : NS[e]; g.wall(c[e], c[(e + 1) % 4], y0, y1, n, 0, ls[e] / uS, (y0 - vBase) / vS, (y1 - vBase) / vS, k); }
  };
  const top = (g: G, a0: number, a1: number, b0: number, b1: number, y: number, k: THREE.Color, down = false) =>
    g.quad(V(a0, b0, y), V(a1, b0, y), V(a1, b1, y), V(a0, b1, y), [0, 0], [1, 0], [1, 1], [0, 1], [0, down ? -1 : 1, 0], k);
  const ring = (g: G, o: number[], i: number[], y: number, k: THREE.Color, down = false) => {
    const O = [V(o[0], o[2], y), V(o[1], o[2], y), V(o[1], o[3], y), V(o[0], o[3], y)], I = [V(i[0], i[2], y), V(i[1], i[2], y), V(i[1], i[3], y), V(i[0], i[3], y)];
    for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; g.quad(O[e], O[f], I[f], I[e], [0, 0], [1, 0], [1, 1], [0, 1], [0, down ? -1 : 1, 0], k); }
  };
  const plane = (t: { map: THREE.Texture; lit: THREE.Texture }, a: number, b: number, y: number, w: number, h: number, n: P2, glow = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit({ map: t.map, emissiveMap: t.lit, roughness: 0.6 }, glow));
    const [x, z] = L(a, b), d = dirW(n[0], n[1]); m.position.set(x, y, z); m.rotation.y = Math.atan2(d[0], d[1]); m.userData.rigid = true; root.add(m); return m;
  };
  const white = col('#eceae4'), whiteD = col('#d6d4cc'), soffit = col('#bdbbb4');

  // ---------- the tower
  {
    const Tw = new G(), Gl = new G(), Lb = new G(), Fn = new G(), Rf = new G();
    const out = [A0, A1, B0, B1], P = 0.18; // the bands stand P proud of the glass
    const outP = [A0 - P, A1 + P, B0 - P, B1 + P];
    // the glass and the bands painted on it, the whole height of the office floors
    walls(Gl, A0, A1, B0, B1, Y0, YT, 6, FH * 4, undefined, Y0);
    // each floor's band in relief: its face, its top and its underside
    for (let f = 0; f <= FL; f++) {
      const y0 = f === 0 ? Y0 - 0.4 : Y0 + f * FH, y1 = f === FL ? YT + 0.6 : Y0 + f * FH + BAND;
      walls(Tw, outP[0], outP[1], outP[2], outP[3], y0, y1, 4, 4, white);
      ring(Tw, outP, out, y1, whiteD);
      ring(Tw, outP, out, y0, soffit, true);
    }
    // the thin white corner posts the whole shaft
    for (const [a, b] of [[A0, B0], [A1, B0], [A1, B1], [A0, B1]] as P2[]) Tw.box(F0, a, b, Y0, 0.5, YT - Y0, 0.5, white);
    // the lobby: glass set back LOB behind white columns that carry the first band
    const LOB = 2.6;
    walls(Lb, A0 + LOB, A1 - LOB, B0 + LOB, B1 - LOB, 0, Y0 - 0.4, 3, Y0 - 0.4);
    ring(Tw, out, [A0 + LOB, A1 - LOB, B0 + LOB, B1 - LOB], Y0 - 0.4, soffit, true);
    const colAt = (a0: number, a1: number, b0: number, b1: number, n: number) => { for (let i = 0; i <= n; i++) { const t = i / n; Tw.box(F0, a0 + (a1 - a0) * t, b0 + (b1 - b0) * t, 0, 0.9, Y0 - 0.4, 0.9, white); } };
    colAt(A0 + 0.45, A1 - 0.45, B1 - 0.45, B1 - 0.45, 8); colAt(A0 + 0.45, A1 - 0.45, B0 + 0.45, B0 + 0.45, 8);
    colAt(A0 + 0.45, A0 + 0.45, B0 + 0.45, B1 - 0.45, 7); colAt(A1 - 0.45, A1 - 0.45, B0 + 0.45, B1 - 0.45, 7);
    top(Tw, A0 + 0.05, A1 - 0.05, B0 + 0.05, B1 - 0.05, 0.06, col('#b2aea6'));
    // the fins: a dark wall set back, the white fins in front of it every 0.9 m, the white roof edge over them
    const FB = 0.7, y0 = YT + 0.6, y1 = YF - 1.1;
    walls(Fn, A0 + FB, A1 - FB, B0 + FB, B1 - FB, y0, y1, 4, 4);
    ring(Tw, out, [A0 + FB, A1 - FB, B0 + FB, B1 - FB], y1, soffit, true);
    const fins = (a0: number, a1: number, b0: number, b1: number) => {
      const len = Math.hypot(a1 - a0, b1 - b0), n = Math.round(len / 0.9), along: P2 = [(a1 - a0) / len, (b1 - b0) / len];
      for (let i = 1; i < n; i++) {
        const t = i / n, a = a0 + (a1 - a0) * t, b = b0 + (b1 - b0) * t;
        Tw.box(F0, a, b, y0, along[0] ? 0.26 : FB, y1 - y0, along[0] ? FB : 0.26, i % 2 ? white : whiteD);
      }
    };
    fins(A0, A1, B1 - FB / 2, B1 - FB / 2); fins(A0, A1, B0 + FB / 2, B0 + FB / 2);
    fins(A0 + FB / 2, A0 + FB / 2, B0, B1); fins(A1 - FB / 2, A1 - FB / 2, B0, B1);
    for (const [a, b] of [[A0, B0], [A1, B0], [A1, B1], [A0, B1]] as P2[]) Tw.box(F0, a + (a === A0 ? FB / 2 : -FB / 2), b + (b === B0 ? FB / 2 : -FB / 2), y0, FB, y1 - y0, FB, white);
    // the roof edge and the deck
    walls(Tw, A0, A1, B0, B1, y1, YF, 4, 4, white);
    ring(Tw, out, [A0 + 0.6, A1 - 0.6, B0 + 0.6, B1 - 0.6], YF, whiteD);
    walls(Tw, A0 + 0.6, A1 - 0.6, B0 + 0.6, B1 - 0.6, YF - 0.8, YF, 4, 4, whiteD, 0, true);
    top(Rf, A0 + 0.6, A1 - 0.6, B0 + 0.6, B1 - 0.6, YF - 0.8, col('#8c8a84'));
    // the sign box: set in SI from the roof edge; the sign faces cover its walls; its lid with a few units
    const SI = 1.2, sa0 = A0 + SI, sa1 = A1 - SI, sb0 = B0 + SI, sb1 = B1 - SI;
    top(Rf, sa0, sa1, sb0, sb1, TOP, col('#c9c8c2'));
    ring(Tw, [sa0 - 0.15, sa1 + 0.15, sb0 - 0.15, sb1 + 0.15], [sa0, sa1, sb0, sb1], TOP, white);
    walls(Tw, sa0 - 0.15, sa1 + 0.15, sb0 - 0.15, sb1 + 0.15, TOP - 0.35, TOP, 4, 4, white); // the cap line
    for (const [a, b] of [[10, -10], [32, -26], [20, -18]] as P2[]) Rf.box(F0, a, b, TOP, 3.2, 1.6, 3.2, col('#9c9e9c'));
    { const [x, z] = L(36, -6); Rf.cyl(x, TOP, z, 0.2, 0.1, 7, 6, col('#7c7e80')); }
    const sh = TOP - YF, sy = (YF + TOP) / 2;
    const long = signTex(sa1 - sa0, sh), short = signTex(sb1 - sb0, sh);
    plane(long, (sa0 + sa1) / 2, sb1, sy, sa1 - sa0, sh, [0, 1], 1.3);
    plane(long, (sa0 + sa1) / 2, sb0, sy, sa1 - sa0, sh, [0, -1], 1.3);
    plane(short, sa1, (sb0 + sb1) / 2, sy, sb1 - sb0, sh, [1, 0], 1.3);
    plane(short, sa0, (sb0 + sb1) / 2, sy, sb1 - sb0, sh, [-1, 0], 1.3);

    const st = shaftTex(), lt = lobbyTex(), fb = finBackTex();
    add(Tw, paint); add(Rf, paint, false);
    add(Gl, lit({ map: st.map, emissiveMap: st.lit, roughness: 0.22, metalness: 0.55 }, 0.6));
    add(Lb, lit({ map: lt.map, emissiveMap: lt.lit, roughness: 0.3 }, 0.8), false);
    add(Fn, new THREE.MeshStandardMaterial({ map: fb, roughness: 0.8 }), false);
  }

  // ---------- the link and the banking pavilion
  {
    const Pv = new G(), Pg = new G(), PH = 9.5;
    const pa0 = 0, pa1 = 45, pb0 = -84.6, pb1 = -39.6;
    walls(Pg, pa0, pa1, pb0, pb1, 0, PH, 6, PH);
    // the link: dark glass between the tower's back and the pavilion, a white fascia
    walls(Pg, 4.3, 38.5, -39.7, -36.9, 0, PH - 1.6, 6, PH);
    walls(Pv, 4.3, 38.5, -39.7, -36.9, PH - 1.6, PH, 4, 4, white);
    top(Pv, 4.3, 38.5, -39.7, -36.9, PH, whiteD);
    // the fascia's lip, the flat roof, the light well in the middle, the roof units
    ring(Pv, [pa0 - 0.3, pa1 + 0.3, pb0 - 0.3, pb1 + 0.3], [pa0 + 0.6, pa1 - 0.6, pb0 + 0.6, pb1 - 0.6], PH, white);
    walls(Pv, pa0 - 0.3, pa1 + 0.3, pb0 - 0.3, pb1 + 0.3, PH - 1.5, PH, 4, 4, white);
    walls(Pv, pa0 + 0.6, pa1 - 0.6, pb0 + 0.6, pb1 - 0.6, PH - 0.6, PH, 4, 4, whiteD, 0, true);
    const roofC = col('#9a9890'), well = col('#1e2328');
    const ma = (pa0 + pa1) / 2, mb = (pb0 + pb1) / 2, wr = 6;
    top(Pv, pa0 + 0.6, pa1 - 0.6, pb0 + 0.6, mb - wr, PH - 0.6, roofC); top(Pv, pa0 + 0.6, pa1 - 0.6, mb + wr, pb1 - 0.6, PH - 0.6, roofC);
    top(Pv, pa0 + 0.6, ma - wr, mb - wr, mb + wr, PH - 0.6, roofC); top(Pv, ma + wr, pa1 - 0.6, mb - wr, mb + wr, PH - 0.6, roofC);
    walls(Pv, ma - wr, ma + wr, mb - wr, mb + wr, PH - 0.6, PH + 0.4, 4, 4, white); // the well's curb
    top(Pv, ma - wr, ma + wr, mb - wr, mb + wr, PH - 2.4, well);
    walls(Pv, ma - wr, ma + wr, mb - wr, mb + wr, PH - 2.4, PH - 0.6, 4, 4, col('#3a4048'), 0, true);
    for (const [a, b] of [[8, -48], [37, -48], [8, -77], [37, -77], [22, -50]] as P2[]) Pv.box(F0, a, b, PH - 0.6, 3.4, 2.2, 3.4, col('#a8aaa8'));
    const pt = pavilionTex();
    add(Pv, paint);
    add(Pg, lit({ map: pt.map, emissiveMap: pt.lit, roughness: 0.3, metalness: 0.35 }, 0.7));
  }

  // ---------- the plaza on Madison and the name slab at B.B. King
  {
    const Pz = new G();
    top(Pz, A0 - 2, A1 + 4, B1 + 0.2, B1 + 9, 0.07, col('#b9b4aa'));
    Pz.box(F0, 46.5, 6, 0, 6.2, 1.4, 0.7, col('#2b2d30'));
    for (const [a, b] of [[8, 6], [20, 6], [32, 6]] as P2[]) { Pz.box(F0, a, b, 0, 4, 0.55, 1.6, col('#9a958c')); Pz.box(F0, a, b, 0.55, 3.6, 0.12, 1.2, col('#3e5a30')); }
    root.add(Pz.build(paint, false));
    const s = slabTex();
    plane(s, 46.5, 6.36, 0.7, 5.6, 1.3, [0, 1], 0.8);
    { const c = [L(43.4, 5.65), L(49.6, 5.65), L(49.6, 6.35), L(43.4, 6.35)]; C.addPoly(c.flat(), 1.4); }
    for (const [a, b] of [[8, 6], [20, 6], [32, 6]] as P2[]) { const c = [L(a - 2, b - 0.8), L(a + 2, b - 0.8), L(a + 2, b + 0.8), L(a - 2, b + 0.8)]; C.addPoly(c.flat(), 0.6); }
  }

  return { root, skip, setNight(n) { for (const [m, k] of night) m.emissiveIntensity = n * k; } };
}
