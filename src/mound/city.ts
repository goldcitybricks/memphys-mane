// Living streets: the city's siren trucks. Every few minutes somebody calls one in: a backyard grill that got
// out of hand (the fire engine comes and hoses it down) or somebody wilting in the heat (the medics bring a cold
// can of water). Traffic pulls over for them. Get there first and you can help.
import * as THREE from 'three';
import type { StreetNav } from './nav';
import { BOUNDS, ROADS, SIDEWALK, type Road } from './layout';
import { animateWalk, makeCar, makePerson, optimizeCar, type CarModel, type Rig } from './models';
import { setPose } from './people';
import { makeEngine9Body, makeMedicOneBody } from './roster';
import { alongPath, giveWay, nearestRoad, route } from './heat';
import type { Colliders } from './collide';

export type CallKind = 'fire' | 'med';
const lam = (c: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, ...o });

// a light bar that flashes red and white (fire) or red and blue (medics)
function lightBar(kind: CallKind) {
  const bar = new THREE.Group(), lights: THREE.MeshBasicMaterial[] = [];
  bar.add(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.26), lam('#1a1a22')));
  for (const [sx, c] of [[-0.34, '#ff2a2a'], [0.34, kind === 'fire' ? '#ffffff' : '#2a6aff']] as const) {
    const m = new THREE.MeshBasicMaterial({ color: c, toneMapped: false }); m.userData.c = c;
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.22), m); l.position.set(sx, 0.09, 0); bar.add(l); lights.push(m);
  }
  return { bar, lights };
}
export interface Rig3 { model: CarModel; lights: THREE.MeshBasicMaterial[]; nozzle: THREE.Object3D | null }
// the fire engine: a long red box truck with a ladder on top and a water cannon you can aim (Engine 9)
export function makeEngine(): Rig3 {
  const model = makeEngine9Body();
  const H = 2.5;
    const ladder = new THREE.Group();
  for (const sx of [-0.35, 0.35]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, model.length * 0.8), lam('#d8d8e0', { metalness: 0.8, roughness: 0.3 })); rail.position.x = sx; ladder.add(rail); }
  for (let i = 0; i < 9; i++) { const rung = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.04), lam('#d8d8e0', { metalness: 0.8 })); rung.position.z = -model.length * 0.38 + i * model.length * 0.095; ladder.add(rung); }
  ladder.position.set(0, H + 0.12, -1.3); ladder.scale.z = 0.75; model.root.add(ladder);
  const { bar, lights } = lightBar('fire'); bar.position.set(0, 2.6, model.length / 2 - 0.6); model.root.add(bar);
  const turret = new THREE.Group();
  turret.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.24, 12), lam('#c8c8d0', { metalness: 0.7 })));
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.8, 8), lam('#e0c050', { metalness: 0.8, roughness: 0.3 }));
  nozzle.rotation.x = Math.PI / 2 - 0.15; nozzle.position.set(0, 0.1, 0.35); turret.add(nozzle);
  turret.position.set(0, H + 0.2, 0.75); model.root.add(turret);
  model.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  model.top = 22; model.accel = 7;
  return { model, lights, nozzle: turret };
}
// Medic One: a white box ambulance with a red stripe, MEDIC ONE on the sides and a red cross on the back doors
export function makeMedics(): Rig3 {
  const model = makeMedicOneBody();
  const band = new THREE.Mesh(new THREE.BoxGeometry(model.width + 0.03, 0.2, model.length * 0.85), lam('#d42a2a')); band.position.y = 0.85; model.root.add(band);
  for (const [w, h] of [[0.5, 0.16], [0.16, 0.5]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), lam('#d42a2a')); c.position.set(0, 1.35, -model.length / 2 - 0.02); model.root.add(c); }
  const { bar, lights } = lightBar('med'); bar.position.set(0, 2.16, model.length / 2 - 1.2); model.root.add(bar);
  model.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  return { model, lights, nozzle: null };
}
export function flash(lights: THREE.MeshBasicMaterial[], on: boolean, t: number) {
  const ph = Math.floor(t / 160) % 2;
  // (a light with no lit color of its own flashes red on the left, blue on the right, so a bar can never go dark with the sirens on)
  lights.forEach((m, i) => m.color.set(on && i === ph ? (m.userData.c as string | undefined) ?? (i ? '#2a6aff' : '#ff2a2a') : '#2a1a1e'));
}

