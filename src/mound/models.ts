// Low-poly characters and cars, built from primitives. Everything faces +z.
import * as THREE from 'three';
import { makeClassic, type Arch } from './classic';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { memphysCanTex, signTex } from './textures';
import { makeSkinned, walkSkinned, type PersonOpts, type SkinState } from './people';
import { walkHuman, type HumanState } from './humans';
import { makeCar2, setCars2Quality, type CarParts } from './cars';
import { ManeFace } from './maneface';
import { lean } from './lean';

const lam = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, ...o });
const shade = <T extends THREE.Object3D>(o: T) => { o.traverse((c) => { if ((c as THREE.Mesh).isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };

// the classic-style Memphis people (classic.ts), on with ?classic while Jack signs off on the look
let classicPeople = true;
export function useClassicPeople(on: boolean) { classicPeople = on; }
const STREET: Arch[] = ['churchLady', 'bluesFan', 'tigersFan', 'porchElder', 'jookin', 'student', 'skater', 'cruiser', 'jogger', 'office', 'bealePlayer', 'deacon', 'utility', 'nurse', 'mechanic', 'student', 'bluesFan', 'office',
  'barber', 'mailCarrier', 'busDriver', 'gardener', 'fisher', 'choir', 'bandMember', 'guard', 'tourist', 'artist', 'courier', 'hooper', 'producer', 'auntie', 'uncle', 'kid', 'auntie', 'hooper', 'producer', 'uncle', 'kid'];
function classicArch(seed: number, o: PersonOpts): Arch {
  if (o.arch) return o.arch as Arch;
  if (o.look === 'chef' || o.apron) return 'pitmaster';
  if (o.look === 'doctor') return 'nurse';
  if (o.look === 'worker') return seed % 2 ? 'mechanic' : 'utility';
  if (o.look === 'suit') return 'deacon';
  if (o.look === 'elder') return seed % 3 === 0 ? 'churchLady' : 'porchElder';
  return STREET[((seed * 7919) >>> 0) % STREET.length];
}
export interface Rig { root: THREE.Group; body: THREE.Group; armL: THREE.Object3D; armR: THREE.Object3D; legL: THREE.Object3D; legR: THREE.Object3D; glow?: THREE.Mesh; face?: ManeFace; skin?: SkinState; human?: HumanState }

// MEMPHYS Mane, after Jack's mascot art: a cream MEMPHYS can with the face printed on it (the label is baked from
// the art by tools/mound/mane_label.py), black rubber-hose arms and legs, white four-finger cartoon gloves and
// chunky tan sneakers, with black cartoon outlines. About 1.35 m tall.
declare const __BUILD__: string;
let wrapTex: THREE.Texture | null = null;
function maneWrap() {
  if (!wrapTex) {
    // the label with the face taken off: his face goes on over it (maneface.ts), so it can move
    wrapTex = new THREE.TextureLoader().load('assets/mound/mane_blank.jpg?v=' + __BUILD__);
    wrapTex.colorSpace = THREE.SRGBColorSpace; wrapTex.anisotropy = 4;
  }
  return wrapTex;
}
const INK = new THREE.MeshBasicMaterial({ color: '#141010', side: THREE.BackSide });
// a black outline: the same shape a little bigger, drawn inside out behind it
export function inked<T extends THREE.Mesh>(m: T, k = 1.12, kx = k, kz = k) {
  const o = new THREE.Mesh(m.geometry, INK);
  o.scale.set(kx, k, kz); o.castShadow = false; o.userData.ink = true;
  m.add(o);
  return m;
}
function makeGlove(side: 1 | -1) {
  // hangs down from the wrist (-y), the back of the hand facing out front, four fat fingers, the thumb toward the can
  const g = new THREE.Group();
  const white = lam({ color: '#f6f1e2', roughness: 0.55 });
  const cuff = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.062, 0.05, 14), white), 1.14);
  cuff.position.y = -0.02; g.add(cuff);
  const roll = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.014, 6, 16), white); roll.rotation.x = Math.PI / 2; roll.position.y = -0.045; g.add(roll);
  const palm = inked(new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), white), 1.12);
  palm.scale.set(1, 1, 0.62); palm.position.y = -0.11; g.add(palm);
  for (const [i, x] of [[0, 0.045], [1, 0], [2, -0.045]] as const) {
    const f = inked(new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.045 + (i === 1 ? 0.012 : 0), 3, 8), white), 1.16);
    f.position.set(x, -0.185 - (i === 1 ? 0.006 : 0), 0); f.rotation.z = x * 3; g.add(f);
  }
  const th = inked(new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.045, 3, 8), white), 1.16);
  th.position.set(-0.075, -0.1, 0.01); th.rotation.z = 0.9; g.add(th);
  g.scale.set(side * 1.3, 1.3, 1.3);
  return g;
}
// a closed glove, built around a socket: the socket's +y runs up through the hole in the fist (the thumb's on top),
// +z is the way the knuckles face, and its origin is the middle of the grip, so whatever is held there sits in the
// fist with the fingers wrapped over it instead of poking through an open hand
function makeFist(side: 1 | -1) {
  const g = new THREE.Group();
  const white = lam({ color: '#f6f1e2', roughness: 0.55 });
  // the back of the hand and the palm, a fat rounded block
  const core = inked(new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 10), white), 1.1);
  core.scale.set(0.92, 1.12, 0.95); core.position.set(side * 0.012, 0, -0.012); g.add(core);
  // four curled fingers stacked down the grip, wrapped round its front, the little finger smallest
  for (const [i, y] of [0.052, 0.018, -0.016, -0.048].entries()) {
    const r = 0.03 - i * 0.002;
    const f = inked(new THREE.Mesh(new THREE.CapsuleGeometry(r, 0.07, 3, 8), white), 1.14);
    f.rotation.z = Math.PI / 2; f.position.set(-side * 0.006, y, 0.062 - i * 0.003); g.add(f);
  }
  // the thumb over the top of the first finger, on the inside
  const th = inked(new THREE.Mesh(new THREE.CapsuleGeometry(0.027, 0.06, 3, 8), white), 1.16);
  th.rotation.set(0.35, 0, Math.PI / 2 + side * 0.5); th.position.set(-side * 0.03, 0.075, 0.035); g.add(th);
  // the cuff, back toward the wrist
  const cuff = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.07, 0.06, 14), white), 1.12);
  cuff.rotation.x = Math.PI / 2; cuff.position.z = -0.1; g.add(cuff);
  const roll = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 6, 16), white); roll.position.z = -0.075; g.add(roll);
  return g;
}
// where the hand sits at the end of an arm that hangs straight, with the socket turned so a blaster in it points down
// the arm (straight ahead when the arm comes up to aim) and its grip runs across the fist
export const HAND_Y = -0.47, HOSE_LEN = 0.36;
export interface Hand { arm: THREE.Object3D; hose: THREE.Object3D; glove: THREE.Object3D; socket: THREE.Group; fist: THREE.Group; side: 1 | -1 }
export function handOf(arm: THREE.Object3D): Hand { return arm.userData.hand as Hand; }
function addHand(arm: THREE.Object3D, side: 1 | -1) {
  const socket = new THREE.Group(); socket.position.y = HAND_Y; socket.rotation.x = Math.PI / 2;
  const fist = makeFist(side); fist.visible = false; socket.add(fist);
  arm.add(socket);
  arm.userData.hand = { arm, hose: arm.children[0], glove: arm.children[1], socket, fist, side } satisfies Hand;
}
function makeSneaker() {
  const g = new THREE.Group();
  const tan = lam({ color: '#c9a35b', roughness: 0.75 }), sole = lam({ color: '#efe5c8', roughness: 0.8 });
  // a high top with a big round toe on a thick sole
  const upper = inked(new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 10), tan), 1.08);
  upper.scale.set(1.0, 0.95, 1.2); upper.position.set(0, 0.035, 0.02); g.add(upper);
  const toe = inked(new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 10), tan), 1.08);
  toe.scale.set(1.08, 0.72, 1.1); toe.position.set(0, -0.005, 0.13); g.add(toe);
  const base = inked(new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.17, 4, 12), sole), 1.06);
  base.rotation.x = Math.PI / 2; base.scale.set(1.12, 1, 0.42); base.position.set(0, -0.06, 0.08); g.add(base);
  return g;
}
export function makeMane(): Rig {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  // the can: a printed body, a metal shoulder and lid, a metal base
  const R = 0.33, Y0 = 0.36, Y1 = 1.22;
  const label = inked(new THREE.Mesh(new THREE.CylinderGeometry(R, R, Y1 - Y0, 40, 1, true, Math.PI, Math.PI * 2), lam({ map: maneWrap(), roughness: 0.55, metalness: 0, color: new THREE.Color(1.1, 1.08, 1.03), emissiveMap: maneWrap(), emissive: new THREE.Color(0.42, 0.41, 0.39) })), 1, 1.045, 1.045);
  label.position.y = (Y0 + Y1) / 2; body.add(label);
  const face = new ManeFace(label, R, Y0, Y1);
  const metal = lam({ color: '#ece8dc', roughness: 0.35, metalness: 0.45 });
  const top = inked(new THREE.Mesh(new THREE.LatheGeometry([[R, Y1], [0.318, 1.265], [0.292, 1.295], [0.298, 1.312], [0.286, 1.326], [0.255, 1.32], [0, 1.312]].map(([x, y]) => new THREE.Vector2(x, y)), 40), metal), 1, 1.045, 1.045);
  const bottom = inked(new THREE.Mesh(new THREE.LatheGeometry([[0, 0.305], [0.24, 0.298], [0.29, 0.312], [0.322, 0.34], [R, Y0]].map(([x, y]) => new THREE.Vector2(x, y)), 40), metal), 1, 1.045, 1.045);
  body.add(top, bottom);
  const tab = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.014, 0.17), lam({ color: '#b8b2a2', metalness: 0.7, roughness: 0.3 }));
  tab.position.set(0, 1.326, -0.04); body.add(tab);
  const hose = lam({ color: '#17121a', roughness: 0.5 });
  // a rubber hose with a little bow in it
  const hoseLimb = (len: number, r: number, bow: number, end: THREE.Object3D) => {
    const g = new THREE.Group();
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(bow, -len / 2, 0), new THREE.Vector3(0, -len, 0));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, r, 7), hose));
    end.position.y = -len; g.add(end);
    return g;
  };
  const armL = hoseLimb(0.36, 0.028, 0.05, makeGlove(1)), armR = hoseLimb(0.36, 0.028, -0.05, makeGlove(-1));
  // the arms stand off the can a little, like the drawing
  armL.position.set(0.36, 0.93, 0); armR.position.set(-0.36, 0.93, 0);
  armL.rotation.z = armL.userData.rz = 0.32; armR.rotation.z = armR.userData.rz = -0.32;
  body.add(armL, armR);
  addHand(armL, 1); addHand(armR, -1);
  const legL = hoseLimb(0.26, 0.032, 0.02, makeSneaker()), legR = hoseLimb(0.26, 0.032, -0.02, makeSneaker());
  legL.position.set(0.13, 0.36, 0); legR.position.set(-0.13, 0.36, 0);
  for (const l of [legL, legR]) l.children[1].position.y = -0.255;
  body.add(legL, legR);
  // Mane Mode glow
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), new THREE.MeshBasicMaterial({ color: '#f5c542', transparent: true, opacity: 0.25, depthWrite: false }));
  glow.position.y = 0.8; glow.visible = false; root.add(glow);
  body.traverse((c) => { if ((c as THREE.Mesh).isMesh && !c.userData.ink) { c.castShadow = true; c.receiveShadow = true; } });
  return { root, body, armL, armR, legL, legR, glow, face };
}

