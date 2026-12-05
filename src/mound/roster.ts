// The MEMPHYS roster: 64 vehicle slots in 12 categories (Jack's list, 2026-11-29). Every slot has an original
// MEMPHYS name, its own look, a job (how it drives, or what it does) and the places and hours it turns up.
// The slots fill in stage by stage: `built` ones are in the game, the rest are planned and stay out of the streets.
// Shared bases are fine (Backbeat → Backbeat Six), but each variant gets one difference you can see or feel.
import * as THREE from 'three';
import { makeCar, optimizeCar, type CarModel, type CarStyle } from './models';
import { canvasTex, rng, signTex } from './textures';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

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
  reckless?: boolean; // the paper-tag cars: the wildest drivers in traffic (realtraffic.ts)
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

// ---------- the paper-tag cars (Jack, 2026-12-05): a mid-size sedan and a sport coupe, both on paper drive-out
// tags, the craziest drivers in the city (realtraffic.ts reads `reckless`). Original names, no maker's marks, and
// the tag text is made up (never a real plate)
const tagMs: THREE.MeshStandardMaterial[] = [];
function paperTagMat(seed: number) {
  if (!tagMs.length) {
    const R = rng(7331), L = 'ABCDEFGHJKLMNPRSTVWXYZ', N = '0123456789';
    const pick = (s: string) => s[Math.floor(R() * s.length)];
    const tops = ['TEMPORARY TAG', 'TEMPORARY TAG', 'BUY HERE PAY HERE', 'TEMP OPERATING PERMIT'];
    for (let i = 0; i < 6; i++) {
      // a printed paper sheet behind a plastic sleeve: a dealer line, the number, an expiry date long gone
      const code = `${pick(L)}${pick(N)}${pick(L)}${pick(L)}${pick(N)}${pick(N)}${pick(L)}`;
      const mo = 1 + Math.floor(R() * 12), dy = 1 + Math.floor(R() * 28), yr = 2019 + Math.floor(R() * 6);
      const t = canvasTex(256, 128, (g) => {
        g.fillStyle = i % 3 === 2 ? '#efe6c8' : '#f6f4ec'; g.fillRect(0, 0, 256, 128); // some sun-yellowed
        g.fillStyle = '#9aa0a8'; g.fillRect(14, 12, 40, 18); // the barcode block
        g.fillStyle = '#2a2a30'; for (let k = 0; k < 14; k++) g.fillRect(16 + k * 2.7, 14, 1.4, 14);
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = 'bold 13px Arial, sans-serif'; g.fillStyle = '#3a3a44'; g.fillText(tops[i % tops.length], 150, 22);
        g.font = 'bold 50px "Arial Narrow", Arial, sans-serif'; g.fillStyle = '#16161c'; g.fillText(code, 128, 68);
        g.font = 'bold 13px Arial, sans-serif'; g.fillStyle = '#7a1a1a';
        g.fillText(`EXPIRES ${String(mo).padStart(2, '0')}-${String(dy).padStart(2, '0')}-${yr}`, 150, 108);
        g.fillStyle = '#9aa0a8'; g.fillRect(14, 100, 50, 14);
        g.strokeStyle = '#b8bcc4'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 253, 125);
      });
      tagMs.push(new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }));
    }
  }
  return tagMs[seed % tagMs.length];
}
// the paper tag goes where the back plate was; drive-out cars have no front plate at all
function paperTags(c: CarModel, seed: number) {
  const plates: THREE.Mesh[] = [];
  c.root.traverse((o) => { const m = o as THREE.Mesh, p = (m.geometry as THREE.PlaneGeometry | undefined)?.parameters; if (m.isMesh && p && p.width === 0.31 && p.height === 0.155) plates.push(m); });
  let back = false;
  for (const m of plates) {
    if (Math.abs(Math.abs(m.rotation.y) - Math.PI) < 0.01) { m.material = paperTagMat(seed); m.scale.set(1.08, 1.12, 1); m.position.y += 0.01; back = true; }
    else m.removeFromParent();
  }
  // (?oldcars bodies have no plates: hang one on the tail)
  if (!back) { const t = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.17), paperTagMat(seed)); t.rotation.y = Math.PI; t.position.set(0, 0.6, -c.length / 2 - 0.115); c.root.add(t); }
}
// a mesh placed in the car's own frame, hung on one of its parts if it has it (so it swings with that door or lid)
function onPart(c: CarModel, m: THREE.Object3D, part?: THREE.Object3D) {
  if (part) { c.root.updateMatrixWorld(true); part.worldToLocal(m.position); part.add(m); } else c.root.add(m);
}
// the rear glass wrapped in plastic sheeting and red tape after somebody smashed it out (Jack's photo)
function taped(c: CarModel, P: { belt: number; roof: number; cabin: [number, number, number, number] }) {
  const [z0, z1] = [P.cabin[0], P.cabin[1]], dz = z1 - z0, dy = P.roof - P.belt, len = Math.hypot(dz, dy);
  const g = new THREE.Group(); g.position.set(0, (P.belt + P.roof) / 2 + 0.05, (z0 + z1) / 2 - 0.02); g.rotation.x = Math.atan2(dz, dy); // local +y runs up the glass
  const sheet = new THREE.MeshStandardMaterial({ color: '#e8eef2', transparent: true, opacity: 0.62, roughness: 0.25, metalness: 0.05, side: THREE.DoubleSide, depthWrite: false });
  // two crinkled layers, a little off each other, running up onto the roof
  for (const [w, h, y, r] of [[1.36, len + 0.2, 0.05, 0.03], [1.2, len * 0.7, -0.12, -0.05]] as const) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), sheet); s.position.set(0, y, 0.004); s.rotation.z = r; g.add(s);
  }
  const tape = lam('#c8202a', { roughness: 0.5 });
  for (const y of [-len / 2 + 0.06, -0.1, 0.18, len / 2 + 0.04]) g.add(box(1.42, 0.05, 0.008, tape, 0, y, 0.01));
  for (const x of [-0.66, 0.66]) g.add(box(0.05, len + 0.15, 0.008, tape, x, 0, 0.01));
  const d = box(1.2, 0.045, 0.008, tape, 0, 0, 0.012); d.rotation.z = 0.5; g.add(d);
  c.root.add(g);
}
// beat up: the rear bumper hanging off one corner, a junkyard door in another color, a hubcap gone
function beatUp(c: CarModel, style: CarStyle, seed: number, door: boolean) {
  const b = c.parts?.bumperR;
  if (b?.children[0]) { const m = b.children[0]; m.rotation.set(-0.08, 0, (seed % 2 ? 1 : -1) * 0.07); m.position.y -= 0.05; }
  else c.root.add(box(c.width * 0.8, 0.14, 0.06, lam('#2a2a2e', { roughness: 0.8 }), 0.06, 0.3, -c.length / 2 - 0.05));
  if (door) {
    const col = ['#9aa0a8', '#4a4a50', '#e8e8ea', '#7a2a2a', '#2a3a5a'].find((k) => k !== style.body)!;
    const p = box(0.025, 0.36, 0.98, lam(col, { metalness: 0.3, roughness: 0.45 }), -(c.width / 2 + 0.006), 0.68, 0.6);
    onPart(c, p, c.parts?.doorR);
  }
}
// ULTIMA: the paper-tag mid-size sedan. Long, smooth, a fastback-ish rear glass over a short deck, a wide
// chrome bar across the grille and the trunk. About a third come beat up, a few with the back glass taped over
function makeUltima(style: CarStyle, seed: number) {
  const prof = { L: 4.86, W: 1.83, base: 0.31, belt: 0.98, hood: [0.9, 0.86] as [number, number], cabin: [-1.6, -0.95, 0.35, 1.38] as [number, number, number, number], roof: 1.46, trunk: 1.0 };
  const c = makeCar({ ...style, kind: 'sedan', prof, wheel: 0.35 });
  const chrome = lam('#e0e0e8', { metalness: 1, roughness: 0.18 });
  // the chrome bar sweeping across the grille (its own shape, no badge) and the one across the trunk lid
  for (const sx of [-1, 1]) { const v = box(0.42, 0.03, 0.03, chrome, sx * 0.2, 0.74, c.length / 2 + 0.03); v.rotation.z = sx * 0.16; c.root.add(v); }
  onPart(c, box(1.0, 0.035, 0.03, chrome, 0, 0.86, -c.length / 2 + 0.02), c.parts?.trunk);
  paperTags(c, seed);
  if (seed % 3 === 0) beatUp(c, style, seed, seed % 2 === 0);
  if (seed % 5 === 1) taped(c, prof);
  return optimizeCar(c);
}
// UNLIMITED: the paper-tag sport coupe. A long hood, a roof that swoops down to a short deck with a lip spoiler,
// twin exhausts, dark aftermarket wheels on most. Loud and always in a hurry
function makeUnlimited(style: CarStyle, seed: number) {
  const c = makeCar({ ...style, kind: 'coupe', prof: { L: 4.66, W: 1.82, base: 0.27, belt: 0.9, hood: [0.84, 0.8], cabin: [-1.25, -0.6, 0.05, 1.05], roof: 1.36, trunk: 0.93 }, wheel: 0.37 });
  const paint = lam(style.body, { metalness: 0.45, roughness: 0.28 }), dark = lam('#141418', { metalness: 0.6, roughness: 0.35 });
  onPart(c, box(1.3, 0.045, 0.14, paint, 0, 0.97, -c.length / 2 + 0.2), c.parts?.trunk); // the lip spoiler
  const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 10).rotateX(Math.PI / 2), lam('#e0e0e8', { metalness: 1, roughness: 0.18 }));
  ex.position.set(c.width * 0.3, 0.32, -c.length / 2 + 0.02); c.root.add(ex);
  if (seed % 4 !== 3) for (const w of c.wheels) w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.27, 12).rotateZ(Math.PI / 2), dark));
  paperTags(c, seed + 3);
  if (seed % 4 === 0) beatUp(c, style, seed, false);
  return optimizeCar(c);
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

// ---------- stage 3: the rest of the road roster

// a painted name down both sides (fleet vans, contractors, the cold-chain truck)
const signs = new Map<string, THREE.Texture>();
function sideSign(c: CarModel, text: string, bg: string, fg: string, y: number, z: number, len: number, h = 0.42, x = c.width / 2 + 0.015) {
  const key = text + bg + fg;
  if (!signs.has(key)) signs.set(key, signTex(text, bg, fg, { w: 512, h: Math.round(512 * h / len) }));
  const m = new THREE.MeshStandardMaterial({ map: signs.get(key)!, roughness: 0.6 });
  for (const sx of [-1, 1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(len, h), m); pl.rotation.y = sx * Math.PI / 2; pl.position.set(sx * x, y, z); c.root.add(pl); }
}
const steelM = () => lam('#3a3a40', { metalness: 0.7, roughness: 0.4 });
const chromeM = () => lam('#e8e8f0', { metalness: 1, roughness: 0.15 });
// side pipes, a wing, a roof light bar: small parts several of them share
function wing(c: CarModel, y: number, color: string, w = 1.7) { const m = lam(color, { metalness: 0.3, roughness: 0.35 }); c.root.add(box(w, 0.05, 0.36, m, 0, y + 0.3, -c.length / 2 + 0.25)); for (const sx of [-0.6, 0.6]) c.root.add(box(0.06, 0.3, 0.18, m, sx * w / 1.7, y + 0.15, -c.length / 2 + 0.25)); }
function sidePipes(c: CarModel) { for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 8).rotateX(Math.PI / 2), chromeM()); p.position.set(sx * (c.width / 2 + 0.06), 0.32, -0.1); c.root.add(p); } }
function roofBar(c: CarModel, y: number, color = '#ffb020') { c.root.add(box(1.2, 0.1, 0.22, lam(color, { emissive: color, emissiveIntensity: 0.5 }), 0, y + 0.06, 0.2)); }

