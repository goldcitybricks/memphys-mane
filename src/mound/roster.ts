// The MEMPHYS roster: 62 vehicle slots in 12 categories (Jack's list, 2026-11-29). Every slot has an original
// MEMPHYS name, its own look, a job (how it drives, or what it does) and the places and hours it turns up.
// The slots fill in stage by stage: `built` ones are in the game, the rest are planned and stay out of the streets.
// Shared bases are fine (Backbeat → Backbeat Six), but each variant gets one difference you can see or feel.
import * as THREE from 'three';
import { makeCar, optimizeCar, type CarModel, type CarStyle } from './models';
import { rng, signTex } from './textures';

export type Cat = 'SPORTS' | 'SUV' | 'VAN' | 'COMPACT' | 'SEDAN' | 'INDUSTRIAL' | 'SERVICE' | 'MISC' | 'EMERGENCY' | 'BOAT' | 'CREW' | 'AIR';
export const CAT_NAMES: Record<Cat, string> = {
  SPORTS: 'SPORTS CAR', SUV: 'SUV & OFF-ROAD', VAN: 'VAN', COMPACT: 'COUPE & COMPACT', SEDAN: 'SEDAN, WAGON & LIMO', INDUSTRIAL: 'INDUSTRIAL',
  SERVICE: 'PUBLIC SERVICE', MISC: 'MISCELLANEOUS', EMERGENCY: 'GOVERNMENT & EMERGENCY', BOAT: 'BOAT', CREW: 'CREW & FLEET', AIR: 'AIRCRAFT',
};
// how it drives. top/accel in m/s and m/s², turn = how quick it turns in, grip = how hard the tires hold (less = more
// slide), tough = how much a crash hurts it, brake = how hard it stops (1 = normal), loose = how far the tail steps
// out on the throttle (0 = never)
export interface Handling { top: number; accel: number; turn: number; grip: number; tough: number; brake?: number; loose?: number }
// where and when it turns up: a base weight in traffic and at the curb, then multipliers by district, by street
// name and by the hour
export interface Haunt { traffic?: number; parked?: number; zones?: Record<string, number>; roads?: [RegExp, number][]; day?: number; night?: number; late?: number }
export interface Spec {
  id: string; name: string; cat: Cat;
  built: boolean; // in the game yet?
  base: CarStyle['kind']; // the shared body it's built on
  paints: string[]; // the colors it comes in
  tip: string; // what it's like, for the toast when you get in
  h: Handling;
  where?: Haunt;
  hidden?: boolean; // a technical slot: never in traffic or on the RIDES list
  ride?: boolean; // false for the ones you can't drive (background aircraft, the wrecked plane)
  make?: (style: CarStyle, seed: number) => CarModel; // the model, when it's more than its base with a coat of paint
}

// ---------- the models

const lam = (c: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; };
let tagTex: THREE.Texture | null = null;
// a paper DRIVE OUT tag where the plate goes (the dealer's paper plate, a Memphis classic)
function driveOutTag(c: CarModel, y: number) {
  tagTex ??= signTex('DRIVE OUT', '#f4f0e2', '#c8202a', { w: 128, h: 64, border: '#2a2a30' });
  const t = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.26), new THREE.MeshStandardMaterial({ map: tagTex, roughness: 0.9 }));
  t.rotation.y = Math.PI; t.position.set(0, y, -c.length / 2 - 0.115); c.root.add(t);
}
// hubcaps that don't match: one chrome, one white, one gold, one missing (bare black steel)
function mismatchedCaps(c: CarModel, seed: number) {
  const caps = [lam('#e0e0e8', { metalness: 1, roughness: 0.2 }), lam('#f2f2ee', { roughness: 0.4 }), lam('#c8a040', { metalness: 0.8, roughness: 0.3 }), lam('#1a1a1e', { roughness: 0.8 })];
  const R = rng(seed * 31 + 7);
  const order = [0, 1, 2, 3].sort(() => R() - 0.5);
  c.wheels.forEach((w, i) => {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.3, 14).rotateZ(Math.PI / 2), caps[order[i % 4]]);
    w.add(cap);
  });
}

