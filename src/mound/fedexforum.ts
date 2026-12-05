// The arena block between B.B. King, Lt. George W. Lee, 4th (Ida B. Wells on the map) and Linden (now Dr. Martin Luther
// King Jr. Ave), from Jack's street and aerial shots (30 Nov 2026). Modeled and painted in our own style; no photo pixels.
//
//  the arena: a rounded drum in maroon brick panels with stone bands, a ring of gray louvers under the roof edge, the
//    low white dome with the name painted across it, the big silver letters on the drum, the red brick stair tower on
//    the Linden side and the tan tower at the plaza corner
//  the main entrance: the glass box facing B.B. King with the silver letters on top, the canopy over the doors, the team
//    store and the purple box office canopy
//  the plaza at the B.B. King / Lee corner: paving, gray ball bollards, flagpoles, brick planters with trees
//  the four-story brick museum building on B.B. King with the billboard on its roof
//  the parking garage curving along Linden, with the arena's name on its screen
//
// The arena and the team get game names (FORUM_NAMES); the street names stay real.
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import { inLanes } from './lanes';
import { G, col, canvas, tex, frame, W, Wd, signedArea, type Fr, type P2 } from './orangemound';
import { brickCanvas, textTex } from './ballpark';
import { gridTex } from './sterick';
import { makeTreeKit } from './trees';

export const FORUM_NAMES = { arena: 'FASTEX FORUM', short: 'FASTEX', team: 'GROWLERS', den: 'GROWLERS DEN', museum: "ROLL 'N SOUL MUSEUM" };

// the ballpark's local frame: a east along Union, b north along B.B. King
const ORIGIN: P2 = [-4528, -1410];
const ANG = 0.31128;
const F0: Fr = frame(ORIGIN[0], ORIGIN[1], Math.sin(ANG), -Math.cos(ANG));
const L = (a: number, b: number) => W(F0, a, b);
const dirW = (da: number, db: number): P2 => Wd(F0, da, db);
const V = (a: number, b: number, y: number) => { const [x, z] = L(a, b); return [x, y, z]; };
const loc = (x: number, z: number): P2 => { const dx = x - F0.ox, dz = z - F0.oz; return [dx * F0.ux + dz * F0.uz, dx * F0.nx + dz * F0.nz]; };
// a frame at a local point facing local direction (na, nb)
const LF = (a: number, b: number, na: number, nb: number): Fr => { const [x, z] = L(a, b), d = dirW(na, nb), l = Math.hypot(d[0], d[1]); return frame(x, z, d[0] / l, d[1] / l); };

// the drum: a superellipse fitted inside the map outline, turned a little with the building
const CA = 70, CB = -495, RA = 84, RB = 56, EXP = 2.6, TH = -0.06, CT = Math.cos(TH), ST = Math.sin(TH);
const dl = (x: number, y: number): P2 => [CA + x * CT - y * ST, CB + x * ST + y * CT];
const SEG = 112;
const se = (i: number, s: number): P2 => { const t = (i / SEG) * Math.PI * 2, c = Math.cos(t), n = Math.sin(t); return dl(s * RA * Math.sign(c) * Math.abs(c) ** (2 / EXP), s * RB * Math.sign(n) * Math.abs(n) ** (2 / EXP)); };

const NAMES = ['FedExForum', 'FedEx Forum Parking Garage', "Memphis Rock 'N Soul Museum"];
const has = (D: RealData) => D.buildings.some((b) => b.n === 'FedExForum');
export const forumIds = (D: RealData) => new Set(NAMES.map((n) => D.buildings.findIndex((b) => b.n === n)).filter((i) => i >= 0));

function textCut(t: string, color: string, font: string, w: number, h: number, stroke?: string) {
  const [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  for (const ctx of [g, lg]) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font;
    if (stroke && ctx === g) { ctx.strokeStyle = stroke; ctx.lineWidth = h / 14; ctx.strokeText(t, w / 2, h / 2, w * 0.96); }
    ctx.fillStyle = color; ctx.fillText(t, w / 2, h / 2, w * 0.96);
  }
  return { map: tex(c), lit: tex(l) };
}