// people on the sidewalks: rounded limbs, a hoodie or tee, a head with hair or a cap
// (once the rigged people have loaded, those are used instead: see people.ts)
// a patrol officer: the only rig that ever drives a police unit, gets out of one or enforces anything
export function makeOfficer(seed: number): Rig {
  const r = makePerson(seed, { arch: 'police', look: 'casual', top: '#1d2f66', cap: '#141a2e', pants: '#141a2e' });
  r.root.userData.officer = true;
  return r;
}
export function makePerson(seed: number, opts: PersonOpts = {}): Rig {
  if (classicPeople) { const c = makeClassic(classicArch(seed, opts), seed, opts.skin, opts); if (opts.scale) c.root.scale.setScalar(opts.scale); return c; }
  const sk = makeSkinned(seed, opts);
  if (sk) return sk;
  const r = (n: number) => { seed = (seed * 9301 + 49297) % 233280; return Math.floor((seed / 233280) * n); };
  const skin = opts.skin ?? ['#6b4226', '#8d5a35', '#3e2516', '#a86a40', '#5a3820', '#c89070', '#4e2f1b'][r(7)];
  const top = opts.top ?? ['#8e2430', '#5d6270', '#3e5b3a', '#2a5bb8', '#f5c542', '#e8e8ee', '#4a2f6b', '#e07030', '#1a1a22', '#c8c0b0'][r(10)];
  const pants = opts.pants ?? ['#2f4a7a', '#1a1a22', '#6a6a72', '#c49a6c', '#22365c', '#3a3a3a'][r(6)];
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const cloth = (c: string) => lam({ color: c, roughness: 0.95 });
  const legM = cloth(pants), topM = cloth(top), skinM = lam({ color: skin, roughness: 0.6 }), shoeM = lam({ color: ['#f0f0f4', '#1a1a22', '#d43a3a', '#8a6a44'][r(4)], roughness: 0.5 });
  const cap = (rad: number, len: number, m: THREE.Material) => new THREE.Mesh(new THREE.CapsuleGeometry(rad, len, 3, 8), m);
  const leg = () => {
    const g = new THREE.Group();
    const l = cap(0.095, 0.7, legM); l.position.y = -0.42; g.add(l);
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.1, 0.3).translate(0, 0, 0.05), shoeM); s.position.y = -0.86; g.add(s);
    return g;
  };
  const legL = leg(), legR = leg(); legL.position.set(0.11, 0.92, 0); legR.position.set(-0.11, 0.92, 0);
  const torso = cap(0.21, 0.36, topM); torso.scale.set(1.05, 1, 0.7); torso.position.y = 1.27;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 8), skinM); neck.position.y = 1.62;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), skinM); head.scale.set(0.95, 1.12, 1); head.position.y = 1.78;
  body.add(legL, legR, torso, neck, head);
  if (opts.apron) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.75, 0.03), lam({ color: '#e9e4d8' })); a.position.set(0, 1.1, 0.16); body.add(a); }
  const capC = opts.cap === undefined ? (r(3) === 0 ? ['#d43a3a', '#1a1020', '#2a5bb8', '#f5c542'][r(4)] : null) : opts.cap;
  if (capC) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), lam({ color: capC })); c.position.y = 1.82; body.add(c);
    const bill = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.14), lam({ color: capC })); bill.position.set(0, 1.83, 0.15); body.add(bill);
  } else {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.138, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2.2), lam({ color: '#14100c', roughness: 1 })); hair.position.y = 1.8; body.add(hair);
  }
  const arm = () => {
    const g = new THREE.Group();
    const a = cap(0.06, 0.48, topM); a.position.y = -0.3; g.add(a);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), skinM); h.position.y = -0.64; g.add(h);
    return g;
  };
  const armL = arm(), armR = arm(); armL.position.set(0.27, 1.52, 0); armR.position.set(-0.27, 1.52, 0);
  body.add(armL, armR);
  if (opts.scale) root.scale.setScalar(opts.scale);
  shade(body);
  return { root, body, armL, armR, legL, legR };
}

