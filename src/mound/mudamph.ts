// Mud Island Amphitheater, on the harbor side of Mud Island River Park (Jack's photos, 5 Dec 2026). Modeled in our
// own style:
//
//  - a fan of tan concrete seating rising west from the stage, rows of tan seats split by aisles and a cross aisle,
//    grass berms down its two sides, a concourse along the top
//  - the octagonal sound and control tower at the top of the fan, its windows looking down at the stage
//  - the stage house down by the water: a round stage between two tan concrete pylons under a dark steel truss roof,
//    open at the back so the harbor and the downtown skyline show through
//  - two dark steel truss light towers either side of the stage with sign boards (MEMPHYS ads, not the real ones)
//  - the raised concrete wall along the harbor behind the stage, teal kiosks on the concourse
//
// The real spot (35.1479 N, 90.0588 W) is the middle of the fan; the stage stands back to the harbor bank. The map's
// small outlines under the seats are left out (listed in `skip`), and the seats are ground Mane can walk up.
import * as THREE from 'three';
import { G, col, canvas, tex, frame, W, type P2 } from './orangemound';
import { SKATE_GROUNDS } from './skate';
import type { Colliders } from './collide';
import type { RealData } from './real';
import type { Assets } from './assets';

// the stage's front, the way the audience looks (west), across (south)
const F: P2 = [-5296, -1978];
const AX: P2 = [-1, 0], PX: P2 = [0, 1];
const HALF = 1.08; // the fan's half angle (radians, about 62 degrees)
const R0 = 15, TREAD = 0.9, RISE = 0.26, ROWS = 46, R1 = R0 + ROWS * TREAD, TOP = 0.35 + ROWS * RISE, CONC = 4.5;
const at = (r: number, th: number): P2 => [F[0] + r * (Math.cos(th) * AX[0] + Math.sin(th) * PX[0]), F[1] + r * (Math.cos(th) * AX[1] + Math.sin(th) * PX[1])];
const rowY = (r: number) => (r < R0 ? 0 : r >= R1 ? TOP : 0.35 + Math.floor((r - R0) / TREAD) * RISE);

export interface MudAmph { root: THREE.Group; skip: Set<number>; spot: { x: number; z: number; yaw: number } }

