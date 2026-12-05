// The Memphis Zoo's Egyptian entrance, 2000 Prentiss Place at the north end of Overton Park, from Jack's photos and
// aerial (5 Dec 2026). Modeled and painted in our own style; no photo pixels are used. A city institution: it keeps
// its real name.
//
//  the gate: two tall sand pylons with battered sides, a roll molding and a striped cornice, painted all over with
//    hieroglyph columns and Egyptian figures; the lower gatehouse between them with its three openings, MEMPHYS ZOO AND
//    AQUARIUM across the top (the game's spelling, Jack's call) between teal winged birds, the blue turnstile gates;
//    four tall red flagpoles with red and green pennants
//  the plaza in front: wide brick paving and the big white cut-out animals (elephants, rhinos, gorilla, hippo, croc,
//    lions) on low stone plinths down both sides, each turned broadside, walking in toward the middle, two flower urns by the gate
//  the courtyard inside: the two colonnaded buildings facing each other, lotus columns (cream, red stripes, teal leaf
//    bases and capitals), the painted friezes with vultures and winged discs, the long reflecting pool, the red
//    granite obelisk at its end, the stone hippo and the zoo map board
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';
import { G, col, canvas, tex, frame, W, Wd, rng, type Fr, type P2 } from './orangemound';

// the gate's frame: from the middle of the gate's front, on the zoo's axis. a runs east along the front (about ESE),
// b runs north into the zoo, up the courtyard to the obelisk (the plaza is at negative b)
const NX = -0.29303, NZ = -0.95610;
const F: Fr = frame(515.19, -2209.3, NX, NZ);
const L = (a: number, b: number): P2 => W(F, a, b);
const V = (a: number, b: number, y: number) => { const [x, z] = L(a, b); return [x, y, z]; };
const dirW = (da: number, db: number): P2 => Wd(F, da, db);
const at = (x: number, z: number): P2 => { const dx = x - F.ox, dz = z - F.oz; return [dx * F.ux + dz * F.uz, dx * NX + dz * NZ]; };

// the plan (meters, in the frame): from the map's outlines of the gate strip and the two courtyard blocks
const PY0 = 11.5, PY1 = 24.5, PY_H = 15; // the pylons (each side), their height
const GH_H = 9.5, GD = 8.6; // the gatehouse between them: height, and how deep the gate runs back to the courtyard
const CW = 6.8; // the courtyard's half width (block face to block face)
const PORCH = 3.0, COL_H = 5.9, BL_H = 8.5, B1 = 39; // the colonnade porch depth, column height, block height, back end
const WEST0 = -28.9, EAST1 = 33.2; // the blocks' outer sides
const POOL: [number, number, number, number] = [-1.9, 1.9, 24.6, 36.6]; // the reflecting pool, a0 a1 b0 b1
const OB_B = 39.6; // the obelisk, at the pool's north end
const PLAZA: [number, number, number, number] = [-30, 30.5, -44, 0];
// the three ways through the gatehouse: a0, a1, height
const HOLES: [number, number, number][] = [[-8.6, -5.2, 4.6], [-2.5, 2.5, 5.5], [5.2, 8.6, 4.6]];

// the map's gate strip and the two courtyard blocks (this file draws them, with colliders that fit)
export const zooIds = (D: RealData) => {
  const out = new Set<number>();
  D.buildings.forEach((b, i) => {
    let a = 0, bb = 0; const n = b.p.length / 2;
    for (let k = 0; k < b.p.length; k += 2) { const [u, v] = at(b.p[k], b.p[k + 1]); a += u; bb += v; }
    a /= n; bb /= n; if (a > -35 && a < 36 && bb > -3 && bb < 38) out.add(i);
  });
  return out;
};
// the map's reflecting pool: drawn here inside its stone curb, not as a plain water sheet
export const zooWater = (p: number[]) => {
  let a = 0, b = 0; const n = p.length / 2;
  for (let k = 0; k < p.length; k += 2) { const [u, v] = at(p[k], p[k + 1]); a += u; b += v; }
  a /= n; b /= n; return Math.abs(a) < 6 && b > 20 && b < 40;
};
// where to stand to see it, for tests and ?dev: on the plaza, looking up the axis at the gate
export const ZOO_VIEW = (() => { const [x, z] = L(0, -30), d = dirW(0, 1); return { x, z, yaw: Math.atan2(d[0], d[1]) }; })();
export const zooAt = (a: number, b: number) => { const [x, z] = L(a, b), d = dirW(0, 1); return { x, z, yaw: Math.atan2(d[0], d[1]) }; };

export interface MemphisZoo { root: THREE.Group; skip: Set<number>; setNight(n: number): void }

