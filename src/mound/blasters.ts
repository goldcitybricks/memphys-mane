// Water blasters: six of our own designs in loud 90s backyard plastic (neon green, orange, yellow, purple, teal).
//   DRIZZLER: a little pistol with a tank on top, a steady stream
//   BIG GULP: a pump rifle with a ball tank; pump to charge, let go to lob a water balloon-size blast
//   SPRINKLER: a flat fan nozzle, a wide spray up close
//   TRIPLE DIP: three bottle tanks on a long purple barrel, three streams side by side
//   RIVER PACK: twin tanks on your back and a hose to the wand; it holds the most and just keeps going
//   BLUFF CANNON: a chunky grey body with two pressure balls; hold to build pressure, let go for a long hard jet
// The full arsenal (Jack, 29 Nov) gives every classic open-world weapon role a water version of our own design, with
// the same way of firing: a bat, single-shot pistol, full-auto SMG, square-blast shotgun, auto rifle, an aim-in
// rifle, a scoped long shot that locks on, a straight-flying water bomb, a wide spray pack, balloons to throw, glass
// bottles that shatter into soaking puddles, and remote splash charges.
import * as THREE from 'three';
import type { Colliders } from './collide';
import { heightAt } from './skate';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type BlasterKind = 'drizzler' | 'gulp' | 'sprinkler' | 'triple' | 'pack' | 'cannon' | 'slugger' | 'spritzer' | 'storm' | 'balloon' | 'bottle' | 'charge'
  | 'hog' | 'flood' | 'hose' | 'slush';
// three kinds of MEMPHYS Water feed them: STILL cans for the stream blasters, a whole CASE for the pressure ones, ICED for the spray.
// MEMPHYS makes no sparkling water (Jack, 3 Dec 2026), so the pressure blasters run on a case of cans
export type AmmoType = 'still' | 'case' | 'iced';
export const AMMO: Record<AmmoType, { name: string; color: string; label: string; grab: string; water: string }> = {
  still: { name: 'MEMPHYS STILL', color: '#2a8ad4', label: 'STILL', grab: 'A CAN OF MEMPHYS STILL', water: 'STILL WATER' },
  case: { name: 'CASE OF MEMPHYS WATER', color: '#f5c542', label: 'CASE', grab: 'A CASE OF MEMPHYS WATER', water: 'WATER FROM THE CASE' },
  iced: { name: 'MEMPHYS ICED', color: '#b07cff', label: 'ICED', grab: 'A CAN OF MEMPHYS ICED', water: 'ICED WATER' },
};
// The big stuff (Jack, 5 Dec 2026): four water weapons you can't find lying around. They're sold at MEMPHYS
// WATERWORKS (gear.ts) and each one also sits in one of the hidden gear stashes
//   HYDRANT HOG: a six-barrel water minigun; hold to spin it up, then a torrent. You walk slow while it runs
//   FLOOD STAGE: a shoulder launcher; one giant water torpedo that bursts like a broken main
//   BIG MUDDY: a fire-hose nozzle on a reel; a long hard stream that knocks folks clean off their feet
//   BRAIN FREEZE: a pump gun that fires a fan of iced slush; every chunk bursts where it lands
export const CARRY = 16; // carry one of everything, the classic way
// role: what it plays like. max 0 = never runs dry (the bat)
export const BLASTERS: { kind: BlasterKind; name: string; role: string; max: number; tip: string; ammo: AmmoType }[] = [
  { kind: 'drizzler', name: 'DRIZZLER', role: 'WATER PISTOL', max: 60, tip: 'ONE SQUIRT PER TAP', ammo: 'still' },
  { kind: 'gulp', name: 'BIG GULP', role: 'WATER BOMB LAUNCHER', max: 8, tip: 'FIRES A WATER BOMB STRAIGHT AHEAD. IT BURSTS BIG', ammo: 'case' },
  { kind: 'sprinkler', name: 'SPRINKLER', role: 'WATER SHOTGUN', max: 24, tip: 'ONE BIG SQUARE BLAST PER PUMP', ammo: 'iced' },
  { kind: 'triple', name: 'TRIPLE DIP', role: 'AUTO SOAKER', max: 150, tip: 'HOLD FOR FULL AUTO, THREE STREAMS', ammo: 'still' },
  { kind: 'pack', name: 'RIVER PACK', role: 'SPRAY PACK', max: 400, tip: 'HOLD FOR A WIDE CLOUD OF SPRAY, UP CLOSE', ammo: 'still' },
  { kind: 'cannon', name: 'BLUFF CANNON', role: 'LONG SHOT', max: 12, tip: 'HOLD TO SCOPE IN AND LOCK ON, LET GO TO FIRE', ammo: 'case' },
  { kind: 'slugger', name: 'SLUGGER', role: 'FOAM BAT', max: 0, tip: 'SWING TO KNOCK FOLKS ON THEIR BACKSIDE', ammo: 'still' },
  { kind: 'spritzer', name: 'SPRITZER', role: 'WATER SMG', max: 120, tip: 'HOLD FOR FULL AUTO. LIGHT AND QUICK', ammo: 'still' },
  { kind: 'storm', name: 'STORM RIFLE', role: 'AIM-IN SOAKER', max: 120, tip: 'HOLD TO AIM IN AND FIRE FAST', ammo: 'iced' },
  { kind: 'balloon', name: 'WATER BALLOON', role: 'THROWN', max: 8, tip: 'HOLD TO WIND UP, LET GO TO THROW', ammo: 'iced' },
  { kind: 'bottle', name: 'GLASS BOTTLE', role: 'THROWN', max: 5, tip: 'THROW IT: IT SHATTERS INTO A SOAKING PUDDLE', ammo: 'case' },
  { kind: 'charge', name: 'SPLASH CHARGE', role: 'REMOTE', max: 6, tip: 'TAP TO TOSS A CHARGE, HOLD TO BURST THEM ALL', ammo: 'case' },
  { kind: 'hog', name: 'HYDRANT HOG', role: 'WATER MINIGUN', max: 600, tip: 'HOLD TO SPIN UP, THEN A TORRENT. YOU WALK SLOW', ammo: 'case' },
  { kind: 'flood', name: 'FLOOD STAGE', role: 'WATER LAUNCHER', max: 6, tip: 'ONE GIANT WATER TORPEDO. IT BURSTS LIKE A BROKEN MAIN', ammo: 'case' },
  { kind: 'hose', name: 'BIG MUDDY', role: 'FIRE HOSE', max: 800, tip: 'HOLD FOR A LONG HARD STREAM THAT KNOCKS FOLKS DOWN', ammo: 'still' },
  { kind: 'slush', name: 'BRAIN FREEZE', role: 'SLUSH SHOTGUN', max: 30, tip: 'A FAN OF ICED SLUSH. EVERY CHUNK BURSTS', ammo: 'iced' },
];
// the wheel's eight slots, GTA style: one kind of weapon per slot, ◀ ▶ (or the mouse wheel, L2/R2) to pick inside it.
// -1 = hands. Order inside a slot: the one you start with first, the big ones last
export const WHEEL_GROUPS: { name: string; items: number[] }[] = [
  { name: 'MELEE', items: [-1, 6] },
  { name: 'PISTOL', items: [0] },
  { name: 'SMG', items: [7, 3] },
  { name: 'SHOTGUN', items: [2, 15] },
  { name: 'RIFLE', items: [8, 5] },
  { name: 'SPRAY', items: [4, 14] },
  { name: 'HEAVY', items: [1, 13, 12] },
  { name: 'THROWN', items: [9, 10, 11] },
];

