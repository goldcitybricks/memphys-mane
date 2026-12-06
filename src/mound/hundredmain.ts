// 100 North Main, the tallest building in Memphis, from Jack's aerials and photos (5 Dec 2026). Modeled and painted
// in our own style; no photo pixels are used. Outlines and height come from OpenStreetMap ('100 North Main', 131 m to
// the top of the crown, and '100 North Main Parking Garage', 28.2 m).
//
//  the tower: a white slab, 37 floors, closely spaced rounded ribs up every face with a narrow window between each
//    pair, square corner piers, a plain cornice
//  the roof: the round "flying saucer" drum of the old revolving restaurant (a white base, the flared glass ring, the
//    overhanging lip and the low cone), the blue box crown on top in two tiers with its masts, the mechanical
//    penthouse at the east end and a small one at the west
//  the podium: the parking garage that wraps the tower's foot from Main to Second, its open decks in concrete bands,
//    the round corner on Second facing the lot, the skylights on its roof south of the tower
//
// The building stands empty (Jack, 5 Dec): windows busted out or boarded up the whole way up, more of them low and in
// patches, grime under the sills, panes missing from the drum and the crown, and nothing lit at night, so it stands dark
// against the lit city. It keeps its name (an address).
//
// It sits at its own heights (the ground under it, read once), not settled, so the tall walls stay straight, and it
// gets the long view through the haze with the Pyramid and the bridge (farview.ts): it is the skyline.
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import { groundY } from './terrain';
import { G, col, canvas, tex, W, Wd, rng, type Fr, type P2 } from './orangemound';

// the block's frame from the garage's outline: a runs east along Adams (a = 0 at Main), b runs south toward Jefferson
const F: Fr = { ox: -4691.6, oz: -1997.1, ux: 0.94993, uz: 0.31246, nx: -0.31246, nz: 0.94993 };
const L = (a: number, b: number) => W(F, a, b);
const dirW = (da: number, db: number): P2 => Wd(F, da, db);
// the garage (podium) and the tower in that frame, read off the map's outlines
const PA = 95.7, PB = 43, PH = 28.2, RC = 9; // podium: length on Adams, depth to the lot, height, the round corner on Second
const TA0 = 28.7, TA1 = 83.3, TB0 = 7.2, TB1 = 32.5, TH = 113, FLOORS = 37; // tower: outline, roof, floors
const DA = 53, DB = (TB0 + TB1) / 2; // the drum's middle on the roof, a little west of the tower's middle

const TOWER = '100 North Main', GARAGE = '100 North Main Parking Garage';
const idOf = (D: RealData, n: string) => D.buildings.findIndex((b) => b.n === n);
export const hundredMainIds = (D: RealData) => new Set([idOf(D, TOWER), idOf(D, GARAGE)].filter((i) => i >= 0));