// Pothole, the dog
export function makeDog(): Rig {
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const fur = lam({ color: '#8a6a44' }), dark = lam({ color: '#4a3424' });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.75), fur); torso.position.y = 0.45; body.add(torso);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.3), fur); head.position.set(0, 0.68, 0.45); body.add(head);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.16), dark); snout.position.set(0, 0.62, 0.64); body.add(snout);
  for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.1), dark); ear.position.set(s * 0.13, 0.82, 0.4); body.add(ear); }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.3), fur); tail.position.set(0, 0.6, -0.48); tail.rotation.x = -0.6; body.add(tail);
  const leg = () => { const g = new THREE.Group(); const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.08), fur); l.position.y = -0.16; g.add(l); return g; };
  const legL = leg(), legR = leg(), armL = leg(), armR = leg();
  legL.position.set(0.11, 0.32, -0.28); legR.position.set(-0.11, 0.32, -0.28); armL.position.set(0.11, 0.32, 0.28); armR.position.set(-0.11, 0.32, 0.28);
  body.add(legL, legR, armL, armR);
  shade(body);
  return { root, body, armL, armR, legL, legR };
}

// walk cycle: phase in radians, amount 0..1
export function animateWalk(r: Rig, phase: number, amount: number, bob = 0.05) {
  if (r.skin) { walkSkinned(r, phase, amount); return; }
  if (r.human) { walkHuman(r, phase, amount); return; }
  const s = Math.sin(phase) * amount;
  const knee = r.legL.children[0];
  if (knee && (knee as THREE.Bone).isBone) {
    // the Memphis people: a heel-to-toe stride. The knee folds as the leg swings through, the elbows bend more on the
    // forward swing, the hips turn a little with each step and the body dips at mid-stride.
    const c = Math.cos(phase), a = Math.min(1.5, amount);
    r.legL.rotation.x = s * 0.52; r.legR.rotation.x = -s * 0.52;
    knee.userData.k = a * (0.1 + 0.85 * Math.max(0, -c)) + 0.04;
    r.legR.children[0].userData.k = a * (0.1 + 0.85 * Math.max(0, c)) + 0.04;
    r.armL.rotation.x = -s * 0.5; r.armR.rotation.x = s * 0.5;
    // carrying: something pushed or held out front keeps both arms there; a bag in one hand barely swings
    const ud = r.root.userData;
    if (ud.hold !== undefined) r.armL.rotation.x = r.armR.rotation.x = ud.hold as number;
    else { if (ud.carryL) r.armL.rotation.x *= 0.25; if (ud.carryR) r.armR.rotation.x *= 0.25; }
    r.armL.children[0].userData.e = -0.14 - a * (0.12 + 0.3 * Math.max(0, Math.sin(phase)));
    r.armR.children[0].userData.e = -0.14 - a * (0.12 + 0.3 * Math.max(0, -Math.sin(phase)));
    r.body.rotation.y = -s * 0.07;
    r.body.position.y = (Math.abs(c) - 0.6) * bob * a;
    return;
  }
  r.legL.rotation.x = s * 0.8; r.legR.rotation.x = -s * 0.8;
  r.armL.rotation.x = -s * 0.7; r.armR.rotation.x = s * 0.7;
  r.body.position.y = Math.abs(Math.cos(phase)) * bob * amount;
}