export interface Forum { root: THREE.Group; skip: Set<number>; setNight(n: number): void }

export function buildForum(D: RealData, C: Colliders, lowSpec: boolean): Forum {
  const root = new THREE.Group(); root.name = 'forum';
  if (!has(D)) return { root, skip: new Set(), setNight() {} };
  const skip = forumIds(D), night: [THREE.MeshStandardMaterial, number][] = [], shadow = !lowSpec;
  const lit = (o: THREE.MeshStandardMaterialParameters, glow = 0.85) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0, ...o }); night.push([m, glow]); return m; };
  const Pt = new G(), Mt = new G();
  const sign = (t: { map: THREE.Texture; lit: THREE.Texture }, a: number, b: number, y: number, w: number, h: number, na: number, nb: number, glow = 0.8, o: THREE.MeshStandardMaterialParameters = {}) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit({ map: t.map, emissiveMap: t.lit, ...o }, glow));
    const [x, z] = L(a, b), d = dirW(na, nb); m.position.set(x, y, z); m.rotation.y = Math.atan2(d[0], d[1]); root.add(m); return m;
  };
  const cut = { transparent: true, alphaTest: 0.35, metalness: 0.7, roughness: 0.35 };
  // a map outline pushed up, walls facing out
  const extrude = (g: G, p: number[], y0: number, y1: number, uS: number, vS: number) => {
    const n = p.length / 2, ccw = signedArea(p) > 0;
    for (let e = 0; e < n; e++) {
      const ax = p[e * 2], az = p[e * 2 + 1], ex = p[((e + 1) % n) * 2], ez = p[((e + 1) % n) * 2 + 1], len = Math.hypot(ex - ax, ez - az); if (len < 0.05) continue;
      let nx = (ez - az) / len, nz = -(ex - ax) / len; if (!ccw) { nx = -nx; nz = -nz; }
      g.wall([ax, az], [ex, ez], y0, y1, [nx, nz], 0, len / uS, y0 / vS, y1 / vS);
    }
  };
  const flat = (g: G, p: number[], y: number, k: THREE.Color) => {
    const pts: THREE.Vector2[] = []; for (let i = 0; i < p.length; i += 2) pts.push(new THREE.Vector2(p[i], p[i + 1]));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) g.tri([pts[a].x, y, pts[a].y], [pts[b].x, y, pts[b].y], [pts[c].x, y, pts[c].y], [0, 0], [1, 0], [0, 1], [0, 1, 0], k);
  };
  const bld = (n: string) => D.buildings[D.buildings.findIndex((b) => b.n === n)];

  // ---------- the drum: maroon brick panels, stone bands, a pier every bay, concrete at the foot
  const H1 = 24, H2 = 30.4, H3 = 31.6, DOME = 9.5;
  {
    const [bc, bg] = canvas(128, 384); brickCanvas(128, 384, '#7c2c25', bg, 0, 0, 10, 4);
    bg.fillStyle = 'rgba(40,10,8,0.35)'; bg.fillRect(0, 0, 14, 384); bg.fillRect(114, 0, 14, 384);
    bg.fillStyle = '#c9b892'; for (const y of [0, 124, 252]) bg.fillRect(0, y, 128, 6);
    bg.fillStyle = '#9c9890'; bg.fillRect(0, 344, 128, 40); bg.fillStyle = 'rgba(0,0,0,0.25)'; bg.fillRect(0, 344, 128, 3);
    const brickM = new THREE.MeshStandardMaterial({ map: tex(bc, true), roughness: 0.9 });
    const [lc, lg] = canvas(64, 64); lg.fillStyle = '#9a9ea4'; lg.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 8) { lg.fillStyle = '#5c6066'; lg.fillRect(0, y, 64, 3); lg.fillStyle = '#c2c6ca'; lg.fillRect(0, y + 3, 64, 1); }
    lg.fillStyle = '#6a6e74'; lg.fillRect(0, 0, 3, 64);
    const louM = new THREE.MeshStandardMaterial({ map: tex(lc, true), roughness: 0.6, metalness: 0.4 });
    const Bg = new G(), Lg = new G(), Wg = new G(), cen = L(CA, CB);
    let arc = 0;
    for (let i = 0; i < SEG; i++) {
      const p = L(...se(i, 1)), q = L(...se(i + 1, 1)), len = Math.hypot(q[0] - p[0], q[1] - p[1]), m: P2 = [(p[0] + q[0]) / 2 - cen[0], (p[1] + q[1]) / 2 - cen[1]];
      Bg.wall(p, q, 0, H1, m, arc / 8, (arc + len) / 8, 0, 1);
      const pl = L(...se(i, 0.985)), ql = L(...se(i + 1, 0.985));
      Lg.wall(pl, ql, H1, H2, m, arc / 4, (arc + len) / 4, 0, (H2 - H1) / 2);
      const pf = L(...se(i, 1.012)), qf = L(...se(i + 1, 1.012));
      Wg.wall(pf, qf, H2 - 0.1, H3, m, 0, 1, 0, 1, col('#eceae4'));
      // the ledge on the brick and the soffit under the roof edge
      Wg.quad([p[0], H1, p[1]], [q[0], H1, q[1]], [ql[0], H1, ql[1]], [pl[0], H1, pl[1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#c9c2b0'));
      Wg.quad([pf[0], H2 - 0.1, pf[1]], [qf[0], H2 - 0.1, qf[1]], [ql[0], H2 - 0.1, ql[1]], [pl[0], H2 - 0.1, pl[1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], col('#b8b6b0'));
      arc += len;
    }
    // the roof: low dome over the drum, white panels, the name painted across it (planar uvs over the drum's box)
    const [rc, rg] = canvas(1024, 704); rg.fillStyle = '#eeede8'; rg.fillRect(0, 0, 1024, 704);
    rg.strokeStyle = 'rgba(120,120,115,0.35)'; rg.lineWidth = 2;
    for (let k = 1; k < 9; k++) { rg.beginPath(); rg.ellipse(512, 352, (512 * k) / 9, (352 * k) / 9, 0, 0, Math.PI * 2); rg.stroke(); }
    for (let k = 0; k < 24; k++) { const t = (k / 24) * Math.PI * 2; rg.beginPath(); rg.moveTo(512 + Math.cos(t) * 60, 352 + Math.sin(t) * 42); rg.lineTo(512 + Math.cos(t) * 520, 352 + Math.sin(t) * 360); rg.stroke(); }
    rg.save(); rg.translate(512, 352);
    rg.font = '900 118px Arial, Helvetica, sans-serif'; rg.textAlign = 'center'; rg.textBaseline = 'middle';
    rg.fillStyle = '#3d2a7a'; rg.fillText(FORUM_NAMES.short, -40, -20, 640); rg.fillStyle = '#e8602a'; rg.font = '900 92px Arial, Helvetica, sans-serif'; rg.fillText('FORUM', 300, -14);
    rg.fillStyle = '#5b8ac8'; rg.font = '700 52px Arial, Helvetica, sans-serif'; rg.fillText(`HOME OF THE ${FORUM_NAMES.team}`, 0, 84, 760);
    rg.restore();
    const roofM = new THREE.MeshStandardMaterial({ map: tex(rc), roughness: 0.7 }), Rg = new G(), K = 10;
    const ruv = (s: number, i: number) => { const t = (i / SEG) * Math.PI * 2, c = Math.cos(t), n = Math.sin(t); return [0.5 + 0.5 * s * Math.sign(c) * Math.abs(c) ** (2 / EXP), 0.5 + 0.5 * s * Math.sign(n) * Math.abs(n) ** (2 / EXP)]; };
    const rh = (s: number) => H3 + DOME * (1 - s * s);
    for (let k = 0; k < K; k++) {
      const s0 = 1.012 * (1 - k / K), s1 = 1.012 * (1 - (k + 1) / K);
      for (let i = 0; i < SEG; i++) {
        const a0 = V(...se(i, s0), rh(s0)), a1 = V(...se(i + 1, s0), rh(s0));
        if (k === K - 1) { Rg.tri(a0, a1, V(CA, CB, rh(0)), ruv(s0 / 1.012, i), ruv(s0 / 1.012, i + 1), [0.5, 0.5], [0, 1, 0]); continue; }
        Rg.quad(a0, a1, V(...se(i + 1, s1), rh(s1)), V(...se(i, s1), rh(s1)), ruv(s0 / 1.012, i), ruv(s0 / 1.012, i + 1), ruv(s1 / 1.012, i + 1), ruv(s1 / 1.012, i), [0, 1, 0]);
      }
    }
    root.add(Bg.build(brickM, shadow), Lg.build(louM, shadow), Wg.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })), Rg.build(roofM, shadow));
    const pts: number[] = []; for (let i = 0; i < SEG; i += 4) pts.push(...L(...se(i, 1)));
    C.addPoly(pts, rh(0));
    // the big silver letters on the drum, over Lee Ave and over 4th
    const big = textCut(FORUM_NAMES.arena, '#dfe3e8', '900 150px Arial, Helvetica, sans-serif', 1536, 200, '#6a6e74');
    const nN = se(SEG / 4, 1.0), nE = se(0, 1.0);
    sign(big, nN[0], nN[1] + 0.8, 18.5, 42, 5.5, -ST, CT, 0.5, cut);
    sign(big, nE[0] + 0.8, nE[1], 18.5, 34, 4.5, CT, ST, 0.5, cut);
  }

  // ---------- the red brick stair tower on the Linden side, the tan tower at the plaza corner
  {
    const tw = gridTex({ base: '#86321f', brick: true, cols: 2, floors: 3, ww: 0.16, wh: 0.7, glass: '#3a4450' }), Tg = new G();
    const [ta, tb] = dl(4, -55), TF = LF(ta, tb, -ST, CT);
    Tg.box(TF, 0, 0, 0, 30, 33, 14, undefined, 1);
    // uvs from box are in meters: scale the material instead
    const tm = new THREE.MeshStandardMaterial({ map: tw.map, emissiveMap: tw.lit, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.9 }); tw.map.repeat.set(1 / 8, 1 / 12); tw.lit.repeat.set(1 / 8, 1 / 12); night.push([tm, 0.6]);
    root.add(Tg.build(tm, shadow));
    Pt.box(TF, 0, 0, 33, 30.6, 0.8, 14.6, col('#c9b892'));
    C.addPoly([...W(TF, -15, -7), ...W(TF, 15, -7), ...W(TF, 15, 7), ...W(TF, -15, 7)], 33);
    const GF = LF(-17, -452.5, 0, 1);
    Pt.box(GF, 0, 0, 0, 5, 36, 5, col('#c8a466')); Pt.box(GF, 0, 0, 36, 5.6, 1.2, 5.6, col('#d9b45a'));
    for (let y = 4; y < 34; y += 6) Pt.box(GF, 0, 0, y, 5.2, 0.35, 5.2, col('#b08a48'));
    C.addPoly([...W(GF, -2.5, -2.5), ...W(GF, 2.5, -2.5), ...W(GF, 2.5, 2.5), ...W(GF, -2.5, 2.5)], 36);
  }

  // ---------- the main entrance: the glass box on B.B. King, letters on top, the canopy, the store, the box office
  {
    const gb: P2[] = [[-31, -528], [6, -536.5], [10, -450.5], [-14.5, -457]], GH = 22;
    const [gc, gg] = canvas(128, 128), [glc, glg] = canvas(128, 128);
    const gr = gg.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#8fb2c8'); gr.addColorStop(1, '#3c5a70'); gg.fillStyle = gr; gg.fillRect(0, 0, 128, 128);
    gg.fillStyle = '#c8ccd0'; gg.fillRect(0, 0, 128, 4); gg.fillRect(0, 0, 4, 128); gg.fillRect(62, 0, 3, 128); gg.fillRect(0, 62, 128, 3);
    glg.fillStyle = '#000'; glg.fillRect(0, 0, 128, 128); glg.fillStyle = '#ffe2b0'; glg.fillRect(6, 6, 54, 54); glg.fillRect(67, 6, 55, 54); glg.fillStyle = '#ffd890'; glg.fillRect(6, 67, 54, 55); glg.fillRect(67, 67, 55, 55);
    const glassM = lit({ map: tex(gc, true), emissiveMap: tex(glc, true), roughness: 0.15, metalness: 0.5 }, 0.55);
    const Gg = new G(), mid: P2 = [-7, -493];
    for (let e = 0; e < 4; e++) {
      const p = gb[e], q = gb[(e + 1) % 4], len = Math.hypot(q[0] - p[0], q[1] - p[1]), m = dirW((p[0] + q[0]) / 2 - mid[0], (p[1] + q[1]) / 2 - mid[1]);
      Gg.wall(L(...p), L(...q), 0, GH, m, 0, len / 4, 0, GH / 4);
      Mt.wall(L(...p), L(...q), GH, GH + 2.2, m, 0, 1, 0, 1, col('#c4c8cc'));
    }
    root.add(Gg.build(glassM));
    flat(Mt, gb.flatMap((p) => L(...p)), GH + 2.2, col('#6a6c70'));
    C.addPoly(gb.flatMap((p) => L(...p)), GH + 2.2);
    // the west face: its outward normal, a frame along it
    const wp = gb[0], wq = gb[3], wl = Math.hypot(wq[0] - wp[0], wq[1] - wp[1]), wu: P2 = [(wq[0] - wp[0]) / wl, (wq[1] - wp[1]) / wl], wn: P2 = [-wu[1], wu[0]];
    const at = (s: number, o: number): P2 => [wp[0] + wu[0] * s + wn[0] * o, wp[1] + wu[1] * s + wn[1] * o];
    const WF = (s: number, o: number) => LF(...at(s, o), wn[0], wn[1]);
    const top = textCut(FORUM_NAMES.arena, '#e6e9ee', '900 150px Arial, Helvetica, sans-serif', 1536, 200, '#5a5e64');
    sign(top, ...at(wl / 2, 0.3), GH + 4.6, 44, 5.8, wn[0], wn[1], 0.6, cut);
    // the entrance canopy over the doors, on slim posts
    Mt.box(WF(wl * 0.52, 3), 0, 0, 5.2, 26, 0.5, 6, col('#d4d6d8'));
    for (const s of [-12, 0, 12]) { const [x, z] = L(...at(wl * 0.52 + s, 5.6)); Mt.cyl(x, 0, z, 0.16, 0.16, 5.2, 6, col('#8a8e92')); C.addCircle(x, z, 0.3); }
    // the team store at the north end: dark storefront, lit name over it
    Pt.box(WF(wl * 0.84, 0.15), 0, 0, 0, 12, 4.2, 0.3, col('#22262c'));
    sign(textTex([{ t: FORUM_NAMES.den, size: 64, color: '#7fb0e0', y: 48 }], 512, 96, '#14243e'), ...at(wl * 0.84, 0.5), 5.2, 12, 2.2, wn[0], wn[1], 1.0);
    // the purple box office canopy at the south end
    Pt.box(WF(wl * 0.16, 2.2), 0, 0, 3.4, 10, 0.6, 4.4, col('#4a2a7e'));
    sign(textTex([{ t: 'BOX OFFICE', size: 44, color: '#ffffff', y: 32 }], 384, 64, '#4a2a7e'), ...at(wl * 0.16, 4.45), 3.7, 7, 0.55, wn[0], wn[1], 1.0);
    Pt.box(WF(wl * 0.16, 0.15), 0, 0, 0, 9, 3.2, 0.3, col('#2a2c30'));
  }

  // ---------- the plaza: paving with brick bands, ball bollards, flagpoles, brick planters with trees
  {
    const plaza: P2[] = [[-73.5, -511.5], [-47.6, -514.7], [-31, -528], [-14.5, -457], [-12, -446], [-60, -450.5], [-74, -451]];
    const [pc, pg] = canvas(128, 128); pg.fillStyle = '#8e8a84'; pg.fillRect(0, 0, 128, 128);
    pg.strokeStyle = '#7a766f'; pg.lineWidth = 2; for (let x = 0; x <= 128; x += 32) { pg.beginPath(); pg.moveTo(x, 0); pg.lineTo(x, 128); pg.moveTo(0, x); pg.lineTo(128, x); pg.stroke(); }
    pg.fillStyle = '#7a4234'; pg.fillRect(0, 61, 128, 6);
    const Pv = new G(), pts = plaza.map((p) => new THREE.Vector2(...L(...p)));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) {
      const uvp = (v: THREE.Vector2) => { const [la, lb] = loc(v.x, v.y); return [la / 8, lb / 8]; };
      Pv.tri([pts[a].x, 0.09, pts[a].y], [pts[b].x, 0.09, pts[b].y], [pts[c].x, 0.09, pts[c].y], uvp(pts[a]), uvp(pts[b]), uvp(pts[c]), [0, 1, 0]);
    }
    root.add(Pv.build(new THREE.MeshStandardMaterial({ map: tex(pc, true), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })));
    // ball bollards along B.B. King and Lee Ave
    const balls: P2[] = [];
    for (let b = -508; b <= -455; b += 3.2) balls.push([-72.2, b]);
    for (let a = -68; a <= -18; a += 3.2) balls.push([a, -450.6 + ((a + 74) / 62) * 4.2]);
    // none out in Lee Ave's lanes, where the plaza's edge runs over the map's street
    for (let i = balls.length - 1; i >= 0; i--) { const [x, z] = L(...balls[i]); if (inLanes(D, x, z, -0.5)) balls.splice(i, 1); }
    const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.42, 10, 8), new THREE.MeshStandardMaterial({ color: '#8c8c88', roughness: 0.8 }), balls.length);
    const mx = new THREE.Matrix4();
    balls.forEach(([a, b], i) => { const [x, z] = L(a, b); mx.makeTranslation(x, 0.5, z); bm.setMatrixAt(i, mx); C.addCircle(x, z, 0.45); });
    bm.castShadow = shadow; root.add(bm);
    // flagpoles in a row by Lee Ave, the flags out east on the breeze
    const flagC = ['#14243e', '#5b8ac8', '#c9a646', '#14243e', '#5b8ac8'];
    for (let k = 0; k < 5; k++) {
      const a = -62 + k * 6, b = -455, [x, z] = L(a, b);
      Mt.cyl(x, 0, z, 0.12, 0.07, 13, 6, col('#d8dade')); Mt.cyl(x, 13, z, 0.16, 0.16, 0.25, 6, col('#c9a646'));
      const f = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5), new THREE.MeshStandardMaterial({ color: flagC[k], side: THREE.DoubleSide, roughness: 0.8 }));
      const [fx, fz] = L(a + 1.35, b), d = dirW(0, 1); f.position.set(fx, 12.1, fz); f.rotation.y = Math.atan2(d[0], d[1]); root.add(f);
      C.addCircle(x, z, 0.2);
    }
    // brick planters with a tree each, low enough to sit on
    const [kc, kg] = canvas(64, 64); brickCanvas(64, 64, '#8e3a2c', kg, 0, 0, 12, 5);
    const Kg = new G(), trees: { x: number; z: number; kind: 'oak' | 'magnolia'; scale: number; yaw: number; tint: number }[] = [];
    for (const [a, b] of [[-62, -470], [-62, -490], [-46, -478], [-46, -498], [-30, -470]] as P2[]) {
      const F = LF(a, b, 0, 1);
      Kg.box(F, 0, 0, 0, 7, 0.75, 3.4, undefined, 1); Pt.box(F, 0, 0, 0.75, 7.3, 0.1, 3.7, col('#b9b2a2')); Pt.box(F, 0, 0, 0.85, 6.4, 0.04, 2.8, col('#4a3a28'));
      const [x, z] = L(a, b), q = ((a * 7 + b * 13) % 10 + 10) % 10 / 10; trees.push({ x, z, kind: q < 0.6 ? 'oak' : 'magnolia', scale: 0.85 + q * 0.2, yaw: q * 40, tint: q });
      C.addPoly([...W(F, -3.5, -1.7), ...W(F, 3.5, -1.7), ...W(F, 3.5, 1.7), ...W(F, -3.5, 1.7)], 0.85);
    }
    root.add(Kg.build(new THREE.MeshStandardMaterial({ map: tex(kc, true), roughness: 0.9 }), shadow));
    // the same leafy trees as the rest of Downtown (trees.ts), growing out of the planters
    for (const me of makeTreeKit(lowSpec).bake(trees, shadow)) { me.position.y = 0.85; me.updateMatrix(); root.add(me); }
  }

  // ---------- the museum building on B.B. King: four floors of red brick, the billboard on the roof
  {
    const b = bld("Memphis Rock 'N Soul Museum");
    if (b) {
      const H = 17, t = gridTex({ base: '#8c3a2a', brick: true, cols: 2, floors: 1, ww: 0.42, wh: 0.6, glass: '#3e4c58', trim: '#c9b892' });
      const m = new THREE.MeshStandardMaterial({ map: t.map, emissiveMap: t.lit, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.9 }); night.push([m, 0.5]);
      const Eg = new G(); extrude(Eg, b.p, 0, H, 6, 4.25); root.add(Eg.build(m, shadow));
      extrude(Pt, b.p, H, H + 0.9, 1, 1); flat(Pt, b.p, H + 0.2, col('#5e5c58'));
      C.addPoly(b.p, H + 0.9);
      // the name band over the B.B. King doors and the billboard on the roof, facing the plaza and Beale
      sign(textTex([{ t: FORUM_NAMES.museum, size: 54, color: '#f2e6c8', y: 40 }], 768, 80, '#2a1a14'), -76.4, -540, 5.2, 16, 1.7, -CT, -ST, 0.9);
      const bF = LF(-64, -526, 0, 1);
      for (const s of [-5, 5]) Mt.box(bF, s, 0, H, 0.4, 4.5, 0.4, col('#3a3c40'));
      Mt.box(bF, 0, -0.2, H + 4.2, 14.4, 5.2, 0.3, col('#2a2c30'));
      sign(textTex([{ t: `${FORUM_NAMES.team} BASKETBALL`, size: 70, color: '#ffffff', y: 70 }, { t: 'TONIGHT AT THE FORUM', size: 46, color: '#c9a646', y: 150 }], 768, 256, '#14243e', '#5b8ac8'), -64, -525.8, H + 6.8, 14, 4.8, 0, 1, 0.9);
    }
  }

  // ---------- the parking garage along Linden: open decks between concrete bands, the name on its curved screen
  {
    const b = bld('FedEx Forum Parking Garage');
    if (b) {
      const H = 15.5, [gc, gg] = canvas(128, 96), [lc, lg] = canvas(128, 96);
      gg.fillStyle = '#b8b4aa'; gg.fillRect(0, 0, 128, 96); lg.fillStyle = '#000'; lg.fillRect(0, 0, 128, 96);
      gg.fillStyle = '#2c2e30'; gg.fillRect(0, 8, 128, 52); gg.fillStyle = '#a8a49a'; gg.fillRect(0, 8, 8, 52); gg.fillRect(60, 8, 8, 52);
      gg.fillStyle = 'rgba(0,0,0,0.2)'; gg.fillRect(0, 60, 128, 2);
      lg.fillStyle = '#806a48'; lg.fillRect(8, 30, 52, 30); lg.fillRect(68, 30, 60, 30);
      const m = new THREE.MeshStandardMaterial({ map: tex(gc, true), emissiveMap: tex(lc, true), emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.9 }); night.push([m, 0.7]);
      const Eg = new G(); extrude(Eg, b.p, 0, H, 8, 3.1); root.add(Eg.build(m, shadow));
      extrude(Pt, b.p, H, H + 1.1, 1, 1); flat(Pt, b.p, H + 0.05, col('#8e8c86'));
      C.addPoly(b.p, H + 1.1);
      // the screen on the Linden curve, the name across it
      const SF = LF(-9, -646.6, 0.05, -1);
      Pt.box(SF, 0, 0.3, 7.4, 28, 6.4, 0.5, col('#7a2a22'));
      sign(textCut(FORUM_NAMES.arena, '#eef0f2', '900 150px Arial, Helvetica, sans-serif', 1536, 200), -9, -647.4, 10.6, 26, 3.5, 0.05, -1, 0.9, cut);
    }
  }

  root.add(Pt.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), shadow), Mt.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.6 }), shadow));
  return { root, skip, setNight(n) { for (const [m, k] of night) m.emissiveIntensity = n * k; } };
}
