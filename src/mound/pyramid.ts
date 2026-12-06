// The Pyramid on the river at the north end of downtown, from Jack's aerial and street shots (30 Nov 2026). Modeled and
// painted in our own style; no photo pixels are used.
//
//  the glass: four steep faces of blue glass with a bright line at every band, the open steel lattice at the apex with
//    the lookout's ring under it and the glass deck hanging out over the south face
//  the logos on the south face, over the lodge (the store's oval with the bass, the duck over the heritage center's name)
//  the tan concrete podium round the foot, its dark arcade, and the big sloped buttresses at the four corners
//  the log lodge entrance on the south face: stone base, log porch posts, green gable roof, the big lodge window
//
// The Pyramid keeps its name; the store and the duck people get game names (PYRAMID_NAMES).
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import { G, col, canvas, tex, frame, W, Wd, type Fr, type P2 } from './orangemound';
import { brickCanvas, textTex } from './ballpark';

export const PYRAMID_NAMES = { store: 'BAIT PRO SHOPS', storeTop: 'BAIT PRO', storeBot: 'SHOPS', duck: 'DRAKES UNLIMITED', duckSub: 'WATERFOWLING HERITAGE CENTER', lodge: 'OUTDOOR LODGE' };

// the Pyramid's own frame from the map's footprint: centre of the square, b runs south (out of the south face), a runs
// along it (a > 0 is the west end of the south face); S is half a side, H the apex
const CX = -4726.45, CZ = -2871.9, NX = -0.3115, NZ = 0.9502, S = 69.8, H = 98;
const F: Fr = frame(CX, CZ, NX, NZ);
const L = (a: number, b: number) => W(F, a, b);
const V = (a: number, b: number, y: number) => { const [x, z] = L(a, b); return [x, y, z]; };
const dirW = (da: number, db: number): P2 => Wd(F, da, db);
const LF = (a: number, b: number, na: number, nb: number): Fr => { const [x, z] = L(a, b), d = dirW(na, nb), l = Math.hypot(d[0], d[1]); return frame(x, z, d[0] / l, d[1] / l); };

const has = (D: RealData) => D.buildings.some((b) => b.n === 'Memphis Pyramid');
// the Pyramid, plus the two unnamed boxes the map draws at its south entrance (the arcade band and the lodge)
export const pyramidIds = (D: RealData) => {
  const out = new Set<number>(); const i = D.buildings.findIndex((b) => b.n === 'Memphis Pyramid'); if (i < 0) return out; out.add(i);
  D.buildings.forEach((b, k) => {
    if (b.n) return; let a = 0, bb = 0; const n = b.p.length / 2;
    for (let j = 0; j < b.p.length; j += 2) { const dx = b.p[j] - CX, dz = b.p[j + 1] - CZ; a += dx * F.ux + dz * F.uz; bb += dx * NX + dz * NZ; }
    a /= n; bb /= n; if (Math.abs(a) < 35 && bb > 66 && bb < 105) out.add(k);
  });
  return out;
};