// BLUFF V8: front-engine sports car. Long hood, short tail, a big stripe and side exhausts
function makeBluffV8(style: CarStyle, seed: number) {
  const c = makeCar({ ...style, kind: 'coupe', prof: { L: 4.6, W: 1.92, base: 0.26, belt: 0.82, hood: [0.8, 0.78], cabin: [-1.45, -1.1, -0.35, 0.45], roof: 1.2, trunk: 0.86 }, wheel: 0.37 });
  const st = lam(seed % 2 ? '#f4f4f0' : '#141418', { roughness: 0.4 });
  c.root.add(box(0.5, 0.02, 1.85, st, 0, 0.815, 1.35), box(0.5, 0.02, 0.75, st, 0, 1.215, -0.72), box(0.5, 0.02, 0.8, st, 0, 0.87, -1.9));
  sidePipes(c);
  return optimizeCar(c);
}
// VELARI: the low, wide wedge. Pop-up-headlight nose, side intakes, a lip spoiler
function makeVelari(style: CarStyle) {
  const c = makeCar({ ...style, kind: 'coupe', prof: { L: 4.5, W: 2.0, base: 0.22, belt: 0.72, hood: [0.62, 0.58], cabin: [-1.25, -0.65, 0.35, 1.1], roof: 1.12, trunk: 0.8 }, wheel: 0.34 });
  for (const sx of [-1, 1]) c.root.add(box(0.04, 0.22, 0.7, lam('#111114'), sx * (c.width / 2 - 0.02), 0.55, -0.9));
  wing(c, 0.62, style.body, 1.6);
  return optimizeCar(c);
}
// FURNACE GT: mid-engine, cab forward, engine vents behind the seats and a tall wing
function makeFurnace(style: CarStyle) {
  const c = makeCar({ ...style, kind: 'coupe', prof: { L: 4.65, W: 2.02, base: 0.2, belt: 0.7, hood: [0.55, 0.52], cabin: [-0.85, -0.4, 0.55, 1.3], roof: 1.1, trunk: 0.86 }, wheel: 0.35 });
  for (let i = 0; i < 4; i++) c.root.add(box(1.3, 0.03, 0.08, lam('#111114'), 0, 0.875, -1.2 - i * 0.22));
  wing(c, 0.95, '#141418', 1.9);
  for (const w of c.wheels) if (w.position.z < 0) w.scale.x = 1.3;
  return optimizeCar(c);
}
// SUNLINER: the light open roadster with round lamps; the CLUB one is two-tone with gold wheels and a light bar of chrome
function makeSunliner(style: CarStyle, _seed: number, club = false) {
  const c = makeCar({ ...style, kind: 'coupe', open: true, prof: { L: 4.0, W: 1.74, base: 0.26, belt: 0.8, hood: [0.76, 0.74], cabin: [-0.95, -0.6, -0.15, 0.45], roof: 1.18, trunk: 0.8 }, wheel: 0.33 });
  for (const sx of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: "#fff8e0", emissive: "#fff3c8", emissiveIntensity: 0.6 })); l.position.set(sx * 0.56, 0.62, 1.84); c.root.add(l); c.front.push(l); }
  if (club) {
    c.root.add(box(c.width + 0.02, 0.24, c.length - 0.5, lam('#141418', { metalness: 0.4, roughness: 0.3 }), 0, 0.42, 0)); // the lower tone
    for (const w of c.wheels) w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.29, 10).rotateZ(Math.PI / 2), lam('#f5c542', { metalness: 0.9, roughness: 0.2 })));
    c.root.add(box(1.0, 0.04, 0.05, chromeM(), 0, 0.92, -1.0)); // a chrome roll hoop
  }
  return optimizeCar(c);
}
// PARKWAY XL: the big family SUV. Roof rails, a chrome grille, a third row of glass
function makeParkway(style: CarStyle) {
  const c = makeCar({ ...style, kind: 'suv', prof: { L: 5.25, W: 2.0, roof: 1.9, cabin: [-2.45, -2.4, 0.55, 1.1] }, wheel: 0.42 });
  for (const sx of [-0.75, 0.75]) c.root.add(box(0.06, 0.06, 3.0, steelM(), sx, 1.98, -0.9));
  c.root.add(box(1.0, 0.32, 0.04, chromeM(), 0, 0.88, c.length / 2 + 0.11));
  return optimizeCar(c);
}
// DELTA RESERVE: the heavy civilian off-roader. Flat panels, huge tires, a grille guard, a spare on the back
function makeDelta(style: CarStyle) {
  const c = makeCar({ ...style, kind: 'suv', prof: { L: 4.9, W: 2.2, base: 0.62, belt: 1.3, hood: [1.27, 1.26], cabin: [-2.25, -2.2, 0.15, 0.6], roof: 1.98, trunk: 1.28 }, wheel: 0.5 });
  for (const w of c.wheels) w.scale.x = 1.4;
  const st = steelM();
  for (const x of [-0.7, -0.25, 0.25, 0.7]) c.root.add(box(0.06, 0.7, 0.06, st, x, 1.0, c.length / 2 + 0.28));
  c.root.add(box(1.6, 0.06, 0.06, st, 0, 1.33, c.length / 2 + 0.28), box(1.6, 0.06, 0.06, st, 0, 0.7, c.length / 2 + 0.28));
  const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 16).rotateX(Math.PI / 2), lam('#141416', { roughness: 0.9 })); spare.position.set(0, 1.2, -c.length / 2 - 0.25); c.root.add(spare);
  return optimizeCar(c);
}
// CARPOOL: the front-drive minivan. A sloped nose, a sliding-door track
function makeCarpool(style: CarStyle) {
  const c = makeCar({ ...style, kind: 'van', prof: { L: 4.9, W: 1.92, base: 0.35, belt: 1.0, hood: [0.95, 0.88], cabin: [-2.3, -2.2, 0.85, 1.75], roof: 1.78, trunk: 1.0 }, wheel: 0.36 });
  for (const sx of [-1, 1]) c.root.add(box(0.02, 0.04, 1.6, lam('#141418'), sx * (c.width / 2 + 0.01), 1.05, -0.5));
  return optimizeCar(c);
}
// WEEKENDER: the older passenger van. Two-tone, chrome bumpers, glass all round
function makeWeekender(style: CarStyle) {
  const c = makeCar({ ...style, roof: '#f2ead8', kind: 'van', prof: { L: 5.0, W: 2.0, cabin: [-2.4, -2.35, 1.2, 1.8], roof: 2.05 } });
  for (const sx of [-1, 1]) c.root.add(box(0.02, 0.14, 4.6, lam('#f2ead8'), sx * (c.width / 2 + 0.01), 0.9, -0.1));
  for (const sz of [-1, 1]) c.root.add(box(c.width + 0.06, 0.16, 0.12, chromeM(), 0, 0.5, sz * (c.length / 2 + 0.12)));
  return optimizeCar(c);
}
// FREEZER BELL: the ice-cream truck. A tall box with a service window, a big cone up top, pastel bands
function makeFreezerBell(style: CarStyle) {
  const c = makeCar({ ...style, kind: 'van', prof: { L: 5.6, W: 2.1, cabin: [0.6, 0.7, 1.6, 2.1], roof: 2.1 } });
  const body = lam(style.body, { roughness: 0.45 });
  c.root.add(box(c.width - 0.04, 1.4, 3.3, body, 0, 1.75, -1.0));
  for (const [y, col] of [[1.2, '#ff8ad8'], [1.35, '#5ce1ff'], [1.5, '#fff1a8']] as const) for (const sx of [-1, 1]) c.root.add(box(0.02, 0.12, 3.3, lam(col), sx * (c.width / 2 + 0.0), y, -1.0));
  c.root.add(box(0.03, 0.75, 1.5, lam('#1a1a22'), -c.width / 2 - 0.005, 1.95, -0.9)); // the service window (curb side)
  c.root.add(box(0.3, 0.05, 1.6, lam('#ff8ad8'), -c.width / 2 - 0.15, 2.4, -0.9)); // its awning
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.75, 12), lam('#d8a860')); cone.rotation.x = Math.PI; cone.position.set(0, 2.85, -1.2); c.root.add(cone);
  const scoop = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), lam('#ffb8d8')); scoop.position.set(0, 3.3, -1.2); c.root.add(scoop);
  sideSign(c, 'FREEZER BELL', '#f4f4f0', '#2a5bb8', 2.15, -1.0, 2.4, 0.4);
  return optimizeCar(c);
}
// BLUFFWORKS: the contractor van. Orange stripe, ladders on the roof rack, the company name on the side
function makeBluffworks(style: CarStyle) {
  const c = makeCar({ ...style, kind: 'van', prof: { L: 5.4, W: 2.02, cabin: [-2.6, -2.55, 1.4, 1.95], roof: 2.15 } });
  for (const sx of [-1, 1]) c.root.add(box(0.04, 0.95, 3.5, lam(style.body), sx * (c.width / 2 - 0.14), 1.6, -0.75));
  sideSign(c, 'BLUFFWORKS · CONTRACTORS', '#ff7a1a', '#141418', 1.25, -0.6, 3.6, 0.34);
  const al = lam('#c8ccd4', { metalness: 0.7, roughness: 0.3 }), st = steelM();
  for (const z of [-2.0, 0.6]) c.root.add(box(1.8, 0.06, 0.06, st, 0, 2.27, z));
  for (const x of [-0.45, 0.45]) { c.root.add(box(0.06, 0.06, 3.6, al, x - 0.15, 2.36, -0.7), box(0.06, 0.06, 3.6, al, x + 0.15, 2.36, -0.7)); for (let k = 0; k < 9; k++) c.root.add(box(0.3, 0.03, 0.03, al, x, 2.36, -2.4 + k * 0.42)); }
  return optimizeCar(c);
}
// PARCEL COMPACT: the short cargo van. Blind sides, a high roof, a sliding door
function makeParcelCompact(style: CarStyle, seed: number) {
  const c = makeCar({ ...style, kind: 'van', prof: { L: 4.45, W: 1.88, base: 0.36, belt: 1.05, hood: [1.0, 0.92], cabin: [-2.1, -2.05, 0.75, 1.55], roof: 2.05, trunk: 1.05 }, wheel: 0.35 });
  for (const sx of [-1, 1]) c.root.add(box(0.04, 0.9, 2.5, lam(style.body), sx * (c.width / 2 - 0.13), 1.55, -0.85));
  if (seed % 2 === 0) sideSign(c, 'PARCEL · SAME DAY', '#f5c542', '#141418', 1.3, -0.8, 2.2, 0.3);
  return optimizeCar(c);
}
// LOCKBOX: the armored cash truck. Thick plate, tiny windows, rivets, a gun-slot-free door (it's a water town)
function makeLockbox(style: CarStyle) {
  const c = makeCar({ ...style, kind: 'van', prof: { L: 5.8, W: 2.25, base: 0.5, belt: 1.35, hood: [1.25, 1.2], cabin: [1.1, 1.2, 2.0, 2.35], roof: 2.35, trunk: 1.35 }, wheel: 0.46 });
  const plate = lam(style.body, { metalness: 0.5, roughness: 0.45 });
  c.root.add(box(c.width - 0.02, 1.05, 4.0, plate, 0, 1.85, -0.95));
  for (const sx of [-1, 1]) { for (let k = 0; k < 8; k++) c.root.add(box(0.03, 0.04, 0.04, chromeM(), sx * (c.width / 2 + 0.0), 2.3, -2.8 + k * 0.5)); c.root.add(box(0.03, 0.22, 0.4, lam('#1a2230', { metalness: 0.9, roughness: 0.1 }), sx * (c.width / 2), 1.95, -1.0)); }
  sideSign(c, 'LOCKBOX SECURE', '#2a2a30', '#f5c542', 1.25, -1.0, 2.6, 0.3);
  return optimizeCar(c);
}
// POCKET CIRCUIT VAN: the hobby shop's van. Checkered band, a little RC car on a roof sign
function makePocketVan(style: CarStyle) {
  const c = makeCar({ ...style, kind: 'van', prof: { L: 5.2, W: 2.0, cabin: [-2.5, -2.45, 1.35, 1.95], roof: 2.1 } });
  for (const sx of [-1, 1]) c.root.add(box(0.04, 0.9, 3.3, lam(style.body), sx * (c.width / 2 - 0.14), 1.6, -0.7));
  sideSign(c, 'POCKET CIRCUIT · RC RACING', '#141418', '#f5c542', 1.3, -0.6, 3.4, 0.36);
  c.root.add(box(1.1, 0.18, 0.6, lam('#d42a2a'), 0, 2.3, -0.5), box(0.7, 0.12, 0.3, lam('#141418'), 0, 2.45, -0.55));
  return optimizeCar(c);
}
// SUNDAY CLASSIC: the long personal-luxury coupe. Vinyl roof, opera windows, chrome everywhere
function makeSundayClassic(style: CarStyle) {
  const c = makeCar({ ...style, roof: '#f2ead8', kind: 'boxy', prof: { L: 5.5, W: 1.98, base: 0.32, belt: 0.96, hood: [0.94, 0.93], cabin: [-1.35, -0.95, 0.2, 0.95], roof: 1.4, trunk: 0.96 } });
  for (const sx of [-1, 1]) c.root.add(box(0.02, 0.05, 5.0, chromeM(), sx * (c.width / 2 + 0.005), 0.7, 0));
  c.root.add(box(0.9, 0.3, 0.06, chromeM(), 0, 0.72, c.length / 2 + 0.1));
  return optimizeCar(c);
}
// LEVEE COUPE: the boxy, cheap two-door. Square everything, black bumpers
function makeLeveeCoupe(style: CarStyle) {
  const c = makeCar({ ...style, kind: 'coupe', prof: { L: 4.35, W: 1.74, base: 0.3, belt: 0.92, hood: [0.88, 0.87], cabin: [-1.3, -0.98, 0.18, 0.85], roof: 1.38, trunk: 0.9 }, wheel: 0.33 });
  return optimizeCar(c);
}
// a MEMPHYS Water can as it really is: white, dark teal lettering, the bridge arch on top, waves and a little gold pyramid
let waterCan: THREE.Texture | null = null;
function waterCanTex() {
  if (waterCan) return waterCan;
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const g = cv.getContext('2d')!;
  g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 128, 64);
  g.strokeStyle = '#1e4a52'; g.lineWidth = 1.5;
  for (const x0 of [0, 64]) {
    g.beginPath(); g.moveTo(x0 + 6, 16); g.quadraticCurveTo(x0 + 20, 2, x0 + 32, 12); g.quadraticCurveTo(x0 + 44, 2, x0 + 58, 16); g.stroke();
    g.fillStyle = '#1e4a52'; g.font = '900 11px Georgia, serif'; g.textAlign = 'center'; g.fillText('MEMPHYS', x0 + 32, 31);
    g.font = '700 6px Georgia, serif'; g.fillText('PURE ARTESIAN', x0 + 32, 40); g.fillText('WATER', x0 + 32, 47);
    g.beginPath(); for (let k = 0; k < 3; k++) { g.moveTo(x0 + 6, 52 + k * 3); g.quadraticCurveTo(x0 + 12, 50 + k * 3, x0 + 18, 52 + k * 3); } g.stroke();
    g.fillStyle = '#c8a040'; g.beginPath(); g.moveTo(x0 + 40, 60); g.lineTo(x0 + 46, 50); g.lineTo(x0 + 52, 60); g.fill();
  }
  waterCan = new THREE.CanvasTexture(cv); waterCan.colorSpace = THREE.SRGBColorSpace;
  return waterCan;
}
// an open cardboard tray of 24 cans (6 x 4), instanced-ish: one merged can geometry
let caseM: THREE.Material[] | null = null, caseG: THREE.BufferGeometry[] | null = null;
function waterCase() {
  const g = new THREE.Group();
  g.add(box(0.62, 0.08, 0.42, lam('#b88a5a', { roughness: 0.95 }), 0, 0.04, 0));
  // the 24 cans as two meshes (the printed sides, the metal ends), not 24 meshes of three materials each: that was
  // over 200 draws for one parked car, and optimizeCar folds these two into the car's own
  caseM ??= [lam('#f4f4f0', { map: waterCanTex(), roughness: 0.45, metalness: 0.2 }), lam('#d8d8dc', { metalness: 0.8, roughness: 0.3 })];
  if (!caseG) {
    const cg = new THREE.CylinderGeometry(0.048, 0.048, 0.17, 10).toNonIndexed();
    const part = (k: number) => { const out = new THREE.BufferGeometry(); for (const nm of ['position', 'normal', 'uv']) { const a = cg.attributes[nm] as THREE.BufferAttribute; const parts = cg.groups.filter((q) => (k === 0 ? q.materialIndex === 0 : q.materialIndex !== 0)); const arr: number[] = []; for (const q of parts) arr.push(...Array.from(a.array.slice(q.start * a.itemSize, (q.start + q.count) * a.itemSize))); out.setAttribute(nm, new THREE.Float32BufferAttribute(arr, a.itemSize)); } return out; };
    caseG = [0, 1].map((k) => { const one = part(k), list: THREE.BufferGeometry[] = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) list.push(one.clone().translate(-0.25 + i * 0.1, 0.13, -0.15 + j * 0.1)); return mergeGeometries(list, false)!; });
  }
  for (let k = 0; k < 2; k++) g.add(new THREE.Mesh(caseG[k], caseM[k]));
  return g;
}
// TURNKEY AFTERHOURS: a Turnkey with the trunk lid up and the trunk packed with cases of MEMPHYS Water
function makeAfterhours(style: CarStyle, seed: number) {
  const c = makeCar({ ...style, kind: 'sedan', prof: { L: 3.95, W: 1.7, base: 0.3, belt: 0.9, hood: [0.84, 0.82], cabin: [-1.55, -1.25, 0.25, 0.95], roof: 1.46, trunk: 0.88 }, wheel: 0.31 });
  mismatchedCaps(c, seed); driveOutTag(c, 0.62);
  // the open trunk: a dark well, the lid swung up, the cases stacked two high (and a few loose cans)
  const z0 = -c.length / 2 + 0.2;
  c.root.add(box(1.4, 0.04, 0.55, lam('#141418'), 0, 0.89, z0 + 0.25));
  const lid = box(1.45, 0.05, 0.6, lam(style.body, { metalness: 0.35, roughness: 0.3 }), 0, 0, -0.3); const hinge = new THREE.Group(); hinge.add(lid); hinge.position.set(0, 0.92, z0 + 0.55); hinge.rotation.x = 1.25; c.root.add(hinge);
  for (const [x, y] of [[-0.33, 0.9], [0.33, 0.9], [0, 1.08]]) { const k = waterCase(); k.position.set(x, y, z0 + 0.25); k.scale.setScalar(0.95); c.root.add(k); }
  return optimizeCar(c);
}
// LONGROOF: the old station wagon, the roof run all the way back, wood on the sides of some
function makeLongroof(style: CarStyle, seed: number) {
  const c = makeCar({ ...style, kind: 'boxy', prof: { L: 5.35, W: 1.96, cabin: [-2.5, -2.4, 0.45, 1.2], roof: 1.48 } });
  if (seed % 2 === 0) for (const sx of [-1, 1]) c.root.add(box(0.02, 0.36, 4.4, lam('#7a5232', { roughness: 0.8 }), sx * (c.width / 2 + 0.005), 0.66, -0.2));
  c.root.add(box(0.06, 0.06, 2.4, steelM(), 0.7, 1.55, -1.0), box(0.06, 0.06, 2.4, steelM(), -0.7, 1.55, -1.0));
  return optimizeCar(c);
}
// EXECUTIVE: the upscale four-door. Long, composed, a chrome grille and window trim; BLACKLINE is the fleet trim
function makeExecutive(style: CarStyle, _seed: number, black = false) {
  const c = makeCar({ ...style, kind: 'sedan', prof: { L: 4.95, W: 1.88, belt: 1.0, roof: 1.46, cabin: [-1.5, -1.0, 0.4, 1.35] }, wheel: 0.37 });
  c.root.add(box(0.85, 0.24, 0.04, black ? lam('#0a0a0c', { metalness: 0.8, roughness: 0.2 }) : chromeM(), 0, 0.72, c.length / 2 + 0.11));
  for (const sx of [-1, 1]) c.root.add(box(0.02, 0.03, 2.8, chromeM(), sx * (c.width / 2 - 0.14), 1.0, -0.05));
  if (black) {
    for (const w of c.wheels) w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.29, 12).rotateZ(Math.PI / 2), lam('#0a0a0c', { metalness: 0.6, roughness: 0.3 })));
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.6), lam('#111114')); ant.position.set(0, 1.75, -1.2); c.root.add(ant);
  }
  return optimizeCar(c);
}
// MARQUEE: the stretch limo. A long middle with extra windows and an extra pillar per side
function makeMarquee(style: CarStyle) {
  const c = makeCar({ ...style, kind: 'boxy', prof: { L: 8.2, W: 2.0, cabin: [-2.7, -2.35, 1.3, 2.0], roof: 1.46 } });
  const paint = lam(style.body, { metalness: 0.4, roughness: 0.25 });
  for (const sx of [-1, 1]) for (const z of [-1.2, -0.1, 0.9]) c.root.add(box(0.07, 0.48, 0.12, paint, sx * (c.width / 2 - 0.15), 1.22, z));
  for (const sx of [-1, 1]) c.root.add(box(0.02, 0.04, 7.6, chromeM(), sx * (c.width / 2 + 0.005), 0.75, 0));
  return optimizeCar(c);
}
// the industrial cab: a boxy cab-over, then whatever's behind it
function cabOver(style: CarStyle, L: number, W: number, cabColor: string) {
  const half = L / 2;
  const c = makeCar({ ...style, body: cabColor, kind: 'van', prof: { L, W, base: 0.5, belt: 1.35, hood: [1.3, 1.25], cabin: [half - 2.1, half - 2.0, half - 0.35, half - 0.12], roof: 2.6, trunk: 1.3 }, wheel: 0.5 });
  c.style = style;
  return c;
}
// IRON DECK: the open-deck rig. A flat steel deck, a stack of beams and a little yellow loader chained down
function makeIronDeck(style: CarStyle) {
  const c = cabOver(style, 8.4, 2.4, style.body);
  const st = steelM(), y = 1.35;
  c.root.add(box(2.4, 0.12, 6.0, lam('#2a2a30', { metalness: 0.6 }), 0, y, -1.15));
  for (let k = 0; k < 3; k++) c.root.add(box(0.3, 0.3, 4.2, lam('#8a3a2a', { metalness: 0.5 }), -0.7 + k * 0.35, y + 0.21 + (k % 2) * 0.05, -2.2));
  c.root.add(box(1.0, 0.7, 1.3, lam('#f5c542'), 0.55, y + 0.41, -0.6), box(0.9, 0.5, 0.2, lam('#f5c542'), 0.55, y + 0.3, 0.2));
  c.root.add(box(2.4, 0.9, 0.08, st, 0, y + 0.45, 1.9)); // headache rack
  return optimizeCar(c);
}
// HUBRUNNER: the highway tractor, no trailer. Long nose, a sleeper, twin stacks, the fifth wheel
function makeHubrunner(style: CarStyle) {
  const c = makeCar({ ...style, kind: 'van', prof: { L: 7.0, W: 2.45, base: 0.6, belt: 1.55, hood: [1.5, 1.45], cabin: [-0.2, -0.1, 1.15, 1.55], roof: 2.85, trunk: 1.4 }, wheel: 0.52 });
  c.root.add(box(2.3, 1.4, 1.4, lam(style.body), 0, 2.2, -0.95)); // the sleeper
  for (const sx of [-1, 1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.2, 10), chromeM()); st.position.set(sx * 1.1, 2.7, -0.15); c.root.add(st); }
  c.root.add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 16), steelM()).translateY(1.25).translateZ(-2.6));
  c.root.add(box(1.2, 0.6, 0.05, chromeM(), 0, 1.0, c.length / 2 + 0.11));
  return optimizeCar(c);
}
// DOCKHAND / CROSSDOCK: medium and big box trucks. The big one is taller and longer, with a roll door and a lift gate
function makeBoxTruck(style: CarStyle, big: boolean, signText = '') {
  const L = big ? 9.6 : 7.2, W = big ? 2.5 : 2.3;
  const c = cabOver(style, L, W, '#e8e8ee');
  const bh = big ? 2.9 : 2.3, bl = L - 2.4;
  // a hair wider than the chassis: the same width put the box's sides in the van body's sides, and the two flickered
  c.root.add(box(W + 0.06, bh, bl, lam(style.body, { roughness: 0.55 }), 0, 1.0 + bh / 2, -L / 2 + bl / 2 + 0.05));
  for (let k = 0; k < 6; k++) c.root.add(box(W - 0.3, 0.02, 0.03, lam('#a8a8b0'), 0, 1.2 + k * bh / 6.5, -L / 2 - 0.0));
  if (big) c.root.add(box(W - 0.2, 0.08, 0.8, steelM(), 0, 0.6, -L / 2 - 0.4));
  if (signText) sideSign(c, signText, '#f4f4f0', '#2a5bb8', 1.0 + bh * 0.62, -L / 2 + bl / 2, bl * 0.8, 0.5, W / 2 + 0.05);
  return optimizeCar(c);
}
// CLEAN SWEEP: the garbage truck. A tall green body that tapers back, the packer at the rear
function makeCleanSweep(style: CarStyle) {
  // the body runs from right behind the cab to the packer, a touch wider than the chassis so the two never share a
  // face (they did, and the green box flickered and looked like it floated loose off the frame); the packer stays
  // inside the truck's length instead of hanging out past the bumper
  const L = 8.6, W = 2.45, green = lam(style.body, { roughness: 0.5 }), steel = lam('#3a3a40', { metalness: 0.5 });
  const c = cabOver(style, L, W, '#f2f2f0');
  c.root.add(box(W + 0.06, 2.5, 5.6, green, 0, 2.25, -0.7));
  c.root.add(box(W + 0.1, 0.12, 5.7, lam('#24502c'), 0, 3.56, -0.7)); // the top rail
  for (const z of [1.2, -0.2, -1.6, -2.9]) c.root.add(box(W + 0.1, 2.4, 0.08, lam('#2f6434'), 0, 2.25, z)); // the ribs
  c.root.add(box(W - 0.05, 2.3, 0.75, steel, 0, 2.05, -3.88)); // the packer
  c.root.add(box(W - 0.5, 0.55, 0.04, lam('#141418'), 0, 1.55, -4.27)); // the hopper's mouth
  c.root.add(box(W - 0.2, 0.1, 0.35, steel, 0, 0.95, -4.12)); // the step
  sideSign(c, 'CLEAN SWEEP · CITY SANITATION', '#f2f2f0', '#2a6a3a', 2.55, -0.7, 4.0, 0.42, W / 2 + 0.07);
  return optimizeCar(c);
}
// the city's cabs: CORNER CAB (old and bulky), YELLOW FARE (the standard sedan), METER KING (gold, the reward cab)
let taxiSign: THREE.Texture | null = null;
function cabRoof(c: CarModel, y: number, gold = false) {
  taxiSign ??= signTex('TAXI', '#141418', '#f5c542', { w: 128, h: 40 });
  const m = new THREE.MeshStandardMaterial({ map: taxiSign, emissive: gold ? '#ffcc33' : '#ffffff', emissiveMap: taxiSign, emissiveIntensity: gold ? 1.2 : 0.6 });
  const sgn = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 0.28), [lam('#141418'), lam('#141418'), lam(gold ? '#f5c542' : '#f4f4f0'), lam('#141418'), m, m]); sgn.position.set(0, y + 0.14, -0.1); c.root.add(sgn);
}
function makeCornerCab(style: CarStyle) {
  const c = makeCar({ ...style, kind: 'boxy', prof: { L: 5.3, W: 1.98 } });
  cabRoof(c, 1.48);
  // a checkered band down each side
  for (const sx of [-1, 1]) for (let k = 0; k < 20; k++) for (const row of [0, 1]) if ((k + row) % 2 === 0) c.root.add(box(0.02, 0.09, 0.23, lam('#141418'), sx * (c.width / 2 + 0.01), 0.68 + row * 0.09, -2.2 + k * 0.23));
  return optimizeCar(c);
}
function makeYellowFare(style: CarStyle) {
  const c = makeCar({ ...style, kind: 'sedan', prof: { L: 4.75, W: 1.84 } });
  cabRoof(c, 1.45);
  sideSign(c, 'YELLOW FARE · 901', style.body, '#141418', 0.72, -0.1, 2.2, 0.22, c.width / 2 + 0.0);
  return optimizeCar(c);
}
function makeMeterKing(style: CarStyle) {
  const c = makeCar({ ...style, roof: '#141418', kind: 'sedan', prof: { L: 4.9, W: 1.9, belt: 1.0, roof: 1.46 }, wheel: 0.38 });
  cabRoof(c, 1.46, true);
  for (const sx of [-1, 1]) c.root.add(box(0.02, 0.1, 4.4, lam('#141418'), sx * (c.width / 2 + 0.01), 0.72, 0), box(0.025, 0.04, 4.4, lam('#fff1a8', { metalness: 0.8 }), sx * (c.width / 2 + 0.012), 0.82, 0));
  for (const w of c.wheels) w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.29, 12).rotateZ(Math.PI / 2), lam('#f5c542', { metalness: 0.9, roughness: 0.2 })));
  return optimizeCar(c);
}
// GATE SHUTTLE: the event coach. Taller than the City Loop, a high glass band, luggage bays, an event sign up front
function makeGateShuttle(style: CarStyle) {
  const c = makeCar({ ...style, kind: 'van', roof: '#f2f2f0', prof: { L: 12.2, W: 2.55, base: 0.6, belt: 1.75, hood: [1.7, 1.65], cabin: [-5.9, -5.95, 5.7, 5.8], roof: 3.4, trunk: 1.75 }, wheel: 0.52 });
  const paint = lam(style.body);
  for (const sx of [-1, 1]) {
    for (let z = -5.0; z < 5.2; z += 1.7) c.root.add(box(0.06, 1.6, 0.14, paint, sx * (c.width / 2 - 0.14), 2.58, z));
    for (let z = -3.5; z < 3; z += 2.2) c.root.add(box(0.02, 0.9, 1.9, lam('#c8ccd4', { metalness: 0.6 }), sx * (c.width / 2 + 0.01), 1.1, z));
  }
  sideSign(c, 'GATE SHUTTLE · EVENT DAY', '#f5c542', '#141418', 1.78, 0, 5.0, 0.3);
  return optimizeCar(c);
}
// SWITCHYARD CREW CAB: the lifted four-door crew pickup (a fictional rail-yard crew): tall, a roof light bar, the crew's orange
function makeSwitchyard(style: CarStyle) {
  const c = makeCar({ ...style, kind: 'pickup', prof: { L: 6.0, W: 2.1, base: 0.8, belt: 1.5, hood: [1.45, 1.42], cabin: [-0.75, -0.65, 0.75, 1.3], roof: 2.18, trunk: 1.5 }, wheel: 0.52 });
  for (const w of c.wheels) w.scale.x = 1.3;
  roofBar(c, 2.2);
  sideSign(c, 'SWITCHYARD CREW', '#ff7a1a', '#141418', 1.2, 0.3, 1.9, 0.26);
  for (const sx of [-1, 1]) c.root.add(box(0.18, 0.05, 2.0, steelM(), sx * (c.width / 2 + 0.06), 0.72, 0.25)); // running boards
  return optimizeCar(c);
}
// BACKBEAT SIX: the meet-night Backbeat. Slammed on smaller wheels, a hood blower, side pipes
function makeBackbeatSix(style: CarStyle, seed: number) {
  const c = makeCar({ ...style, kind: 'coupe', prof: { L: 4.95, W: 1.92, base: 0.2, belt: 0.8, hood: [0.78, 0.77], cabin: [-1.45, -1.0, -0.15, 0.75], roof: 1.2, trunk: 0.82 }, wheel: 0.34 });
  c.root.add(box(0.55, 0.28, 0.6, chromeM(), 0, 0.92, 1.3), box(0.6, 0.12, 0.3, lam('#141418'), 0, 1.1, 1.35));
  sidePipes(c);
  for (const w of c.wheels) if (w.position.z < 0) w.scale.x = 1.35;
  if (seed % 2) c.root.add(box(1.8, 0.05, 0.25, lam('#141418'), 0, 0.88, -c.length / 2 + 0.15));
  return optimizeCar(c);
}
// HAULWELL LONG: the extended, high-roof crew van with windows down the side and a painted band
function makeHaulwellLong(style: CarStyle) {
  const c = makeCar({ ...style, kind: 'van', prof: { L: 6.7, W: 2.05, cabin: [-3.25, -3.2, 2.0, 2.55], roof: 2.55 } });
  for (const sx of [-1, 1]) c.root.add(box(0.02, 0.3, 6.2, lam('#141418'), sx * (c.width / 2 + 0.01), 0.95, -0.2));
  return optimizeCar(c);
}
// PRESS & FOLD: the little laundry delivery van. Light blue, a hanger on the sign
function makePressFold(style: CarStyle) {
  const c = makeCar({ ...style, kind: 'van', prof: { L: 4.45, W: 1.86, base: 0.36, belt: 1.05, hood: [1.0, 0.92], cabin: [-2.1, -2.05, 0.75, 1.55], roof: 2.0, trunk: 1.05 }, wheel: 0.35 });
  for (const sx of [-1, 1]) c.root.add(box(0.04, 0.9, 2.5, lam(style.body), sx * (c.width / 2 - 0.13), 1.55, -0.85));
  sideSign(c, 'PRESS & FOLD · CLEANERS', '#f4f4f0', '#2a5bb8', 1.5, -0.8, 2.3, 0.34);
  return optimizeCar(c);
}
// DELTA COLD CHAIN: the refrigerated seafood van. The reefer unit sits over the cab; a fish on the sign
function makeColdChain(style: CarStyle) {
  const c = cabOver(style, 6.4, 2.2, '#f4f4f6');
  c.root.add(box(2.2, 2.1, 4.1, lam(style.body), 0, 2.05, -1.1));
  c.root.add(box(1.5, 0.6, 0.35, lam('#c8ccd4', { metalness: 0.6 }), 0, 2.85, 1.1)); // the reefer unit
  sideSign(c, 'DELTA COLD CHAIN · FRESH CATCH', '#2a5bb8', '#f4f4f6', 2.1, -1.1, 3.8, 0.45, 1.12);
  return optimizeCar(c);
}