const plastic = (c: string) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.3 });
const NEON = { green: '#7cff3a', orange: '#ff7a1a', yellow: '#ffe14a', purple: '#7a34e8', teal: '#3ad8e0', grey: '#c8c8d0', red: '#ff3a2a' };

// the blaster models point along +z with the grip at the origin
export function makeBlaster(kind: BlasterKind) {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); return o; };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const tube = (r: number, len: number, r2 = r) => new THREE.CylinderGeometry(r, r2, len, 14);
  const ball = (r: number) => new THREE.SphereGeometry(r, 14, 10);
  const pill = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 4, 12);
  const X = Math.PI / 2;
  const grip = (c: string, z = -0.02) => add(box(0.06, 0.16, 0.08), plastic(c), 0, -0.06, z, 0.3);
  if (kind === 'drizzler') {
    const body = plastic(NEON.green);
    grip(NEON.green); add(box(0.08, 0.09, 0.3), body, 0, 0.05, 0.08);
    add(tube(0.022, 0.1), plastic(NEON.orange), 0, 0.05, 0.27, X);
    add(pill(0.05, 0.16), plastic(NEON.yellow), 0, 0.14, 0.04, X);
    add(box(0.02, 0.05, 0.03), plastic(NEON.orange), 0, -0.02, 0.06); // trigger
  } else if (kind === 'gulp') {
    grip(NEON.yellow, -0.08);
    add(tube(0.045, 0.64), plastic(NEON.orange), 0, 0.05, 0.16, X);
    add(tube(0.06, 0.14), plastic(NEON.yellow), 0, 0.0, 0.3, X); // pump grip
    add(tube(0.035, 0.07, 0.05), plastic(NEON.red), 0, 0.05, 0.5, X);
    add(pill(0.075, 0.2), plastic(NEON.green), 0, 0.15, -0.02, X);
    add(ball(0.08), plastic(NEON.yellow), 0, 0.17, -0.2);
  } else if (kind === 'sprinkler') {
    grip(NEON.purple);
    add(box(0.11, 0.11, 0.28), plastic(NEON.purple), 0, 0.05, 0.08);
    add(box(0.34, 0.035, 0.09), plastic(NEON.yellow), 0, 0.05, 0.27);
    for (const s of [-1, 1]) add(pill(0.04, 0.14), plastic(NEON.teal), s * 0.08, 0.14, 0.04, X);
  } else if (kind === 'triple') {
    grip(NEON.purple, -0.06);
    add(tube(0.035, 0.7), plastic(NEON.purple), 0, 0.04, 0.2, X);
    add(tube(0.02, 0.3), plastic(NEON.teal), 0, 0.04, 0.6, X);
    add(box(0.12, 0.02, 0.02), plastic(NEON.yellow), 0, 0.04, 0.72); // the three-way tip
    for (const z of [-0.1, 0.02, 0.14]) add(pill(0.045, 0.1), plastic(NEON.yellow), 0, 0.17, z);
    add(box(0.06, 0.1, 0.16), plastic(NEON.purple), 0, -0.02, -0.22); // stock
  } else if (kind === 'pack') {
    // the wand (the tanks ride on Mane's back: see makePack)
    grip(NEON.grey, -0.04);
    add(tube(0.04, 0.46), plastic(NEON.grey), 0, 0.05, 0.12, X);
    add(tube(0.05, 0.12), plastic(NEON.yellow), 0, 0.05, 0.02, X);
    add(tube(0.03, 0.08, 0.04), plastic(NEON.orange), 0, 0.05, 0.38, X);
  } else if (kind === 'slugger') {
    // a fat foam bat with a taped handle
    add(tube(0.025, 0.22), plastic('#2a2a30'), 0, 0, 0.06, X);
    add(tube(0.075, 0.62, 0.035), plastic(NEON.orange), 0, 0, 0.46, X);
    add(ball(0.075), plastic(NEON.orange), 0, 0, 0.77);
    add(tube(0.034, 0.03), plastic(NEON.yellow), 0, 0, -0.06, X);
  } else if (kind === 'spritzer') {
    // a stubby box with the grip in the middle and a magazine-style tank
    grip(NEON.teal, 0.02);
    add(box(0.07, 0.1, 0.26), plastic(NEON.teal), 0, 0.06, 0.07);
    add(tube(0.018, 0.08), plastic(NEON.orange), 0, 0.07, 0.24, X);
    add(box(0.05, 0.2, 0.06), plastic(NEON.yellow), 0, -0.1, 0.12); // the tank below
    add(box(0.03, 0.03, 0.12), plastic(NEON.purple), 0, 0.13, 0.02);
  } else if (kind === 'storm') {
    // a long rifle-shaped soaker with a carry handle and a sight on top
    grip(NEON.grey, -0.02);
    add(box(0.07, 0.1, 0.5), plastic('#3a4a5a'), 0, 0.05, 0.14);
    add(tube(0.02, 0.26), plastic(NEON.teal), 0, 0.06, 0.52, X);
    add(box(0.05, 0.12, 0.2), plastic('#3a4a5a'), 0, 0.02, -0.2); // stock
    add(box(0.03, 0.05, 0.16), plastic(NEON.teal), 0, 0.14, 0.12); // carry handle and sight
    add(pill(0.04, 0.12), plastic(NEON.teal), 0, -0.07, 0.18, X); // the tank under the barrel
  } else if (kind === 'balloon') {
    add(ball(0.11), new THREE.MeshPhysicalMaterial({ color: '#ff5fa8', roughness: 0.25, clearcoat: 0.8, transparent: true, opacity: 0.92 }), 0, 0.06, 0.06);
    add(tube(0.015, 0.04), plastic('#ff5fa8'), 0, 0.06, -0.06, X);
  } else if (kind === 'bottle') {
    const glass = new THREE.MeshPhysicalMaterial({ color: '#cfeeff', roughness: 0.05, transparent: true, opacity: 0.55, clearcoat: 1 });
    add(tube(0.045, 0.2), glass, 0, 0.04, 0.1, X);
    add(tube(0.018, 0.08, 0.04), glass, 0, 0.04, 0.24, X);
    add(tube(0.047, 0.07), plastic('#2a8ad4'), 0, 0.04, 0.09, X); // the label
    add(tube(0.02, 0.02), plastic(NEON.yellow), 0, 0.04, 0.29, X); // the cap
  } else if (kind === 'charge') {
    // a squat orange water bomb with a blinking top
    add(tube(0.08, 0.07), plastic(NEON.orange), 0, 0.03, 0.04);
    add(ball(0.025), new THREE.MeshBasicMaterial({ color: '#ff2a2a' }), 0, 0.08, 0.04);
    add(box(0.05, 0.09, 0.03), plastic('#2a2a30'), 0.1, 0.02, -0.04); // the clicker
  } else if (kind === 'hog') {
    // a six-barrel minigun in hydrant red: the barrels spin (userData.spin), a yellow drum tank under it
    grip(NEON.grey, -0.04);
    add(box(0.14, 0.14, 0.34), plastic(NEON.red), 0, 0.06, 0.04);
    add(box(0.04, 0.07, 0.22), plastic(NEON.yellow), 0, 0.18, 0.02); // carry handle
    const spin = new THREE.Group(); spin.position.set(0, 0.06, 0.2); g.add(spin);
    const bm = plastic(NEON.grey);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2, o = new THREE.Mesh(tube(0.018, 0.5), bm); o.rotation.x = X; o.position.set(Math.cos(a) * 0.045, Math.sin(a) * 0.045, 0.25); o.castShadow = true; spin.add(o); }
    for (const z of [0.12, 0.44]) { const r = new THREE.Mesh(tube(0.072, 0.03), plastic(NEON.yellow)); r.rotation.x = X; r.position.z = z; spin.add(r); }
    g.userData.spin = spin;
    add(tube(0.11, 0.13), plastic(NEON.yellow), 0, -0.12, 0.04, 0, X); // the drum
    add(tube(0.02, 0.22), plastic('#f0e8c8'), 0.08, -0.04, 0.08, X);
  } else if (kind === 'flood') {
    // a shoulder launcher: a fat teal tube, a blue water torpedo loaded in the front, a yellow sight
    grip(NEON.teal, 0.04);
    add(tube(0.085, 0.9), plastic(NEON.teal), 0, 0.12, 0.12, X);
    add(tube(0.1, 0.08), plastic(NEON.yellow), 0, 0.12, 0.58, X); // muzzle ring
    add(tube(0.1, 0.08), plastic(NEON.yellow), 0, 0.12, -0.32, X); // back ring
    add(pill(0.07, 0.12), new THREE.MeshPhysicalMaterial({ color: '#3ab0ff', roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.85 }), 0, 0.12, 0.62, X); // the torpedo
    add(box(0.04, 0.08, 0.1), plastic(NEON.yellow), -0.1, 0.2, 0.1); // sight
    add(box(0.05, 0.14, 0.05), plastic(NEON.teal), 0, -0.02, 0.24); // front grip
  } else if (kind === 'hose') {
    // a brass fire-hose nozzle with a red hose running back to the reel on his back
    const brass = new THREE.MeshStandardMaterial({ color: '#d4a640', metalness: 0.8, roughness: 0.3 });
    add(tube(0.05, 0.12), plastic('#c8282a'), 0, 0.05, -0.04, X); // hose coupling
    add(tube(0.045, 0.2, 0.05), brass, 0, 0.05, 0.12, X);
    add(tube(0.025, 0.22, 0.045), brass, 0, 0.05, 0.33, X);
    add(box(0.16, 0.03, 0.03), brass, 0, 0.1, 0.14); // the bale handle
    add(box(0.05, 0.14, 0.05), plastic('#2a2a30'), 0, -0.04, 0.16); // pistol grip
    grip('#2a2a30', -0.02);
  } else if (kind === 'slush') {
    // a pump gun in white and purple with a frosty slush tank on top
    grip(NEON.purple, -0.04);
    add(box(0.1, 0.12, 0.34), plastic('#eef4ff'), 0, 0.05, 0.08);
    add(tube(0.032, 0.36), plastic(NEON.purple), 0, 0.05, 0.36, X);
    add(tube(0.05, 0.13), plastic(NEON.purple), 0, -0.01, 0.34, X); // pump
    add(pill(0.065, 0.2), new THREE.MeshPhysicalMaterial({ color: '#d8c8ff', roughness: 0.6, transparent: true, opacity: 0.9, clearcoat: 0.5 }), 0, 0.15, 0.06, X);
    add(box(0.07, 0.11, 0.16), plastic('#eef4ff'), 0, 0.02, -0.18); // stock
  } else {
    grip(NEON.grey, -0.04);
    add(box(0.13, 0.15, 0.6), plastic(NEON.grey), 0, 0.07, 0.12);
    add(tube(0.06, 0.12, 0.08), plastic(NEON.orange), 0, 0.07, 0.48, X);
    for (const z of [0.0, 0.2]) add(ball(0.085), plastic(NEON.purple), 0, 0.15, z);
    add(pill(0.06, 0.18), plastic(NEON.purple), 0, 0.12, -0.22, X);
    add(tube(0.012, 0.3), plastic(NEON.purple), 0.07, 0.02, 0.1, X);
  }
  return g;
}

