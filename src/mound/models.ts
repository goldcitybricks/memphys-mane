// Low-poly characters and cars, built from primitives. Everything faces +z.
import * as THREE from 'three';
import { maneTex, memphysCanTex, signTex } from './textures';

const lam = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(o);
const shade = <T extends THREE.Object3D>(o: T) => { o.traverse((c) => { if ((c as THREE.Mesh).isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };

export interface Rig { root: THREE.Group; body: THREE.Group; armL: THREE.Object3D; armR: THREE.Object3D; legL: THREE.Object3D; legR: THREE.Object3D; glow?: THREE.Mesh }

// MEMPHYS Mane: a cream can with a gold grill, rubber-hose arms, white gloves, gold kicks. About 1.3 m tall.
export function makeMane(): Rig {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.86, 16), [lam({ map: maneTex() }), lam({ color: '#d8d2bc' }), lam({ color: '#c9c2a8' })]);
  can.position.y = 0.78; can.rotation.y = -Math.PI / 2; // puts the face (u = 0.25) toward +z
  body.add(can);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 4, 16), lam({ color: '#d8d2bc' }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 1.21; body.add(rim);
  const tab = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.2), lam({ color: '#9a927a' }));
  tab.position.set(0, 1.22, -0.05); body.add(tab);
  const hose = lam({ color: '#1a1020' }), glove = lam({ color: '#f4f4f8' }), gold = lam({ color: '#f5c542' });
  const limb = (len: number, r: number, end: THREE.Mesh, m = hose) => {
    const g = new THREE.Group();
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 5), m); seg.position.y = -len / 2; g.add(seg);
    end.position.y = -len; g.add(end);
    return g;
  };
  const armL = limb(0.42, 0.035, new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), glove));
  const armR = limb(0.42, 0.035, new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), glove));
  armL.position.set(0.36, 0.95, 0); armR.position.set(-0.36, 0.95, 0);
  body.add(armL, armR);
  const shoe = () => { const s = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.34), gold); s.position.z = 0.06; return s; };
  const legL = limb(0.3, 0.035, shoe()), legR = limb(0.3, 0.035, shoe());
  legL.position.set(0.14, 0.36, 0); legR.position.set(-0.14, 0.36, 0);
  body.add(legL, legR);
  // Mane Mode glow
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), new THREE.MeshBasicMaterial({ color: '#f5c542', transparent: true, opacity: 0.25, depthWrite: false }));
  glow.position.y = 0.8; glow.visible = false; root.add(glow);
  shade(body);
  return { root, body, armL, armR, legL, legR, glow };
}

// people on the sidewalks: legs, a hoodie or tee, a head, maybe a cap
export function makePerson(seed: number, opts: { skin?: string; top?: string; apron?: boolean; cap?: string | null; scale?: number } = {}): Rig {
  const r = (n: number) => { seed = (seed * 9301 + 49297) % 233280; return Math.floor((seed / 233280) * n); };
  const skin = opts.skin ?? ['#6b4226', '#8d5a35', '#3e2516', '#a86a40', '#5a3820', '#c89070'][r(6)];
  const top = opts.top ?? ['#8e2430', '#5d6270', '#3e5b3a', '#2a5bb8', '#f5c542', '#e8e8ee', '#4a2f6b', '#e07030', '#1a1020'][r(9)];
  const pants = ['#2f4a7a', '#1a1a22', '#6a6a72', '#c49a6c', '#22365c'][r(5)];
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const legM = lam({ color: pants }), topM = lam({ color: top }), skinM = lam({ color: skin }), shoeM = lam({ color: ['#e8e8ee', '#1a1a22', '#d43a3a'][r(3)] });
  const leg = () => { const g = new THREE.Group(); const l = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.85, 0.22), legM); l.position.y = -0.42; g.add(l); const s = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.32), shoeM); s.position.set(0, -0.86, 0.05); g.add(s); return g; };
  const legL = leg(), legR = leg(); legL.position.set(0.12, 0.92, 0); legR.position.set(-0.12, 0.92, 0);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.66, 0.3), topM); torso.position.y = 1.24;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.3), skinM); head.position.y = 1.76;
  body.add(legL, legR, torso, head);
  if (opts.apron) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.8, 0.04), lam({ color: '#e9e4d8' })); a.position.set(0, 1.08, 0.17); body.add(a); }
  const capC = opts.cap === undefined ? (r(3) === 0 ? ['#d43a3a', '#1a1020', '#2a5bb8', '#f5c542'][r(4)] : null) : opts.cap;
  if (capC) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.1, 0.42), lam({ color: capC })); c.position.set(0, 1.95, 0.05); body.add(c); }
  else { const hair = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.32), lam({ color: '#1a1010' })); hair.position.y = 1.95; body.add(hair); }
  const arm = () => { const g = new THREE.Group(); const a = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.6, 0.16), topM); a.position.y = -0.3; g.add(a); const h = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), skinM); h.position.y = -0.66; g.add(h); return g; };
  const armL = arm(), armR = arm(); armL.position.set(0.34, 1.54, 0); armR.position.set(-0.34, 1.54, 0);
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
  const s = Math.sin(phase) * amount;
  r.legL.rotation.x = s * 0.8; r.legR.rotation.x = -s * 0.8;
  r.armL.rotation.x = -s * 0.7; r.armR.rotation.x = s * 0.7;
  r.body.position.y = Math.abs(Math.cos(phase)) * bob * amount;
}

// ---- cars

