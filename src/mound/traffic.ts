// Neighborhood traffic and people on the sidewalks. Cars drive the right-hand lane and turn at corners; people
// stroll and hop out of the way (nobody gets hurt in this town).
import * as THREE from 'three';
import { ROADS, SIDEWALK, crossings, signalAt, type Road } from './layout';
import { animateWalk, makePerson, type CarModel, type CarStyle, type Rig } from './models';
import { setPose } from './people';
import { canReact, clearReaction, poseReaction, startFling, startReaction, type Reaction } from './reactions';
import { addRider, isTwo, makeVehicle } from './vehicles';
import { rng } from './textures';
import { pickSpec, styleOf } from './roster';
import { zoneAt } from './layout';

export interface Car {
  model: CarModel;
  road: Road; dir: 1 | -1; t: number; lane: number;
  speed: number; max: number;
  x: number; z: number; yaw: number; // shown position (smoothed)
  bump: number; // seconds left of a bump wobble
  honkAt: number;
  aether: boolean;
  hold: number; // seconds left stopped (a fender bender)
  pull: number; // seconds left pulled over for a siren
  spill?: number; // a two-wheeler whose rider got soaked off: seconds left lying in the road
  kick?: { vx: number; vz: number; w: number; t: number }; // knocked by Mane's ride: sliding and spinning off its lane
  rejoin?: number; // after a knock: easing back into the lane, slowly
}
// a knocked car slides and spins on its own for a beat (true while it's off its lane); then it eases back in
export function kickStep(c: Car, dt: number, solid?: (p: { x: number; z: number }) => { nx: number; nz: number } | null): boolean {
  const k = c.kick; if (!k) return false;
  c.x += k.vx * dt; c.z += k.vz * dt; c.yaw -= k.w * dt;
  if (solid) { const p = { x: c.x, z: c.z }, n = solid(p); if (n) { c.x = p.x; c.z = p.z; const vn = k.vx * n.nx + k.vz * n.nz; if (vn < 0) { k.vx -= 1.3 * vn * n.nx; k.vz -= 1.3 * vn * n.nz; } } }
  const f = Math.exp(-dt * 2.6); k.vx *= f; k.vz *= f; k.w *= Math.exp(-dt * 3);
  k.t -= dt; c.speed = 0;
  if (k.t <= 0 && c.hold <= 0.3) { c.kick = undefined; c.rejoin = 1; }
  return true;
}

export type PedKind = 'resident' | 'skater' | 'fan';
export interface Ped { rx?: Reaction; kind: PedKind; rig: Rig; road: Road; side: 1 | -1; t: number; dir: 1 | -1; speed: number; x: number; z: number; yaw: number; hop: number; hopX: number; hopZ: number; phase: number; say: number; wet: number; flee: number; down: number; knX: number; knZ: number; pace?: number; jost?: number; jx?: number; jz?: number; jolt?: number }