// how each one sits in a closed fist (the hand socket in models.ts: +y up through the fist, +z the way the knuckles
// face, the origin in the middle of the grip). The blasters keep the barrel straight down the forearm with the grip
// in the fist (the fist tips back to match the grip's rake); the bat's handle runs up through the fist with the knob
// showing below; a balloon or a charge is squeezed in the fingers; a bottle is held by the neck
const GRIP_Z: Partial<Record<BlasterKind, number>> = { drizzler: -0.02, gulp: -0.08, sprinkler: -0.02, triple: -0.06, pack: -0.04, spritzer: 0.02, storm: -0.02, cannon: -0.04, hog: -0.04, flood: 0.04, hose: -0.02, slush: -0.04 };
// the long ones get the other hand up under the barrel when aiming (a point on the blaster, before it's scaled)
export const FOREGRIP: Partial<Record<BlasterKind, [number, number, number]>> = { gulp: [0, 0, 0.3], triple: [0, 0.04, 0.3], storm: [0, -0.07, 0.2], cannon: [0, 0.0, 0.3], pack: [0, 0.05, 0.22], sprinkler: [0, 0.03, 0.17], hog: [0, 0.18, 0.02], flood: [0, -0.02, 0.24], hose: [0, 0.1, 0.14], slush: [0, -0.01, 0.34] };
export function holdInHand(kind: BlasterKind, obj: THREE.Object3D) {
  obj.rotation.set(0, 0, 0); obj.scale.setScalar(1.3); obj.userData.rake = 0;
  const gz = GRIP_Z[kind];
  if (gz !== undefined) { obj.position.set(0, 0.06 * 1.3, -gz * 1.3); obj.userData.rake = 0.3; return obj; }
  if (kind === 'slugger') {
    // grip 10 cm up the handle: the bottom hand goes under it, the knob below that
    obj.scale.setScalar(1.1); obj.rotation.x = -Math.PI / 2; obj.position.set(0, -0.1 * 1.1, 0);
  } else if (kind === 'balloon') {
    obj.position.set(0, -0.06 * 1.3 + 0.02, -0.06 * 1.3 + 0.115); obj.scale.set(1.3, 1.17, 1.4);
  } else if (kind === 'bottle') {
    obj.rotation.x = Math.PI / 2; obj.position.set(0, 0.22 * 1.3, -0.04 * 1.3);
  } else if (kind === 'charge') {
    obj.position.set(0, -0.03 * 1.3, -0.04 * 1.3 + 0.1);
  }
  return obj;
}

