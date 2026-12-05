// The ACTIVATION STATION: NINO's lifted six-seat golf cart, rolling a loop around downtown (Court Square, the Main Street
// Mall, Beale, Front Street, and every other lap down South Main to Central Station and back). Mane can hail it; NINO
// asks "WHERE DO YOU WANT TO GO?" (BEALE / SOUTH MAIN / COURT SQUARE) and drives him there, Mane up front beside him or
// on the rear-facing back seat. Multicolored Christmas lights hang inside the roof at night.
// Built from Jack's photos (5 Dec 2026): dark gunmetal body, black quilted seats, black roof, clear fold-down
// windshield, black-and-chrome off-road wheels, round LED headlights. The real maker badge and the shirt brand on the
// roof are swapped for ACTIVATION STATION and MEMPHYS. NINO is a real Memphian who said yes to being in the game.
// main.ts hooks: `ActivationStation` made once on the real map, `step` from stage3cStep, `interact` for the prompt on
// foot, `ride` while Mane is aboard (seat + buttons), `veh.model.root.userData.selfDriven` keeps it out of driveCar.
import * as THREE from 'three';
import type { CarModel, Rig } from './models';
import { humansReady, makeHuman, playHuman, type HumanState } from './humans';
import { makeClassic, type Spec } from './classic';
import { Input } from './input';
import { Sound } from './sound';

type P2 = { x: number; z: number };
// the bits of a main.ts Veh this needs
export interface CartVeh { model: CarModel; x: number; z: number; yaw: number; v: number; y: number; pitch: number; roll: number; doorT: number }
export interface Walker { x: number; z: number; yaw?: number; down?: number; hop?: number; hopX?: number; hopZ?: number; rig?: Rig }
export interface Box { x: number; z: number; yaw: number; hl: number; hw: number }
export interface CartHost {
  scene: THREE.Scene;
  low: boolean;
  addVeh(model: CarModel, x: number, z: number, yaw: number, name: string): CartVeh;
  /** game clock, hours 0-24 */
  hour(): number;
  /** Mane on foot (null when he's driving, boarding, swimming...) */
  maneFoot(): P2 | null;
  /** Mane anywhere (on foot, in a ride, on the board) */
  maneAt(): P2;
  riding(): boolean;
  board(): void;
  getOff(): void;
  /** things the cart waits for: people (circles; the ones with a rig step out of its way) and vehicles (boxes) */
  people(): Walker[];
  cars(): Box[];
  say(who: string, line: string, pos: () => THREE.Vector3, ms?: number): void;
  toast(big: string, small?: string, ms?: number): void;
  /** cold MEMPHYS water from NINO's cooler while Mane rides (hydration points) */
  hydrate(n: number): void;
}

// ---------- the route
// street centerlines from the real map (memphis.json, meters), each leg in the direction the cart drives it, with how
// far right of the centerline it rides (clear of the trolley track down Main)
const MALL_S: P2[] = [{ x: -4736, z: -1902 }, { x: -4757, z: -1839 }, { x: -4773, z: -1792 }, { x: -4791, z: -1737 }, { x: -4809, z: -1682 }, { x: -4827, z: -1626 }, { x: -4845, z: -1571 }, { x: -4863, z: -1517 }, { x: -4882, z: -1462 }, { x: -4905, z: -1392 }, { x: -4925, z: -1331 }, { x: -4940, z: -1284 }, { x: -4967, z: -1211 }, { x: -4975, z: -1185 }, { x: -4981, z: -1166 }, { x: -4990, z: -1140 }];
const BEALE_E: P2[] = [{ x: -4990, z: -1140 }, { x: -4927, z: -1120 }, { x: -4918, z: -1117 }, { x: -4878, z: -1105 }];
const BEALE_W: P2[] = [{ x: -4878, z: -1105 }, { x: -4918, z: -1117 }, { x: -4927, z: -1120 }, { x: -4990, z: -1140 }, { x: -5078, z: -1168 }, { x: -5113, z: -1179 }];
const FRONT_N: P2[] = [{ x: -5113, z: -1179 }, { x: -5103, z: -1198 }, { x: -5080, z: -1250 }, { x: -5065, z: -1293 }, { x: -5056, z: -1325 }, { x: -5041, z: -1369 }, { x: -5022, z: -1429 }, { x: -4997, z: -1501 }, { x: -4988, z: -1530 }, { x: -4975, z: -1569 }, { x: -4963, z: -1608 }, { x: -4945, z: -1664 }, { x: -4930, z: -1707 }, { x: -4926, z: -1720 }, { x: -4912, z: -1765 }, { x: -4905, z: -1790 }, { x: -4892, z: -1832 }, { x: -4880, z: -1866 }, { x: -4859, z: -1932 }, { x: -4856, z: -1940 }];
const JEFF_E: P2[] = [{ x: -4856, z: -1940 }, { x: -4780, z: -1916 }, { x: -4736, z: -1902 }];
const SMAIN_S: P2[] = [{ x: -4990, z: -1140 }, { x: -5014, z: -1096 }, { x: -5054, z: -1028 }, { x: -5077, z: -989 }, { x: -5100, z: -950 }, { x: -5135, z: -891 }, { x: -5157, z: -855 }, { x: -5170, z: -833 }, { x: -5192, z: -797 }, { x: -5214, z: -759 }, { x: -5227, z: -737 }, { x: -5248, z: -702 }, { x: -5270, z: -665 }, { x: -5284, z: -642 }, { x: -5305, z: -607 }, { x: -5326, z: -572 }, { x: -5350, z: -531 }, { x: -5359, z: -510 }, { x: -5364, z: -495 }, { x: -5368, z: -454 }, { x: -5370, z: -391 }, { x: -5371, z: -337 }];
const rev = (a: P2[]) => [...a].reverse();
interface Leg { p: P2[]; off: number; uturn?: boolean }
// the two laps: the short one (Court Square, the Mall, Beale up to the arch at Second, back west on Beale, up Front,
// across Jefferson) and the long one (the same, with South Main down to G.E. Patterson and back after Beale)
const LAP_SHORT: Leg[] = [{ p: MALL_S, off: 2.5 }, { p: BEALE_E, off: 2.4 }, { p: BEALE_W, off: 2.4, uturn: true }, { p: FRONT_N, off: 3.4 }, { p: JEFF_E, off: 2.6 }];
const BEALE_W1 = BEALE_W.slice(0, 4), BEALE_W2 = BEALE_W.slice(3);
const LAP_LONG: Leg[] = [{ p: MALL_S, off: 2.5 }, { p: BEALE_E, off: 2.4 }, { p: BEALE_W1, off: 2.4, uturn: true }, { p: SMAIN_S, off: 2.6 }, { p: rev(SMAIN_S), off: 2.6, uturn: true }, { p: BEALE_W2, off: 2.4 }, { p: FRONT_N, off: 3.4 }, { p: JEFF_E, off: 2.6 }];

export type Dest = 'BEALE' | 'SOUTH MAIN' | 'COURT SQUARE';
export const DESTS: Dest[] = ['BEALE', 'SOUTH MAIN', 'COURT SQUARE'];
// the card's rows: the three stops, then just riding along
const ROWS: (Dest | null)[] = [...DESTS, null];
// the stops: a spot on the street (the cart stops at the nearest point of its lap, on the way it's driving)
const STOP_AT: Record<Dest, P2> = { 'COURT SQUARE': { x: -4766, z: -1812 }, BEALE: { x: -4893, z: -1110 }, 'SOUTH MAIN': { x: -5369, z: -400 } };