// ---- cars: a side profile extruded across the width with rounded edges, glossy paint, glass, chrome, real wheels

export type CarKind = 'sedan' | 'coupe' | 'aether' | 'van' | 'boxy' | 'suv' | 'pickup';
// id: the roster slot (roster.ts) when it's one of the named MEMPHYS rides; prof: a body shape tweaked from its family's
export interface CarStyle { body: string; roof?: string; kind: CarKind | 'moto' | 'scooter' | 'dirt' | 'truck' | 'tow' | 'boat'; name?: string; id?: string; prof?: Partial<Prof>; wheel?: number; open?: boolean }

export interface CarModel { root: THREE.Group; wheels: THREE.Object3D[]; front: THREE.Object3D[]; brake: THREE.MeshStandardMaterial; length: number; width: number; style: CarStyle; top: number; accel: number;
  // the 2027 cars: the windshield on its own, and the parts that come off (pivots at the hinges)
  glass?: THREE.Mesh; parts?: CarParts }

let HQ = true; // glossy clear-coat paint on desktops, plain gloss on phones
export function setCarQuality(hq: boolean) { HQ = hq; setCars2Quality(hq); }

export type Prof = { L: number; W: number; base: number; belt: number; hood: [number, number]; cabin: [number, number, number, number]; roof: number; trunk: number };
const PROFILES: Record<CarKind, Prof> = {
  // L length, W width, base = sill height, belt = top of the body, hood/trunk drop at the ends, cabin = [rear glass bottom, roof back, roof front, windshield bottom] along the length, roof = roof height
  sedan: { L: 4.7, W: 1.84, base: 0.32, belt: 0.98, hood: [0.92, 0.9], cabin: [-1.35, -0.9, 0.3, 1.3], roof: 1.45, trunk: 0.95 },
  coupe: { L: 4.6, W: 1.84, base: 0.3, belt: 0.92, hood: [0.86, 0.84], cabin: [-1.3, -0.65, 0.15, 1.2], roof: 1.34, trunk: 0.9 },
  aether: { L: 4.6, W: 1.9, base: 0.32, belt: 0.95, hood: [0.88, 0.85], cabin: [-1.7, -0.9, 0.7, 1.4], roof: 1.5, trunk: 0.92 },
  boxy: { L: 5.4, W: 2.0, base: 0.34, belt: 1.0, hood: [0.98, 0.97], cabin: [-1.55, -1.3, 0.45, 1.2], roof: 1.48, trunk: 0.99 },
  suv: { L: 4.85, W: 1.95, base: 0.45, belt: 1.15, hood: [1.08, 1.05], cabin: [-2.3, -2.25, 0.55, 1.05], roof: 1.78, trunk: 1.12 },
  van: { L: 5.2, W: 2.0, base: 0.4, belt: 1.1, hood: [1.0, 0.95], cabin: [-2.5, -2.45, 1.35, 1.95], roof: 2.1, trunk: 1.1 },
  pickup: { L: 5.4, W: 2.0, base: 0.5, belt: 1.2, hood: [1.15, 1.12], cabin: [-0.55, -0.45, 0.6, 1.15], roof: 1.85, trunk: 1.2 },
};
const STATS: Record<CarKind, [number, number]> = { sedan: [27, 10], coupe: [31, 12], aether: [29, 11], boxy: [26, 10], suv: [25, 9], van: [22, 8], pickup: [25, 9] };