// TURNKEY: the cheap little economy car. Short, narrow, tall glass, mismatched hubcaps, often a paper DRIVE OUT tag
function makeTurnkey(style: CarStyle, seed: number) {
  const c = makeCar({ ...style, kind: 'sedan', prof: { L: 3.95, W: 1.7, base: 0.3, belt: 0.9, hood: [0.84, 0.82], cabin: [-1.55, -1.25, 0.25, 0.95], roof: 1.46, trunk: 0.88 }, wheel: 0.31 });
  mismatchedCaps(c, seed);
  if (seed % 3 !== 2) driveOutTag(c, 0.62);
  // a dented, slightly different-colored replacement door on some of them
  if (seed % 4 === 1) c.root.add(box(0.03, 0.42, 0.95, lam(new THREE.Color(style.body).offsetHSL(0.04, -0.15, 0.08).getStyle(), { roughness: 0.7 }), c.width / 2 - 0.06, 0.62, 0.15));
  return optimizeCar(c);
}
// GATEWAY: the everyday compact sedan. Clean, predictable, everywhere
function makeGateway(style: CarStyle) {
  const c = makeCar({ ...style, kind: 'sedan', prof: { L: 4.55, W: 1.8, belt: 0.96, roof: 1.44, cabin: [-1.4, -0.95, 0.35, 1.25] } });
  // a body-colored lip on the trunk and a plate
  c.root.add(box(0.5, 0.12, 0.02, lam('#f2f2ee'), 0, 0.6, -c.length / 2 - 0.11));
  return optimizeCar(c);
}
// YARDHAND: the small, older work pickup. Boards, cones and a toolbox in the bed, a ladder rack on some
function makeYardhand(style: CarStyle, seed: number) {
  const c = makeCar({ ...style, kind: 'pickup', prof: { L: 4.75, W: 1.8, base: 0.44, belt: 1.05, hood: [1.0, 0.98], cabin: [-0.45, -0.35, 0.45, 1.0], roof: 1.7, trunk: 1.05 }, wheel: 0.37 });
  const bedZ = (-c.length / 2 + -0.45) / 2, y = 1.06;
  const wood = lam('#c8a060', { roughness: 0.9 }), cone = lam('#ff6a1a', { roughness: 0.6 }), white = lam('#f2f2f2');
  // two-by-fours hanging off the tailgate
  for (let i = 0; i < 3; i++) c.root.add(box(0.12, 0.08, 2.4, wood, -0.35 + i * 0.16, y + 0.05 + (i % 2) * 0.08, bedZ - 0.35));
  // traffic cones
  for (const [x, z] of [[0.45, bedZ + 0.35], [0.5, bedZ - 0.25]]) {
    const k = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 10), cone); k.position.set(x, y + 0.27, z); c.root.add(k);
    c.root.add(box(0.36, 0.04, 0.36, cone, x, y + 0.02, z));
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.08, 10), white); band.position.set(x, y + 0.3, z); c.root.add(band);
  }
  // a red toolbox across the front of the bed
  c.root.add(box(1.3, 0.32, 0.36, lam('#b82020', { metalness: 0.4, roughness: 0.4 }), 0, y + 0.16, -0.65));
  if (seed % 2) {
    // a ladder rack over the bed
    const steel = lam('#3a3a40', { metalness: 0.7, roughness: 0.4 });
    for (const z of [-0.6, -c.length / 2 + 0.25]) { c.root.add(box(0.06, 0.75, 0.06, steel, 0.8, y + 0.37, z), box(0.06, 0.75, 0.06, steel, -0.8, y + 0.37, z), box(1.66, 0.06, 0.06, steel, 0, y + 0.75, z)); }
  }
  return optimizeCar(c);
}
// BACKBEAT: the rear-drive muscle coupe. A long, broad hood with a scoop, the cabin pushed back, a ducktail
function makeBackbeat(style: CarStyle, seed: number) {
  const c = makeCar({ ...style, kind: 'coupe', prof: { L: 4.95, W: 1.92, base: 0.28, belt: 0.88, hood: [0.86, 0.85], cabin: [-1.45, -1.0, -0.15, 0.75], roof: 1.3, trunk: 0.9 }, wheel: 0.38 });
  const paint = lam(style.body, { metalness: 0.4, roughness: 0.3 });
  c.root.add(box(0.7, 0.12, 1.0, paint, 0, 0.92, 1.45)); // the hood scoop
  c.root.add(box(0.6, 0.04, 0.14, lam('#111114'), 0, 0.99, 1.95)); // its mouth
  c.root.add(box(1.7, 0.06, 0.2, paint, 0, 0.96, -c.length / 2 + 0.2)); // the ducktail
  // twin stripes on about half of them, over the hood, roof and trunk
  if (seed % 2 === 0) {
    const s = lam(seed % 4 === 0 ? '#f2f2ee' : '#141418', { roughness: 0.5 });
    for (const x of [-0.22, 0.22]) { c.root.add(box(0.16, 0.02, 1.75, s, x, 0.875, 1.6), box(0.16, 0.02, 0.85, s, x, 1.33, -0.57), box(0.16, 0.02, 0.8, s, x, 0.91, -2.0)); }
  }
  // fat rear tires
  for (const w of c.wheels) if (w.position.z < 0) w.scale.x = 1.25;
  return optimizeCar(c);
}
// HAULWELL: the full-size panel van. Blind sides behind the front doors, split rear doors, a roof rack on the work ones
function makeHaulwell(style: CarStyle, seed: number) {
  const c = makeCar({ ...style, kind: 'van', prof: { L: 5.5, W: 2.02, cabin: [-2.65, -2.6, 1.4, 1.95], roof: 2.15 } });
  const paint = lam(style.body, { metalness: 0.2, roughness: 0.4 });
  // sheet metal over the side glass behind the B pillar
  for (const sx of [-1, 1]) c.root.add(box(0.04, 0.95, 3.6, paint, sx * (c.width / 2 - 0.14), 1.6, -0.75));
  c.root.add(box(1.68, 0.95, 0.04, paint, 0, 1.6, -c.length / 2 + 0.06)); // the back glass
  c.root.add(box(0.02, 1.5, 0.02, lam('#111114'), 0, 1.15, -c.length / 2 - 0.11)); // the split in the rear doors
  if (seed % 3 === 0) {
    const steel = lam('#2a2a30', { metalness: 0.6, roughness: 0.4 });
    for (const z of [-2.2, -0.9, 0.4]) c.root.add(box(1.8, 0.06, 0.06, steel, 0, 2.27, z));
    for (const x of [-0.8, 0.8]) c.root.add(box(0.06, 0.06, 2.8, steel, x, 2.3, -0.9));
  } else {
    // a plain stripe down the side, the way a small business does it
    const s = lam(['#2a5bb8', '#c8202a', '#3a7a3a', '#f5c542'][seed % 4]);
    for (const sx of [-1, 1]) c.root.add(box(0.02, 0.14, 4.2, s, sx * (c.width / 2 + 0.005), 1.2, -0.3));
  }
  return optimizeCar(c);
}

