// How people on the street take it when something happens to them. Everybody has a temper that comes from who they
// are (a church lady, a mechanic, a porch elder, a kid...), and each kind of hit gets its own reaction: a slap, a
// stream from a blaster, or a big splash (a water balloon, a bucket, a burst). Two people of the same type don't
// always do the same thing either: the seed picks between a temper's moves.
//
// A reaction only poses the Memphis people (classic.ts rigs: body, arms, legs, knees and elbows, and a head bone).
// The older rigged bodies keep their clip-based flinch.
import * as THREE from 'three';
import type { Rig } from './models';

export type Hit = 'slap' | 'spray' | 'splash' | 'car';
type Temper = 'tough' | 'dramatic' | 'elder' | 'kid' | 'proper' | 'easy';
export type Style =
  // slaps
  | 'fallBack' | 'faceDown' | 'spinDown' | 'stagger' | 'squareUp' | 'handsOnKnees' | 'sideFall'
  // the stream
  | 'shimmy' | 'shield' | 'flail' | 'fistShake' | 'cheer' | 'turnAway'
  // the big splash
  | 'drip' | 'slip' | 'wipeFace' | 'shakeOff';
export interface Reaction { style: Style; hit: Hit; t: number; dur: number; flee: number; x0: number; z0: number; yaw0: number; dir: number; fl?: Fling }

const TEMPER: Record<string, Temper> = {
  mechanic: 'tough', utility: 'tough', guard: 'tough', police: 'tough', hooper: 'tough', courier: 'tough', busDriver: 'tough', producer: 'tough', bealePlayer: 'tough', bandMember: 'tough',
  churchLady: 'dramatic', auntie: 'dramatic', choir: 'dramatic', jookin: 'dramatic', artist: 'dramatic', bluesFan: 'dramatic',
  porchElder: 'elder', uncle: 'elder', deacon: 'elder', fisher: 'elder', gardener: 'elder',
  kid: 'kid', student: 'kid', skater: 'kid', tigersFan: 'kid', jogger: 'kid',
  office: 'proper', nurse: 'proper', tourist: 'proper', mailCarrier: 'proper', barber: 'proper', pitmaster: 'proper', cruiser: 'proper',
};
// each temper's moves for each hit, with how long they last and how long they hurry off after
const MOVES: Record<Temper, Record<Hit, [Style, number, number][]>> = {
  tough: { car: [['sideFall', 2.2, 0], ['fallBack', 2.2, 0]], slap: [['stagger', 2.2, 0], ['squareUp', 2.6, 0]], spray: [['shield', 1.6, 1.5], ['turnAway', 1.4, 2]], splash: [['wipeFace', 2.2, 0], ['shakeOff', 2.0, 0]] },
  dramatic: { car: [['spinDown', 3.6, 3], ['sideFall', 3.2, 3]], slap: [['spinDown', 3.2, 2.5], ['sideFall', 2.9, 2.5]], spray: [['flail', 1.8, 3], ['shimmy', 1.5, 3]], splash: [['slip', 2.8, 2.5], ['drip', 2.4, 3]] },
  elder: { car: [['sideFall', 3.4, 0], ['fallBack', 3.4, 0]], slap: [['handsOnKnees', 2.8, 0], ['stagger', 2.4, 0]], spray: [['fistShake', 1.9, 0.5], ['turnAway', 1.6, 1]], splash: [['fistShake', 2.2, 0.5], ['drip', 2.4, 1]] },
  kid: { car: [['spinDown', 2.6, 3], ['faceDown', 2.4, 3]], slap: [['faceDown', 2.2, 3], ['fallBack', 2.3, 3]], spray: [['cheer', 1.8, 0], ['shimmy', 1.2, 2]], splash: [['slip', 2.4, 1], ['cheer', 2.0, 0]] },
  proper: { car: [['fallBack', 3.0, 3], ['sideFall', 3.0, 3]], slap: [['sideFall', 2.6, 2.5], ['fallBack', 2.6, 2.5]], spray: [['turnAway', 1.5, 3], ['shield', 1.4, 3]], splash: [['drip', 2.6, 3], ['shakeOff', 2.2, 2]] },
  easy: { car: [['faceDown', 2.8, 3], ['spinDown', 3.0, 3], ['fallBack', 2.8, 3]], slap: [['fallBack', 2.6, 2.5], ['faceDown', 2.4, 2.5], ['stagger', 2.0, 1]], spray: [['shimmy', 1.4, 3], ['turnAway', 1.4, 3]], splash: [['shakeOff', 2.2, 2], ['slip', 2.5, 2]] },
};