// the 2027 cars (cars.ts) are everyone's now; ?oldcars brings back these extruded ones
let cars2 = true;
export function useCars2(on: boolean) { cars2 = on; }
export function makeCar(style: CarStyle): CarModel {
  const P: Prof = { ...PROFILES[style.kind as CarKind], ...style.prof };
  if (cars2) { const [top, accel] = STATS[style.kind as CarKind]; return makeCar2(style, P, { top, accel }); }
  const root = new THREE.Group();
  const paint = HQ ? new THREE.MeshPhysicalMaterial({ color: style.body, metalness: 0.35, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 }) : lam({ color: style.body, metalness: 0.35, roughness: 0.3 });
  const glass = new THREE.MeshStandardMaterial({ color: '#1a2230', metalness: 0.9, roughness: 0.06 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#e0e0e8', metalness: 1, roughness: 0.18 });
  const trim = lam({ color: '#141418', roughness: 0.7 });
  const half = P.L / 2;
  // body side profile in (length, height)
  const s = new THREE.Shape();
  s.moveTo(-half, P.base + 0.05);
  s.lineTo(-half, P.trunk - 0.12); s.quadraticCurveTo(-half, P.trunk, -half + 0.25, P.trunk);
  s.lineTo(P.cabin[0], P.belt);
  s.lineTo(P.cabin[3], P.belt);
  s.lineTo(half - 0.3, P.hood[1]); s.quadraticCurveTo(half, P.hood[1] - 0.02, half, P.hood[1] - 0.2);
  s.lineTo(half, P.base + 0.05);
  // wheel arches
  const wz = [half - 0.95, -half + (style.kind === 'boxy' ? 1.15 : 0.95)];
  const ar = 0.44;
  const holes: THREE.Path[] = [];
  void holes;
  const ext = (shape: THREE.Shape, depth: number, bevel: number) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6 });
    g.translate(0, 0, -depth / 2);
    g.rotateY(-Math.PI / 2); // length along z (front at +z, like everything else), extrusion across x
    return g;
  };
  const bodyG = ext(s, P.W - 0.16, 0.08);
  root.add(new THREE.Mesh(bodyG, paint));
  // dark wheel wells
  for (const z of wz) { const well = new THREE.Mesh(new THREE.CylinderGeometry(ar, ar, P.W + 0.02, 14, 1, false, 0, Math.PI), trim); well.rotation.z = Math.PI / 2; well.rotation.y = Math.PI / 2; well.position.set(0, 0.38, z); well.rotation.set(0, 0, Math.PI / 2); well.rotateX(-Math.PI / 2); root.add(well); }
  // greenhouse: glass all round, then paint roof and pillars over it
  const c = P.cabin;
  const g = new THREE.Shape();
  if (style.open) {
    // an open top: just a raked windshield, the cockpit and two seats
    const wsT = c[2] + (c[3] - c[2]) * 0.35, wsH = P.belt + (P.roof - P.belt) * 0.7;
    g.moveTo(wsT - 0.05, wsH); g.lineTo(wsT + 0.05, wsH); g.lineTo(c[3], P.belt - 0.01); g.lineTo(c[3] - 0.1, P.belt - 0.01); g.closePath();
    root.add(new THREE.Mesh(ext(g, P.W - 0.34, 0.03), glass));
    const tub = new THREE.Mesh(new THREE.BoxGeometry(P.W - 0.4, 0.06, c[3] - c[0] - 0.2), trim); tub.position.set(0, P.belt - 0.02, (c[0] + c[3]) / 2); root.add(tub);
    for (const sx of [-0.4, 0.4]) { const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 0.12), trim); seat.position.set(sx, P.belt + 0.2, c[0] + 0.45); seat.rotation.x = -0.15; root.add(seat); }
  } else {
  g.moveTo(c[0], P.belt - 0.01); g.lineTo(c[1], P.roof); g.lineTo(c[2], P.roof); g.lineTo(c[3], P.belt - 0.01); g.closePath();
  root.add(new THREE.Mesh(ext(g, P.W - 0.34, 0.04), glass));
  }
  const roof = new THREE.Shape();
  roof.moveTo(c[1] - 0.04, P.roof - 0.02); roof.lineTo(c[1] + 0.02, P.roof + 0.05); roof.lineTo(c[2] - 0.02, P.roof + 0.05); roof.lineTo(c[2] + 0.04, P.roof - 0.02); roof.closePath();
  if (!style.open) root.add(new THREE.Mesh(ext(roof, P.W - 0.28, 0.04), style.roof ? lam({ color: style.roof, roughness: 0.5 }) : paint));
  // pillars: A (windshield edge), B (middle), C (rear glass edge), both sides
  const pillar = (z0: number, y0: number, z1: number, y1: number, x: number) => {
    const len = Math.hypot(z1 - z0, y1 - y0);
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, len, 0.1), paint);
    p.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2); p.rotation.x = Math.atan2(z1 - z0, y1 - y0); root.add(p);
  };
  for (const sx of [-1, 1]) {
    const x = sx * (P.W / 2 - 0.15);
    const bz = (c[1] + c[2]) / 2 + (style.kind === 'van' || style.kind === 'suv' ? 0.4 : 0);
    if (!style.open) { pillar(c[3], P.belt, c[2], P.roof, x); pillar(c[0], P.belt, c[1], P.roof, x); pillar(bz, P.belt, bz, P.roof, x); }
    // door seam and handle, mirror
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.01, P.belt - P.base - 0.1, 0.02), trim); seam.position.set(sx * (P.W / 2 - 0.07), (P.belt + P.base) / 2, bz); root.add(seam);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.16), chrome); handle.position.set(sx * (P.W / 2 - 0.06), P.belt - 0.15, bz + 0.35); root.add(handle);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.08), paint); mirror.position.set(sx * (P.W / 2 + 0.02), P.belt + 0.08, c[3] - 0.15); root.add(mirror);
  }
  if (style.kind === 'pickup') {
    // the bed: open box behind the cab
    const bl = P.cabin[0] + half - 0.25;
    const bed = new THREE.Mesh(new THREE.BoxGeometry(P.W - 0.3, 0.05, bl), trim); bed.position.set(0, P.belt + 0.005, -half + 0.12 + bl / 2); root.add(bed);
  }
  // bumpers, grille, lights
  const bump = style.kind === 'boxy' ? chrome : trim;
  for (const sz of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(P.W + 0.04, 0.16, 0.16), bump); b.position.set(0, P.base + 0.12, sz * (half + 0.06)); root.add(b); }
  const grille = new THREE.Mesh(new THREE.BoxGeometry(P.W * 0.5, 0.18, 0.04), style.kind === 'boxy' ? chrome : trim); grille.position.set(0, P.hood[1] - 0.25, half + 0.09); root.add(grille); // the body's bevel pushes its face out 0.08
  const head = new THREE.MeshStandardMaterial({ color: '#fff8e0', emissive: '#fff3c8', emissiveIntensity: 0.6, roughness: 0.1 });
  const brake = new THREE.MeshStandardMaterial({ color: '#8a1010', emissive: '#600000', emissiveIntensity: 0.6, roughness: 0.2 });
  const amber = new THREE.MeshStandardMaterial({ color: '#ffb030', emissive: '#a05a00', emissiveIntensity: 0.6, roughness: 0.2 });
  const front: THREE.Object3D[] = [];
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.17, 0.05), head); hl.position.set(sx * (P.W / 2 - 0.3), P.hood[1] - 0.2, half + 0.1); root.add(hl); front.push(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.04), brake); tl.position.set(sx * (P.W / 2 - 0.28), P.trunk - 0.2, -half - 0.1); root.add(tl);
    // which end is the front, from any angle: lights that wrap around the corners (amber up front, red out back)
    // and side mirrors at the bottom of the windshield
    const fm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.34), amber); fm.position.set(sx * (P.W / 2 + 0.005), P.hood[1] - 0.2, half - 0.2); root.add(fm);
    const rm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.34), brake); rm.position.set(sx * (P.W / 2 + 0.005), P.trunk - 0.2, -half + 0.2); root.add(rm);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.07), trim); mir.position.set(sx * (P.W / 2 + 0.08), P.belt + 0.1, P.cabin[3] - 0.15); root.add(mir);
  }
  if (style.kind === 'aether') {
    // AetherCorp's self-driving car: white, a blue light strip, a spinning sensor on the roof
    const bar = new THREE.Mesh(new THREE.BoxGeometry(P.W - 0.3, 0.04, 0.05), new THREE.MeshBasicMaterial({ color: '#5ce1ff' })); bar.position.set(0, P.hood[1] - 0.08, half + 0.11); root.add(bar);
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.2, 12), trim); dome.position.set(0, P.roof + 0.15, (c[1] + c[2]) / 2); root.add(dome);
  }
  const wheels: THREE.Object3D[] = [];
  const rr = style.wheel ?? (style.kind === 'suv' || style.kind === 'pickup' ? 0.42 : 0.36);
  const tireG = new THREE.CylinderGeometry(rr, rr, 0.26, 18); tireG.rotateZ(Math.PI / 2);
  const rimG = new THREE.CylinderGeometry(rr * 0.6, rr * 0.6, 0.28, 12); rimG.rotateZ(Math.PI / 2);
  const hubG = new THREE.BoxGeometry(0.3, rr * 1.1, 0.06);
  const tire = lam({ color: '#141416', roughness: 0.9 });
  for (const sx of [-1, 1]) for (const z of wz) {
    const w = new THREE.Group();
    w.add(new THREE.Mesh(tireG, tire), new THREE.Mesh(rimG, chrome));
    const spoke = new THREE.Mesh(hubG, chrome); w.add(spoke); const spoke2 = spoke.clone(); spoke2.rotation.x = Math.PI / 2; w.add(spoke2);
    w.position.set(sx * (P.W / 2 - 0.15), rr, z);
    root.add(w); wheels.push(w);
  }
  shade(root);
  const [top, accel] = STATS[style.kind as CarKind];
  return { root, wheels, front, brake, length: P.L, width: P.W, style, top, accel };
}