interface Lap { pts: P2[]; acc: number[]; L: number; stops: Partial<Record<Dest, number>> }
function buildLap(legs: Leg[]): Lap {
  const out: P2[] = [];
  for (const leg of legs) {
    const p = leg.p, o = leg.off, side: P2[] = [];
    for (let i = 0; i < p.length; i++) {
      // the right-hand normal, averaged at the bends
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
      side.push({ x: p[i].x - (dz / l) * o, z: p[i].z + (dx / l) * o });
    }
    if (leg.uturn && out.length) {
      // a U-turn in the junction: a half circle from the lane we came in on to the one going back
      const a = out[out.length - 1], b = side[0], cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2, r = Math.hypot(a.x - cx, a.z - cz);
      const a0 = Math.atan2(a.z - cz, a.x - cx), back = p[0], fwd = p[1];
      // swing out ahead of the junction (away from where the new leg heads)
      const hx = back.x - fwd.x, hz = back.z - fwd.z, hl = Math.hypot(hx, hz) || 1;
      const mid = Math.atan2(hz / hl, hx / hl);
      let d = mid - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      const dir = Math.sign(d) || 1;
      for (let k = 1; k < 8; k++) { const t = a0 + dir * (Math.PI * k) / 8; out.push({ x: cx + Math.cos(t) * r, z: cz + Math.sin(t) * r }); }
      out.push(...side.slice(0));
    } else {
      // a turn: drop the corner points that overlap (the next leg starts where this one ended)
      out.push(...(out.length ? side.slice(1) : side));
    }
  }
  // close the loop: the last leg's lane meets the first leg's lane at the corner (they're on different streets)
  out.push({ ...out[0] });
  // round the corners (two passes of corner cutting), then even spacing
  let pts = out;
  for (let k = 0; k < 2; k++) {
    const nx: P2[] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z);
      if (l < 1) continue;
      const f = Math.min(0.25, 3 / l);
      nx.push({ x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f }, { x: a.x + (b.x - a.x) * (1 - f), z: a.z + (b.z - a.z) * (1 - f) });
    }
    nx.push(pts[pts.length - 1]); pts = nx;
  }
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const lap: Lap = { pts, acc, L: acc[acc.length - 1], stops: {} };
  for (const d of DESTS) {
    const s = nearestS(lap, STOP_AT[d].x, STOP_AT[d].z, 30);
    if (s !== null) lap.stops[d] = s;
  }
  return lap;
}
function lapAt(l: Lap, s: number) {
  s = ((s % l.L) + l.L) % l.L;
  const a = l.acc; let lo = 0, hi = a.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m] <= s) lo = m; else hi = m; }
  const p0 = l.pts[lo], p1 = l.pts[hi], t = (s - a[lo]) / Math.max(1e-6, a[hi] - a[lo]);
  return { x: p0.x + (p1.x - p0.x) * t, z: p0.z + (p1.z - p0.z) * t, yaw: Math.atan2(p1.x - p0.x, p1.z - p0.z) };
}
function nearestS(l: Lap, x: number, z: number, within = Infinity): number | null {
  let best = Infinity, bs: number | null = null;
  for (let i = 0; i < l.pts.length - 1; i++) {
    const a = l.pts[i], b = l.pts[i + 1], ex = b.x - a.x, ez = b.z - a.z, l2 = ex * ex + ez * ez || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / l2)), d = Math.hypot(a.x + ex * t - x, a.z + ez * t - z);
    if (d < best && d < within) { best = d; bs = l.acc[i] + Math.sqrt(l2) * t; }
  }
  return bs;
}

// ---------- the cart (local: +z forward, +x the driver's side, y up from the street)
const GUN = '#4b4f55';
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
// black quilted vinyl: diamond stitching with a soft puff in each diamond
function quiltTex() {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#121214'; g.fillRect(0, 0, 128, 128);
    for (let i = -1; i < 4; i++) for (let j = -1; j < 4; j++) {
      const cx = i * 32 + (j % 2 ? 16 : 0) + 16, cy = j * 32 + 16;
      const gr = g.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 18); gr.addColorStop(0, '#34343a'); gr.addColorStop(1, '#121214');
      g.fillStyle = gr; g.beginPath(); g.moveTo(cx, cy - 16); g.lineTo(cx + 16, cy); g.lineTo(cx, cy + 16); g.lineTo(cx - 16, cy); g.closePath(); g.fill();
    }
    g.strokeStyle = '#050506'; g.lineWidth = 1.5;
    for (let k = -128; k < 256; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 128, 128); g.stroke(); g.beginPath(); g.moveTo(k + 128, 0); g.lineTo(k, 128); g.stroke(); }
  });
}
function wordTex(lines: [string, string, number][], w = 512, h = 128, bg: string | null = null) {
  return canvasTex(w, h, (g) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [text, color, y] of lines) {
      let px = Math.floor(h * (lines.length > 1 ? 0.36 : 0.62));
      g.font = `900 ${px}px "Arial Black", Impact, sans-serif`;
      const mw = g.measureText(text).width;
      if (mw > w * 0.94) { px = Math.floor(px * (w * 0.94) / mw); g.font = `900 ${px}px "Arial Black", Impact, sans-serif`; }
      g.lineWidth = Math.max(3, px * 0.12); g.strokeStyle = '#0a1a33'; g.strokeText(text, w / 2, y * h);
      g.fillStyle = color; g.fillText(text, w / 2, y * h);
    }
  });
}
function decal(tex: THREE.Texture, w: number, h: number) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  return m;
}

export interface Cart { model: CarModel; steer: THREE.Object3D[]; lights: THREE.Group; bulbs: THREE.InstancedMesh; glow: THREE.PointLight | null; seats: Record<'drive' | 'front' | 'back' | 'mid1' | 'mid2', THREE.Vector3> }
/** `golf`: the plain two-seat course cart (golfcarts.ts) on the same chassis: its own paint and seat color, a bag well
 *  where the back rows were, a short roof, a cart number on the nose; no names, no lights, and Mane drives it */