type Who = { arch: string; age: string; seed: number };
const whoOf = (r: Rig) => r.root.userData.who as Who | undefined;
function temperOf(r: Rig): Temper {
  const w = whoOf(r); if (!w) return 'easy';
  if (w.age === 'elder') return 'elder';
  if (w.age === 'kid') return 'kid';
  return TEMPER[w.arch] ?? 'easy';
}
// can this rig do the reactions (the Memphis people can; the old rigged bodies use their clips)
export const canReact = (r: Rig) => !r.skin && !!r.root.userData.head;

let bump = 0;
export function startReaction(r: Rig, hit: Hit, fromX: number, fromZ: number, x: number, z: number, yaw: number): Reaction {
  const moves = MOVES[temperOf(r)][hit];
  const w = whoOf(r);
  // mostly their own move, now and then the other one, so a crowd never all does the same thing
  const k = ((w?.seed ?? 0) + (Math.random() < 0.3 ? ++bump : 0)) % moves.length;
  const [style, dur, flee] = moves[k];
  const d = Math.hypot(x - fromX, z - fromZ) || 1;
  return { style, hit, t: 0, dur, flee, x0: (x - fromX) / d, z0: (z - fromZ) / d, yaw0: yaw, dir: Math.random() < 0.5 ? -1 : 1 };
}

const ease = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const ramp = (e: number, a: number, b: number) => ease((e - a) / (b - a));

// put everything a reaction touches back the way walking expects it
export function clearReaction(r: Rig) {
  r.body.rotation.set(0, 0, 0); r.body.position.y = 0; r.root.position.y = 0;
  r.armL.rotation.set(0, 0, r.armL.userData.rz ?? 0); r.armR.rotation.set(0, 0, r.armR.userData.rz ?? 0);
  r.legL.rotation.set(0, 0, 0); r.legR.rotation.set(0, 0, 0);
  for (const a of [r.armL, r.armR]) if (a.children[0]) a.children[0].userData.f = undefined;
  const h = r.root.userData.head as import('three').Object3D | undefined; if (h) h.rotation.set(0, 0, 0);
}