// MEDIC ONE's body: a van cab on a tall white box, the name down the sides (city.ts adds the stripe, cross and lights)
export function makeMedicOneBody() {
  const c = makeCar({ body: '#f2f2f4', roof: '#f2f2f4', kind: 'van', name: 'MEDIC ONE', id: 'medic-one', prof: { L: 6.0, W: 2.2, cabin: [0.9, 1.0, 1.9, 2.4], roof: 2.1 }, wheel: 0.42 });
  c.root.add(box(c.width - 0.02, 1.25, 3.6, lam('#f2f2f4', { roughness: 0.4 }), 0, 1.75, -1.05));
  sideSign(c, 'MEDIC ONE', '#f2f2f4', '#d42a2a', 1.95, -1.05, 2.4, 0.4, c.width / 2 + 0.0);
  return optimizeCar(c);
}
// ---------- more boats: a shared hull, then what's on deck
function hull(style: CarStyle, L: number, W: number, deep: number, stripe: string, top: number, accel: number) {
  const root = new THREE.Group();
  const sh = new THREE.Shape();
  sh.moveTo(-L / 2, deep); sh.lineTo(L / 2 - L * 0.18, deep); sh.quadraticCurveTo(L / 2, deep + 0.05, L / 2, deep - 0.3); sh.lineTo(L / 2 - L * 0.16, -0.1); sh.lineTo(-L / 2, -0.1); sh.closePath();
  const hg = new THREE.ExtrudeGeometry(sh, { depth: W, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 }); hg.translate(0, 0, -W / 2); hg.rotateY(-Math.PI / 2);
  root.add(new THREE.Mesh(hg, lam(style.body, { roughness: 0.35, metalness: 0.15 })));
  root.add(box(W + 0.14, 0.12, L * 0.82, lam(stripe), 0, deep - 0.2, -0.1));
  const brake = new THREE.MeshStandardMaterial({ color: '#8a1010', emissive: '#600000', emissiveIntensity: 0.6, roughness: 0.2 });
  const hl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshStandardMaterial({ color: '#fff8e0', emissive: '#fff3c8', emissiveIntensity: 0.6 })); hl.position.set(0, deep + 0.05, L / 2 - 0.15); root.add(hl);
  root.add(box(0.1, 0.06, 0.04, brake, 0, deep, -L / 2 + 0.05));
  root.add(box(0.4, 0.7, 0.4, lam('#1a1a1e'), 0, deep, -L / 2 - 0.15)); // the outboard
  root.userData.seat = deep + 0.25;
  return { root, wheels: [], front: [hl], brake, length: L, width: W, style, top, accel } as CarModel;
}
const finish = (c: CarModel) => { c.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; }); return c; };
// WAKE BREAKER: the quick speedboat. A long pointed nose, a wraparound windscreen, two-tone stripes
function makeWakeBreaker(style: CarStyle) {
  const c = hull(style, 5.6, 2.0, 0.6, '#d42a2a', 28, 11);
  c.root.add(box(1.7, 0.4, 0.06, new THREE.MeshStandardMaterial({ color: '#1a2230', metalness: 0.9, roughness: 0.05, transparent: true, opacity: 0.7 }), 0, 0.85, 0.5));
  c.root.add(box(1.6, 0.06, 2.4, lam('#f2ead8'), 0, 0.62, -1.0), box(1.3, 0.35, 0.5, lam('#d42a2a'), 0, 0.8, -1.6));
  return finish(c);
}
// RIVER WATCH: the fast patrol launch. A cabin with a light bar, RIVER WATCH on the hull, a big blue band
function makeRiverWatch(style: CarStyle) {
  const c = hull(style, 6.6, 2.3, 0.75, '#1d2f66', 26, 10);
  c.root.add(box(1.8, 1.0, 1.9, lam('#f4f4f6'), 0, 1.25, 0.0), box(1.82, 0.38, 1.92, new THREE.MeshStandardMaterial({ color: '#1a2230', metalness: 0.9, roughness: 0.06 }), 0, 1.45, 0.0));
  const red = new THREE.MeshBasicMaterial({ color: '#ff2a2a', toneMapped: false }), blue = new THREE.MeshBasicMaterial({ color: '#2a6aff', toneMapped: false });
  c.root.add(box(0.5, 0.12, 0.2, red, -0.3, 1.82, 0.2), box(0.5, 0.12, 0.2, blue, 0.3, 1.82, 0.2));
  sideSign(c, 'RIVER WATCH', '#f4f4f6', '#1d2f66', 0.45, -0.6, 2.6, 0.32, 1.2);
  return finish(c);
}
// BACKWATER: the rare utility launch. A flat-bottomed work boat, dull green, a canopy on poles, a coil of line
function makeBackwater(style: CarStyle) {
  const c = hull(style, 5.0, 2.2, 0.55, '#8a7a4a', 20, 7);
  const pole = lam('#3a3a30', { metalness: 0.5 });
  for (const x of [-0.85, 0.85]) for (const z of [-1.4, 0.2]) c.root.add(box(0.06, 1.3, 0.06, pole, x, 1.2, z));
  c.root.add(box(1.9, 0.06, 1.9, lam('#5a5a3a', { roughness: 0.95 }), 0, 1.86, -0.6));
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.07, 6, 14), lam('#c8b088')); coil.rotation.x = Math.PI / 2; coil.position.set(0.5, 0.68, 1.3); c.root.add(coil);
  return finish(c);
}
// ---------- aircraft
// PARCEL HEAVY: the background cargo jet. White, a teal belly band and a gold tail, no windows down the side
export function makeParcelHeavy() {
  const g = new THREE.Group(), white = lam('#f4f4f6', { roughness: 0.4 }), teal = lam('#1c6f78'), gold = lam('#f5c542');
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(2.4, 34, 6, 14).rotateX(Math.PI / 2), white); g.add(body);
  g.add(box(4.9, 1.0, 30, teal, 0, -1.6, 0));
  const wing = new THREE.Mesh(new THREE.BoxGeometry(44, 0.5, 6), white); wing.position.set(0, -0.8, 1); g.add(wing);
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 4.5, 12).rotateX(Math.PI / 2), lam('#c8ccd4', { metalness: 0.6 })); e.position.set(sx * 9, -2.2, 3); g.add(e); }
  g.add(box(16, 0.4, 3.5, white, 0, 1.5, -17.5), box(0.5, 7, 5, gold, 0, 4.5, -17.5));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(18, 1.6), new THREE.MeshBasicMaterial({ map: signTex('PARCEL HEAVY · AIR FREIGHT', '#f4f4f6', '#1c6f78', { w: 512, h: 46 }), transparent: true }));
  for (const sx of [-1, 1]) { const s2 = sign.clone(); s2.rotation.y = sx * Math.PI / 2; s2.position.set(sx * 2.42, 0.6, 2); g.add(s2); }
  const blink = new THREE.MeshBasicMaterial({ color: '#ff2a2a', toneMapped: false }); g.add(box(0.5, 0.5, 0.5, blink, 0, -2.5, 0));
  g.userData.blink = blink;
  return g;
}
// a helicopter: a rounded cabin, a tail boom, a two-blade main rotor and a tail rotor. CHANNEL SEVEN is white and blue
// with a 7 on the side; METRO AIR is navy with the patrol's gold band and a searchlight cone underneath
export function makeHeli(kind: 'news' | 'police') {
  const g = new THREE.Group();
  const body = lam(kind === 'news' ? '#f4f4f6' : '#1d2f66', { roughness: 0.35, metalness: 0.2 }), trim = lam(kind === 'news' ? '#2a5bb8' : '#f5c542');
  const cab = new THREE.Mesh(new THREE.SphereGeometry(1.3, 14, 10), body); cab.scale.set(1, 0.95, 1.5); g.add(cab);
  g.add(box(1.6, 0.6, 0.06, new THREE.MeshStandardMaterial({ color: '#1a2230', metalness: 0.9, roughness: 0.05 }), 0, 0.3, 1.85));
  g.add(box(0.4, 0.4, 4.6, body, 0, 0.3, -3.6), box(0.1, 1.2, 0.8, trim, 0, 0.9, -5.7));
  for (const sx of [-1, 1]) g.add(box(0.08, 0.08, 2.6, lam('#2a2a30'), sx * 0.8, -1.35, 0));
  g.add(box(2.64, 0.3, 1.6, trim, 0, -0.1, 0.2));
  const rotor = new THREE.Group(); rotor.add(box(9, 0.06, 0.32, lam('#2a2a30'), 0, 0, 0), box(0.32, 0.06, 9, lam('#2a2a30'), 0, 0, 0)); rotor.position.y = 1.45; g.add(rotor);
  const tail = new THREE.Group(); tail.add(box(0.05, 1.4, 0.16, lam('#2a2a30'), 0, 0, 0)); tail.position.set(0.25, 0.4, -5.7); g.add(tail);
  if (kind === 'news') {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), new THREE.MeshBasicMaterial({ map: signTex('7', '#2a5bb8', '#f4f4f6', { w: 64, h: 40 }) }));
    for (const sx of [-1, 1]) { const s2 = sign.clone(); s2.rotation.y = sx * Math.PI / 2; s2.position.set(sx * 1.32, 0.15, -0.2); g.add(s2); }
  } else {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(9, 50, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#fff6d0', transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide }));
    cone.position.set(0, -26, 0.6); g.add(cone); g.userData.cone = cone;
  }
  const red = new THREE.MeshBasicMaterial({ color: '#ff2a2a', toneMapped: false }), blue = new THREE.MeshBasicMaterial({ color: kind === 'news' ? '#ffffff' : '#2a6aff', toneMapped: false });
  g.add(box(0.2, 0.2, 0.2, red, -0.6, -1.0, 1.2), box(0.2, 0.2, 0.2, blue, 0.6, -1.0, 1.2));
  g.userData = { ...g.userData, rotor, tail, red, blue };
  return g;
}
// FIELDHOPPER: the little high-wing prop plane, yellow with a red nose, two wheels and a tail dragger. The HULL is the
// same airframe wrecked: a wing torn off, the prop bent, the paint gone dull
export function makeFieldhopper(style: CarStyle, hullOnly = false): CarModel {
  const root = new THREE.Group();
  const paint = lam(hullOnly ? '#a88a3a' : style.body, { roughness: hullOnly ? 0.9 : 0.4 }), red = lam(hullOnly ? '#6a3a2a' : '#d42a2a'), dark = lam('#1a1a1e');
  const fus = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 4.2, 6, 12).rotateX(Math.PI / 2), paint); fus.position.y = 1.35; root.add(fus);
  root.add(box(1.0, 0.55, 1.1, new THREE.MeshStandardMaterial({ color: '#1a2230', metalness: 0.9, roughness: 0.06 }), 0, 1.85, 0.5));
  const wingL = box(4.2, 0.12, 1.4, paint, -2.4, 2.15, 0.4), wingR = box(4.2, 0.12, 1.4, paint, 2.4, 2.15, 0.4);
  root.add(wingL); if (!hullOnly) root.add(wingR); else { wingR.position.set(3.2, 0.1, -1.0); wingR.rotation.set(0.2, 0.6, 0.15); root.add(wingR); }
  root.add(box(2.6, 0.08, 0.8, paint, 0, 1.55, -2.6), box(0.08, 1.0, 0.8, red, 0, 2.0, -2.7));
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.6, 12).rotateX(Math.PI / 2), red); nose.position.set(0, 1.35, 2.75); root.add(nose);
  const prop = new THREE.Group(); prop.add(box(0.12, 2.0, 0.06, dark, 0, 0, 0)); prop.position.set(0, 1.35, 3.1); if (hullOnly) prop.rotation.set(0.5, 0, 0.9); root.add(prop);
  const wheels: THREE.Object3D[] = [];
  for (const sx of [-0.85, 0.85]) { const w = new THREE.Group(); w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.18, 12).rotateZ(Math.PI / 2), dark)); w.position.set(sx, 0.33, 1.0); root.add(w); wheels.push(w); root.add(box(0.06, 0.7, 0.06, lam('#3a3a40'), sx * 0.8, 0.75, 1.0)); }
  const tw = new THREE.Group(); tw.add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 10).rotateZ(Math.PI / 2), dark)); tw.position.set(0, 0.15, -2.6); root.add(tw);
  const brake = new THREE.MeshStandardMaterial({ color: '#8a1010', emissive: '#600000', emissiveIntensity: 0.6, roughness: 0.2 });
  root.add(box(0.12, 0.12, 0.05, brake, 0, 1.5, -3.0));
  root.userData.prop = prop;
  if (hullOnly) root.rotation.z = 0.12;
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  return { root, wheels, front: [], brake, length: 6.0, width: 2.2, style, top: 30, accel: 8 };
}
// SKYMANE: the MEMPHYS Water helicopter, parked on its pad on Mud Island (Jack, 5 Dec 2026). Our own design, no maker's
// marks: a rounded glass-nosed cabin in MEMPHYS blue over a white belly, a gold pinstripe, a slim boom with MEMPHYS down
// both sides, a swept fin with a water drop, a ducted tail fan, two skids, a four-blade main rotor. userData: rotor
// (spins about y), tail (the fan, spins about x), disc (the blur when it's up to speed), beacon (the red light on top)
export function makeSkymane(style: CarStyle): CarModel {
  const root = new THREE.Group();
  const paint = lam(style.body, { roughness: 0.32, metalness: 0.25 }), white = lam('#f4f4f6', { roughness: 0.4 }), gold = lam('#f5c542', { metalness: 0.5, roughness: 0.3 });
  const dark = lam('#1a1a1e', { metalness: 0.4 }), steel = lam('#9aa0a8', { metalness: 0.8, roughness: 0.3 });
  const glass = new THREE.MeshStandardMaterial({ color: '#2a3e54', metalness: 0.7, roughness: 0.08, side: THREE.DoubleSide });
  // the cabin: a stretched egg, the glass nose a second egg poking out the front, the white belly under it
  const cab = new THREE.Mesh(new THREE.SphereGeometry(1.15, 16, 12), paint); cab.scale.set(1, 1.0, 1.65); cab.position.set(0, 1.55, 0.2); root.add(cab);
  // pieces of the same egg laid just over it: the windshield wrapping the front, the white belly, the gold pinstripe
  const shell = (m: THREE.Material, p0: number, pl: number, t0: number, tl: number, k: number) => { const s = new THREE.Mesh(new THREE.SphereGeometry(1.15, 24, 14, p0, pl, t0, tl), m); s.scale.set(k, k, 1.65 * k); s.position.copy(cab.position); root.add(s); return s; };
  shell(glass, Math.PI / 2 - 1.05, 2.1, Math.PI * 0.16, Math.PI * 0.4, 1.012);
  shell(white, 0, Math.PI * 2, Math.PI * 0.6, Math.PI * 0.4, 1.008);
  shell(gold, 0, Math.PI * 2, Math.PI * 0.575, Math.PI * 0.03, 1.016);
  for (const p0 of [-0.42, Math.PI - 0.42]) shell(glass, p0, 0.84, Math.PI * 0.24, Math.PI * 0.22, 1.012); // the side windows
  // the engine hump and the mast
  root.add(box(1.0, 0.45, 1.6, paint, 0, 2.55, -0.25));
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.5, 10), steel); mast.position.set(0, 2.95, 0); root.add(mast);
  // the boom, tapering back, MEMPHYS down both sides; the swept fin with the drop; the stabilizer; the ducted fan
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.42, 4.6, 12).rotateX(Math.PI / 2), paint); boom.position.set(0, 1.85, -3.4); root.add(boom);
  const word = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.34), new THREE.MeshBasicMaterial({ map: signTex('MEMPHYS', '#1f56c0', '#ffffff', { w: 256, h: 34 }), transparent: true }));
  for (const sx of [-1, 1]) { const w = word.clone(); w.rotation.y = sx * Math.PI / 2; w.position.set(sx * 0.36, 1.88, -3.0); root.add(w); }
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 0.9), paint); fin.position.set(0, 2.55, -5.6); fin.rotation.x = -0.35; root.add(fin);
  const drop = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), lam('#5ac8ff', { emissive: '#1a5a8a', emissiveIntensity: 0.4 })); drop.scale.set(0.35, 1.25, 1); drop.position.set(0, 2.6, -5.55); root.add(drop);
  root.add(box(1.7, 0.07, 0.5, paint, 0, 1.9, -4.7), box(0.06, 0.32, 0.5, gold, -0.85, 1.95, -4.7), box(0.06, 0.32, 0.5, gold, 0.85, 1.95, -4.7));
  const duct = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.11, 8, 18).rotateY(Math.PI / 2), paint); duct.position.set(0, 1.95, -5.85); root.add(duct);
  const tail = new THREE.Group(); tail.add(box(0.04, 0.9, 0.12, dark, 0, 0, 0), box(0.04, 0.12, 0.9, dark, 0, 0, 0)); tail.position.set(0, 1.95, -5.85); root.add(tail);
  // the skids: two tubes on bent struts
  for (const sx of [-1, 1]) {
    const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.6, 8).rotateX(Math.PI / 2), steel); sk.position.set(sx * 1.05, 0.08, 0.15); root.add(sk);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.45, 8), steel); tip.position.set(sx * 1.05, 0.22, 2.0); tip.rotation.x = -0.9; root.add(tip);
    for (const z of [1.0, -0.8]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 6), steel); st.position.set(sx * 0.85, 0.5, z); st.rotation.z = sx * 0.45; root.add(st); }
  }
  // the main rotor: four long blades with gold tips on a hub, and the blur disc that shows once it's up to speed
  const rotor = new THREE.Group(), blade = lam('#22242a', { roughness: 0.5 });
  for (let k = 0; k < 4; k++) { const b = new THREE.Group(); b.add(box(4.6, 0.05, 0.3, blade, 2.45, 0, 0), box(0.3, 0.055, 0.31, gold, 4.6, 0, 0)); b.rotation.y = (k * Math.PI) / 2; rotor.add(b); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 10), steel); rotor.add(hub);
  rotor.position.set(0, 3.25, 0); root.add(rotor);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(4.95, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2a2c34', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  disc.position.set(0, 3.25, 0); disc.visible = false; root.add(disc);
  // nav lights (red left, green right), the strobe on the tail, the beacon on top, a landing light under the nose
  const red = new THREE.MeshBasicMaterial({ color: '#ff2a2a', toneMapped: false }), green = new THREE.MeshBasicMaterial({ color: '#2aff6a', toneMapped: false });
  root.add(box(0.12, 0.12, 0.12, red, -1.18, 1.5, 0.4), box(0.12, 0.12, 0.12, green, 1.18, 1.5, 0.4));
  const beacon = new THREE.MeshBasicMaterial({ color: '#ff2a2a', toneMapped: false }); root.add(box(0.16, 0.12, 0.16, beacon, 0, 2.82, -0.9));
  const hl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshStandardMaterial({ color: '#fff8e0', emissive: '#fff3c8', emissiveIntensity: 0.7 })); hl.position.set(0, 0.85, 1.7); root.add(hl);
  const brake = new THREE.MeshStandardMaterial({ color: '#8a1010', emissive: '#600000', emissiveIntensity: 0.6, roughness: 0.2 });
  root.add(box(0.14, 0.14, 0.05, brake, 0, 1.95, -6.0));
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o !== disc) o.castShadow = true; });
  root.userData.rotor = rotor; root.userData.tail = tail; root.userData.disc = disc; root.userData.beacon = beacon;
  root.userData.seat = 1.2;
  return { root, wheels: [], front: [hl], brake, length: 8.2, width: 2.4, style, top: 34, accel: 8 };
}
// SANDSKIPPER: the open-frame dune buggy. A tube cage, a bucket seat, the engine out back, long-travel balloon tires
function makeSandskipper(style: CarStyle) {
  const root = new THREE.Group();
  const tube = lam(style.body, { metalness: 0.4, roughness: 0.35 }), dark = lam('#1a1a1e'), L = 3.6, W = 1.9;
  root.add(box(1.3, 0.12, 2.6, lam('#3a3a40', { metalness: 0.5 }), 0, 0.55, 0));
  const bar = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
    const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1), len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, len, 6), tube); m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); root.add(m);
  };
  for (const sx of [-0.6, 0.6]) { bar(sx, 0.6, 1.4, sx, 1.5, 0.2); bar(sx, 1.5, 0.2, sx, 1.5, -0.7); bar(sx, 1.5, -0.7, sx, 0.6, -1.3); bar(sx, 0.6, 1.4, sx, 0.6, -1.3); }
  bar(-0.6, 1.5, 0.2, 0.6, 1.5, 0.2); bar(-0.6, 1.5, -0.7, 0.6, 1.5, -0.7);
  root.add(box(0.55, 0.6, 0.5, dark, 0, 0.9, -0.2)); // the seat
  root.add(box(0.9, 0.5, 0.7, lam('#c8ccd4', { metalness: 0.7 }), 0, 0.85, -1.35)); // the engine
  const wheels: THREE.Object3D[] = [];
  for (const sx of [-1, 1]) for (const z of [1.25, -1.2]) { const w = new THREE.Group(); w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.42, 14).rotateZ(Math.PI / 2), dark)); w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.44, 10).rotateZ(Math.PI / 2), tube)); w.position.set(sx * (W / 2), 0.45, z); root.add(w); wheels.push(w); }
  const brake = new THREE.MeshStandardMaterial({ color: '#8a1010', emissive: '#600000', emissiveIntensity: 0.6, roughness: 0.2 });
  const hl = box(0.5, 0.14, 0.06, new THREE.MeshStandardMaterial({ color: '#fff8e0', emissive: '#fff3c8', emissiveIntensity: 0.6 }), 0, 1.55, 0.25); root.add(hl);
  root.add(box(0.3, 0.1, 0.05, brake, 0, 0.7, -L / 2));
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  root.userData.seat = 0.95; // Mane rides out in the open
  return { root, wheels, front: [hl], brake, length: L, width: W, style, top: 27, accel: 12 } as CarModel;
}