export interface CarStyle { body: string; roof?: string; kind: 'sedan' | 'coupe' | 'aether' | 'van' | 'boxy'; lights?: boolean }

export interface CarModel { root: THREE.Group; wheels: THREE.Object3D[]; front: THREE.Object3D[]; brake: THREE.MeshBasicMaterial; length: number; width: number }

export function makeCar(style: CarStyle): CarModel {
  const root = new THREE.Group();
  const paint = lam({ color: style.body });
  const glass = new THREE.MeshPhongMaterial({ color: '#2e4060', specular: '#8090b0', shininess: 60 });
  const chrome = lam({ color: '#d8d8e0' });
  const dims = style.kind === 'van' ? { L: 5.2, W: 2.1, H: 0.9, cab: 3.6, ch: 1.1, cz: -0.4 }
    : style.kind === 'boxy' ? { L: 5.4, W: 2.0, H: 0.75, cab: 2.5, ch: 0.62, cz: -0.25 }
    : style.kind === 'coupe' ? { L: 4.6, W: 1.85, H: 0.7, cab: 2.0, ch: 0.55, cz: -0.3 }
    : style.kind === 'aether' ? { L: 4.5, W: 1.9, H: 0.75, cab: 2.6, ch: 0.62, cz: -0.1 }
    : { L: 4.7, W: 1.85, H: 0.72, cab: 2.4, ch: 0.6, cz: -0.2 };
  const lower = new THREE.Mesh(new THREE.BoxGeometry(dims.W, dims.H, dims.L), paint); lower.position.y = 0.38 + dims.H / 2; root.add(lower);
  // cabin: dark glass box with a painted roof slab
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(dims.W - 0.16, dims.ch, dims.cab), glass); cabin.position.set(0, 0.38 + dims.H + dims.ch / 2, dims.cz); root.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(dims.W - 0.1, 0.08, dims.cab - 0.1), lam({ color: style.roof ?? style.body })); roof.position.set(0, 0.38 + dims.H + dims.ch + 0.04, dims.cz); root.add(roof);
  // pillars so the cabin reads as a car, not a box
  for (const sx of [-1, 1]) for (const sz of [-1, 0, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, dims.ch, 0.1), paint);
    p.position.set(sx * (dims.W / 2 - 0.1), 0.38 + dims.H + dims.ch / 2, dims.cz + sz * (dims.cab / 2 - 0.05)); root.add(p);
  }
  for (const sz of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(dims.W + 0.06, 0.18, 0.14), chrome); b.position.set(0, 0.42, sz * (dims.L / 2 + 0.04)); root.add(b); }
  const head = new THREE.MeshBasicMaterial({ color: '#fff6d0' });
  const brake = new THREE.MeshBasicMaterial({ color: '#8a1010' });
  const front: THREE.Object3D[] = [];
  for (const sx of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.05), head); h.position.set(sx * (dims.W / 2 - 0.32), 0.38 + dims.H * 0.6, dims.L / 2 + 0.01); root.add(h); front.push(h);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.05), brake); t.position.set(sx * (dims.W / 2 - 0.32), 0.38 + dims.H * 0.6, -dims.L / 2 - 0.01); root.add(t);
  }
  if (style.kind === 'aether') {
    // AetherCorp's self-driving car: white, a blue light bar, a spinning sensor
    const bar = new THREE.Mesh(new THREE.BoxGeometry(dims.W - 0.2, 0.05, 0.08), new THREE.MeshBasicMaterial({ color: '#5ce1ff' })); bar.position.set(0, 0.38 + dims.H * 0.7, dims.L / 2 + 0.03); root.add(bar);
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.22, 8), lam({ color: '#2a2a3a' })); dome.position.set(0, 0.38 + dims.H + dims.ch + 0.18, dims.cz); root.add(dome);
  }
  const wheels: THREE.Object3D[] = [];
  const tireG = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 10); tireG.rotateZ(Math.PI / 2);
  const capG = new THREE.CylinderGeometry(0.2, 0.2, 0.3, 8); capG.rotateZ(Math.PI / 2);
  const tire = lam({ color: '#1a1a1e' });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = new THREE.Group();
    w.add(new THREE.Mesh(tireG, tire), new THREE.Mesh(capG, chrome));
    w.position.set(sx * (dims.W / 2 - 0.12), 0.38, sz * (dims.L / 2 - 0.85));
    root.add(w); wheels.push(w);
  }
  shade(root);
  return { root, wheels, front, brake, length: dims.L, width: dims.W };
}

// Big Blue: Uncle T's long blue box sedan, chrome bumpers, whitewalls, a MEMPHYS can on the dash
export function makeBigBlue(): CarModel {
  const c = makeCar({ body: '#2a5bb8', roof: '#1c3f84', kind: 'boxy' });
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.06, 5.0), lam({ color: '#f5c542' }));
  stripe.position.y = 0.95; c.root.add(stripe);
  for (const w of c.wheels) { const ww = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.3, 10).rotateZ(Math.PI / 2), lam({ color: '#f4f4f0' })); w.add(ww); }
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 8), lam({ map: memphysCanTex() })); can.position.set(0.5, 1.2, 0.95); c.root.add(can);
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

export function makeGoldCan() {
  const g = new THREE.Group();
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.8, 14), [lam({ map: memphysCanTex(true), emissive: '#6a4a00' }), lam({ color: '#fff1a8', emissive: '#6a5a20' }), lam({ color: '#fff1a8' })]);
  can.position.y = 1.1; can.castShadow = true; g.add(can);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff1a8', transparent: true, opacity: 0.25, depthWrite: false }));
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