export function buildMudAmph(D: RealData, C: Colliders, lowSpec: boolean, A: Assets | null): MudAmph {
  const root = new THREE.Group(); root.name = 'mud-island-amphitheater';
  const shadow = !lowSpec;
  // the map's little outlines inside the fan and under the tower
  const skip = new Set<number>();
  D.buildings.forEach((b, i) => {
    let x = 0, z = 0; const n = b.p.length / 2; for (let k = 0; k < b.p.length; k += 2) { x += b.p[k]; z += b.p[k + 1]; } x /= n; z /= n;
    const r = Math.hypot(x - F[0], z - F[1]); if (r > R1 + CONC + 8) return;
    const th = Math.atan2((x - F[0]) * PX[0] + (z - F[1]) * PX[1], (x - F[0]) * AX[0] + (z - F[1]) * AX[1]);
    if (Math.abs(th) < HALF + 0.5 || r < 26) skip.add(i);
  });

  // ---- the ground Mane walks: the rows, the concourse at the top, the berms down the sides, the stage
  const ground = (x: number, z: number) => {
    const dx = x - F[0], dz = z - F[1], a = dx * AX[0] + dz * AX[1], p = dx * PX[0] + dz * PX[1], r = Math.hypot(a, p), th = Math.atan2(p, a);
    let y = 0;
    if (Math.abs(th) <= HALF) { if (r >= R0 && r <= R1 + CONC) y = rowY(r); }
    else if (Math.abs(th) < HALF + 0.9 && r >= R0) { const top = rowY(Math.min(r, R1)), d = r * Math.sin(Math.abs(th) - HALF); y = Math.max(0, top - d * 0.55); }
    if (r > R1 + CONC) y = 0;
    // the stage: a round platform 1.2 m up
    if (a > -9.5 && Math.hypot(a, p) < 9.5 && a < 4) y = Math.max(y, 1.2);
    return y;
  };
  SKATE_GROUNDS.push({ x0: F[0] - R1 - CONC - 30, x1: F[0] + 30, z0: F[1] - R1 - 40, z1: F[1] + R1 + 40, at: ground });

  // ---- materials
  const grassImg = A?.surf.grass?.color ?? null;
  const grassMap = grassImg ? (() => { const t = new THREE.Texture(grassImg); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; })() : null;
  const M = {
    conc: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    seats: new THREE.MeshStandardMaterial({ map: seatTex(), vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }),
    steel: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.6 }),
    grass: new THREE.MeshStandardMaterial({ map: grassMap, color: grassMap ? '#a8d080' : '#5e8a3a', vertexColors: true, roughness: 1 }),
    glass: new THREE.MeshStandardMaterial({ color: '#2a3a44', emissive: '#ffd890', emissiveIntensity: 0.15, roughness: 0.2, metalness: 0.4 }),
    board1: new THREE.MeshStandardMaterial({ map: boardTex('MEMPHYS', 'WATER', '#0b4f9c'), roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.05 }),
    board2: new THREE.MeshStandardMaterial({ map: boardTex('MUD ISLAND', 'AMPHITHEATER', '#1d2a33'), roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.05 }),
  };
  const gs: Record<string, G> = {};
  const g = (k: keyof typeof M) => (gs[k] ??= new G());
  const TAN = col('#bfa57c'), TAN2 = col('#ad9268'), DARK = col('#2c2a28'), TEAL = col('#2e8f86'), WHITE = col('#ffffff');
  const up = (p: P2, y: number) => [p[0], y, p[1]];

  // ---- the seating fan
  {
    const segs = lowSpec ? 30 : 56, aisles = new Set([Math.round(segs * 0.18), Math.round(segs * 0.39), Math.round(segs * 0.61), Math.round(segs * 0.82)]);
    const cross = 21; // the cross aisle: no seats on this row
    for (let k = 0; k < segs; k++) {
      const t0 = -HALF + (2 * HALF * k) / segs, t1 = -HALF + (2 * HALF * (k + 1)) / segs, tm = (t0 + t1) / 2;
      const out: P2 = [Math.cos(tm) * AX[0] + Math.sin(tm) * PX[0], Math.cos(tm) * AX[1] + Math.sin(tm) * PX[1]];
      for (let row = 0; row < ROWS; row++) {
        const ra = R0 + row * TREAD, rb = ra + TREAD, y = 0.35 + row * RISE, yPrev = row ? y - RISE : 0;
        const a0 = at(ra, t0), a1 = at(ra, t1), b0 = at(rb, t0), b1 = at(rb, t1);
        // the riser, then the tread
        g('conc').quad(up(a0, yPrev), up(a1, yPrev), up(a1, y), up(a0, y), [0, 0], [1, 0], [1, 1], [0, 1], [-out[0], 0, -out[1]], TAN2);
        g('conc').quad(up(a0, y), up(a1, y), up(b1, y), up(b0, y), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], aisles.has(k) || row === cross ? col('#d8c8a8') : TAN);
        // a row of seats at the back of the tread (none in the aisles)
        if (!aisles.has(k) && row !== cross && row !== ROWS - 1) {
          const s0 = at(rb - 0.12, t0), s1 = at(rb - 0.12, t1), len = Math.hypot(s1[0] - s0[0], s1[1] - s0[1]);
          g('seats').quad(up(s0, y), up(s1, y), up(s1, y + 0.62), up(s0, y + 0.62), [0, 0], [len / 0.55, 0], [len / 0.55, 1], [0, 1], [-out[0], 0, -out[1]], WHITE);
        }
      }
      // the concourse along the top, and the back wall down to the ground
      const c0 = at(R1, t0), c1 = at(R1, t1), d0 = at(R1 + CONC, t0), d1 = at(R1 + CONC, t1);
      g('conc').quad(up(c0, TOP), up(c1, TOP), up(d1, TOP), up(d0, TOP), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#c9bc9f'));
      g('conc').quad(up(d0, 0), up(d1, 0), up(d1, TOP + 1.0), up(d0, TOP + 1.0), [0, 0], [1, 0], [1, 1], [0, 1], [out[0], 0, out[1]], TAN2);
      g('conc').quad(up(d0, TOP + 1.0), up(d1, TOP + 1.0), up(d1, TOP), up(d0, TOP), [0, 0], [1, 0], [1, 1], [0, 1], [-out[0], 0, -out[1]], TAN); // the parapet's inner face
      g('steel').quad(up(c0, TOP + 0.95), up(c1, TOP + 0.95), up(c1, TOP + 1.0), up(c0, TOP + 1.0), [0, 0], [1, 0], [1, 1], [0, 1], [-out[0], 0, -out[1]], col('#d8d8d4'));
      for (let q = 0; q < 2; q++) { const p = at(R1 + CONC, q ? t1 : t0); C.addCircle(p[0], p[1], 0.4); }
    }
    // the side walls and grass berms
    for (const sd of [-1, 1]) {
      const th = sd * HALF, n: P2 = [-Math.sin(th) * AX[0] + Math.cos(th) * PX[0], -Math.sin(th) * AX[1] + Math.cos(th) * PX[1]];
      const on: P2 = [n[0] * sd, n[1] * sd];
      for (let row = 0; row <= ROWS + 4; row++) {
        const ra = R0 + row * TREAD, rb = Math.min(R1 + CONC, ra + TREAD), y = row >= ROWS ? TOP : 0.35 + row * RISE;
        const p0 = at(ra, th), p1 = at(rb, th);
        g('conc').quad(up(p0, 0), up(p1, 0), up(p1, y), up(p0, y), [0, 0], [1, 0], [1, 1], [0, 1], [on[0], 0, on[1]], TAN2);
        // the berm, sloping away from the wall's top
        const w = y / 0.55, q0: P2 = [p0[0] + on[0] * w, p0[1] + on[1] * w], q1: P2 = [p1[0] + on[0] * w, p1[1] + on[1] * w];
        g('grass').quad(up(p0, y - 0.02), up(p1, y - 0.02), up(q1, 0.02), up(q0, 0.02), [p0[0] / 4, p0[1] / 4], [p1[0] / 4, p1[1] / 4], [q1[0] / 4, q1[1] / 4], [q0[0] / 4, q0[1] / 4], [on[0] * 0.55, 1, on[1] * 0.55], WHITE);
        if (rb >= R1 + CONC) break;
      }
    }
  }

  // ---- the octagonal control tower at the top of the fan
  {
    const c = at(R1 + CONC - 2.5, 0), r = 4.2, y0 = TOP, h = 7.5;
    const P = (k: number, rr: number): P2 => [c[0] + Math.cos((k * Math.PI) / 4 + Math.PI / 8) * rr, c[1] + Math.sin((k * Math.PI) / 4 + Math.PI / 8) * rr];
    for (let k = 0; k < 8; k++) {
      const a = P(k, r), b = P(k + 1, r), m: P2 = [(a[0] + b[0]) / 2 - c[0], (a[1] + b[1]) / 2 - c[1]];
      g('conc').quad(up(a, 0), up(b, 0), up(b, y0 + h * 0.62), up(a, y0 + h * 0.62), [0, 0], [1, 0], [1, 1], [0, 1], [m[0], 0, m[1]], TAN);
      // the window band, looking out over the seats on the front faces
      const front = m[0] * AX[0] + m[1] * AX[1] < 0.5;
      (front ? g('glass') : g('conc')).quad(up(a, y0 + h * 0.62), up(b, y0 + h * 0.62), up(b, y0 + h * 0.86), up(a, y0 + h * 0.86), [0, 0], [1, 0], [1, 1], [0, 1], [m[0], 0, m[1]], front ? WHITE : TAN);
      g('conc').quad(up(a, y0 + h * 0.86), up(b, y0 + h * 0.86), up(b, y0 + h), up(a, y0 + h), [0, 0], [1, 0], [1, 1], [0, 1], [m[0], 0, m[1]], TAN);
      g('conc').tri(up(c, y0 + h), up(a, y0 + h), up(b, y0 + h), [0, 0], [1, 0], [0, 1], [0, 1, 0], col('#b8ab90'));
    }
    const pts: number[] = []; for (let k = 0; k < 8; k++) pts.push(...P(k, r));
    C.addPoly(pts, y0 + h);
    // floodlights on the roof
    for (const sd of [-1, 1]) { const p = at(R1 + CONC - 5.6, sd * 0.06); g('steel').box(frame(p[0], p[1], AX[0], AX[1]), 0, 0, y0 + h, 0.5, 0.9, 0.5, DARK); }
  }

  // ---- the stage house: the round stage, the two pylons, the truss roof (open at the back)
  {
    const S = frame(F[0], F[1], -AX[0], -AX[1]); // a across the stage, b back toward the harbor
    // the round stage: a drum 1.2 m high, its front a half round toward the seats
    const segs = 24, R = 9.5;
    for (let k = 0; k < segs; k++) {
      const a0 = Math.PI / 2 + (Math.PI * k) / segs, a1 = Math.PI / 2 + (Math.PI * (k + 1)) / segs;
      const p0 = W(S, Math.sin(a0) * R, Math.cos(a0) * R), p1 = W(S, Math.sin(a1) * R, Math.cos(a1) * R);
      const mo: P2 = [(p0[0] + p1[0]) / 2 - F[0], (p0[1] + p1[1]) / 2 - F[1]];
      g('conc').quad(up(p0, 0), up(p1, 0), up(p1, 1.2), up(p0, 1.2), [0, 0], [1, 0], [1, 1], [0, 1], [mo[0], 0, mo[1]], DARK);
      g('conc').tri(up(F, 1.2), up(p0, 1.2), up(p1, 1.2), [0, 0], [1, 0], [0, 1], [0, 1, 0], col('#3a3c40'));
    }
    g('conc').box(S, 0, 2.5, 0, 19, 1.2, 5, col('#3a3c40'));
    // the pylons
    for (const sd of [-1, 1]) {
      g('conc').box(S, sd * 12.5, 2.0, 0, 6.0, 10.5, 9.0, TAN, 2);
      g('conc').box(S, sd * 12.5, 2.0, 10.5, 6.4, 0.4, 9.4, TAN2, 2);
      const c = W(S, sd * 12.5, 2.0), q = [W(S, sd * 12.5 - 3, -2.5), W(S, sd * 12.5 + 3, -2.5), W(S, sd * 12.5 + 3, 6.5), W(S, sd * 12.5 - 3, 6.5)].flat();
      C.addPoly(q, 10.5); void c;
    }
    // the roof: a dark steel box truss across both pylons, a deep fascia with X braces on the front, a flat deck
    const RY = 10.9, RD = 13, RW = 32;
    g('steel').box(S, 0, 1.0, RY + 2.0, RW, 0.3, RD, DARK, 1, true);
    for (const b of [-5.5, 7.5]) {
      g('steel').box(S, 0, b, RY, RW, 0.35, 0.35, DARK); g('steel').box(S, 0, b, RY + 2.0, RW, 0.35, 0.35, DARK);
      for (let k = 0; k < 8; k++) { // the X bracing, in flat bars
        const a0 = -RW / 2 + (RW * k) / 8, a1 = a0 + RW / 8;
        for (const [ya, yb] of [[RY, RY + 2.2], [RY + 2.2, RY]]) {
          const p0 = W(S, a0, b), p1 = W(S, a1, b), n = [S.nx, 0, S.nz];
          g('steel').quad([p0[0], ya, p0[1]], [p1[0], yb, p1[1]], [p1[0], yb + 0.18, p1[1]], [p0[0], ya + 0.18, p0[1]], [0, 0], [1, 0], [1, 1], [0, 1], b < 0 ? [-n[0], 0, -n[2]] : n, DARK);
        }
        g('steel').box(S, a0, b, RY, 0.3, 2.3, 0.3, DARK);
      }
    }
    for (const sd of [-1, 1]) g('steel').box(S, sd * (RW / 2), 1.0, RY, 0.4, 2.3, RD, DARK);
    // the hanging lighting pipes under the roof
    for (const b of [-3, 0.5, 4]) g('steel').box(S, 0, b, RY - 0.9, 20, 0.12, 0.12, col('#55585c'));
    // the raised concrete wall along the harbor behind the stage
    g('conc').box(S, 0, 10.5, 0, 70, 2.6, 1.4, TAN2, 2);
    g('conc').box(S, 0, 10.5, 2.6, 70.4, 0.25, 1.8, TAN, 2);
    const wq = [W(S, -35, 9.8), W(S, 35, 9.8), W(S, 35, 11.2), W(S, -35, 11.2)].flat(); C.addPoly(wq, 2.85);
    // the light towers, either side of the stage, with their sign boards facing the seats
    for (const sd of [-1, 1]) {
      const tp = at(R0 + 4, sd * (HALF + 0.12)), T = frame(tp[0], tp[1], AX[0], AX[1]), H = 17;
      for (const [a, b] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) g('steel').box(T, a, b, 0, 0.22, H, 0.22, DARK);
      for (let y = 1.5; y < H; y += 2.2) { g('steel').box(T, 0, -0.8, y, 1.8, 0.14, 0.14, DARK); g('steel').box(T, 0, 0.8, y, 1.8, 0.14, 0.14, DARK); g('steel').box(T, -0.8, 0, y, 0.14, 0.14, 1.8, DARK); g('steel').box(T, 0.8, 0, y, 0.14, 0.14, 1.8, DARK); }
      // the head: a crossbar frame and lamp boxes
      g('steel').box(T, 0, 0, H, 5.0, 0.3, 1.2, DARK); g('steel').box(T, 0, 0, H + 1.6, 5.0, 0.3, 1.2, DARK);
      for (const a of [-2.3, 2.3]) g('steel').box(T, a, 0, H, 0.3, 1.9, 1.2, DARK);
      for (let k = 0; k < 4; k++) g('steel').box(T, -1.5 + k, 0.7, H + 0.4, 0.7, 0.7, 0.4, col('#8a8c90'));
      C.addCircle(tp[0], tp[1], 1.3);
      // the board: on the tower's face toward the seats, a few meters up
      const bp = W(T, 0, 0.95), bw = 3.2, bh = 5.4, y0 = 4.5;
      const ux = T.ux, uz = T.uz;
      const k = sd < 0 ? 'board1' : 'board2';
      g(k).quad([bp[0] - ux * bw / 2, y0, bp[1] - uz * bw / 2], [bp[0] + ux * bw / 2, y0, bp[1] + uz * bw / 2], [bp[0] + ux * bw / 2, y0 + bh, bp[1] + uz * bw / 2], [bp[0] - ux * bw / 2, y0 + bh, bp[1] - uz * bw / 2], [1, 0], [0, 0], [0, 1], [1, 1], [T.nx, 0, T.nz]);
    }
  }

  // ---- the teal kiosks at the ends of the concourse
  for (const sd of [-1, 1]) {
    const p = at(R1 + CONC + 4, sd * (HALF - 0.08)), K = frame(p[0], p[1], AX[0], AX[1]);
    g('conc').box(K, 0, 0, 0, 3.2, 2.6, 2.6, col('#e6e1d4'));
    g('steel').box(K, 0, 0, 2.6, 3.8, 0.35, 3.2, TEAL);
    g('steel').box(K, 0, -1.31, 1.0, 2.4, 1.0, 0.04, col('#1d1f22'));
    C.addPoly([W(K, -1.6, -1.3), W(K, 1.6, -1.3), W(K, 1.6, 1.3), W(K, -1.6, 1.3)].flat(), 2.6);
  }

  for (const [k, gg] of Object.entries(gs)) {
    const me = gg.build(M[k as keyof typeof M], shadow && k !== 'grass' && k !== 'glass');
    root.add(me);
  }
  const sp = at(R1 - 4, 0);
  return { root, skip, spot: { x: sp[0], z: sp[1], yaw: Math.atan2(-AX[0], -AX[1]) } };
}