// PORCHLIGHT: the lowrider. Long and low, a chopped roof, candy paint with a gold pinstripe, small wire wheels with
// whitewalls. The hydraulics (main.ts) lift the front and the back on their own; the wheels stay on the ground.
function makePorchlight(style: CarStyle, seed: number) {
  const c = makeCar({ ...style, kind: 'boxy', prof: { L: 5.6, W: 2.0, base: 0.24, belt: 0.86, hood: [0.84, 0.83], cabin: [-1.6, -1.2, 0.35, 1.15], roof: 1.3, trunk: 0.85 }, wheel: 0.31 });
  const gold = lam('#f5c542', { metalness: 0.8, roughness: 0.25 }), chrome = lam('#e8e8f0', { metalness: 1, roughness: 0.15 }), white = lam('#f4f4f0');
  for (const sx of [-1, 1]) c.root.add(box(0.02, 0.03, 5.0, gold, sx * (c.width / 2 + 0.005), 0.74, 0));
  c.root.add(box(1.5, 0.02, 1.4, lam(new THREE.Color(style.body).offsetHSL(0, 0, 0.12).getStyle(), { metalness: 0.5, roughness: 0.2 }), 0, 0.845, 1.9)); // a lighter panel on the hood
  // wire wheels: gold spokes and whitewalls on every wheel
  for (const w of c.wheels) {
    w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.27, 16).rotateZ(Math.PI / 2), white));
    w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.28, 14).rotateZ(Math.PI / 2), chrome));
    for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.36, 0.02), gold); sp.rotation.x = (i / 6) * Math.PI; w.add(sp); }
    w.userData.y0 = w.position.y;
  }
  // a chrome continental kit on the back of some
  if (seed % 2 === 0) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 16).rotateX(Math.PI / 2), chrome); t.position.set(0, 0.7, -c.length / 2 - 0.25); c.root.add(t); }
  const m = optimizeCar(c);
  m.root.userData.hydraulics = true;
  return m;
}
// ENGINE 9's body: a cab-forward fire engine. A tall glass cab up front, a red equipment body with silver roll-up
// compartment doors behind it, a gold band, a rear step. The ladder, light bar and roof cannon go on in city.ts.
export function makeEngine9Body() {
  const c = makeCar({ body: '#c8202a', roof: '#f2f2f2', kind: 'van', name: 'ENGINE 9', id: 'engine-9', prof: { L: 7.6, W: 2.3, base: 0.45, belt: 1.25, hood: [1.2, 1.15], cabin: [1.2, 1.3, 3.25, 3.55], roof: 2.55, trunk: 1.25 }, wheel: 0.5 });
  const red = lam('#c8202a', { metalness: 0.3, roughness: 0.35 }), alu = lam('#e4e8ee', { metalness: 0.6, roughness: 0.35 }), ink = lam('#2a2a30'), gold = lam('#f5c542', { metalness: 0.5 });
  c.root.add(box(c.width - 0.04, 1.25, 4.9, red, 0, 1.85, -1.3)); // the equipment body
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      c.root.add(box(0.03, 1.0, 1.4, alu, sx * (c.width / 2), 1.85, -3.1 + i * 1.6));
      for (let k = 0; k < 4; k++) c.root.add(box(0.035, 0.02, 1.38, ink, sx * (c.width / 2), 1.5 + k * 0.24, -3.1 + i * 1.6)); // roll-up slats
    }
    c.root.add(box(0.03, 0.16, 7.2, gold, sx * (c.width / 2 + 0.02), 1.05, -0.1));
  }
  c.root.add(box(c.width - 0.2, 0.08, 0.5, alu, 0, 0.55, -c.length / 2 - 0.25)); // the rear step
  c.root.add(box(0.55, 0.3, 0.05, lam('#f4f4f0'), 0, 1.0, c.length / 2 + 0.11)); // a white grille plate
  const m = optimizeCar(c);
  m.root.userData.roofY = 2.5;
  return m;
}
// CITY LOOP: the local bus. Long, flat-fronted, windows all down the side, a lit CITY LOOP sign, a door up front
let loopSign: THREE.Texture | null = null;
function makeCityLoop(style: CarStyle) {
  const c = makeCar({ ...style, kind: 'van', roof: '#f2f2f0', prof: { L: 11.4, W: 2.55, base: 0.42, belt: 1.25, hood: [1.25, 1.2], cabin: [-5.45, -5.5, 5.3, 5.35], roof: 3.0, trunk: 1.25 }, wheel: 0.5 });
  const paint = lam(style.body, { roughness: 0.4 });
  // window pillars down both sides, and the livery: a teal band and a gold pinstripe
  for (const sx of [-1, 1]) {
    for (let z = -4.6; z < 4.7; z += 1.55) c.root.add(box(0.06, 1.7, 0.16, paint, sx * (c.width / 2 - 0.14), 2.12, z));
    c.root.add(box(0.03, 0.34, 11.0, lam('#1c6f78'), sx * (c.width / 2 + 0.01), 0.95, 0));
    c.root.add(box(0.03, 0.05, 11.0, lam('#f5c542', { metalness: 0.5 }), sx * (c.width / 2 + 0.015), 0.72, 0));
  }
  // the front door, on the curb side (right)
  c.root.add(box(0.04, 2.2, 1.1, lam('#1a2230', { metalness: 0.8, roughness: 0.1 }), -c.width / 2 + 0.02, 1.55, 4.6));
  loopSign ??= signTex('CITY LOOP', '#141418', '#ffb020', { w: 256, h: 48 });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.32), new THREE.MeshBasicMaterial({ map: loopSign, toneMapped: false }));
  sign.position.set(0, 2.78, c.length / 2 + 0.13); c.root.add(sign);
  const back = sign.clone(); back.rotation.y = Math.PI; back.position.z = -c.length / 2 - 0.13; c.root.add(back);
  return optimizeCar(c);
}
// MUDLARK: the slow little fishing and work boat. A cream hull with a green stripe, a small wheelhouse, rods and a cooler
function makeMudlark(style: CarStyle): CarModel {
  const L = 5.2, W = 2.1;
  const root = new THREE.Group();
  const hullM = lam(style.body, { roughness: 0.45 }), green = lam('#2a6a3a'), wood = lam('#a8845a', { roughness: 0.9 });
  const sh = new THREE.Shape();
  sh.moveTo(-L / 2, 0.7); sh.lineTo(L / 2 - 0.8, 0.7); sh.quadraticCurveTo(L / 2, 0.75, L / 2, 0.45); sh.lineTo(L / 2 - 0.7, -0.1); sh.lineTo(-L / 2, -0.1); sh.closePath();
  const hg = new THREE.ExtrudeGeometry(sh, { depth: W, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 });
  hg.translate(0, 0, -W / 2); hg.rotateY(-Math.PI / 2);
  root.add(new THREE.Mesh(hg, hullM));
  root.add(box(W + 0.14, 0.14, L - 0.9, green, 0, 0.5, -0.2));
  root.add(box(W - 0.25, 0.06, L - 1.0, wood, 0, 0.66, -0.25));
  // the wheelhouse: a box with windows and a flat roof
  root.add(box(1.5, 1.1, 1.3, hullM, 0, 1.2, -0.1));
  root.add(box(1.52, 0.4, 1.32, new THREE.MeshStandardMaterial({ color: '#1a2230', metalness: 0.9, roughness: 0.06 }), 0, 1.45, -0.1));
  root.add(box(1.8, 0.08, 1.6, green, 0, 1.8, -0.1));
  root.add(box(0.5, 0.4, 0.4, lam('#2a8ad4'), 0.55, 0.88, -1.7)); // the cooler
  for (const sx of [-0.75, 0.75]) { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 2.4), lam('#2a2a30')); rod.position.set(sx, 1.6, -1.9); rod.rotation.x = -0.5; rod.rotation.z = sx * 0.4; root.add(rod); }
  root.add(box(0.36, 0.65, 0.36, lam('#1a1a1e'), 0, 0.7, -L / 2 - 0.12)); // the outboard
  const brake = new THREE.MeshStandardMaterial({ color: '#8a1010', emissive: '#600000', emissiveIntensity: 0.6, roughness: 0.2 });
  const hl = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshStandardMaterial({ color: '#fff8e0', emissive: '#fff3c8', emissiveIntensity: 0.6 })); hl.position.set(0, 1.9, 0.6); root.add(hl);
  root.add(box(0.1, 0.06, 0.04, brake, 0, 0.75, -L / 2 + 0.05));
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  root.userData.seat = 0.95;
  return { root, wheels: [], front: [hl], brake, length: L, width: W, style, top: 13, accel: 5 };
}