// MAIN LINE TROLLEY: the old-style streetcar on Main. Green below, cream band with a row of windows, a raised
// clerestory roof, a pole up to the wire, MAIN LINE on the sides. Double-ended: it runs either way without turning
export function makeTrolley(style: CarStyle): CarModel {
  const root = new THREE.Group(), L = 10.4, W = 2.5;
  const green = lam(style.body, { roughness: 0.45 }), cream = lam('#efe4c4', { roughness: 0.5 }), dark = lam('#1a1a1e'), glass = new THREE.MeshStandardMaterial({ color: '#1a2230', metalness: 0.9, roughness: 0.06 });
  root.add(box(W, 1.0, L, green, 0, 0.95, 0));
  root.add(box(W, 1.15, L - 0.4, cream, 0, 2.02, 0));
  for (let i = 0; i < 8; i++) for (const sx of [-1, 1]) root.add(box(0.04, 0.72, 0.85, glass, sx * (W / 2 + 0.005), 2.08, -L / 2 + 1.15 + i * 1.15));
  for (const sz of [-1, 1]) root.add(box(1.9, 0.8, 0.04, glass, 0, 2.1, sz * (L / 2 - 0.19)));
  root.add(box(W + 0.12, 0.14, L - 0.1, green, 0, 2.66, 0), box(1.3, 0.34, L - 2.2, cream, 0, 2.9, 0), box(1.42, 0.08, L - 2.0, green, 0, 3.1, 0));
  root.add(box(W + 0.06, 0.12, L + 0.06, lam('#c8a040', { metalness: 0.5 }), 0, 1.47, 0));
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4.6), dark); pole.position.set(0, 4.1, -2.0); pole.rotation.x = -1.1; root.add(pole);
  const wheels: THREE.Object3D[] = [];
  for (const z of [3.4, 2.4, -2.4, -3.4]) for (const sx of [-1, 1]) { const w = new THREE.Group(); w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.14, 12).rotateZ(Math.PI / 2), dark)); w.position.set(sx * 0.9, 0.36, z); root.add(w); wheels.push(w); }
  for (const z of [2.9, -2.9]) root.add(box(2.0, 0.3, 1.8, dark, 0, 0.5, z));
  const lightM = new THREE.MeshStandardMaterial({ color: '#fff8e0', emissive: '#fff3c8', emissiveIntensity: 0.7 });
  const hl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), lightM); hl.position.set(0, 1.2, L / 2 + 0.02); root.add(hl);
  const hl2 = hl.clone(); hl2.position.z = -L / 2 - 0.02; root.add(hl2);
  const brake = new THREE.MeshStandardMaterial({ color: '#8a1010', emissive: '#600000', emissiveIntensity: 0.6, roughness: 0.2 });
  const c = { root, wheels, front: [hl], brake, length: L, width: W, style, top: 12, accel: 2 } as CarModel;
  sideSign(c, 'MAIN LINE', '#2a6a3a', '#f5c542', 1.0, 0, 4.2, 0.5);
  for (const sz of [-1, 1]) { const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.3), new THREE.MeshBasicMaterial({ map: signTex('MAIN ST', '#111114', '#f5c542', { w: 256, h: 48 }) })); sg.position.set(0, 2.6, sz * (L / 2 + 0.03)); if (sz < 0) sg.rotation.y = Math.PI; root.add(sg); }
  root.add(box(0.3, 0.12, 0.05, brake, 0.8, 1.2, -L / 2 - 0.02));
  root.userData.seat = 1.2;
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  return c;
}
// POCKET RUNNER: the little RC car out of the Pocket Circuit Van. A wedge body, a big wing, fat knobby tires, a whip
// antenna. Built full size, then shrunk to a quarter
export function makePocketRunner(style: CarStyle): CarModel {
  const c = makeCar({ ...style, kind: 'coupe', prof: { L: 4.2, W: 2.0, belt: 0.75, roof: 1.15, cabin: [-1.0, -0.6, 0.5, 0.9] }, wheel: 0.52 });
  c.root.add(box(2.0, 0.08, 0.6, lam('#111114'), 0, 1.5, -1.8), box(0.08, 0.5, 0.4, lam('#111114'), -0.8, 1.25, -1.8), box(0.08, 0.5, 0.4, lam('#111114'), 0.8, 1.25, -1.8));
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2), lam('#f5c542')); ant.position.set(0.7, 2.0, -1.2); c.root.add(ant);
  const g = new THREE.Group(); g.add(c.root); c.root.scale.setScalar(0.26);
  c.root = g as unknown as THREE.Group; c.length *= 0.26; c.width *= 0.26;
  g.userData.seat = 0;
  return c;
}