export interface GolfLook { body: string; seat: string; num: number }
export function makeCart(low: boolean, golf?: GolfLook): Cart {
  const G = !!golf, RZ = G ? 0.55 : 0; // RZ: the rear end comes forward on the short cart
  const root = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: golf?.body ?? GUN, metalness: G ? 0.15 : 0.65, roughness: G ? 0.4 : 0.35 });
  const black = new THREE.MeshStandardMaterial({ color: '#141416', metalness: 0.2, roughness: 0.6 });
  const matte = new THREE.MeshStandardMaterial({ color: '#1c1c1f', roughness: 0.85 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#d8dce2', metalness: 1, roughness: 0.2 });
  const quilt = golf ? new THREE.MeshStandardMaterial({ color: golf.seat, roughness: 0.6 }) : new THREE.MeshStandardMaterial({ map: quiltTex(), roughness: 0.55, color: '#ffffff' });
  if (quilt.map) quilt.map.wrapS = quilt.map.wrapT = THREE.RepeatWrapping;
  const brake = new THREE.MeshStandardMaterial({ color: '#8a1010', emissive: '#ff2020', emissiveIntensity: 0.6 });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = root) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o;
  };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const W = 1.26;
  const front: THREE.Object3D[] = []; // the headlights (main.ts brightens them at night)
  // ---- the front cowl: a rounded nose, the hood sloping up to the dash
  {
    const s = new THREE.Shape();
    s.moveTo(1.42, 0.5); s.lineTo(1.9, 0.5); s.quadraticCurveTo(2.04, 0.52, 2.02, 0.7); s.quadraticCurveTo(2.0, 0.86, 1.86, 0.92);
    s.quadraticCurveTo(1.62, 1.0, 1.42, 1.02); s.lineTo(1.42, 0.5);
    const g = new THREE.ExtrudeGeometry(s, { depth: W - 0.08, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3, curveSegments: 8 });
    g.translate(0, 0, -(W - 0.08) / 2); g.rotateY(-Math.PI / 2); // shape x → +z, extrusion along x
    add(g, body, 0, 0, 0);
  }
  // headlights: round LEDs in a black bezel, the amber turn signals beside them
  const lamp = new THREE.MeshStandardMaterial({ color: '#f4f8ff', emissive: '#e8f0ff', emissiveIntensity: 1.2 });
  for (const sx of [-1, 1]) {
    const bz = add(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 20).rotateX(Math.PI / 2), black, sx * 0.38, 0.76, 2.03);
    front.push(add(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 20).rotateX(Math.PI / 2), sx < 0 ? lamp : lamp.clone(), 0, 0, 0.02, bz));
    add(new THREE.TorusGeometry(0.068, 0.008, 6, 20), chrome, 0, 0, 0.022, bz);
    add(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshStandardMaterial({ color: '#ff9a20', emissive: '#a04a00', emissiveIntensity: 0.6 }), sx * 0.56, 0.76, 1.98);
  }
  // front bumper, a black grille under the nose
  add(box(1.3, 0.12, 0.12), black, 0, 0.46, 2.06);
  add(box(0.7, 0.1, 0.04), matte, 0, 0.6, 2.04);
  // the deck: black floor mat from the dash back to the rear body, gunmetal rocker panels down the sides
  add(box(W, 0.06, 2.45), matte, 0, 0.6, 0.2);
  for (const sx of [-1, 1]) add(box(0.06, 0.16, 2.45), body, sx * (W / 2 + 0.01), 0.53, 0.2);
  // the rear body under the back seat, red tail lights in it
  add(box(W, 0.46, 0.95), body, 0, 0.72, -1.48 + RZ);
  for (const sx of [-1, 1]) { add(box(0.18, 0.08, 0.03), brake, sx * 0.48, 0.82, -1.96 + RZ); }
  add(box(1.3, 0.1, 0.1), black, 0, 0.48, -1.98 + RZ);
  if (golf) {
    // the bag well: two golf bags strapped upright on the rear body, leaning back, irons and woods out the top
    add(box(1.1, 0.06, 0.1), black, 0, 1.32, -0.62); // the strap bar
    for (const [sx, c] of [[-1, '#1d3c6e'], [1, '#7a1c22']] as [number, string][]) {
      const bag = new THREE.Group(); bag.position.set(sx * 0.27, 0.95, -0.95); bag.rotation.x = -0.28; root.add(bag);
      const cloth = new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 });
      add(new THREE.CylinderGeometry(0.14, 0.13, 0.86, 12), cloth, 0, 0.43, 0, bag);
      add(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 12), black, 0, 0.86, 0, bag);
      add(box(0.05, 0.5, 0.06), black, 0, 0.45, 0.14, bag); // the pocket
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2, sh = add(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 4), chrome, Math.cos(a) * 0.07, 1.0, Math.sin(a) * 0.07, bag);
        add(k < 2 ? new THREE.SphereGeometry(0.045, 8, 6) : box(0.035, 0.05, 0.08), k < 2 ? matte : chrome, 0, 0.16, 0, sh);
      }
    }
  } else {
    // the back seat's fold-down footrest and its grab bar
    add(box(1.12, 0.05, 0.42), matte, 0, 0.56, -2.18);
    for (const sx of [-1, 1]) add(box(0.04, 0.04, 0.42), black, sx * 0.56, 0.6, -2.18);
  }
  // fender flares over the wheels
  for (const z of [1.35, -1.38 + RZ]) for (const sx of [-1, 1]) {
    const f = add(new THREE.CylinderGeometry(0.44, 0.44, 0.3, 16, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2), black, sx * 0.68, 0.43, z);
    f.rotation.x = 0; (f.material as THREE.Material).side = THREE.DoubleSide;
  }
  // ---- the wheels: chunky off-road tires on black rims with chrome spokes
  const tireM = new THREE.MeshStandardMaterial({ color: '#0e0e10', roughness: 0.92 });
  const rimM = new THREE.MeshStandardMaterial({ color: '#16161a', metalness: 0.6, roughness: 0.35 });
  const spokeM = new THREE.MeshStandardMaterial({ color: '#9a9ea6', metalness: 0.9, roughness: 0.3 });
  const wheels: THREE.Object3D[] = [], steer: THREE.Object3D[] = [];
  const R = 0.36;
  for (const [z, fr] of [[1.35, true], [-1.38 + RZ, false]] as [number, boolean][]) for (const sx of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(sx * 0.64, R, z); root.add(pivot);
    const w = new THREE.Group(); pivot.add(w);
    add(new THREE.CylinderGeometry(R, R, 0.26, 20).rotateZ(Math.PI / 2), tireM, 0, 0, 0, w);
    // tread blocks
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; const b = add(box(0.27, 0.05, 0.06), tireM, 0, Math.cos(a) * R, Math.sin(a) * R, w); b.rotation.x = -a; }
    // the rim: black face, machined chrome edges on its split spokes, a chrome lip and cap
    add(new THREE.CylinderGeometry(0.23, 0.23, 0.02, 24).rotateZ(Math.PI / 2), rimM, sx * 0.13, 0, 0, w);
    add(new THREE.TorusGeometry(0.225, 0.012, 6, 28).rotateY(Math.PI / 2), chrome, sx * 0.135, 0, 0, w);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; const sp = add(box(0.012, 0.17, 0.016), k % 2 ? rimM : spokeM, sx * 0.142, Math.cos(a) * 0.11, Math.sin(a) * 0.11, w); sp.rotation.x = -a; }
    add(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 10).rotateZ(Math.PI / 2), chrome, sx * 0.145, 0, 0, w);
    wheels.push(w); if (fr) steer.push(pivot);
  }
  // ---- seats: three rows of black quilted bench, the back row facing backward
  const seat = (z: number, y: number, back: 1 | -1) => {
    const g = new THREE.Group(); g.position.set(0, y, z); if (back < 0) g.rotation.y = Math.PI; root.add(g);
    for (const sx of [-1, 1]) {
      const b = add(box(0.54, 0.13, 0.48), quilt, sx * 0.28, 0, 0, g); b.geometry.translate(0, 0, 0);
      const r = add(box(0.54, 0.5, 0.11), quilt, sx * 0.28, 0.3, -0.27, g); r.rotation.x = -0.12;
    }
    return g;
  };
  // pods under the front two rows
  add(box(1.12, 0.3, 0.5), G ? body : black, 0, 0.78, 0.72);
  seat(0.72, 0.99, 1);
  if (!G) {
    add(box(1.12, 0.3, 0.5), black, 0, 0.78, -0.3);
    seat(-0.3, 0.99, 1); seat(-1.62, 1.02, -1);
    // hip rails beside the middle and back rows, the grab bar behind the back row's heads
    for (const sx of [-1, 1]) {
      add(new THREE.TorusGeometry(0.18, 0.018, 6, 12, Math.PI).rotateY(Math.PI / 2), black, sx * 0.6, 1.06, -0.3);
      add(new THREE.TorusGeometry(0.2, 0.018, 6, 12, Math.PI).rotateY(Math.PI / 2), black, sx * 0.6, 1.08, -1.62);
    }
    add(new THREE.CylinderGeometry(0.018, 0.018, 1.05, 8).rotateZ(Math.PI / 2), chrome, 0, 1.52, -1.3);
  }
  // ---- the dash, the steering column and wheel (driver's side, +x)
  add(box(W - 0.04, 0.1, 0.14), black, 0, 1.0, 1.4);
  const col = add(new THREE.CylinderGeometry(0.025, 0.03, 0.55, 8), black, 0.3, 1.05, 1.28); col.rotation.x = -0.55;
  const wheel = add(new THREE.TorusGeometry(0.17, 0.02, 8, 24), black, 0.3, 1.3, 1.15); wheel.rotation.x = -0.6 + Math.PI / 2 - Math.PI / 2; wheel.rotation.y = 0; wheel.rotation.set(-0.95, 0, 0);
  // ---- the roof: black, on three posts a side (the front pair rakes back from the dash)
  const ROOF_Y = 2.08, RF = 1.32, RB = G ? -0.8 : -1.95;
  add(box(W + 0.08, 0.07, RF - RB), black, 0, ROOF_Y, (RF + RB) / 2);
  add(box(W + 0.12, 0.11, 0.08), black, 0, ROOF_Y - 0.01, RF);
  add(box(W + 0.12, 0.11, 0.08), black, 0, ROOF_Y - 0.01, RB);
  const post = (x: number, y0: number, z0: number, y1: number, z1: number) => {
    const L = Math.hypot(y1 - y0, z1 - z0);
    const p = add(new THREE.CylinderGeometry(0.025, 0.025, L, 8), black, x, (y0 + y1) / 2, (z0 + z1) / 2);
    p.rotation.x = Math.atan2(z1 - z0, y1 - y0);
  };
  for (const sx of [-1, 1]) {
    post(sx * 0.6, 1.0, 1.45, ROOF_Y, RF - 0.08);
    if (G) post(sx * 0.62, 0.95, -0.2, ROOF_Y, RB + 0.06); // the short cart: one pair behind the seat, raked back
    else {
      post(sx * 0.62, 0.62, 0.15, ROOF_Y, 0.1);
      post(sx * 0.62, 0.95, -0.95, ROOF_Y, -1.0);
      post(sx * 0.62, 0.95, -1.92, ROOF_Y, RB + 0.06);
    }
    // a small side mirror on the front post
    add(box(0.03, 0.1, 0.14), black, sx * 0.7, 1.55, 1.3);
  }
  // the clear windshield (folds at the middle: a thin black hinge line across it)
  const glassM = new THREE.MeshStandardMaterial({ color: '#d8ecf4', transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.06, 1.08), glassM);
  const wy0 = 1.03, wz0 = 1.43, wy1 = ROOF_Y - 0.06, wz1 = RF - 0.06;
  ws.position.set(0, (wy0 + wy1) / 2, (wz0 + wz1) / 2); ws.rotation.x = -Math.atan2(wz0 - wz1, wy1 - wy0); root.add(ws);
  const hinge = add(box(W - 0.06, 0.02, 0.02), black, 0, (wy0 + wy1) / 2, (wz0 + wz1) / 2);
  void hinge;
  if (golf) {
    // the course's cart number on the nose
    const nT = wordTex([[String(golf.num), '#f4f1e8', 0.5]], 128, 128);
    const n = decal(nT, 0.16, 0.16); n.position.set(0, 0.89, 1.99); n.rotation.x = -0.75; root.add(n);
  } else {
    // ---- the names: ACTIVATION STATION where the maker's badge was (nose) and down both sides, MEMPHYS on the roof lip
    const nameT = wordTex([['ACTIVATION', '#ffffff', 0.3], ['STATION', '#5ce1ff', 0.74]], 512, 192);
    const nose = decal(nameT, 0.42, 0.16); nose.position.set(0, 0.89, 1.99); nose.rotation.x = -0.75; root.add(nose);
    const sideT = wordTex([['ACTIVATION STATION', '#ffffff', 0.5]], 1024, 128);
    for (const sx of [-1, 1]) { const d = decal(sideT, 0.92, 0.115); d.position.set(sx * (W / 2 + 0.002), 0.82, -1.48); d.rotation.y = sx * Math.PI / 2; root.add(d); }
    const memT = wordTex([['MEMPHYS', '#f5c542', 0.5]], 512, 96);
    for (const [z, ry] of [[RF + 0.042, 0], [RB - 0.042, Math.PI]] as [number, number][]) { const d = decal(memT, 0.6, 0.11); d.position.set(0, ROOF_Y - 0.01, z); d.rotation.y = ry; root.add(d); }
    const backT = wordTex([['ACTIVATION', '#ffffff', 0.3], ['STATION', '#5ce1ff', 0.74]], 512, 192);
    { const d = decal(backT, 0.5, 0.19); d.position.set(0, 0.7, -1.958); d.rotation.y = Math.PI; root.add(d); }
  }
  // ---- the Christmas lights: a string swagged around the inside of the roof and twice across it
  const lights = new THREE.Group(); lights.visible = false;
  if (!G) root.add(lights);
  const bulbPts: THREE.Vector3[] = [], wire: number[] = [];
  const swag = (a: THREE.Vector3, b: THREE.Vector3, drops: number, sag: number, per: number) => {
    for (let k = 0; k < drops; k++) {
      const p0 = a.clone().lerp(b, k / drops), p1 = a.clone().lerp(b, (k + 1) / drops);
      let prev: THREE.Vector3 | null = null;
      for (let j = 0; j <= 8; j++) {
        const t = j / 8, q = p0.clone().lerp(p1, t); q.y -= Math.sin(t * Math.PI) * sag;
        if (prev) wire.push(prev.x, prev.y, prev.z, q.x, q.y, q.z);
        prev = q;
      }
      for (let j = 0; j < per; j++) { const t = (j + 0.5) / per, q = p0.clone().lerp(p1, t); q.y -= Math.sin(t * Math.PI) * sag + 0.035; bulbPts.push(q); }
    }
  };
  const y = ROOF_Y - 0.05, ix = W / 2 - 0.03;
  swag(new THREE.Vector3(ix, y, RF - 0.05), new THREE.Vector3(ix, y, RB + 0.05), 7, 0.1, 4);
  swag(new THREE.Vector3(-ix, y, RF - 0.05), new THREE.Vector3(-ix, y, RB + 0.05), 7, 0.1, 4);
  swag(new THREE.Vector3(ix, y, RF - 0.05), new THREE.Vector3(-ix, y, RF - 0.05), 3, 0.08, 4);
  swag(new THREE.Vector3(ix, y, RB + 0.05), new THREE.Vector3(-ix, y, RB + 0.05), 3, 0.08, 4);
  swag(new THREE.Vector3(ix, y, 0.1), new THREE.Vector3(-ix, y, 0.1), 3, 0.12, 4);
  swag(new THREE.Vector3(ix, y, -1.0), new THREE.Vector3(-ix, y, -1.0), 3, 0.12, 4);
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
  lights.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#1a3a1a' })));
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 8, 6).scale(1, 1.4, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), bulbPts.length);
  const mtx = new THREE.Matrix4(), col2 = new THREE.Color();
  bulbPts.forEach((p, i) => { mtx.makeTranslation(p.x, p.y, p.z); bulbs.setMatrixAt(i, mtx); bulbs.setColorAt(i, col2.set(BULB_C[i % BULB_C.length]).multiplyScalar(1.6)); });
  bulbs.frustumCulled = false; lights.add(bulbs);
  // a warm glow over the seats (desktop: phones go by the bulbs alone)
  const glow = low || G ? null : new THREE.PointLight('#ffb070', 0, 5.5, 2);
  if (glow) { glow.position.set(0, 1.85, -0.3); glow.castShadow = false; lights.add(glow); }
  const model: CarModel = golf
    ? { root, wheels, front, brake, length: 3.5, width: 1.42, style: { body: golf.body, kind: 'sedan', name: 'GOLF CART', id: 'golf-cart' }, top: 8.5, accel: 3.2, glass: ws }
    : { root, wheels, front, brake, length: 4.2, width: 1.42, style: { body: GUN, kind: 'sedan', name: 'ACTIVATION STATION', id: 'activation-station' }, top: 9, accel: 3, glass: ws };
  root.userData.seat = 1.0;
  root.userData.doorZ = 0.7;
  if (!G) root.userData.selfDriven = true;
  // the seats: where a rider's root goes (feet on the floor, bottom on the cushion)
  const seats = {
    drive: new THREE.Vector3(0.3, 0.6, 0.66), front: new THREE.Vector3(-0.3, 0.6, 0.66),
    mid1: new THREE.Vector3(0.3, 0.6, -0.36), mid2: new THREE.Vector3(-0.3, 0.6, -0.36), back: new THREE.Vector3(-0.28, 0.6, -1.56),
  };
  if (G) root.userData.openSeat = seats.drive; // out in the open: game/step.ts sits Mane at the wheel
  return { model, steer, lights, bulbs, glow, seats };
}
const BULB_C = ['#ff2a2a', '#22e04a', '#2a6aff', '#ffd21a', '#ff7a1a', '#c040ff', '#ff4aa0', '#1ae0e0'];