// The real case (Jack's photo, 4 Dec 2026): a low open kraft cardboard tray holding 4 x 6 tall silver 16 oz cans, the
// label printed in dark ink straight on the metal (bridge arch, MEMPHYS, PURE ARTESIAN WATER, waves, pyramid).
// Built once and shared by every case pickup: one instanced mesh for the 24 cans, one merged mesh for the tray.
let caseKit: { cans: THREE.BufferGeometry; canMats: THREE.Material[]; tray: THREE.BufferGeometry; trayMat: THREE.Material; at: THREE.Matrix4[] } | null = null;
const CASE_R = 0.075, CASE_H = 0.4, CASE_COLS = 6, CASE_ROWS = 4;

// the can wrap: the label art turned into dark ink on brushed silver, cropped so the art fills the front of the can
function silverWrap(label: THREE.Texture) {
  const img = label.image as CanvasImageSource & { width: number; height: number } | undefined;
  const W = 512, H = 512;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d')!;
  if (img && img.width) {
    ctx.drawImage(img, img.width * 0.16, 0, img.width * 0.68, img.height, 0, 0, W, H);
    const d = ctx.getImageData(0, 0, W, H), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const y = (i >> 2) / W | 0;
      // ink = how much darker than the cream paper this pixel is; the gold pyramid stays a touch warm
      const l = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2];
      const ink = Math.min(1, Math.max(0, (215 - l) / 85));
      const warm = Math.max(0, Math.min(1, (p[i] - p[i + 2] - 40) / 60)) * ink;
      const sheen = 205 + 18 * Math.sin(y * 0.05) ;
      p[i] = sheen * (1 - ink) + (40 + 45 * warm) * ink;
      p[i + 1] = sheen * (1 - ink) + (42 + 35 * warm) * ink;
      p[i + 2] = (sheen + 4) * (1 - ink) + (46 + 20 * warm) * ink;
    }
    ctx.putImageData(d, 0, 0);
    // the photo's lettering runs off round the curve ("EMPHYS"), so the words are set fresh over a band of bare metal
    const top = H * 0.205, bot = H * 0.478;
    const grad = ctx.createLinearGradient(0, top, 0, bot);
    for (let k = 0; k <= 6; k++) { const v = Math.round(205 + 18 * Math.sin((top + (bot - top) * k / 6) * 0.05)); grad.addColorStop(k / 6, `rgb(${v},${v + 2},${v + 6})`); }
    ctx.fillStyle = grad; ctx.fillRect(0, top, W, bot - top);
    ctx.fillStyle = '#2b2d32'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const word = (txt: string, font: string, y: number, w: number) => {
      ctx.font = font; const m = ctx.measureText(txt).width || 1;
      ctx.save(); ctx.translate(W / 2, y); ctx.scale(w / m, 1); ctx.fillText(txt, 0, 0); ctx.restore();
    };
    word('MEMPHYS', 'bold 54px Georgia, "Times New Roman", serif', H * 0.33, W * 0.34);
    word('PURE ARTESIAN', '22px Georgia, "Times New Roman", serif', H * 0.39, W * 0.28);
    word('WATER', '22px Georgia, "Times New Roman", serif', H * 0.44, W * 0.13);
  } else { ctx.fillStyle = '#cfd0d4'; ctx.fillRect(0, 0, W, H); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// the can top: silver lid, rolled rim and the pull tab
function canTop() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#b8babe'; c.fillRect(0, 0, 64, 64);
  c.fillStyle = '#e2e4e8'; c.beginPath(); c.arc(32, 32, 31, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#a9abb0'; c.beginPath(); c.arc(32, 32, 25, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#cdd0d4'; c.beginPath(); c.arc(32, 32, 23, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#8e9095'; c.beginPath(); c.ellipse(32, 20, 7, 5, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#d9dbdf'; c.beginPath(); c.ellipse(32, 30, 6, 9, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#a0a2a6'; c.beginPath(); c.ellipse(32, 33, 2.5, 3.5, 0, 0, Math.PI * 2); c.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeCaseKit(label: THREE.Texture) {
  const cans = new THREE.CylinderGeometry(CASE_R, CASE_R, CASE_H, 18);
  const metal = new THREE.MeshStandardMaterial({ color: '#c8cacf', metalness: 0.85, roughness: 0.3 });
  const canMats = [new THREE.MeshStandardMaterial({ map: silverWrap(label), metalness: 0.55, roughness: 0.32 }), new THREE.MeshStandardMaterial({ map: canTop(), metalness: 0.7, roughness: 0.3 }), metal];
  const pitch = CASE_R * 2.02, w = CASE_COLS * pitch, d = CASE_ROWS * pitch;
  // tray: floor + a low wall all round (front/back walls about a third of the can, like the real shrink tray)
  const th = 0.012, wall = CASE_H * 0.34;
  const part = (sx: number, sy: number, sz: number, x: number, y: number, z: number) => new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z);
  const tray = mergeGeometries([
    part(w + th * 2, th, d + th * 2, 0, th / 2, 0),
    part(w + th * 2, wall, th, 0, wall / 2, d / 2 + th / 2), part(w + th * 2, wall, th, 0, wall / 2, -d / 2 - th / 2),
    part(th, wall * 1.15, d, w / 2 + th / 2, wall * 0.575, 0), part(th, wall * 1.15, d, -w / 2 - th / 2, wall * 0.575, 0),
  ])!;
  const trayMat = new THREE.MeshStandardMaterial({ color: '#a8804f', roughness: 0.95 });
  const at: THREE.Matrix4[] = [], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  for (let r = 0; r < CASE_ROWS; r++) for (let c = 0; c < CASE_COLS; c++) {
    // every can faces the front of the case, a few degrees off like a real packed tray
    q.setFromAxisAngle(up, Math.PI + Math.sin(r * 7.1 + c * 3.3) * 0.25);
    at.push(new THREE.Matrix4().compose(new THREE.Vector3((c - (CASE_COLS - 1) / 2) * pitch, th + CASE_H / 2, (r - (CASE_ROWS - 1) / 2) * pitch), q, one));
  }
  return { cans, canMats, tray, trayMat, at };
}