// ---------- the roster: 62 slots, in the order of Jack's list

const S = (id: string, name: string, cat: Cat, base: CarStyle['kind'], paints: string[], tip: string, h: Handling, more: Partial<Spec> = {}): Spec => ({ id, name, cat, base, paints, tip, h, built: false, ...more });
const BIG = { zones: { 'THE FAIRGROUNDS': 2 } };
export const ROSTER: Spec[] = [
  // Sports cars · 4
  S('bluff-v8', 'BLUFF V8', 'SPORTS', 'coupe', ['#c8202a', '#f5c542', '#1a1a22'], 'LOUD, LONG HOOD, LOOSE REAR. FEEL EVERY STAB OF THROTTLE', { top: 34, accel: 14, turn: 1.12, grip: 0.78, tough: 0.9, loose: 0.45 }, { where: { traffic: 0.4, roads: [[/Riverside/, 4]], night: 1.5 } }),
  S('velari', 'VELARI', 'SPORTS', 'coupe', ['#e8e8ee', '#ff7a1a', '#2a2a30'], 'LOW, WIDE, SHARP. MIND THE GARAGE RAMPS', { top: 36, accel: 15, turn: 1.3, grip: 1.25, tough: 0.7 }, { where: { traffic: 0.25, zones: { DOWNTOWN: 4, RIVERFRONT: 3 } } }),
  S('furnace-gt', 'FURNACE GT', 'SPORTS', 'coupe', ['#f5c542', '#8a1a1a'], 'THE FASTEST THING ON FOUR WHEELS. BRAKE EARLY', { top: 42, accel: 17, turn: 1.15, grip: 1.1, tough: 0.7, brake: 0.7 }, { where: { traffic: 0.05, night: 3 } }),
  S('sunliner', 'SUNLINER', 'SPORTS', 'coupe', ['#3a8ad4', '#e8d7a0', '#2a8a4a'], 'LIGHT OPEN ROADSTER. ROTATES QUICK, PLACES EASY', { top: 31, accel: 13, turn: 1.4, grip: 1.05, tough: 0.65 }, { where: { traffic: 0.4, zones: { 'OVERTON PARK': 3, MIDTOWN: 1.5 }, day: 1.5 } }),
  // SUVs and off-road · 3
  S('yardhand', 'YARDHAND', 'SUV', 'pickup', ['#e8e4d8', '#5a7a5a', '#8a3a2a', '#c8b088', '#4a5a7a', '#6a6a6e'], 'OLD WORK PICKUP. BOARDS, CONES AND TOOLS IN THE BED', { top: 23, accel: 8.5, turn: 0.95, grip: 0.9, tough: 1.3 },
    { built: true, make: makeYardhand, where: { traffic: 2, parked: 2, zones: { MIDTOWN: 2, 'THE FAIRGROUNDS': 2.5, 'COOPER-YOUNG': 2, 'ORANGE MOUND': 1.5 }, roads: [[/^Union Avenue/, 2]], day: 1.6, night: 0.4 } }),
  S('parkway-xl', 'PARKWAY XL', 'SUV', 'suv', ['#1a1a22', '#d8d8dc', '#5a2a2a'], 'BIG FAMILY SUV. SITS HIGH, LEANS IN THE TURNS', { top: 25, accel: 9, turn: 0.85, grip: 0.9, tough: 1.35 }, { where: { traffic: 1, parked: 1, ...BIG, zones: { 'OVERTON PARK': 2, 'THE FAIRGROUNDS': 2 } } }),
  S('delta-reserve', 'DELTA RESERVE', 'SUV', 'suv', ['#3a4a2a', '#c8b088'], 'CHUNKY TIRES, BIG CLEARANCE. GRASS AND ROUGH LOTS ARE FINE', { top: 24, accel: 9.5, turn: 0.9, grip: 0.95, tough: 1.6 }, { where: { traffic: 0.3 } }),
  // Vans · 8
  S('carpool', 'CARPOOL', 'VAN', 'van', ['#c8c8d0', '#5a2a2a', '#2a4a6a'], 'FRONT-DRIVE MINIVAN. LIGHT STEERING, SLIDING DOORS', { top: 24, accel: 8.5, turn: 0.95, grip: 1.0, tough: 1.1 }, { where: { traffic: 0.8, zones: { 'OVERTON PARK': 2.5 } } }),
  S('weekender', 'WEEKENDER', 'VAN', 'van', ['#e8d7a0', '#7a5a3a'], 'OLD PASSENGER VAN. SOFT, FLOATY, LOTS OF GLASS', { top: 21, accel: 7, turn: 0.75, grip: 0.8, tough: 1.3 }, { where: { traffic: 0.4, night: 2 } }),
  S('freezer-bell', 'FREEZER BELL', 'VAN', 'van', ['#f4f4f0'], 'ICE-CREAM TRUCK. STOP AND RING THE CHIME', { top: 19, accel: 6, turn: 0.75, grip: 0.9, tough: 1.2 }, { where: { traffic: 0.15, day: 2, night: 0 } }),
  S('bluffworks', 'BLUFFWORKS', 'VAN', 'van', ['#f4f4f0'], 'CONTRACTOR VAN. LADDERS UP TOP, A CREW AT THE JOB SITE', { top: 22, accel: 7.5, turn: 0.75, grip: 0.85, tough: 1.4 }, { where: { traffic: 0.5, day: 2, night: 0.2 } }),
  S('parcel-compact', 'PARCEL COMPACT', 'VAN', 'van', ['#f4f4f0', '#3a3a44'], 'SHORT CARGO VAN. FITS THE ALLEYS', { top: 23, accel: 8, turn: 0.95, grip: 0.95, tough: 1.15 }, { where: { traffic: 0.6 } }),
  S('haulwell', 'HAULWELL', 'VAN', 'van', ['#f2f2f0', '#f2f2f0', '#d8d0b8', '#8a8a90', '#2a3a5a', '#3a3a3e'], 'FULL-SIZE PANEL VAN. WIDE TURNS, HEAVY STOPS', { top: 22, accel: 7.5, turn: 0.72, grip: 0.85, tough: 1.45, brake: 0.75 },
    { built: true, make: makeHaulwell, where: { traffic: 1.5, parked: 1, zones: { 'SOUTH MAIN': 3, DOWNTOWN: 2, 'BEALE STREET': 1.5, MIDTOWN: 1.3 }, roads: [[/^Union Avenue/, 1.5]], day: 1.4, night: 0.5 } }),
  S('lockbox', 'LOCKBOX', 'VAN', 'van', ['#5a6a5a'], 'ARMORED CASH TRUCK. HEAVY DOORS, SLOW OFF THE LINE', { top: 21, accel: 5, turn: 0.7, grip: 0.9, tough: 2.4 }, { where: { traffic: 0.15, zones: { DOWNTOWN: 3 }, day: 2, night: 0 } }),
  S('pocket-circuit-van', 'POCKET CIRCUIT VAN', 'VAN', 'van', ['#7a3ab8'], 'HOBBY VAN. PARK IT AT THE LOT TO RUN THE RC CAR', { top: 22, accel: 7.5, turn: 0.8, grip: 0.9, tough: 1.2 }, { where: { traffic: 0.1 } }),
  // Coupes and compacts · 5
  S('sunday-classic', 'SUNDAY CLASSIC', 'COMPACT', 'boxy', ['#e8d7a0', '#5a2a4a', '#2a4a3a'], 'LONG PERSONAL-LUXURY COUPE. SOFT, SLOW AND SATISFYING', { top: 26, accel: 9, turn: 0.85, grip: 0.8, tough: 1.4 }, { where: { traffic: 0.6, parked: 1 } }),
  S('levee-coupe', 'LEVEE COUPE', 'COMPACT', 'coupe', ['#8a8a6a', '#3a5a8a', '#a83a2a'], 'BOXY CHEAP TWO-DOOR. SOMEBODY\'S FAVORITE FIRST CAR', { top: 26, accel: 9.5, turn: 1.1, grip: 0.95, tough: 0.95, brake: 0.8 }, { where: { traffic: 0.8, parked: 1 } }),
  S('turnkey', 'TURNKEY', 'COMPACT', 'sedan', ['#b8a888', '#8a2a2a', '#5a6a5a', '#c8c0a8', '#4a5a7a', '#9a9aa0', '#6a4a3a'], 'CHEAP LITTLE ECONOMY CAR. EASY TO PARK, EASY TO REPLACE', { top: 24, accel: 9, turn: 1.15, grip: 1.0, tough: 0.8 },
    { built: true, make: makeTurnkey, where: { traffic: 3, parked: 3, zones: { 'ORANGE MOUND': 2, MIDTOWN: 1.5, 'MEDICAL DISTRICT': 1.4 }, roads: [[/^Union Avenue/, 2.5], [/Lamar|Airways|Park Avenue/, 1.6]] } }),
  // the rare staged Turnkey: pop the trunk and it's packed with open 24-can trays of MEMPHYS Water (Jack's call)
  S('turnkey-afterhours', 'TURNKEY AFTERHOURS', 'COMPACT', 'sedan', ['#4a4a50'], 'DRIVES LIKE A TURNKEY. THE TRUNK IS FULL OF MEMPHYS WATER CASES', { top: 24, accel: 9, turn: 1.15, grip: 1.0, tough: 0.8 }, { where: { traffic: 0 } }),
  S('backbeat', 'BACKBEAT', 'COMPACT', 'coupe', ['#7a3a1a', '#1a3a2a', '#c8a020', '#26262c', '#8a1a1a', '#2a3a6a'], 'REAR-DRIVE MUSCLE. PUSH IT AND THE TAIL COMES AROUND', { top: 32, accel: 13, turn: 1.1, grip: 0.74, tough: 1.1, loose: 0.55 },
    { built: true, make: makeBackbeat, where: { traffic: 1.3, parked: 1.2, zones: { 'OVERTON SQUARE': 1.6, 'BEALE STREET': 1.4 }, night: 2.6, late: 3.2 } }),
  // Sedans, wagons and limos · 4
  S('gateway', 'GATEWAY', 'SEDAN', 'sedan', ['#b8b8c0', '#f0f0ee', '#2a3a5a', '#c8b898', '#5a5a62', '#6a2a2a', '#2a2a30'], 'THE EVERYDAY SEDAN. PREDICTABLE, EVERYWHERE', { top: 27, accel: 10, turn: 1.0, grip: 1.05, tough: 1.0 },
    { built: true, make: makeGateway, where: { traffic: 4, parked: 3, zones: { DOWNTOWN: 1.3, 'MEDICAL DISTRICT': 1.5, CROSSTOWN: 1.3 } } }),
  S('longroof', 'LONGROOF', 'SEDAN', 'boxy', ['#8a6a4a', '#5a7a8a', '#e8e0c8'], 'OLD STATION WAGON. EASYGOING, ROOM IN THE BACK', { top: 25, accel: 8.5, turn: 0.9, grip: 0.9, tough: 1.2 }, { where: { traffic: 0.6, parked: 1 } }),
  S('executive', 'EXECUTIVE', 'SEDAN', 'sedan', ['#1a1a22', '#5a5a62', '#e8e8ee'], 'UPSCALE FOUR-DOOR. COMPOSED AND QUICK', { top: 30, accel: 12, turn: 1.05, grip: 1.1, tough: 1.1 }, { where: { traffic: 0.6, zones: { DOWNTOWN: 3, RIVERFRONT: 2 } } }),
  S('marquee', 'MARQUEE', 'SEDAN', 'boxy', ['#1a1a22', '#f4f4f0'], 'STRETCH LIMO. PLAN YOUR TURNS', { top: 25, accel: 8, turn: 0.55, grip: 0.9, tough: 1.4 }, { where: { traffic: 0.1, zones: { 'BEALE STREET': 4, DOWNTOWN: 3 }, night: 3 } }),
  // Industrial · 4
  S('iron-deck', 'IRON DECK', 'INDUSTRIAL', 'truck', ['#2a5bb8', '#c8202a'], 'OPEN-DECK RIG FOR THE BIG STUFF', { top: 20, accel: 5.5, turn: 0.6, grip: 0.8, tough: 2.0 }, { where: { traffic: 0.3, zones: { 'THE FAIRGROUNDS': 2 }, day: 2, night: 0.1 } }),
  S('hubrunner', 'HUBRUNNER', 'INDUSTRIAL', 'truck', ['#e8e8ee', '#2a2a30'], 'HIGHWAY TRACTOR. STRONG PULL, HUGE TURNING CIRCLE', { top: 24, accel: 6, turn: 0.5, grip: 0.8, tough: 2.2 }, { where: { traffic: 0.2, roads: [[/Interstate|Crump|Lamar/, 4]] } }),
  S('dockhand', 'DOCKHAND', 'INDUSTRIAL', 'truck', ['#e8e8ee'], 'MEDIUM BOX TRUCK. THINK BEFORE THE DRIVEWAY', { top: 21, accel: 6.5, turn: 0.62, grip: 0.8, tough: 1.9 }, { where: { traffic: 0.6, day: 1.5 } }),
  S('crossdock', 'CROSSDOCK', 'INDUSTRIAL', 'truck', ['#e8e8ee'], 'BIG BOX TRUCK. TALL, LONG STOPS', { top: 20, accel: 5.5, turn: 0.55, grip: 0.8, tough: 2.1, brake: 0.7 }, { where: { traffic: 0.3, day: 1.5 } }),
  // Public service · 7
  S('meter-king', 'METER KING', 'SERVICE', 'sedan', ['#f5c542'], 'THE REWARD CAB. TOUGHER, QUICKER, GOLD ROOF LIGHT', { top: 31, accel: 12, turn: 1.05, grip: 1.05, tough: 1.6 }, { where: { traffic: 0 } }),
  S('city-loop', 'CITY LOOP', 'SERVICE', 'truck', ['#f2f2f0'], 'LOCAL BUS. RUN THE LOOP: PULL UP AT EACH STOP AND LET THEM ON', { top: 18, accel: 4.5, turn: 0.5, grip: 0.85, tough: 2.2, brake: 0.8 }, { built: true, make: makeCityLoop, where: { traffic: 0 } }),
  S('corner-cab', 'CORNER CAB', 'SERVICE', 'boxy', ['#f5c542'], 'OLD BULKY TAXI. SLOW STEERING, SOFT RIDE', { top: 25, accel: 8.5, turn: 0.82, grip: 0.85, tough: 1.4 }, { where: { traffic: 0.4, night: 2.5 } }),
  S('gate-shuttle', 'GATE SHUTTLE', 'SERVICE', 'truck', ['#2a5bb8'], 'EVENT COACH. PICK UP A GROUP, DROP THEM AT THE GATE', { top: 22, accel: 5, turn: 0.48, grip: 0.85, tough: 2.2 }, { where: { traffic: 0 } }),
  S('yellow-fare', 'YELLOW FARE', 'SERVICE', 'sedan', ['#f5c542'], 'TAXI. SWITCH ON THE METER, TAKE A FARE', { top: 27, accel: 10, turn: 1.0, grip: 1.0, tough: 1.1 }, { where: { traffic: 0.7, zones: { DOWNTOWN: 2, 'BEALE STREET': 2 } } }),
  S('main-line-trolley', 'MAIN LINE TROLLEY', 'SERVICE', 'truck', ['#2a6a3a'], 'THE MAIN STREET TROLLEY. IT DRIVES ITSELF', { top: 12, accel: 2, turn: 0, grip: 1, tough: 3 }, { where: { traffic: 0 }, ride: false }),
  S('clean-sweep', 'CLEAN SWEEP', 'SERVICE', 'truck', ['#3a7a3a'], 'GARBAGE TRUCK. STOPS AT EVERY CURB', { top: 18, accel: 4.5, turn: 0.55, grip: 0.8, tough: 2.3 }, { where: { traffic: 0.3, day: 1, night: 0 } }),
  // Miscellaneous · 2
  S('sandskipper', 'SANDSKIPPER', 'MISC', 'coupe', ['#f5c542', '#ff6a1a'], 'OPEN-FRAME BUGGY. LONG SUSPENSION, BORN FOR DIRT', { top: 27, accel: 12, turn: 1.3, grip: 0.8, tough: 0.9 }, { where: { traffic: 0 } }),
  S('pocket-runner', 'POCKET RUNNER', 'MISC', 'coupe', ['#d42a2a'], 'THE LITTLE RC CAR. CURBS ARE CLIFFS', { top: 14, accel: 14, turn: 1.6, grip: 1.1, tough: 0.3 }, { where: { traffic: 0 } }),
  // Government and emergency · 8
  S('medic-one', 'MEDIC ONE', 'EMERGENCY', 'van', ['#f2f2f4'], 'AMBULANCE. LIGHTS, SIREN, A CREW THAT HELPS', { top: 26, accel: 9, turn: 0.8, grip: 0.9, tough: 1.5 }, { where: { traffic: 0 } }),
  S('reserve-hauler', 'RESERVE HAULER', 'EMERGENCY', 'truck', ['#4a5a3a'], 'HEAVY TROOP CARRIER. SLOW AND TALL', { top: 19, accel: 4.5, turn: 0.5, grip: 0.85, tough: 2.6 }, { where: { traffic: 0 } }),
  S('shield-van', 'SHIELD VAN', 'EMERGENCY', 'van', ['#1d2f66'], 'ARMORED RESPONSE VAN', { top: 24, accel: 8, turn: 0.72, grip: 0.9, tough: 2.2 }, { where: { traffic: 0 } }),
  S('slate-interceptor', 'SLATE INTERCEPTOR', 'EMERGENCY', 'sedan', ['#3a3e44'], 'UNMARKED PURSUIT SEDAN. HIDDEN LIGHTS, BIG PULL', { top: 34, accel: 14, turn: 1.1, grip: 1.1, tough: 1.3 }, { where: { traffic: 0 } }),
  S('engine-9', 'ENGINE 9', 'EMERGENCY', 'van', ['#c8202a'], 'FIRE ENGINE. HOLD FIRE FOR THE ROOF CANNON, HORN FOR THE SIREN', { top: 22, accel: 7, turn: 0.66, grip: 0.85, tough: 1.9, brake: 0.8 }, { built: true }),
  S('metro-patrol', 'METRO PATROL', 'EMERGENCY', 'sedan', ['#f4f4f6'], 'MARKED PATROL SEDAN', { top: 30, accel: 12, turn: 1.05, grip: 1.05, tough: 1.3 }, { built: true }),
  S('bastion', 'BASTION', 'EMERGENCY', 'truck', ['#4a5a3a'], 'TRACKED ARMOR. SLOW, HEAVY, UNSTOPPABLE', { top: 12, accel: 3, turn: 0.6, grip: 1.2, tough: 5 }, { where: { traffic: 0 } }),
  S('bastion-chassis', 'BASTION CHASSIS', 'EMERGENCY', 'truck', ['#4a5a3a'], 'TEST CHASSIS', { top: 12, accel: 3, turn: 0.6, grip: 1.2, tough: 5 }, { hidden: true, ride: false }),
  // Boats · 4
  S('backwater', 'BACKWATER', 'BOAT', 'boat', ['#3a4a3a'], 'RARE UTILITY LAUNCH', { top: 20, accel: 7, turn: 0.9, grip: 0.25, tough: 2 }),
  S('river-watch', 'RIVER WATCH', 'BOAT', 'boat', ['#f4f4f6'], 'FAST PATROL LAUNCH', { top: 26, accel: 10, turn: 0.95, grip: 0.25, tough: 2.2 }),
  S('mudlark', 'MUDLARK', 'BOAT', 'boat', ['#e8e0c8'], 'SLOW FISHING BOAT. EASY TO DOCK. STEER TO THE BANK TO GET OUT', { top: 13, accel: 5, turn: 1.0, grip: 0.3, tough: 2.2 }, { built: true, make: makeMudlark }),
  S('wake-breaker', 'WAKE BREAKER', 'BOAT', 'boat', ['#f4f4f6'], 'QUICK SPEEDBOAT. WIDE ARCS, BIG WAKE', { top: 28, accel: 11, turn: 0.85, grip: 0.2, tough: 1.6 }),
  // Crew and specialty fleet vehicles · 8 (fictional crews and companies, never a real neighborhood)
  S('switchyard-crew-cab', 'SWITCHYARD CREW CAB', 'CREW', 'pickup', ['#2a2a30'], 'LIFTED FOUR-DOOR PICKUP FOR A WORK CREW', { top: 25, accel: 9, turn: 0.8, grip: 0.9, tough: 1.7 }, { where: { traffic: 0.2 } }),
  S('backbeat-six', 'BACKBEAT SIX', 'CREW', 'coupe', ['#3a1a4a'], 'THE MEET-NIGHT BACKBEAT. LOWER, LOUDER, QUICKER', { top: 34, accel: 15, turn: 1.12, grip: 0.76, tough: 1.1, loose: 0.6 }, { where: { traffic: 0.15, night: 4, day: 0 } }),
  S('haulwell-long', 'HAULWELL LONG', 'CREW', 'van', ['#c8a020'], 'EXTENDED CREW VAN', { top: 21, accel: 7, turn: 0.62, grip: 0.85, tough: 1.5, brake: 0.7 }, { where: { traffic: 0.2 } }),
  S('executive-blackline', 'EXECUTIVE BLACKLINE', 'CREW', 'sedan', ['#0e0e12'], 'FLEET-TRIM EXECUTIVE. BETTER BRAKES, FIRMER RIDE', { top: 30, accel: 12, turn: 1.12, grip: 1.18, tough: 1.2, brake: 1.3 }, { where: { traffic: 0.15, zones: { DOWNTOWN: 3 } } }),
  S('press-and-fold', 'PRESS & FOLD', 'CREW', 'van', ['#bfe4ff'], 'LAUNDRY DELIVERY VAN. STOP AND GO', { top: 22, accel: 8, turn: 0.95, grip: 0.95, tough: 1.1 }, { where: { traffic: 0.2, day: 2, night: 0 } }),
  S('delta-cold-chain', 'DELTA COLD CHAIN', 'CREW', 'van', ['#f4f4f6'], 'REFRIGERATED SEAFOOD VAN. HEAR THE HUM', { top: 22, accel: 7.5, turn: 0.78, grip: 0.85, tough: 1.4 }, { where: { traffic: 0.2, day: 2, night: 0.2 } }),
  S('sunliner-club', 'SUNLINER CLUB', 'CREW', 'coupe', ['#f4f4f6'], 'THE CLUB SUNLINER. FIRMER, TWO-TONE, SPECIAL WHEELS', { top: 32, accel: 13.5, turn: 1.45, grip: 1.15, tough: 0.7 }, { where: { traffic: 0.05 } }),
  S('porchlight', 'PORCHLIGHT', 'CREW', 'boxy', ['#5a2a8a', '#1c6f78', '#8a1a3a', '#c8901e'], 'LOWRIDER. HOLD FIRE TO LIFT THE FRONT, SWAP TO LIFT THE BACK, BOTH TO HOP', { top: 24, accel: 8, turn: 0.85, grip: 0.85, tough: 1.3 },
    { built: true, make: makePorchlight, where: { traffic: 0.25, parked: 0.2, zones: { 'OVERTON SQUARE': 2, 'BEALE STREET': 2, 'COOPER-YOUNG': 1.5 }, day: 0.4, night: 2.5 } }),
  // Aircraft · 5
  S('parcel-heavy', 'PARCEL HEAVY', 'AIR', 'truck', ['#f4f4f6'], 'CARGO JET OVERHEAD', { top: 0, accel: 0, turn: 0, grip: 0, tough: 9 }, { ride: false }),
  S('fieldhopper', 'FIELDHOPPER', 'AIR', 'truck', ['#f5c542'], 'LITTLE PROP PLANE. SHORT, PLAYFUL HOPS', { top: 30, accel: 8, turn: 0.9, grip: 0.4, tough: 0.8 }),
  S('fieldhopper-hull', 'FIELDHOPPER HULL', 'AIR', 'truck', ['#a88a3a'], 'A WRECKED FIELDHOPPER', { top: 0, accel: 0, turn: 0, grip: 0, tough: 9 }, { ride: false }),
  S('channel-seven', 'CHANNEL SEVEN', 'AIR', 'truck', ['#2a5bb8'], 'NEWS HELICOPTER OVERHEAD', { top: 0, accel: 0, turn: 0, grip: 0, tough: 9 }, { ride: false }),
  S('metro-air', 'METRO AIR', 'AIR', 'truck', ['#1d2f66'], 'POLICE HELICOPTER', { top: 0, accel: 0, turn: 0, grip: 0, tough: 9 }, { ride: false }),
];
export const SPEC = new Map(ROSTER.map((s) => [s.id, s]));

