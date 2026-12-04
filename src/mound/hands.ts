// Mane's hands in a fight (Jack, 3 Dec 2026: a real punch, a real grip on the bat, a real swing).
// Mane's arms are rubber hoses with no elbow, so instead of bending them the moves here put each fist exactly where
// it should be: the arm turns from the shoulder to point at the spot, and the hose stretches or shortens a little to
// reach it, the way a cartoon arm does. Every move is written as fist positions and fist angles in the body's own
// space (+z ahead, +x his left), blended over the walk.
//   PUNCHES: a three-hit combo from a guard. A left jab, a right cross with the hips turned into it, a left hook that
//     comes round from the side. The other fist stays up by his face. Tap again during a punch to chain the next one.
//   THE BAT: carried up on the right shoulder; a swing loads back behind the head, comes round flat with the hips,
//     the left hand joins under the right on the handle, and it follows through around the left shoulder.
import * as THREE from 'three';
import { HAND_Y, HOSE_LEN, handOf, type Hand, type Rig } from './models';

const DOWN = new THREE.Vector3(0, -1, 0);
const SOCKET_Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const tq = new THREE.Quaternion(), tq2 = new THREE.Quaternion(), tm = new THREE.Matrix4();
const tv = new THREE.Vector3(), tx = new THREE.Vector3(), ty = new THREE.Vector3(), tz = new THREE.Vector3();
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const easeOut = (u: number) => 1 - (1 - u) ** 3;
const easeInOut = (u: number) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);

// back to how the hand hangs normally: the hose its own length, the socket where a blaster sits
export function relaxHand(h: Hand) {
  h.arm.rotation.y = 0; h.hose.scale.y = 1; h.glove.position.y = -HOSE_LEN;
  h.socket.position.set(0, HAND_Y, 0); h.socket.quaternion.copy(SOCKET_Q);
}
export function setFist(h: Hand, on: boolean, rake = 0) { h.fist.visible = on; h.glove.visible = !on; h.fist.rotation.x = rake; }

// put the fist at `at` (body space) turned so its knuckles face `knuckle` and the thumb side faces `thumb`; `w` blends
// it in over whatever pose the arm already has. exactY keeps the thumb axis exact (it's what a bat handle runs along)
export function reach(h: Hand, at: THREE.Vector3, knuckle: THREE.Vector3, thumb: THREE.Vector3, w = 1, exactY = false, maxK = 1.55) {
  if (w <= 0) return;
  tv.copy(at).sub(h.arm.position);
  const len = tv.length() || 1;
  const k = clamp((len - (-HAND_Y - HOSE_LEN)) / HOSE_LEN, 0.72, maxK); // the hose stretches to get there
  tq.setFromUnitVectors(DOWN, tv.divideScalar(len));
  h.arm.quaternion.slerp(tq, w);
  const kk = 1 + (k - 1) * w;
  h.hose.scale.y = kk; h.glove.position.y = -HOSE_LEN * kk; h.socket.position.y = HAND_Y - HOSE_LEN * (kk - 1);
  // the fist's own frame in body space, then into the arm's
  if (exactY) { ty.copy(thumb).normalize(); tz.copy(knuckle).addScaledVector(ty, -knuckle.dot(ty)); if (tz.lengthSq() < 1e-4) tz.set(0, 0, 1).addScaledVector(ty, -ty.z); tz.normalize(); }
  else { tz.copy(knuckle).normalize(); ty.copy(thumb).addScaledVector(tz, -thumb.dot(tz)); if (ty.lengthSq() < 1e-4) ty.set(0, 1, 0).addScaledVector(tz, -tz.y); ty.normalize(); }
  tx.crossVectors(ty, tz);
  tm.makeBasis(tx, ty, tz); tq2.setFromRotationMatrix(tm);
  tq2.premultiply(tq.copy(h.arm.quaternion).invert());
  h.socket.quaternion.copy(SOCKET_Q).slerp(tq2, w);
}