// ---------- NINO: slim, glasses (light tortoiseshell), a goatee; a dark do-rag or a short twist-out. Three fits from
// Jack's photos: the black hoodie, the black MEMPHYS Mane tee with a gold chain, the floral print button-up
export type Fit = 'hoodie' | 'tee' | 'floral';
export const FITS: Fit[] = ['hoodie', 'tee', 'floral'];
const NINO_SKIN = '#4a2c1a';
function ninoSpec(fit: Fit): Spec {
  const base = { fem: false, build: 'thin' as const, age: 'adult' as const, bottom: 'jeans' as const, botC: '#18181c', extras: ['glasses', 'goatee'] as Spec['extras'] };
  if (fit === 'hoodie') return { ...base, top: 'hoodie', topC: '#141416', shoeC: '#1a1a1a', hair: 'short', hat: 'durag', hatC: '#1a2244' };
  if (fit === 'tee') return { ...base, top: 'tee', topC: '#121214', print: 'MEMPHYS', printC: '#e8b830', shoeC: '#d02020', hair: 'afro', hat: null, extras: [...base.extras, 'chain'] };
  return { ...base, top: 'button', topC: '#1a1a24', shoeC: '#f0f0f0', hair: 'afro', hat: null };
}
// the floral print: peach, rose, coral and lavender blooms with sage leaves on near-black
let floralT: THREE.Texture | null = null;
function floralTex() {
  if (floralT) return floralT;
  floralT = canvasTex(256, 256, (g) => {
    g.fillStyle = '#16151c'; g.fillRect(0, 0, 256, 256);
    let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const flowers = ['#f0a888', '#e87a8a', '#f0c8a0', '#b8a0e0', '#e86a4a', '#f4d8c8'];
    const draw = (x: number, y: number, fn: (x: number, y: number) => void) => { for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) fn(x + dx, y + dy); };
    for (let i = 0; i < 26; i++) { const x = r() * 256, y = r() * 256, a = r() * 6.3; draw(x, y, (X, Y) => { g.save(); g.translate(X, Y); g.rotate(a); g.fillStyle = r() < 0.5 ? '#5a7a5a' : '#7a9a6a'; g.beginPath(); g.ellipse(0, 0, 16, 6, 0, 0, Math.PI * 2); g.fill(); g.restore(); }); }
    for (let i = 0; i < 16; i++) {
      const x = r() * 256, y = r() * 256, R = 12 + r() * 14, c = flowers[Math.floor(r() * flowers.length)], n = 5 + Math.floor(r() * 3);
      draw(x, y, (X, Y) => {
        g.fillStyle = c;
        for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; g.beginPath(); g.ellipse(X + Math.cos(a) * R * 0.5, Y + Math.sin(a) * R * 0.5, R * 0.55, R * 0.32, a, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.arc(X, Y, R * 0.22, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#f5d070'; g.beginPath(); g.arc(X, Y, R * 0.12, 0, Math.PI * 2); g.fill();
      });
    }
  });
  floralT.wrapS = floralT.wrapT = THREE.RepeatWrapping;
  return floralT;
}
// the MEMPHYS Mane tee: Mane's can with MEMPHYS across it, gold on black
let teeT: THREE.Texture | null = null;
function teeTex() {
  if (teeT) return teeT;
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e8b830';
  g.font = '900 30px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('MEMPHYS', 128, 16);
  // the can: a rounded body with a face and little legs
  g.beginPath(); g.roundRect(100, 32, 56, 78, 10); g.fill();
  g.fillStyle = '#121214'; g.fillRect(104, 50, 48, 18);
  g.fillStyle = '#e8b830'; g.font = '900 11px Arial, sans-serif'; g.fillText('MANE', 128, 59);
  g.fillStyle = '#121214'; g.beginPath(); g.arc(118, 80, 4, 0, 7); g.arc(138, 80, 4, 0, 7); g.fill();
  g.beginPath(); g.arc(128, 90, 8, 0.2, Math.PI - 0.2); g.lineWidth = 3; g.strokeStyle = '#121214'; g.stroke();
  g.fillStyle = '#e8b830'; g.fillRect(110, 110, 8, 14); g.fillRect(138, 110, 8, 14);
  teeT = new THREE.CanvasTexture(c); teeT.colorSpace = THREE.SRGBColorSpace; teeT.flipY = false;
  return teeT;
}
export function makeNino(fit: Fit, seed = 4242): Rig {
  const s = ninoSpec(fit);
  const rig = humansReady() ? makeHuman({ s, skin: NINO_SKIN, seed, arch: 'nino' }) : null;
  if (!rig) return makeClassic('cruiser', seed, NINO_SKIN, { outfit: { top: s.top, topC: s.topC, bottom: s.bottom, botC: s.botC, shoeC: s.shoeC, extras: s.extras, hat: s.hat, hatC: s.hatC, age: 'adult', build: 'thin', fem: false, print: s.print, printC: s.printC } });
  const h = (rig as Rig & { human?: HumanState }).human!;
  let u: Record<string, { value: unknown }> | null = null;
  h.model.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && !Array.isArray(m) && m.userData?.u) u = m.userData.u; });
  if (u) {
    const U = u as Record<string, { value: unknown }>;
    if (fit === 'floral') { U.uPrint.value = floralTex(); (U.uPat.value as THREE.Vector4).x = 6; (U.uPrintOn.value as THREE.Vector2).set(0, 0); (U.uArmC.value as THREE.Color).set('#1a1a24'); }
    if (fit === 'tee') { U.uPrint.value = teeTex(); (U.uPrintOn.value as THREE.Vector2).set(1, 0); (U.uPat.value as THREE.Vector4).w = 1.15; }
  }
  // a short twist-out, not a full afro: the hair cut down close to the head
  const afro = h.model.getObjectByName('Afro');
  if (afro) afro.scale.set(0.9, 0.78, 0.9);
  // light tortoiseshell frames, clear lenses
  const gl = h.model.getObjectByName('glasses');
  if (gl) {
    const frame = new THREE.MeshStandardMaterial({ color: '#b8844a', roughness: 0.35 });
    const lens = new THREE.MeshStandardMaterial({ color: '#ccd8dc', transparent: true, opacity: 0.18, roughness: 0.05, depthWrite: false });
    gl.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const p = (m.geometry as THREE.BufferGeometry & { parameters?: { radiusTop?: number } }).parameters; m.material = p?.radiusTop ? lens : frame; });
    for (const sx of [-1, 1]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 6, 18), frame); ring.position.set(sx * 0.034, 0.025, 0.108); gl.add(ring); }
  }
  rig.root.userData.who = { ...(rig.root.userData.who ?? {}), name: 'NINO' };
  return rig;
}