// a MEMPHYS Water can pickup: the real label, a colored band for the kind of water. The CASE is the real 24-can tray
export function makeAmmoCan(t: AmmoType, label: THREE.Texture) {
  const g = new THREE.Group();
  const c = AMMO[t].color;
  if (t === 'case') {
    const kit = caseKit ??= makeCaseKit(label);
    // pickup size: about 2.3x a real case so it reads from the street, same footprint as the old box
    const body = new THREE.Group(); body.position.y = 0.55; body.rotation.x = 0.12; g.add(body);
    const tray = new THREE.Mesh(kit.tray, kit.trayMat); tray.castShadow = true; body.add(tray);
    const cans = new THREE.InstancedMesh(kit.cans, kit.canMats, kit.at.length);
    kit.at.forEach((m, i) => cans.setMatrixAt(i, m)); cans.castShadow = true; cans.computeBoundingSphere(); body.add(cans);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 8), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.1, depthWrite: false })); glow.position.y = 0.8; g.add(glow);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.035, 4, 20), new THREE.MeshBasicMaterial({ color: c })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; g.add(ring);
    return g;
  }
  const metal = new THREE.MeshStandardMaterial({ color: '#d8d8dc', metalness: 0.9, roughness: 0.25 });
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.72, 20), [new THREE.MeshStandardMaterial({ map: label, roughness: 0.35, metalness: 0.2 }), metal, metal]);
  can.position.y = 1.0; can.rotation.y = -Math.PI / 2; g.add(can);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.08, 20), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.4, roughness: 0.4 }));
  band.position.y = 0.7; g.add(band);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.18, depthWrite: false })); glow.position.y = 1.0; g.add(glow);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.035, 4, 20), new THREE.MeshBasicMaterial({ color: c })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; g.add(ring);
  can.castShadow = true;
  return g;
}