// ---------- painted textures
const COLS = 80, CW = 12, CH = 28; // the facade atlas: 80 bays across (every face takes its own run), a cell a floor
// the tower's facade, all four faces in one sheet: the window between each pair of ribs, white spandrels, and the
// state each window is in now: glass, blinds, boarded, busted out
function facadeTex() {
  const w = COLS * CW, h = FLOORS * CH, r = rng(100);
  const [c, g] = canvas(w, h);
  g.fillStyle = '#d4d1c7'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${(r() * 0.05).toFixed(3)})`; g.fillRect(r() * w, r() * h, 2, 2); }
  // where the damage gathers: patches of busted windows, more of them down low
  const hot: [number, number, number][] = [];
  for (let i = 0; i < 14; i++) hot.push([r() * COLS, r() * FLOORS, 1.5 + r() * 3]);
  const shards = (x: number, y: number, ww: number, wh: number) => {
    g.fillStyle = '#5c6872';
    for (let k = 0; k < 2; k++) {
      const left = r() < 0.5, top = r() < 0.5, cx = left ? x : x + ww, cy = top ? y : y + wh;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + (left ? 1 : -1) * ww * (0.3 + r() * 0.5), cy); g.lineTo(cx, cy + (top ? 1 : -1) * wh * (0.2 + r() * 0.4)); g.fill();
    }
  };
  // the shade in the reveal beside each rib, so the ribs read as unbroken lines up the face
  for (let k = 0; k < COLS; k++) { g.fillStyle = 'rgba(60,56,48,0.16)'; g.fillRect(k * CW, 0, CW * 0.16, h); g.fillRect(k * CW + CW * 0.84, 0, CW * 0.16, h); }
  for (let f = 0; f < FLOORS; f++) for (let k = 0; k < COLS; k++) {
    const x = k * CW + CW * 0.2, y = h - (f + 1) * CH + CH * 0.12, ww = CW * 0.6, wh = CH * 0.78;
    let pB = f < 9 ? 0.14 : 0.07;
    for (const [hc, hf, hr] of hot) if (Math.hypot(k - hc, (f - hf) * 1.3) < hr) pB = 0.6;
    const q = r();
    if (q < pB) { // busted out: black inside, a few shards left in the frame, a blind hanging out now and then
      g.fillStyle = '#070708'; g.fillRect(x, y, ww, wh); shards(x, y, ww, wh);
      if (r() < 0.25) { g.fillStyle = '#bdb8aa'; g.fillRect(x + ww * 0.2, y, ww * 0.35, wh * (0.4 + r() * 0.6)); }
      // the rain coming in: a dark stain down the spandrel under it
      g.fillStyle = 'rgba(70,62,50,0.22)'; g.fillRect(x + ww * 0.3, y + wh, ww * 0.4, CH * (0.3 + r() * 1.6));
    } else if (q < pB + 0.035) { // boarded
      g.fillStyle = '#937c52'; g.fillRect(x, y, ww, wh); g.fillStyle = 'rgba(60,44,24,0.5)'; g.fillRect(x, y + wh * 0.5, ww, 1);
    } else { // glass, dirty, some with the blinds half down
      const gr = g.createLinearGradient(0, y, 0, y + wh); gr.addColorStop(0, r() < 0.3 ? '#8494a0' : '#64717c'); gr.addColorStop(1, '#2c353c'); g.fillStyle = gr; g.fillRect(x, y, ww, wh);
      if (r() < 0.22) { g.fillStyle = '#c4c0b4'; g.fillRect(x, y, ww, wh * (0.2 + r() * 0.6)); }
      if (r() < 0.06) { g.strokeStyle = 'rgba(230,236,240,0.7)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(x + r() * ww, y); g.lineTo(x + r() * ww, y + wh); g.stroke(); } // a crack
    }
  }
  // grime: streaks run down from the sills and the cornice
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(80,72,58,${(0.04 + r() * 0.08).toFixed(3)})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 20 + r() * 160); }
  const top = g.createLinearGradient(0, 0, 0, 60); top.addColorStop(0, 'rgba(60,54,44,0.25)'); top.addColorStop(1, 'rgba(60,54,44,0)'); g.fillStyle = top; g.fillRect(0, 0, w, 60);
  const t = tex(c, true); t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
// the garage: 16 m of it, ground to roof; a dark ground floor behind concrete piers, seven open decks in concrete bands
function podiumTex() {
  const m = 16, w = 16 * m, h = Math.round(PH * m), r = rng(28);
  const [c, g] = canvas(w, h); const Y = (y: number) => h - y * m;
  g.fillStyle = '#d6d2c8'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${(r() * 0.06).toFixed(3)})`; g.fillRect(r() * w, r() * h, 3, 2 + r() * 6); }
  // the ground floor: dark openings, a rolled-down grille in one, piers between
  for (const x0 of [0, 8]) {
    g.fillStyle = '#1c1e20'; g.fillRect((x0 + 0.6) * m, Y(4.2), 6.8 * m, 4.2 * m);
    if (x0 === 8) { g.fillStyle = '#6a6c6a'; g.fillRect((x0 + 0.6) * m, Y(4.2), 6.8 * m, 3.4 * m); g.fillStyle = 'rgba(0,0,0,0.35)'; for (let y = 0; y < 3.4 * m; y += 4) g.fillRect((x0 + 0.6) * m, Y(4.2) + y, 6.8 * m, 1); }
  }
  // the decks: a concrete band, then the open level, a column every 8 m
  for (let k = 0; k < 7; k++) {
    const y0 = 4.8 + k * 3.2;
    const o0 = y0 + 1.5, o1 = y0 + 2.9; // the opening over the deck's edge beam
    const gr = g.createLinearGradient(0, Y(o1), 0, Y(o0)); gr.addColorStop(0, '#2a2c2e'); gr.addColorStop(1, '#46484a'); g.fillStyle = gr; g.fillRect(0, Y(o1), w, (o1 - o0) * m);
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, Y(o0), w, 3); // the beam's shadow line
    g.fillStyle = '#d2cec4'; for (const x of [0, 8]) g.fillRect((x - 0.35) * m, Y(o1), 0.7 * m, (o1 - o0) * m);
    g.fillStyle = '#d2cec4'; g.fillRect(15.65 * m, Y(o1), 0.35 * m, (o1 - o0) * m);
  }
  // rust and water stains from the decks
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${r() < 0.3 ? '120,80,40' : '70,64,54'},${(0.08 + r() * 0.12).toFixed(3)})`; g.fillRect(r() * w, Y(4.8 + Math.floor(r() * 7) * 3.2 + 3.2), 2 + r() * 3, 10 + r() * 30); }
  const t = tex(c, true); t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
// the drum's glass ring: mullions, dark glass, panes gone
function drumTex() {
  const [c, g] = canvas(512, 64), r = rng(37);
  g.fillStyle = '#cfccc4'; g.fillRect(0, 0, 512, 64);
  for (let x = 0; x < 512; x += 16) {
    const gone = r() < 0.16, gr = g.createLinearGradient(0, 4, 0, 60);
    gr.addColorStop(0, gone ? '#0a0a0b' : '#6e7e8a'); gr.addColorStop(1, gone ? '#121212' : '#28323a'); g.fillStyle = gr; g.fillRect(x + 2, 4, 12, 56);
  }
  return tex(c, true);
}
// the crown: blue panels in a white steel frame, a few gone or faded
function crownTex() {
  const [c, g] = canvas(256, 128), r = rng(41);
  g.fillStyle = '#c8ccd2'; g.fillRect(0, 0, 256, 128);
  const blues = ['#1e3a9c', '#2848b4', '#18308a', '#3050b8'];
  for (let y = 0; y < 2; y++) for (let x = 0; x < 4; x++) {
    const px = x * 64 + 4, py = y * 64 + 4, q = r();
    if (q < 0.1) { g.fillStyle = '#2a2c30'; g.fillRect(px, py, 56, 56); continue; }
    g.fillStyle = q < 0.2 ? '#5a6ea8' : blues[Math.floor(r() * blues.length)]; g.fillRect(px, py, 56, 56);
    const sh = g.createLinearGradient(px, py, px + 56, py + 56); sh.addColorStop(0, 'rgba(255,255,255,0.18)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(px, py, 56, 56);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(px + 27, py, 2, 56); g.fillRect(px, py + 27, 56, 2);
  }
  return tex(c);
}

export interface HundredMain { root: THREE.Group; skip: Set<number>; ground: number; setNight(n: number): void }

export function buildHundredMain(D: RealData, C: Colliders, lowSpec: boolean): HundredMain {
  const root = new THREE.Group(); root.name = 'hundredmain'; root.userData.abs = true; // its own heights: not settled
  const skip = hundredMainIds(D);
  if (idOf(D, TOWER) < 0) return { root, skip, ground: 0, setNight() {} };
  const shadow = !lowSpec, seg = lowSpec ? 20 : 32;
  // the ground: the street's height around the block (downtown it's near flat); walls go a little under the lowest
  const corners = [L(0, 0), L(PA, 0), L(PA, PB), L(0, PB), L(DA, DB)].map(([x, z]) => groundY(x, z));
  const g0 = corners.reduce((s, v) => s + v, 0) / corners.length, gLow = Math.min(...corners) - 0.6;
  const Y = (y: number) => g0 + y;
  const V = (a: number, b: number, y: number) => { const [x, z] = L(a, b); return [x, Y(y), z]; };

  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.6 });
  const Pt = new G(), Mt = new G();
  const quad = (g: G, a0: number, a1: number, b0: number, b1: number, y: number, k: THREE.Color) => g.quad(V(a0, b0, y), V(a1, b0, y), V(a1, b1, y), V(a0, b1, y), [a0 / 4, b0 / 4], [a1 / 4, b0 / 4], [a1 / 4, b1 / 4], [a0 / 4, b1 / 4], [0, 1, 0], k);
  const box = (g: G, a0: number, a1: number, b0: number, b1: number, y0: number, y1: number, k: THREE.Color) => g.box(F, (a0 + a1) / 2, (b0 + b1) / 2, Y(y0), a1 - a0, y1 - y0, b1 - b0, k);

  // ---------- the podium: the garage round the tower's foot, its round corner on Second facing the lot
  {
    const out: P2[] = [[0, 0], [PA, 0], [PA, PB - RC]];
    for (let i = 1; i <= 8; i++) { const t = (i / 8) * (Math.PI / 2); out.push([PA - RC + Math.cos(t) * RC, PB - RC + Math.sin(t) * RC]); }
    out.push([0, PB]);
    const Pg = new G(); let run = 0;
    for (let i = 0; i < out.length; i++) {
      const [a0, b0] = out[i], [a1, b1] = out[(i + 1) % out.length], len = Math.hypot(a1 - a0, b1 - b0);
      Pg.wall(L(a0, b0), L(a1, b1), gLow, Y(PH), dirW((b1 - b0) / len, -(a1 - a0) / len), run / 16, (run + len) / 16, (gLow - g0) / PH, 1);
      run += len;
    }
    root.add(Pg.build(new THREE.MeshStandardMaterial({ map: podiumTex(), roughness: 0.9 }), shadow));
    // the roof round the tower, a parapet cap, the skylights south of the tower, a stair house
    const rk = col('#8e8c86');
    quad(Pt, 0, TA0, 0, PB, PH, rk); quad(Pt, TA1, PA, 0, PB - RC, PH, rk); quad(Pt, TA1, PA - RC, PB - RC, PB, PH, rk);
    quad(Pt, TA0, TA1, 0, TB0, PH, rk); quad(Pt, TA0, TA1, TB1, PB, PH, rk);
    const cx = PA - RC, cb = PB - RC;
    for (let i = 0; i < 8; i++) { const t0 = (i / 8) * (Math.PI / 2), t1 = ((i + 1) / 8) * (Math.PI / 2); Pt.tri(V(cx, cb, PH), V(cx + Math.cos(t0) * RC, cb + Math.sin(t0) * RC, PH), V(cx + Math.cos(t1) * RC, cb + Math.sin(t1) * RC, PH), [0, 0], [1, 0], [1, 1], [0, 1, 0], rk); }
    for (const a of [44, 49.5, 55, 60.5]) { box(Pt, a, a + 4.2, 35.5, 39.7, PH, PH + 0.5, col('#cfccc4')); box(Pt, a + 0.4, a + 3.8, 35.9, 39.3, PH + 0.5, PH + 1.1, col('#3a4048')); }
    box(Pt, 8, 14, 17, 24, PH, PH + 3.2, col('#c4c0b8'));
    box(Pt, 88, 92, 4, 9, PH, PH + 2.4, col('#bcb8b0'));
    // old light poles on the roof deck
    for (const [a, b] of [[10, 6], [10, 36], [20, 21]] as P2[]) { const [x, z] = L(a, b); Mt.cyl(x, Y(PH), z, 0.12, 0.08, 6, 5, col('#5a5c5e')); }
  }

  // ---------- the tower: the wall with its windows, the ribs, the corner piers, the cornice
  {
    const Tg = new G(), Rg = new G(), y0 = PH - 1, r = rng(7);
    // the faces, going round: start corner, end corner, bays, where its run starts in the facade atlas
    const faces: [P2, P2, number, number][] = [[[TA0, TB0], [TA1, TB0], 25, 0], [[TA1, TB0], [TA1, TB1], 12, 25], [[TA1, TB1], [TA0, TB1], 25, 37], [[TA0, TB1], [TA0, TB0], 12, 62]];
    for (const [[a0, b0], [a1, b1], n, c0] of faces) {
      const len = Math.hypot(a1 - a0, b1 - b0), ta = (a1 - a0) / len, tb = (b1 - b0) / len, na = tb, nb = -ta; // along, out
      Tg.wall(L(a0, b0), L(a1, b1), Y(y0), Y(TH), dirW(na, nb), c0 / COLS, (c0 + n) / COLS, y0 / TH, 1);
      // a rib between each pair of bays: rounded (three faces), 0.9 m wide, standing 0.5 m off the wall
      const prof: [number, number][] = [[-0.45, 0], [-0.25, 0.5], [0.25, 0.5], [0.45, 0]];
      for (let k = 1; k < n; k++) {
        const s = (k / n) * len, kk = col('#ecebe5').multiplyScalar(0.93 + r() * 0.07);
        for (let j = 0; j < 3; j++) {
          const [s0, d0] = prof[j], [s1, d1] = prof[j + 1];
          const p0 = V(a0 + ta * (s + s0) + na * d0, b0 + tb * (s + s0) + nb * d0, 0), p1 = V(a0 + ta * (s + s1) + na * d1, b0 + tb * (s + s1) + nb * d1, 0);
          const hs = -(d1 - d0), hd = s1 - s0, h = dirW(ta * hs + na * hd, tb * hs + nb * hd);
          Rg.quad([p0[0], Y(y0), p0[2]], [p1[0], Y(y0), p1[2]], [p1[0], Y(TH), p1[2]], [p0[0], Y(TH), p0[2]], [0, 0], [1, 0], [1, 1], [0, 1], [h[0], 0, h[1]], kk);
        }
      }
    }
    root.add(Tg.build(new THREE.MeshStandardMaterial({ map: facadeTex(), roughness: 0.8 }), shadow));
    // the corner piers, a touch proud of the ribs
    for (const [a, b, sa, sb] of [[TA0, TB0, -1, -1], [TA1, TB0, 1, -1], [TA1, TB1, 1, 1], [TA0, TB1, -1, 1]]) box(Rg, a - 0.6 + sa * 0.05, a + 0.6 + sa * 0.05, b - 0.6 + sb * 0.05, b + 0.6 + sb * 0.05, y0, TH, col('#e8e7e0'));
    // the cornice and the roof deck
    box(Rg, TA0 - 0.85, TA1 + 0.85, TB0 - 0.85, TB1 + 0.85, TH, TH + 0.9, col('#e4e2da'));
    quad(Pt, TA0 - 0.3, TA1 + 0.3, TB0 - 0.3, TB1 + 0.3, TH + 0.92, col('#9a978f'));
    root.add(Rg.build(paint, shadow));
  }

  // ---------- the roof: penthouses, the drum, the crown
  const RT = TH + 0.92;
  {
    // the mechanical penthouse at the east end (white, a dark louver band) and a small one at the west
    box(Pt, 71, 81, 11, 28.5, RT, RT + 4.2, col('#dcdad2')); box(Pt, 70.9, 81.1, 12.5, 27, RT + 1.4, RT + 3.2, col('#4a4e52'));
    box(Pt, 31, 37.5, 12, 20, RT, RT + 3, col('#cac7bf'));
    box(Pt, 74, 78, 8, 10.5, RT, RT + 1.6, col('#8a8c8e'));
    const [dx, dz] = L(DA, DB), Dg = new G(), Gg = new G();
    const ring = (g: G, r0: number, r1: number, y0: number, y1: number, k: THREE.Color, u = 1) => {
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2, am = (a0 + a1) / 2, slope = (r0 - r1) / Math.max(0.01, y1 - y0);
        g.quad([dx + Math.cos(a0) * r0, Y(y0), dz + Math.sin(a0) * r0], [dx + Math.cos(a1) * r0, Y(y0), dz + Math.sin(a1) * r0], [dx + Math.cos(a1) * r1, Y(y1), dz + Math.sin(a1) * r1], [dx + Math.cos(a0) * r1, Y(y1), dz + Math.sin(a0) * r1],
          [(i / seg) * u, 0], [((i + 1) / seg) * u, 0], [((i + 1) / seg) * u, 1], [(i / seg) * u, 1], [Math.cos(am), slope, Math.sin(am)], k);
      }
    };
    const flat = (g: G, r0: number, r1: number, y: number, up: boolean, k: THREE.Color) => {
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
        g.quad([dx + Math.cos(a0) * r0, Y(y), dz + Math.sin(a0) * r0], [dx + Math.cos(a1) * r0, Y(y), dz + Math.sin(a1) * r0], [dx + Math.cos(a1) * r1, Y(y), dz + Math.sin(a1) * r1], [dx + Math.cos(a0) * r1, Y(y), dz + Math.sin(a0) * r1], [0, 0], [1, 0], [1, 1], [0, 1], [0, up ? 1 : -1, 0], k);
      }
    };
    const white = col('#e8e6de'), lid = col('#d4d2ca');
    ring(Dg, 10.4, 10.4, RT, RT + 3.4, white); // the base
    flat(Dg, 10.4, 11.9, RT + 3.4, false, white); // the saucer's underside
    ring(Gg, 11.9, 12.5, RT + 3.4, RT + 7.0, white, 4); // the glass ring, leaning out
    flat(Dg, 12.5, 13.0, RT + 7.0, false, white);
    ring(Dg, 13.0, 13.0, RT + 7.0, RT + 8.0, white); // the lip
    ring(Dg, 13.0, 7.5, RT + 8.0, RT + 9.0, lid); // the low cone
    flat(Dg, 0, 7.5, RT + 9.0, true, lid);
    ring(Dg, 6.6, 6.6, RT + 9.0, RT + 9.6, white); // the collar under the crown
    root.add(Dg.build(paint, shadow), Gg.build(new THREE.MeshStandardMaterial({ map: drumTex(), roughness: 0.35, metalness: 0.3 }), shadow));
    // the crown: two tiers of blue panels, a white band between, a white cap; aligned with the tower
    const Cg = new G();
    const tier = (half: number, y0: number, y1: number) => {
      const c: P2[] = [[DA - half, DB - half], [DA + half, DB - half], [DA + half, DB + half], [DA - half, DB + half]], ns: P2[] = [dirW(0, -1), dirW(1, 0), dirW(0, 1), dirW(-1, 0)];
      for (let e = 0; e < 4; e++) Cg.wall(L(...c[e]), L(...c[(e + 1) % 4]), Y(y0), Y(y1), ns[e], 0, 1, 0, 1);
    };
    tier(5.6, RT + 9.6, RT + 13.2); tier(5.0, RT + 13.5, RT + 17.0);
    root.add(Cg.build(new THREE.MeshStandardMaterial({ map: crownTex(), roughness: 0.35, metalness: 0.35 }), shadow));
    box(Pt, DA - 5.65, DA + 5.65, DB - 5.65, DB + 5.65, RT + 13.2, RT + 13.5, col('#dcdcd8'));
    box(Pt, DA - 5.05, DA + 5.05, DB - 5.05, DB + 5.05, RT + 17.0, RT + 17.3, col('#dcdcd8'));
    // the masts on top (a long one and three short), a cross arm
    for (const [a, b, h] of [[-3.4, -3.4, 7], [3.4, -3.4, 4], [3.4, 3.4, 4.5], [-3.4, 3.4, 3.5]] as [number, number, number][]) { const [x, z] = L(DA + a, DB + b); Mt.cyl(x, Y(RT + 17.3), z, 0.13, 0.06, h, 5, col('#9a9c9e')); }
    { const [x, z] = L(DA - 3.4, DB - 3.4), d = dirW(1, 0); Mt.quad([x - d[0] * 1.2, Y(RT + 22.5), z - d[1] * 1.2], [x + d[0] * 1.2, Y(RT + 22.5), z + d[1] * 1.2], [x + d[0] * 1.2, Y(RT + 22.65), z + d[1] * 1.2], [x - d[0] * 1.2, Y(RT + 22.65), z - d[1] * 1.2], [0, 0], [1, 0], [1, 1], [0, 1], [dirW(0, -1)[0], 0, dirW(0, -1)[1]], col('#9a9c9e')); }
  }
  root.add(Pt.build(paint, shadow), Mt.build(metal, false));

  // solid: the garage's outline with its round corner (the map's rectangle stood out past the curve), the tower
  const solid: number[] = [];
  for (const [a, b] of [[0, 0], [PA, 0], [PA, PB - RC], [PA - RC * 0.29, PB - RC * 0.29], [PA - RC, PB], [0, PB]] as P2[]) solid.push(...L(a, b));
  C.addPoly(solid, PH);
  // the tower up to its roof deck, and what stands on the deck (Jack, 6 Dec 2026: walk around up there): the
  // penthouses, the saucer drum (its low cone is the roof you stand on), the blue crown (its white cap)
  const rect = (a0: number, a1: number, b0: number, b1: number) => [L(a0, b0), L(a1, b0), L(a1, b1), L(a0, b1)].flat();
  C.addPoly(rect(TA0, TA1, TB0, TB1), RT);
  C.addPoly(rect(71, 81, 11, 28.5), RT + 4.2); C.addPoly(rect(31, 37.5, 12, 20), RT + 3);
  C.addPoly(Array.from({ length: 16 }, (_, i) => L(DA + Math.cos(i / 16 * Math.PI * 2) * 12.8, DB + Math.sin(i / 16 * Math.PI * 2) * 12.8)).flat(), RT + 8.3);
  C.addPoly(rect(DA - 5.65, DA + 5.65, DB - 5.65, DB + 5.65), RT + 17.3);
  root.updateMatrixWorld(true);
  // at night nothing in it is lit: the white goes dim with the dark instead of glowing in the moonlight, so it stands
  // as a dark mass among the lit towers
  const mats = new Set<THREE.MeshStandardMaterial>();
  root.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) mats.add(m as THREE.MeshStandardMaterial); });
  let last = -1;
  const setNight = (n: number) => { if (Math.abs(n - last) < 0.01) return; last = n; for (const m of mats) m.color.setScalar(1 - 0.62 * n); };
  return { root, skip, ground: g0, setNight };
}