// ---------- the ride
const NINO_LINES = {
  ask: 'WHERE DO YOU WANT TO GO?',
  go: { BEALE: 'BEALE STREET. SAY LESS.', 'SOUTH MAIN': 'SOUTH MAIN. HOLD ON TO SOMETHING.', 'COURT SQUARE': 'COURT SQUARE. I GOT YOU.' } as Record<Dest, string>,
  there: ['WE HERE. HOLLA AT ME WHEN YOU NEED A RIDE.', 'THAT\'S YOUR STOP, MANE. STAY HYDRATED.', 'ACTIVATION STATION, ALWAYS ON TIME.'],
  hail: ['NEED A RIDE, MANE?', 'HOP ON, I GOT ROOM.', 'ACTIVATION STATION! WHO RIDING?'],
  chat: ['THE ACTIVATION STATION NEVER SLEEPS.', 'BACK SEAT GOT THE BEST VIEW, I\'M JUST SAYING.', 'GOT COLD MEMPHYS WATER IN THE COOLER.', 'THAT\'S THE PEABODY RIGHT THERE.', 'DOWNTOWN LOOKING RIGHT TONIGHT.', 'YOU GOOD BACK THERE?'],
  off: 'BET. CATCH YOU LATER, MANE.',
};

export class ActivationStation {
  cart: Cart; veh: CartVeh; nino: Rig | null = null; fit: Fit;
  laps: [Lap, Lap];
  lapI = 0; s = 0; v = 0; wait = 4; held = 0;
  dest: Dest | null = null; seat: 'front' | 'back' = 'front';
  menu: HTMLElement | null = null; pick = 0; why = 0; served: Dest | null = null;
  hailed = false; private stopFor = -1; private saidHail = 0; private chatT = 20; private yaw = 0; private steer = 0; private twinkle = 0;
  private keyH: ((e: KeyboardEvent) => void) | null = null;
  constructor(private h: CartHost, fit?: Fit) {
    this.laps = [buildLap(LAP_SHORT), buildLap(LAP_LONG)];
    this.cart = makeCart(h.low);
    // he changes up his fit by the day
    const day = Math.floor(Date.now() / 86400000);
    this.fit = fit ?? FITS[day % FITS.length];
    const s0 = this.laps[0].stops['COURT SQUARE'] ?? 0;
    this.s = s0;
    const at = lapAt(this.laps[0], s0);
    this.yaw = at.yaw;
    this.veh = h.addVeh(this.cart.model, at.x, at.z, at.yaw, 'ACTIVATION STATION');
  }
  get lap() { return this.laps[this.lapI]; }
  isMine(v: unknown) { return v === this.veh; }
  where() { return { x: this.veh.x, z: this.veh.z, yaw: this.veh.yaw, v: this.v, s: this.s, lap: this.lapI, dest: this.dest, seat: this.seat, wait: this.wait, held: this.held, fit: this.fit } }