// ---------- the patrol's bigger and stranger units (heat.ts adds the light bars and cannons)
// SLATE INTERCEPTOR: unmarked. A plain dark sedan, steel wheels, a spotlight by the mirror; its lights hide in the grille
export function makeSlateInterceptor() {
  const c = makeCar({ body: '#3a3e44', kind: 'sedan', name: 'SLATE INTERCEPTOR', id: 'slate-interceptor', prof: { L: 4.95, W: 1.88, belt: 1.0, roof: 1.46, cabin: [-1.5, -1.0, 0.4, 1.35] }, wheel: 0.37 });
  for (const w of c.wheels) w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.29, 12).rotateZ(Math.PI / 2), lam('#1a1a1e', { metalness: 0.5 })));
  const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.16, 8).rotateX(Math.PI / 2), chromeM()); spot.position.set(c.width / 2 - 0.05, 1.12, 1.15); c.root.add(spot);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.7), lam('#111114')); ant.position.set(0, 1.8, -1.6); c.root.add(ant);
  return optimizeCar(c);
}
// RESERVE HAULER: the heavy troop carrier. Olive drab cab-over with a canvas-topped cargo bed and big singles
export function makeReserveHauler() {
  const c = cabOver({ body: '#4a5a3a', kind: 'truck', name: 'RESERVE HAULER', id: 'reserve-hauler' }, 8.2, 2.5, '#4a5a3a');
  for (const w of c.wheels) w.scale.set(1.3, 1.15, 1.15);
  c.root.add(box(2.5, 0.5, 5.4, lam('#4a5a3a'), 0, 1.55, -1.3), box(2.4, 1.5, 5.3, lam('#6a6a4a', { roughness: 0.95 }), 0, 2.55, -1.3));
  for (let k = 0; k < 5; k++) c.root.add(box(2.45, 0.05, 0.08, lam('#4a4a34'), 0, 3.3, -3.6 + k * 1.15));
  sideSign(c, 'BLUFF CITY RESERVE', '#4a5a3a', '#f2ead8', 1.55, -1.3, 3.0, 0.3, 1.26);
  return optimizeCar(c);
}
// BASTION: the Hydro Guard's tracked water tank. A low armored hull on two long tracks, a turret with a water cannon
export function makeBastion(): CarModel {
  const root = new THREE.Group();
  const hullM = lam('#4a5a3a', { metalness: 0.3, roughness: 0.6 }), dark = lam('#1a1a1e', { roughness: 0.85 }), gold = lam('#f5c542');
  const L = 7.0, W = 3.2;
  root.add(box(W - 0.9, 1.0, L - 0.6, hullM, 0, 1.15, 0));
  const glacis = box(W - 0.9, 0.12, 1.4, hullM, 0, 1.45, L / 2 - 0.85); glacis.rotation.x = 0.45; root.add(glacis);
  const wheels: THREE.Object3D[] = [];
  for (const sx of [-1, 1]) {
    root.add(box(0.7, 0.95, L, dark, sx * (W / 2 - 0.35), 0.5, 0));
    root.add(box(0.75, 0.08, L - 0.4, hullM, sx * (W / 2 - 0.35), 1.02, 0)); // the fender over the track
    for (let k = 0; k < 6; k++) { const w = new THREE.Group(); w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.72, 12).rotateZ(Math.PI / 2), lam('#2a2a30', { metalness: 0.4 }))); w.position.set(sx * (W / 2 - 0.35), 0.4, -L / 2 + 0.7 + k * (L - 1.4) / 5); root.add(w); wheels.push(w); }
  }
  root.add(box(1.9, 0.75, 2.2, hullM, 0, 2.0, -0.3)); // the turret
  for (const sx of [-1, 1]) root.add(box(0.02, 0.18, 2.6, gold, sx * (W / 2 - 0.44), 1.35, 0));
  const brake = new THREE.MeshStandardMaterial({ color: '#8a1010', emissive: '#600000', emissiveIntensity: 0.6, roughness: 0.2 });
  const front: THREE.Object3D[] = [];
  for (const sx of [-0.8, 0.8]) { const hl = box(0.3, 0.16, 0.06, new THREE.MeshStandardMaterial({ color: '#fff8e0', emissive: '#fff3c8', emissiveIntensity: 0.6 }), sx, 1.4, L / 2 - 0.3); root.add(hl); front.push(hl); root.add(box(0.28, 0.12, 0.05, brake, sx, 1.2, -L / 2 + 0.28)); }
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  return { root, wheels, front, brake, length: L, width: W, style: { body: '#4a5a3a', kind: 'truck', name: 'BASTION', id: 'bastion' }, top: 12, accel: 3 };
}