const R = rng(240);
// ---- feel: people have weight too. They turn at a walking pace instead of snapping round a corner, ease up to a
// run when they flee (and ease back down), and a shoulder check or a dive out of the road leaves them staggering
const JOST = 0.55;
export function turnTo(p: Ped, yaw: number, dt: number, rate = 7) {
  let d = yaw - p.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
  p.yaw += d * Math.min(1, dt * rate);
}
export function paceTo(p: Ped, want: number, dt: number) {
  const c = p.pace ?? want;
  p.pace = c + (want - c) * Math.min(1, dt * (want > c ? 2.6 : 4.5));
  return p.pace;
}
// bumped from (fromX, fromZ), k how hard: false if they're busy already (down, hopping, soaked, still staggering)
export function jostle(p: Ped, fromX: number, fromZ: number, k: number) {
  if ((p.jost ?? 0) > 0 || p.down > 0 || p.hop > 0 || p.wet > 0) return false;
  const dx = p.x - fromX, dz = p.z - fromZ, d = Math.hypot(dx, dz) || 1;
  p.jost = JOST; p.jx = (dx / d) * k; p.jz = (dz / d) * k;
  return true;
}
// one frame of a stagger: a step or two the way they were pushed, the body tipping with it and swinging back
export function jostleStep(p: Ped, dt: number) {
  const j = p.jost ?? 0; if (j <= 0) return;
  p.jost = Math.max(0, j - dt);
  const u = 1 - p.jost / JOST, jx = p.jx ?? 0, jz = p.jz ?? 0;
  p.x += jx * dt * (1 - u) * 2.2; p.z += jz * dt * (1 - u) * 2.2;
  const k = Math.hypot(jx, jz) || 1, cy = Math.cos(p.yaw), sy = Math.sin(p.yaw);
  const lx = (jx * cy - jz * sy) / k, lz = (jx * sy + jz * cy) / k; // the push in their own frame: right, forward
  const e = Math.sin(u * Math.PI) * Math.min(1, k / 1.5) * (1 - u * 0.4);
  p.rig.body.rotation.z = -lx * 0.32 * e; p.rig.body.rotation.x = lz * 0.26 * e;
  if (p.jost <= 0) { p.rig.body.rotation.z = 0; p.rig.body.rotation.x = 0; }
}
const KNOCK = 2.6;
// lying there: the rigged people idle (legs still), the simple ones keep still
// a skater back up on the board (it's put away while they're knocked down or soaked, so nobody stands in it)
export function rideBoard(p: Ped) {
  const b = p.rig.root.userData.board as THREE.Object3D | undefined; if (!b) return;
  b.visible = true; p.rig.body.position.y = p.rig.root.userData.lift ?? 0;
}
// a skater rolling along: front foot on the board, and every few seconds the back foot comes off and kicks the street
// (a quick crouch, the foot swinging down and back), so the ride has a reason to keep moving. Returns how much push
// the kick is giving right now (0 to 1), for a little burst of speed
export function skateRide(p: Ped, dt: number) {
  rideBoard(p);
  const ud = p.rig.root.userData, lift = (ud.lift as number | undefined) ?? 0;
  ud.kickT = ((ud.kickT as number | undefined) ?? (p.phase % 3)) + dt;
  const every = 2.4 + ((p.phase * 13.7) % 1.4), k = ud.kickT - every;
  let u = k > 0 && k < 0.75 ? k / 0.75 : -1;
  if (k >= 0.75) { ud.kickT = 0; u = -1; }
  if (u >= 0) {
    const s = Math.sin(u * Math.PI);
    p.rig.legL.rotation.x = 0.25 + s * 0.25; // the riding knee bends
    p.rig.legR.rotation.x = -0.25 + Math.sin(u * Math.PI * 2 - 0.6) * 0.9 + s * 0.3; // down to the street and back
    p.rig.body.position.y = lift - s * 0.12;
    p.rig.body.rotation.x = s * 0.12;
    p.rig.body.rotation.z = 0;
    return u > 0.3 && u < 0.8 ? 1 : 0;
  }
  p.rig.legL.rotation.x = 0.25; p.rig.legR.rotation.x = -0.25; p.rig.body.rotation.x = 0;
  p.rig.body.rotation.z = Math.sin(p.phase * 0.2) * 0.06;
  return 0;
}
function offBoard(p: Ped) { const b = p.rig.root.userData.board as THREE.Object3D | undefined; if (b) b.visible = false; }
function walkSkinnedOrStill(r: Rig) { if (r.skin) animateWalk(r, 0, 0); }
// the rides that aren't roster slots: the two-wheelers, AetherCorp's self-driving cars and the work trucks
export const STYLES: CarStyle[] = [
  { body: '#e8e8ee', kind: 'aether' }, { body: '#d43a3a', kind: 'moto', name: 'MIDNIGHT' }, { body: '#e8e8ee', roof: '#2a5bb8', kind: 'truck', name: 'BOX TRUCK' },
  { body: '#f2a0b8', kind: 'scooter', name: 'PEACH SCOOT' }, { body: '#f5c542', kind: 'tow', name: 'TOW TRUCK' }, { body: '#1a1a22', kind: 'moto', name: 'SPROCKET' },
  { body: '#9ac08a', kind: 'scooter', name: 'ZIPPY' }, { body: '#e8e8ee', kind: 'aether' },
];
// most of the street is the MEMPHYS roster, picked for the district, the street and the hour (roster.ts)
export const EXTRA_SHARE = 0.22;
export const streetClock = { hour: 12 };
export function pickStyle(n: number, zone: string, road: string, R2: () => number = R): CarStyle {
  if (R2() >= EXTRA_SHARE) { const s = pickSpec({ zone, road, hour: streetClock.hour }, R2); if (s) return styleOf(s, R2); }
  return STYLES[n % STYLES.length];
}
// the cross streets of each road and how wide they are, for stopping at the lights
const CROSS = new Map<Road, { c: number; w: number }[]>(ROADS.map((r) => [r, crossings(r).map((c) => ({ c, w: ROADS.find((o) => o.axis !== r.axis && o.c === c)!.w }))]));