  // NINO in his seat (after the people have loaded: the first time Mane comes near)
  private dress() {
    if (this.nino) return;
    this.nino = makeNino(this.fit);
    this.cart.model.root.add(this.nino.root);
    const p = this.cart.seats.drive; this.nino.root.position.set(p.x, p.y, p.z); this.nino.root.rotation.set(0, 0, 0);
    this.pose(true);
  }
  setFit(f: Fit) { this.fit = f; if (this.nino) { this.nino.root.removeFromParent(); this.nino = null; } this.dress(); }
  private posed: string = '';
  private pose(driving: boolean) {
    if (!this.nino) return;
    const clip = driving ? 'Driving_Loop' : 'Sitting_Talking_Loop';
    if (clip === this.posed) return;
    this.posed = clip;
    if ((this.nino as Rig & { human?: HumanState }).human) playHuman(this.nino, clip);
    else { this.nino.legL.rotation.x = this.nino.legR.rotation.x = -1.4; this.nino.armL.rotation.x = this.nino.armR.rotation.x = driving ? -1.1 : -0.3; }
  }

  // on foot: the prompt and what pressing it does
  interact(x: number, z: number): { label: string; run: () => void } | null {
    if (this.h.riding()) return null;
    const d = Math.hypot(x - this.veh.x, z - this.veh.z);
    if (d > (this.v > 1 ? 9 : 4.2)) return null;
    return { label: this.v > 1 && !this.hailed ? 'HAIL THE ACTIVATION STATION' : 'RIDE WITH NINO', run: () => this.hail() };
  }
  hail() {
    if (this.v < 1) { this.boardNow(); return; }
    this.hailed = true;
    this.h.say('NINO', NINO_LINES.hail[Math.floor(Math.random() * NINO_LINES.hail.length)], () => this.head(), 2200);
  }
  private head() { return new THREE.Vector3(this.veh.x, 2.5, this.veh.z); }
  boardNow() {
    this.hailed = false; this.v = 0; this.seat = 'front'; this.dest = null; this.wait = Math.max(this.wait, 1);
    this.h.board();
    this.veh.doorT = 0;
    Sound.sfx('select', 0.4);
    this.h.toast('ACTIVATION STATION', 'NINO\'S GOT YOU. PICK A STOP · JUMP SWITCHES SEATS · HORN SKIPS AHEAD', 3200);
    this.h.say('NINO', NINO_LINES.ask, () => this.head(), 3600);
    this.openMenu();
  }