// a MEMPHYS Water bottle pickup in the ammo type's color
export function makeBottle(t: AmmoType) {
  const g = new THREE.Group();
  const c = AMMO[t].color;
  const glass = new THREE.MeshPhysicalMaterial({ color: '#dff4ff', roughness: 0.05, transmission: 0.5, thickness: 0.1, transparent: true, opacity: 0.8 });
  const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.42, 4, 14), glass); b.position.y = 1.0; g.add(b);
  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.22, 14), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, roughness: 0.4 })); label.position.y = 0.98; g.add(label);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 10), new THREE.MeshStandardMaterial({ color: c, roughness: 0.3 })); cap.position.y = 1.42; g.add(cap);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 4, 20), new THREE.MeshBasicMaterial({ color: c })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; g.add(ring);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  return g;
}

// little pictures of each blaster for the HUD and the wheel, drawn once with a throwaway renderer
export function blasterIcons(env: THREE.Texture | null): string[] {
  const W = 160, H = 96;
  let r: THREE.WebGLRenderer;
  try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch { return BLASTERS.map(() => ''); }
  r.setSize(W, H, false); r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  if (env) scene.environment = env;
  scene.add(new THREE.AmbientLight('#ffffff', 0.6));
  const d = new THREE.DirectionalLight('#ffffff', 2.4); d.position.set(3, 4, 2); scene.add(d);
  const cam = new THREE.OrthographicCamera(-0.46, 0.46, 0.28, -0.28, 0.1, 10);
  cam.position.set(3, 0.4, 0.15); cam.lookAt(0, 0.05, 0.15);
  const out = BLASTERS.map((b) => {
    const m = makeBlaster(b.kind); m.position.z = b.kind === 'triple' ? -0.12 : b.kind === 'slugger' ? -0.24 : b.kind === 'flood' ? -0.12 : 0;
    if (b.kind === 'flood') m.scale.setScalar(0.85);
    if (b.kind === 'balloon' || b.kind === 'bottle' || b.kind === 'charge') { m.scale.setScalar(2.2); m.position.z = 0.05; }
    scene.add(m); r.render(scene, cam);
    const url = r.domElement.toDataURL('image/png');
    scene.remove(m); return url;
  });
  r.dispose(); r.forceContextLoss();
  return out;
}