export function laneOffset(r: Road) { return r.lanes === 4 ? r.w / 4 + 0.3 : r.w / 4; }

// a point in a lane: right-hand traffic, so the lane is on the right of the travel direction
export function lanePos(r: Road, t: number, dir: 1 | -1, lane: number) {
  // forward = +axis * dir; right = (-fz, fx)
  if (r.axis === 'x') return { x: t, z: r.c + dir * lane, yaw: dir > 0 ? Math.PI / 2 : -Math.PI / 2 };
  return { x: r.c - dir * lane, z: t, yaw: dir > 0 ? 0 : Math.PI };
}

export class Traffic {
  cars: Car[] = [];
  peds: Ped[] = [];
  protected n = 0;
  // dress(i): who person i is, and how they look
  constructor(protected scene: THREE.Scene, nCars: number, nPeds: number, dress: (i: number) => { kind: PedKind; rig: Rig } = (i) => ({ kind: 'resident', rig: makePerson(i * 37 + 11) })) {
    for (let i = 0; i < nCars; i++) this.spawn();
    for (let i = 0; i < nPeds; i++) {
      const road = ROADS[Math.floor(R() * ROADS.length)];
      const { kind, rig } = dress(i);
      scene.add(rig.root);
      const side = R() < 0.5 ? 1 : -1;
      const p = this.addPed(rig, road, side, NaN, NaN);
      p.kind = kind;
      if (kind === 'skater') p.speed = 3 + R();
    }
  }

