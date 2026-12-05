// Phase 9: more rides. Two-wheelers (street bikes, scooters, dirt bikes), work trucks (box trucks, a tow truck)
// and boats for the Fairgrounds pond, on top of the seven car shapes in models.ts. All original designs.
import * as THREE from 'three';
import { makeCar, makePerson, optimizeCar, type CarModel, type CarStyle } from './models';
import { setPose } from './people';
import { makeRoster } from './roster';

export type Kind = CarStyle['kind'];
export const TWO_WHEEL = new Set<Kind>(['moto', 'scooter', 'dirt']);
export const isTwo = (k: Kind) => TWO_WHEEL.has(k);
export const isBoat = (k: Kind) => k === 'boat';

const lam = (c: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, ...o });

// every ride in the city, by family, with an original name
export const VEHICLES: CarStyle[] = [
  { kind: 'sedan', body: '#6a6a72', name: 'MAGNOLIA' }, { kind: 'sedan', body: '#2e4a6e', name: 'RIVER QUEEN' }, { kind: 'sedan', body: '#b8b8c0', name: 'CITY CAB' }, { kind: 'sedan', body: '#e8d7a0', name: 'SUNDAY BEST' },
  { kind: 'coupe', body: '#8e2430', name: 'NIGHT TRAIN' }, { kind: 'coupe', body: '#c8901e', name: 'DELTA COUPE' }, { kind: 'coupe', body: '#2a8a4a', name: 'SOUL COUPE' },
  { kind: 'boxy', body: '#3e5b3a', name: 'LONG HAUL' }, { kind: 'boxy', body: '#4a4a50', name: 'DEACON' }, { kind: 'boxy', body: '#7a3ab8', name: 'GRAPE DRANK' },
  { kind: 'suv', body: '#1a1a22', name: 'PARKWAY' }, { kind: 'suv', body: '#d8d8dc', name: 'RIVERSIDE' }, { kind: 'suv', body: '#8a2a1a', name: 'BLUFF RUNNER' },
  { kind: 'van', body: '#e8e8ee', name: 'CHOIR VAN' }, { kind: 'van', body: '#e07030', name: 'BOOGIE VAN' }, { kind: 'van', body: '#5ce1ff', roof: '#ffffff', name: 'FREEZE CUP VAN' },
  { kind: 'pickup', body: '#22365c', name: 'HAULER' }, { kind: 'pickup', body: '#7a1c22', name: 'MUDSLINGER' }, { kind: 'pickup', body: '#c8b088', name: 'FARMHAND' },
  { kind: 'aether', body: '#e8e8ee', name: 'AETHERCAR' },
  { kind: 'moto', body: '#d43a3a', name: 'MIDNIGHT' }, { kind: 'moto', body: '#1a1a22', name: 'SPROCKET' }, { kind: 'moto', body: '#2a8ad4', name: 'BLUES CRUISER' },
  { kind: 'scooter', body: '#f2a0b8', name: 'PEACH SCOOT' }, { kind: 'scooter', body: '#9ac08a', name: 'ZIPPY' }, { kind: 'scooter', body: '#f5c542', name: 'WING RUNNER' },
  { kind: 'dirt', body: '#e07030', name: 'MUD BUG' }, { kind: 'dirt', body: '#7cff3a', name: 'TRAIL CAT' },
  { kind: 'truck', body: '#e8e8ee', roof: '#2a5bb8', name: 'BOX TRUCK' }, { kind: 'truck', body: '#d8f0ff', roof: '#5ce1ff', name: 'ICE TRUCK' }, { kind: 'truck', body: '#f2e6b8', roof: '#8a4a2a', name: 'FURNITURE TRUCK' },
  { kind: 'tow', body: '#f5c542', name: 'TOW TRUCK' }, { kind: 'tow', body: '#d43a3a', name: 'WRECKER' },
  { kind: 'boat', body: '#e8e8ee', roof: '#2a5bb8', name: 'BASS BOAT' }, { kind: 'boat', body: '#f5c542', name: 'DINGHY' }, { kind: 'boat', body: '#ff8ad8', name: 'PADDLE PUP' },
];
export const FAMILY_NAMES: Record<Kind, string> = { sedan: 'SEDAN', coupe: 'COUPE', aether: 'AETHERCAR', boxy: 'LAND YACHT', suv: 'SUV', van: 'VAN', pickup: 'PICKUP', moto: 'STREET BIKE', scooter: 'SCOOTER', dirt: 'DIRT BIKE', truck: 'WORK TRUCK', tow: 'TOW TRUCK', boat: 'BOAT' };

// what you need to show and drive one
function base(style: CarStyle, L: number, W: number, top: number, accel: number) {
  return { root: new THREE.Group(), wheels: [] as THREE.Object3D[], front: [] as THREE.Object3D[], brake: new THREE.MeshStandardMaterial({ color: '#8a1010', emissive: '#600000', emissiveIntensity: 0.6, roughness: 0.2 }), length: L, width: W, style, top, accel };
}
const headM = () => new THREE.MeshStandardMaterial({ color: '#fff8e0', emissive: '#fff3c8', emissiveIntensity: 0.6, roughness: 0.1 });