interface Truck extends Rig3 { kind: CallKind; x: number; z: number; yaw: number; v: number; path: { x: number; z: number }[]; pathAt: number; parked: boolean; leaving: boolean; crew: Rig; crewOut: number }
export interface Call {
  kind: CallKind; x: number; z: number; curb: { x: number; z: number }; site: THREE.Group; puffs: THREE.Sprite[]; patient: Rig | null;
  truck: Truck | null; state: 'waiting' | 'working' | 'done'; work: number; helped: boolean; born: number; fire: number;
  // a revive call: somebody knocked out cold in the street (main.ts); the medic does chest compressions and they come to
  revive?: (by: 'you' | 'crew') => void; gone?: () => boolean;
}
export interface ServiceHooks {
  say: (who: string, line: string, x: number, y: number, z: number, ms?: number) => void;
  spray: (x: number, y: number, z: number, dx: number, dy: number, dz: number) => void;
  // the patient's back on their feet: hand them to the crowd
  release: (rig: Rig, x: number, z: number) => void;
  reward: (kind: CallKind, by: 'you' | 'crew') => void;
}

const PATIENT = ['WHEW... IT\'S HOT OUT HERE.', 'SOMEBODY GOT A COLD ONE?', 'I SHOULD\'VE BROUGHT WATER.'];
const MEDIC = ['DRINK THIS, BABY. SLOW.', 'STAY IN THE SHADE TODAY.', 'HYDRATE OR DIE-DRATE. THAT\'S THE RULE.'];
const REVIVE = ['STAY WITH ME! ONE, TWO, THREE...', 'COME ON, COME ON... BREATHE!', 'WE GOT A PULSE! GET THEM SOME WATER!'];
const FIREMAN = ['WHO\'S GRILLING THIS HOT?', 'TOO MUCH LIGHTER FLUID, CHIEF.', 'RIBS ARE FINE. YARD\'S A LITTLE CRISPY.'];

export class Services {
  nav: StreetNav | null = null; // the real map's streets, when on it
  calls: Call[] = [];
  trucks: Truck[] = [];
  nextAt = performance.now() + 60000;
  private puffTex: THREE.Texture;
  constructor(private scene: THREE.Scene, private C: Colliders, private hooks: ServiceHooks, puffTex: THREE.Texture) { this.puffTex = puffTex; }

  // what's flashing: for the traffic to pull over, and the siren
  get sirens() { return this.trucks.filter((t) => !t.parked).map((t) => ({ x: t.x, z: t.z, yaw: t.yaw })); }

  // a place for a call: a yard or a sidewalk next to a street, 80 to 220 m from you
  private spot(px: number, pz: number, kind: CallKind) {
    if (this.nav) {
      for (let k = 0; k < 10; k++) {
        const s = this.nav.curbSpot(px, pz, 80, 220, kind === 'fire' ? 2.6 + 4 + Math.random() * 3 : 1.3);
        if (s && this.C.free(s.x - 1.6, s.z - 1.6, s.x + 1.6, s.z + 1.6)) return s;
      }
      return null;
    }
    for (let k = 0; k < 80; k++) {
      const r = ROADS[Math.floor(Math.random() * ROADS.length)];
      const t = r.a + 30 + Math.random() * (r.b - r.a - 60), side = Math.random() < 0.5 ? 1 : -1;
      const off = r.w / 2 + (kind === 'fire' ? SIDEWALK + 4 + Math.random() * 3 : SIDEWALK * 0.5);
      const x = r.axis === 'x' ? t : r.c + side * off, z = r.axis === 'x' ? r.c + side * off : t;
      const d = Math.hypot(x - px, z - pz);
      if (d < 80 || d > 220 || x < BOUNDS.x0 + 10 || x > BOUNDS.x1 - 10 || z < BOUNDS.z0 + 10 || z > BOUNDS.z1 - 10) continue;
      if (!this.C.free(x - 1.6, z - 1.6, x + 1.6, z + 1.6)) continue;
      const co = r.w / 2 - 1.4;
      const curb = r.axis === 'x' ? { x: t, z: r.c + side * co } : { x: r.c + side * co, z: t };
      return { x, z, curb };
    }
    return null;
  }