  // a new car somewhere on the map, away from (fx, fz) if given
  spawn(fx = NaN, fz = NaN) {
    let road = ROADS[Math.floor(R() * ROADS.length)], t = 0;
    for (let k = 0; k < 20; k++) {
      road = ROADS[Math.floor(R() * ROADS.length)];
      t = road.a + 20 + R() * (road.b - road.a - 40);
      const x = road.axis === 'x' ? t : road.c, z = road.axis === 'x' ? road.c : t;
      if (!(Math.hypot(x - fx, z - fz) < 120)) break;
    }
    const px = road.axis === 'x' ? t : road.c, pz = road.axis === 'x' ? road.c : t;
    const style = pickStyle(this.n++, zoneAt(px, pz), road.name);
    const model = makeVehicle(style, this.n);
    if (isTwo(style.kind)) addRider(model, this.n * 17 + 3);
    model.root.userData.tilt = [model.length, model.width];
    this.scene.add(model.root);
    const dir = R() < 0.5 ? 1 : -1;
    const p = lanePos(road, t, dir, laneOffset(road));
    const c: Car = { model, road, dir, t, lane: laneOffset(road), speed: 8, max: 9 + R() * 5, x: p.x, z: p.z, yaw: p.yaw, bump: 0, honkAt: 0, aether: style.kind === 'aether', hold: 0, pull: 0 };
    this.cars.push(c);
    return c;
  }
  // the player took this one: it leaves traffic (the model stays in the scene)
  // somebody Mane slapped: they land on their back, see stars a second, then get up grumbling
  onUp: (p: Ped) => void = () => {};
  // somebody in the way of a fast car or board: about half see it coming and jump clear, the rest freeze up
  // (and get hit) for this pass
  private seen = new WeakMap<Ped, { until: number; sees: boolean }>();
  protected sees(p: Ped, now: number) {
    let s = this.seen.get(p);
    if (!s || now > s.until) { s = { until: now + 1500, sees: Math.random() > 0.45 }; this.seen.set(p, s); }
    return s.sees;
  }
  // a car hit with the car's velocity (cvx, cvz) throws them for real (reactions.ts startFling)
  knock(p: Ped, fromX: number, fromZ: number, hit: 'slap' | 'car' = 'slap', cvx = 0, cvz = 0) {
    const d = Math.hypot(p.x - fromX, p.z - fromZ) || 1;
    p.knX = (p.x - fromX) / d; p.knZ = (p.z - fromZ) / d;
    p.yaw = Math.atan2(-p.knX, -p.knZ); // facing Mane, so they go over backward
    p.down = KNOCK; p.wet = 0; p.hop = 0; p.rx = undefined; offBoard(p);
    // the Memphis people each take a slap their own way (reactions.ts)
    if (canReact(p.rig)) {
      clearReaction(p.rig); p.rx = startReaction(p.rig, hit, fromX, fromZ, p.x, p.z, p.yaw);
      if (hit === 'car' && Math.hypot(cvx, cvz) > 3) { p.rx.fl = startFling(p.x, p.z, fromX, fromZ, cvx, cvz, p.rx.dur * 0.55); p.rx.dur = p.rx.fl.dur; }
      p.down = p.rx.dur;
    }
  }
  // hit again while they're down (a kick, the bat, a stream): they stay down at least `secs` longer and jolt with it.
  // False when they aren't down
  pile(p: Ped, secs: number) {
    if (p.down <= 0) return false;
    if (p.rx) { const add = Math.max(0, secs + 0.8 - p.down); p.down += add; p.rx.dur += add; }
    else p.down = Math.min(KNOCK - 0.55, Math.max(p.down, secs + 0.8)); // (the old people: never back into the fall)
    p.jolt = 0.28;
    return true;
  }
  // keep someone lying there (knocked out cold, waiting on the medics): at least `secs` more, without the jolt of a hit
  hold(p: Ped, secs: number) {
    if (p.down <= 0) return false;
    if (p.rx) { const add = Math.max(0, secs - p.down); p.down += add; p.rx.dur += add; }
    else p.down = Math.min(KNOCK - 0.55, Math.max(p.down, secs));
    return true;
  }
  // soaked: a stream from a blaster, or a big splash (a balloon, a bucket, anything that bursts)
  drench(p: Ped, hit: 'spray' | 'splash', fromX: number, fromZ: number) {
    if (p.down > 0) return;
    offBoard(p);
    if (!canReact(p.rig)) { p.wet = 1.4; return; }
    clearReaction(p.rig);
    const yaw = Math.atan2(fromX - p.x, fromZ - p.z); // they turn to see who did it
    p.yaw = yaw; p.rx = startReaction(p.rig, hit, fromX, fromZ, p.x, p.z, yaw); p.wet = p.rx.dur;
  }
  // one frame of being wet; true while it's still going
  protected wetStep(p: Ped, dt: number) {
    p.wet -= dt;
    if (p.rx) {
      const y = poseReaction(p.rig, p.rx, p, dt);
      p.rig.root.position.x = p.x; p.rig.root.position.z = p.z; p.rig.root.rotation.y = y;
      if (p.wet <= 0) { clearReaction(p.rig); p.flee = p.rx.flee; p.rx = undefined; }
      return;
    }
    p.rig.body.rotation.z = Math.sin(p.wet * 30) * 0.12 * Math.min(1, p.wet);
    p.rig.armL.rotation.x = p.rig.armR.rotation.x = -2.2;
    if (p.wet <= 0) { p.rig.body.rotation.z = 0; p.flee = 3; }
  }
  protected tumble(p: Ped, dt: number) {
    if (p.rx) {
      const y = poseReaction(p.rig, p.rx, p, dt);
      p.rig.root.position.x = p.x; p.rig.root.position.z = p.z; p.rig.root.rotation.y = y;
      this.joltStep(p, dt);
      if (p.down <= 0) { clearReaction(p.rig); p.flee = p.rx.flee; p.rx = undefined; this.onUp(p); }
      return;
    }
    this.joltStep(p, dt);
    const e = KNOCK - p.down;
    let tilt: number;
    if (e < 0.35) { const k = e / 0.35; tilt = -1.45 * k * k; p.x += p.knX * dt * 3; p.z += p.knZ * dt * 3; setPose(p.rig, 'flinch'); }
    else if (e < 1.8) { tilt = -1.45 + (e < 0.55 ? Math.sin(((e - 0.35) / 0.2) * Math.PI) * 0.18 : 0); setPose(p.rig, 'walk'); walkSkinnedOrStill(p.rig); p.rig.armL.rotation.x = -2.7 + Math.sin(e * 9) * 0.25; p.rig.armR.rotation.x = -2.7 - Math.sin(e * 9) * 0.25; }
    else { const k = Math.min(1, (e - 1.8) / 0.8); tilt = -1.45 * (1 - k) * (1 - k); p.rig.armL.rotation.x = p.rig.armR.rotation.x = -0.6 * (1 - k); }
    p.rig.body.rotation.x = tilt;
    p.rig.body.position.y = 0.14 * (-tilt / 1.45) + this.joltY(p);
    p.rig.root.position.set(p.x, 0, p.z); p.rig.root.rotation.y = p.yaw;
    if (p.down <= 0) { p.rig.body.rotation.x = 0; p.rig.body.position.y = 0; p.rig.armL.rotation.x = p.rig.armR.rotation.x = 0; p.flee = 2.5; this.onUp(p); }
  }
  // the jolt of a hit on the ground: a bounce and a curl
  private joltY(p: Ped) { return p.jolt && p.jolt > 0 ? Math.sin((p.jolt / 0.28) * Math.PI) * 0.09 : 0; }
  private joltStep(p: Ped, dt: number) {
    if (!p.jolt || p.jolt <= 0) return;
    p.jolt -= dt;
    const k = Math.sin((Math.max(0, p.jolt) / 0.28) * Math.PI);
    if (p.rx) { p.rig.body.position.y += k * 0.09; p.rig.body.rotation.z += k * 0.25; p.rig.legL.rotation.x -= k * 0.6; p.rig.legR.rotation.x -= k * 0.5; }
    else p.rig.body.rotation.z = k * 0.25; // (the old people's pose isn't redone each frame: set, not added)
  }
  remove(c: Car) { const i = this.cars.indexOf(c); if (i >= 0) this.cars.splice(i, 1); }
  addPed(rig: Rig, road: Road, side: 1 | -1, x: number, z: number) {
    const t = Number.isNaN(x) ? road.a + 10 + R() * (road.b - road.a - 20) : road.axis === 'x' ? x : z;
    const p: Ped = { kind: 'resident', rig, road, side, t, dir: R() < 0.5 ? 1 : -1, speed: 1.1 + R() * 0.6, x: Number.isNaN(x) ? (road.axis === 'x' ? t : road.c + side * (road.w / 2 + SIDEWALK / 2)) : x, z: Number.isNaN(z) ? (road.axis === 'x' ? road.c + side * (road.w / 2 + SIDEWALK / 2) : t) : z, yaw: 0, hop: 0, hopX: 0, hopZ: 0, phase: R() * 6, say: 0, wet: 0, flee: 0, down: 0, knX: 0, knZ: 0 };
    this.peds.push(p);
    return p;
  }