// a street bike, a scooter or a dirt bike: two wheels, a seat at `seat` height for Mane
function makeTwo(style: CarStyle): CarModel {
  const k = style.kind;
  const L = k === 'scooter' ? 1.8 : 2.1, r = k === 'scooter' ? 0.24 : k === 'dirt' ? 0.36 : 0.33;
  const c = base(style, L, 0.7, k === 'moto' ? 34 : k === 'dirt' ? 27 : 18, k === 'moto' ? 14 : k === 'dirt' ? 13 : 9);
  const paint = lam(style.body, { metalness: 0.3, roughness: 0.3 });
  const dark = lam('#1a1a1e', { roughness: 0.7 }), chrome = lam('#d8d8e0', { metalness: 1, roughness: 0.2 });
  const g = c.root;
  const tireG = new THREE.TorusGeometry(r * 0.8, r * 0.22, 8, 18); tireG.rotateY(Math.PI / 2);
  for (const z of [L / 2 - r - 0.05, -L / 2 + r + 0.05]) {
    const w = new THREE.Group(); w.add(new THREE.Mesh(tireG, dark));
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.25, r * 0.25, 0.12, 10).rotateZ(Math.PI / 2), chrome); w.add(hub);
    for (let i = 0; i < 3; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.03, r * 1.4, 0.03), chrome); sp.rotation.x = (i / 3) * Math.PI; w.add(sp); }
    w.position.set(0, r, z); g.add(w); c.wheels.push(w);
  }
  const seatY = k === 'scooter' ? 0.72 : k === 'dirt' ? 0.95 : 0.82;
  if (k === 'scooter') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 1.0), paint); deck.position.set(0, 0.32, -0.05); g.add(deck);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.6), paint); body.position.set(0, 0.55, -0.5); g.add(body);
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.75, 0.18), paint); front.position.set(0, 0.65, 0.58); front.rotation.x = -0.2; g.add(front);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.42), lam('#f2f2f2')); box.position.set(0, 1.0, -0.78); g.add(box);
  } else {
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.42, 4, 10).rotateX(Math.PI / 2), paint); tank.position.set(0, seatY - 0.02, 0.28); g.add(tank);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 1.2), dark); frame.position.set(0, r + 0.22, 0); frame.rotation.x = 0.12; g.add(frame);
    const eng = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.44), chrome); eng.position.set(0, r + 0.08, 0.05); g.add(eng);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.5), paint); tail.position.set(0, seatY + 0.02, -0.6); tail.rotation.x = k === 'dirt' ? -0.3 : -0.15; g.add(tail);
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8), chrome); fork.position.set(0, r + 0.38, L / 2 - r - 0.12); fork.rotation.x = -0.4; g.add(fork);
    if (k === 'dirt') { const fender = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.5), paint); fender.position.set(0, r * 2 + 0.12, L / 2 - r); g.add(fender); }
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.55), dark); seat.position.set(0, seatY, k === 'scooter' ? -0.35 : -0.15); g.add(seat);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72).rotateZ(Math.PI / 2), chrome); bar.position.set(0, seatY + 0.32, L / 2 - 0.5); g.add(bar);
  const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12).rotateX(Math.PI / 2), headM()); hl.position.set(0, seatY + 0.2, L / 2 - 0.33); g.add(hl); c.front.push(hl);
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.04), c.brake); tl.position.set(0, seatY + 0.02, -L / 2 + 0.05); g.add(tl);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  g.userData.seat = seatY;
  return c;
}

// work trucks: the cab is a pickup's front, then a tall box (or a tow boom) behind it
function makeWork(style: CarStyle): CarModel {
  const cab = makeCar({ body: style.kind === 'tow' ? style.body : '#e8e8ee', kind: 'pickup' });
  const c: CarModel = { ...cab, style, top: style.kind === 'tow' ? 24 : 21, accel: style.kind === 'tow' ? 8 : 6.5 };
  if (style.kind === 'truck') {
    const boxM = lam(style.body, { roughness: 0.6 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.3, 3.6), boxM); box.position.set(0, 1.85, -1.3); box.castShadow = true; c.root.add(box);
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.4, 3.4), lam(style.roof ?? '#2a5bb8')); band.position.set(0, 1.6, -1.3); c.root.add(band);
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.0, 0.04), lam('#c8c8d0', { metalness: 0.5 })); door.position.set(0, 1.8, -3.12); c.root.add(door);
    c.length = 6.4;
  } else {
    // a yellow tow boom with a hook and a light bar
    const boomM = lam('#2a2a30', { metalness: 0.6 });
    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 2.4), boomM); boom.position.set(0, 1.7, -2.0); boom.rotation.x = 0.45; c.root.add(boom);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 6, 12, Math.PI * 1.4), lam('#c8c8d0', { metalness: 1 })); hook.position.set(0, 1.0, -3.1); c.root.add(hook);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.24), lam('#ffb020', { emissive: '#ff8a00', emissiveIntensity: 0.6 })); bar.position.set(0, 1.92, 0.2); c.root.add(bar);
  }
  return c;
}

