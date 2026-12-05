// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import * as THREE from 'three';
import { Input } from '../input';
import { Sound } from '../sound';
import { type Car, type Ped } from '../traffic';
import { animateWalk, makePerson, type CarModel, type Rig } from '../models';
import { setPose } from '../people';
import { type WetHit } from '../blasters';
import { type SkateEvent } from '../skate';
import { isBoat, isTwo } from '../vehicles';
import { type World, $, writeSave, isTouch, lowSpec, type Veh, type Shot, type Spill } from './ctx';

export function installTrafficfx(wld: World) {
  wld.carShot = carShot; wld.tireStep = tireStep; wld.vehTire = vehTire; wld.riderHit = riderHit; wld.spillRider = spillRider; wld.updateSpills = updateSpills; wld.soak = soak; wld.insideCar = insideCar; wld.boardOn = boardOn; wld.boardOff = boardOff; wld.skateEvent = skateEvent;
  // ---------- tires and windshields in traffic: a high-pressure stream on a tire (or a splash charge under it) pops
  // it with a bang and throws the car into a spin that can take people down; enough water through the windshield and
  // it gives, and the soaked driver slumps over the horn, or tumbles out the door and lies in the street
  type Shot = { tire: number; glass: number; popped: boolean; broke: boolean; horn: number };
  const shots = new WeakMap<Car, Shot>(), spinning = new Set<Car>(), honking = new Set<Car>(); wld.shots = shots; wld.spinning = spinning; wld.honking = honking;
  const DRIVER_OUT = ['I CAN\'T SEE! I CAN\'T SEE!', 'MY WINDSHIELD, MANE!', 'I\'M GETTING OUT! I\'M GETTING OUT!'];
  // where a hit is on a car: along it (+ = front), across it (+ = right), up
  function onCar(x: number, z: number, cx: number, cz: number, yaw: number) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), dx = x - cx, dz = z - cz;
    return { a: dx * fx + dz * fz, s: -(dx * fz - dz * fx) };
  }
  function carShot(c: Car, h: WetHit, burst: boolean) {
    if (c.model.root.userData.riderRig || isTwo(c.model.style.kind)) return;
    const st = shots.get(c) ?? { tire: 0, glass: 0, popped: false, broke: false, horn: 0 }; shots.set(c, st);
    const L = c.model.length, W = c.model.width, q = onCar(h.x, h.z, c.x, c.z, c.yaw);
    // a tire: low, at a corner
    if (!st.popped && h.y < 0.8 && Math.abs(Math.abs(q.a) - L * 0.32) < 0.6) {
      st.tire += burst ? 20 : 1;
      if (st.tire >= 14) popTire(c, st, q.a > 0 ? (q.s > 0 ? 0 : 1) : (q.s > 0 ? 2 : 3));
    }
    // the windshield: up at glass height, toward the front
    if (!st.broke && h.y > 0.95 && h.y < 1.7 && q.a > L * 0.02 && q.a < L * 0.38) {
      st.glass += burst ? 20 : 1;
      if (st.glass >= 18) breakGlass(c, st);
    }
  }
  function popTire(c: Car, st: Shot, wi: number) {
    st.popped = true;
    const wh = c.model.wheels[Math.min(wi, c.model.wheels.length - 1)];
    if (wh) { wh.scale.set(1, 0.72, 0.72); wh.position.y *= 0.72; }
    Sound.sfx('burst', 0.8, 1.15); Sound.sfx('skid', 0.6);
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), sp = Math.max(c.speed, 0);
    if (sp > 3) {
      // out of control: it keeps going, skids sideways and spins
      const side = wi % 2 === 0 ? 1 : -1;
      wld.knockCar(c, fx * sp * 0.9 + fz * side * sp * 0.25, fz * sp * 0.9 - fx * side * sp * 0.25, side * (2.5 + sp * 0.18));
      c.kick!.t = 2 + sp * 0.06; spinning.add(c);
    }
    c.hold = Math.max(c.hold, 12);
    wld.addHeat(1);
    wld.react(c.x, c.z, null, ['DID THAT CAR JUST POP?!', 'WHOA WHOA WHOA!', 'Y\'ALL SEE THAT?']);
  }
  function breakGlass(c: Car, st: Shot) {
    st.broke = true;
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), L = c.model.length, gx = c.x + fx * L * 0.2, gz = c.z + fz * L * 0.2;
    // glass bits spray in, water everywhere
    for (let i = 0; i < (lowSpec ? 6 : 12); i++) {
      const m = new THREE.Mesh(wld.bitG, wld.bitMs[1]); m.position.set(gx, 1.2 + Math.random() * 0.3, gz); m.scale.setScalar(0.6); wld.scene.add(m);
      wld.bits.push({ m, vx: (Math.random() - 0.5) * 4, vy: 1 + Math.random() * 2.5, vz: (Math.random() - 0.5) * 4, t: 0 });
    }
    wld.water.burst(gx, 1.2, gz, 0.8);
    const glass = (c.model as CarModel & { glass?: THREE.Object3D }).glass; if (glass) glass.visible = false; // the new car models carry their windshield on its own
    Sound.sfx('crash', 0.35, 1.9); Sound.sfx('splash', 0.6);
    wld.addHeat(1.5);
    c.hold = Math.max(c.hold, 25); c.speed *= 0.6;
    if (Math.random() < 0.55) {
      // slumped over the wheel: the horn won't quit
      st.horn = 8; honking.add(c);
      wld.say('', 'HOOOOONK', () => new THREE.Vector3(c.x, 2.4, c.z), 1400);
    } else {
      // out the driver's door and down in the street
      const lx = Math.cos(c.yaw), lz = -Math.sin(c.yaw), ox = c.x - lx * (c.model.width / 2 + 0.7), oz = c.z - lz * (c.model.width / 2 + 0.7);
      wld.say('DRIVER', DRIVER_OUT[Math.floor(Math.random() * DRIVER_OUT.length)], () => new THREE.Vector3(ox, 2.2, oz), 1600);
      tumbleOut(ox, oz, Math.atan2(-lx, -lz));
    }
    wld.react(c.x, c.z, null, wld.LAUGH);
  }
  // a driver who fell out: lies there soaked (a pool spreading), then picks themself up and walks off
  const fallen: { rig: Rig; x: number; z: number; yaw: number; t: number; down: number }[] = []; wld.fallen = fallen;
  function tumbleOut(x: number, z: number, yaw: number) {
    if (fallen.length >= 2) { const o = fallen.shift()!; wld.scene.remove(o.rig.root); }
    const rig = makePerson(Math.floor(Math.random() * 9999), {});
    rig.root.position.set(x, 0, z); rig.root.rotation.set(0, yaw, 0); wld.scene.add(rig.root);
    wld.wetLook.soak(rig);
    fallen.push({ rig, x, z, yaw, t: 0, down: 16 + Math.random() * 6 });
    wld.downPool(rig, x, z, 0.45);
  }
  function tireStep(dt: number) {
    for (const c of spinning) {
      if (!c.kick || !wld.traffic.cars.includes(c)) { spinning.delete(c); continue; }
      // careening: anybody it reaches goes down
      if (Math.hypot(c.kick.vx, c.kick.vz) > 3) for (const p of wld.traffic.peds) if (p.down <= 0 && p.rig.root.visible && insideCar(p.x, p.z, c.x, c.z, c.yaw, 0.3)) {
        wld.traffic.knock(p, c.x, c.z, 'car'); wld.knockOut(p); wld.react(p.x, p.z, p, ['HE HIT HER!', 'CALL SOMEBODY!', 'OH NO!']); Sound.sfx('tonk', 0.6, 0.6);
      }
    }
    for (const c of honking) {
      const st = shots.get(c); if (!st || !wld.traffic.cars.includes(c)) { honking.delete(c); continue; }
      st.horn -= dt; c.hold = Math.max(c.hold, 1); c.speed *= Math.exp(-dt * 1.5);
      const d = Math.hypot(c.x - wld.P.x, c.z - wld.P.z);
      if (Math.floor((st.horn + dt) * 1.6) !== Math.floor(st.horn * 1.6) && d < 60) Sound.sfx('horn', 0.5 * (1 - d / 60), 0.9);
      if (st.horn <= 0) honking.delete(c);
    }
    for (let i = fallen.length - 1; i >= 0; i--) {
      const f = fallen[i]; f.t += dt; const b = f.rig.body;
      if (f.t < 0.5) { const k = f.t / 0.5; b.rotation.x = -1.45 * k; b.position.y = 0.14 * k; f.rig.root.position.set(f.x, Math.sin(k * Math.PI) * 0.3, f.z); }
      else if (f.t < f.down) { b.rotation.x = -1.45; b.position.y = 0.14; f.rig.root.position.y = 0; f.rig.armL.rotation.x = -0.3 + Math.sin(f.t * 1.1) * 0.08; f.rig.armR.rotation.x = -0.4; }
      else if (f.t < f.down + 0.8) { const k = (f.t - f.down) / 0.8; b.rotation.x = -1.45 * (1 - k) * (1 - k); b.position.y = 0.14 * (1 - k); }
      else if (f.t < f.down + 7) { b.rotation.x = 0; b.position.y = 0; f.x += Math.sin(f.yaw) * 1.3 * dt; f.z += Math.cos(f.yaw) * 1.3 * dt; f.rig.root.position.set(f.x, 0, f.z); animateWalk(f.rig, f.t * 7, 0.7); }
      else { wld.scene.remove(f.rig.root); fallen.splice(i, 1); }
    }
  }
  // a parked ride's tire (not the one you're in): a pop and it sits on the rim
  const vehTireHits = new WeakMap<Veh, number>();
  function vehTire(v: Veh, h: WetHit, burst: boolean) {
    if (v.flat >= 0 || isTwo(v.model.style.kind) || isBoat(v.model.style.kind) || h.y > 0.8) return;
    const q = onCar(h.x, h.z, v.x, v.z, v.yaw);
    if (Math.abs(Math.abs(q.a) - v.model.length * 0.32) > 0.6) return;
    const n = (vehTireHits.get(v) ?? 0) + (burst ? 20 : 1); vehTireHits.set(v, n);
    if (n >= 14) { vehTireHits.set(v, 0); wld.flatTire(v, q.a > 0 ? (q.s > 0 ? 0 : 1) : (q.s > 0 ? 2 : 3), true); }
  }
  // ---------- riders on scooters and motorcycles
  const RIDER_WET = ['HEY! I CAN\'T SEE!', 'NOT WHILE I\'M RIDING, MANE!', 'MY BRAKES ARE WET!', 'WHOA WHOA WHOA!'];
  const RIDER_DOWN = ['AW, MAN! MY CLEAN WHITES!', 'I\'M GOOD, I\'M GOOD... I\'M NOT GOOD.', 'WHO TAUGHT YOU TO DRIVE A HOSE?', 'OK, THAT WAS KINDA REFRESHING.'];
  const riderSoak = new WeakMap<Car, number>(), riderTip = new WeakMap<Car, number>();
  const RIDER_HURT = ['OWWW... MY LEG...', 'SOMEBODY CALL MY MAMA...', 'I JUST PAID THAT OFF!', 'I\'M JUST GONNA LAY HERE A MINUTE.', 'MY MONEY... MY MONEY\'S EVERYWHERE...'];
  const RIDER_PLOWED = ['YOU RAN ME OVER, MANE!', 'I HAD THE RIGHT OF WAY!', 'IN A VAN?! REALLY?!', 'WATCH WHERE YOU DRIVING!'];
  const spills: Spill[] = []; wld.spills = spills;
  function riderHit(c: Car, rig: Rig, burst: boolean) {
    const now = performance.now();
    const n = (riderSoak.get(c) ?? 0) + (burst ? 14 : 1);
    riderSoak.set(c, n);
    c.bump = 0.7;
    if (n === 1 || (burst && n <= 14)) {
      wld.save.soaked++; wld.addHeat(0.7); Sound.sfx('splash', 0.35, 1.1);
      wld.say('RIDER', RIDER_WET[Math.floor(Math.random() * RIDER_WET.length)], () => new THREE.Vector3(c.x, 2.5, c.z), 1700);
    }
    if (n >= 28) spillRider(c, rig);
  }
  // off the back they go: the bike lies down and slides, the rider tumbles, lies there a second, gets up and gets back on
  // `hit`: a ride plowed into them; they go flying the way it was going, and some stay down hurt (and drop their cash)
  function spillRider(c: Car, rig: Rig, slapped = false, hit?: { vx: number; vz: number; hurt: boolean }) {
    const now = performance.now();
    {
      riderSoak.set(c, 0);
      c.spill = 6; c.speed *= 0.8;
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      const wp = new THREE.Vector3(); rig.root.getWorldPosition(wp);
      rig.root.removeFromParent(); c.model.root.userData.rider = undefined; wld.scene.add(rig.root);
      const sp = Math.max(2, c.speed * 0.5);
      const vx = hit ? hit.vx : fx * sp, vz = hit ? hit.vz : fz * sp;
      spills.push({ c, rig, t: 0, x: wp.x, z: wp.z, yaw: Math.atan2(-vx, -vz), vx, vz, down: hit?.hurt ? 10 + Math.random() * 4 : 2.6 });
      if (hit?.hurt) c.hold = Math.max(c.hold, 20); // the bike waits for its rider
      setPose(rig, 'flinch');
      Sound.sfx('skid', 0.5); Sound.sfx('splash', 0.5, 0.8);
      wld.react(c.x, c.z, null, slapped ? wld.SLAP_REACT : wld.LAUGH);
      if (hit?.hurt) { const l = Math.hypot(vx, vz) || 1, t = 0.75 * Math.max(0.3, Math.min(1, l / 8)); wld.dropCash(wp.x + vx * t, wp.z + vz * t, 4 + Math.floor(Math.random() * 9)); }
      else if (now > (riderTip.get(c) ?? 0)) { riderTip.set(c, now + 90000); wld.dropCash(c.x - fz * 1.2, c.z + fx * 1.2, 2 + Math.floor(Math.random() * 7)); }
      const downLines = hit ? (hit.hurt ? RIDER_HURT : RIDER_PLOWED) : slapped ? wld.RIDER_SLAPPED : RIDER_DOWN;
      setTimeout(() => wld.say('RIDER', downLines[Math.floor(Math.random() * downLines.length)], () => wld.headPos(rig.root, 1.2), 2200), 900);
    }
  }
  function updateSpills(dt: number) {
    for (let i = spills.length - 1; i >= 0; i--) {
      const s = spills[i]; s.t += dt; const e = s.t; const b = s.rig.body;
      if (!wld.traffic.cars.includes(s.c)) { // Mane took the bike while they were down: they walk off
        b.rotation.x = 0; b.position.y = 0; s.rig.root.position.y = 0; setPose(s.rig, 'walk');
        wld.traffic.addPed(s.rig, s.c.road, 1, s.x, s.z).flee = 2; spills.splice(i, 1); continue;
      }
      const dn = s.down;
      if (e < 0.6) { // flying off, tumbling
        const k = e / 0.6; s.x += s.vx * dt * (1 - k * 0.5); s.z += s.vz * dt * (1 - k * 0.5);
        s.rig.root.position.set(s.x, Math.sin(k * Math.PI) * 0.7 + 0.3 * (1 - k), s.z); s.rig.root.rotation.set(0, s.yaw, 0);
        b.rotation.x = -1.45 * k - Math.sin(k * Math.PI) * 1.2; b.position.y = 0.14 * k;
      } else if (e < dn) { // flat on the back, arms waving (hurt: limp, one hand on the leg, the odd groan)
        s.rig.root.position.set(s.x, 0, s.z); b.rotation.x = -1.45; b.position.y = 0.14;
        setPose(s.rig, 'walk'); animateWalk(s.rig, 0, 0);
        if (dn > 3) { s.rig.armL.rotation.x = -0.3 + Math.sin(e * 1.3) * 0.1; s.rig.armR.rotation.x = -1.1; s.rig.legR.rotation.x = -0.5 - Math.max(0, Math.sin(e * 0.9)) * 0.4; }
        else { s.rig.armL.rotation.x = -2.7 + Math.sin(e * 9) * 0.25; s.rig.armR.rotation.x = -2.7 - Math.sin(e * 9) * 0.25; }
      } else if (e < dn + 0.8) { // up again
        const k = (e - dn) / 0.8; s.rig.legR.rotation.x = 0; b.rotation.x = -1.45 * (1 - k) * (1 - k); b.position.y = 0.14 * (1 - k);
        s.rig.armL.rotation.x = s.rig.armR.rotation.x = -0.6 * (1 - k);
      } else { // walk back to the bike and climb on
        b.rotation.x = 0; b.position.y = 0;
        const dx = s.c.x - s.x, dz = s.c.z - s.z, d = Math.hypot(dx, dz);
        if (d > 0.6 && e < dn + 6.4) { const st = Math.min(d, 1.4 * dt); s.x += dx / d * st; s.z += dz / d * st; s.yaw = Math.atan2(dx, dz); s.rig.root.position.set(s.x, 0, s.z); s.rig.root.rotation.set(0, s.yaw, 0); animateWalk(s.rig, e * 7, 0.7); }
        else if (!s.c.spill) {
          const seat = s.c.model.root.userData.seat ?? 0.8;
          s.rig.root.removeFromParent(); s.c.model.root.add(s.rig.root); s.rig.root.rotation.set(0, 0, 0);
          if (s.rig.skin) { setPose(s.rig, 'sit'); s.rig.root.position.set(0, seat - 0.33, 0.05); } else { s.rig.root.position.set(0, seat - 0.92, -0.15); s.rig.legL.rotation.x = s.rig.legR.rotation.x = -1.2; }
          s.rig.armL.rotation.x = s.rig.armR.rotation.x = -1.1;
          s.c.model.root.userData.rider = s.rig.root;
          spills.splice(i, 1);
        } else { s.rig.root.rotation.set(0, s.yaw, 0); animateWalk(s.rig, 0, 0); }
      }
    }
  }
  // keep spraying somebody who's already wet and they laugh it off and drop a few dollars (a tip for the cool-off)
  const drench = new WeakMap<Ped, number>(), tipped = new WeakMap<Ped, number>();
  const TIP = ['OK OK! HERE, TAKE IT! I GIVE UP!', 'HA! YOU WIN, MANE. HERE GO A FEW DOLLARS.', 'THAT\'S THE BEST I FELT ALL DAY. KEEP THE CHANGE!', 'MY POCKETS SOAKED! IT\'S ALL FALLING OUT!'];
  function soak(p: Ped, burst = false) {
    wld.explore?.mayhemSoak(p);
    wld.wetLook.soak(p.rig); // dark, shiny clothes and drips, drying off over the next 16 seconds or so
    // down already: the stream keeps them there (and jolts them), a splash keeps them there longer
    wld.water.splashAt(p.x, 1.1, p.z, burst ? 10 : 3); // drops flying off them
    if (p.down > 0) {
      wld.downPool(p, p.x, p.z, burst ? 0.4 : 0.08); // keep soaking them and the pool spreads
      wld.traffic.pile(p, burst ? 2.2 : 0.7);
      // a splash charge, or a long soaking while they're down, puts them out cold
      const n = (wld.soakDown.get(p) ?? 0) + (burst ? 10 : 1); wld.soakDown.set(p, n); if (n >= 8) wld.knockOut(p);
      const now = performance.now();
      if ((wld.soakSaid.get(p) ?? 0) < now) { wld.soakSaid.set(p, now + 2200); wld.addHeat(0.5); wld.say('', wld.DOWN_GROAN[Math.floor(Math.random() * wld.DOWN_GROAN.length)], () => new THREE.Vector3(p.x, 1.4, p.z), 1200); }
      return;
    }
    if (p.rig.root.userData.carry !== undefined && Math.random() < 0.08) wld.dropCarry(p.rig, p.x, p.z); // a good soaking and they let go of it
    if (wld.litter && wld.litter.ped === p) { wld.caughtLitterbug(); return; }
    const now = performance.now();
    const d = (drench.get(p) ?? 0) + (p.wet > 0 || p.flee > 0 ? 1 : 10);
    if (d >= 40 && now > (tipped.get(p) ?? 0)) {
      drench.set(p, 0); tipped.set(p, now + 90000);
      wld.say('', TIP[Math.floor(Math.random() * TIP.length)], () => new THREE.Vector3(p.x, 2.4, p.z), 2000);
      wld.dropCash(p.x, p.z, (p.kind === 'fan' ? 4 : 2) + Math.floor(Math.random() * 7));
      p.wet = Math.max(p.wet, 1.2);
    } else drench.set(p, d);
    if (p.wet > 0 || p.flee > 0) return;
    wld.traffic.drench(p, burst ? 'splash' : 'spray', wld.P.x, wld.P.z); wld.save.soaked++; wld.addHeat(0.7); // each person takes it their own way (reactions.ts)
    wld.react(p.x, p.z, p, p.kind === 'fan' ? wld.FAN_LAUGH : wld.LAUGH);
    if (Math.random() < 0.7) wld.say('', wld.SOAKED[Math.floor(Math.random() * wld.SOAKED.length)], () => new THREE.Vector3(p.x, 2.4, p.z), 1700);
    Sound.sfx('splash', 0.35, 0.9 + Math.random() * 0.3);
    if (wld.save.soaked % 10 === 0) { writeSave(wld.save); wld.toast(`${wld.save.soaked} PEOPLE COOLED OFF`, 'MEMPHIS SUMMERS ARE NO JOKE', 1500); }
  }
  function insideCar(x: number, z: number, cx: number, cz: number, yaw: number, grow: number) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), dx = x - cx, dz = z - cz;
    return Math.abs(dx * fx + dz * fz) < 2.5 + grow && Math.abs(dx * fz - dz * fx) < 1.0 + grow;
  }

  // ---------- skateboarding
  function boardOn() {
    if (wld.mode !== 'foot' || wld.swimming) return;
    wld.mode = 'board';
    // hop on at a run and the board keeps the speed
    const sp = Math.max(Math.hypot(Input.x, Input.y) > 0.3 ? 4 : 0, Math.min(8, Math.hypot(wld.P.vx, wld.P.vz)));
    wld.sk.start(wld.P.x, wld.P.z, wld.P.yaw, sp); wld.sk.y = wld.P.y;
    wld.board.root.visible = true; wld.guns.forEach((g) => (g.visible = false)); wld.pack.visible = false; wld.charge = 0; wld.jet = 0;
    wld.camYaw = wld.P.yaw + Math.PI;
    Sound.sfx('tonk', 0.4);
    if (!wld.jam.on) wld.toast('ON THE BOARD', isTouch ? 'OLLIE · FLIP AND GRAB IN THE AIR (THE STICK PICKS THE TRICK) · LAND ON A RAIL TO GRIND' : 'SPACE OLLIE · F FLIP · HOLD Q GRAB · A/D SPIN · Q ON THE GROUND = MANUAL · WASD PICKS THE TRICK', 2600);
  }
  function boardOff() {
    wld.mode = 'foot'; wld.board.root.visible = false;
    wld.P.x = wld.sk.x; wld.P.z = wld.sk.z; wld.P.y = wld.sk.y; wld.P.vy = 0; wld.P.grounded = true; wld.P.yaw = wld.sk.yaw;
    // step off rolling and he runs it out
    const carry = Math.max(0, Math.min(7, wld.sk.v)); wld.P.vx = Math.sin(wld.sk.yaw) * carry; wld.P.vz = Math.cos(wld.sk.yaw) * carry;
    wld.footX = wld.P.x; wld.footZ = wld.P.z; wld.wasFoot = true; wld.lastYaw = wld.P.yaw;
    wld.mane.body.rotation.set(0, 0, 0); wld.mane.body.position.y = 0;
    for (const l of [wld.mane.legL, wld.mane.legR, wld.mane.armL, wld.mane.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0);
    wld.showWeapon();
  }
  const skateLog: { kind: string; text: string; pts?: number }[] = []; wld.skateLog = skateLog;
  function skateEvent(e: { kind: string; text: string; pts?: number }) {
    if (skateLog.length < 500) skateLog.push(e);
    if (e.kind !== 'land') wld.parks.event(e as SkateEvent);
    if (e.kind === 'land') {
      const pts = e.pts ?? 0;
      if (wld.jam.on) wld.jam.score += pts;
      wld.parks.event(e as SkateEvent);
      if (pts > wld.save.bestCombo) { wld.save.bestCombo = pts; writeSave(wld.save); }
      if (pts >= 200) { wld.toast(`+${pts.toLocaleString()}`, e.text, 1300); Sound.sfx(pts > 2000 ? 'ooh' : 'ding', 0.4); }
      Sound.sfx('land', 0.35);
    } else if (e.kind === 'bail') { wld.toast('BAIL!', 'COMBO LOST. DUST IT OFF.', 1300); Sound.sfx('crash', 0.35); wld.shake = 0.4; wld.hurt(6); }
    else if (e.kind === 'grind') Sound.sfx('skid', 0.3, 1.4);
    else if (e.kind === 'special') { wld.toast(e.text, 'SPECIAL!', 1300); Sound.sfx('maneMode', 0.4); }
    else if (e.kind === 'gap') { wld.toast(`+${(e.pts ?? 0).toLocaleString()}`, e.text, 1300); Sound.sfx('ooh', 0.35); }
    else if (e.kind === 'bonk') Sound.sfx('tonk', 0.4);
    else if (e.kind === 'trick') { if (/FLIP|SHOVE|DRIP/.test(e.text)) Sound.sfx('spin', 0.3, 1.3); else if (/GRAB/.test(e.text)) Sound.sfx('whiff', 0.25); else if (e.text === 'MANUAL') Sound.sfx('tonk', 0.25); }
  }
}