  start(kind: CallKind, px: number, pz: number) {
    const s = this.spot(px, pz, kind); if (!s) return null;
    const site = new THREE.Group(); site.position.set(s.x, 0, s.z); this.scene.add(site);
    let patient: Rig | null = null;
    const puffs: THREE.Sprite[] = [];
    if (kind === 'fire') {
      // a kettle grill with flames licking out and black smoke
      const black = lam('#1a1a1e', { metalness: 0.4 });
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), black); bowl.position.y = 0.85; site.add(bowl);
      for (let i = 0; i < 3; i++) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85), black); const a = (i / 3) * Math.PI * 2; leg.position.set(Math.cos(a) * 0.28, 0.42, Math.sin(a) * 0.28); leg.rotation.set(Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2); site.add(leg); }
      const flameM = new THREE.MeshBasicMaterial({ color: '#ff8a1a', transparent: true, opacity: 0.85, toneMapped: false });
      for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.6, 6), flameM); f.position.set((Math.random() - 0.5) * 0.35, 1.15, (Math.random() - 0.5) * 0.35); f.userData.flame = true; site.add(f); }
      const mat = new THREE.SpriteMaterial({ map: this.puffTex, color: '#3a3430', transparent: true, opacity: 0.6, depthWrite: false });
      for (let i = 0; i < 10; i++) { const p = new THREE.Sprite(mat.clone()); p.userData.t = i / 10; site.add(p); puffs.push(p); }
    } else {
      // somebody sitting on the curb fanning themself
      patient = makePerson(Math.floor(Math.random() * 9999));
      setPose(patient, 'sit');
      site.add(patient.root);
      if (this.nav) patient.root.rotation.y = Math.atan2(s.curb.x - s.x, s.curb.z - s.z); // facing the street
      else {
        const r = nearestRoad(s.x, s.z).road;
        patient.root.rotation.y = r.axis === 'x' ? (s.z < r.c ? 0 : Math.PI) : s.x < r.c ? Math.PI / 2 : -Math.PI / 2;
      }
    }
    const call: Call = { kind, x: s.x, z: s.z, curb: s.curb, site, puffs, patient, truck: null, state: 'waiting', work: 0, helped: false, born: performance.now(), fire: 1 };
    this.calls.push(call);
    if (kind === 'med') this.hooks.say('', PATIENT[Math.floor(Math.random() * PATIENT.length)], s.x, 1.9, s.z, 3000);
    // the truck rolls out from far off, along the streets
    call.truck = this.dispatch(kind, px, pz, s.curb);
    return call;
  }

  // somebody's down in the street: Medic One comes with the sirens on, a medic runs over and works on them till they
  // come to (x, z: the body; curb: where the truck can stop). gone: the call's off (they got up some other way)
  startRevive(px: number, pz: number, x: number, z: number, curb: { x: number; z: number }, revive: (by: 'you' | 'crew') => void, gone: () => boolean) {
    const site = new THREE.Group(); site.position.set(x, 0, z); this.scene.add(site);
    const call: Call = { kind: 'med', x, z, curb, site, puffs: [], patient: null, truck: null, state: 'waiting', work: 0, helped: false, born: performance.now(), fire: 1, revive, gone };
    this.calls.push(call);
    call.truck = this.dispatch('med', px, pz, curb);
    return call;
  }
  get revives() { return this.calls.filter((c) => c.revive && c.state !== 'done').length; }
  private dispatch(kind: CallKind, px: number, pz: number, to: { x: number; z: number }) {
    const rig = kind === 'fire' ? makeEngine() : makeMedics();
    // start at the end of a street, the far side from you
    let best = { x: 0, z: 0 }, bd = -1;
    const far = this.nav?.navSpawn(to.x, to.z, 160, 280, { x: px, z: pz, r: 150 });
    if (far) { best = far; bd = 1; }
    else for (const r of ROADS) for (const t of [r.a + 8, r.b - 8]) {
      const x = r.axis === 'x' ? t : r.c, z = r.axis === 'x' ? r.c : t;
      const d = Math.min(Math.hypot(x - px, z - pz), 330) - Math.hypot(x - to.x, z - to.z) * 0.6;
      if (Math.hypot(x - px, z - pz) > 140 && d > bd) { bd = d; best = { x, z }; }
    }
    const crew = makePerson(Math.floor(Math.random() * 9999), { look: kind === 'fire' ? 'worker' : 'doctor', top: kind === 'fire' ? '#3a3020' : '#f2f2f4', pants: kind === 'fire' ? '#3a3020' : '#22365c', cap: kind === 'fire' ? '#c8202a' : '#d42a2a' });
    crew.root.visible = false; this.scene.add(crew.root);
    rig.model.root.position.set(best.x, 0, best.z); rig.model.root.userData.tilt = [rig.model.length, rig.model.width]; this.scene.add(rig.model.root);
    const tr: Truck = { ...rig, kind, x: best.x, z: best.z, yaw: Math.atan2(to.x - best.x, to.z - best.z), v: 0, path: [], pathAt: 0, parked: false, leaving: false, crew, crewOut: 0 };
    this.trucks.push(tr);
    return tr;
  }

  // water hit something: the grill (put it out) or nobody
  wet(x: number, z: number, y: number) {
    for (const c of this.calls) {
      if (c.kind !== 'fire' || c.state === 'done' || y > 2.2 || Math.hypot(c.x - x, c.z - z) > 1.3) continue;
      c.fire -= 0.06;
      if (c.fire <= 0) { c.helped = !c.truck?.parked; this.finish(c, c.helped ? 'you' : 'crew'); }
      return true;
    }
    return false;
  }
  // a cold can for the patient, from you
  near(x: number, z: number) { return this.calls.find((c) => c.kind === 'med' && c.state !== 'done' && Math.hypot(c.x - x, c.z - z) < 2.4) ?? null; }
  help(c: Call) { this.hooks.say('', c.revive ? 'WHAT... WHERE AM I? OH, THAT\'S COLD!' : 'OH, BLESS YOU. THAT\'S COLD!', c.x, 1.9, c.z, 2200); this.finish(c, 'you'); }

  private finish(c: Call, by: 'you' | 'crew') {
    if (c.state === 'done') return;
    c.state = 'done';
    for (const o of c.site.children) if (o.userData.flame) o.visible = false;
    if (c.patient) {
      const p = c.patient; c.site.remove(p.root);
      setPose(p, 'walk');
      this.hooks.release(p, c.x, c.z);
      c.patient = null;
    }
    if (c.revive) c.revive(by); else this.hooks.reward(c.kind, by);
    if (c.truck) { const t = c.truck; window.setTimeout(() => { t.leaving = true; t.parked = false; t.crew.root.visible = false; t.path = []; }, by === 'you' && !t.parked ? 0 : 3500); }
  }

  update(dt: number, px: number, pz: number, obstacles: { x: number; z: number }[], now: number, quiet: boolean) {
    if (!quiet && now > this.nextAt && this.calls.length < 2) {
      this.nextAt = now + 110000 + Math.random() * 90000;
      this.start(Math.random() < 0.5 ? 'fire' : 'med', px, pz);
    }
    for (const c of this.calls) {
      if (c.gone && c.state !== 'done' && c.gone()) { c.revive = undefined; c.state = 'done'; if (c.truck) { const t = c.truck; t.leaving = true; t.parked = false; t.crew.root.visible = false; t.path = []; } continue; }
      const t = (now - c.born) / 1000;
      if (c.kind === 'fire') {
        for (const o of c.site.children) if (o.userData.flame) { o.scale.y = 0.7 + Math.sin(now / 70 + o.id) * 0.3; o.scale.setScalar(Math.max(0.05, c.fire)); }
        for (const p of c.puffs) {
          p.userData.t = (p.userData.t + dt * 0.22) % 1;
          const u = p.userData.t;
          p.position.set(Math.sin(u * 7 + p.id) * 0.6 * u, 1.3 + u * 7, Math.cos(u * 5 + p.id) * 0.6 * u);
          p.scale.setScalar(0.6 + u * 2.8);
          (p.material as THREE.SpriteMaterial).opacity = (c.state === 'done' ? 0.25 : 0.6) * (1 - u) * Math.max(0.15, c.fire);
          (p.material as THREE.SpriteMaterial).color.set(c.state === 'done' ? '#d8d8dc' : '#3a3430');
        }
      } else if (c.patient && c.state !== 'done') {
        c.patient.armR.rotation.x = -2 + Math.sin(t * 9) * 0.4; // fanning
      }
    }
    // clean up calls that are over and out of sight
    this.calls = this.calls.filter((c) => {
      const gone = c.state === 'done' && (!c.truck || !this.trucks.includes(c.truck)) && Math.hypot(c.x - px, c.z - pz) > 60;
      if (gone) this.scene.remove(c.site);
      return !gone;
    });
    for (const tr of this.trucks) this.drive(tr, dt, obstacles, now);
    this.trucks = this.trucks.filter((tr) => {
      const gone = tr.leaving && Math.hypot(tr.x - px, tr.z - pz) > 170;
      if (gone) { this.scene.remove(tr.model.root); this.scene.remove(tr.crew.root); }
      return !gone;
    });
  }

  private drive(tr: Truck, dt: number, obstacles: { x: number; z: number }[], now: number) {
    const call = this.calls.find((c) => c.truck === tr);
    flash(tr.lights, !tr.leaving || !!call && call.state !== 'done', now);
    if (tr.parked) { this.work(tr, call!, dt, now); return; }
    let tx: number, tz: number;
    if (tr.leaving || !call) { tx = tr.x + Math.sin(tr.yaw) * 200; tz = tr.z + Math.cos(tr.yaw) * 200; tx = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, tx)); tz = Math.max(BOUNDS.z0, Math.min(BOUNDS.z1, tz)); }
    else { tx = call.curb.x; tz = call.curb.z; }
    const goal = { x: tx, z: tz };
    if (now > tr.pathAt || !tr.path.length) {
      const first = tr.pathAt === 0;
      tr.pathAt = now + 1000;
      // re-planned from the way it's already rolling, so it doesn't turn around for a route that's a hair shorter
      tr.path = this.nav ? this.nav.path(tr.x, tr.z, goal.x, goal.z, tr.v > 2 ? tr.yaw : undefined) : route(nearestRoad(tr.x, tr.z).road, tr.x, tr.z, nearestRoad(goal.x, goal.z).road as Road, goal.x, goal.z);
      tr.path.push(goal);
      // pulling out: point down the street (only the first time: snapping round on every plan while it waited in
      // traffic flicked the truck about)
      if (this.nav && first && tr.path[0]) tr.yaw = Math.atan2(tr.path[0].x - tr.x, tr.path[0].z - tr.z);
    }
    const dist = Math.hypot(goal.x - tr.x, goal.z - tr.z);
    if (call && !tr.leaving && dist < 6) { tr.parked = true; tr.v = 0; tr.crewOut = 0; return; }
    // follow the line of the street a little way ahead (further the faster), the same as the police units, instead
    // of aiming at each corner point in turn: the nose swung across as each one came up
    const nx = alongPath(tr.path, tr.x, tr.z, 8 + tr.v * 0.5) ?? goal;
    let diff = Math.atan2(nx.x - tr.x, nx.z - tr.z) - tr.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
    const sharp = Math.abs(diff);
    // slow for a turn by how sharp it is, smoothly (in steps it surged: brake, speed up, brake)
    const target = Math.min(tr.model.top * 0.75, (tr.leaving ? 30 : dist) * 0.9) * (1 - Math.min(0.7, Math.max(0, (sharp - 0.4) / 1.1) * 0.7));
    tr.v += Math.sign(target - tr.v) * Math.min(Math.abs(target - tr.v), (target > tr.v ? 6 : 14) * dt);
    // the wheel turns at a rate, and eases off as it lines up instead of snapping across the line
    const rate = 1.8 * Math.min(1, 0.35 + tr.v / 8);
    tr.yaw += Math.max(-rate * dt, Math.min(rate * dt, diff * Math.min(1, dt * 6)));
    tr.x += Math.sin(tr.yaw) * tr.v * dt; tr.z += Math.cos(tr.yaw) * tr.v * dt;
    const fx = Math.sin(tr.yaw), fz = Math.cos(tr.yaw), half = tr.model.length / 2 - 1;
    // on the real map the route runs down the middle of the real streets, so the truck just follows it
    if (!this.nav) for (const s of [half, -half]) {
      const p = { x: tr.x + fx * s, z: tr.z + fz * s };
      const r = this.C.resolve(p, 1.1);
      if (r.hit) { tr.x += p.x - (tr.x + fx * s); tr.z += p.z - (tr.z + fz * s); tr.v *= 0.8; }
    }
    // the cars around it: braked for in its lane, eased away from when touching (a full shove out of a 3.4 m circle
    // every frame threw it sideways at each car it passed)
    if (giveWay(tr, tr.model.length, tr.model.width, obstacles, dt) === 'touch') tr.v *= Math.exp(-dt * 4);
    tr.x = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, tr.x)); tr.z = Math.max(BOUNDS.z0, Math.min(BOUNDS.z1, tr.z));
    tr.model.root.position.set(tr.x, 0, tr.z); tr.model.root.rotation.y = tr.yaw;
    for (const w of tr.model.wheels) w.rotation.x += tr.v * dt / 0.38;
  }

  // parked at the call: a crew member hops out and takes care of it
  private work(tr: Truck, c: Call, dt: number, now: number) {
    const cr = tr.crew;
    if (!cr.root.visible) {
      cr.root.visible = true; cr.root.position.set(tr.x + Math.cos(tr.yaw) * 1.6, 0, tr.z - Math.sin(tr.yaw) * 1.6);
      if (c.state === 'done') return;
      c.state = 'working';
    }
    const p = cr.root.position, dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz);
    const reach = c.kind === 'fire' ? 4.5 : c.revive ? 0.75 : 1.1;
    if (d > reach) {
      p.x += (dx / d) * 2.6 * dt; p.z += (dz / d) * 2.6 * dt; cr.root.rotation.y = Math.atan2(dx, dz);
      tr.crewOut += dt; animateWalk(cr, tr.crewOut * 9, 1, 0.04);
      return;
    }
    cr.root.rotation.y = Math.atan2(dx, dz);
    if (c.state === 'done') return;
    c.work += dt;
    if (c.kind === 'fire') {
      cr.armL.rotation.x = cr.armR.rotation.x = -1.4;
      if (Math.random() < 0.7) this.hooks.spray(p.x + (dx / d) * 0.5, 1.3, p.z + (dz / d) * 0.5, dx / d, 0.12, dz / d);
      c.fire = Math.max(0.01, 1 - c.work / 5);
      if (c.work > 1 && c.work - dt <= 1) this.hooks.say('FIREFIGHTER', FIREMAN[Math.floor(Math.random() * FIREMAN.length)], p.x, 2.4, p.z, 2600);
      if (c.work > 5) this.finish(c, 'crew');
    } else if (c.revive) {
      // on their knees beside them: chest compressions, both hands, a steady beat
      const beat = Math.abs(Math.sin(c.work * Math.PI * 1.8));
      cr.body.position.y = -0.45; cr.body.rotation.x = 0.55 + beat * 0.12;
      cr.legL.rotation.x = cr.legR.rotation.x = -1.4; cr.armL.rotation.x = cr.armR.rotation.x = -1.1 - beat * 0.25;
      if (c.work - dt <= 0.1 && c.work > 0.1) this.hooks.say('MEDIC', REVIVE[Math.floor(Math.random() * REVIVE.length)], p.x, 2.0, p.z, 2600);
      if (c.work > 4.5) { cr.body.position.y = 0; cr.body.rotation.x = 0; cr.legL.rotation.x = cr.legR.rotation.x = 0; this.finish(c, 'crew'); }
    } else {
      cr.armR.rotation.x = -1.2;
      if (c.work - dt <= 0.1 && c.work > 0.1) this.hooks.say('MEDIC', MEDIC[Math.floor(Math.random() * MEDIC.length)], p.x, 2.4, p.z, 2600);
      if (c.work > 3) this.finish(c, 'crew');
    }
    void now;
  }
}
