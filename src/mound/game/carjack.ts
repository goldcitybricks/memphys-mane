// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import * as THREE from 'three';
import { footprint } from '../realtraffic';
import { bridgeOpen, STOP } from '../bridge';
import { SEMI_DOOR_Z, type BridgeRide } from '../bridgetraffic';
import { Sound } from '../sound';
import { type Car } from '../traffic';
import { animateWalk, makePerson, type Rig } from '../models';
import { reach } from '../hands';
import { alongPath, giveWay, HEAT_TITLES, type Officer, type Unit } from '../heat';
import { FAMILY_NAMES, isBoat, isTwo } from '../vehicles';
import { type World, $, writeSave, type Veh, type Back } from './ctx';

export function installCarjack(wld: World) {
  wld.nearestCar = nearestCar; wld.takeRide = takeRide; wld.takeBridge = takeBridge; wld.runOver = runOver; wld.downStep = downStep; wld.carHitsMane = carHitsMane; wld.jackStep = jackStep; wld.backStep = backStep; wld.takeCruiser = takeCruiser;
  // ---------- cars: Big Blue, parked cars, or anybody's (they hand you the keys)
  function nearestCar(): { c: Veh | Car; d: number } | null {
    let best: { c: Veh | Car; d: number } | null = null;
    // only what's at his level: up on a roof, not the cars down in the street (nor, down there, the Skymane up top)
    const myY = wld.liftOf(wld.mane.root, wld.P.x, wld.P.z) + wld.P.y;
    const level = (o: THREE.Object3D, y = 0) => !wld.REAL || Math.abs(wld.liftOf(o, o.position.x, o.position.z) + y - myY) < 2.6;
    for (const v of wld.vehicles) { if (wld.back?.st === 'flee' && wld.back.v === v) continue; if (v.model.root.userData.selfDriven) continue; if (v === wld.heli.v && (wld.heli.sunk || v.y > 1)) continue; if (myY > 2 && !level(v.model.root, v.y)) continue; const d = Math.hypot(wld.P.x - v.x, wld.P.z - v.z); if (d < 3.8 && (!best || d < best.d)) best = { c: v, d }; }
    for (const c of wld.traffic.cars) { if (myY > 2 && !level(c.model.root)) continue; const d = Math.hypot(wld.P.x - c.x, wld.P.z - c.z); if (d < 3.8 && (!best || d < best.d)) best = { c, d }; }
    return best;
  }
  function takeRide(c: Car) {
    const semi = !!wld.realTraffic?.isSemi(c); wld.realTraffic?.unhitch(c); // an 18-wheeler off Lamar: bolted into one ride
    wld.traffic.remove(c);
    (c.model.root.userData.rider as THREE.Object3D | undefined)?.removeFromParent(); c.model.root.userData.rider = undefined;
    const v = wld.addVeh(c.model, c.x, c.z, c.yaw, c.model.style.name ?? FAMILY_NAMES[c.model.style.kind]); wld.save.rides++;
    v.taken = performance.now();
    if (semi) { v.door.position.set(c.model.width / 2 - 0.02, 2.0, SEMI_DOOR_Z); v.door.scale.set(1, 1.6, 1.2); } // the cab door, way up front
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    if (c.aether) wld.say('AETHERCAR', wld.AETHER_RIDE[wld.rIdx++ % wld.AETHER_RIDE.length], () => new THREE.Vector3(v.x, 2.4, v.z), 2600);
    else if (c.spill) { c.spill = 0; c.model.root.rotation.z = 0; c.model.root.position.y = 0; } // a bike lying in the road: its rider is still picking themselves up
    else {
      // Mane yanks the driver out of the door he's standing at; they land on the pavement past him (jackStep)
      const rig = makePerson(Math.floor(Math.random() * 9999));
      const dp = wld.doorPos(v), ox = dp.x - v.x, oz = dp.z - v.z, ol = Math.hypot(ox, oz) || 1;
      const dx = v.x + (ox / ol) * 3.3 - fx * 0.9, dz = v.z + (oz / ol) * 3.3 - fz * 0.9;
      rig.root.position.set(v.x + (ox / ol) * 0.4, 0.25, v.z + (oz / ol) * 0.4); wld.scene.add(rig.root);
      Sound.sfx('select', 0.4);
      wld.traffic.spawn(wld.P.x, wld.P.z); pruneBorrowed(v);
      startJack(v, rig, dx, dz, null, (inCar) => {
        // some drivers fight for it (club cars always do): they come after you with a water gun (crews.ts)
        if (wld.crews.jacked(c.model, rig, dx, dz)) return;
        // back on the sidewalk with everybody else (and, now and then, back for the ride first: comeBack)
        const walkOff = (knockX: number, knockZ: number, line: string | null) => {
          const x = rig.root.position.x, z = rig.root.position.z;
          const side = (c.road.axis === 'x' ? Math.sign(z - c.road.c) : Math.sign(x - c.road.c)) as 1 | -1;
          const ped = wld.traffic.addPed(rig, c.road, side || 1, x, z);
          if (!Number.isNaN(knockX)) wld.traffic.knock(ped, knockX, knockZ);
          if (line) wld.say('DRIVER', line, () => new THREE.Vector3(ped.x, 2.4, ped.z), 3000);
        };
        if (inCar && comeBack(v, rig, walkOff)) return;
        walkOff(inCar ? v.x : wld.P.x, inCar ? v.z : wld.P.z, wld.RIDE[wld.rIdx++ % wld.RIDE.length]);
      });
      return;
    }
    Sound.sfx('select', 0.4);
    // keep the streets busy, and don't let borrowed cars pile up
    wld.traffic.spawn(wld.P.x, wld.P.z);
    pruneBorrowed(v);
    wld.enterCar(v);
  }
  // the I-40 bridge's trucks and cars: same deal as anybody's, the driver comes out the door and the ride is yours
  function takeBridge(h: BridgeRide) {
    const t = wld.world.bridgeTraffic!.take(h);
    const v = wld.addVeh(t.model, t.x, t.z, t.yaw, t.model.style.name ?? FAMILY_NAMES[t.model.style.kind]); wld.save.rides++;
    v.taken = performance.now();
    if (h.semi) { v.door.position.set(t.model.width / 2 - 0.02, 2.0, SEMI_DOOR_Z); v.door.scale.set(1, 1.6, 1.2); } // the cab door, way up front
    const fx = Math.sin(t.yaw), fz = Math.cos(t.yaw);
    const rig = makePerson(Math.floor(Math.random() * 9999));
    const dp = wld.doorPos(v), ox = dp.x - v.x, oz = dp.z - v.z, ol = Math.hypot(ox, oz) || 1, f = (t.model.root.userData.doorZ as number | undefined) ?? 0;
    const dx = v.x + (ox / ol) * (t.model.width / 2 + 2.4) + fx * (f - 0.9), dz = v.z + (oz / ol) * (t.model.width / 2 + 2.4) + fz * (f - 0.9);
    rig.root.position.set(dp.x - (ox / ol) * 1.1, 0.25, dp.z - (oz / ol) * 1.1); rig.root.userData.standY = t.y; wld.scene.add(rig.root);
    Sound.sfx('select', 0.4);
    pruneBorrowed(v);
    startJack(v, rig, dx, dz, null, () => {
      wld.say(h.semi ? 'TRUCKER' : 'DRIVER', (h.semi ? wld.BRIDGE_TRUCKER : wld.RIDE)[wld.rIdx++ % (h.semi ? wld.BRIDGE_TRUCKER : wld.RIDE).length], () => new THREE.Vector3(rig.root.position.x, 2.4, rig.root.position.z), 3000);
      setTimeout(() => rig.root.removeFromParent(), 9000);
    });
  }
  // ---------- run over: traffic doesn't stop for Mane on foot. A car at speed sends him over the hood, he lands on
  // his back, lies there a second and gets up (shaken, a bit thirstier)
  const DOWN = 2.1; wld.DOWN = DOWN;
  wld.downT = 0; let downSpin = 0, downLanded = false, downSafe = 0;
  const downV = { x: 0, z: 0 }; wld.downV = downV;
  function runOver(vx: number, vz: number, sp: number, now: number, quiet = false) {
    if (wld.mode !== 'foot' || wld.downT > 0 || now < downSafe || wld.swimming || wld.bust.on || wld.jack) return; // mid-carjack he's at the door, out of the lane
    if (wld.wheelOpen) wld.closeWheel(false);
    const l = Math.hypot(vx, vz) || 1, s = Math.max(4, sp), push = 2.5 + s * 0.4;
    wld.downT = DOWN; downSpin = 0; downLanded = false; downSafe = now + DOWN * 1000 + 1500;
    downV.x = (vx / l) * push; downV.z = (vz / l) * push;
    wld.P.yaw = Math.atan2(-vx, -vz); // facing the bumper: over backward
    wld.P.vy = 3.5 + Math.min(6, s * 0.25); wld.P.grounded = false;
    wld.hurt(Math.round(5 + s * 0.6)); wld.shake = Math.max(wld.shake, Math.min(0.8, 0.25 + s / 40));
    Sound.sfx('tonk', 0.9, 0.45); Sound.sfx('crash', 0.35, 1.3);
    if (quiet) return;
    wld.say('MANE', wld.RUN_OVER[Math.floor(Math.random() * wld.RUN_OVER.length)], () => wld.headPos(wld.mane.root, 2), 1300);
    if (now > runOverSaid) { runOverSaid = now + 30000; wld.toast('RUN OVER!', 'TRAFFIC DOESN\'T STOP FOR YOU. LOOK BOTH WAYS, MANE.', 1800); }
  }
  let runOverSaid = 0;
  function downStep(dt: number) {
    wld.downT -= dt;
    const e = DOWN - wld.downT;
    if (!wld.P.grounded) downSpin += dt * 9; // tumbling backward through the air
    else if (!downLanded && e > 0.1) { downLanded = true; Sound.sfx('land', 0.6, 0.7); wld.shake = Math.max(wld.shake, 0.2); }
    let tilt: number;
    if (!downLanded) tilt = -Math.min(1.45, e * 7) - downSpin;
    else if (wld.downT > 0.55) tilt = -1.45;
    else { const k = 1 - Math.max(0, wld.downT) / 0.55; tilt = -1.45 * (1 - k) * (1 - k); }
    // a full somersault in the air lands him on his back: keep the angle in one turn
    if (downLanded) downSpin = 0;
    wld.mane.body.rotation.x = tilt;
    // on his back the can's axis is at the body's origin: up by its radius so none of him sinks into the ground
    wld.mane.body.position.y = downLanded ? 0.38 * Math.sin(-tilt) : 0.3;
    const sprawl = downLanded && wld.downT > 0.55;
    wld.mane.armL.rotation.x = sprawl ? -2.7 + Math.sin(e * 9) * 0.2 : -2.4; wld.mane.armR.rotation.x = sprawl ? -2.7 - Math.sin(e * 9) * 0.2 : -2.4;
    wld.mane.legL.rotation.x = sprawl ? -0.25 : -0.6; wld.mane.legR.rotation.x = sprawl ? 0.1 : 0.4;
    wld.guns.forEach((g) => (g.visible = false));
    if (wld.downT <= 0) { wld.downT = 0; wld.mane.body.rotation.x = 0; wld.mane.body.position.y = 0; wld.showWeapon(); }
  }
  // city traffic at speed into Mane on foot (the same street level, not a road under the bridge he's standing on)
  function carHitsMane(now: number) {
    if (wld.mode !== 'foot' || wld.downT > 0 || now < downSafe || wld.swimming) return;
    const my = ((wld.mane.root.userData.standY as number | undefined) ?? 0) + wld.P.y;
    for (const c of wld.traffic.cars) {
      if (c.speed < 3 || (c.x - wld.P.x) ** 2 + (c.z - wld.P.z) ** 2 > 100) continue;
      if (Math.abs(((c.model.root.userData.standY as number | undefined) ?? 0) - my) > 2) continue;
      const [hl, hw] = footprint(c.model), fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), dx = wld.P.x - c.x, dz = wld.P.z - c.z;
      if (Math.abs(dx * fx + dz * fz) > hl + 0.42 || Math.abs(dx * fz - dz * fx) > hw + 0.42) continue;
      runOver(fx * c.speed, fz * c.speed, c.speed, now);
      if (Math.hypot(c.x - wld.P.x, c.z - wld.P.z) < 30) setTimeout(() => wld.say('DRIVER', wld.HIT_DRIVER[Math.floor(Math.random() * wld.HIT_DRIVER.length)], () => new THREE.Vector3(c.x, 2.4, c.z), 1600), 500);
      return;
    }
  }
  function pruneBorrowed(v: Veh) {
    const borrowed = wld.vehicles.filter((o) => !o.home && o.taken > 0).sort((a, b) => a.taken - b.taken);
    while (borrowed.length > 5) { const o = borrowed.shift()!; if (o === v) continue; wld.scene.remove(o.model.root); wld.vehicles.splice(wld.vehicles.indexOf(o), 1); }
  }
  wld.jack = null;
  function startJack(v: Veh, rig: Rig | null, ex: number, ez: number, o: Officer | null, after: ((inCar: boolean) => void) | null) {
    const dp = wld.doorPos(v), ox = dp.x - v.x, oz = dp.z - v.z, ol = Math.hypot(ox, oz) || 1;
    const mx = v.x + (ox / ol) * 2.1, mz = v.z + (oz / ol) * 2.1;
    const sx = rig ? rig.root.position.x : v.x, sz = rig ? rig.root.position.z : v.z;
    const noDoor = isTwo(v.model.style.kind) || isBoat(v.model.style.kind);
    wld.jack = { t: 0, dur: rig ? 0.95 : 0.45, v, rig, sx, sz, ex, ez, o, after, mx, mz, yaw: Math.atan2(v.x - mx, v.z - mz) };
    if (!noDoor) { v.door.visible = true; v.door.rotation.y = 0; }
    Sound.sfx('clang', 0.3, 1.2);
  }
  function jackStep(dt: number) {
    const j = wld.jack!; j.t += dt;
    const k = Math.min(1, j.t / j.dur), v = j.v;
    const noDoor = isTwo(v.model.style.kind) || isBoat(v.model.style.kind);
    // step in to the door, facing the car
    const step = Math.min(1, j.t / 0.18);
    wld.P.x += (j.mx - wld.P.x) * step; wld.P.z += (j.mz - wld.P.z) * step; wld.P.yaw = j.yaw;
    wld.mane.root.position.set(wld.P.x, wld.P.y, wld.P.z); wld.mane.root.rotation.set(0, wld.P.yaw, 0);
    if (!noDoor) v.door.rotation.y = -Math.min(1, j.t / 0.2) * 0.95;
    // arms: reach in (0-0.3), then the big two-handed haul back over the shoulder
    const reach = j.rig ? 0.3 : 0.6;
    const pull = j.rig ? Math.max(0, Math.min(1, (k - reach) / 0.35)) : 0;
    const armX = k < reach ? -1.6 * (k / reach) : -1.6 + pull * 2.3;
    wld.mane.armL.rotation.x = wld.mane.armR.rotation.x = armX;
    wld.mane.armL.rotation.z = (wld.mane.armL.userData.rz ?? 0) - 0.3; wld.mane.armR.rotation.z = (wld.mane.armR.userData.rz ?? 0) + 0.3;
    wld.mane.body.rotation.x = k < reach ? 0.25 * (k / reach) : 0.25 - pull * 0.5;
    wld.mane.legL.rotation.x = -0.35 * pull; wld.mane.legR.rotation.x = 0.25 * pull;
    if (j.rig) {
      // the driver: in the seat, then out the door in an arc, spinning around and landing past Mane
      const r = j.rig.root;
      if (pull > 0 && !r.userData.yanked) { r.userData.yanked = true; Sound.sfx('whiff', 0.55, 0.8); wld.say('MANE', ['OUT!', 'SCOOT!', 'MY TURN!', 'THANKS FOR WARMING IT UP!'][Math.floor(Math.random() * 4)], () => wld.headPos(wld.mane.root, 2), 1100); }
      const fly = Math.max(0, Math.min(1, (k - reach - 0.05) / 0.45));
      const e = fly * fly * (3 - 2 * fly);
      const x = j.sx + (j.ex - j.sx) * e, z = j.sz + (j.ez - j.sz) * e;
      r.position.set(x, 0.25 * (1 - e) + Math.sin(e * Math.PI) * 1.1, z);
      r.rotation.set(Math.sin(e * Math.PI) * 0.9, Math.atan2(j.sx - j.ex, j.sz - j.ez) + e * Math.PI * 0.6, 0);
      if (j.o) { j.o.x = x; j.o.z = z; j.o.down = Math.max(j.o.down, 1.4); j.o.fall = Math.atan2(j.ex - j.sx, j.ez - j.sz); }
      if (fly >= 1 && !r.userData.landed) { r.userData.landed = true; Sound.sfx('land', 0.5, 0.8); wld.shake = Math.max(wld.shake, 0.15); }
    }
    if (k >= 1) endJack(true);
  }
  function endJack(enter: boolean) {
    const j = wld.jack; if (!j) return; wld.jack = null;
    if (j.rig && !j.o) { const r = j.rig.root; r.position.set(j.ex, 0, j.ez); r.rotation.set(0, Math.atan2(j.sx - j.ex, j.sz - j.ez), 0); r.userData.yanked = r.userData.landed = undefined; }
    wld.mane.body.rotation.set(0, 0, 0);
    j.after?.(enter);
    if (enter && wld.mode === 'foot' && !wld.bust.on) wld.enterCar(j.v);
    else { j.v.door.visible = false; j.v.door.rotation.y = 0; }
  }
  // ---------- jacked right back: now and then a driver Mane hauled out dusts off and comes back for the ride. They run
  // to the door and, if he's still sitting there (or barely rolling), get a grip and haul HIM out onto the pavement,
  // jump in and floor it. Floor it first and they're shaken off; drive off and they give up. One at a time, and
  // not again for a while after: a surprise, not a toll booth. (Those who fight it out on foot: crews.ts OWNER_FIGHT)
  const BACK_ODDS = 0.2, BACK_COOL = 50000, BACK_RUN = 5.6, BACK_GRIP = 1.5, BACK_SHAKE = 4.5;
  const BACK_SHOUT = ['OH NO YOU DON\'T!', 'THAT\'S MY CAR, CAN!', 'NOT TODAY, MANE!', 'I GOT A CAR NOTE ON THAT!', 'GIVE ME MY KEYS BACK!'];
  const BACK_YANK = ['OUT! OUT! OUT!', 'COME HERE, CAN!', 'LET GO OF MY WHEEL!', 'MY TURN NOW!'];
  const BACK_WON = ['AND STAY OUT!', 'GET YOUR OWN RIDE!', 'BYE, MANE!', 'WHO\'S HYDRATED NOW?!'];
  const BACK_LOST = ['MY CAAAR!', 'I\'M CALLING THE POLICE!', 'BRING IT BACK WITH GAS IN IT!', 'UNBELIEVABLE!'];
  const MANE_OUT = ['HEY! I WAS USING THAT!', 'OKAY, FAIR!', 'RUDE!', 'I RESPECT IT.'];
  wld.back = null; let backNext = 0;
  const dev_ = { backOdds: -1 }; wld.dev_ = dev_; // ?dev: force the odds (1 = every driver comes back)
  // after the jack: true if this driver is coming back for it (they're ours until they give up or drive off)
  function comeBack(v: Veh, rig: Rig, off: Back['off']) {
    const now = performance.now(), k = v.model.style.kind;
    if (wld.back || isTwo(k) || isBoat(k) || k === 'aether' || (wld.REAL && bridgeOpen(v.x, v.z))) return false;
    const odds = dev_.backOdds >= 0 ? dev_.backOdds : now < backNext ? 0 : BACK_ODDS;
    if (Math.random() >= odds) return false;
    wld.back = { rig, v, t: 0, st: 'up', off, route: [], plan: 0, phase: 0 }; backNext = now + BACK_COOL;
    return true;
  }
  // the spot just outside the driver's door, where they stand to reach in
  function doorStand(v: Veh) { const d = wld.doorPos(v), ox = d.x - v.x, oz = d.z - v.z, l = Math.hypot(ox, oz) || 1; return { x: d.x + (ox / l) * 0.35, z: d.z + (oz / l) * 0.35, ox: ox / l, oz: oz / l }; }
  function backPose(rig: Rig) { for (const l of [rig.legL, rig.legR, rig.armL, rig.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0); rig.body.rotation.set(0, 0, 0); rig.body.position.y = 0; }
  function backGiveUp(line: string | null, knock = false) {
    const b = wld.back!; wld.back = null;
    if (b.v.door.visible && !(wld.mode === 'car' && wld.cur === b.v)) { b.v.door.visible = false; b.v.door.rotation.y = 0; }
    backPose(b.rig);
    b.off(knock ? b.v.x : NaN, b.v.z, line);
  }
  function backStep(dt: number, now: number) {
    const b = wld.back; if (!b) return;
    b.t += dt;
    const v = b.v, r = b.rig.root;
    if (b.st === 'flee') { fleeStep(b, dt, now); return; }
    if (!wld.vehicles.includes(v) || v.dead) { backGiveUp(BACK_LOST[Math.floor(Math.random() * BACK_LOST.length)]); return; }
    const inIt = wld.mode === 'car' && wld.cur === v, ds = doorStand(v), dx = ds.x - r.position.x, dz = ds.z - r.position.z, dd = Math.hypot(dx, dz);
    // Mane took off in something else, got busted or swam off; or the car's long gone: let it go
    if (wld.bust.on || (wld.mode === 'car' && wld.cur !== v) || dd > 22 || (b.st === 'run' && b.t > 8)) { backGiveUp(dd > 22 ? BACK_LOST[Math.floor(Math.random() * BACK_LOST.length)] : null); return; }
    if (b.st === 'up') {
      // a beat on the pavement: "did that just happen?", then they turn on the car
      backPose(b.rig);
      r.rotation.y = Math.atan2(v.x - r.position.x, v.z - r.position.z);
      b.rig.armL.rotation.x = b.rig.armR.rotation.x = -0.6 - Math.min(1, b.t / 0.3) * 1.4;
      b.rig.body.rotation.x = -0.15;
      if (b.t > 0.6) { b.st = 'run'; b.t = 0; wld.say('DRIVER', BACK_SHOUT[Math.floor(Math.random() * BACK_SHOUT.length)], () => new THREE.Vector3(r.position.x, 2.4, r.position.z), 1800); Sound.sfx('whiff', 0.3, 1.4); }
      return;
    }
    if (b.st === 'run') {
      backPose(b.rig);
      const st = Math.min(dd, BACK_RUN * dt), p = { x: r.position.x + (dx / (dd || 1)) * st, z: r.position.z + (dz / (dd || 1)) * st };
      wld.C.resolve(p, 0.3);
      r.position.set(p.x, 0, p.z); r.rotation.y = Math.atan2(dx, dz);
      b.phase += dt * 13; animateWalk(b.rig, b.phase, 1.3, 0.08);
      if (dd < 0.7) {
        r.position.set(ds.x, 0, ds.z);
        if (!inIt) { backDrive(b, now); return; } // nobody in it (he got out): theirs again, just like that
        if (Math.abs(v.v) < BACK_SHAKE * 0.6) {
          b.st = 'yank'; b.t = 0;
          v.door.visible = true; Sound.sfx('clang', 0.35, 1.1);
          wld.toast('THEY WANT IT BACK!', 'THE DRIVER\'S GOT YOUR DOOR. FLOOR IT!', 1500);
          wld.say('DRIVER', BACK_YANK[Math.floor(Math.random() * BACK_YANK.length)], () => new THREE.Vector3(r.position.x, 2.4, r.position.z), 1400);
        }
      }
      return;
    }
    // the yank: they hang on to the door frame, reach in and pull. Mane gets away by getting moving
    if (!inIt) { backDrive(b, now); return; }
    const reach = Math.min(1, b.t / 0.35), tug = b.t > 0.35 ? Math.sin((b.t - 0.35) * 14) : 0;
    backPose(b.rig);
    r.position.set(ds.x, 0, ds.z); r.rotation.y = Math.atan2(-ds.ox, -ds.oz);
    b.rig.armL.rotation.x = b.rig.armR.rotation.x = -1.6 * reach + tug * 0.25;
    b.rig.body.rotation.x = 0.25 * reach - (b.t > 0.35 ? 0.3 + tug * 0.12 : 0);
    b.rig.legL.rotation.x = -0.4 * reach; b.rig.legR.rotation.x = 0.3 * reach;
    v.door.rotation.y = -Math.min(1, b.t / 0.2) * 1.0 + tug * 0.04;
    if (b.t > 0.35) wld.shake = Math.max(wld.shake, 0.05);
    if (Math.abs(v.v) > BACK_SHAKE) {
      // dragged a few steps and they let go, tumbling
      wld.say('MANE', ['NOT TODAY!', 'BYEEE!', 'LET GO!'][Math.floor(Math.random() * 3)], () => wld.headPos(wld.mane.root, 2), 1100);
      wld.toast('SHOOK \'EM OFF', 'THE RIDE IS STILL YOURS', 1300);
      Sound.sfx('whiff', 0.5, 0.9);
      v.door.visible = false; v.door.rotation.y = 0;
      backGiveUp(BACK_LOST[Math.floor(Math.random() * BACK_LOST.length)], true);
      return;
    }
    if (b.t >= BACK_GRIP) yankOut(b, now);
  }
  // they win: Mane comes out the door and lands on his back on the pavement, they're in and gone
  function yankOut(b: Back, now: number) {
    const v = b.v, ds = doorStand(v);
    wld.exitCar();
    wld.P.x = ds.x - ds.ox * 0.2; wld.P.z = ds.z - ds.oz * 0.2; wld.P.y = wld.groundAt(wld.P.x, wld.P.z);
    wld.mane.root.position.set(wld.P.x, wld.P.y, wld.P.z);
    runOver(ds.ox * 6, ds.oz * 6, 5, now, true);
    wld.say('MANE', MANE_OUT[Math.floor(Math.random() * MANE_OUT.length)], () => wld.headPos(wld.mane.root, 2), 1500);
    wld.toast('JACKED BACK!', 'THEY TOOK THEIR RIDE BACK. KEEP IT MOVING NEXT TIME.', 2200);
    backDrive(b, now);
  }
  function backDrive(b: Back, now: number) {
    const v = b.v, r = b.rig.root;
    b.st = 'flee'; b.t = 0;
    setTimeout(() => wld.say('DRIVER', BACK_WON[Math.floor(Math.random() * BACK_WON.length)], () => new THREE.Vector3(v.x, 2.4, v.z), 1800), 450);
    r.removeFromParent();
    v.door.visible = false; v.door.rotation.y = 0; v.v = 0; v.taken = 0;
    Sound.sfx('clang', 0.4, 0.8); setTimeout(() => Sound.sfx('skid', 0.45, 0.9), 350);
    b.plan = 0;
    void now;
  }
  // the getaway: down the street the way it's facing, on the real map's streets when there are any, and gone
  function fleeStep(b: Back, dt: number, now: number) {
    const v = b.v;
    if (!wld.vehicles.includes(v)) { wld.back = null; return; }
    const far = Math.hypot(v.x - wld.P.x, v.z - wld.P.z);
    if (b.t > 16 || (b.t > 5 && far > 120)) { wld.scene.remove(v.model.root); wld.vehicles.splice(wld.vehicles.indexOf(v), 1); wld.back = null; return; }
    if (b.t < 0.5) return; // door shut, seat belt, here we go
    if (wld.realTraffic && now > b.plan) {
      b.plan = now + 2000;
      b.route = wld.realTraffic.path(v.x, v.z, v.x + Math.sin(v.yaw) * 400, v.z + Math.cos(v.yaw) * 400, v.yaw);
    }
    const aim = b.route.length ? alongPath(b.route, v.x, v.z, 9) : null;
    if (aim) {
      let dy = Math.atan2(aim.x - v.x, aim.z - v.z) - v.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      v.yaw += Math.max(-1, Math.min(1, dy)) * Math.min(1, dt * 3) * Math.min(1, Math.abs(v.v) / 4 + 0.3);
    }
    v.v = Math.min(17, v.v + 7 * dt);
    const [hl, hw] = footprint(v.model);
    giveWay(v, hl * 2, hw * 2, wld.traffic.cars, dt);
    const p = { x: v.x + Math.sin(v.yaw) * v.v * dt, z: v.z + Math.cos(v.yaw) * v.v * dt };
    if (wld.C.resolve(p, Math.min(1.2, hw), 0).hit) v.v *= 0.9;
    v.x = p.x; v.z = p.z;
    for (const w of v.model.wheels) w.rotation.x += v.v * dt / 0.36;
    // Mane standing in the road: it doesn't stop for him either
    if (wld.mode === 'foot' && v.v > 3) {
      const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), dx = wld.P.x - v.x, dz = wld.P.z - v.z;
      if (Math.abs(dx * fx + dz * fz) < hl + 0.42 && Math.abs(dx * fz - dz * fx) < hw + 0.42) runOver(fx * v.v, fz * v.v, v.v, now);
    }
  }
  // carjacking the patrol: the officer gets pulled out (only an officer is ever in a unit), the car is yours, and the
  // whole department hears about it: one heat level up on the spot
  function takeCruiser(u: Unit) {
    const inside = !u.officer;
    const o = wld.heat.steal(u);
    if (!inside && o.down <= 0) wld.heat.knock(o, wld.P.x, wld.P.z, 1.8);
    const v = wld.addVeh(u.model, u.x, u.z, u.yaw, u.model.style.name ?? 'METRO PATROL');
    v.taken = performance.now(); v.lights = u.lights; v.sirenOn = true;
    // the officer was still behind the wheel: Mane hauls them out the door (jackStep), same as any driver
    let ex = o.x, ez = o.z;
    if (inside) {
      const dp = wld.doorPos(v), ox = dp.x - v.x, oz = dp.z - v.z, ol = Math.hypot(ox, oz) || 1;
      ex = v.x + (ox / ol) * 3.3 - Math.sin(v.yaw) * 0.9; ez = v.z + (oz / ol) * 3.3 - Math.cos(v.yaw) * 0.9;
      o.rig.root.position.set(v.x + (ox / ol) * 0.4, 0.25, v.z + (oz / ol) * 0.4); o.x = o.rig.root.position.x; o.z = o.rig.root.position.z;
    }
    const up = wld.heat.bump();
    wld.say('OFFICER', ['THAT\'S MY CRUISER!', 'GET OUT OF THE UNIT, MANE!', 'DISPATCH! HE TOOK MY CAR! HE TOOK MY CAR!'][Math.floor(Math.random() * 3)], () => new THREE.Vector3(o.x, 2.2, o.z), 2200);
    wld.toast(`HEAT ${wld.heat.level}`, `YOU TOOK A ${v.name}. ${up ? HEAT_TITLES[up] : 'EVERY UNIT IN THE CITY IS COMING'} · HORN TOGGLES THE SIREN`, 2600);
    Sound.sfx('horn', 0.45, 0.7);
    if (wld.heat.level > wld.save.maxHeat) { wld.save.maxHeat = wld.heat.level; writeSave(wld.save); }
    startJack(v, inside ? o.rig : null, ex, ez, inside ? o : null, null);
  }
}