// Big Blue: Uncle T's long blue box sedan, chrome everywhere, whitewalls, a gold pinstripe, a MEMPHYS can on the dash
export function makeBigBlue(): CarModel {
  const c = makeCar({ body: '#1f56c0', roof: '#16367a', kind: 'boxy', name: 'BIG BLUE' });
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.03, 0.04, 5.0), lam({ color: '#f5c542', metalness: 0.6, roughness: 0.3 }));
  stripe.position.y = 0.86; c.root.add(stripe);
  for (const w of c.wheels) { const ww = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.27, 16).rotateZ(Math.PI / 2), lam({ color: '#f4f4f0' })); w.add(ww); }
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 8), lam({ map: memphysCanTex() })); can.position.set(0.5, 1.1, 0.7); c.root.add(can);
  c.top = 28;
  return c;
}

// fold a car's dozens of little meshes into one mesh for the body and one per wheel (a group per material), so a
// street full of cars costs a few draw calls each instead of forty
export function optimizeCar(c: CarModel): CarModel {
  const mergeInto = (parent: THREE.Object3D, skip: Set<THREE.Object3D>) => {
    parent.updateMatrixWorld(true);
    const inv = parent.matrixWorld.clone().invert();
    const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const dead: THREE.Object3D[] = [];
    parent.traverse((o) => {
      if (skip.has(o) || o === parent) return;
      let p = o.parent; while (p && p !== parent) { if (skip.has(p)) return; p = p.parent; }
      const m = o as THREE.Mesh;
      if (!m.isMesh || Array.isArray(m.material)) return;
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((g.attributes.position.count) * 2), 2));
      g = g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      const list = byMat.get(m.material) ?? []; list.push(g); byMat.set(m.material, list);
      dead.push(m);
    });
    if (!byMat.size) return;
    for (const d of dead) d.removeFromParent();
    const mats = [...byMat.keys()];
    const merged = mergeGeometries(mats.map((k) => mergeGeometries(byMat.get(k)!)!), true)!;
    const mesh = new THREE.Mesh(merged, mats); mesh.castShadow = true; mesh.receiveShadow = true;
    parent.add(mesh);
  };
  if (!c.root.userData.v2) for (const w of c.wheels) mergeInto(w, new Set()); // (2027 wheels already share one geometry)
  // the 2027 cars: each part that comes off stays its own (merged within itself), and so does the windshield
  const own = [...Object.values(c.parts ?? {}), ...(c.glass ? [c.glass] : [])].filter(Boolean) as THREE.Object3D[];
  for (const p of own) if (p !== c.glass) mergeInto(p, new Set());
  for (const n of ['reardoor1L', 'reardoor1R']) { const d = c.root.getObjectByName(n); if (d) { own.push(d); mergeInto(d, new Set()); } }
  mergeInto(c.root, new Set([...c.wheels, ...own]));
  return c;
}