export type Punch = 'jab' | 'cross' | 'hook';
const PUNCHES: Record<Punch, { side: 'L' | 'R'; dur: number; hit: number; twist: number }> = {
  jab: { side: 'L', dur: 0.27, hit: 0.1, twist: -0.22 },
  cross: { side: 'R', dur: 0.33, hit: 0.12, twist: 0.42 },
  hook: { side: 'L', dur: 0.38, hit: 0.16, twist: -0.42 },
};
const ORDER: Punch[] = ['jab', 'cross', 'hook'];
// the guard: both fists up in front of the face, knuckles up and out
const GUARD = { L: v(0.19, 1.08, 0.43), R: v(-0.2, 1.05, 0.41) };
// the bat, carried on the shoulder and through the swing: [u, right fist, the way the bat points, hips]
type BatKey = [number, THREE.Vector3, THREE.Vector3, number];
// at rest the bat leans out over the right shoulder, wide of the hat brim (Jack, 4 Dec 2026: it went through the
// hat when it stood up straighter). Clear of a 0.46 m brim with the fat end of the barrel
const REST: BatKey = [0, v(-0.3, 0.92, 0.3), v(-0.58, 0.66, -0.47), 0];
const BAT_KEYS: BatKey[] = [
  REST, // on the shoulder
  [0.3, v(-0.3, 1.12, 0.36), v(0.15, 0.6, -0.8), -0.55], // loaded back behind the head
  [0.4, v(-0.26, 1.0, 0.42), v(-0.9, 0.12, 0.25), -0.3], // coming round flat, the barrel trailing
  [0.48, v(-0.03, 0.92, 0.46), v(0.3, 0.04, 1), 0.28], // through the hitting zone
  [0.68, v(0.12, 1.0, 0.4), v(0.85, 0.35, -0.4), 0.75], // wrapped round the left shoulder
  [1, REST[1], REST[2], 0],
];
export const BAT_DUR = 0.58, BAT_HIT = 0.27;
// the bat on somebody who's down: up over the head with both hands and straight down in front of him
const CHOP_KEYS: BatKey[] = [
  REST,
  [0.38, v(-0.1, 1.38, 0.22), v(0.05, 0.35, -0.95), -0.1], // up and back over the head
  [0.52, v(-0.06, 0.72, 0.5), v(0.05, -0.75, 0.66), 0.05], // down on them
  [0.72, v(-0.06, 0.74, 0.48), v(0.05, -0.7, 0.7), 0.05], // a beat there
  [1, REST[1], REST[2], 0],
];
export const CHOP_DUR = 0.62, CHOP_HIT = 0.32;
// a kick at somebody on the ground: the right leg draws back, then drives forward and down
export const KICK_DUR = 0.46, KICK_HIT = 0.21;

export class ManeMoves {
  punch: Punch | null = null; t = 0; private combo = -1; private comboUntil = 0; private queued = false; private hitDone = false;
  bat = -1; // seconds into a bat swing (-1: not swinging)
  chop = false; // the swing in progress is the one down at the ground
  kick = -1; // seconds into a kick (-1: not kicking)
  private kickHitDone = false;
  private batHitDone = false;
  guard = 0; // how far up the guard is
  private guardHold = 0;
  private clock = 0;
  get busy() { return !!this.punch || this.bat >= 0 || this.kick >= 0; }

  // a punch button press: starts the next punch in the combo, or lines it up if one is already going
  press() {
    if (this.punch) { if (this.t / PUNCHES[this.punch].dur > 0.35) this.queued = true; return; }
    this.next();
  }
  private next() {
    this.combo = this.clock < this.comboUntil ? (this.combo + 1) % ORDER.length : 0;
    this.punch = ORDER[this.combo]; this.t = 0; this.hitDone = false; this.queued = false;
  }
  swing(down = false) { if (this.bat < 0) { this.bat = 0; this.batHitDone = false; this.chop = down; return true; } return false; }
  // a kick, for somebody on the ground (in place of a punch)
  kickNow() { if (this.kick >= 0 || this.punch) return false; this.kick = 0; this.kickHitDone = false; return true; }

  // time passes; returns the punch that lands this frame, and whether the bat connects this frame
  step(dt: number): { landed: Punch | null; batHit: boolean; kicked: boolean } {
    this.clock += dt;
    let landed: Punch | null = null, batHit = false, kicked = false;
    if (this.kick >= 0) {
      this.kick += dt; this.guardHold = 1.1;
      if (!this.kickHitDone && this.kick >= KICK_HIT) { this.kickHitDone = true; kicked = true; }
      if (this.kick >= KICK_DUR) this.kick = -1;
    }
    if (this.punch) {
      const P = PUNCHES[this.punch];
      this.t += dt;
      if (!this.hitDone && this.t >= P.hit) { this.hitDone = true; landed = this.punch; }
      // chain on the way back so the combo flows; the guard holds a beat after the last one
      if (this.t >= P.dur * (this.queued ? 0.72 : 1)) { this.comboUntil = this.clock + 0.45; this.punch = null; if (this.queued) this.next(); }
      this.guardHold = 1.1;
    }
    if (this.bat >= 0) {
      this.bat += dt;
      if (!this.batHitDone && this.bat >= (this.chop ? CHOP_HIT : BAT_HIT)) { this.batHitDone = true; batHit = true; }
      if (this.bat >= (this.chop ? CHOP_DUR : BAT_DUR)) { this.bat = -1; this.chop = false; }
    }
    this.guardHold -= dt;
    this.guard = clamp(this.guard + (this.guardHold > 0 ? dt * 12 : -dt * 4), 0, 1);
    return { landed, batHit, kicked };
  }
  cancel() { this.kick = -1; this.chop = false; this.punch = null; this.bat = -1; this.queued = false; this.guard = 0; this.guardHold = 0; }