  // ---------- the "where to" card
  private openMenu() {
    this.closeMenu();
    const el = document.createElement('div'); el.id = 'ninoBox';
    el.style.cssText = 'position:fixed;left:50%;bottom:18%;transform:translateX(-50%);z-index:40;background:rgba(10,16,34,0.92);border:3px solid #5ce1ff;border-radius:14px;padding:10px 14px;font:900 14px "Arial Black",Impact,sans-serif;color:#fff;text-align:center;min-width:260px;box-shadow:0 6px 24px rgba(0,0,0,0.5)';
    const rows = ROWS.map((d, i) => `<button data-d="${i}" style="display:block;width:100%;margin:6px 0;padding:9px 10px;border-radius:9px;border:2px solid #2f6fae;background:#10284a;color:${d ? '#fff' : '#9fd8ee'};font:inherit;cursor:pointer;touch-action:manipulation">${i + 1} · ${d ?? 'JUST CRUISING'}</button>`).join('');
    el.innerHTML = `<div style="color:#5ce1ff;font-size:11px;letter-spacing:1px">NINO · ACTIVATION STATION</div><div style="margin:4px 0 6px;font-size:16px">${NINO_LINES.ask}</div>${rows}<div style="color:#9fd8ee;font-size:10px;margin-top:4px">UP/DOWN + E OR TAP · NUMBER KEYS</div>`;
    document.body.appendChild(el);
    el.querySelectorAll<HTMLElement>('[data-d]').forEach((b) => {
      const go = (e: Event) => { e.preventDefault(); e.stopPropagation(); this.choose(ROWS[+b.dataset.d!]); };
      b.addEventListener('click', go); b.addEventListener('touchend', go);
    });
    this.menu = el; this.pick = 0; this.mark();
    this.keyH = (e: KeyboardEvent) => { const n = +e.key - 1; if (Number.isInteger(n) && n >= 0 && n < ROWS.length) { e.preventDefault(); this.choose(ROWS[n]); } };
    addEventListener('keydown', this.keyH);
  }
  private mark() {
    this.menu?.querySelectorAll<HTMLElement>('[data-d]').forEach((b, i) => { b.style.background = i === this.pick ? '#2f6fae' : '#10284a'; b.style.borderColor = i === this.pick ? '#5ce1ff' : '#2f6fae'; });
  }
  closeMenu() {
    this.menu?.remove(); this.menu = null;
    if (this.keyH) removeEventListener('keydown', this.keyH); this.keyH = null;
  }
  private stickT = 0;
  choose(d: Dest | null) {
    this.closeMenu();
    this.dest = d;
    this.wait = Math.min(this.wait, 1.2);
    if (!d) { this.h.say('NINO', 'COOL, WE CRUISING. SAY THE WORD WHEN YOU WANT OFF.', () => this.head(), 2600); this.h.toast('JUST CRUISING', 'E: OFF AT THE NEXT STOP · HORN: PICK A STOP · JUMP: SWITCH SEATS', 2600); return; }
    // the long lap is the only one through South Main
    if (d === 'SOUTH MAIN' && this.lapI === 0) this.switchLap(1);
    const at = this.lap.stops[d], L = this.lap.L, a = at === undefined ? Infinity : ((at - this.s) % L + L) % L;
    if (a < 12 || a > L - 12) { this.served = d; this.h.say('NINO', 'YOU ALREADY HERE, MANE. WE\'LL TAKE THE LONG WAY ROUND.', () => this.head(), 2600); }
    else this.h.say('NINO', NINO_LINES.go[d], () => this.head(), 2600);
  }
  private switchLap(i: number) {
    if (i === this.lapI) return;
    let ns = nearestS(this.laps[i], this.veh.x, this.veh.z, 12);
    if (ns === null) return; // not on the shared part of the two laps: try again later
    // right at the seam (the start and the end are the same spot): keep counting from the start
    if (ns > this.laps[i].L - 20 && this.s < 20) ns = this.s;
    this.lapI = i; this.s = ns;
  }

  // ---------- riding: Mane on his seat, the buttons
  ride(mane: Rig, dt: number) {
    if (this.menu) {
      this.stickT -= dt;
      const y = Input.y;
      if (Math.abs(y) > 0.5 && this.stickT <= 0) { this.pick = (this.pick + (y > 0 ? 1 : -1) + ROWS.length) % ROWS.length; this.stickT = 0.25; this.mark(); Sound.sfx('blip', 0.2); }
      if (Math.abs(y) < 0.2) this.stickT = 0;
      if (Input.consume('action') || Input.consume('jump')) this.choose(ROWS[this.pick]);
    } else {
      if (Input.consume('jump')) { this.seat = this.seat === 'front' ? 'back' : 'front'; Sound.sfx('land', 0.3); this.h.toast(this.seat === 'back' ? 'BACK SEAT' : 'FRONT SEAT', this.seat === 'back' ? 'RIDING BACKWARD. BEST VIEW IN THE CITY.' : 'UP FRONT WITH NINO', 1400); }
      if (Input.consume('action')) {
        if (this.v < 1.2) this.leave();
        else if (!this.dest) { this.dest = this.nextStop(); this.h.say('NINO', 'I\'LL LET YOU OFF AT THE NEXT STOP.', () => this.head(), 2200); }
        else this.h.toast('HOLD UP', 'NINO WILL STOP. PRESS AGAIN WHEN THE CART STOPS.', 1400);
      }
      // HORN: skip ahead to the stop he picked; just cruising, it brings back the card
      if (Input.consume('horn')) { if (this.dest) this.skip(); else { this.v = Math.min(this.v, 2); this.openMenu(); } }
    }
    // Mane on his seat (front: beside NINO; back: the rear-facing bench)
    const p = this.seat === 'front' ? this.cart.seats.front : this.cart.seats.back;
    const fx = Math.sin(this.veh.yaw), fz = Math.cos(this.veh.yaw);
    mane.root.visible = true;
    // across (+x) is to the left of the way it faces
    mane.root.position.set(this.veh.x + fz * p.x + fx * p.z, this.veh.y + p.y - 0.18, this.veh.z - fx * p.x + fz * p.z);
    mane.root.rotation.set(0, this.veh.yaw + (this.seat === 'back' ? Math.PI : 0), 0, 'YXZ');
    mane.body.rotation.set(0, 0, 0);
    mane.legL.rotation.x = mane.legR.rotation.x = -1.45;
    mane.armL.rotation.x = -0.5; mane.armR.rotation.x = this.seat === 'back' ? -2.2 : -0.5; // the back seat: a hand up on the grab bar
  }
  private nextStop(): Dest {
    let best: Dest = 'COURT SQUARE', bd = Infinity;
    for (const d of DESTS) { const s = this.lap.stops[d]; if (s === undefined) continue; const ahead = ((s - this.s) % this.lap.L + this.lap.L) % this.lap.L; if (ahead > 8 && ahead < bd) { bd = ahead; best = d; } }
    return best;
  }
  leave() {
    this.closeMenu();
    this.h.getOff();
    this.dest = null; this.wait = Math.max(this.wait, 3);
    this.h.say('NINO', NINO_LINES.off, () => this.head(), 2200);
  }
  // fast travel: straight to the stop (the street goes by in a blink)
  skip() {
    const d = this.dest ?? this.nextStop();
    this.dest = d;
    if (d === 'SOUTH MAIN') this.switchLap(1);
    const s = this.lap.stops[d]; if (s === undefined) return;
    this.s = s - 0.5; this.v = 0; this.served = null;
    const at = lapAt(this.lap, this.s); this.yaw = at.yaw;
    this.place(at, 0);
    this.h.toast('SKIPPED AHEAD', `NINO KNOWS THE SHORTCUTS · ${d}`, 1600);
  }