// ---------- picking who's on the street

export interface Where { zone: string; road: string; hour: number }
// the district a point on the real map is in: the nearest district label (from real.ts)
export function nearestZone(zones: [string, number, number][], x: number, z: number) {
  let best = '', bd = Infinity;
  for (const [n, zx, zz] of zones) { const d = (zx - x) ** 2 + (zz - z) ** 2; if (d < bd) { bd = d; best = n; } }
  return best;
}
function weight(s: Spec, w: Where, k: 'traffic' | 'parked') {
  const H = s.where; if (!s.built || s.hidden || !H || !s.make) return 0;
  let v = H[k] ?? 0; if (v <= 0) return 0;
  v *= H.zones?.[w.zone] ?? 1;
  for (const [re, m] of H.roads ?? []) if (re.test(w.road)) { v *= m; break; }
  const day = w.hour >= 7 && w.hour < 19, late = w.hour >= 22 || w.hour < 4;
  v *= late && H.late !== undefined ? H.late : day ? (H.day ?? 1) : (H.night ?? 1);
  return v;
}
// a roster ride that fits this street at this hour (null when nothing built fits)
export function pickSpec(w: Where, R: () => number, k: 'traffic' | 'parked' = 'traffic'): Spec | null {
  let tot = 0; const ws = ROSTER.map((s) => { const v = weight(s, w, k); tot += v; return v; });
  if (tot <= 0) return null;
  let u = R() * tot;
  for (let i = 0; i < ROSTER.length; i++) { u -= ws[i]; if (u <= 0 && ws[i] > 0) return ROSTER[i]; }
  return null;
}
let seedN = 1;
// one of them, in one of its paints
export function styleOf(s: Spec, R: () => number = Math.random): CarStyle {
  return { kind: s.base, body: s.paints[Math.floor(R() * s.paints.length)], name: s.name, id: s.id };
}
export function makeRoster(style: CarStyle, seed = seedN++): CarModel | null {
  const s = style.id ? SPEC.get(style.id) : undefined;
  if (!s?.make) return null;
  const m = s.make(style, seed); m.top = s.h.top; m.accel = s.h.accel;
  return m;
}
export const specOf = (style: CarStyle) => (style.id ? SPEC.get(style.id) : undefined);
// the slots the RIDES list counts: everything you can actually drive or ride
export const COLLECTIBLE = ROSTER.filter((s) => !s.hidden && s.ride !== false);