  // others: things cars should stop for (the player, Big Blue)
  // sirens: the medics and the fire engine; cars near one pull over to the curb and wait for it to pass
  update(dt: number, others: { x: number; z: number; r: number }[], onHonk: (c: Car) => void, onDodge: (p: Ped) => void, threat: { x: number; z: number; vx: number; vz: number } | null, sirens: { x: number; z: number; yaw: number }[] = []) {
    const now = performance.now();
    for (const c of this.cars) {
      for (const s of sirens) {
        const dx = c.x - s.x, dz = c.z - s.z;
        if (dx * dx + dz * dz < 40 * 40 && dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw) > -6) c.pull = 2.5;
      }
      c.pull = Math.max(0, c.pull - dt); c.hold = Math.max(0, c.hold - dt);
      const wantLane = c.pull > 0 ? c.road.w / 2 - 1.1 : laneOffset(c.road);
      c.lane += (wantLane - c.lane) * Math.min(1, dt * 2.5);
      // look ahead for anything in our way
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      let blocked = false;
      const check = (x: number, z: number, r: number) => {
        const dx = x - c.x, dz = z - c.z;
        const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
        if (ahead > 0 && ahead < 10 && side < 1.6 + r) blocked = true;
      };
      for (const o of others) check(o.x, o.z, o.r);
      for (const o of this.cars) if (o !== c) check(o.x, o.z, 0.6);
      // red light ahead: ease to a stop at the line
      let limit = c.max;
      for (const x of CROSS.get(c.road)!) {
        const d = (x.c - c.dir * (x.w / 2 + 4) - c.t) * c.dir;
        if (d < 0 || d > 22) continue;
        const sig = signalAt(c.road.axis, now / 1000);
        if (sig === 'r' || (sig === 'y' && d > 6)) limit = Math.min(limit, Math.max(0, (d - 0.5) * 0.9));
        break;
      }
      const target = blocked || c.hold > 0 || c.pull > 0 || (c.spill ?? 0) > 0 ? 0 : limit;
      c.speed += Math.sign(target - c.speed) * Math.min(Math.abs(target - c.speed), (blocked ? 22 : 5) * dt);
      if (blocked && !c.pull && c.speed < 0.5 && now > c.honkAt) { c.honkAt = now + 4000 + Math.random() * 4000; onHonk(c); }

      const prevT = c.t;
      c.t += c.dir * c.speed * dt;
      // corners: maybe turn onto the cross street
      for (const xc of crossings(c.road)) {
        if ((prevT - xc) * (c.t - xc) > 0 && prevT !== xc) continue;
        const cross = ROADS.find((o) => o.axis !== c.road.axis && o.c === xc && c.road.c >= o.a - 1 && c.road.c <= o.b + 1)!;
        const atEnd = c.t <= c.road.a + 6 || c.t >= c.road.b - 6;
        if (R() < 0.4 || atEnd) {
          const options: (1 | -1)[] = [];
          if (c.road.c < cross.b - 20) options.push(1);
          if (c.road.c > cross.a + 20) options.push(-1);
          if (options.length) {
            const old = c.road;
            c.dir = options[Math.floor(R() * options.length)];
            c.road = cross; c.t = old.c; c.lane = laneOffset(cross);
            c.speed *= 0.6;
          }
        }
        break;
      }
      // end of the street with no turn taken: U-turn
      if (c.t < c.road.a + 3 || c.t > c.road.b - 3) { c.dir = (c.dir * -1) as 1 | -1; c.t = Math.max(c.road.a + 3.5, Math.min(c.road.b - 3.5, c.t)); }
      const p = lanePos(c.road, c.t, c.dir, c.lane);
      // smooth toward the lane spot so corner turns look like turns
      if (!kickStep(c, dt)) {
        const k = 1 - Math.exp(-dt * (c.rejoin ? 1.4 : 5));
        c.x += (p.x - c.x) * k; c.z += (p.z - c.z) * k;
        let dy = p.yaw - c.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
        c.yaw += dy * (1 - Math.exp(-dt * (c.rejoin ? 1.6 : 6)));
        if (c.rejoin && Math.hypot(p.x - c.x, p.z - c.z) < 0.3 && Math.abs(dy) < 0.05) c.rejoin = undefined;
      }
      c.bump = Math.max(0, c.bump - dt);
      c.model.root.position.set(c.x, 0, c.z);
      // a soaked rider wobbles the bike; a spilled bike lies on its side and slides to a stop
      const two = isTwo(c.model.style.kind);
      if ((c.spill ?? 0) > 0) { c.spill = Math.max(0, c.spill! - dt); const k = Math.min(1, c.spill! * 2, (6 - c.spill!) * 4); c.model.root.rotation.set(0, c.yaw, 1.3 * k); c.model.root.position.y = -0.05 * k; }
      else c.model.root.rotation.set(0, c.yaw, c.bump > 0 ? Math.sin(c.bump * (two ? 14 : 40)) * (two ? 0.2 : 0.05) : 0);
      for (const w of c.model.wheels) w.rotation.x += c.speed * dt / 0.38;
      c.model.brake.color.set(blocked ? '#ff2020' : '#8a1010');
    }