  // the fists: the guard and the punch in it. Run after the walk has posed the arms
  posePunch(m: Rig) {
    const L = handOf(m.armL), R = handOf(m.armR);
    const g = easeInOut(this.guard);
    if (g <= 0 && !this.punch && this.kick < 0) return false;
    const guardOf = (h: Hand, at: THREE.Vector3, w: number) => reach(h, at, v(-h.side * 0.25, 0.75, 0.6), v(-h.side * 0.8, 0.2, -0.5), w);
    let twist = 0, lunge = 0;
    const hand = this.punch ? PUNCHES[this.punch].side : null;
    if (hand !== 'L') guardOf(L, GUARD.L, g);
    if (hand !== 'R') guardOf(R, GUARD.R, g);
    if (this.punch) {
      const P = PUNCHES[this.punch], u = clamp(this.t / P.dur, 0, 1);
      // out fast, a beat at full reach, then back to the guard
      const a = P.hit / P.dur, ext = u < a ? easeOut(u / a) : u < a + 0.12 ? 1 : 1 - easeInOut((u - a - 0.12) / (1 - a - 0.12));
      const h = P.side === 'L' ? L : R, s = h.side, G = P.side === 'L' ? GUARD.L : GUARD.R;
      let at: THREE.Vector3, kn: THREE.Vector3, th: THREE.Vector3;
      if (this.punch === 'hook') {
        // round from the side: out wide, then across the front, the fist turned thumb up
        const wide = v(0.55, 1.04, 0.2), end = v(0.2, 1.02, 0.47);
        const p = u < a ? u / a : 1;
        const arc = new THREE.Vector3().lerpVectors(wide, end, easeOut(p)).add(v(0, 0, Math.sin(Math.PI * easeOut(p)) * 0.2));
        at = new THREE.Vector3().lerpVectors(G, arc, u < a ? Math.min(1, ext * 1.6) : ext);
        kn = v(-0.9, 0, 0.6); th = v(0, 1, 0);
      } else {
        // straight down the line, the fist turned palm down at the end
        const out = P.side === 'L' ? v(0.15, 1.0, 0.56) : v(-0.22, 1.0, 0.56);
        at = new THREE.Vector3().lerpVectors(G, out, ext);
        kn = v(-s * 0.15, 0.05, 1); th = v(-s, 0.6 * (1 - ext), 0);
      }
      reach(h, at, kn, th, 1);
      twist = P.twist * ext; lunge = ext;
    }
    if (this.kick >= 0) {
      // drawn back, then driven forward and down at whoever's on the ground; he leans back over it, guard up
      const u = clamp(this.kick / KICK_DUR, 0, 1), a = KICK_HIT / KICK_DUR;
      const leg = u < a * 0.6 ? 0.75 * easeOut(u / (a * 0.6)) : u < a ? 0.75 - 1.85 * easeOut((u - a * 0.6) / (a * 0.4)) : -1.1 * (1 - easeInOut((u - a) / (1 - a)));
      m.legR.rotation.x = leg; m.legL.rotation.x = 0.12 * Math.min(1, u * 3);
      const lean = u < a ? -0.05 - 0.18 * (u / a) : -0.23 * (1 - easeInOut((u - a) / (1 - a)));
      m.body.rotation.x += lean; twist += 0.12 * Math.sin(Math.PI * u);
    }
    // the hips and shoulders turn into it and he leans in
    m.body.rotation.y += twist; m.body.rotation.x += 0.1 * lunge + 0.05 * g; m.body.position.z = 0.07 * lunge;
    return true;
  }