// ---------- painting
const SAND = '#d9bf8c', SAND_D = '#b89a68', TEAL = '#2f8f8a', TEAL_D = '#1f6466', RED = '#b8453a', BLUE = '#2f5f9e', GOLD = '#d8a640', INK = '#3a2e22';
// one hieroglyph, about s pixels tall, its top-left at x, y
function glyph(g: CanvasRenderingContext2D, kind: number, x: number, y: number, s: number, c: string) {
  g.fillStyle = c; g.strokeStyle = c; g.lineWidth = Math.max(1.5, s * 0.09); g.lineCap = 'round';
  const m = s / 2, B = () => g.beginPath();
  switch (kind % 12) {
    case 0: // a bird standing (vulture / ibis)
      B(); g.ellipse(x + m, y + s * 0.5, s * 0.32, s * 0.2, -0.3, 0, Math.PI * 2); g.fill();
      B(); g.arc(x + s * 0.78, y + s * 0.22, s * 0.1, 0, Math.PI * 2); g.fill();
      B(); g.moveTo(x + s * 0.84, y + s * 0.24); g.lineTo(x + s * 0.98, y + s * 0.3); g.stroke();
      B(); g.moveTo(x + m, y + s * 0.65); g.lineTo(x + m - s * 0.05, y + s); g.moveTo(x + m + s * 0.12, y + s * 0.62); g.lineTo(x + m + s * 0.15, y + s); g.stroke(); break;
    case 1: // an eye
      B(); g.ellipse(x + m, y + m, s * 0.42, s * 0.18, 0, 0, Math.PI * 2); g.stroke();
      B(); g.arc(x + m, y + m, s * 0.1, 0, Math.PI * 2); g.fill();
      B(); g.moveTo(x + m, y + s * 0.68); g.lineTo(x + m - s * 0.1, y + s * 0.95); g.stroke(); break;
    case 2: // an ankh
      B(); g.ellipse(x + m, y + s * 0.22, s * 0.16, s * 0.2, 0, 0, Math.PI * 2); g.stroke();
      B(); g.moveTo(x + m, y + s * 0.42); g.lineTo(x + m, y + s); g.moveTo(x + s * 0.18, y + s * 0.48); g.lineTo(x + s * 0.82, y + s * 0.48); g.stroke(); break;
    case 3: // water
      for (let r = 0; r < 3; r++) { B(); for (let k = 0; k <= 6; k++) { const px = x + (k / 6) * s, py = y + s * (0.25 + r * 0.25) + (k % 2 ? -s * 0.07 : s * 0.07); if (k) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke(); } break;
    case 4: // a reed leaf
      B(); g.moveTo(x + m, y + s); g.quadraticCurveTo(x + s * 0.2, y + s * 0.4, x + s * 0.62, y); g.quadraticCurveTo(x + s * 0.55, y + s * 0.5, x + m, y + s); g.fill(); break;
    case 5: // a snake
      B(); g.moveTo(x, y + s * 0.8); g.bezierCurveTo(x + s * 0.3, y + s * 0.4, x + s * 0.5, y + s, x + s * 0.8, y + s * 0.6); g.lineTo(x + s * 0.8, y + s * 0.25); g.stroke();
      B(); g.arc(x + s * 0.84, y + s * 0.22, s * 0.09, 0, Math.PI * 2); g.fill(); break;
    case 6: // the sun disc
      B(); g.arc(x + m, y + m, s * 0.3, 0, Math.PI * 2); g.stroke(); B(); g.arc(x + m, y + m, s * 0.08, 0, Math.PI * 2); g.fill(); break;
    case 7: // a seated man
      B(); g.arc(x + s * 0.42, y + s * 0.16, s * 0.13, 0, Math.PI * 2); g.fill();
      g.fillRect(x + s * 0.3, y + s * 0.3, s * 0.22, s * 0.42); g.fillRect(x + s * 0.3, y + s * 0.66, s * 0.5, s * 0.14); g.fillRect(x + s * 0.68, y + s * 0.66, s * 0.12, s * 0.34); break;
    case 8: // bread / the half loaf
      B(); g.arc(x + m, y + s * 0.8, s * 0.36, Math.PI, 0); g.fill(); break;
    case 9: // a cartouche ring with a bar
      B(); g.ellipse(x + m, y + m, s * 0.24, s * 0.44, 0, 0, Math.PI * 2); g.stroke(); g.fillRect(x + s * 0.2, y + s * 0.94, s * 0.6, s * 0.06);
      g.fillRect(x + s * 0.4, y + s * 0.3, s * 0.2, s * 0.1); B(); g.arc(x + m, y + s * 0.6, s * 0.08, 0, Math.PI * 2); g.fill(); break;
    case 10: // an arm
      B(); g.moveTo(x, y + s * 0.6); g.lineTo(x + s * 0.7, y + s * 0.6); g.lineTo(x + s * 0.95, y + s * 0.42); g.stroke(); B(); g.arc(x + s * 0.95, y + s * 0.4, s * 0.08, 0, Math.PI * 2); g.fill(); break;
    default: // an owl
      B(); g.ellipse(x + m, y + s * 0.55, s * 0.24, s * 0.36, 0, 0, Math.PI * 2); g.fill();
      B(); g.arc(x + m, y + s * 0.2, s * 0.17, 0, Math.PI * 2); g.fill(); g.fillStyle = SAND; B(); g.arc(x + s * 0.44, y + s * 0.2, s * 0.05, 0, Math.PI * 2); g.arc(x + s * 0.58, y + s * 0.2, s * 0.05, 0, Math.PI * 2); g.fill();
  }
}
// columns of glyphs in a box, with ruled lines between them, in the painted colors
function glyphColumns(g: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, s: number, r: () => number, rule = true) {
  const cols = Math.max(1, Math.floor(w / (s * 1.3))), cw = w / cols, pal = [INK, INK, INK, TEAL_D, RED, BLUE];
  for (let i = 0; i < cols; i++) {
    const cx = x0 + i * cw;
    if (rule) { g.fillStyle = 'rgba(70,50,30,0.55)'; g.fillRect(cx, y0, 1.5, h); }
    for (let y = y0 + s * 0.2; y + s < y0 + h; y += s * 1.25) glyph(g, Math.floor(r() * 12), cx + (cw - s) / 2, y, s, pal[Math.floor(r() * pal.length)]);
  }
  if (rule) { g.fillStyle = 'rgba(70,50,30,0.55)'; g.fillRect(x0 + w - 1.5, y0, 1.5, h); }
}
// a standing Egyptian figure in profile (the painted kings, queens and gods on the pylons), feet at x, y, h tall
function figure(g: CanvasRenderingContext2D, x: number, y: number, h: number, face: number, r: () => number) {
  const s = h / 10, skin = r() < 0.5 ? '#9a5a34' : '#b8784a', crown = r();
  g.save(); g.translate(x, y); g.scale(face, 1);
  g.fillStyle = skin;
  g.fillRect(-s * 0.9, -s * 4.6, s * 0.55, s * 4.6); g.fillRect(s * 0.35, -s * 4.6, s * 0.55, s * 4.6); // legs, striding
  g.fillStyle = '#f4efe0'; g.beginPath(); g.moveTo(-s * 1.2, -s * 4.2); g.lineTo(s * 1.4, -s * 4.2); g.lineTo(s * 1.0, -s * 6.0); g.lineTo(-s * 1.0, -s * 6.0); g.fill(); // the kilt
  g.fillStyle = skin; g.beginPath(); g.moveTo(-s * 1.1, -s * 6.0); g.lineTo(s * 1.1, -s * 6.0); g.lineTo(s * 1.5, -s * 8.0); g.lineTo(-s * 1.4, -s * 8.0); g.fill(); // the chest
  g.fillStyle = TEAL; g.fillRect(-s * 1.4, -s * 8.0, s * 2.9, s * 0.55); g.fillStyle = GOLD; g.fillRect(-s * 1.3, -s * 7.5, s * 2.7, s * 0.25); // the collar
  g.fillStyle = skin; g.fillRect(s * 1.2, -s * 7.8, s * 2.2, s * 0.45); g.fillRect(s * 3.0, -s * 8.6, s * 0.4, s * 1.2); // an arm out, holding up
  g.fillRect(-s * 1.5, -s * 7.8, s * 0.45, s * 3.0); // the other arm down
  g.beginPath(); g.arc(s * 0.1, -s * 8.9, s * 0.85, 0, Math.PI * 2); g.fill(); // the head
  g.fillStyle = '#1c1a18'; g.beginPath(); g.moveTo(-s * 0.9, -s * 8.0); g.lineTo(-s * 0.9, -s * 9.4); g.quadraticCurveTo(s * 0.1, -s * 10.2, s * 0.8, -s * 9.3); g.lineTo(-s * 0.1, -s * 9.1); g.lineTo(-s * 0.3, -s * 8.0); g.fill(); // the wig
  if (crown < 0.4) { g.fillStyle = '#f4efe0'; g.beginPath(); g.moveTo(-s * 0.6, -s * 9.6); g.lineTo(s * 0.6, -s * 9.6); g.lineTo(s * 0.2, -s * 11.6); g.lineTo(-s * 0.3, -s * 11.6); g.fill(); }
  else if (crown < 0.7) { g.fillStyle = RED; g.beginPath(); g.arc(s * 0.1, -s * 10.3, s * 0.6, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#1c1a18'; g.beginPath(); g.arc(s * 0.55, -s * 9.0, s * 0.12, 0, Math.PI * 2); g.fill(); // the eye
  g.restore();
}
// teal wings spread out from a red disc (the winged sun) or from a vulture's body, centred at x, y, span wide
function wings(g: CanvasRenderingContext2D, x: number, y: number, span: number, disc = true) {
  const h = span * 0.16;
  for (const sd of [-1, 1]) {
    for (let k = 0; k < 3; k++) { // three rows of feathers, the top short and blue, then teal, then the long ones
      g.fillStyle = [BLUE, TEAL, TEAL_D][k];
      g.beginPath(); g.moveTo(x + sd * span * 0.06, y - h * 0.5 + k * h * 0.35);
      g.quadraticCurveTo(x + sd * span * 0.3, y - h * (1.0 - k * 0.3), x + sd * span * (0.38 + k * 0.06), y - h * (0.7 - k * 0.45));
      g.lineTo(x + sd * span * (0.3 + k * 0.08), y + h * (0.05 + k * 0.3)); g.lineTo(x + sd * span * 0.06, y + k * h * 0.4); g.fill();
    }
    g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.5;
    for (let f = 1; f < 8; f++) { const t = f / 8; g.beginPath(); g.moveTo(x + sd * span * (0.06 + t * 0.3), y - h * 0.4); g.lineTo(x + sd * span * (0.06 + t * 0.38), y + h * 0.5); g.stroke(); }
  }
  if (disc) { g.fillStyle = RED; g.beginPath(); g.arc(x, y - h * 0.15, h * 0.42, 0, Math.PI * 2); g.fill(); g.fillStyle = GOLD; g.beginPath(); g.arc(x, y - h * 0.15, h * 0.26, 0, Math.PI * 2); g.fill(); }
  else { g.fillStyle = '#f4efe0'; g.beginPath(); g.ellipse(x, y, span * 0.05, h * 0.5, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#e8b0a0'; g.beginPath(); g.arc(x, y - h * 0.6, h * 0.22, 0, Math.PI * 2); g.fill(); }
}
// the plaster: sand with soft weathering
function sand(g: CanvasRenderingContext2D, w: number, h: number, r: () => number, base = SAND) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < (w * h) / 300; i++) { g.fillStyle = r() < 0.5 ? 'rgba(120,90,50,0.06)' : 'rgba(255,240,210,0.07)'; g.fillRect(r() * w, r() * h, 2 + r() * 10, 2 + r() * 6); }
}
// the striped band of the cornices: painted bars between the roll and the top lip
function stripes(w: number, h: number, pal: string[], bar: number) {
  const [c, g] = canvas(w, h);
  g.fillStyle = SAND; g.fillRect(0, 0, w, h);
  for (let x = 0, i = 0; x < w; x += bar, i++) { g.fillStyle = pal[i % pal.length]; g.fillRect(x + 2, h * 0.08, bar - 4, h * 0.8); }
  g.fillStyle = SAND_D; g.fillRect(0, h * 0.9, w, h * 0.1); g.fillStyle = '#efe0c0'; g.fillRect(0, 0, w, h * 0.06);
  return tex(c, true);
}

// ---------- the cut-out animals: side outlines in meters, facing +x, feet on y = 0
const ANIMALS: Record<string, number[]> = {
  elephant: [0.6, 0, 1.3, 0, 1.3, 1.1, 1.6, 1.0, 3.2, 1.0, 3.3, 0, 4.0, 0, 4.0, 1.3, 4.3, 1.4, 4.5, 0.9, 4.6, 0.25, 4.95, 0.2, 4.85, 0.5, 4.8, 1.2, 4.75, 2.0, 4.6, 2.6, 4.3, 3.0, 3.9, 3.2, 3.6, 3.1, 3.3, 3.4, 2.6, 3.55, 1.5, 3.4, 0.6, 3.0, 0.15, 2.3, 0.05, 1.6, 0.25, 1.2, 0.55, 1.0],
  rhino: [0.4, 0, 1.0, 0, 1.0, 0.7, 2.8, 0.7, 2.9, 0, 3.5, 0, 3.5, 0.6, 3.9, 0.6, 4.3, 0.8, 4.45, 1.2, 4.25, 1.3, 4.3, 1.75, 4.0, 1.4, 3.8, 1.45, 3.7, 1.75, 3.55, 1.95, 3.4, 1.7, 3.1, 1.95, 2.2, 2.2, 1.0, 2.0, 0.3, 1.6, 0.05, 1.2, 0.2, 0.6],
  hippo: [0.4, 0, 0.9, 0, 0.9, 0.4, 2.6, 0.4, 2.7, 0, 3.2, 0, 3.2, 0.45, 3.7, 0.5, 4.0, 0.7, 4.05, 1.15, 3.85, 1.5, 3.6, 1.75, 3.45, 1.9, 3.3, 1.75, 2.6, 1.95, 1.2, 1.95, 0.3, 1.6, 0.05, 1.0, 0.2, 0.5],
  gorilla: [0.2, 0, 0.7, 0, 0.75, 0.7, 1.3, 0.9, 1.8, 0.5, 1.9, 0, 2.4, 0, 2.35, 0.8, 2.5, 1.4, 2.6, 1.8, 2.45, 2.15, 2.2, 2.3, 1.9, 2.25, 1.4, 2.35, 0.7, 2.0, 0.25, 1.4, 0.1, 0.8],
  croc: [0.0, 0.35, 0.8, 0.35, 1.6, 0.25, 2.0, 0, 2.4, 0, 2.4, 0.25, 3.4, 0.25, 3.6, 0, 4.0, 0, 4.1, 0.3, 4.6, 0.35, 5.5, 0.3, 5.5, 0.42, 4.8, 0.6, 4.3, 0.72, 3.6, 0.75, 2.6, 0.8, 1.6, 0.6, 0.6, 0.45],
  lion: [0.35, 0, 0.75, 0, 0.75, 0.9, 2.3, 0.9, 2.4, 0, 2.8, 0, 2.8, 1.0, 3.0, 1.3, 3.35, 1.5, 3.3, 1.9, 3.05, 2.35, 2.6, 2.4, 2.3, 2.0, 1.4, 1.7, 0.5, 1.6, 0.2, 1.75, 0.0, 1.95, 0.05, 1.6, 0.25, 1.4, 0.3, 1.0],
};
// [kind, scale, offset along the plinth] for each plinth down the west and the east side (from the gate out)
const PLINTHS: { a: number; b: number; set: [string, number, number, number][] }[] = [
  { a: -24.5, b: -7, set: [['lion', 1.1, 0, 1]] },
  { a: -24.5, b: -17, set: [['rhino', 1.05, 0, 1]] },
  { a: -24.5, b: -28, set: [['elephant', 0.95, -0.6, 1], ['elephant', 0.55, 2.6, 1]] },
  { a: -24.5, b: -38, set: [['croc', 1, 0, 1]] },
  { a: 25, b: -7, set: [['gorilla', 1.15, 0, -1]] },
  { a: 25, b: -17, set: [['hippo', 1.1, 0, -1]] },
  { a: 25, b: -28, set: [['elephant', 1.0, 0.4, -1], ['elephant', 0.6, -2.7, -1]] },
  { a: 25, b: -38, set: [['rhino', 0.95, 0, -1]] },
];

export function buildMemphisZoo(D: RealData, C: Colliders, lowSpec: boolean): MemphisZoo {
  const root = new THREE.Group(); root.name = 'memphiszoo';
  const skip = zooIds(D);
  if (!skip.size) return { root, skip, setNight() {} };
  const night: [THREE.MeshStandardMaterial, number][] = [], shadow = !lowSpec, r = rng(2000);
  const lit = (o: THREE.MeshStandardMaterialParameters, glow = 0.85) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0, ...o }); night.push([m, glow]); return m; };
  const S = new G(); // solid, vertex-colored
  const sandK = col(SAND), sandD = col(SAND_D), stone = col('#b9ab92'), stoneD = col('#8f8370'), roofK = col('#4a4a4c'), red = col('#a8322a'), blueK = col('#3a6fb8'), cream = col('#f2e6c8');
  const rect = (a0: number, b0: number, a1: number, b1: number) => [L(a0, b0), L(a1, b0), L(a1, b1), L(a0, b1)].flat();
  const solid = (a0: number, b0: number, a1: number, b1: number, h: number) => C.addPoly(rect(a0, b0, a1, b1), h);
  // an upright face in the frame along a at b (facing +b or -b), or along b at a (facing +a or -a)
  const faceB = (g: G, a0: number, a1: number, b: number, y0: number, y1: number, out: number, u0: number, u1: number, v0: number, v1: number, k?: THREE.Color) =>
    g.wall(L(a0, b), L(a1, b), y0, y1, dirW(0, out), u0, u1, v0, v1, k);
  const faceA = (g: G, b0: number, b1: number, a: number, y0: number, y1: number, out: number, u0: number, u1: number, v0: number, v1: number, k?: THREE.Color) =>
    g.wall(L(a, b0), L(a, b1), y0, y1, dirW(out, 0), u0, u1, v0, v1, k);
  const top = (g: G, a0: number, a1: number, b0: number, b1: number, y: number, k?: THREE.Color, s = 4) =>
    g.quad(V(a0, b0, y), V(a1, b0, y), V(a1, b1, y), V(a0, b1, y), [a0 / s, b0 / s], [a1 / s, b0 / s], [a1 / s, b1 / s], [a0 / s, b1 / s], [0, 1, 0], k);

  // ---------- the ground: the brick plaza out front, the red brick courtyard and the floor through the gate
  {
    const [pc, pg] = canvas(256, 256);
    pg.fillStyle = '#6f6662'; pg.fillRect(0, 0, 256, 256);
    for (let y = 0, row = 0; y < 256; y += 16, row++) for (let x = (row % 2) * 16; x < 256 + 32; x += 32) { // running bond pavers
      pg.fillStyle = ['#8a7a74', '#7e7068', '#94827a', '#766a64'][Math.floor(r() * 4)]; pg.fillRect(x - 32 + 1, y + 1, 30, 14);
    }
    pg.fillStyle = 'rgba(70,55,50,0.35)'; pg.fillRect(0, 0, 256, 3); pg.fillRect(0, 0, 3, 256); // a darker band every 4 m
    const pt = tex(pc, true);
    const pave = new G(); const [a0, a1, b0, b1] = PLAZA;
    pave.quad(V(a0, b0, 0.07), V(a1, b0, 0.07), V(a1, b1, 0.07), V(a0, b1, 0.07), [a0 / 4, b0 / 4], [a1 / 4, b0 / 4], [a1 / 4, b1 / 4], [a0 / 4, b1 / 4], [0, 1, 0]);
    root.add(pave.build(new THREE.MeshStandardMaterial({ map: pt, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })));
    const [cc, cg] = canvas(256, 256);
    cg.fillStyle = '#7a3a2c'; cg.fillRect(0, 0, 256, 256);
    for (let y = 0, row = 0; y < 256; y += 16, row++) for (let x = (row % 2) * 16; x < 256 + 32; x += 32) { cg.fillStyle = ['#a0503a', '#944634', '#ab5a40', '#8c4232'][Math.floor(r() * 4)]; cg.fillRect(x - 32 + 1, y + 1, 30, 14); }
    const court = new G();
    court.quad(V(-CW, 0, 0.08), V(CW, 0, 0.08), V(CW, B1 + 3, 0.08), V(-CW, B1 + 3, 0.08), [-CW / 3, 0], [CW / 3, 0], [CW / 3, (B1 + 3) / 3], [-CW / 3, (B1 + 3) / 3], [0, 1, 0]);
    top(court, -PY0, PY0, 0, GD, 0.08, undefined, 3); // the floor under the gatehouse
    for (const sd of [-1, 1]) { const p0 = sd < 0 ? -CW - PORCH : CW, p1 = sd < 0 ? -CW : CW + PORCH; top(court, p0, p1, GD, B1, 0.09, undefined, 3); } // the porches
    root.add(court.build(new THREE.MeshStandardMaterial({ map: tex(cc, true), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })));
  }

  // ---------- the pylons: battered sand towers, painted all over
  const PX = 40; // pixels a meter on the painted walls
  const pylonTex = (seed: number, face: number) => {
    const w = 13 * PX, h = PY_H * PX, R = rng(seed);
    const [c, g] = canvas(w, h); sand(g, w, h, R);
    // the roll molding down both edges and along the top, banded
    for (let y = 0; y < h; y += 18) { g.fillStyle = (y / 18) % 2 ? '#c9a46a' : '#e4cf9e'; g.fillRect(0, y, 12, 9); g.fillRect(w - 12, y, 12, 9); }
    // the frieze along the top: a row of glyphs in a box, then a ruled band
    g.fillStyle = 'rgba(120,90,50,0.6)'; g.fillRect(24, 40, w - 48, 2); g.fillRect(24, 120, w - 48, 2);
    for (let x = 40; x < w - 60; x += 40) glyph(g, Math.floor(R() * 12), x, 58, 34, [INK, TEAL_D, RED][Math.floor(R() * 3)]);
    // the upper register: two big figures facing each other across a column of glyphs
    figure(g, w * 0.27, h * 0.52, h * 0.3, 1, R); figure(g, w * 0.73, h * 0.52, h * 0.3, -1, R);
    glyphColumns(g, w * 0.42, h * 0.16, w * 0.16, h * 0.34, 26, R);
    // a winged disc above them
    wings(g, w / 2, h * 0.14, w * 0.7);
    // the lower register: rows and columns of glyphs, a second pair of smaller figures, the base band
    g.fillStyle = 'rgba(120,90,50,0.6)'; g.fillRect(24, h * 0.55, w - 48, 2);
    glyphColumns(g, 30, h * 0.57, w - 60, h * 0.2, 28, R);
    figure(g, w * 0.2, h * 0.94, h * 0.15, face, R); figure(g, w * 0.36, h * 0.94, h * 0.15, face, R);
    glyphColumns(g, w * 0.48, h * 0.79, w * 0.46, h * 0.15, 24, R, false);
    g.fillStyle = SAND_D; g.fillRect(0, h - 14, w, 14);
    return tex(c);
  };
  const sideTex = (() => { // the pylons' sides and the gatehouse's piers: plain plaster with a few glyph columns
    const w = 10 * PX, h = PY_H * PX, R = rng(41); const [c, g] = canvas(w, h); sand(g, w, h, R);
    for (let y = 0; y < h; y += 18) { g.fillStyle = (y / 18) % 2 ? '#c9a46a' : '#e4cf9e'; g.fillRect(0, y, 12, 9); g.fillRect(w - 12, y, 12, 9); }
    glyphColumns(g, w * 0.15, h * 0.08, w * 0.7, h * 0.36, 26, R); figure(g, w * 0.5, h * 0.82, h * 0.3, 1, R);
    return tex(c);
  })();
  const plainTex = (() => { const R = rng(9); const [c, g] = canvas(256, 256); sand(g, 256, 256, R); return tex(c, true); })();
  const corniceT = stripes(512, 64, [TEAL, '#e8d8b0', RED, '#e8d8b0', BLUE, '#e8d8b0'], 16);
  const pylonFace = [lit({ map: pylonTex(7, 1), emissive: '#ffe0b0', roughness: 0.9 }, 0.12), lit({ map: pylonTex(8, -1), emissive: '#ffe0b0', roughness: 0.9 }, 0.12)];
  const sideM = lit({ map: sideTex, emissive: '#ffe0b0', roughness: 0.9 }, 0.1);
  const plainM = new THREE.MeshStandardMaterial({ map: plainTex, roughness: 0.92 });
  const corniceM = new THREE.MeshStandardMaterial({ map: corniceT, roughness: 0.8 });
  // the pylons' and the gatehouse's cornices are sand on sand (only the colonnades' are painted in colors)
  const sandCornM = new THREE.MeshStandardMaterial({ map: stripes(512, 64, ['#c4a26c', '#e2cc9c'], 16), roughness: 0.85 });
  const Pf = [new G(), new G()], Ps = new G(), Pc = new G(), Ps2 = new G(), Pl = new G();
  const BAT = 0.85; // how far the faces lean in by the top
  for (const sd of [-1, 1]) {
    const o0 = sd * PY0, o1 = sd * PY1, aIn = Math.min(o0, o1), aOut = Math.max(o0, o1);
    // the corners at the foot and at the top (the back, against the courtyard block, stands straight)
    const a0 = aIn, a1 = aOut, ta0 = a0 + BAT, ta1 = a1 - BAT, tb0 = BAT, b1 = GD;
    const g = Pf[sd < 0 ? 0 : 1], h = PY_H;
    // the front
    g.quad(V(a0, 0, 0), V(a1, 0, 0), V(ta1, tb0, h), V(ta0, tb0, h), [0, 0], [1, 0], [1 - BAT / 13, 1], [BAT / 13, 1], [...((d) => [d[0], BAT / h, d[1]])(dirW(0, -1))]);
    // the two sides, battered, with the side texture
    for (const [aa, ta, out] of [[a0, ta0, -1], [a1, ta1, 1]] as const) {
      const n = dirW(out, 0);
      Ps.quad(V(aa, 0, 0), V(aa, b1, 0), V(ta, b1, h), V(ta, tb0, h), [0, 0], [b1 / 10, 0], [b1 / 10, 1], [tb0 / 10, 1], [n[0], BAT / h, n[1]]);
    }
    // the back, above the gatehouse roof and the courtyard block (plain)
    faceB(Pl, ta0, ta1, b1, sd < 0 ? BL_H : BL_H, h, 1, ta0 / 4, ta1 / 4, BL_H / 4, h / 4);
    // the roll molding round the top and the flared cornice, striped, and the flat top
    const cy = h, ch = 1.35, co = 0.75;
    const ring: [number, number][] = [[ta0, tb0], [ta1, tb0], [ta1, b1], [ta0, b1]], outR: [number, number][] = [[ta0 - co, tb0 - co], [ta1 + co, tb0 - co], [ta1 + co, b1 + 0.1], [ta0 - co, b1 + 0.1]];
    for (let e = 0; e < 4; e++) {
      const f = (e + 1) % 4, [pa, pb] = ring[e], [qa, qb] = ring[f], [ra, rb] = outR[e], [sa, sb] = outR[f];
      const len = Math.hypot(qa - pa, qb - pb), n = e === 0 ? dirW(0, -1) : e === 1 ? dirW(1, 0) : e === 2 ? dirW(0, 1) : dirW(-1, 0);
      Ps2.quad(V(pa, pb, cy), V(qa, qb, cy), V(sa, sb, cy + ch), V(ra, rb, cy + ch), [0, 0], [len / 8, 0], [len / 8, 1], [0, 1], [n[0], 0.5, n[1]]);
      S.quad(V(ra, rb, cy + ch), V(sa, sb, cy + ch), V(sa, sb, cy + ch + 0.25), V(ra, rb, cy + ch + 0.25), [0, 0], [1, 0], [1, 1], [0, 1], [n[0], 0, n[1]], col('#e8d6a8'));
    }
    S.quad(V(ta0 - co, tb0 - co, cy + ch + 0.25), V(ta1 + co, tb0 - co, cy + ch + 0.25), V(ta1 + co, b1 + 0.1, cy + ch + 0.25), V(ta0 - co, b1 + 0.1, cy + ch + 0.25), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#cdb890'));
    // a small doorway at each pylon's foot (the side doors in the drone shot), dark, with a sand lintel
    const dm = sd * 20.5;
    S.quad(V(dm - 1.1, -0.03, 0), V(dm + 1.1, -0.03, 0), V(dm + 1.1, -0.03, 2.8), V(dm - 1.1, -0.03, 2.8), [0, 0], [1, 0], [1, 1], [0, 1], [...((d) => [d[0], 0, d[1]])(dirW(0, -1))], col('#2c2620'));
    S.box(F, dm, -0.15, 2.8, 2.7, 0.45, 0.3, col('#c9a46a'));
    solid(a0, 0, a1, b1, h + 1.6);
  }
  root.add(Pf[0].build(pylonFace[0], shadow)); root.add(Pf[1].build(pylonFace[1], shadow));
  root.add(Ps.build(sideM, shadow));

  // ---------- the gatehouse: three ways through under the painted lintel, the name across the top
  {
    const w = 2 * PY0, h = GH_H, TW = Math.round(w * PX), TH = Math.round(h * PX);
    const [c, g] = canvas(TW, TH), [lc, lg] = canvas(TW, TH);
    sand(g, TW, TH, r); lg.fillStyle = '#000'; lg.fillRect(0, 0, TW, TH);
    const X = (a: number) => (a + PY0) * PX, Y = (y: number) => (h - y) * PX;
    // the band with the name, the winged birds at each end
    const by0 = Y(8.3), by1 = Y(6.4);
    g.fillStyle = '#e8d6a8'; g.fillRect(X(-10.5), by0, X(10.5) - X(-10.5), by1 - by0);
    g.strokeStyle = TEAL_D; g.lineWidth = 3; g.strokeRect(X(-10.5), by0, X(10.5) - X(-10.5), by1 - by0);
    wings(g, X(-8.8), (by0 + by1) / 2 + 6, 3.4 * PX, false); wings(g, X(8.8), (by0 + by1) / 2 + 6, 3.4 * PX, false);
    for (const ctx of [g, lg]) {
      ctx.fillStyle = ctx === g ? '#2c6f8a' : '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.round(1.05 * PX)}px Georgia, "Times New Roman", serif`;
      ctx.fillText('MEMPHYS ZOO AND AQUARIUM', X(0), (by0 + by1) / 2 + 2, X(6.6) - X(-6.6));
    }
    // glyph columns down every pier and over the openings, a figure or two
    glyphColumns(g, X(-11.2), Y(6.1), X(-8.8) - X(-11.2), Y(0.3) - Y(6.1), 22, r);
    glyphColumns(g, X(8.8), Y(6.1), X(11.2) - X(8.8), Y(0.3) - Y(6.1), 22, r);
    glyphColumns(g, X(-5.0), Y(6.1), X(-2.7) - X(-5.0), Y(0.3) - Y(6.1), 22, r);
    glyphColumns(g, X(2.7), Y(6.1), X(5.0) - X(2.7), Y(0.3) - Y(6.1), 22, r);
    glyphColumns(g, X(-2.4), Y(6.3), X(2.4) - X(-2.4), Y(5.6) - Y(6.3), 20, r, false);
    for (const [a0, a1] of [[-8.6, -5.2], [5.2, 8.6]]) glyphColumns(g, X(a0), Y(6.3), X(a1) - X(a0), Y(4.7) - Y(6.3), 20, r, false);
    g.fillStyle = SAND_D; g.fillRect(0, TH - 12, TW, 12);
    const m = lit({ map: tex(c), emissiveMap: tex(lc), roughness: 0.9 }, 1.1);
    // the front, cut round the openings: run along a, and for each strip, the solid spans of height
    const Gf = new G(), cuts = [-PY0, ...HOLES.flatMap(([a0, a1]) => [a0, a1]), PY0];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const a0 = cuts[i], a1 = cuts[i + 1], hole = HOLES.find((q) => q[0] === a0), y0 = hole ? hole[2] : 0, u0 = (a0 + PY0) / w, u1 = (a1 + PY0) / w;
      faceB(Gf, a0, a1, 0, y0, h, -1, u0, u1, y0 / h, 1);
    }
    root.add(Gf.build(m, shadow));
    // the reveals of the openings, the hall behind them, its ceiling and the roof block over it
    for (const [a0, a1, hh] of HOLES) {
      faceA(Ps, 0, 1.2, a0, 0, hh, 1, 0, 0.12, 0, hh / PY_H); faceA(Ps, 0, 1.2, a1, 0, hh, -1, 0, 0.12, 0, hh / PY_H);
      S.quad(V(a0, 0, hh), V(a1, 0, hh), V(a1, 1.2, hh), V(a0, 1.2, hh), [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], sandD);
      // the blue turnstile gates, standing open in each way through
      for (const aa of [a0 + 0.15, a1 - 0.15]) S.box(F, aa, 1.6, 0, 0.12, 1.9, 0.12, blueK);
      S.box(F, (a0 + a1) / 2, 1.6, 1.8, a1 - a0 - 0.2, 0.1, 0.1, blueK);
    }
    // the back of the front wall inside the hall, the hall's ceiling, the walls between the openings inside
    const cutsB = [-PY0, ...HOLES.flatMap(([a0, a1]) => [a0, a1]), PY0];
    for (let i = 0; i + 1 < cutsB.length; i++) { const a0 = cutsB[i], a1 = cutsB[i + 1], hole = HOLES.find((q) => q[0] === a0); faceB(Pl, a0, a1, 1.2, hole ? hole[2] : 0, 5.8, 1, a0 / 4, a1 / 4, 0, 5.8 / 4); }
    S.quad(V(-PY0, 1.2, 5.8), V(PY0, 1.2, 5.8), V(PY0, GD, 5.8), V(-PY0, GD, 5.8), [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], col('#9a8a6a'));
    faceB(Pl, -CW, CW, GD, 5.8, GH_H, 1, -CW / 4, CW / 4, 5.8 / 4, GH_H / 4); // the back over the courtyard
    top(S, -PY0, PY0, 0, GD, GH_H + 0.6, roofK);
    // its own cornice: striped, flared, along the front
    {
      const y = GH_H - 0.05, ch = 0.9, co = 0.5;
      Ps2.quad(V(-PY0, 0, y), V(PY0, 0, y), V(PY0, -co, y + ch), V(-PY0, -co, y + ch), [0, 0], [w / 8, 0], [w / 8, 1], [0, 1], [...((d) => [d[0], 0.5, d[1]])(dirW(0, -1))]);
      S.box(F, 0, -co / 2 + 0.05, y + ch, w, 0.2, co + 0.1, col('#e8d6a8'));
      S.quad(V(-PY0, -co, y + ch + 0.2), V(PY0, -co, y + ch + 0.2), V(PY0, GD, y + ch + 0.2), V(-PY0, GD, y + ch + 0.2), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#cdb890'));
    }
    // a lamp over each way in, lit at night
    const lampM = lit({ color: '#fff4d8', emissive: '#ffe2a8' }, 1.4);
    for (const [a0, a1, hh] of HOLES) { const lm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.3), lampM); const [x, z] = L((a0 + a1) / 2, 0.6); lm.position.set(x, hh - 0.15, z); root.add(lm); }
    // the hall's inside walls (the pylons' inner sides) and the piers between the openings are solid; the ways through are open
    for (let i = 0; i + 1 < cuts.length; i++) { const a0 = cuts[i], a1 = cuts[i + 1]; if (!HOLES.find((q) => q[0] === a0)) solid(a0, 0, a1, 1.2, GH_H + 1); }
  }

  // ---------- the courtyard blocks: sand walls, flat roofs, the colonnade porches facing in
  {
    const fr = (() => { // the frieze along the porch fascia: vultures and winged discs between glyph rows, colored
      const w = (B1 - GD) * PX, h = 1.5 * PX, R = rng(31); const [c, g] = canvas(w, h); sand(g, w, h, R, '#e6d2a4');
      g.fillStyle = TEAL_D; g.fillRect(0, 0, w, 3); g.fillRect(0, h - 3, w, 3);
      for (let x = 0, k = 0; x < w; x += 5 * PX, k++) {
        if (k % 2) wings(g, x + 2.5 * PX, h * 0.55, 3.8 * PX, true); else wings(g, x + 2.5 * PX, h * 0.55, 3.2 * PX, false);
        for (let gx = x + 4.2 * PX; gx < x + 5 * PX - 16; gx += 18) glyph(g, Math.floor(R() * 12), gx, h * 0.2, 16, INK);
      }
      return tex(c);
    })();
    const wallT = (() => { // the back wall of the porch: windows and doors in red-brown frames, painted animals between
      const w = (B1 - GD) * PX, h = COL_H * PX, R = rng(33); const [c, g] = canvas(w, h); sand(g, w, h, R);
      for (let x = 2 * PX, k = 0; x < w - 3 * PX; x += 5 * PX, k++) {
        const dw = (k % 3 === 1 ? 2.2 : 1.6) * PX, dh = (k % 3 === 1 ? 2.8 : 1.9) * PX, dy = k % 3 === 1 ? h - dh : h * 0.3;
        g.fillStyle = '#7a3428'; g.fillRect(x - 6, dy - 6, dw + 12, dh + 12 + (k % 3 === 1 ? 0 : 0));
        g.fillStyle = '#2e3236'; g.fillRect(x, dy, dw, dh);
        g.fillStyle = 'rgba(180,200,210,0.25)'; g.fillRect(x + 4, dy + 4, dw / 2 - 6, dh - 8);
        // a little painted animal over each window, in outline
        g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.ellipse(x + dw / 2, dy - 0.75 * PX, 0.55 * PX, 0.3 * PX, 0, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.moveTo(x + dw / 2 + 0.5 * PX, dy - 0.85 * PX); g.lineTo(x + dw / 2 + 0.85 * PX, dy - 0.5 * PX); g.stroke();
      }
      g.fillStyle = SAND_D; g.fillRect(0, h - 10, w, 10);
      return tex(c);
    })();
    const colT = (() => { // a lotus column, unrolled: teal leaf base, cream shaft, red striped band, banded neck, capital
      const w = 256, h = 512; const [c, g] = canvas(w, h);
      g.fillStyle = '#efe2c2'; g.fillRect(0, 0, w, h);
      const Y = (t: number) => h * (1 - t);
      // the base leaves, teal points up from the foot
      g.fillStyle = '#c23e34'; g.fillRect(0, Y(0.05), w, Y(0) - Y(0.05));
      for (let x = 0; x < w; x += 32) { g.fillStyle = TEAL; g.beginPath(); g.moveTo(x, Y(0.05)); g.lineTo(x + 16, Y(0.2)); g.lineTo(x + 32, Y(0.05)); g.fill(); g.fillStyle = '#6cc0b4'; g.beginPath(); g.moveTo(x + 8, Y(0.05)); g.lineTo(x + 16, Y(0.14)); g.lineTo(x + 24, Y(0.05)); g.fill(); }
      // the striped band high on the shaft
      for (let x = 0; x < w; x += 32) { g.fillStyle = '#c23e34'; g.fillRect(x + 4, Y(0.78), 18, Y(0.62) - Y(0.78)); }
      g.fillStyle = '#c23e34'; g.fillRect(0, Y(0.62), w, 4);
      // the neck: rings of teal and red
      g.fillStyle = TEAL; g.fillRect(0, Y(0.81), w, Y(0.78) - Y(0.81)); g.fillStyle = '#c23e34'; g.fillRect(0, Y(0.825), w, Y(0.81) - Y(0.825)); g.fillStyle = TEAL; g.fillRect(0, Y(0.84), w, Y(0.825) - Y(0.84));
      // the capital: teal sepals with red between, rising to the lip
      for (let x = 0; x < w; x += 32) { g.fillStyle = '#c23e34'; g.beginPath(); g.moveTo(x, Y(0.84)); g.lineTo(x + 16, Y(0.97)); g.lineTo(x + 32, Y(0.84)); g.fill(); g.fillStyle = TEAL; g.beginPath(); g.moveTo(x + 6, Y(0.84)); g.lineTo(x + 16, Y(0.93)); g.lineTo(x + 26, Y(0.84)); g.fill(); }
      g.fillStyle = '#c23e34'; g.fillRect(0, 0, w, Y(0.975));
      return tex(c, true);
    })();
    const friezeM = lit({ map: fr, emissive: '#ffe0b0', roughness: 0.85 }, 0.25), wallM = lit({ map: wallT, emissive: '#ffe0b0', roughness: 0.9 }, 0.08);
    const colM = new THREE.MeshStandardMaterial({ map: colT, roughness: 0.7 });
    const Fz = new G(), Wl = new G(), Cl = new G();
    // a column of revolution, its texture by height (v = y / COL_H)
    const prof: [number, number][] = [[0.66, 0], [0.66, 0.22], [0.54, 0.3], [0.5, 0.6], [0.48, 2.5], [0.46, 4.6], [0.47, 4.9], [0.62, 5.25], [0.78, 5.55], [0.8, 5.62], [0.62, 5.66]];
    const column = (a: number, b: number) => {
      const [x, z] = L(a, b), seg = lowSpec ? 10 : 14;
      for (let k = 0; k + 1 < prof.length; k++) {
        const [r0, y0] = prof[k], [r1, y1] = prof[k + 1];
        for (let i = 0; i < seg; i++) {
          const t0 = (i / seg) * Math.PI * 2, t1 = ((i + 1) / seg) * Math.PI * 2, tm = (t0 + t1) / 2, dr = r0 - r1, dy = y1 - y0, ln = Math.hypot(dr, dy) || 1;
          Cl.quad([x + Math.cos(t0) * r0, y0, z + Math.sin(t0) * r0], [x + Math.cos(t1) * r0, y0, z + Math.sin(t1) * r0], [x + Math.cos(t1) * r1, y1, z + Math.sin(t1) * r1], [x + Math.cos(t0) * r1, y1, z + Math.sin(t0) * r1],
            [i / seg * 4, y0 / 5.66], [(i + 1) / seg * 4, y0 / 5.66], [(i + 1) / seg * 4, y1 / 5.66], [i / seg * 4, y1 / 5.66], [Math.cos(tm) * dy / ln, dr / ln, Math.sin(tm) * dy / ln]);
        }
      }
      S.box(F, a, b, 5.66, 1.25, COL_H - 5.66, 1.25, cream); // the abacus block under the architrave
      C.addCircle(x, z, 0.62);
    };
    for (const sd of [-1, 1]) {
      const face = sd * CW, wallA = sd * (CW + PORCH), outA = sd < 0 ? WEST0 : EAST1, aIn = Math.min(face, outA), aOut = Math.max(face, outA);
      // the porch: back wall, columns along the courtyard edge, the architrave/frieze, the cornice, the roof
      faceA(Wl, GD, B1, wallA, 0, COL_H, -sd, sd < 0 ? 0 : 1, sd < 0 ? 1 : 0, 0, 1);
      for (let b = GD + 2.4; b < B1 - 1; b += 4.8) column(face - sd * 0.75, b);
      const fy0 = COL_H, fy1 = COL_H + 1.5;
      faceA(Fz, GD, B1, face, fy0, fy1, -sd, sd < 0 ? 0 : 1, sd < 0 ? 1 : 0, 0, 1); // the frieze, facing the courtyard
      S.quad(V(face, GD, fy0), V(wallA, GD, fy0), V(wallA, B1, fy0), V(face, B1, fy0), [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], col('#c9b48a')); // the porch ceiling
      // the cornice along the courtyard: striped, flared out over the courtyard, the lip, the roof
      Pc.quad(V(face, GD, fy1), V(face, B1, fy1), V(face - sd * 0.7, B1, fy1 + 1.1), V(face - sd * 0.7, GD, fy1 + 1.1), [0, 0], [(B1 - GD) / 8, 0], [(B1 - GD) / 8, 1], [0, 1], [...((d) => [d[0], 0.6, d[1]])(dirW(-sd, 0))]);
      S.box(F, face - sd * 0.32, (GD + B1) / 2, fy1 + 1.1, 0.85, 0.22, B1 - GD, col('#e8d6a8'));
      const RT = fy1 + 1.32;
      top(S, aIn, aOut, GD, B1, RT, roofK); // the flat roof
      // the block's own walls: the outer side, the front (by the gate), the back; plain plaster, a cornice band
      faceA(Pl, GD, B1, outA, 0, RT, sd, GD / 4, B1 / 4, 0, RT / 4);
      faceB(Pl, Math.min(wallA, outA), Math.max(wallA, outA), B1, 0, RT, 1, 0, 6, 0, RT / 4);
      faceB(Pl, aIn, aOut, B1, COL_H, RT, 1, 0, 6, COL_H / 4, RT / 4); // over the porch's back end
      const fa0 = sd < 0 ? outA : PY1, fa1 = sd < 0 ? -PY1 : outA; // the front, where it shows beside the pylon
      if (fa1 - fa0 > 0.1) faceB(Pl, fa0, fa1, GD, 0, RT, -1, 0, (fa1 - fa0) / 4, 0, RT / 4);
      faceB(Pl, sd < 0 ? -PY0 - 1e-3 : CW, sd < 0 ? -CW : PY0, GD, COL_H, RT, -1, 0, 1, COL_H / 4, RT / 4); // over the porch's front end
      S.box(F, outA + sd * 0.15, (GD + B1) / 2, RT - 0.7, 0.3, 0.5, B1 - GD, col('#c9a46a'));
      S.box(F, (aIn + aOut) / 2, B1 + 0.15, RT - 0.7, aOut - aIn, 0.5, 0.3, col('#c9a46a'));
      // solid: the block behind the porch (the porch itself you walk under)
      solid(Math.min(wallA, outA), GD, Math.max(wallA, outA), B1, RT + 0.3);
      // and the porch's end walls at the back (it's closed at the north end by a pier)
      S.box(F, (face + wallA) / 2, B1 - 0.4, 0, PORCH, COL_H, 0.8, sandK); solid(Math.min(face, wallA), B1 - 0.8, Math.max(face, wallA), B1, COL_H);
    }
    root.add(Fz.build(friezeM, shadow)); root.add(Wl.build(wallM, shadow)); root.add(Cl.build(colM, shadow));
  }
  root.add(Pc.build(corniceM, shadow));
  // the plain plaster (the courtyard blocks' outer sides and backs, the pylons' backs, the gate hall) and the sand
  // cornices: built once everything has added its faces (built earlier, the blocks' backs were left open)
  root.add(Pl.build(plainM, shadow)); root.add(Ps2.build(sandCornM, shadow));

  // ---------- the reflecting pool and the obelisk at its end
  {
    const [a0, a1, b0, b1] = POOL, curb = 0.45;
    S.box(F, (a0 + a1) / 2, b0 + 0.2, 0, a1 - a0 + 0.8, curb, 0.4, stone); S.box(F, (a0 + a1) / 2, b1 - 0.2, 0, a1 - a0 + 0.8, curb, 0.4, stone);
    S.box(F, a0 - 0.2, (b0 + b1) / 2, 0, 0.4, curb, b1 - b0, stone); S.box(F, a1 + 0.2, (b0 + b1) / 2, 0, 0.4, curb, b1 - b0, stone);
    const wg = new G(); wg.quad(V(a0, b0 + 0.4, 0.32), V(a1, b0 + 0.4, 0.32), V(a1, b1 - 0.4, 0.32), V(a0, b1 - 0.4, 0.32), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col('#2f6f8c'));
    root.add(wg.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.6, envMapIntensity: 1.2 })));
    solid(a0 - 0.4, b0, a1 + 0.4, b1, curb + 0.25);

    // the obelisk: red granite, tapering, a column of cut glyphs down each face, the pyramidion, the stepped base
    const OH = 16.5, R0 = 0.85, R1 = 0.55, PH = 1.2, BY = 1.15;
    const [oc, og] = canvas(128, 1024), R = rng(5);
    og.fillStyle = '#8a4438'; og.fillRect(0, 0, 128, 1024);
    for (let i = 0; i < 5000; i++) { og.fillStyle = ['rgba(40,20,20,0.35)', 'rgba(200,140,120,0.3)', 'rgba(20,10,10,0.25)'][Math.floor(R() * 3)]; og.fillRect(R() * 128, R() * 1024, 1 + R() * 2, 1 + R() * 2); }
    for (let y = 60; y < 960; y += 40) glyph(og, Math.floor(R() * 12), 46, y, 34, 'rgba(50,22,18,0.75)');
    const obM = new THREE.MeshStandardMaterial({ map: tex(oc), roughness: 0.45, metalness: 0.05 }), Ob = new G();
    const cs: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let e = 0; e < 4; e++) {
      const [p, q] = [cs[e], cs[(e + 1) % 4]], n = dirW((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      Ob.quad(V(p[0] * R0, OB_B + p[1] * R0, BY), V(q[0] * R0, OB_B + q[1] * R0, BY), V(q[0] * R1, OB_B + q[1] * R1, BY + OH), V(p[0] * R1, OB_B + p[1] * R1, BY + OH), [0, 0], [1, 0], [1, 1], [0, 1], [n[0], 0.03, n[1]]);
      Ob.tri(V(p[0] * R1, OB_B + p[1] * R1, BY + OH), V(q[0] * R1, OB_B + q[1] * R1, BY + OH), V(0, OB_B, BY + OH + PH), [0, 0.96], [1, 0.96], [0.5, 1], [n[0], 0.5, n[1]]);
    }
    root.add(Ob.build(obM, shadow));
    S.box(F, 0, OB_B, 0, 3.2, 0.5, 3.2, stoneD); S.box(F, 0, OB_B, 0.5, 2.4, 0.65, 2.4, stone);
    solid(-1.6, OB_B - 1.6, 1.6, OB_B + 1.6, BY + OH);

    // the stone hippo by the pool's south end, looking back at the gate, and the zoo map board beside it
    const hip = new THREE.Group(), hm = new THREE.MeshStandardMaterial({ color: '#857f74', roughness: 0.95 });
    const blob = (sx: number, sy: number, sz: number, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), hm); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = shadow; hip.add(m); };
    blob(0.62, 0.5, 1.0, 0, 0.72, 0); // the body
    blob(0.42, 0.36, 0.5, 0, 0.82, 0.95); blob(0.4, 0.3, 0.35, 0, 0.66, 1.3); // head and muzzle
    for (const s of [-1, 1]) { blob(0.07, 0.08, 0.05, s * 0.22, 1.18, 0.82); blob(0.06, 0.06, 0.04, s * 0.18, 1.06, 1.05); }
    for (const [x, z] of [[-0.35, 0.55], [0.35, 0.55], [-0.35, -0.55], [0.35, -0.55]]) { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.45, 8), hm); lg.position.set(x, 0.22, z); hip.add(lg); }
    const hb = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 2.6), new THREE.MeshStandardMaterial({ color: '#8f8370', roughness: 0.95 })); hb.position.set(0, 0.04, 0.2); hip.add(hb);
    { const [x, z] = L(-3.3, 22.6), d = dirW(0, -1); hip.position.set(x, 0, z); hip.rotation.y = Math.atan2(d[0], d[1]); root.add(hip); C.addCircle(x, z, 0.9); }
    const [mc, mg] = canvas(256, 192); mg.fillStyle = '#f4f0e2'; mg.fillRect(0, 0, 256, 192);
    mg.fillStyle = '#5a8a3a'; mg.fillRect(12, 34, 232, 120); for (let i = 0; i < 18; i++) { mg.fillStyle = ['#e8c04a', '#d8603a', '#4a9ad8', '#a84ab8', '#e88a3a'][i % 5]; mg.beginPath(); mg.ellipse(20 + R() * 216, 40 + R() * 108, 8 + R() * 14, 6 + R() * 10, 0, 0, Math.PI * 2); mg.fill(); }
    mg.fillStyle = '#5a2a6a'; mg.font = '700 20px Arial, sans-serif'; mg.textAlign = 'center'; mg.fillText('WELCOME TO THE ZOO', 128, 24); mg.fillStyle = '#3a3a3a'; mg.font = '12px Arial, sans-serif'; mg.fillText('YOU ARE HERE', 128, 176);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.95), lit({ map: tex(mc) }, 0.5));
    { const [x, z] = L(-1.4, 21.4), d = dirW(0, -1); board.position.set(x, 1.25, z); board.rotation.y = Math.atan2(d[0], d[1]); board.rotation.x = -0.35; root.add(board);
      S.box(F, -1.4, 21.55, 0, 1.35, 0.75, 0.5, col('#d8d0bc')); C.addCircle(x, z, 0.6); }
  }

  // ---------- the flagpoles: four tall red poles, red pennants outside, green inside
  {
    const Fl = new G();
    for (const [a, k] of [[-21, '#c8262a'], [-14.5, '#2e9a5a'], [14.5, '#2e9a5a'], [21, '#c8262a']] as const) {
      const [x, z] = L(a, -1.4), H = 18.5;
      S.cyl(x, 0, z, 0.18, 0.11, H, 8, red); S.box(F, a, -1.4, 0, 0.7, 0.4, 0.7, stone);
      const ball = V(a, -1.4, H + 0.12); S.cyl(ball[0], H, ball[2], 0.16, 0.05, 0.3, 6, col('#d8b040'));
      // the pennant: a long tapering flag off the top, its fly end lifting in the breeze (all blow the same way)
      const wd = dirW(0.55, -0.6), ln = Math.hypot(wd[0], wd[1]), ux = wd[0] / ln, uz = wd[1] / ln, Lf = 3.6, kc = col(k);
      for (let i = 0; i < 6; i++) {
        const t0 = i / 6, t1 = (i + 1) / 6, h0 = 1.2 * (1 - t0) + 0.08 * t0, h1 = 1.2 * (1 - t1) + 0.08 * t1, s0 = Math.sin(t0 * 5) * 0.25 * t0, s1 = Math.sin(t1 * 5) * 0.25 * t1;
        const p0 = [x + ux * Lf * t0 - uz * s0, z + uz * Lf * t0 + ux * s0], p1 = [x + ux * Lf * t1 - uz * s1, z + uz * Lf * t1 + ux * s1], y0 = H - 0.25 - t0 * 0.5, y1 = H - 0.25 - t1 * 0.5;
        Fl.quad([p0[0], y0 - h0, p0[1]], [p1[0], y1 - h1, p1[1]], [p1[0], y1, p1[1]], [p0[0], y0, p0[1]], [0, 0], [1, 0], [1, 1], [0, 1], [-uz, 0, ux], kc);
      }
      C.addCircle(x, z, 0.4);
    }
    root.add(Fl.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), shadow));
  }

  // ---------- the cut-out animals on their plinths down both sides of the plaza
  {
    const am = new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.75 });
    for (const pl of PLINTHS) {
      const len = 8.4, wid = 2.6;
      // the plinths run across the plaza (along a), so the animals stand broadside to anyone walking up to the gate
      S.box(F, pl.a, pl.b, 0, len + 0.5, 0.35, wid + 0.5, stoneD); S.box(F, pl.a, pl.b, 0.35, len, 0.6, wid, stone);
      solid(pl.a - len / 2 - 0.25, pl.b - wid / 2 - 0.25, pl.a + len / 2 + 0.25, pl.b + wid / 2 + 0.25, 0.95);
      for (const [k, [kind, sc0, off, face]] of pl.set.entries()) {
        const pts = ANIMALS[kind], sc = sc0 * 1.15, shp = new THREE.Shape(), lenA = Math.max(...pts.filter((_, i) => i % 2 === 0));
        for (let i = 0; i < pts.length; i += 2) { const x = (pts[i] - lenA / 2) * sc, y = pts[i + 1] * sc; if (i) shp.lineTo(x, y); else shp.moveTo(x, y); }
        const geo = new THREE.ExtrudeGeometry(shp, { depth: 0.32, bevelEnabled: false }); geo.translate(0, 0, -0.16);
        const m = new THREE.Mesh(geo, am); m.castShadow = shadow; m.receiveShadow = true;
        // the outline runs along the plinth (across the plaza), walking in toward the middle; a calf stands a step
        // behind its mother so the two don't cut through each other
        const [x, z] = L(pl.a + off, pl.b + (k ? 0.75 : 0)), d = dirW(face, 0);
        m.position.set(x, 0.95, z); m.rotation.y = Math.atan2(d[0], d[1]) - Math.PI / 2; root.add(m);
      }
    }
    // the two big urns of flowers by the gate
    for (const a of [-8.5, 8.5]) {
      const [x, z] = L(a, -5.5);
      S.cyl(x, 0, z, 0.55, 0.75, 0.9, 12, stone); S.cyl(x, 0.9, z, 0.78, 0.78, 0.12, 12, stoneD);
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.72, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d86a9a', roughness: 0.9 }));
      fl.scale.y = 0.6; fl.position.set(x, 1.0, z); root.add(fl); C.addCircle(x, z, 0.85);
    }
  }

  root.add(S.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), shadow));
  return { root, skip, setNight(n) { for (const [m, k] of night) m.emissiveIntensity = n * k; } };
}