// pose one frame of a reaction. Moves the person (p.x, p.z, yaw) for the ones that step or spin. Returns the yaw to face.
export function poseReaction(r: Rig, R: Reaction, p: { x: number; z: number }, dt: number): number {
  R.t += dt;
  if (R.fl) { R.fl.t = R.t; R.fl.dur = R.dur; return poseFling(r, R.fl, p, dt); }
  const e = R.t, D = R.dur, out = Math.min(1, e / 0.25), back = ramp(e, D - 0.6, D); // ease in, then settle back at the end
  const head = r.root.userData.head as import('three').Object3D | undefined;
  const b = r.body, aL = r.armL, aR = r.armR, rzL = aL.userData.rz ?? 0, rzR = aR.userData.rz ?? 0;
  const elbow = (a: import('three').Object3D, v: number) => { if (a.children[0]) a.children[0].userData.f = Math.abs(v) < 1e-3 ? undefined : v; };
  clearReaction(r);
  let yaw = R.yaw0;
  const lie = (tilt: number, side = 0) => {
    // down: a quick fall, a moment on the ground, then back up over the last 0.8 s
    const down = ramp(e, 0, 0.35) * (1 - ramp(e, D - 0.8, D));
    b.rotation.x = tilt * down; b.rotation.z = side * down; b.position.y = 0.14 * down;
    return down;
  };
  switch (R.style) {
    case 'fallBack': {
      if (e < 0.35) { p.x += R.x0 * dt * 3; p.z += R.z0 * dt * 3; }
      const d = lie(-1.45);
      aL.rotation.x = aR.rotation.x = -1.2 * d; aL.rotation.z = rzL + 0.6 * d; aR.rotation.z = rzR - 0.6 * d; // arms flung out
      r.legL.rotation.x = -0.25 * d; r.legR.rotation.x = 0.1 * d;
      if (head) head.rotation.y = Math.sin(e * 3) * 0.4 * d * (e > 0.6 ? 1 : 0); // shaking it off on the ground
      break;
    }
    case 'faceDown': {
      yaw = Math.atan2(R.x0, R.z0); // turned away by it, they go down on their front
      if (e < 0.4) { p.x += R.x0 * dt * 2.5; p.z += R.z0 * dt * 2.5; }
      const d = lie(1.45);
      aL.rotation.x = aR.rotation.x = -2.6 * d; // arms out ahead
      if (e > 0.6 && e < D - 0.8) { const push = Math.max(0, Math.sin((e - 0.6) * 4)) * 0.3; b.rotation.x -= push; } // tries to push up
      r.legR.rotation.x = 0.3 * d;
      break;
    }
    case 'sideFall': {
      if (e < 0.35) { p.x += R.x0 * dt * 2.5; p.z += R.z0 * dt * 2.5; }
      const d = lie(-0.2, 1.45 * R.dir);
      aL.rotation.x = -0.6 * d; aR.rotation.x = -2.4 * d; // one arm up over the head, the other bracing
      r.legL.rotation.x = -0.5 * d; r.legR.rotation.x = 0.2 * d;
      if (head) head.rotation.z = -0.3 * R.dir * d;
      break;
    }
    case 'spinDown': {
      // a full turn and a half, sinking, then down on the back with a hand on the forehead
      const sp = ramp(e, 0, 0.9);
      yaw = R.yaw0 + sp * Math.PI * 3 * R.dir;
      if (e < 0.9) { p.x += R.x0 * dt * 1.5; p.z += R.z0 * dt * 1.5; aL.rotation.z = rzL + 1.3 * out; aR.rotation.z = rzR - 1.3 * out; }
      else {
        const d = ramp(e, 0.9, 1.25) * (1 - ramp(e, D - 0.8, D));
        b.rotation.x = -1.45 * d; b.position.y = 0.14 * d;
        aL.rotation.x = -2.9 * d; elbow(aL, -1.6 * d); // the back of the hand to the forehead
        aR.rotation.z = rzR - 1.1 * d;
        r.legL.rotation.x = -0.6 * d;
      }
      break;
    }
    case 'stagger': {
      // knocked back a few steps, head snapped round, a hand to the cheek
      const st = e < 0.7 ? 1 : 0;
      p.x += R.x0 * dt * 2.2 * st; p.z += R.z0 * dt * 2.2 * st;
      b.rotation.x = -0.35 * out * (1 - back) + (st ? Math.sin(e * 14) * 0.05 : 0);
      r.legL.rotation.x = st ? Math.sin(e * 14) * 0.5 : 0; r.legR.rotation.x = -r.legL.rotation.x;
      if (head) head.rotation.y = 0.8 * R.dir * out * (1 - ramp(e, 0.4, 1.0));
      const hand = R.dir > 0 ? aL : aR; hand.rotation.x = -2.3 * out * (1 - back); elbow(hand, -1.8 * out * (1 - back));
      break;
    }
    case 'squareUp': {
      // rocked, then fists up and a little bounce: "oh, it's like that?"
      if (e < 0.4) { p.x += R.x0 * dt * 2; p.z += R.z0 * dt * 2; b.rotation.x = -0.4 * out; if (head) head.rotation.y = 0.7 * R.dir; }
      else {
        const f = ramp(e, 0.4, 0.7) * (1 - back);
        aL.rotation.x = aR.rotation.x = -1.35 * f; elbow(aL, -2.0 * f); elbow(aR, -2.0 * f);
        b.rotation.x = 0.12 * f; r.root.position.y = Math.abs(Math.sin(e * 9)) * 0.05 * f;
        r.legL.rotation.x = -0.25 * f; r.legR.rotation.x = 0.25 * f;
      }
      break;
    }
    case 'handsOnKnees': {
      // an old-timer: rocked, bent over catching their breath, then a fist shaken at Mane
      if (e < 0.4) { p.x += R.x0 * dt * 1.2; p.z += R.z0 * dt * 1.2; b.rotation.z = Math.sin(e * 20) * 0.1; }
      const bend = ramp(e, 0.3, 0.7) * (1 - ramp(e, 1.6, 2.0));
      b.rotation.x += 0.55 * bend; aL.rotation.x = aR.rotation.x = -0.5 * bend;
      const shake = ramp(e, 1.6, 1.9) * (1 - back);
      aR.rotation.x += (-2.7 + Math.sin(e * 22) * 0.25) * shake; elbow(aR, -0.9 * shake);
      if (head) head.rotation.x = -0.2 * shake;
      break;
    }
    case 'shimmy': {
      b.rotation.z = Math.sin(e * 30) * 0.12 * (1 - back);
      aL.rotation.x = aR.rotation.x = -2.2 * out * (1 - back);
      break;
    }
    case 'shield': {
      // forearm up across the face, leaning away from it
      yaw = R.yaw0 + 0.6 * R.dir * out;
      b.rotation.x = -0.2 * out * (1 - back);
      aL.rotation.x = -1.9 * out * (1 - back); elbow(aL, -2.1 * out * (1 - back)); aL.rotation.z = rzL - 0.5 * out * (1 - back);
      aR.rotation.x = -1.7 * out * (1 - back); elbow(aR, -2.1 * out * (1 - back)); aR.rotation.z = rzR + 0.5 * out * (1 - back);
      if (head) head.rotation.y = -0.5 * R.dir * out;
      break;
    }
    case 'turnAway': {
      // turns their back to it and hunches, arms over the head
      yaw = R.yaw0 + Math.PI * 0.85 * R.dir * out * (1 - back);
      b.rotation.x = 0.35 * out * (1 - back);
      aL.rotation.x = aR.rotation.x = -2.6 * out * (1 - back); elbow(aL, -1.5 * out); elbow(aR, -1.5 * out);
      break;
    }
    case 'flail': {
      // both arms going overhead, little hops in place
      const k = out * (1 - back);
      aL.rotation.x = (-2.6 + Math.sin(e * 18) * 0.5) * k; aR.rotation.x = (-2.6 - Math.sin(e * 18) * 0.5) * k;
      aL.rotation.z = rzL + (0.5 + Math.sin(e * 11) * 0.3) * k; aR.rotation.z = rzR - (0.5 + Math.cos(e * 11) * 0.3) * k;
      r.root.position.y = Math.abs(Math.sin(e * 10)) * 0.12 * k;
      if (head) head.rotation.z = Math.sin(e * 12) * 0.25 * k;
      break;
    }
    case 'fistShake': {
      const k = out * (1 - back);
      b.rotation.x = -0.15 * k;
      aR.rotation.x = (-2.8 + Math.sin(e * 22) * 0.25) * k; elbow(aR, -0.9 * k);
      aL.rotation.z = rzL + 0.35 * k; elbow(aL, -1.4 * k); // the other hand on the hip
      if (head) head.rotation.x = -0.15 * k;
      break;
    }
    case 'cheer': {
      // a kid in the spray: arms up, jumping, loving it
      const k = out * (1 - back);
      aL.rotation.x = aR.rotation.x = -2.9 * k; aL.rotation.z = rzL + 0.35 * k; aR.rotation.z = rzR - 0.35 * k;
      r.root.position.y = Math.max(0, Math.sin(e * 9)) * 0.3 * k;
      r.legL.rotation.x = r.legR.rotation.x = -0.3 * Math.max(0, Math.sin(e * 9)) * k;
      break;
    }
    case 'drip': {
      // soaked through: arms held out from the sides, standing there dripping, then a slow look down at themselves
      const k = out * (1 - back);
      aL.rotation.z = rzL + 0.8 * k; aR.rotation.z = rzR - 0.8 * k; elbow(aL, -0.4 * k); elbow(aR, -0.4 * k);
      if (head) head.rotation.x = 0.45 * ramp(e, 0.6, 1.2) * (1 - back);
      b.rotation.x = 0.08 * k;
      break;
    }
    case 'slip': {
      // feet go out from under them on the wet ground: down on the back, legs up, then up again
      const d = ramp(e, 0.1, 0.4) * (1 - ramp(e, D - 0.8, D));
      b.rotation.x = -1.45 * d; b.position.y = 0.14 * d;
      r.legL.rotation.x = -0.9 * d * (e < 1 ? 1 : 0.4); r.legR.rotation.x = -0.6 * d * (e < 1 ? 1 : 0.4);
      aL.rotation.z = rzL + 1.2 * d; aR.rotation.z = rzR - 1.2 * d;
      break;
    }
    case 'wipeFace': {
      // both hands down the face, then a flick of the water off them
      const k = out * (1 - back);
      const wipe = Math.sin(Math.min(1, e / 1.2) * Math.PI);
      aL.rotation.x = aR.rotation.x = (-2.2 + 0.6 * (1 - wipe)) * k; elbow(aL, -2.0 * k); elbow(aR, -2.0 * k);
      if (e > 1.3) { const f = Math.sin((e - 1.3) * 18) * 0.4 * k; aL.rotation.x = -0.8 * k + f; aR.rotation.x = -0.8 * k - f; elbow(aL, -0.6 * k); elbow(aR, -0.6 * k); }
      if (head) head.rotation.x = 0.25 * k;
      break;
    }
    case 'shakeOff': {
      // shakes it off like a dog after a swim
      const k = out * (1 - back), f = e > 0.5 ? Math.sin(e * 28) * Math.max(0, 1 - (e - 0.5) / 1.3) : 0;
      b.rotation.y = f * 0.45 * k; b.rotation.z = f * 0.08 * k;
      aL.rotation.z = rzL + (0.4 + f * 0.3) * k; aR.rotation.z = rzR - (0.4 - f * 0.3) * k;
      if (head) head.rotation.y = -f * 0.6 * k;
      break;
    }
  }
  return yaw;
}