// a floating marker: gold beam and ring (deliveries), spinning gold can (collectibles)
export function makeBeam(color = '#f5c542') {
  const g = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 20; g.add(beam);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.12, 4, 24), new THREE.MeshBasicMaterial({ color }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.3; g.add(ring);
  return g;
}

// there are 100 of these, so they all share one set of geometry and materials
let goldParts: { can: THREE.BufferGeometry; canM: THREE.Material[]; halo: THREE.BufferGeometry; haloM: THREE.Material } | null = null;
export function makeGoldCan() {
  const g = new THREE.Group();
  goldParts ??= { can: new THREE.CylinderGeometry(0.3, 0.3, 0.8, 14), canM: [lam({ map: memphysCanTex(true), emissive: '#6a4a00' }), lam({ color: '#fff1a8', emissive: '#6a5a20' }), lam({ color: '#fff1a8' })], halo: new THREE.SphereGeometry(0.75, 10, 8), haloM: new THREE.MeshBasicMaterial({ color: '#fff1a8', transparent: true, opacity: 0.25, depthWrite: false }) };
  const can = new THREE.Mesh(goldParts.can, goldParts.canM);
  can.position.y = 1.1; can.castShadow = true; g.add(can);
  const halo = new THREE.Mesh(goldParts.halo, goldParts.haloM);
  halo.position.y = 1.1; g.add(halo);
  return g;
}