// boats: a hull, a seat and an outboard (the pedal boat gets a swan-ish neck instead)
function makeBoat(style: CarStyle): CarModel {
  const pedal = style.name === 'PADDLE PUP';
  const L = pedal ? 2.6 : style.name === 'DINGHY' ? 3.2 : 4.4, W = pedal ? 1.6 : 1.7;
  const c = base(style, L, W, pedal ? 9 : style.name === 'DINGHY' ? 13 : 19, pedal ? 4 : 7);
  const hullM = lam(style.body, { roughness: 0.35 }), trimM = lam(style.roof ?? '#1c3f84');
  const s = new THREE.Shape();
  s.moveTo(-L / 2, 0.55); s.lineTo(L / 2 - 0.6, 0.55); s.quadraticCurveTo(L / 2, 0.5, L / 2, 0.25); s.lineTo(L / 2 - 0.5, -0.05); s.lineTo(-L / 2, -0.05); s.closePath();
  const hullG = new THREE.ExtrudeGeometry(s, { depth: W, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 });
  hullG.translate(0, 0, -W / 2); hullG.rotateY(-Math.PI / 2);
  const hull = new THREE.Mesh(hullG, hullM); hull.castShadow = true; c.root.add(hull);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(W - 0.25, 0.06, L - 0.9), lam('#c8a878')); deck.position.set(0, 0.5, -0.2); c.root.add(deck);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(W + 0.14, 0.1, L - 0.7), trimM); stripe.position.set(0, 0.4, -0.1); c.root.add(stripe);
  if (pedal) {
    const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.8, 4, 8), hullM); neck.position.set(0, 1.0, L / 2 - 0.5); neck.rotation.x = 0.3; c.root.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), hullM); head.position.set(0, 1.5, L / 2 - 0.35); c.root.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.25, 6).rotateX(Math.PI / 2), lam('#ff8a1a')); beak.position.set(0, 1.48, L / 2 - 0.1); c.root.add(beak);
  } else {
    const motor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.6, 0.34), lam('#1a1a1e')); motor.position.set(0, 0.6, -L / 2 - 0.1); c.root.add(motor);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.1), lam('#3a3a40')); shaft.position.set(0, 0.05, -L / 2 - 0.1); c.root.add(shaft);
    if (style.name === 'BASS BOAT') { const ws = new THREE.Mesh(new THREE.BoxGeometry(W - 0.4, 0.35, 0.05), new THREE.MeshStandardMaterial({ color: '#1a2230', metalness: 0.9, roughness: 0.06, transparent: true, opacity: 0.7 })); ws.position.set(0, 0.75, 0.6); ws.rotation.x = -0.4; c.root.add(ws); }
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.5), lam('#f2f2f2')); seat.position.set(0, 0.68, -0.4); c.root.add(seat);
  const hl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), headM()); hl.position.set(0, 0.62, L / 2 - 0.1); c.root.add(hl); c.front.push(hl);
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.04), c.brake); tl.position.set(0, 0.62, -L / 2 + 0.05); c.root.add(tl);
  c.root.userData.seat = 0.75;
  return c;
}

// any ride, by its style
export function makeVehicle(style: CarStyle, seed?: number): CarModel {
  const r = makeRoster(style, seed); if (r) return r;
  if (isTwo(style.kind)) return makeTwo(style);
  if (style.kind === 'boat') return makeBoat(style);
  if (style.kind === 'truck' || style.kind === 'tow') return optimizeCar(makeWork(style));
  return optimizeCar(makeCar(style));
}

// a rider sitting on a two-wheeler in traffic (comes off when you borrow it)
// grown folks only on the motorcycles, scooters and Vespas (no kids, and nobody whose outfit says otherwise)
const RIDERS = ['bluesFan', 'tigersFan', 'jookin', 'cruiser', 'office', 'mechanic', 'utility', 'courier', 'producer', 'uncle', 'auntie', 'bealePlayer', 'tourist', 'artist', 'deacon', 'barber', 'nurse'];
export function addRider(model: CarModel, seed: number) {
  const r = makePerson(seed, { arch: RIDERS[((seed * 7919) >>> 0) % RIDERS.length], cap: ['#d43a3a', '#1a1a1e', '#f2f2f2', '#f5c542'][seed % 4] });
  r.root.position.set(0, (model.root.userData.seat ?? 0.8) - 0.92, -0.15);
  // a rigged rider sits with the hips about 0.35 m above their feet, a little behind where they stood
  if (r.skin) { setPose(r, 'sit'); r.root.position.y = (model.root.userData.seat ?? 0.8) - 0.33; r.root.position.z = 0.05; } else r.legL.rotation.x = r.legR.rotation.x = -1.2;
  r.armL.rotation.x = r.armR.rotation.x = -1.1;
  model.root.add(r.root); model.root.userData.rider = r.root; model.root.userData.riderRig = r;
  return r;
}