// one face's glass: uvs run (0,0) at the left foot, (1,0) at the right foot, (0.5,1) at the apex
function faceTex(logo: boolean) {
  const N = 1024, [c, g] = canvas(N, N), [l, lg] = canvas(N, N);
  const gr = g.createLinearGradient(0, 0, 0, N); gr.addColorStop(0, '#3a5a90'); gr.addColorStop(0.5, '#4a6aa6'); gr.addColorStop(1, '#2e4a7e'); g.fillStyle = gr; g.fillRect(0, 0, N, N);
  lg.fillStyle = '#000'; lg.fillRect(0, 0, N, N);
  // sky in the glass: a soft lighter sweep across
  const sh = g.createLinearGradient(0, N, N, 0); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.55, 'rgba(200,220,255,0.18)'); sh.addColorStop(0.7, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(0, 0, N, N);
  // the bands: a bright line every 4.3 m of height, faint mullions between
  const LAT = 0.84;
  for (let v = 0; v < LAT; v += 4.3 / H) { const y = (1 - v) * N; g.fillStyle = 'rgba(225,235,248,0.7)'; g.fillRect(0, y - 1, N, 2); }
  g.fillStyle = 'rgba(30,40,60,0.25)'; for (let x = 0; x < N; x += 16) g.fillRect(x, (1 - LAT) * N, 1, LAT * N);
  // the lookout's ring and the open lattice above it
  g.fillStyle = '#e8ecf0'; g.fillRect(0, (1 - LAT) * N - 8, N, 12);
  g.fillStyle = '#2a3446'; g.fillRect(0, 0, N, (1 - LAT) * N - 8);
  g.strokeStyle = '#b8c4d0'; g.lineWidth = 3;
  for (let y = (1 - LAT) * N - 8; y > 0; y -= 18) { g.beginPath(); g.moveTo(0, y); g.lineTo(N, y); g.stroke(); }
  for (let x = 0; x <= N; x += 22) { g.beginPath(); g.moveTo(x, (1 - LAT) * N); g.lineTo(N / 2 + (x - N / 2) * 0.02, 0); g.stroke(); }
  lg.fillStyle = '#ffe8c0'; lg.fillRect(0, 0, N, (1 - LAT) * N - 8); lg.fillStyle = '#000'; for (let y = (1 - LAT) * N - 8; y > 0; y -= 18) lg.fillRect(0, y - 2, N, 4);
  if (logo) {
    const gold = '#d8c8a0', dark = '#7a6a48';
    // the store's oval: a ring, the bass leaping across its left end, the name in three lines
    const ox = N / 2, oy = (1 - 0.6) * N;
    g.lineWidth = 9; g.strokeStyle = gold; g.beginPath(); g.ellipse(ox + 10, oy, 132, 64, -0.12, 0, Math.PI * 2); g.stroke();
    g.fillStyle = dark; g.beginPath(); g.ellipse(ox - 92, oy + 6, 58, 26, -0.35, 0, Math.PI * 2); g.fill();
    g.fillStyle = gold; g.beginPath(); g.ellipse(ox - 92, oy + 2, 52, 21, -0.35, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(ox - 140, oy + 22); g.lineTo(ox - 168, oy + 2); g.lineTo(ox - 160, oy + 38); g.fill();
    g.fillStyle = dark; g.beginPath(); g.arc(ox - 60, oy - 6, 4, 0, Math.PI * 2); g.fill();
    g.font = 'italic 900 50px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = gold;
    g.strokeStyle = dark; g.lineWidth = 3;
    for (const [t, dy] of [[PYRAMID_NAMES.storeTop, -26], [PYRAMID_NAMES.storeBot, 28]] as [string, number][]) { g.strokeText(t, ox + 30, oy + dy, 190); g.fillText(t, ox + 30, oy + dy, 190); }
    // the duck over the heritage center's name
    const dx = N / 2, dy = (1 - 0.36) * N;
    g.strokeStyle = gold; g.lineWidth = 7; g.beginPath(); g.arc(dx - 120, dy - 26, 30, Math.PI * 1.0, Math.PI * 2.1); g.stroke();
    g.beginPath(); g.moveTo(dx - 92, dy - 26); g.quadraticCurveTo(dx - 40, dy - 6, dx + 60, dy - 10); g.stroke();
    g.fillStyle = gold; g.beginPath(); g.moveTo(dx - 150, dy - 32); g.lineTo(dx - 176, dy - 22); g.lineTo(dx - 150, dy - 20); g.fill();
    g.font = '900 44px Georgia, "Times New Roman", serif'; g.fillText(PYRAMID_NAMES.duck, dx + 20, dy + 18, 400);
    g.font = '700 24px Georgia, "Times New Roman", serif'; g.fillText(PYRAMID_NAMES.duckSub, dx + 10, dy + 52, 420);
  }
  return { map: tex(c), lit: tex(l) };
}

export interface Pyramid { root: THREE.Group; skip: Set<number>; setNight(n: number): void }

export function buildPyramid(D: RealData, C: Colliders, lowSpec: boolean): Pyramid {
  const root = new THREE.Group(); root.name = 'pyramid';
  if (!has(D)) return { root, skip: new Set(), setNight() {} };
  const skip = pyramidIds(D), night: [THREE.MeshStandardMaterial, number][] = [], shadow = !lowSpec;
  const lit = (o: THREE.MeshStandardMaterialParameters, glow = 0.85) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0, ...o }); night.push([m, glow]); return m; };
  const Pt = new G(), Mt = new G();
  const sign = (t: { map: THREE.Texture; lit: THREE.Texture }, a: number, b: number, y: number, w: number, h: number, na: number, nb: number, glow = 0.8) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit({ map: t.map, emissiveMap: t.lit }, glow));
    const [x, z] = L(a, b), d = dirW(na, nb); m.position.set(x, y, z); m.rotation.y = Math.atan2(d[0], d[1]); root.add(m); return m;
  };

  // ---------- the glass: four faces to the apex; the logos face south (the lodge) and east (downtown)
  const corners: P2[] = [[-S, S], [S, S], [S, -S], [-S, -S]];
  {
    const plain = faceTex(false), logo = faceTex(true), apex = V(0, 0, H);
    const faces: [number, boolean][] = [[0, true], [1, false], [2, false], [3, false]]; // south, west, north, east: the logos only on the lodge side
    for (const [e, withLogo] of faces) {
      // walking each face left to right as you look at it from outside: the next corner, then this one
      const p = corners[(e + 1) % 4], q = corners[e], n = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], nw = dirW(n[0], n[1]), nl = Math.hypot(nw[0], nw[1]);
      const g = new G(); g.tri(V(...p, 0), V(...q, 0), apex, [0, 0], [1, 0], [0.5, 1], [nw[0] / nl, 0.8, nw[1] / nl]);
      const t = withLogo ? logo : plain;
      root.add(g.build(lit({ map: t.map, emissiveMap: t.lit, roughness: 0.18, metalness: 0.55 }, 0.7), shadow));
    }
    // the steel edges down the four hips
    for (const c of corners) { const g = V(...c, 0); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1, 5), new THREE.MeshStandardMaterial({ color: '#c8d0d8', metalness: 0.7, roughness: 0.3 })); const a = new THREE.Vector3(...g), b = new THREE.Vector3(...apex), mid = a.clone().add(b).multiplyScalar(0.5); m.position.copy(mid); m.scale.y = a.distanceTo(b); m.lookAt(b); m.rotateX(Math.PI / 2); root.add(m); }
    // the lookout's glass deck, hanging out over the south face under the lattice
    const y = H * 0.84 - 2, at = S * (1 - 0.84) + 1;
    const dF = LF(0, at, 0, 1);
    Mt.box(dF, 0, 4, y - 0.6, 18, 0.6, 9, col('#d8dde2'));
    const rail = new G(); rail.box(dF, 0, 4, y, 18, 1.2, 9, col('#a8c8e0'));
    root.add(rail.build(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.35, roughness: 0.1 })));
    C.addPoly(corners.flatMap((c) => L(c[0] * 0.92, c[1] * 0.92)), 40, false); // (its faces slope: no roof to stand on up there)
  }

  // ---------- the podium: tan concrete round the foot, the dark arcade, a buttress at each corner
  const OUT = 10, PH = 11;
  {
    const [pc, pg] = canvas(256, 128); pg.fillStyle = '#cbb698'; pg.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 300; i++) { pg.fillStyle = `rgba(80,60,40,${(Math.random() * 0.06).toFixed(3)})`; pg.fillRect(Math.random() * 256, Math.random() * 128, 4, 4); }
    pg.fillStyle = '#3a3630'; for (let x = 12; x < 256; x += 64) pg.fillRect(x, 70, 40, 58);
    pg.fillStyle = 'rgba(0,0,0,0.18)'; pg.fillRect(0, 66, 256, 4);
    const podM = new THREE.MeshStandardMaterial({ map: tex(pc, true), roughness: 0.95 }), Pd = new G();
    const R = S + OUT, out: P2[] = [[-R, R], [R, R], [R, -R], [-R, -R]], NS: P2[] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    for (let e = 0; e < 4; e++) {
      const p = out[e], q = out[(e + 1) % 4], n = dirW(...NS[e]);
      Pd.wall(L(...p), L(...q), 0, PH, n, 0, (2 * R) / 16, 0, 1);
    }
    root.add(Pd.build(podM, shadow));
    // the podium's top: a ring of flat roof between its edge and the glass
    const tk = col('#b8a688');
    for (let e = 0; e < 4; e++) {
      const p = out[e], q = out[(e + 1) % 4], pi = corners[e], qi = corners[(e + 1) % 4], f = PH * (S / H);
      const sc = (c: P2) => [c[0] * (1 - f / S), c[1] * (1 - f / S)] as P2; // where the glass meets the podium's top
      Pt.quad(V(...p, PH), V(...q, PH), V(...sc(qi), PH), V(...sc(pi), PH), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], tk);
    }
    Pt.wall(L(-R, R), L(R, R), PH, PH + 0.9, dirW(0, 1), 0, 1, 0, 1, tk);
    Pt.wall(L(R, R), L(R, -R), PH, PH + 0.9, dirW(1, 0), 0, 1, 0, 1, tk);
    Pt.wall(L(R, -R), L(-R, -R), PH, PH + 0.9, dirW(0, -1), 0, 1, 0, 1, tk);
    Pt.wall(L(-R, -R), L(-R, R), PH, PH + 0.9, dirW(-1, 0), 0, 1, 0, 1, tk);
    // the buttresses: a block on each corner, its top sloping down from the glass
    const bk = col('#c4ae8e');
    for (const [sa, sb] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const a0 = sa > 0 ? S - 12 : -R - 6, a1 = sa > 0 ? R + 6 : -S + 12, b0 = sb > 0 ? S - 12 : -R - 6, b1 = sb > 0 ? R + 6 : -S + 12;
      const cF = F; Pt.box(cF, (a0 + a1) / 2, (b0 + b1) / 2, 0, a1 - a0, PH + 2, b1 - b0, bk);
      Pt.hip(cF, a0, a1, b0, b1, PH + 2, 0.45, 4, 0.2, bk);
      C.addPoly([...L(a0, b0), ...L(a1, b0), ...L(a1, b1), ...L(a0, b1)], PH + 10);
    }
    C.addPoly(out.flatMap((c) => L(...c)), PH);
  }

  // ---------- the lodge entrance on the south face: stone base, log walls and porch posts, the green gable
  {
    const la = 2, lb = S + OUT, LW = 26, LD = 22, LH = 10;
    const lF = LF(la, lb + LD / 2, 0, 1);
    const [wc, wg] = canvas(128, 128); wg.fillStyle = '#7a5434'; wg.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 12) { wg.fillStyle = '#5a3c22'; wg.fillRect(0, y + 9, 128, 3); wg.fillStyle = 'rgba(255,220,170,0.15)'; wg.fillRect(0, y + 2, 128, 3); }
    const logM = new THREE.MeshStandardMaterial({ map: tex(wc, true), roughness: 0.9 }), Lg = new G();
    Lg.box(lF, 0, -2, 2, LW, LH - 2, LD - 4, undefined, 3);
    root.add(Lg.build(logM, shadow));
    const [sc2, sg] = canvas(64, 64); brickCanvas(64, 64, '#8a8478', sg, 0, 0, 16, 10);
    const stoneM = new THREE.MeshStandardMaterial({ map: tex(sc2, true), roughness: 1 }), Sg = new G();
    Sg.box(lF, 0, -2, 0, LW + 0.6, 2, LD - 3.4, undefined, 2);
    for (const x of [-LW / 2 + 1, -LW / 6, LW / 6, LW / 2 - 1]) Sg.box(lF, x, LD / 2 - 1, 0, 1.6, 1.6, 1.6, undefined, 2);
    root.add(Sg.build(stoneM, shadow));
    // log porch posts on the stone piers, the gable over all, green metal
    for (const x of [-LW / 2 + 1, -LW / 6, LW / 6, LW / 2 - 1]) { const [px, pz] = W(lF, x, LD / 2 - 1); Pt.cyl(px, 1.6, pz, 0.45, 0.4, LH - 1.6, 8, col('#8a6440')); C.addCircle(px, pz, 0.8); }
    const ends = Pt.gable(lF, -LW / 2, LW / 2, -LD / 2, LD / 2, LH, 6, 0.8, true, col('#2e5a3a'));
    const gk = col('#6a4a2c'); for (const en of ends) Pt.tri(en.v[0], en.v[1], en.v[2], [0, 0], [1, 0], [0.5, 1], en.n, gk);
    // the big lodge window in the front gable, lit at night, and the name over the porch
    const [gc, gg] = canvas(128, 64); gg.fillStyle = '#2a3440'; gg.beginPath(); gg.moveTo(4, 62); gg.lineTo(64, 4); gg.lineTo(124, 62); gg.fill();
    gg.strokeStyle = '#6a4a2c'; gg.lineWidth = 3; for (let x = 20; x < 128; x += 22) { gg.beginPath(); gg.moveTo(x, 62); gg.lineTo(x, 0); gg.stroke(); }
    const [glc, glg] = canvas(128, 64); glg.fillStyle = '#000'; glg.fillRect(0, 0, 128, 64); glg.fillStyle = '#ffd890'; glg.beginPath(); glg.moveTo(4, 62); glg.lineTo(64, 4); glg.lineTo(124, 62); glg.fill();
    const wn = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.6), lit({ map: tex(gc), emissiveMap: tex(glc), transparent: true, alphaTest: 0.3 }, 0.9));
    const [wx, wz] = W(lF, 0, LD / 2 + 0.05), dd = dirW(0, 1); wn.position.set(wx, LH + 2.4, wz); wn.rotation.y = Math.atan2(dd[0], dd[1]); root.add(wn);
    sign(textTex([{ t: PYRAMID_NAMES.lodge, size: 60, color: '#f0e4c8', y: 40, font: 'Georgia, serif' }], 512, 80, '#7a2a1e'), la, lb + LD + 0.9, LH - 0.6, 11, 1.7, 0, 1, 0.9);
    Pt.box(lF, 0, LD / 2 + 0.6, 0, LW - 2, 0.05, 4, col('#a8a49c'));
    C.addPoly([...W(lF, -LW / 2, -LD / 2), ...W(lF, LW / 2, -LD / 2), ...W(lF, LW / 2, LD / 2 - 2), ...W(lF, -LW / 2, LD / 2 - 2)], LH);
    // green lamp posts along the drive in front
    for (let k = -3; k <= 3; k++) { const [x, z] = L(la + k * 12, lb + LD + 9); Mt.cyl(x, 0, z, 0.14, 0.1, 7, 6, col('#2e5a3a')); const h = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.5), lit({ color: '#e8f0e0', emissive: '#fff0c8' }, 1.4)); h.position.set(x, 7.1, z); root.add(h); C.addCircle(x, z, 0.3); }
  }

  root.add(Pt.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), shadow), Mt.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.6 }), shadow));
  return { root, skip, setNight(n) { for (const [m, k] of night) m.emissiveIntensity = n * k; } };
}