// ---------- the roster: 62 slots, in the order of Jack's list

const S = (id: string, name: string, cat: Cat, base: CarStyle['kind'], paints: string[], tip: string, h: Handling, more: Partial<Spec> = {}): Spec => ({ id, name, cat, base, paints, tip, h, built: false, ...more });
const BIG = { zones: { 'THE FAIRGROUNDS': 2 } };
export const ROSTER: Spec[] = [
  // Sports cars · 4
  S('bluff-v8', 'BLUFF V8', 'SPORTS', 'coupe', ['#c8202a', '#f5c542', '#1a1a22'], 'LOUD, LONG HOOD, LOOSE REAR. FEEL EVERY STAB OF THROTTLE', { top: 34, accel: 14, turn: 1.12, grip: 0.78, tough: 0.9, loose: 0.45 }, { built: true, make: makeBluffV8, where: { traffic: 0.4, roads: [[/Riverside/, 4]], night: 1.5 } }),
  S('velari', 'VELARI', 'SPORTS', 'coupe', ['#e8e8ee', '#ff7a1a', '#2a2a30'], 'LOW, WIDE, SHARP. MIND THE GARAGE RAMPS', { top: 36, accel: 15, turn: 1.3, grip: 1.25, tough: 0.7 }, { built: true, make: makeVelari, where: { traffic: 0.25, zones: { DOWNTOWN: 4, RIVERFRONT: 3 } } }),
  S('furnace-gt', 'FURNACE GT', 'SPORTS', 'coupe', ['#f5c542', '#8a1a1a'], 'THE FASTEST THING ON FOUR WHEELS. BRAKE EARLY', { top: 42, accel: 17, turn: 1.15, grip: 1.1, tough: 0.7, brake: 0.7 }, { built: true, make: makeFurnace, where: { traffic: 0.05, night: 3 } }),
  S('sunliner', 'SUNLINER', 'SPORTS', 'coupe', ['#3a8ad4', '#e8d7a0', '#2a8a4a'], 'LIGHT OPEN ROADSTER. ROTATES QUICK, PLACES EASY', { top: 31, accel: 13, turn: 1.4, grip: 1.05, tough: 0.65 }, { built: true, make: (st: CarStyle, sd: number) => makeSunliner(st, sd), where: { traffic: 0.4, zones: { 'OVERTON PARK': 3, MIDTOWN: 1.5 }, day: 1.5 } }),
  // SUVs and off-road · 3
  S('yardhand', 'YARDHAND', 'SUV', 'pickup', ['#e8e4d8', '#5a7a5a', '#8a3a2a', '#c8b088', '#4a5a7a', '#6a6a6e'], 'OLD WORK PICKUP. BOARDS, CONES AND TOOLS IN THE BED', { top: 23, accel: 8.5, turn: 0.95, grip: 0.9, tough: 1.3 },
    { built: true, make: makeYardhand, where: { traffic: 2, parked: 2, zones: { MIDTOWN: 2, 'THE FAIRGROUNDS': 2.5, 'COOPER-YOUNG': 2, 'ORANGE MOUND': 1.5 }, roads: [[/^Union Avenue/, 2]], day: 1.6, night: 0.4 } }),
  S('parkway-xl', 'PARKWAY XL', 'SUV', 'suv', ['#1a1a22', '#d8d8dc', '#5a2a2a'], 'BIG FAMILY SUV. SITS HIGH, LEANS IN THE TURNS', { top: 25, accel: 9, turn: 0.85, grip: 0.9, tough: 1.35 }, { built: true, make: makeParkway, where: { traffic: 1, parked: 1, ...BIG, zones: { 'OVERTON PARK': 2, 'THE FAIRGROUNDS': 2 } } }),
  S('delta-reserve', 'DELTA RESERVE', 'SUV', 'suv', ['#3a4a2a', '#c8b088'], 'CHUNKY TIRES, BIG CLEARANCE. GRASS AND ROUGH LOTS ARE FINE', { top: 24, accel: 9.5, turn: 0.9, grip: 0.95, tough: 1.6 }, { built: true, make: makeDelta, where: { traffic: 0.3 } }),
  // Vans · 8
  S('carpool', 'CARPOOL', 'VAN', 'van', ['#c8c8d0', '#5a2a2a', '#2a4a6a'], 'FRONT-DRIVE MINIVAN. LIGHT STEERING, SLIDING DOORS', { top: 24, accel: 8.5, turn: 0.95, grip: 1.0, tough: 1.1 }, { built: true, make: makeCarpool, where: { traffic: 0.8, zones: { 'OVERTON PARK': 2.5 } } }),
  S('weekender', 'WEEKENDER', 'VAN', 'van', ['#e8d7a0', '#7a5a3a'], 'OLD PASSENGER VAN. SOFT, FLOATY, LOTS OF GLASS', { top: 21, accel: 7, turn: 0.75, grip: 0.8, tough: 1.3 }, { built: true, make: makeWeekender, where: { traffic: 0.4, night: 2 } }),
  S('freezer-bell', 'FREEZER BELL', 'VAN', 'van', ['#f4f4f0'], 'ICE-CREAM TRUCK. STOP AND RING THE CHIME', { top: 19, accel: 6, turn: 0.75, grip: 0.9, tough: 1.2 }, { built: true, make: makeFreezerBell, where: { traffic: 0.15, day: 2, night: 0 } }),
  S('bluffworks', 'BLUFFWORKS', 'VAN', 'van', ['#f4f4f0'], 'CONTRACTOR VAN. LADDERS UP TOP, A CREW AT THE JOB SITE', { top: 22, accel: 7.5, turn: 0.75, grip: 0.85, tough: 1.4 }, { built: true, make: makeBluffworks, where: { traffic: 0.5, day: 2, night: 0.2 } }),
  S('parcel-compact', 'PARCEL COMPACT', 'VAN', 'van', ['#f4f4f0', '#3a3a44'], 'SHORT CARGO VAN. FITS THE ALLEYS', { top: 23, accel: 8, turn: 0.95, grip: 0.95, tough: 1.15 }, { built: true, make: makeParcelCompact, where: { traffic: 0.6 } }),
  S('haulwell', 'HAULWELL', 'VAN', 'van', ['#f2f2f0', '#f2f2f0', '#d8d0b8', '#8a8a90', '#2a3a5a', '#3a3a3e'], 'FULL-SIZE PANEL VAN. WIDE TURNS, HEAVY STOPS', { top: 22, accel: 7.5, turn: 0.72, grip: 0.85, tough: 1.45, brake: 0.75 },
    { built: true, make: makeHaulwell, where: { traffic: 1.5, parked: 1, zones: { 'SOUTH MAIN': 3, DOWNTOWN: 2, 'BEALE STREET': 1.5, MIDTOWN: 1.3 }, roads: [[/^Union Avenue/, 1.5]], day: 1.4, night: 0.5 } }),
  S('lockbox', 'LOCKBOX', 'VAN', 'van', ['#5a6a5a'], 'ARMORED CASH TRUCK. HEAVY DOORS, SLOW OFF THE LINE', { top: 21, accel: 5, turn: 0.7, grip: 0.9, tough: 2.4 }, { built: true, make: makeLockbox, where: { traffic: 0.15, zones: { DOWNTOWN: 3 }, day: 2, night: 0 } }),
  S('pocket-circuit-van', 'POCKET CIRCUIT VAN', 'VAN', 'van', ['#7a3ab8'], 'HOBBY VAN. PARK IT AT THE LOT TO RUN THE RC CAR', { top: 22, accel: 7.5, turn: 0.8, grip: 0.9, tough: 1.2 }, { built: true, make: makePocketVan, where: { traffic: 0.1 } }),
  // Coupes and compacts · 5
  S('sunday-classic', 'SUNDAY CLASSIC', 'COMPACT', 'boxy', ['#e8d7a0', '#5a2a4a', '#2a4a3a'], 'LONG PERSONAL-LUXURY COUPE. SOFT, SLOW AND SATISFYING', { top: 26, accel: 9, turn: 0.85, grip: 0.8, tough: 1.4 }, { built: true, make: makeSundayClassic, where: { traffic: 0.6, parked: 1 } }),
  S('levee-coupe', 'LEVEE COUPE', 'COMPACT', 'coupe', ['#8a8a6a', '#3a5a8a', '#a83a2a'], 'BOXY CHEAP TWO-DOOR. SOMEBODY\'S FAVORITE FIRST CAR', { top: 26, accel: 9.5, turn: 1.1, grip: 0.95, tough: 0.95, brake: 0.8 }, { built: true, make: makeLeveeCoupe, where: { traffic: 0.8, parked: 1 } }),
  S('turnkey', 'TURNKEY', 'COMPACT', 'sedan', ['#b8a888', '#8a2a2a', '#5a6a5a', '#c8c0a8', '#4a5a7a', '#9a9aa0', '#6a4a3a'], 'CHEAP LITTLE ECONOMY CAR. EASY TO PARK, EASY TO REPLACE', { top: 24, accel: 9, turn: 1.15, grip: 1.0, tough: 0.8 },
    { built: true, make: makeTurnkey, where: { traffic: 3, parked: 3, zones: { 'ORANGE MOUND': 2, MIDTOWN: 1.5, 'MEDICAL DISTRICT': 1.4 }, roads: [[/^Union Avenue/, 2.5], [/Lamar|Airways|Park Avenue/, 1.6]] } }),
  // the rare staged Turnkey: pop the trunk and it's packed with open 24-can trays of MEMPHYS Water (Jack's call)
  S('turnkey-afterhours', 'TURNKEY AFTERHOURS', 'COMPACT', 'sedan', ['#4a4a50'], 'DRIVES LIKE A TURNKEY. THE TRUNK IS FULL OF MEMPHYS WATER CASES', { top: 24, accel: 9, turn: 1.15, grip: 1.0, tough: 0.8 }, { built: true, make: makeAfterhours, where: { traffic: 0 } }),
  S('backbeat', 'BACKBEAT', 'COMPACT', 'coupe', ['#7a3a1a', '#1a3a2a', '#c8a020', '#26262c', '#8a1a1a', '#2a3a6a'], 'REAR-DRIVE MUSCLE. PUSH IT AND THE TAIL COMES AROUND', { top: 32, accel: 13, turn: 1.1, grip: 0.74, tough: 1.1, loose: 0.55 },
    { built: true, make: makeBackbeat, where: { traffic: 1.3, parked: 1.2, zones: { 'OVERTON SQUARE': 1.6, 'BEALE STREET': 1.4 }, night: 2.6, late: 3.2 } }),
  // the paper-tag pair · 2 (one SEDAN, one COMPACT): drive-out tags, no fear. Modest numbers everywhere (realtraffic.ts caps how many are out)
  S('ultima', 'ULTIMA', 'SEDAN', 'sedan', ['#b8bcc4', '#8a1a22', '#5a5e66', '#f0f0ee', '#1a1a22', '#2a3a5a'], 'PAPER-TAG SEDAN. DRIVE-OUT TAG, NO BLINKERS, NO FEAR', { top: 30, accel: 11, turn: 1.1, grip: 0.95, tough: 0.85 },
    { built: true, reckless: true, make: makeUltima, where: { traffic: 1.8, parked: 0.6, night: 1.4 } }),
  S('unlimited', 'UNLIMITED', 'COMPACT', 'coupe', ['#8a1a22', '#1a1a22', '#f0f0ee', '#b8bcc4', '#3a3e46'], 'PAPER-TAG SPORT COUPE. LOUD, LOW, ALWAYS LATE FOR SOMETHING', { top: 34, accel: 13.5, turn: 1.12, grip: 0.86, tough: 0.85, loose: 0.35 },
    { built: true, reckless: true, make: makeUnlimited, where: { traffic: 1.1, parked: 0.4, night: 1.8, late: 2.2 } }),
  // Sedans, wagons and limos · 4
  S('gateway', 'GATEWAY', 'SEDAN', 'sedan', ['#b8b8c0', '#f0f0ee', '#2a3a5a', '#c8b898', '#5a5a62', '#6a2a2a', '#2a2a30'], 'THE EVERYDAY SEDAN. PREDICTABLE, EVERYWHERE', { top: 27, accel: 10, turn: 1.0, grip: 1.05, tough: 1.0 },
    { built: true, make: makeGateway, where: { traffic: 4, parked: 3, zones: { DOWNTOWN: 1.3, 'MEDICAL DISTRICT': 1.5, CROSSTOWN: 1.3 } } }),
  S('longroof', 'LONGROOF', 'SEDAN', 'boxy', ['#8a6a4a', '#5a7a8a', '#e8e0c8'], 'OLD STATION WAGON. EASYGOING, ROOM IN THE BACK', { top: 25, accel: 8.5, turn: 0.9, grip: 0.9, tough: 1.2 }, { built: true, make: makeLongroof, where: { traffic: 0.6, parked: 1 } }),
  S('executive', 'EXECUTIVE', 'SEDAN', 'sedan', ['#1a1a22', '#5a5a62', '#e8e8ee'], 'UPSCALE FOUR-DOOR. COMPOSED AND QUICK', { top: 30, accel: 12, turn: 1.05, grip: 1.1, tough: 1.1 }, { built: true, make: (st: CarStyle, sd: number) => makeExecutive(st, sd), where: { traffic: 0.6, zones: { DOWNTOWN: 3, RIVERFRONT: 2 } } }),
  S('marquee', 'MARQUEE', 'SEDAN', 'boxy', ['#1a1a22', '#f4f4f0'], 'STRETCH LIMO. PLAN YOUR TURNS', { top: 25, accel: 8, turn: 0.55, grip: 0.9, tough: 1.4 }, { built: true, make: makeMarquee, where: { traffic: 0.1, zones: { 'BEALE STREET': 4, DOWNTOWN: 3 }, night: 3 } }),
  // Industrial · 4
  S('iron-deck', 'IRON DECK', 'INDUSTRIAL', 'truck', ['#2a5bb8', '#c8202a'], 'OPEN-DECK RIG FOR THE BIG STUFF', { top: 20, accel: 5.5, turn: 0.6, grip: 0.8, tough: 2.0 }, { built: true, make: makeIronDeck, where: { traffic: 0.3, zones: { 'THE FAIRGROUNDS': 2 }, day: 2, night: 0.1 } }),
  S('hubrunner', 'HUBRUNNER', 'INDUSTRIAL', 'truck', ['#e8e8ee', '#2a2a30'], 'HIGHWAY TRACTOR. STRONG PULL, HUGE TURNING CIRCLE', { top: 24, accel: 6, turn: 0.5, grip: 0.8, tough: 2.2 }, { built: true, make: makeHubrunner, where: { traffic: 0.2, roads: [[/Interstate|Crump|Lamar/, 4]] } }),
  S('dockhand', 'DOCKHAND', 'INDUSTRIAL', 'truck', ['#e8e8ee'], 'MEDIUM BOX TRUCK. THINK BEFORE THE DRIVEWAY', { top: 21, accel: 6.5, turn: 0.62, grip: 0.8, tough: 1.9 }, { built: true, make: (st: CarStyle) => makeBoxTruck(st, false, 'DOCKHAND DELIVERY'), where: { traffic: 0.6, day: 1.5 } }),
  S('crossdock', 'CROSSDOCK', 'INDUSTRIAL', 'truck', ['#e8e8ee'], 'BIG BOX TRUCK. TALL, LONG STOPS', { top: 20, accel: 5.5, turn: 0.55, grip: 0.8, tough: 2.1, brake: 0.7 }, { built: true, make: (st: CarStyle) => makeBoxTruck(st, true, 'CROSSDOCK FREIGHT'), where: { traffic: 0.3, day: 1.5 } }),
  // Public service · 7
  S('meter-king', 'METER KING', 'SERVICE', 'sedan', ['#f5c542'], 'THE REWARD CAB. TOUGHER, QUICKER, GOLD ROOF LIGHT', { top: 31, accel: 12, turn: 1.05, grip: 1.05, tough: 1.6 }, { built: true, make: makeMeterKing, where: { traffic: 0 } }),
  S('city-loop', 'CITY LOOP', 'SERVICE', 'truck', ['#f2f2f0'], 'LOCAL BUS. RUN THE LOOP: PULL UP AT EACH STOP AND LET THEM ON', { top: 18, accel: 4.5, turn: 0.5, grip: 0.85, tough: 2.2, brake: 0.8 }, { built: true, make: makeCityLoop, where: { traffic: 0 } }),
  S('corner-cab', 'CORNER CAB', 'SERVICE', 'boxy', ['#f5c542'], 'OLD BULKY TAXI. SLOW STEERING, SOFT RIDE', { top: 25, accel: 8.5, turn: 0.82, grip: 0.85, tough: 1.4 }, { built: true, make: makeCornerCab, where: { traffic: 0.4, night: 2.5 } }),
  S('gate-shuttle', 'GATE SHUTTLE', 'SERVICE', 'truck', ['#2a5bb8'], 'EVENT COACH. PICK UP A GROUP, DROP THEM AT THE GATE', { top: 22, accel: 5, turn: 0.48, grip: 0.85, tough: 2.2 }, { built: true, make: makeGateShuttle, where: { traffic: 0 } }),
  S('yellow-fare', 'YELLOW FARE', 'SERVICE', 'sedan', ['#f5c542'], 'TAXI. SWITCH ON THE METER, TAKE A FARE', { top: 27, accel: 10, turn: 1.0, grip: 1.0, tough: 1.1 }, { built: true, make: makeYellowFare, where: { traffic: 0.7, zones: { DOWNTOWN: 2, 'BEALE STREET': 2 } } }),
  S('main-line-trolley', 'MAIN LINE TROLLEY', 'SERVICE', 'truck', ['#2a6a3a'], 'THE MAIN STREET TROLLEY. IT DRIVES ITSELF', { top: 12, accel: 2, turn: 0, grip: 1, tough: 3 }, { where: { traffic: 0, parked: 0 }, built: true, make: makeTrolley }),
  S('clean-sweep', 'CLEAN SWEEP', 'SERVICE', 'truck', ['#3a7a3a'], 'GARBAGE TRUCK. STOPS AT EVERY CURB', { top: 18, accel: 4.5, turn: 0.55, grip: 0.8, tough: 2.3 }, { built: true, make: makeCleanSweep, where: { traffic: 0.3, day: 1, night: 0 } }),
  // Miscellaneous · 2
  S('sandskipper', 'SANDSKIPPER', 'MISC', 'coupe', ['#f5c542', '#ff6a1a'], 'OPEN-FRAME BUGGY. LONG SUSPENSION, BORN FOR DIRT', { top: 27, accel: 12, turn: 1.3, grip: 0.8, tough: 0.9 }, { built: true, make: makeSandskipper, where: { traffic: 0 } }),
  S('pocket-runner', 'POCKET RUNNER', 'MISC', 'coupe', ['#d42a2a'], 'THE LITTLE RC CAR. CURBS ARE CLIFFS', { top: 14, accel: 14, turn: 1.6, grip: 1.1, tough: 0.3 }, { where: { traffic: 0, parked: 0 }, built: true, make: makePocketRunner }),
  // Government and emergency · 8
  S('medic-one', 'MEDIC ONE', 'EMERGENCY', 'van', ['#f2f2f4'], 'AMBULANCE. LIGHTS, SIREN, A CREW THAT HELPS', { top: 26, accel: 9, turn: 0.8, grip: 0.9, tough: 1.5 }, { built: true, ride: false, where: { traffic: 0 } }),
  S('reserve-hauler', 'RESERVE HAULER', 'EMERGENCY', 'truck', ['#4a5a3a'], 'HEAVY TROOP CARRIER. ROLLS OUT AT TOP HEAT', { top: 19, accel: 4.5, turn: 0.5, grip: 0.85, tough: 2.6 }, { built: true, ride: false, where: { traffic: 0 } }),
  S('shield-van', 'SHIELD VAN', 'EMERGENCY', 'van', ['#1d2f66'], 'ARMORED RESPONSE VAN WITH A ROOF HOSE. HEAT 5 AND UP', { top: 24, accel: 8, turn: 0.72, grip: 0.9, tough: 2.2 }, { built: true, ride: false, where: { traffic: 0 } }),
  S('slate-interceptor', 'SLATE INTERCEPTOR', 'EMERGENCY', 'sedan', ['#3a3e44'], 'UNMARKED PURSUIT SEDAN. HIDDEN LIGHTS, BIG PULL. HEAT 3 AND UP', { top: 34, accel: 14, turn: 1.1, grip: 1.1, tough: 1.3 }, { built: true, ride: false, where: { traffic: 0 } }),
  S('engine-9', 'ENGINE 9', 'EMERGENCY', 'van', ['#c8202a'], 'FIRE ENGINE. HOLD FIRE FOR THE ROOF CANNON, HORN FOR THE SIREN', { top: 22, accel: 7, turn: 0.66, grip: 0.85, tough: 1.9, brake: 0.8 }, { built: true }),
  S('metro-patrol', 'METRO PATROL', 'EMERGENCY', 'sedan', ['#f4f4f6'], 'MARKED PATROL SEDAN. THE FIRST ONE ON YOUR TAIL', { top: 30, accel: 12, turn: 1.05, grip: 1.05, tough: 1.3 }, { built: true, ride: false }),
  S('bastion', 'BASTION', 'EMERGENCY', 'truck', ['#4a5a3a'], 'THE HYDRO GUARD\'S TRACKED WATER TANK. ONLY AT TOP HEAT', { top: 12, accel: 3, turn: 0.6, grip: 1.2, tough: 5 }, { built: true, ride: false, where: { traffic: 0 } }),
  S('bastion-chassis', 'BASTION CHASSIS', 'EMERGENCY', 'truck', ['#4a5a3a'], 'TEST CHASSIS', { top: 12, accel: 3, turn: 0.6, grip: 1.2, tough: 5 }, { hidden: true, ride: false }),
  // Boats · 4
  S('backwater', 'BACKWATER', 'BOAT', 'boat', ['#3a4a3a'], 'RARE UTILITY LAUNCH', { top: 20, accel: 7, turn: 0.9, grip: 0.25, tough: 2 }, { built: true, make: makeBackwater }),
  S('river-watch', 'RIVER WATCH', 'BOAT', 'boat', ['#f4f4f6'], 'FAST PATROL LAUNCH', { top: 26, accel: 10, turn: 0.95, grip: 0.25, tough: 2.2 }, { built: true, make: makeRiverWatch }),
  S('mudlark', 'MUDLARK', 'BOAT', 'boat', ['#e8e0c8'], 'SLOW FISHING BOAT. EASY TO DOCK. STEER TO THE BANK TO GET OUT', { top: 13, accel: 5, turn: 1.0, grip: 0.3, tough: 2.2 }, { built: true, make: makeMudlark }),
  S('wake-breaker', 'WAKE BREAKER', 'BOAT', 'boat', ['#f4f4f6'], 'QUICK SPEEDBOAT. WIDE ARCS, BIG WAKE', { top: 28, accel: 11, turn: 0.85, grip: 0.2, tough: 1.6 }, { built: true, make: makeWakeBreaker }),
  // Crew and specialty fleet vehicles · 8 (fictional crews and companies, never a real neighborhood)
  S('switchyard-crew-cab', 'SWITCHYARD CREW CAB', 'CREW', 'pickup', ['#e8641a', '#2a2a30'], 'LIFTED FOUR-DOOR PICKUP FOR A WORK CREW', { top: 25, accel: 9, turn: 0.8, grip: 0.9, tough: 1.7 }, { built: true, make: makeSwitchyard, where: { traffic: 0.2 } }),
  S('backbeat-six', 'BACKBEAT SIX', 'CREW', 'coupe', ['#3a1a4a'], 'THE MEET-NIGHT BACKBEAT. LOWER, LOUDER, QUICKER', { top: 34, accel: 15, turn: 1.12, grip: 0.76, tough: 1.1, loose: 0.6 }, { built: true, make: makeBackbeatSix, where: { traffic: 0.15, night: 4, day: 0 } }),
  S('haulwell-long', 'HAULWELL LONG', 'CREW', 'van', ['#c8a020'], 'EXTENDED CREW VAN', { top: 21, accel: 7, turn: 0.62, grip: 0.85, tough: 1.5, brake: 0.7 }, { built: true, make: makeHaulwellLong, where: { traffic: 0.2 } }),
  S('executive-blackline', 'EXECUTIVE BLACKLINE', 'CREW', 'sedan', ['#0e0e12'], 'FLEET-TRIM EXECUTIVE. BETTER BRAKES, FIRMER RIDE', { top: 30, accel: 12, turn: 1.12, grip: 1.18, tough: 1.2, brake: 1.3 }, { built: true, make: (st: CarStyle, sd: number) => makeExecutive(st, sd, true), where: { traffic: 0.15, zones: { DOWNTOWN: 3 } } }),
  S('press-and-fold', 'PRESS & FOLD', 'CREW', 'van', ['#bfe4ff'], 'LAUNDRY DELIVERY VAN. STOP AND GO', { top: 22, accel: 8, turn: 0.95, grip: 0.95, tough: 1.1 }, { built: true, make: makePressFold, where: { traffic: 0.2, day: 2, night: 0 } }),
  S('delta-cold-chain', 'DELTA COLD CHAIN', 'CREW', 'van', ['#f4f4f6'], 'REFRIGERATED SEAFOOD VAN. HEAR THE HUM', { top: 22, accel: 7.5, turn: 0.78, grip: 0.85, tough: 1.4 }, { built: true, make: makeColdChain, where: { traffic: 0.2, day: 2, night: 0.2 } }),
  S('sunliner-club', 'SUNLINER CLUB', 'CREW', 'coupe', ['#f4f4f6'], 'THE CLUB SUNLINER. FIRMER, TWO-TONE, SPECIAL WHEELS', { top: 32, accel: 13.5, turn: 1.45, grip: 1.15, tough: 0.7 }, { built: true, make: (st: CarStyle, sd: number) => makeSunliner(st, sd, true), where: { traffic: 0.05 } }),
  S('porchlight', 'PORCHLIGHT', 'CREW', 'boxy', ['#5a2a8a', '#1c6f78', '#8a1a3a', '#c8901e'], 'LOWRIDER. HOLD FIRE TO LIFT THE FRONT, SWAP TO LIFT THE BACK, BOTH TO HOP', { top: 24, accel: 8, turn: 0.85, grip: 0.85, tough: 1.3 },
    { built: true, make: makePorchlight, where: { traffic: 0.25, parked: 0.2, zones: { 'OVERTON SQUARE': 2, 'BEALE STREET': 2, 'COOPER-YOUNG': 1.5 }, day: 0.4, night: 2.5 } }),
  // Aircraft · 6
  S('parcel-heavy', 'PARCEL HEAVY', 'AIR', 'truck', ['#f4f4f6'], 'CARGO JET OVERHEAD', { top: 0, accel: 0, turn: 0, grip: 0, tough: 9 }, { ride: false , built: true }),
  S('fieldhopper', 'FIELDHOPPER', 'AIR', 'truck', ['#f5c542'], 'LITTLE PROP PLANE. SHORT, PLAYFUL HOPS', { top: 30, accel: 8, turn: 0.9, grip: 0.4, tough: 0.8 }, { where: { traffic: 0, parked: 0 }, built: true, make: (st: CarStyle) => makeFieldhopper(st) }),
  S('fieldhopper-hull', 'FIELDHOPPER HULL', 'AIR', 'truck', ['#a88a3a'], 'A WRECKED FIELDHOPPER', { top: 0, accel: 0, turn: 0, grip: 0, tough: 9 }, { ride: false , built: true, make: (st: CarStyle) => makeFieldhopper(st, true) }),
  S('skymane', 'SKYMANE', 'AIR', 'truck', ['#1f56c0'], 'THE MEMPHYS WATER HELICOPTER. CLIMB, TILT, TURN, SET IT DOWN GENTLE', { top: 34, accel: 8, turn: 1, grip: 0.4, tough: 1 }, { where: { traffic: 0, parked: 0 }, built: true, make: (st: CarStyle) => makeSkymane(st) }),
  S('channel-seven', 'CHANNEL SEVEN', 'AIR', 'truck', ['#2a5bb8'], 'NEWS HELICOPTER OVERHEAD', { top: 0, accel: 0, turn: 0, grip: 0, tough: 9 }, { ride: false , built: true }),
  S('metro-air', 'METRO AIR', 'AIR', 'truck', ['#1d2f66'], 'POLICE HELICOPTER', { top: 0, accel: 0, turn: 0, grip: 0, tough: 9 }, { ride: false , built: true }),
];
export const SPEC = new Map(ROSTER.map((s) => [s.id, s]));

// ---------- picking who's on the street

export interface Where { zone: string; road: string; hour: number }
// the district a point on the real map is in: the nearest district label (from real.ts)
export function nearestZone(zones: [string, number, number, number?][], x: number, z: number) {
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