  // ---------- each frame
  step(dt: number) {
    const lap = this.lap, riding = this.h.riding();
    if (!riding && this.menu) this.closeMenu();
    if (!riding && this.dest) this.dest = null;
    const m = this.h.maneAt(), far = Math.hypot(m.x - this.veh.x, m.z - this.veh.z);
    if (far < 260) this.dress();
    // the next place it stops along the lap: Mane's pick when he's aboard, else every stop
    const ahead = (s: number) => ((s - this.s) % lap.L + lap.L) % lap.L;
    let stopD: Dest | null = null, toStop = Infinity;
    for (const d of DESTS) {
      const s = lap.stops[d]; if (s === undefined) continue;
      if (this.dest && d !== this.dest) continue;
      if (!this.dest && riding) continue; // just cruising with him: no stops till he picks one or asks off
      if (d === this.served) { if (ahead(s) < lap.L - 10 && ahead(s) > 10) this.served = null; continue; }
      const a = ahead(s); if (a < toStop) { toStop = a; stopD = d; }
    }
    // somebody flagged it down: pull over right here
    const foot = this.h.maneFoot();
    if (this.hailed) { if (!foot || Math.hypot(foot.x - this.veh.x, foot.z - this.veh.z) > 14) this.hailed = false; else toStop = Math.min(toStop, Math.max(0.3, this.v * this.v / 6)); }
    if (this.wait > 0) {
      this.wait -= dt; this.v = 0;
      if (this.menu) this.wait = Math.max(this.wait, 0.5); // he waits for Mane to pick
    } else {
      // in the way: people, Mane, cars, the trolley, the police
      const look = Math.max(4, this.v * this.v / 6 + 2.5);
      if (far < 300) this.shoo(dt);
      const block = far < 300 ? this.blocked(look) : 0;
      this.why = block;
      this.held = block ? this.held + dt : 0;
      // a car that won't move gets a beep, then he eases on around it; a person, he waits on
      const ignoreCars = this.held > 9 && block === 1;
      let want = block && !ignoreCars ? 0 : 7.2;
      if (block === 2 && this.held > 4 && Math.floor(this.held / 3) !== Math.floor((this.held - dt) / 3)) Sound.sfx('horn', 0.2, 1.8);
      // slower through the corners
      const ahd = lapAt(lap, this.s + 8), dy = Math.abs(angle(ahd.yaw - this.yaw));
      want = Math.min(want, dy > 1.2 ? 2.4 : dy > 0.5 ? 4 : 7.2);
      if (toStop < Infinity) want = Math.min(want, Math.max(0.8, Math.sqrt(2 * 2.2 * Math.max(0, toStop - 0.3))));
      if (ignoreCars && !block) this.held = 0;
      this.v += Math.max(-7 * dt, Math.min(2.2 * dt, want - this.v));
      const st = this.v * dt;
      if (toStop < Infinity && st >= toStop - 0.15 && (stopD || this.hailed)) {
        this.s += toStop; this.v = 0;
        if (this.hailed) { this.wait = 6; }
        else if (stopD) { this.served = stopD; this.arrive(stopD, riding); }
      } else this.s += st;
      if (this.s >= lap.L) {
        // round the lap again: every other one goes down South Main
        // (both laps start at the same spot, Main at Jefferson, so the distance carries straight over)
        this.s -= lap.L;
        if (!this.dest) this.lapI = this.lapI === 0 ? 1 : 0;
      }
    }
    const at = lapAt(this.lap, this.s);
    const dyaw = angle(at.yaw - this.yaw);
    this.yaw += dyaw * Math.min(1, dt * 6);
    this.steer += (Math.max(-0.5, Math.min(0.5, dyaw * 2)) - this.steer) * Math.min(1, dt * 5);
    this.place(at, dt);
    // a hailed cart stopped by Mane: he climbs in
    if (this.hailed && this.v < 0.3 && foot && Math.hypot(foot.x - this.veh.x, foot.z - this.veh.z) < 6) { this.boardNow(); }
    // NINO's pose: driving when it rolls, talking when it waits
    this.pose(this.v > 0.4 || (riding && !this.menu));
    // chatter: a word to Mane walking by, and now and then on a ride
    if (!riding && foot && far < 8 && performance.now() > this.saidHail) { this.saidHail = performance.now() + 45000; this.h.say('NINO', NINO_LINES.hail[Math.floor(Math.random() * NINO_LINES.hail.length)], () => this.head(), 2200); }
    if (riding) this.h.hydrate(dt * 0.6);
    if (riding && !this.menu) { this.chatT -= dt; if (this.chatT <= 0) { this.chatT = 25 + Math.random() * 20; this.h.say('NINO', NINO_LINES.chat[Math.floor(Math.random() * NINO_LINES.chat.length)], () => this.head(), 2800); } }
    // the lights: on from dusk to dawn, a slow twinkle
    const hr = this.h.hour(), night = hr >= 18.5 || hr < 6.5;
    this.cart.lights.visible = night && far < 400;
    if (this.cart.glow) this.cart.glow.intensity = night ? 1.6 : 0;
    if (night && far < 120) {
      this.twinkle += dt;
      if (this.twinkle > 0.45) {
        this.twinkle = 0;
        const b = this.cart.bulbs, c = new THREE.Color(), n = b.count, phase = Math.floor(performance.now() / 450);
        for (let i = 0; i < n; i++) b.setColorAt(i, c.set(BULB_C[i % BULB_C.length]).multiplyScalar((i + phase) % 5 === 0 ? 0.55 : 1.6));
        if (b.instanceColor) b.instanceColor.needsUpdate = true;
      }
    }
    this.cart.model.root.visible = far < 700;
  }
  private place(at: { x: number; z: number; yaw: number }, dt: number) {
    const v = this.veh;
    v.x = at.x; v.z = at.z; v.yaw = this.yaw; v.v = this.v; v.y = 0; v.pitch = 0; v.roll = 0;
    for (const w of this.cart.model.wheels) w.rotation.x += this.v * dt / 0.36;
    for (const f of this.cart.steer) f.rotation.y = this.steer;
  }
  private arrive(d: Dest, riding: boolean) {
    if (riding && this.dest === d) {
      this.wait = 2.5;
      this.h.say('NINO', NINO_LINES.there[Math.floor(Math.random() * NINO_LINES.there.length)], () => this.head(), 2600);
      this.wait = 8; // he waits a moment for Mane to hop off; stay on and it's a cruise
      this.h.toast(d, 'PRESS E TO HOP OFF · STAY ON TO KEEP CRUISING', 3000);
      Sound.sfx('ding', 0.4, 1.4);
      this.dest = null;
    } else this.wait = 7;
  }
  // people see it coming down the Mall: anybody in its lane in the next 20 m steps aside to the nearer side (a quick
  // hop when it's right on them), with a beep-beep. Somebody lying in the street is waited on
  private beepT = 0;
  private shoo(dt: number) {
    const v = this.veh, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    let any = false;
    for (const p of this.h.people()) {
      if (!p.rig || (p.down ?? 0) > 0 || (p.hop ?? 0) > 0 || !p.rig.root.visible) continue;
      const dx = p.x - v.x, dz = p.z - v.z, f = dx * fx + dz * fz, sd = dx * fz - dz * fx;
      if (f < 0 || f > 20 || Math.abs(sd) > 1.9) continue;
      any = true;
      const ss = Math.sign(sd) || 1, k = (f < 6 ? 3.4 : 2.4) * dt;
      // right on them: a quick hop clear (the street people's own dodge)
      if (f < 6 && Math.abs(sd) < 1.5 && this.v > 1 && p.hop !== undefined) { p.hop = 0.5; p.hopX = fz * ss * 5; p.hopZ = -fx * ss * 5; continue; }
      p.x += fz * ss * k; p.z -= fx * ss * k;
      if (p.yaw !== undefined) { p.yaw = Math.atan2(fz * ss, -fx * ss); p.rig.root.rotation.y = p.yaw; }
      p.rig.root.position.x = p.x; p.rig.root.position.z = p.z;
    }
    this.beepT -= dt;
    if (any && this.beepT <= 0 && this.v > 0.5) { this.beepT = 4; Sound.sfx('horn', 0.15, 2.2); }
  }
  // 0: clear, 1: a car, 2: a person
  private blocked(look: number): 0 | 1 | 2 {
    const v = this.veh, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), hl = 2.1, hw = 0.72;
    const inPath = (x: number, z: number, along: number, across: number) => {
      const dx = x - v.x, dz = z - v.z, f = dx * fx + dz * fz;
      return f + along > hl - 0.3 && f - hl - along < look && Math.abs(dx * fz - dz * fx) < hw + across;
    };
    for (const p of this.h.people()) if (inPath(p.x, p.z, 0.35, 0.4) && !(p.hop && p.hop > 0)) return 2;
    for (const b of this.h.cars()) {
      if (b.x === v.x && b.z === v.z) continue;
      const ca = Math.abs(Math.sin(b.yaw) * fx + Math.cos(b.yaw) * fz), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
      if (inPath(b.x, b.z, b.hl * ca + b.hw * sa, b.hl * sa + b.hw * ca)) return 1;
    }
    return 0;
  }
}
function angle(a: number) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
