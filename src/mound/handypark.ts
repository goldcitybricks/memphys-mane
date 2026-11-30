// Handy Park, on Beale between B.B. King and Rufus Thomas, up to Peabody Place, from Jack's aerial and street shots
// (30 Nov 2026). Modeled and painted in our own style; no photo pixels are used.
//
//  the concert stage at the Peabody Place end: a red brick back, the stage deck, brick piers carrying the black steel
//    truss canopy under a red metal roof, lights under it
//  the raised lawn in front of it with the steps down to W. C. Handy's statue, the paved plaza with its diamond pattern
//    running down to Beale between young trees in planters and black lamp posts, the iron fence on the Rufus Thomas
//    side, the two tall concrete pylons at the Beale entrance (HANDY and PARK) and the red PAVILION letters on the
//    brick arcade at the Rufus Thomas corner
//
// W. C. Handy and the park are civic, so they keep their real names.
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import { G, col, canvas, tex, frame, W, rng, type Fr, type P2 } from './orangemound';
import { brickCanvas } from './ballpark';
import { makeTreeKit } from './trees';

// the ballpark's local frame (a east along Union, b north along B.B. King), and inside it the park's own frame:
// x runs east along Beale, y runs north from the Beale sidewalk toward Peabody Place (the park is about 62 x 72 m)
const ORIGIN: P2 = [-4528, -1410];
const ANG = 0.31128;
const F0: Fr = frame(ORIGIN[0], ORIGIN[1], Math.sin(ANG), -Math.cos(ANG));
const T = 0.20491, CT = Math.cos(T), ST = Math.sin(T), O: P2 = [-38.8, -382.5];
const P = (x: number, y: number): P2 => W(F0, O[0] + x * CT - y * ST, O[1] + x * ST + y * CT);
const V = (x: number, y: number, h: number) => { const [wx, wz] = P(x, y); return [wx, h, wz]; };
const D2 = (dx: number, dy: number): P2 => { const a = P(dx, dy), o = P(0, 0); return [a[0] - o[0], a[1] - o[1]]; };
const PF = (x: number, y: number): Fr => { const [wx, wz] = P(x, y), n = D2(0, 1); return frame(wx, wz, n[0], n[1]); };

const has = (D: RealData) => D.buildings.some((b) => b.n === 'Handy Park Stage');
export const handyParkIds = (D: RealData) => { const i = D.buildings.findIndex((b) => b.n === 'Handy Park Stage'); return new Set(i >= 0 ? [i] : []); };

function textCut(t: string, vertical: boolean, color: string, font: string, w: number, h: number) {
  const [c, g] = canvas(w, h), [l, lg] = canvas(w, h);
  lg.fillStyle = '#000'; lg.fillRect(0, 0, w, h);
  for (const ctx of [g, lg]) {
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font;
    if (vertical) [...t].forEach((ch, i) => ctx.fillText(ch, w / 2, (h / t.length) * (i + 0.5))); else ctx.fillText(t, w / 2, h / 2, w * 0.96);
  }
  return { map: tex(c), lit: tex(l) };
}

// floors: raised ground Mane stands on (the lawn, the steps up to it, the stage deck), x,z outline and height
export interface Floor { p: number[]; h: number }
export interface HandyPark { root: THREE.Group; skip: Set<number>; floors: Floor[]; setNight(n: number): void }