// rows of tan molded seats: a seat back every 0.55 m with a dark gap and a shadow under the lip
function seatTex() {
  const [c, g] = canvas(64, 64);
  g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, 64, 64);
  g.fillStyle = '#2a241c'; g.fillRect(0, 40, 64, 24);
  const gr = g.createLinearGradient(0, 0, 0, 44); gr.addColorStop(0, '#e2cfa8'); gr.addColorStop(1, '#b99c70');
  g.fillStyle = gr; g.beginPath(); g.moveTo(4, 44); g.lineTo(4, 10); g.quadraticCurveTo(32, 0, 60, 10); g.lineTo(60, 44); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(8, 12, 48, 3);
  const t = tex(c, true); return t;
}
// a sign board for the light towers
function boardTex(a: string, b: string, bg: string) {
  const [c, g] = canvas(256, 432);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 432);
  g.fillStyle = bg; g.fillRect(8, 8, 240, 416);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 44px Arial, Helvetica, sans-serif'; g.fillText(a, 128, 150, 224);
  g.font = 'bold 30px Arial, Helvetica, sans-serif'; g.fillText(b, 128, 205, 224);
  g.fillStyle = '#7fd0ff'; g.beginPath(); g.moveTo(128, 260); g.quadraticCurveTo(160, 310, 128, 340); g.quadraticCurveTo(96, 310, 128, 260); g.fill();
  g.fillStyle = '#ffffff'; g.font = 'bold 20px Arial, Helvetica, sans-serif'; g.fillText(a === 'MEMPHYS' ? 'STAY HYDRATED, MEMPHIS' : 'LIVE ON THE HARBOR', 128, 380, 224);
  return tex(c);
}