    for (const p of this.peds) {
      if (p.down > 0) { p.down = Math.max(0, p.down - dt); this.tumble(p, dt); continue; }
      if (p.hop > 0) {
        // jumping out of the road
        p.hop = Math.max(0, p.hop - dt);
        const u = 1 - p.hop / 0.6;
        p.x += p.hopX * dt; p.z += p.hopZ * dt;
        p.rig.root.position.set(p.x, Math.sin(u * Math.PI) * 1.0, p.z);
        p.rig.armL.rotation.x = p.rig.armR.rotation.x = -2.6;
        if (p.hop === 0) { p.t = p.road.axis === 'x' ? p.x : p.z; p.rig.root.position.y = 0; jostle(p, p.x - p.hopX, p.z - p.hopZ, 0.9); }
        continue;
      }
      if (p.wet > 0) { this.wetStep(p, dt); continue; } // just got soaked: their reaction, then they hurry along
      p.flee = Math.max(0, p.flee - dt);
      const pace = paceTo(p, p.flee > 0 ? 3 : 1, dt);
      p.t += p.dir * p.speed * pace * dt;
      if (p.t < p.road.a + 4 || p.t > p.road.b - 4) p.dir = (p.dir * -1) as 1 | -1;
      const off = p.road.w / 2 + SIDEWALK / 2;
      const tx = p.road.axis === 'x' ? p.t : p.road.c + p.side * off;
      const tz = p.road.axis === 'x' ? p.road.c + p.side * off : p.t;
      p.x += (tx - p.x) * Math.min(1, dt * 3); p.z += (tz - p.z) * Math.min(1, dt * 3);
      turnTo(p, p.road.axis === 'x' ? (p.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : p.dir > 0 ? 0 : Math.PI, dt, 6);
      p.phase += dt * p.speed * (3 + pace * 2.7);
      // skaters just ride, one foot forward
      if (p.kind === 'skater') skateRide(p, dt);
      else animateWalk(p.rig, p.phase, 0.7 + pace * 0.23, 0.04);
      jostleStep(p, dt);
      p.rig.root.position.set(p.x, 0, p.z);
      p.rig.root.rotation.y = p.yaw;
      // something fast coming at me? hop aside
      if (threat) {
        const dx = p.x - threat.x, dz = p.z - threat.z;
        const v = Math.hypot(threat.vx, threat.vz);
        if (v > 4 && dx * dx + dz * dz < 36 && dx * threat.vx + dz * threat.vz > 0 && this.sees(p, now)) {
          // jump sideways, away from the car's path
          const nx = -threat.vz / v, nz = threat.vx / v;
          const s = dx * nx + dz * nz >= 0 ? 1 : -1;
          p.hop = 0.6; p.hopX = nx * s * 7; p.hopZ = nz * s * 7;
          onDodge(p);
        }
      }
    }
  }
}