// a name plate floating over a character's head
export function makeTag(text: string, color = '#f5c542') {
  const t = signTex(text, 'rgba(10,12,30,0.75)', color, { w: 256, h: 40 });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, transparent: true }));
  s.scale.set(3, 0.47, 1);
  return s;
}

// ---------- a car seen from down the street: one mesh, one draw. A 2027 car is ~25 draws (its paint, glass, trim,
// lamps, four wheels of three materials each, and every part that can come off); a block of traffic was half a
// phone's frame. Past `far` meters the detailed car is hidden and this stand-in drawn instead: every piece baked
// together with its material's color in the vertices (glass as dark tint), on one shared material. Built the first
// time the car is far, kept with the model.
const LOD_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 });
const TINT = new THREE.Color('#1c232c'), tc = new THREE.Color();
const LOD_MIN = 0.22, sc = new THREE.Vector3();
function buildLod(root: THREE.Object3D): THREE.Mesh | null {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), M = new THREE.Matrix4();
  const geos: THREE.BufferGeometry[] = [];
  root.traverse((o) => {
    const me = o as THREE.Mesh;
    if (!me.isMesh || o.userData.isLod || (me as unknown as THREE.InstancedMesh).isInstancedMesh || !me.geometry?.attributes.position) return;
    for (let q: THREE.Object3D | null = o; q && q !== root; q = q.parent) if (!q.visible) return;
    // too small to see from 30 m (lamps, handles, mirrors, plates, the inside): left out of the stand-in
    if (!me.geometry.boundingSphere) me.geometry.computeBoundingSphere();
    sc.setFromMatrixScale(me.matrixWorld);
    if (me.geometry.boundingSphere!.radius * Math.max(sc.x, sc.y, sc.z) < LOD_MIN) return;
    const mats = Array.isArray(me.material) ? me.material : [me.material];
    let g = me.geometry.index ? me.geometry.toNonIndexed() : me.geometry.clone();
    M.multiplyMatrices(inv, me.matrixWorld); g.applyMatrix4(M);
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    const groups = Array.isArray(me.material) && g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }];
    for (const gr of groups) {
      const m = mats[gr.materialIndex ?? 0] as THREE.MeshStandardMaterial | undefined;
      if (!m) continue;
      if (m.transparent && m.opacity < 0.95 || (m as THREE.MeshPhysicalMaterial).transmission) tc.copy(TINT);
      else if (m.color) tc.copy(m.color); else tc.set('#808080');
      if (m.emissive && m.emissiveIntensity > 0.3 && m.emissive.getHex() !== 0) tc.lerp(m.emissive, 0.5);
      for (let i = gr.start; i < Math.min(n, gr.start + gr.count); i++) { col[i * 3] = tc.r; col[i * 3 + 1] = tc.g; col[i * 3 + 2] = tc.b; }
    }
    if (M.determinant() < 0) { // a mirrored piece (a wheel on the far side): triangles the right way round again
      const flip = (a: THREE.BufferAttribute | Float32Array, s: number) => { const arr = (a as THREE.BufferAttribute).array ?? a; for (let t = 0; t + 2 < n; t += 3) for (let c = 0; c < s; c++) { const x = arr[(t + 1) * s + c]; arr[(t + 1) * s + c] = arr[(t + 2) * s + c]; arr[(t + 2) * s + c] = x; } };
      flip(g.attributes.position as THREE.BufferAttribute, 3); flip(g.attributes.normal as THREE.BufferAttribute, 3); flip(col, 3);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', g.attributes.position); out.setAttribute('normal', g.attributes.normal); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geos.push(out);
  });
  if (!geos.length) return null;
  const merged = mergeGeometries(geos, false); if (!merged) return null;
  for (const g of geos) g.dispose();
  merged.computeBoundingSphere(); lean(merged); // (phones: the JS copy goes once it's on the GPU)
  const mesh = new THREE.Mesh(merged, LOD_MAT); mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.isLod = true;
  mesh.raycast = () => {}; // (nothing aims at the stand-in, and its points may be gone)
  return mesh;
}
// show the stand-in (far) or the real car (near); does nothing when it's already that way
export function carLod(root: THREE.Object3D, far: boolean) {
  const ud = root.userData;
  if (!!ud.lodOn === far) return;
  if (far) {
    let lod = ud.lod as THREE.Mesh | null | undefined;
    if (lod === undefined) { lod = buildLod(root); ud.lod = lod; if (lod) root.add(lod); }
    if (!lod) return;
    const hid: THREE.Object3D[] = [];
    for (const c of root.children) if (c !== lod && c.visible && !c.userData.keepLod) { c.visible = false; hid.push(c); }
    ud.lodHid = hid; lod.visible = true; ud.lodOn = true;
  } else {
    for (const c of (ud.lodHid as THREE.Object3D[] | undefined) ?? []) c.visible = true;
    ud.lodHid = []; if (ud.lod) (ud.lod as THREE.Mesh).visible = false; ud.lodOn = false;
  }
}
// the stand-in is out of date (a part torn off, a new paint job): build it again next time
export function carLodReset(root: THREE.Object3D) {
  const ud = root.userData;
  if (ud.lodOn) carLod(root, false);
  const lod = ud.lod as THREE.Mesh | null | undefined;
  if (lod) { lod.removeFromParent(); lod.geometry.dispose(); }
  ud.lod = undefined;
}