// ---------- run over: thrown by a car, for real. The car takes their legs, they go up and tumble through the air
// (head over heels, twisting, arms and legs going), come down with a thud, bounce, skid along the street, end up
// flat on their back or their front, lie there soaked, and climb back up. How far and how high comes from how fast the
// car was going: a bump at 15 km/h sits them down off the bumper, a hit at 70 sends them over the next car.
// Works on any rig (body, arms, legs; elbows and the head bone when it has them): street people, crews, officers.
export interface Fling {
  t: number; dur: number; // time since the hit and the whole thing, getting up included (the caller keeps these)
  vx: number; vz: number; vy: number; h: number; // flight
  pitch: number; twist: number; roll: number; yaw: number; wp: number; wt: number; wr: number; wy: number; // tumble
  bounces: number; landT: number; p0: number; t0: number; r0: number; pT: number; tT: number; hard: number; side: number;
}
// main.ts plugs in the thud on landing and the walls (a body that flies into a building stops there)
export const flingHooks = {
  thud: (_x: number, _z: number, _k: number) => {},
  solid: (_p: { x: number; z: number }) => false,
};
const G = 21, COM = 0.9, FLAT = 1.45, BOUNCE = 0.38;
const wrap = (a: number) => { a %= Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; return a; };
// (x, z): where they are; (cx, cz): the car's middle; (vx, vz): the car's velocity; lie: seconds flat on the ground
export function startFling(x: number, z: number, cx: number, cz: number, vx: number, vz: number, lie = 1.6): Fling {
  const sp = Math.hypot(vx, vz) || 1, ux = vx / sp, uz = vz / sp;
  const hard = Math.max(0, Math.min(1, (sp - 3) / 17));
  // off the side of the bumper they were on, mostly along the way the car was going, a bit faster than it
  const side = Math.sign((x - cx) * uz - (z - cz) * ux) || (Math.random() < 0.5 ? 1 : -1);
  const fwd = sp * (0.9 + 0.3 * hard) + 0.8, lat = 1 + 2.2 * Math.random() * (0.4 + hard);
  const fvx = ux * fwd + uz * side * lat, fvz = uz * fwd - ux * side * lat;
  const vy = 2.4 + 6.6 * hard + Math.random() * 1.2 * hard;
  // facing the way they're thrown, legs taken out from under them: the head goes back toward the car
  const face = Math.random() < 0.5 ? 1 : -1;
  const yaw = Math.atan2(fvx, fvz) + (face < 0 ? Math.PI : 0) + (Math.random() - 0.5) * 0.6;
  const wp = -face * (3.2 + 7.5 * hard + Math.random() * 2);
  const air = (2 * vy / G) * (1 + BOUNCE + BOUNCE * BOUNCE); // most it can be in the air, both bounces
  return {
    t: 0, dur: air + 0.35 + lie * (0.7 + 0.6 * hard) + 0.9,
    vx: fvx, vz: fvz, vy, h: 0, pitch: 0, twist: 0, roll: 0, yaw,
    wp, wt: (Math.random() - 0.5) * 11 * hard, wr: side * (0.6 + Math.random()) * hard, wy: (Math.random() - 0.5) * 3 * hard,
    bounces: 0, landT: -1, p0: 0, t0: 0, r0: 0, pT: 0, tT: 0, hard, side,
  };
}
const _q = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _v = new THREE.Vector3(), _X = new THREE.Vector3(1, 0, 0), _Y = new THREE.Vector3(0, 1, 0), _Z = new THREE.Vector3(0, 0, 1);
// one frame (the caller moves F.t on): moves p, poses the rig, returns the yaw for the root
export function poseFling(r: Rig, F: Fling, p: { x: number; z: number }, dt: number): number {
  const e = F.t, D = F.dur, head = r.root.userData.head as THREE.Object3D | undefined;
  const aL = r.armL, aR = r.armR, rzL = aL.userData.rz ?? 0, rzR = aR.userData.rz ?? 0;
  const elbow = (a: THREE.Object3D, v: number) => { if (a.children[0]) a.children[0].userData.f = Math.abs(v) < 1e-3 ? undefined : v; };
  const move = (k: number) => {
    const ox = p.x, oz = p.z; p.x += F.vx * dt * k; p.z += F.vz * dt * k;
    if (flingHooks.solid(p)) { // into a wall: stop dead, a little back off it
      const mx = p.x - ox - F.vx * dt * k, mz = p.z - oz - F.vz * dt * k; // how far the wall pushed them
      if (mx * F.vx + mz * F.vz < 0) { if (F.landT < 0) flingHooks.thud(p.x, p.z, Math.min(1, Math.hypot(F.vx, F.vz) / 12)); F.vx *= -0.15; F.vz *= -0.15; }
    }
  };
  let pitch: number, twist: number, roll: number, fly = 0, lieK = 0;
  if (F.landT < 0) {
    // in the air
    F.vy -= G * dt; F.h += F.vy * dt; move(1);
    F.pitch += F.wp * dt; F.twist += F.wt * dt; F.roll = Math.max(-0.7, Math.min(0.7, F.roll + F.wr * dt)); F.yaw += F.wy * dt;
    if ((F.h <= 0 && F.vy < 0) || e > D - 1.2) {
      const k = F.h <= 0 ? -F.vy : 0; F.h = 0;
      flingHooks.thud(p.x, p.z, Math.min(1, k / 9));
      if (k > 3.2 && F.bounces < 2) {
        // a bounce: some of the spin goes out of it every time
        F.bounces++; F.vy = k * BOUNCE; F.vx *= 0.55; F.vz *= 0.55; F.wp *= 0.45; F.wt *= 0.4; F.wr *= -0.5; F.wy *= 0.4;
      } else {
        // down for good: they settle flat, on the back or the front, whichever way they were nearest
        F.landT = e; F.p0 = wrap(F.pitch); F.t0 = F.twist; F.r0 = F.roll;
        F.pT = Math.abs(F.p0) <= Math.PI / 2 ? (F.p0 < 0 || (F.p0 === 0 && F.wp < 0) ? -FLAT : FLAT) : (F.p0 > 0 ? Math.PI - FLAT : -(Math.PI - FLAT));
        F.tT = Math.round(F.twist / Math.PI) * Math.PI;
        F.vy = 0;
      }
    }
    pitch = F.pitch; twist = F.twist; roll = F.roll; fly = 1;
  } else {
    // skidding to a stop on the street, then lying there
    const f = Math.exp(-dt * 4.2); F.vx *= f; F.vz *= f; move(1);
    const s = ramp(e - F.landT, 0, 0.28);
    lieK = s;
    pitch = F.p0 + (F.pT - F.p0) * s; twist = F.t0 + (F.tT - F.t0) * s; roll = F.r0 * (1 - s);
  }
  // getting back up over the last 0.9 s (never while still flying)
  const up = F.landT < 0 ? 0 : ramp(e, Math.max(F.landT + 0.4, D - 0.9), D);
  pitch *= 1 - up; twist = twist * (1 - up); roll *= 1 - up;
  // the tumble turns them about their middle, not their feet; on the ground the body rests on the street
  _q.setFromAxisAngle(_X, pitch).multiply(_qa.setFromAxisAngle(_Z, roll)).multiply(_qa.setFromAxisAngle(_Y, twist));
  _v.set(0, 1, 0).applyQuaternion(_q);
  const clear = 0.16 + (COM - 0.16) * Math.abs(_v.y);
  _v.set(0, COM, 0).applyQuaternion(_q);
  r.body.quaternion.copy(_q);
  r.body.position.set(-_v.x, clear + F.h - _v.y, -_v.z);
  r.root.position.y = 0;
  // arms and legs: flailing in the air, flung out on the ground, back in on the way up
  const w = 1 - up, ph = e * 13 + F.side;
  const air = fly * w, lay = (fly ? 0 : 1) * w;
  aL.rotation.set((-2.3 + Math.sin(ph) * 1.1) * air + (-0.5 + 0.2 * Math.sin(F.side * 3)) * lay, 0, rzL + (0.9 + Math.sin(ph * 0.7) * 0.4) * air + 1.25 * lay * lieK + 0.9 * lay * (1 - lieK));
  aR.rotation.set((-2.3 + Math.sin(ph + 2.1) * 1.1) * air + (-1.9 * (F.side > 0 ? 1 : 0.2)) * lay, 0, rzR - (0.9 + Math.cos(ph * 0.7) * 0.4) * air - 1.1 * lay);
  elbow(aL, (-0.6 + Math.sin(ph * 1.3) * 0.5) * air - 0.3 * lay); elbow(aR, (-0.6 + Math.cos(ph * 1.3) * 0.5) * air - 0.5 * lay);
  r.legL.rotation.set((Math.sin(ph * 0.9) * 0.9 - 0.3) * air + -0.35 * lay, 0, 0.25 * air + 0.12 * lay);
  r.legR.rotation.set((-Math.sin(ph * 0.9 + 0.8) * 0.8 + 0.2) * air + 0.15 * lay, 0, -0.2 * air - 0.1 * lay);
  if (head) {
    head.rotation.set(Math.sin(e * 9) * 0.35 * air, 0, 0);
    // on the ground a second later: the head comes up, shaking it off ("what just happened")
    if (!fly && e - F.landT > 0.8) head.rotation.y = Math.sin(e * 3.2) * 0.45 * w * ramp(e - F.landT, 0.8, 1.2);
  }
  return F.yaw;
}