// the River Pack's twin tanks and hose, worn on the back
export function makePack() {
  const g = new THREE.Group();
  const yellow = plastic(NEON.yellow), purple = plastic(NEON.purple);
  for (const s of [-1, 1]) {
    const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.32, 4, 12), yellow); t.position.set(s * 0.11, 0.85, -0.42); t.castShadow = true; g.add(t);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.03, 12), purple); band.position.set(s * 0.11, 0.78, -0.42); g.add(band);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 8), plastic(NEON.red)); cap.position.set(s * 0.11, 1.12, -0.42); g.add(cap);
  }
  const hose = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.015, 6, 16, Math.PI), plastic('#f0e8c8'));
  hose.position.set(-0.3, 0.75, -0.2); hose.rotation.set(0, Math.PI / 2, 0); g.add(hose);
  return g;
}

// r / pow: how wide it hits and how hard (pow 4 = a burst: knocks folks down); boom: on landing it bursts this big (onBoom)
interface Drop { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; size: number; ball: boolean; mist: boolean; npc?: boolean; grav?: number; r?: number; pow?: number; boom?: number }
export interface WetHit { x: number; z: number; y: number; r: number; power: number }

// all the water in the air, drawn with one instanced mesh, plus wet spots on the ground
export class Water {
  drops: Drop[] = [];
  private mesh: THREE.InstancedMesh;
  private spots: THREE.InstancedMesh;
  private spotLife: { x: number; z: number; y: number; t: number; s: number }[] = [];
  private o = new THREE.Object3D();
  private MAX: number;
  constructor(scene: THREE.Scene, lowSpec: boolean) {
    this.MAX = lowSpec ? 360 : 700;
    const m = new THREE.MeshStandardMaterial({ color: '#cfefff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.7, emissive: '#3a7aa0', emissiveIntensity: 0.25 });
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), m, this.MAX);
    this.mesh.frustumCulled = false; this.mesh.count = 0;
    scene.add(this.mesh);
    const sm = new THREE.MeshStandardMaterial({ color: '#000000', transparent: true, opacity: 0.3, roughness: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    const sg = new THREE.CircleGeometry(1, 14); sg.rotateX(-Math.PI / 2);
    this.spots = new THREE.InstancedMesh(sg, sm, 80); this.spots.count = 0; this.spots.frustumCulled = false; this.spots.receiveShadow = true;
    scene.add(this.spots);
  }

  shoot(x: number, y: number, z: number, dx: number, dy: number, dz: number, speed: number, opts: { size?: number; ball?: boolean; spread?: number; npc?: boolean; grav?: number; life?: number; r?: number; pow?: number; boom?: number } = {}) {
    if (this.drops.length >= this.MAX) this.drops.shift();
    const s = opts.spread ?? 0.04;
    this.drops.push({ x, y, z, vx: dx * speed + (Math.random() - 0.5) * s * speed, vy: dy * speed + (Math.random() - 0.5) * s * speed, vz: dz * speed + (Math.random() - 0.5) * s * speed, life: opts.life ?? 3, size: opts.size ?? 0.07, ball: !!opts.ball, mist: false, npc: !!opts.npc, grav: opts.grav, r: opts.r, pow: opts.pow, boom: opts.boom });
  }
  // a drop shot with `boom` landed (the FLOOD STAGE's torpedo): main.ts bursts it
  onBoom?: (x: number, y: number, z: number, r: number) => void;

  // a burst right here (a splash charge going off, a bottle shattering): big splash and a wet spot
  burst(x: number, y: number, z: number, r: number) {
    this.splash(x, y, z, Math.round(18 + r * 8), true);
    this.wet(x, y, z, r * 0.8);
  }
  // just the spray, no wet spot left behind (a swimmer's stroke)
  splashAt(x: number, y: number, z: number, n: number) { this.splash(x, y, z, n, false); }
  // a column of spray that only falls (a broken hydrant gushing): no hit tests, just looks; it leaves the street wet
  jet(x: number, y: number, z: number, n: number, up: number, spread: number, size = 0.09) {
    for (let i = 0; i < n && this.drops.length < this.MAX; i++) {
      const a = Math.random() * Math.PI * 2, sp = spread * Math.random();
      this.drops.push({ x: x + Math.cos(a) * 0.08, y, z: z + Math.sin(a) * 0.08, vx: Math.cos(a) * sp, vy: up * (0.8 + Math.random() * 0.3), vz: Math.sin(a) * sp, life: 2.4, size, ball: false, mist: true });
    }
  }
  // standing on a wet spot (a splash, a stream that hit the street)
  wetAt(x: number, z: number) { for (const s of this.spotLife) if ((s.x - x) ** 2 + (s.z - z) ** 2 < s.s * s.s * 0.6 && s.t > 1) return true; return false; }
  // a wet spot on the ground, as if water landed there
  wetSpot(x: number, z: number, s: number, y = 0) { this.wet(x, y, z, s); }
  // a drop stopped by a wall, a pole or a tree (not by anybody): main.ts leaves marks on bark
  onBlock?: (x: number, y: number, z: number, vx: number, vz: number, big: boolean) => void;
  private splash(x: number, y: number, z: number, n: number, big: boolean) {
    for (let i = 0; i < n && this.drops.length < this.MAX; i++) {
      const a = Math.random() * Math.PI * 2, sp = (big ? 5 : 2.5) * Math.random();
      this.drops.push({ x, y: y + 0.05, z, vx: Math.cos(a) * sp, vy: 1.5 + Math.random() * (big ? 5 : 2.5), vz: Math.sin(a) * sp, life: 0.6 + Math.random() * 0.4, size: big ? 0.08 : 0.04, ball: false, mist: true });
    }
  }
  private wet(x: number, y: number, z: number, s: number) {
    if (this.spotLife.length >= 80) this.spotLife.shift();
    this.spotLife.push({ x, z, y: y + 0.075, t: 8, s });
  }

  // move the water; `hit` is asked about each drop and returns true when the drop struck something
  // `stop`: Mane (or the ride he's in). Water the street sprays at him splashes on him instead of flying on through
  update(dt: number, C: Colliders, hit: (h: WetHit) => boolean, stop?: { x: number; y: number; z: number; r: number; h: number }) {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.vy -= (d.ball ? 11 : 9.8) * (d.grav ?? 1) * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      d.life -= dt;
      let gone = d.life <= 0;
      if (!gone && !d.mist) {
        const g = heightAt(d.x, d.z);
        const blocked = d.y < 7 && !C.free(d.x - 0.05, d.z - 0.05, d.x + 0.05, d.z + 0.05);
        const onMane = !!d.npc && !!stop && d.y > stop.y && d.y < stop.y + stop.h && (d.x - stop.x) ** 2 + (d.z - stop.z) ** 2 < stop.r * stop.r;
        const struck = onMane || (!d.npc && hit({ x: d.x, y: d.y, z: d.z, r: d.r ?? (d.ball ? 2.6 : 0.6), power: d.pow ?? (d.ball ? 4 : d.size > 0.08 ? 1.2 : 1) }));
        if (d.y <= g + 0.02 || blocked || struck) {
          gone = true;
          if (blocked && !struck && d.y > g + 0.3) this.onBlock?.(d.x, d.y, d.z, d.vx, d.vz, d.ball);
          if (d.boom) this.onBoom?.(d.x, Math.max(g, d.y), d.z, d.boom);
          this.splash(d.x, Math.max(g, d.y), d.z, d.ball ? 34 : (d.pow ?? 0) >= 4 ? 8 : 3, d.ball);
          if (d.y <= g + 0.3) this.wet(d.x, g, d.z, d.ball ? 2.2 : 0.35 + Math.random() * 0.25);
        }
      } else if (d.mist && d.y < 0) gone = true;
      if (gone && d.life <= 0 && d.boom) this.onBoom?.(d.x, d.y, d.z, d.boom); // a torpedo bursts at the end of its run, in the air or not
      if (gone) this.drops.splice(i, 1);
    }
    const o = this.o;
    let n = 0;
    for (const d of this.drops) {
      if (n >= this.MAX) break;
      const sp = Math.hypot(d.vx, d.vy, d.vz);
      o.position.set(d.x, d.y, d.z);
      // stretch each drop along its motion so a stream reads as a stream
      o.scale.set(d.size, d.size, d.size * (d.ball ? 1 : 1 + Math.min(4, sp * 0.15)));
      o.lookAt(d.x + d.vx, d.y + d.vy, d.z + d.vz);
      o.updateMatrix(); this.mesh.setMatrixAt(n++, o.matrix);
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true;
    let k = 0;
    for (let i = this.spotLife.length - 1; i >= 0; i--) {
      const s = this.spotLife[i]; s.t -= dt;
      if (s.t <= 0) { this.spotLife.splice(i, 1); continue; }
      const f = Math.min(1, s.t / 3);
      o.position.set(s.x, s.y, s.z); o.rotation.set(0, 0, 0); o.scale.set(s.s * (0.8 + f * 0.2), 1, s.s * (0.8 + f * 0.2)); o.updateMatrix();
      this.spots.setMatrixAt(k++, o.matrix);
    }
    this.spots.count = k; this.spots.instanceMatrix.needsUpdate = true;
  }
}