export function buildHandyPark(D: RealData, C: Colliders, lowSpec: boolean): HandyPark {
  const root = new THREE.Group(); root.name = 'handy-park';
  if (!has(D)) return { root, skip: new Set(), floors: [], setNight() {} };
  const floors: Floor[] = [], fl = (x0: number, x1: number, y0: number, y1: number, h: number) => floors.push({ p: [...P(x0, y0), ...P(x1, y0), ...P(x1, y1), ...P(x0, y1)], h });
  const skip = handyParkIds(D), night: [THREE.MeshStandardMaterial, number][] = [], shadow = !lowSpec, r = rng(77);
  const lit = (o: THREE.MeshStandardMaterialParameters, glow = 0.85) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0, ...o }); night.push([m, glow]); return m; };
  const flatM = (f: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f, ...o });
  const Pt = new G(), Mt = new G();
  const NS: P2[] = [D2(0, -1), D2(1, 0), D2(0, 1), D2(-1, 0)].map(([x, z]) => { const l = Math.hypot(x, z); return [x / l, z / l] as P2; });
  const walls = (g: G, x0: number, x1: number, y0: number, y1: number, h0: number, h1: number, uS: number, vS: number, k?: THREE.Color, faces = [true, true, true, true]) => {
    const c = [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], ls = [x1 - x0, y1 - y0, x1 - x0, y1 - y0];
    for (let e = 0; e < 4; e++) if (faces[e]) g.wall(c[e], c[(e + 1) % 4], h0, h1, NS[e], 0, ls[e] / uS, h0 / vS, h1 / vS, k);
  };
  const quad = (g: G, x0: number, x1: number, y0: number, y1: number, h: number, k?: THREE.Color, uS = 1) => g.quad(V(x0, y0, h), V(x1, y0, h), V(x1, y1, h), V(x0, y1, h), [x0 / uS, y0 / uS], [x1 / uS, y0 / uS], [x1 / uS, y1 / uS], [x0 / uS, y1 / uS], [0, 1, 0], k);
  const sign = (t: { map: THREE.Texture; lit: THREE.Texture }, x: number, y: number, h: number, w: number, hh: number, nx: number, ny: number, glow = 0.9) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), lit({ map: t.map, emissiveMap: t.lit, transparent: true, alphaTest: 0.3 }, glow));
    const [wx, wz] = P(x, y), d = D2(nx, ny); m.position.set(wx, h, wz); m.rotation.y = Math.atan2(d[0], d[1]); root.add(m);
  };

  // ---------- the ground: light paving over the park, the dark plaza with its diamonds, the raised lawn
  {
    const pave = new G(); const poly: P2[] = [[-24.1, 75.4], [-29.7, 70.4], [-31.6, 1.9], [-26.1, -2.3], [26.2, -2.4], [32.0, 2.9], [32.2, 64.5], [27.6, 71.9]];
    for (let i = 1; i + 1 < poly.length; i++) pave.tri(V(...poly[0], 0.06), V(...poly[i], 0.06), V(...poly[i + 1], 0.06), [0, 0], [1, 0], [0, 1], [0, 1, 0], col('#d2cbbb'));
    root.add(pave.build(flatM(-2)));
    const [pc, pg] = canvas(256, 256); pg.fillStyle = '#6e6c6a'; pg.fillRect(0, 0, 256, 256);
    pg.strokeStyle = '#8a8884'; pg.lineWidth = 3; pg.beginPath(); pg.moveTo(0, 128); pg.lineTo(128, 0); pg.lineTo(256, 128); pg.lineTo(128, 256); pg.closePath(); pg.stroke();
    pg.beginPath(); pg.moveTo(0, 0); pg.lineTo(256, 256); pg.moveTo(256, 0); pg.lineTo(0, 256); pg.stroke();
    const plaza = new G(); plaza.quad(V(-11, 1, 0.1), V(14, 1, 0.1), V(14, 28, 0.1), V(-11, 28, 0.1), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0]);
    root.add(plaza.build(new THREE.MeshStandardMaterial({ map: tex(pc), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })));
    // the lawn, raised on a low curb, the steps down to the statue in the middle of its front
    const [gc, gg] = canvas(128, 128); gg.fillStyle = '#6a8a42'; gg.fillRect(0, 0, 128, 128); for (let i = 0; i < 1500; i++) { gg.fillStyle = r() < 0.5 ? 'rgba(40,60,20,0.25)' : 'rgba(200,220,140,0.15)'; gg.fillRect(r() * 128, r() * 128, 1, 2); }
    const lawn = new G(); quad(lawn, -12, 16, 31.5, 51.5, 0.75, undefined, 8);
    root.add(lawn.build(new THREE.MeshStandardMaterial({ map: tex(gc, true), roughness: 1 })));
    walls(Pt, -12, 16, 31.5, 51.5, 0, 0.75, 1, 1, col('#cfc8b6'));
    for (let k = 0; k < 3; k++) Pt.box(PF(2, 30.2 + k * 0.45), 0, 0, 0, 14, 0.25 * (k + 1), 0.45, col('#d8d2c2'));
    // you walk up the steps onto the lawn (the curb itself is too tall to step)
    fl(-12, 16, 31.5, 51.5, 0.75);
    for (let k = 0; k < 3; k++) fl(-5, 9, 29.975 + k * 0.45, k === 2 ? 31.5 : 30.425 + k * 0.45, 0.25 * (k + 1));
    // the statue: a pedestal and the bronze figure with his horn
    const sF = PF(2, 31.6);
    Pt.box(sF, 0, 0, 0.75, 1.9, 0.5, 1.9, col('#b8b0a0')); Pt.box(sF, 0, 0, 1.25, 1.3, 1.6, 1.3, col('#6a6460'));
    const br = col('#5a4630'), [sx, sz] = P(2, 31.6);
    Mt.cyl(sx, 2.85, sz, 0.32, 0.26, 1.0, 8, br); Mt.cyl(sx, 3.85, sz, 0.3, 0.3, 0.75, 8, br); Mt.cyl(sx, 4.6, sz, 0.18, 0.18, 0.4, 8, br);
    Pt.box(sF, 0, 0, 4.72, 0.42, 0.42, 0.42, br);
    const hF = PF(2.45, 31.4); Pt.box(hF, 0, 0, 3.9, 0.12, 0.12, 0.7, col('#b08a3a')); Pt.box(hF, 0, -0.38, 3.82, 0.3, 0.28, 0.12, col('#b08a3a')); // the horn, held out
    C.addCircle(sx, sz, 1.2);
  }

  // ---------- the stage: brick back, deck, brick piers, the black truss canopy under the red roof
  {
    const [bc, bg] = canvas(128, 128); brickCanvas(128, 128, '#8e3a2c', bg, 0, 0, 14, 6);
    const brickM = new THREE.MeshStandardMaterial({ map: tex(bc, true), roughness: 0.9 }), Bg = new G();
    walls(Bg, -9, 11, 61.5, 69, 0, 7.6, 3, 3);
    Pt.box(PF(1, 57), 0, 0, 0, 18, 1.2, 8.5, col('#8a8680'));
    for (const x of [-8.3, 10.3]) walls(Bg, x - 0.7, x + 0.7, 52.4, 53.8, 0, 7.6, 3, 3);
    root.add(Bg.build(brickM, shadow));
    // the canopy: a black fascia with the arched truss painted on, the roof over all
    const [tc, tg] = canvas(512, 64); tg.fillStyle = '#1e2022'; tg.fillRect(0, 0, 512, 64); tg.strokeStyle = '#4a4e52'; tg.lineWidth = 4;
    for (let x = 0; x < 512; x += 32) { tg.beginPath(); tg.moveTo(x, 60); tg.lineTo(x + 16, 6); tg.lineTo(x + 32, 60); tg.stroke(); }
    tg.beginPath(); tg.moveTo(0, 60); tg.quadraticCurveTo(256, 10, 512, 60); tg.stroke();
    const Tg = new G(); walls(Tg, -9.4, 11.4, 52, 69.4, 7.6, 9.0, 21, 1.4);
    root.add(Tg.build(new THREE.MeshStandardMaterial({ map: tex(tc), roughness: 0.6, metalness: 0.5 })));
    quad(Pt, -9.4, 11.4, 52, 69.4, 9.0, col('#9a3a2a'));
    const under = new G(); under.quad(V(-9, 52.4, 7.58), V(11, 52.4, 7.58), V(11, 61.4, 7.58), V(-9, 61.4, 7.58), [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], col('#3a3c40'));
    root.add(under.build(lit({ vertexColors: true, emissive: '#ffe8c0', side: THREE.DoubleSide }, 0.6)));
    for (const x of [-5, 0, 5]) { const [lx, lz] = P(x + 1, 55); const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.5), lit({ color: '#2a2a2a', emissive: '#fff0c0' }, 1.4)); m.position.set(lx, 7.35, lz); root.add(m); }
    const [a2, a3] = [P(11, 69), P(-9, 69)];
    C.addPoly([...a3, ...a2, ...P(11, 61.5), ...P(-9, 61.5)], 7.6);
    fl(-8, 10, 52.75, 61.5, 1.2); // the stage deck: jump up onto it
  }

  // ---------- trees in planters, black lamp posts, the fence on the Rufus Thomas side
  {
    const trees: { x: number; z: number; kind: 'oak' | 'magnolia'; scale: number; yaw: number; tint: number }[] = [];
    const lampM = lit({ color: '#f2eee0', emissive: '#ffe8b8' }, 1.4);
    for (const y of [6, 13.5, 21]) for (const x of [-9.5, 12.5]) {
      Pt.box(PF(x, y), 0, 0, 0.1, 1.8, 0.12, 1.8, col('#4a3a2a'));
      const [tx, tz] = P(x, y), q = r(); trees.push({ x: tx, z: tz, kind: q < 0.7 ? 'oak' : 'magnolia', scale: 0.75 + q * 0.2, yaw: q * 40, tint: (q * 3.7) % 1 });
      const [lx, lz] = P(x + (x < 0 ? -1.6 : 1.6), y + 3);
      Mt.cyl(lx, 0, lz, 0.1, 0.07, 4.6, 6, col('#1a1c1e'));
      const g = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.34), lampM); g.position.set(lx, 4.85, lz); root.add(g);
      C.addCircle(tx, tz, 0.9);
    }
    // the same leafy trees as the rest of Downtown (trees.ts), standing in their planters
    for (const me of makeTreeKit(lowSpec).bake(trees, shadow)) { me.position.y = 0.16; me.updateMatrix(); root.add(me); }
    // the fence: black bars cut from a texture
    const [fc, fg] = canvas(128, 64); fg.fillStyle = '#16181a'; fg.fillRect(0, 0, 128, 5); fg.fillRect(0, 54, 128, 5); for (let x = 2; x < 128; x += 8) fg.fillRect(x, 0, 3, 64);
    const Fg = new G(); const fA = P(31, 29), fB = P(31, 62); Fg.wall(fA, fB, 0, 1.8, NS[1], 0, 33 / 2, 0, 1);
    root.add(Fg.build(new THREE.MeshStandardMaterial({ map: tex(fc, true), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 })));
    C.addPoly([...P(30.8, 29), ...P(31.2, 29), ...P(31.2, 62), ...P(30.8, 62)], 1.8);
  }

  // ---------- the Beale entrance: the two concrete pylons with HANDY and PARK down them, the PAVILION letters
  {
    const conc = col('#a8a49c');
    for (const [x, word] of [[-12.2, 'HANDY'], [15.2, 'PARK']] as [number, string][]) {
      const F = PF(x, 3.2);
      Pt.box(F, 0, 0, 0, 1.6, 1.2, 1.6, col('#8e3a2c')); Pt.box(F, 0, 0, 1.2, 1.2, 9.8, 1.2, conc);
      const t = textCut(word, true, '#f2f0ea', '900 70px Arial, Helvetica, sans-serif', 96, 512);
      sign(t, x, 3.2 - 0.62, 6.4, 0.8, 4.4, 0, -1, 0.6); sign(t, x, 3.2 + 0.62, 6.4, 0.8, 4.4, 0, 1, 0.6);
      const [px, pz] = P(x, 3.2); C.addCircle(px, pz, 0.9);
    }
    const pv = textCut('PAVILION', false, '#e02a2a', '900 120px Arial, Helvetica, sans-serif', 1024, 160);
    sign(pv, 21.5, 1.95, 4.4, 8, 1.25, 0, -1, 1.2);
  }

  root.add(Pt.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), shadow), Mt.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.6 }), shadow));
  return { root, skip, floors, setNight(n) { for (const [m, k] of night) m.emissiveIntensity = n * k; } };
}