  // the bat: on the shoulder, or partway through a swing. Returns the bat's direction in body space
  poseBat(m: Rig) {
    const L = handOf(m.armL), R = handOf(m.armR);
    const KEYS = this.chop ? CHOP_KEYS : BAT_KEYS;
    const u = this.bat < 0 ? 0 : clamp(this.bat / (this.chop ? CHOP_DUR : BAT_DUR), 0, 1);
    let i = 0; while (i < KEYS.length - 2 && u > KEYS[i + 1][0]) i++;
    const A = KEYS[i], B = KEYS[i + 1], k = easeInOut(clamp((u - A[0]) / (B[0] - A[0]), 0, 1));
    const at = new THREE.Vector3().lerpVectors(A[1], B[1], k);
    const dir = new THREE.Vector3().lerpVectors(A[2], B[2], k).normalize();
    const twist = A[3] + (B[3] - A[3]) * k;
    // knuckles: up-ish when the bat's flat, forward when it stands up
    const kn = v(0, 1 - Math.abs(dir.y), Math.abs(dir.y) + 0.2);
    reach(R, at, kn, dir, 1, true);
    // the left hand comes onto the handle under the right for the swing
    const both = this.bat < 0 ? 0 : clamp(Math.min((u - 0.08) / 0.15, (0.9 - u) / 0.15), 0, 1);
    if (both > 0) reach(L, at.clone().addScaledVector(dir, -0.13), kn, dir, both, true);
    m.body.rotation.y += twist; m.body.rotation.x += this.bat < 0 ? 0 : (this.chop ? 0.2 : 0.08) * Math.sin(Math.PI * u);
    return { dir, both };
  }
}

// ---------- swimming (Jack, 3 Dec 2026: a bouncy, cartoony stroke). Moving: a big frog stroke. Both gloves shoot out
// ahead together, sweep wide, pull back to the chest, and the legs frog-kick on the pull, so he surges, bobs up out
// of the water and pitches with every stroke. Stopped: treading water upright, gloves paddling little circles in
// turn and the legs pedaling. `ph` runs 0..1 per stroke
type SwimKey = [number, THREE.Vector3];
const STROKE: SwimKey[] = [
  // (body space while he lies in the water: +y is ahead, +z is down into it, -z up out of it)
  [0, v(0.2, 1.0, 0.3)], // tucked under the chest
  [0.28, v(0.14, 1.58, -0.08)], // shot out ahead together, over the top of the water
  [0.52, v(0.74, 1.28, -0.04)], // swept out wide
  [0.78, v(0.52, 0.82, 0.22)], // pulled back under, past the shoulders
  [1, v(0.2, 1.0, 0.3)],
];
export function swimSurge(ph: number) { return ph > 0.52 && ph < 0.9 ? Math.sin(((ph - 0.52) / 0.38) * Math.PI) : 0; }
export function poseSwim(m: Rig, ph: number, moving: number, t: number) {
  const L = handOf(m.armL), R = handOf(m.armR);
  const st = moving;
  // the stroke
  let i = 0; while (i < STROKE.length - 2 && ph > STROKE[i + 1][0]) i++;
  const A = STROKE[i], B = STROKE[i + 1], k = easeInOut(clamp((ph - A[0]) / (B[0] - A[0]), 0, 1));
  const sp = new THREE.Vector3().lerpVectors(A[1], B[1], k);
  // treading: little circles out front, the two hands half a turn apart
  const tr = (side: number) => { const a = t * 6.5 + (side > 0 ? 0 : Math.PI); return v(side * (0.34 + Math.cos(a) * 0.08), 0.98 + Math.sin(a) * 0.07, 0.36 + Math.cos(a) * 0.05); };
  for (const [h, side] of [[L, 1], [R, -1]] as const) {
    const at = new THREE.Vector3(side * sp.x, sp.y, sp.z).multiplyScalar(st).add(tr(side).multiplyScalar(1 - st));
    // palms push back through the water: knuckles leading out, then the palm turned back on the pull
    const pulling = st > 0.5 && ph > 0.5 && ph < 0.85;
    reach(h, at, pulling ? v(side * 0.6, -0.8, 0) : v(0, 1, 0.2), v(-side, 0, 0.3), 1);
  }
  // the frog kick: legs drawn up and out on the reach, snapped back together on the pull
  const kick = ph < 0.45 ? easeInOut(ph / 0.45) : 1 - easeOut(clamp((ph - 0.5) / 0.2, 0, 1));
  const ped = Math.sin(t * 7);
  m.legL.rotation.x = st * (-0.9 * kick + 0.25) + (1 - st) * ped * 0.5; m.legR.rotation.x = st * (-0.9 * kick + 0.25) - (1 - st) * ped * 0.5;
  m.legL.rotation.z = st * 0.7 * kick + 0.1; m.legR.rotation.z = -st * 0.7 * kick - 0.1;
  // the body: lying into it and pitching with each stroke, bobbing up as the pull drives him on; upright when treading
  const surge = swimSurge(ph);
  // (lying in it he floats up so his back and the strokes break the surface)
  m.body.rotation.x = st * (1.2 - 0.25 * surge + 0.08 * Math.sin(ph * Math.PI * 2)) + (1 - st) * (0.18 + Math.sin(t * 3.2) * 0.05);
  m.body.rotation.z = (1 - st) * Math.sin(t * 2.1) * 0.06;
  m.body.position.y = st * (0.52 + 0.12 * surge) + (1 - st) * Math.sin(t * 3.2) * 0.05;
}
