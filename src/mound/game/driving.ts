// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import * as THREE from 'three';
import { slopeAt } from '../terrain';
import { bridgeKeep, nearBridge } from '../bridge';
import { Input } from '../input';
import { Sound } from '../sound';
import { type Car } from '../traffic';
import { type Rig } from '../models';
import { AMMO, BLASTERS } from '../blasters';
import { rampAt } from '../stunts';
import { isBoat, isTwo } from '../vehicles';
import { specOf } from '../roster';
import { upY } from '../tumble';
import { type World, $, type Veh, type Contact, feelOf, HANDLING, type Jack } from './ctx';

export function installDriving(wld: World) {
  wld.wreckStep = wreckStep; wld.driveBy = driveBy; wld.driveCar = driveCar;
  function wreckStep(dt: number) {
    wld.canJunkStep(dt);
    for (let w = wld.wrecks.length - 1; w >= 0; w--) {
      const q = wld.wrecks[w]; q.t += dt;
      const k = Math.min(1, q.t / 0.45), ang = k * k * 1.48, slide = (1 - (1 - k) * (1 - k)) * 1.3;
      // tip over around the foot of the post, top toward (dx, dz)
      wld.wrA.set(q.dz, 0, -q.dx).normalize(); wld.wrR.makeRotationAxis(wld.wrA, ang);
      q.s.parts.forEach(([im, i], n) => {
        // around the foot, at the height it stands at (a settled copy's matrix carries the ground's height)
        const y0 = q.m0[0].elements[13];
        wld.wrM.makeTranslation(-q.s.x, -y0, -q.s.z).premultiply(wld.wrR).premultiply(new THREE.Matrix4().makeTranslation(q.s.x + q.dx * slide, y0 + 0.05 * k, q.s.z + q.dz * slide));
        im.setMatrixAt(i, wld.wrM.multiply(q.m0[n])); im.instanceMatrix.needsUpdate = true;
      });
      if (k >= 1) { for (const [im] of q.s.parts) im.computeBoundingSphere(); wld.wrecks.splice(w, 1); }
    }
    for (let b = wld.bits.length - 1; b >= 0; b--) {
      const q = wld.bits[b]; q.t += dt; q.vy -= 18 * dt;
      q.m.position.x += q.vx * dt; q.m.position.y += q.vy * dt; q.m.position.z += q.vz * dt;
      if (q.m.position.y < 0.02) { q.m.position.y = 0.02; q.vy *= -0.3; q.vx *= 0.6; q.vz *= 0.6; }
      q.m.rotation.x += q.vx * dt * 3; q.m.rotation.z += q.vz * dt * 3;
      if (q.t > 2.2) { wld.scene.remove(q.m); wld.bits.splice(b, 1); }
    }
  }
  let rammed = 0; wld.wipeout = false;
  wld.driveLook = 0; // -1 looking out the left window, 1 the right, 0 straight ahead
  // the blaster you're carrying, pointed out of a moving car: same water, same tank
  function driveBy(dt: number, look: number) {
    wld.fireT -= dt;
    // a few shots a frame if the frame was long, so the stream stays a stream on slow phones
    for (let k = 0; k < 4 && wld.fireT <= 0; k++) driveShot(look);
  }
  function driveShot(look: number) {
    if (wld.wpn < 0 || !wld.carried.includes(wld.wpn)) { wld.toast('NO BLASTER IN HAND', 'PICK ONE UP ON FOOT FIRST', 1400); wld.fireT = 1.5; return; }
    const b = BLASTERS[wld.wpn];
    if (wld.ammo[wld.wpn] <= 0) { wld.toast(`OUT OF ${AMMO[b.ammo].water}`, `GRAB ${AMMO[b.ammo].grab} OR HIT A MEMPHYS MACHINE`, 1800); Sound.sfx('drain', 0.3); wld.fireT = 1.5; return; }
    const c = wld.cur, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    // left of the car is (cos yaw, -sin yaw)
    const dx = look ? -look * Math.cos(c.yaw) : fx, dz = look ? look * Math.sin(c.yaw) : fz;
    const ox = c.x + (look ? dx * (c.model.width / 2 + 0.2) + fx * 0.3 : fx * (c.model.length / 2 - 0.4)), oz = c.z + (look ? dz * (c.model.width / 2 + 0.2) + fz * 0.3 : fz * (c.model.length / 2 - 0.4));
    const big = b.kind === 'gulp' || b.kind === 'cannon';
    wld.fireT += big ? 0.45 : b.kind === 'pack' ? 0.025 : 0.035;
    wld.ammo[wld.wpn]--;
    if (wld.isHeli(c)) { heliShot(c, big); wld.showWeapon(); return; }
    const sp = big ? 16 : 20;
    // the car's own speed carries the water along
    const vx = fx * c.v / sp, vz = fz * c.v / sp;
    if (big) { wld.water.shoot(ox, c.y + 1.35, oz, dx + vx, 0.15, dz + vz, sp, { ball: true, size: 0.3, spread: 0.01 }); Sound.sfx('throw', 0.45); }
    else wld.water.shoot(ox, c.y + 1.3, oz, dx + vx, 0.06, dz + vz, sp, { size: b.kind === 'sprinkler' ? 0.075 : 0.065, spread: b.kind === 'sprinkler' ? 0.12 : b.kind === 'triple' ? 0.06 : 0.02 });
    wld.showWeapon();
  }
  // out of the Skymane's nose: a long, flat stream that carries its speed. A helicopter within a narrow cone ahead pulls
  // the aim onto it (up or down too), so a dogfight is about flying, not fiddling
  function heliShot(c: Veh, big: boolean) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), ox = c.x + fx * 2.6, oz = c.z + fz * 2.6, oy = c.y + 0.9, sp = big ? 30 : 36;
    let dx = fx, dy = -0.04, dz = fz;
    let best = 0.4;
    for (const s of wld.SKY_H) {
      if (!s.g.visible || s.down) continue;
      const q = s.g.position, tx = q.x - ox, ty = q.y - oy, tz = q.z - oz, dh = Math.hypot(tx, tz), d = Math.hypot(dh, ty);
      if (d > 110 || d < 2) continue;
      const off = Math.acos(Math.max(-1, Math.min(1, (tx * fx + tz * fz) / (dh || 1))));
      if (off > best) continue;
      best = off; const t = d / sp; // lead it, and lift the aim for the drop
      const lx = tx + s.vx * t, lz = tz + s.vz * t, ly = ty + s.vyy * t + 0.5 * 9.8 * 0.3 * t * t, l = Math.hypot(lx, ly, lz) || 1;
      dx = lx / l; dy = ly / l; dz = lz / l;
    }
    const vx = fx * c.v / sp, vz = fz * c.v / sp;
    if (big) { wld.water.shoot(ox, oy, oz, dx + vx, dy, dz + vz, sp, { ball: true, size: 0.3, spread: 0.01, grav: 0.3 }); Sound.sfx('throw', 0.45); }
    else wld.water.shoot(ox, oy, oz, dx + vx, dy, dz + vz, sp, { size: 0.07, spread: 0.015, grav: 0.3 });
  }
  function driveCar(dt: number) {
    const car = wld.cur;
    const spec = specOf(car.model.style);
    const H = spec ? spec.h : HANDLING[car.model.style.kind] ?? HANDLING.sedan;
    const brakeK = spec?.h.brake ?? 1, loose = spec?.h.loose ?? 0;
    if (car === wld.trolley || car.model.root.userData.selfDriven) { Sound.squeal(0); return; }
    if (spec?.id === 'fieldhopper' && wld.flyPlane(car, dt)) { Sound.squeal(0); return; }
    if (wld.isHeli(car)) { wld.heliStep(car, dt); Sound.squeal(0); return; }
    const tiny = spec?.id === 'pocket-runner';
    const two = isTwo(car.model.style.kind), boat = isBoat(car.model.style.kind);
    // damage: a smoking engine is slower, a flat pulls to one side, a dead engine doesn't go at all
    const hurtK = car.dead ? 0 : car.dmg >= 70 ? 0.7 : car.dmg >= 40 ? 0.9 : 1;
    const top = car.model.top * (wld.maneMode > 0 ? 1.3 : 1) * hurtK * (car.flat >= 0 ? 0.8 : 1), acc = car.model.accel * hurtK;
    // in the air the wheels have nothing to push on
    // tipped over (on its side, roof, or up on two wheels rocking): the tires aren't on the road
    const off = !car.air && !!car.tumble && upY(car.roll, car.ap ?? 0) < 0.8;
    let tripAcc = 0;
    const thr = car.air || off ? 0 : Input.y, hand = !car.air && !off && Input.isDown('brake');
    const F = feelOf(car.model), v0 = car.v;
    const pull = car.flat >= 0 ? (car.model.wheels[car.flat].position.x > 0 ? -0.18 : 0.18) * Math.min(1, Math.abs(car.v) / 8) : 0;
    const steer = Math.max(-1, Math.min(1, Input.x + pull));
    // weight: a heavy ride gets up to speed slower and takes a long way to stop; a light one stops on a dime
    const stopK = F.mass < 1 ? 1.15 : 1 / Math.pow(F.mass, 0.85);
    if (car.dead) { if (thr > 0.3 && Math.random() < dt * 2) { Sound.sfx('whiff', 0.3, 0.6); wld.toast('ENGINE\'S DONE', 'THIS ONE ISN\'T GOING ANYWHERE. GRAB ANOTHER RIDE.', 1500); } }
    else if (thr > 0.05) car.v += (car.v < 0 ? 22 * stopK : acc * (F.mass > 3 ? 0.8 : 1) * (1 - Math.max(0, car.v) / (top * 1.05))) * thr * dt;
    if (thr < -0.05) car.v += (car.v > 0.5 ? -24 * brakeK * stopK : -7) * -thr * dt * (car.v > -8 ? 1 : 0) * (car.dead && car.v <= 0.5 ? 0 : 1);
    else if ((thr <= 0.05 || car.dead) && !car.air) car.v -= Math.sign(car.v) * Math.min(Math.abs(car.v), (car.dead ? 6 : 3.5 / Math.pow(F.mass, 0.3)) * dt);
    // the handbrake locks the back wheels: it scrubs some speed, but mostly it lets the tail go
    if (hand) car.v -= Math.sign(car.v) * Math.min(Math.abs(car.v), (Math.abs(car.v) > 9 ? 6 : 14) * stopK * dt);
    // (in the air nothing holds the speed back; spun round and landed backward it slides on and the tires drag it down)
    if (!car.air) { if (car.v < -8) car.v = Math.min(-8, car.v + 16 * dt); else car.v = Math.min(Math.max(top, 0.01), car.v); }
    // the wheel turns in at the ride's own pace: a scooter snaps, an 18-wheeler winds
    car.steer += (steer - car.steer) * Math.min(1, dt * F.steerIn);
    // the drift: pull the handbrake at speed and the back steps out; keep the gas in and steer into it to hold it
    const drift0 = car.drift ?? 0;
    let drift = drift0;
    if (hand && Math.abs(car.v) > 7 && !two && !boat) drift = 1;
    else drift = Math.max(0, drift - dt * (thr > 0.3 && Math.abs(car.lat) > 2 ? 0.7 : 2.6));
    car.drift = drift;
    const grip = car.air || off ? 0 : Math.min(1, Math.abs(car.v) / 5);
    const want = car.steer * (1.9 + drift * 1.1) * H.turn * grip / (1 + Math.abs(car.v) / (F.mass > 3 ? 26 : 40)) * Math.sign(car.v || 1);
    // the body has weight: it follows the wheels a beat behind (and a crash spin carries on until the tires catch it)
    car.spinT = Math.max(0, (car.spinT ?? 0) - dt);
    // in the air (off a ramp, a hop): GTA-style air control. Steer spins it flat, gas and brake pitch the nose down
    // and up, the handbrake held turns steer into a barrel roll. The car keeps flying the way it was going (it only
    // leans its line a little toward the steer); the landing sorts out how it comes down (Jack, 5 Dec 2026)
    const airCtl = car.air && !boat && !wld.flying.has(car);
    const rollIn = airCtl && Input.isDown('brake');
    const heavy = Math.max(1, Math.sqrt(F.mass));
    const airWant = airCtl ? (rollIn ? 0 : steer * (two ? 5 : 4.5) / heavy) : 0;
    const yawIn = car.spinT > 0 ? 1.4 + (1 - car.spinT) * 2 : airCtl ? 5 : F.yawIn * (car.air ? 0.15 : 1);
    car.yr = (car.yr ?? 0) + ((airCtl ? airWant : want) - (car.yr ?? 0)) * Math.min(1, dt * yawIn);
    const rate = car.yr;
    if (airCtl) {
      // keep the flight: the world velocity stays put while the body turns under it
      const s0 = Math.sin(car.yaw), c0 = Math.cos(car.yaw);
      let wx = s0 * car.v + c0 * car.lat, wz = c0 * car.v - s0 * car.lat;
      const sp = Math.hypot(wx, wz);
      // lean the line: a nudge to the right of travel for steer right (left of the car is (cos yaw, -sin yaw))
      if (sp > 1 && !rollIn) { const k = steer * 2.6 * dt / sp, nx = wx - wz * k, nz = wz + wx * k, s2 = Math.hypot(nx, nz) || 1; wx = nx * sp / s2; wz = nz * sp / s2; }
      car.yaw -= rate * dt;
      const s1 = Math.sin(car.yaw), c1 = Math.cos(car.yaw);
      car.v = wx * s1 + wz * c1; car.lat = wx * c1 - wz * s1;
      car.airYaw = (car.airYaw ?? 0) + rate * dt;
      // pitch: gas noses it down, brake pulls it up; it keeps turning a beat after you let go
      // (let go and it keeps turning, slowing: a flip or a roll you start, or one the lip gave it, carries on)
      if (Math.abs(Input.y) > 0.05) car.apv = (car.apv ?? 0) + (Input.y * 4.5 / heavy - (car.apv ?? 0)) * Math.min(1, dt * 5);
      else car.apv = (car.apv ?? 0) * Math.exp(-dt * 1.2);
      car.ap = (car.ap ?? 0) + car.apv * dt; car.airFlip = (car.airFlip ?? 0) + car.apv * dt;
    } else {
      car.yaw -= rate * dt;
      // the tires only hold so much: turning hands some of the speed to a sideways slide that the grip pulls back in.
      // the handbrake lets go of the back and the car swings around.
      car.lat += car.v * rate * dt;
    }
    // a loose rear end: on the throttle at speed the back lets go a little (muscle cars)
    const kick = loose * Math.max(0, thr) * Math.min(1, Math.max(0, car.v - 6) / 10);
    const hold = (9 * H.grip * (1 - kick * 0.6) * (1 - drift) + 1.4 * drift) * (car.flat >= 0 ? 0.75 : 1) * (1 - wld.wet * 0.35);
    if (kick > 0 && Math.abs(car.steer) > 0.3) car.lat += car.steer * kick * car.v * 0.35 * dt;
    if (off) {
      // sliding on its roof or side: the body scrapes to a stop
      const sp = Math.hypot(car.v, car.lat), k = sp > 0 ? Math.max(0, sp - 8 * dt) / sp : 0;
      car.v *= k; car.lat *= k;
    } else if (!airCtl && car.tumble) {
      // rocking after a bad landing and skidding sideways: the tires only grab so hard, and that grab tips it (tripAcc)
      const dl = Math.min(Math.abs(car.lat), Math.min(Math.abs(car.lat) * hold, 40) * dt);
      tripAcc = -Math.sign(car.lat) * dl / Math.max(dt, 1e-3); car.lat -= Math.sign(car.lat) * dl;
      car.v -= Math.sign(car.v) * Math.min(Math.abs(car.v), Math.abs(car.lat) * 0.12 * dt);
    } else if (!airCtl) {
      car.lat *= Math.exp(-dt * hold);
      // a slide scrubs speed, less so in a held drift (that's the fun of it)
      car.v -= Math.sign(car.v) * Math.min(Math.abs(car.v), Math.abs(car.lat) * (0.12 - drift * 0.07) * dt);
    }
    wld.save.drove += Math.abs(car.v) * dt;
    const ox = car.x, oz = car.z;
    car.x += (Math.sin(car.yaw) * car.v + Math.cos(car.yaw) * car.lat) * dt; car.z += (Math.cos(car.yaw) * car.v - Math.sin(car.yaw) * car.lat) * dt;
    // body roll on the springs: a car leans out of the turn (tall and heavy ones more), sways past and settles;
    // a bike leans into it
    if (airCtl) {
      // in the air the springs have nothing to push against: the roll is yours (handbrake + steer)
      // (the handbrake alone holds it level; let go of both and a roll carries on, slowing)
      if (rollIn) car.arv = (car.arv ?? 0) + (-steer * 5.5 / heavy - (car.arv ?? 0)) * Math.min(1, dt * 5);
      else car.arv = (car.arv ?? 0) * Math.exp(-dt * 1.2);
      car.roll += car.arv * dt; car.rv = 0; car.airRoll = (car.airRoll ?? 0) + car.arv * dt;
    } else if (car.tumble) wld.tipDrive(car, dt, steer, tripAcc);
    else if (two) car.roll += (car.steer * Math.min(1, Math.abs(car.v) / 9) * (car.model.style.kind === 'scooter' ? 0.5 : 0.42) - car.roll) * Math.min(1, dt * (car.model.style.kind === 'scooter' ? 10 : 6));
    else if (boat) car.roll += (car.steer * car.v / 40 - car.roll) * Math.min(1, dt * 3);
    else {
      const side = car.air ? 0 : -(car.v * rate + car.lat * 1.5) * 0.0065 * F.roll;
      const cap = 0.02 + 0.07 * F.roll, target = Math.max(-cap, Math.min(cap, side));
      const ks = 70 / F.mass, cs = 2 * Math.sqrt(ks) * 0.32;
      car.rv = (car.rv ?? 0) + ((target - car.roll) * ks - (car.rv ?? 0) * cs) * dt;
      car.roll += car.rv * dt;
    }
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
    // nose up on a ramp, nose following the arc in the air
    const slope = car.air ? Math.max(-0.5, Math.min(0.5, car.vy / Math.max(6, Math.abs(car.v)))) * 0.8 : (wld.groundAt(car.x + fx, car.z + fz) - wld.groundAt(car.x - fx, car.z - fz)) / 2;
    // the real ground's grade: uphill takes some speed, downhill gives some back (not on the water)
    if (!car.air && !boat) { const [gx, gz] = slopeAt(car.x, car.z); car.v -= (gx * fx + gz * fz) * 3.2 * dt * Math.min(1, Math.abs(car.v) / 2); }
    // squat and dive: the nose lifts as it pulls away and dips under the brakes, on springs, so it rocks back after
    const ud = car.model.root.userData;
    const accel = (car.v - v0) / Math.max(dt, 1e-3);
    const pTarget = car.air || boat || two ? 0 : Math.max(-0.06, Math.min(0.07, -accel * 0.0042 * F.squat * Math.sign(car.v || 1)));
    const kp = 90 / F.mass, cp = 2 * Math.sqrt(kp) * 0.38;
    let pBody = (ud.pBody as number | undefined) ?? 0;
    car.pv = (car.pv ?? 0) + ((pTarget - pBody) * kp - (car.pv ?? 0) * cp) * dt;
    pBody += car.pv * dt; ud.pBody = pBody;
    let gp = (ud.gp as number | undefined) ?? car.pitch;
    gp += ((two ? (thr > 0 && !car.dead ? -0.015 : hand || thr < 0 ? 0.03 : 0) * Math.min(1, Math.abs(car.v) / 10) : 0) - Math.atan(slope) - gp) * Math.min(1, dt * (car.air ? 3 : 10));
    ud.gp = gp;
    car.pitch = gp + pBody + (car.ap ?? 0);
    const half = car.model.length / 2 - 0.95;
    let hit = false, side = 0;
    // every touch this frame with a known surface: its normal (out of the thing, toward the car), where along the
    // car it was (s: + nose, - tail) and, for another ride, how heavy it is, how it's moving and how to shove it
    const contacts: Contact[] = [];
    const cLift = wld.liftOf(car.model.root, car.x, car.z);
    // the walls: probes down the middle of the body, each as wide as the car (a narrower one left the corners free to
    // cut into a building), and at speed in steps of under a meter, so a fast car can't skip past a wall's face and
    // get pushed out the far side of a thin building
    const probes = car.model.length > 9 ? [half, half / 3, -half / 3, -half] : car.model.length > 5.2 ? [half, 0, -half] : [half, -half];
    const pr = two ? 0.5 : tiny ? 0.3 : Math.max(1.05, Math.min(1.3, car.model.width / 2 + 0.05));
    if (!boat) {
      const tx = car.x, tz = car.z, nSub = Math.min(8, Math.max(1, Math.ceil(Math.hypot(tx - ox, tz - oz) / 0.7)));
      let bx = ox, bz = oz;
      for (let k = 1; k <= nSub; k++) {
        car.x = bx + (tx - ox) / nSub; car.z = bz + (tz - oz) / nSub;
        let hitNow = false;
        for (const s of probes) {
          const p = { x: car.x + fx * s, z: car.z + fz * s };
          // little street signs don't stop a ride: rolling through, it knocks them flat and keeps going (a bit slower)
          if (!tiny && Math.abs(car.v) > 2.5 && car.y + cLift < 1.5) for (const sp of wld.C.smash(p.x, p.z, two ? 0.5 : 1.05)) wld.knockProp(sp, car);
          const r = wld.C.resolve(p, pr, car.y + cLift);
          if (r.hit) { car.x += p.x - (car.x + fx * s); car.z += p.z - (car.z + fz * s); hit = true; hitNow = true; side = Math.max(side, 1 - Math.abs(r.nx * fx + r.nz * fz)); contacts.push({ nx: r.nx, nz: r.nz, s }); }
        }
        bx = car.x; bz = car.z;
        if (hitNow) break; // into the wall: the rest of this frame's travel goes nowhere
      }
    }
    for (const s of car.model.length > 9 ? [half, 0, -half] : [half, -half]) {
      // up on the I-40 bridge: its trucks and cars are solid, and the work zone's cones go flying
      if (wld.world.bridgeTraffic && !boat && wld.REAL && nearBridge(car.x, car.z)) {
        const ay = ((car.model.root.userData.standY as number | undefined) ?? 0) + car.y;
        const q = { x: car.x + fx * s, z: car.z + fz * s }, rad = two ? 0.5 : tiny ? 0.3 : 1.05;
        const bh = wld.world.bridgeTraffic.push(q, rad, ay);
        if (bh) { car.x += q.x - (car.x + fx * s); car.z += q.z - (car.z + fz * s); hit = true; side = Math.max(side, 1 - Math.abs(bh.nx * fx + bh.nz * fz)); contacts.push({ nx: bh.nx, nz: bh.nz, s, mass: 6 }); }
        if (s > 0) {
          const n = wld.world.bridgeTraffic.kick(q.x, q.z, rad + 0.6, fx * car.v, fz * car.v, ay);
          if (n) { car.v *= Math.pow(0.97, n); wld.shake = Math.max(wld.shake, 0.12); Sound.sfx('clang', 0.4, 0.8 + Math.random() * 0.3); }
        }
      }
    }
    // up on the I-40 bridge: the parapets, the median and the barricades at the Arkansas end
    if (wld.REAL && !boat && bridgeKeep(car, cLift, { x: ox, z: oz })) { hit = true; side = Math.max(side, 0.9); }
    // other cars: two circles each, front and back
    // (a long one, the trolley, the bus, a parked semi, gets a row of them down its whole length, so its middle and its
    // ends are as solid as a sedan's)
    const circles = (x: number, z: number, yaw: number, len = 0) => {
      if (len <= 6) return [[x + Math.sin(yaw) * 1.4, z + Math.cos(yaw) * 1.4], [x - Math.sin(yaw) * 1.4, z - Math.cos(yaw) * 1.4]];
      const half = len / 2 - 1, n = Math.ceil(half * 2 / 1.6), out: number[][] = [];
      for (let i = 0; i <= n; i++) { const s = -half + half * 2 * i / n; out.push([x + Math.sin(yaw) * s, z + Math.cos(yaw) * s]); }
      return out;
    };
    const mine = () => circles(car.x, car.z, car.yaw);
    // only what's at the car's level: up on the I-40 deck, Island Drive's traffic down on Mud Island under it isn't in
    // the way (it braked every car crossing over it), nor the other way round
    const myY = ((car.model.root.userData.standY as number | undefined) ?? 0) + car.y;
    const level = (o: THREE.Object3D, y = 0) => !wld.REAL || Math.abs(((o.userData.standY as number | undefined) ?? myY) + y - myY) < 2.5;
    const bump = (ox2: number, oz2: number, oyaw: number, onHit: () => void, other?: Omit<Contact, 'nx' | 'nz' | 's' | 'os'>, len = 0) => {
      if (car.y > 1.4 || Math.hypot(car.x - ox2, car.z - oz2) > 7 + Math.max(0, len / 2 - 2.4)) return;
      let k = 0;
      for (const [ax, az] of mine()) { let j = 0; for (const [bx, bz] of circles(ox2, oz2, oyaw, len)) {
        const dx = ax - bx, dz = az - bz, d = Math.hypot(dx, dz);
        if (d < 2.05 && d > 0.01) { car.x += (dx / d) * (2.05 - d); car.z += (dz / d) * (2.05 - d); hit = true; onHit(); if (other) contacts.push({ nx: dx / d, nz: dz / d, s: k ? -1.4 : 1.4, os: (bx - ox2) * Math.sin(oyaw) + (bz - oz2) * Math.cos(oyaw), ...other }); }
        j++;
      } k++; }
    };
    const hard = Math.abs(car.v) > 8;
    // a bike, a scooter, a Vespa won't stop a car, let alone a van: the ride plows through, the bike goes down and
    // the rider goes flying. Some get right back up; some lay there hurt with their money all over the street
    const plow = !isTwo(car.model.style.kind) && !tiny && !boat && car.y < 1.4 && Math.abs(car.v) > 3;
    const plowed = new Set<Car>();
    if (plow) for (const c of wld.traffic.cars) {
      if (!isTwo(c.model.style.kind) || Math.hypot(car.x - c.x, car.z - c.z) > 7 || !level(c.model.root)) continue;
      if (!mine().some(([ax, az]) => circles(c.x, c.z, c.yaw).some(([bx, bz]) => Math.hypot(ax - bx, az - bz) < 2.15))) continue;
      plowed.add(c);
      // shove the bike off to the side it was already on
      const fx2 = Math.sin(car.yaw), fz2 = Math.cos(car.yaw), side = Math.sign((c.x - car.x) * fz2 - (c.z - car.z) * fx2) || 1;
      c.x += fz2 * side * 2.2 * dt * Math.abs(car.v) * 0.4; c.z -= fx2 * side * 2.2 * dt * Math.abs(car.v) * 0.4;
      if (c.bump > 0) continue;
      c.bump = 1.2; c.speed = 0;
      const heavy = /truck|tow|van|boxy|suv|pickup/.test(car.model.style.kind);
      car.v *= heavy ? 0.94 : 0.86; wld.feelHit(0.4);
      Sound.sfx('crash', 0.5, 1.2);
      const rig = c.model.root.userData.riderRig as Rig | undefined;
      if (rig && c.model.root.userData.rider && !(c.spill ?? 0)) {
        const sgn = Math.sign(car.v) || 1, sp = Math.min(12, Math.abs(car.v) * 0.6 + 2);
        wld.addHeat(1.5);
        wld.spillRider(c, rig, false, { vx: (fx2 * sgn * 0.7 + fz2 * side * 0.7) * sp, vz: (fz2 * sgn * 0.7 - fx2 * side * 0.7) * sp, hurt: Math.random() < 0.45 || Math.abs(car.v) > 18 });
      } else if (!(c.spill ?? 0)) { c.spill = 6; }
    }
    for (const c of wld.traffic.cars) if (!plowed.has(c) && level(c.model.root)) bump(c.x, c.z, c.yaw, () => { if (hard && c.bump <= 0) { wld.addHeat(1); if (!c.aether) wld.say('DRIVER', wld.RAMMED[Math.floor(Math.random() * wld.RAMMED.length)], () => new THREE.Vector3(c.x, 2.4, c.z), 1800); } c.bump = 0.5; c.speed = 0; c.hold = Math.max(c.hold, hard ? 2.5 : 0); },
      { mass: feelOf(c.model).mass, oyaw: c.yaw, vx: Math.sin(c.yaw) * c.speed, vz: Math.cos(c.yaw) * c.speed, shove: (dvx, dvz, w) => wld.knockCar(c, dvx, dvz, w) }, c.model.length);
    // an 18-wheeler's trailer: a wall of a thing, it doesn't budge for you
    if (wld.realTraffic) for (const t of wld.realTraffic.trailers) if (level(t.car.model.root)) bump(t.x, t.z, t.yaw, () => { t.car.hold = Math.max(t.car.hold, hard ? 2 : 0); },
      { mass: 8, oyaw: t.yaw, vx: Math.sin(t.yaw) * t.car.speed, vz: Math.cos(t.yaw) * t.car.speed }, t.hl * 2);
    for (const u of wld.heat.units) if (level(u.model.root)) bump(u.x, u.z, u.yaw, () => { if (hard && !u.leave && performance.now() > rammed) { rammed = performance.now() + 1500; wld.addHeat(3); wld.say('OFFICER', 'THAT\'S A CITY VEHICLE!', () => new THREE.Vector3(u.x, 2.6, u.z), 1600); }
      // a knock takes its speed once; while the two stay touching it only bleeds off (cutting it to 30% every frame of
      // contact stopped it dead, then it pulled up into you again: the pulsing on your bumper)
      const nowT = performance.now(); if (nowT > (u.bumpT ?? 0)) { u.bumpT = nowT + 600; u.v *= hard ? 0.3 : 0.7; } else u.v *= Math.exp(-dt * 3); },
      { mass: 1.3, oyaw: u.yaw, vx: Math.sin(u.yaw) * u.v, vz: Math.cos(u.yaw) * u.v });
    for (const v of wld.vehicles) if (v !== car && v.model.root.visible && level(v.model.root, v.y)) bump(v.x, v.z, v.yaw, () => { if (!v.tumble) v.roll = 0.04; },
      v === wld.trolley || v.model.root.userData.selfDriven ? { mass: 6, oyaw: v.yaw, vx: Math.sin(v.yaw) * v.v, vz: Math.cos(v.yaw) * v.v } // it's on rails: you bounce off, it doesn't budge
        : { mass: feelOf(v.model).mass, oyaw: v.yaw, vx: 0, vz: 0, shove: (dvx, dvz, w) => wld.shoveParked(v, dvx, dvz, w) }, v.model.length);
    wld.clampMap(car);
    // boats stay in the pond (and off the dock); everything else stays out of it
    if (boat) {
      const q = { x: car.x, z: car.z };
      if (wld.riverBoat(car)) {
        // on the real map's river and harbor: the bank is a wall, front and back
        const fx2 = Math.sin(car.yaw) * car.model.length * 0.45, fz2 = Math.cos(car.yaw) * car.model.length * 0.45;
        if (!wld.world.waterAt!(car.x + fx2, car.z + fz2) || !wld.world.waterAt!(car.x - fx2, car.z - fz2)) { car.x = ox; car.z = oz; hit = true; side = 1; }
      } else if (wld.pondKeep(q, car.model.length / 2)) { car.x = q.x; car.z = q.z; hit = true; side = 1; }
      car.y = Math.sin(performance.now() / 500) * 0.05; car.air = false;
      if (Math.abs(car.v) > 6 && Math.random() < dt * 30) wld.water.shoot(car.x - Math.sin(car.yaw) * car.model.length / 2, 0.2, car.z - Math.cos(car.yaw) * car.model.length / 2, (Math.random() - 0.5) * 0.6, 1, (Math.random() - 0.5) * 0.6, 3 + Math.random() * 2, { npc: true, size: 0.07, spread: 0.4 });
    } else if (!car.air && !wld.flying.has(car) && wld.inWater(car.x + Math.sin(car.yaw) * car.model.length * 0.45 * Math.sign(car.v || 1), car.z + Math.cos(car.yaw) * car.model.length * 0.45 * Math.sign(car.v || 1), car.model.root)) {
      // the river and the lakes are a wall for anything with wheels (a bridge over them is fine)
      car.x = ox; car.z = oz; hit = true; side = 1; car.v *= -0.15;
      if (performance.now() > wld.splashSaid) { wld.splashSaid = performance.now() + 4000; Sound.sfx('splash', 0.5); wld.toast('THAT\'S THE RIVER', 'CARS DON\'T FLOAT. GRAB A BOAT AT THE LAUNCH.', 1400); }
    } else if (wld.pondPush(car, two ? 0.5 : 1.1) && !car.air) { hit = true; side = 1; if (car.y > 0.3 || Math.abs(car.v) > 8) { Sound.sfx('splash', 0.6); wld.toast('SPLASHDOWN!', 'CARS DON\'T FLOAT. THE BOATS ARE AT THE DOCK.', 1400); } }
    // ramps: drive up the slope; the side or the back of one is a wall
    let g = boat ? car.y : wld.groundAt(car.x, car.z);
    if (!boat && !car.air && g > car.y + 0.6) { car.x = ox; car.z = oz; hit = true; side = 1; g = wld.groundAt(ox, oz); }
    if (car.air) {
      car.vy -= 15 * dt; car.y += car.vy * dt; car.airT += dt;
      if (car.launch) car.launch.peak = Math.max(car.launch.peak ?? 0, car.y - g);
      if (car.y <= g) {
        const hard = -car.vy;
        car.y = g; car.air = false; car.vy = 0;
        if (hard > 13) { Sound.sfx('crash', Math.min(0.6, hard / 25)); wld.feelHit(Math.min(1, hard / 18)); wld.damage(car, (hard - 13) * 2.2 / H.tough); car.v *= 0.85; }
        else Sound.sfx('land', 0.5);
        wld.stuntLand(car, hard, wld.airLand(car, H.tough, hard));
      }
    } else if (boat) { /* floating */ } else if (car.y - g > 0.35) {
      // off the top of a ramp: keep the climb as lift, with a little extra for the fun of it
      car.air = true; car.vy = Math.max(0, car.climb) * 1.3; car.airT = 0;
      const a = rampAt(car.x - fx * 1.5, car.z - fz * 1.5);
      car.launch = { x: car.x, z: car.z, ramp: a ? a.r.id : -1 };
      if (wld.canTip(car)) {
        // square to the lip it flies level. Skewed across it, one side leaves first and it takes a roll that way; so
        // does a car going off with a wheel past the ramp's edge, or sliding sideways (the low side catches the lip)
        const rx = Math.cos(car.yaw), rz = -Math.sin(car.yaw);
        let kick = -car.lat * 0.12;
        if (a) {
          const R = a.r, qx = -R.dz, qz = R.dx, s = (car.x - R.x) * qx + (car.z - R.z) * qz;
          kick -= (rx * R.dx + rz * R.dz) * Math.abs(car.v) * 0.06;
          const over = Math.abs(s) + car.model.width / 2 - R.w / 2;
          if (over > 0) kick -= Math.sign(s) * (rx * qx + rz * qz) * Math.min(1, over / 0.8) * 2.5;
        }
        car.arv = (car.arv ?? 0) + kick + (Math.random() - 0.5) * 0.3 * Math.min(1, Math.abs(car.v) / 20);
      }
      Sound.sfx('boost', 0.4);
      if (wld.REAL && a && car === wld.cur && wld.mode === 'car') { wld.cineAt = performance.now(); wld.explore?.jumpTry(a.r.id); }
    } else {
      car.climb = car.climb * 0.5 + ((g - car.y) / Math.max(dt, 1e-3)) * 0.5;
      car.y = g;
    }
    if (hit) {
      const moved = Math.hypot(car.x - ox, car.z - oz) / Math.max(dt, 1e-3);
      // the hardest touch this frame: how fast the car was closing on it
      const rx = Math.cos(car.yaw), rz = -Math.sin(car.yaw); // the car's right... its +x side
      const wvx = fx * car.v + rx * car.lat, wvz = fz * car.v + rz * car.lat;
      let best: Contact | null = null, bvn = 0;
      for (const c of contacts) { const vn = (wvx - (c.vx ?? 0)) * c.nx + (wvz - (c.vz ?? 0)) * c.nz; if (vn < bvn) { bvn = vn; best = c; } }
      const impact = best ? -bvn + 0.2 * Math.max(0, Math.hypot(car.v, car.lat) + bvn) : Math.hypot(car.v, car.lat);
      if (impact > 7) { Sound.sfx('crash', Math.min(0.7, impact / 30)); wld.feelHit(Math.min(1, impact / 22), best ? best.nx : -fx, best ? best.nz : -fz); if (wld.run.on) wld.run.fresh = Math.max(0, wld.run.fresh - Math.min(15, impact / 2)); }
      if (impact > 24 && car === wld.cur) wld.autoClip('BIG CRASH');
      if (impact > 12) { wld.hurt((impact - 12) * 0.8); wld.react(car.x, car.z, null, wld.WHOA); }
      if (impact > 6) wld.damage(car, (impact - 6) * 2.4 / H.tough);
      if (impact > 13 && side > 0.5 && car.flat < 0 && !two && !boat && Math.random() < 0.3) wld.flatTire(car, -1);
      if (two && impact > 13) wld.wipeout = true;
      if (best) {
        // bounce and spin instead of stopping dead: the push along the normal comes back as a bounce (heavier rides
        // bounce less), the slide along the wall carries on, and a hit off-center swings the car around
        const e = (two ? 0.35 : 0.3) / Math.pow(F.mass, 0.35), mo = best.mass ?? Infinity;
        const share = mo === Infinity ? 1 : mo / (F.mass + mo); // how much of the hit this car takes
        const J = -(1 + e) * bvn;
        const tvx = wvx - bvn * best.nx, tvz = wvz - bvn * best.nz, tl = Math.hypot(tvx, tvz) || 1, fr = Math.max(0.55, 1 - 0.35 * (-bvn) / tl);
        const nvx = wvx + J * share * best.nx - tvx * (1 - fr), nvz = wvz + J * share * best.nz - tvz * (1 - fr);
        car.v = nvx * fx + nvz * fz; car.lat = nvx * rx + nvz * rz;
        // the spin: the push at the nose or the tail turns the car (a light ride spins a lot, a semi barely)
        const sx = fx * best.s, sz = fz * best.s, cross = sx * best.nz - sz * best.nx;
        const dw = Math.max(-3.2, Math.min(3.2, cross * J * share * 0.13 / Math.pow(F.mass, 0.6)));
        if (!two && !boat && Math.abs(dw) > 0.25) { car.yr = (car.yr ?? 0) + dw; car.spinT = Math.min(1, Math.abs(dw) / 2.4 + 0.25); }
        // and the other ride takes the rest of the shove, spinning by where along its length it got hit
        if (best.shove && mo !== Infinity) {
          const share2 = F.mass / (F.mass + mo), oy = best.oyaw ?? 0, os = best.os ?? 0;
          const ox2 = Math.sin(oy) * os, oz2 = Math.cos(oy) * os, c2 = ox2 * -best.nz - oz2 * -best.nx;
          best.shove(-J * share2 * best.nx, -J * share2 * best.nz, Math.max(-2.6, Math.min(2.6, c2 * J * share2 * 0.2 / Math.pow(mo, 0.6))));
        }
        if (impact > 6) wld.dentAt(car, car.x + sx - best.nx * (two ? 0.4 : car.model.width / 2), car.z + sz - best.nz * (two ? 0.4 : car.model.width / 2), best.nx, best.nz, Math.min(1, (impact - 6) / 16) / H.tough);
      } else {
        car.v = Math.sign(car.v) * Math.min(Math.abs(car.v) * 0.5, moved);
        car.lat *= 0.3;
      }
    }
    // spike strips at the roadblocks
    if (car.flat < 0 && wld.heat.strips.length && wld.heat.onStrip(car.x, car.z, 1)) wld.flatTire(car, 0);
    // tire squeal: sliding sideways, locking up under hard braking, or lighting them up off the line
    const slip = car.air || boat ? 0 : Math.max(
      (Math.abs(car.lat) - 2.2) / 9,
      thr < -0.6 && car.v > 9 ? (car.v - 9) / 18 : 0,
      thr > 0.85 && car.v > 0.5 && car.v < 7 && F.mass <= 1.5 ? 0.35 : 0,
      hand && Math.abs(car.v) > 5 ? 0.45 : 0);
    const sq = Math.min(1, Math.max(0, slip));
    Sound.squeal(sq, F.mass > 2 ? 0.7 : two ? 1.25 : 1);
    if (sq > 0.25 && drift0 < 0.5 && drift >= 1) Sound.sfx('skid', 0.35);
    wld.tireSmoke(car, sq, dt);
    const w = car.model.wheels;
    for (const wh of w) wh.rotation.x += (car.v * dt) / 0.38;
    // front wheels steer (the first ones built sit at the front)
    for (let i = 0; i < w.length; i++) if (w[i].position.z > 0) w[i].rotation.y = -car.steer * 0.45;
    car.model.brake.color.set(thr < -0.05 || hand ? '#ff2020' : '#8a1010');
    car.model.brake.emissiveIntensity = thr < -0.05 || hand ? 2.2 : 0.6;
    // the driver's door: floor it right after you get in and it swings open until you ease off
    car.doorT = Math.max(0, car.doorT - dt);
    if (two || boat) car.doorT = 0;
    if (car.doorT > 0 && thr > 0.6 && car.doorOpen === 0) car.doorOpen = 0.01;
    if (car.doorOpen > 0) {
      const easing = thr < 0.4 || Math.abs(car.v) < 2;
      car.doorOpen = easing ? Math.max(0, car.doorOpen - dt * 2.2) : Math.min(1, car.doorOpen + dt * 3);
      const flap = Math.sin(performance.now() / 55) * 0.12 * Math.min(1, Math.abs(car.v) / 8);
      car.door.visible = car.doorOpen > 0.02;
      car.door.rotation.y = -(car.doorOpen * 0.9 + (easing ? 0 : flap));
      if (car.doorOpen === 0) { car.door.visible = false; Sound.sfx('clang', 0.35, 0.8); }
    }
    Sound.engine(!car.dead, Math.min(1, Math.abs(car.v) / 26) * (car.dmg >= 70 ? 0.85 : 1), Math.abs(thr));
    $('mph').textContent = String(Math.round(Math.abs(car.v) * 2.237));
  }
}
