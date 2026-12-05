// 18-wheelers in the street traffic on the Lamar Avenue / Crump Boulevard freight corridor (US-78): the I-40 bridge's
// tractor and 53-foot trailer (bridgetraffic.ts), here with a trailer that really swings in behind its tractor through
// the turns. RealTraffic drives the tractor like any other car (lights, stop signs, keeping its distance); the
// trailer follows its fifth wheel (a tow bar: its axles are pulled toward the hitch). Carjacked, the rig is bolted
// straight into one ride, the same as a semi taken off the bridge.
import * as THREE from 'three';
import { RIG_MID, isTire, makeTractor, makeTrailer, rigModel, type Livery } from './bridgetraffic';
import type { CarModel } from './models';

// the corridor's own fleet (original names): dry vans, reefers, intermodal boxes off the rail yards, and a MEMPHYS one
export const LAMAR_LIVERIES: Livery[] = [
  { cab: '#1a5fb4', box: '#f4f6f8', band: '#1a8fe0', word: 'MEMPHYS WATER' },
  { cab: '#b8202a', box: '#f2f2ee', band: '#b8202a', word: 'DELTA FREIGHT' },
  { cab: '#2a2a30', box: '#c8ccd0', band: '#e07030', word: 'MIDSOUTH HAUL' },
  { cab: '#f2f2ee', box: '#f2f2ee', band: '#2a8aa8', word: 'RIVER CITY REEFER', reefer: true },
  { cab: '#3c6e3a', box: '#9a3a22', band: '#9a3a22', word: '', can: true }, // a rust-red box off the train
  { cab: '#e8b41c', box: '#f2f2ee', band: '#141418', word: 'BIG RIVER TRUCKING' },
  { cab: '#6a6a72', box: '#1f4e8c', band: '#1f4e8c', word: '', can: true }, // a blue one
  { cab: '#f2f2ee', box: '#e8e8e4', band: '#5a5a60', word: 'CROSSTOWN CARTAGE', reefer: true },
  { cab: '#7a1e48', box: '#f2f2ee', band: '#7a1e48', word: 'BLUFF CITY LINES' },
  { cab: '#d8d8dc', box: '#2e6e4a', band: '#2e6e4a', word: '', can: true }, // a green one
];

/** the trailer, out in the scene on its own: kingpin at (x, z), pointing yaw; its axles are where it pivots */
export interface Hitch {
  o: THREE.Group; liv: Livery; tractor: THREE.Group;
  x: number; z: number; yaw: number;
  back: number; // the hitch: this far behind the middle of the tractor's model
  wheels: THREE.Object3D[];
  // where its body is (for the traffic, Mane on foot and your car): center, heading, half length, half width
  body: { x: number; z: number; yaw: number; hl: number; hw: number };
}
const AXLES = 13.25, BODY_MID = 7.0, BODY_HL = 8.0, BODY_HW = 1.35;

/** a tractor (as a traffic CarModel, centered) and its trailer */
export function makeSemi(i: number): { model: CarModel; hitch: Hitch } {
  const liv = LAMAR_LIVERIES[i % LAMAR_LIVERIES.length], lit: THREE.MeshStandardMaterial[] = [];
  const tr = makeTractor(liv.cab, lit), tl = makeTrailer(liv, lit);
  const bb = new THREE.Box3().setFromObject(tr), mid = (bb.min.z + bb.max.z) / 2, len = bb.max.z - bb.min.z;
  tr.position.z = -mid; // the tractor's middle at the model's origin; its fifth wheel `mid` behind that
  const root = new THREE.Group(); root.add(tr);
  const wheels = tr.children.filter(isTire), front = tr.children.filter((c) => c.userData.head);
  const brake = tl.userData.tail as THREE.MeshStandardMaterial;
  const model: CarModel = { root, wheels, front, brake, length: len, width: 2.6, style: { kind: 'truck', body: liv.cab, name: `18-WHEELER · ${liv.word || 'INTERMODAL'}` }, top: 22, accel: 4.2 };
  root.userData.semi = true;
  tl.userData.tilt = [16, 2.6]; // tips to the slope like the cars (terrain.ts)
  const hitch: Hitch = { o: tl, liv, tractor: tr, x: 0, z: 0, yaw: 0, back: mid, wheels: tl.children.filter(isTire), body: { x: 0, z: 0, yaw: 0, hl: BODY_HL, hw: BODY_HW } };
  return { model, hitch };
}

function setBody(h: Hitch) {
  const fx = Math.sin(h.yaw), fz = Math.cos(h.yaw);
  h.body.x = h.x - fx * BODY_MID; h.body.z = h.z - fz * BODY_MID; h.body.yaw = h.yaw;
  h.o.position.set(h.x, 0, h.z); h.o.rotation.set(0, h.yaw, 0);
}
/** the trailer lined up straight behind a tractor at (x, z) heading yaw (a fresh spot) */
export function hitchReset(h: Hitch, x: number, z: number, yaw: number) {
  h.x = x - Math.sin(yaw) * h.back; h.z = z - Math.cos(yaw) * h.back; h.yaw = yaw; setBody(h);
}
/** one frame: the tractor is at (x, z) heading yaw, moved `ds` meters: the trailer's axles are pulled after the hitch */
export function hitchStep(h: Hitch, x: number, z: number, yaw: number, ds: number) {
  const hx = x - Math.sin(yaw) * h.back, hz = z - Math.cos(yaw) * h.back;
  if (Math.hypot(hx - h.x, hz - h.z) > 6) { hitchReset(h, x, z, yaw); return; } // it jumped (moved up ahead): start straight
  const ax = h.x - Math.sin(h.yaw) * AXLES, az = h.z - Math.cos(h.yaw) * AXLES; // the axles, where they were
  let ty = Math.atan2(hx - ax, hz - az);
  // never folds past a hard jackknife into its own tractor
  let d = ty - yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
  if (Math.abs(d) > 1.2) ty = yaw + Math.sign(d) * 1.2;
  h.x = hx; h.z = hz; h.yaw = ty; setBody(h);
  for (const w of h.wheels) w.rotation.x += ds / 0.52;
}
/** taken: the tractor and trailer bolted straight into one ride. Returns it and where its middle is */
export function boltSemi(model: CarModel, h: Hitch, x: number, z: number, yaw: number) {
  h.tractor.position.z = 0;
  const rig = rigModel(h.tractor, h.o, h.liv);
  model.root.removeFromParent(); h.o.removeFromParent();
  // rigModel puts the hitch RIG_MID ahead of the ride's middle; the hitch is h.back behind the tractor's middle
  const k = h.back + RIG_MID, fx = Math.sin(yaw), fz = Math.cos(yaw);
  return { model: rig, x: x - fx * k, z: z - fz * k };
}
