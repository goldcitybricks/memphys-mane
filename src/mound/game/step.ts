// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import * as THREE from 'three';
import { footprint, pushOutBox } from '../realtraffic';
import { bridgeKeep, nearBridge, STOP } from '../bridge';
import { BOUNDS, type Zone } from '../layout';
import { Input } from '../input';
import { Sound } from '../sound';
import { SHOP_NAME } from '../wardrobe';
import { jostle, type Car } from '../traffic';
import { animateWalk } from '../models';
import { HYDRANTS } from '../streetprops';
import { WATERWORKS } from '../gear';
import { BLASTERS } from '../blasters';
import { poseSwim, relaxHand, setFist, swimSurge } from '../hands';
import { JAM_SPOT, heightAt } from '../skate';
import { flash } from '../city';
import { isBoat, isTwo } from '../vehicles';
import { streetClock } from '../traffic';
import { type World, $, isTouch, type Veh, type Jack } from './ctx';

export function installStep(wld: World) {
  wld.stuntSlow = stuntSlow; wld.camForward = camForward; wld.step = step;
  // ---------- Unique Stunt Jumps: slow motion for the flight
  wld.cineAt = -1e9;
  function stuntSlow() {
    if (!wld.REAL || wld.mode !== 'car' || !wld.cur.air || !wld.cur.launch || wld.cur.launch.ramp < 0 || wld.flying.has(wld.cur)) return false;
    return performance.now() - wld.cineAt < 3000;
  }

  function camForward() { return { fx: Math.sin(wld.camYaw + Math.PI), fz: Math.cos(wld.camYaw + Math.PI) }; }

  function step(dt: number, now: number) {
    const [cdx, cdy] = Input.takeCam();
    if (wld.bust.on) { wld.bustStep(dt, now); return; }
    if (wld.dry.on) { wld.dryStep(dt, now); return; }
    // the hands start each frame open and hanging; the fight moves and the blasters close them (see blasters())
    relaxHand(wld.handL); relaxHand(wld.handR); wld.fistL = wld.fistR = false;
    if (wld.mode !== 'foot') wld.moves.cancel();
    // locked on in aim mode, turning the camera is a flick to the next target instead (see aimStep)
    if (wld.mode !== 'foot') { wld.aimMode = false; wld.aimLatch = false; wld.tgt = null; }
    // (a swipe or a push that adds up to enough before it stops for a fifth of a second)
    if (wld.aimMode && wld.tgt) { wld.flickIdle = cdx ? 0 : wld.flickIdle + dt; wld.flick = wld.flickIdle > 0.2 ? 0 : wld.flick + cdx; } else wld.camYaw -= cdx * 0.006;
    wld.camPitch = Math.max(0.05, Math.min(0.9, wld.camPitch + cdy * 0.004));
    wld.camIdle = cdx || cdy || Input.dragging ? 0 : wld.camIdle + dt;
    // controller camera: L1 swings it back behind you, Select steps through near / normal / far
    if (Input.consume('center')) { wld.camYaw = (wld.mode === 'car' ? wld.cur.yaw : wld.mode === 'board' ? wld.sk.yaw : wld.P.yaw) + Math.PI; wld.camPitch = 0.28; }
    // in a car the camera cycle steps on to the cinematic camera (cinema.ts) after CLOSE; G / CINE toggles it straight
    const cineKey = Input.consume('cine');
    if (Input.consume('camView')) {
      if (wld.mode === 'car' && wld.cine.cam.on) { wld.cine.cam.toggle(false); wld.camView = 0; wld.toast(wld.CAM_VIEWS[0].name, '', 900); }
      else if (wld.mode === 'car' && wld.camView === wld.CAM_VIEWS.length - 1) { wld.cine.cam.toggle(true); wld.camView = 0; wld.toast('CAMERA: CINEMATIC', '', 900); }
      else { wld.camView = (wld.camView + 1) % wld.CAM_VIEWS.length; wld.toast(wld.CAM_VIEWS[wld.camView].name, '', 900); }
    }
    if (cineKey && wld.mode === 'car') wld.toast(wld.cine.cam.toggle() ? 'CAMERA: CINEMATIC' : wld.CAM_VIEWS[wld.camView].name, wld.cine.cam.on ? (isTouch ? 'TAP CINE AGAIN FOR THE NORMAL CAMERA' : 'G AGAIN FOR THE NORMAL CAMERA') : '', 1100);
    wld.maneMode = Math.max(0, wld.maneMode - dt);
    wld.mane.glow!.visible = wld.maneMode > 0;
    // on foot a left click is the trigger (and the cursor the aim); aimed in, the mouse turns the camera
    Input.clickFire = wld.mode === 'foot' && !wld.wheelOpen && !wld.jack && wld.downT <= 0 && !wld.sip.on;
    Input.freeLook = wld.mode === 'foot' && wld.scope > 0.3;
    const cur_ = Input.clickFire && wld.wpn >= 0 && !Input.touch ? 'crosshair' : '';
    if (wld.renderer.domElement.style.cursor !== cur_) wld.renderer.domElement.style.cursor = cur_;

    const near = (x: number, z: number, r: number) => Math.hypot(wld.P.x - x, wld.P.z - z) < r;
    let prompt = '';

    if (Input.consume('board')) { if (wld.mode === 'foot' && !wld.jack && wld.downT <= 0) wld.boardOn(); else if (wld.mode === 'board') wld.boardOff(); }
    if (wld.mode !== 'foot' && wld.wheelOpen) wld.closeWheel(false);
    if (wld.mode === 'board') wld.hyd -= dt * 0.12 * (wld.maneMode > 0 ? 0 : 1);
    wld.gameMin = (wld.gameMin + dt * wld.clockRate) % 1440;
    streetClock.hour = wld.gameMin / 60;
    wld.skyStep(dt); wld.crowdStep(dt);
    wld.updatePicks(dt, now); wld.gearStep(dt);
    wld.heatStep(dt, now); wld.radioStep(dt, now); wld.washStep(dt, now); wld.modStep(); wld.smokeStep(dt); wld.gateStep(dt); wld.wreckStep(dt); wld.homeStep(); wld.autosave(dt); wld.fitStep(dt, now); wld.waypointStep(dt);
    if (wld.hyd <= 0 && !wld.dry.on) wld.startDry();
    wld.hud();

    if (wld.mode === 'foot') {
      // SWAP: a tap cycles what you carry, holding it opens the wheel (on a phone, a tap opens the wheel)
      if (Input.touch) { if (Input.consume('swap')) { if (wld.wheelOpen) wld.closeWheel(false); else wld.openWheel(); } }
      else if (Input.isDown('swap')) { wld.swapHeld += dt / wld.timeScale; if (wld.swapHeld > 0.22 && !wld.wheelOpen) wld.openWheel(); }
      else if (wld.swapHeld > 0) { if (wld.wheelOpen) wld.closeWheel(true); else wld.cycleWeapon(); wld.swapHeld = 0; }
      if (wld.wheelOpen && !Input.touch && Math.hypot(Input.x, Input.y) > 0.5) wld.wheelPick(Input.x, -Input.y);
      if (Input.consume('nextW')) { if (wld.wheelOpen) wld.slotCycle(1); else wld.cycleWeapon(1); }
      if (Input.consume('prevW')) { if (wld.wheelOpen) wld.slotCycle(-1); else wld.cycleWeapon(-1); }
      const ix = wld.wheelOpen || wld.jack || wld.downT > 0 || wld.sip.on ? 0 : Input.x, iy = wld.wheelOpen || wld.jack || wld.downT > 0 || wld.sip.on ? 0 : Input.y;
      const { fx, fz } = camForward();
      const rx = -fz, rz = fx;
      let mx = fx * iy + rx * ix, mz = fz * iy + rz * ix;
      const mag = Math.min(1, Math.hypot(mx, mz));
      if (mag > 0.01) { const l = Math.hypot(mx, mz); mx /= l; mz /= l; }
      const aiming = wld.aimT > 0;
      const run_ = Input.isDown('sprint') || (isTouch && mag > 0.95);
      // aiming slows him to a strafe, scoped in to a creep
      const aimK = (wld.scope > 0.3 ? 0.5 : aiming ? 0.8 : 1) * (wld.jet > 0.05 ? 0.55 : 1); // the HYDRANT HOG spinning: a heavy plod
      const speed = (run_ ? 8.5 : 5) * (wld.maneMode > 0 ? 1.5 : 1) * mag * (wld.swimming ? 0.3 + 0.3 * swimSurge(wld.swimPh) : 1) * aimK * (wld.stumbleT > 0 ? 0.35 : 1);
      // momentum: back on his feet after a ride or a teleport, he starts from a standstill
      if (!wld.wasFoot || Math.hypot(wld.P.x - wld.footX, wld.P.z - wld.footZ) > 4) { wld.P.vx = 0; wld.P.vz = 0; wld.lastYaw = wld.P.yaw; }
      wld.wasFoot = true;
      const ground = wld.P.grounded || wld.swimming;
      const sp0 = Math.hypot(wld.P.vx, wld.P.vz);
      // a hard reverse at a run: he plants a foot and skids before he goes the other way
      if (ground && !wld.swimming && sp0 > 6 && mag > 0.6 && (wld.P.vx * mx + wld.P.vz * mz) / sp0 < -0.35 && wld.pivotT <= 0 && wld.downT <= 0) {
        wld.pivotT = 0.2; Sound.sfx('skid', 0.16, 1.9); wld.footDust(wld.P.x, wld.P.z, 0.7);
      }
      wld.pivotT = Math.max(0, wld.pivotT - dt); wld.stumbleT = Math.max(0, wld.stumbleT - dt);
      // speeding up takes a beat (longer into a full run), stopping slides a step; in the air he can only nudge it
      const tvx = wld.pivotT > 0 ? 0 : mx * speed, tvz = wld.pivotT > 0 ? 0 : mz * speed;
      const accel = wld.pivotT > 0 ? 34 : !ground ? (mag > 0.05 ? 7 : 0.6) : wld.swimming ? 5 : mag > 0.05 && tvx * wld.P.vx + tvz * wld.P.vz >= 0 ? (sp0 < 2.5 ? 32 : 19) : 26;
      let dvx = tvx - wld.P.vx, dvz = tvz - wld.P.vz;
      const dl = Math.hypot(dvx, dvz), dmax = accel * dt;
      if (dl > dmax) { dvx *= dmax / dl; dvz *= dmax / dl; }
      wld.P.vx += dvx; wld.P.vz += dvz;
      const fwdAcc = dt > 0 ? (dvx * Math.sin(wld.P.yaw) + dvz * Math.cos(wld.P.yaw)) / dt : 0;
      const ox = wld.P.x, oz = wld.P.z;
      wld.P.x += wld.P.vx * dt; wld.P.z += wld.P.vz * dt;
      // run over: thrown along the way the car was going, sliding to a stop once he's down
      if (wld.downT > 0) { wld.P.x += wld.downV.x * dt; wld.P.z += wld.downV.z * dt; const k = Math.exp(-dt * (wld.P.grounded && wld.downT < wld.DOWN - 0.2 ? 5 : 0.3)); wld.downV.x *= k; wld.downV.z *= k; }
      if (aiming) { let d = (wld.softYaw ?? wld.aimYaw ?? Math.atan2(fx, fz)) - wld.P.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; wld.P.yaw += d * Math.min(1, dt * 16); }
      else if (mag > 0.05 && wld.pivotT <= 0) {
        // he faces where he's going: the stick when he's slow, his momentum once he's moving
        const want = Math.atan2(wld.P.vx + mx * 2, wld.P.vz + mz * 2);
        let d = want - wld.P.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        wld.P.yaw += d * Math.min(1, dt * (ground ? 14 : 5));
      }
      // jump: a press just before landing or just after running off a ledge still counts
      if (Input.consume('jump')) wld.jumpBuf = 0.14; else wld.jumpBuf = Math.max(0, wld.jumpBuf - dt);
      wld.coyote = wld.P.grounded && !wld.swimming ? 0.1 : Math.max(0, wld.coyote - dt);
      if (wld.jumpBuf > 0 && (wld.P.grounded || wld.coyote > 0) && wld.P.vy <= 0.5 && !wld.wheelOpen && !wld.swimming && wld.downT <= 0 && wld.stumbleT <= 0 && !wld.sip.on) {
        wld.P.vy = 6.5 + Math.min(1, sp0 / 8.5) * 0.6; wld.P.grounded = false; wld.coyote = 0; wld.jumpBuf = 0;
        wld.jumpCut = !Input.isDown('jump') || Input.touch; // a phone's jump button is a tap: always the full jump there
        wld.sqV += 2.6; Sound.sfx('jump', 0.4);
      }
      // let go early for a short hop
      if (!wld.P.grounded && !wld.jumpCut && wld.P.vy > 3.5 && !Input.isDown('jump')) { wld.P.vy *= 0.75; wld.jumpCut = true; }
      wld.hyd -= dt * (run_ && mag > 0.1 ? 0.3 : 0.1) * (wld.maneMode > 0 ? 0 : 1);
      // a quicker drop than the rise, so the jump has snap instead of float
      const py0 = wld.P.y;
      wld.P.vy -= (wld.P.vy > 0 ? 20 : 25) * dt; wld.P.y += wld.P.vy * dt;
      // the skate plaza's ledges and ramps are ground you can stand on; so is a roof he's up on (from the Skymane,
      // or dropping onto a lower one): the highest one under where his feet were, never one overhead
      const reach = Math.max(py0, wld.P.y) + (wld.P.grounded ? 0.45 : 0.5);
      const under = (x: number, z: number) => Math.max(wld.groundAt(x, z), wld.swimming ? -Infinity : wld.roofAt(x, z, reach));
      let h = under(wld.P.x, wld.P.z);
      // a step up stops you; in the air you can still catch a ledge half a meter up (the Handy Park stage);
      // swimming, the bank and a low dock are an easy climb out (the water line is the swimmer's 0)
      if (h > (wld.swimming ? 0.6 : wld.P.grounded ? wld.P.y + 0.45 : wld.P.y + 0.5)) { wld.P.x = ox; wld.P.z = oz; h = under(ox, oz); }
      if (wld.P.y <= h) { if (!wld.P.grounded) { wld.footLand(-wld.P.vy); wld.fallHurt(-wld.P.vy); } wld.P.y = h; wld.P.vy = 0; wld.P.grounded = true; }
      else if (wld.P.grounded && wld.P.y > h + 0.05 && wld.P.vy <= 0) wld.P.grounded = wld.P.y - h < 0.5 ? (wld.P.y = h, true) : false;
      if (wld.P.grounded) wld.footY = wld.P.y;
      const pLift = wld.liftOf(wld.mane.root, wld.P.x, wld.P.z);
      wld.C.resolve(wld.P, 0.42, wld.P.y + pLift); wld.pondPush(wld.P, 0.42);
      if (wld.world.bridgeTraffic && wld.REAL && nearBridge(wld.P.x, wld.P.z)) { const ay = ((wld.mane.root.userData.standY as number | undefined) ?? 0) + wld.P.y; wld.world.bridgeTraffic.push(wld.P, 0.42, ay); wld.world.bridgeTraffic.kick(wld.P.x, wld.P.z, 0.42, (wld.P.x - ox) / Math.max(dt, 1e-3), (wld.P.z - oz) / Math.max(dt, 1e-3), ay); }
      if (wld.REAL) bridgeKeep(wld.P, pLift, { x: ox, z: oz });
      // in the river or a lake (not on a bridge over it): Mane swims, down in the water to the shoulders
      const wasSwim = wld.swimming;
      wld.swimming = (wasSwim || wld.P.y < 1.5) && wld.inWater(wld.P.x, wld.P.z, wld.mane.root); // (falling off a roof into the river: he swims once he's down in it)
      if (wld.swimming) {
        wld.P.y = -0.95 + Math.sin(now / 420) * 0.05; wld.P.vy = 0; wld.P.grounded = true; wld.hyd = Math.min(100, wld.hyd + dt * 0.5);
        if (!wasSwim) { Sound.sfx('splash', 0.6); if (now > wld.swimSaid) { wld.swimSaid = now + 20000; wld.toast('SWIMMING', 'SLOW GOING. HEAD FOR THE BANK, OR GRAB A BOAT AT THE LAUNCH.', 1800); } wld.showWeapon(); }
        // still stuck after a second of swimming at the bank (a seawall, a steep cut): Mane hauls himself out onto it
        if (mag > 0.3 && Math.hypot(wld.P.x - ox, wld.P.z - oz) < speed * dt * 0.25) wld.swimStuck += dt; else wld.swimStuck = 0;
        if (wld.swimStuck > 0.9) {
          wld.swimStuck = 0;
          const out = wld.riverExit(wld.P.x, wld.P.z);
          if (out) { wld.P.x = out.x; wld.P.z = out.z; wld.P.y = wld.groundAt(out.x, out.z); wld.swimming = false; Sound.sfx('splash', 0.5, 1.3); wld.toast('CLIMBED OUT', '', 900); wld.showWeapon(); }
        }
      } else if (wasSwim) { wld.P.y = h; wld.swimStuck = 0; wld.showWeapon(); }
      // the cars at his level (not the street traffic down under a bridge he's walking over, nor the other way round)
      const myY = ((wld.mane.root.userData.standY as number | undefined) ?? 0) + wld.P.y;
      const level = (o: THREE.Object3D, y = 0) => !wld.REAL || Math.abs(((o.userData.standY as number | undefined) ?? myY) + y - myY) < 2.6;
      for (const c of wld.traffic.cars) if (level(c.model.root)) wld.pushOut(wld.P, c.x, c.z, c.yaw, 0.42, c.model);
      if (wld.realTraffic) for (const t of wld.realTraffic.trailers) if (level(t.car.model.root)) pushOutBox(wld.P, t.x, t.z, t.yaw, t.hl, t.hw, 0.42); // an 18-wheeler's trailer
      for (const v of wld.vehicles) if (v.model.root.visible && level(v.model.root, v.y)) wld.pushOut(wld.P, v.x, v.z, v.yaw, 0.42, v.model);
      for (const u of wld.heat.units) if (level(u.model.root)) wld.pushOut(wld.P, u.x, u.z, u.yaw, 0.42, u.model);
      // people are solid: Mane bumps into them and slides around instead of walking through
      const bump = (x: number, z: number, r: number) => {
        const dx = wld.P.x - x, dz = wld.P.z - z, d2 = dx * dx + dz * dz, R2 = 0.42 + r;
        if (d2 < R2 * R2) { const d = Math.sqrt(d2) || 1e-3, k = (R2 - d) / d; wld.P.x += (d2 > 1e-6 ? dx : 1) * k; wld.P.z += (d2 > 1e-6 ? dz : 0) * k; }
      };
      for (const q of wld.traffic.peds) if (q.rig.root.visible && q.hop <= 0) {
        bump(q.x, q.z, q.down > 0 ? 0.2 : 0.34);
        // running into somebody: a shoulder check. They stagger off, he loses a step
        const qs = Math.hypot(wld.P.vx, wld.P.vz);
        if (qs > 5.5 && q.down <= 0 && (wld.P.x - q.x) ** 2 + (wld.P.z - q.z) ** 2 < 0.62 && jostle(q, wld.P.x, wld.P.z, 1 + qs * 0.15)) {
          wld.P.vx *= 0.55; wld.P.vz *= 0.55; Sound.sfx('whiff', 0.25, 0.7); wld.camKick.y -= 0.04;
          if (now > wld.bumpSaid) { wld.bumpSaid = now + 2500; wld.say('', wld.BUMPED[Math.floor(Math.random() * wld.BUMPED.length)], () => new THREE.Vector3(q.x, 2.3, q.z), 1100); }
        }
      }
      // and so are the folks who stand still: Uncle T, Malik, the clerks, the vendors at their carts, anyone walking to the bus
      for (const r of [wld.uncleT, wld.malik, ...wld.locals.map((l) => l.rig), ...wld.walkers.map((w) => w.rig)]) if (r.root.visible && r.root.parent === wld.scene) bump(r.root.position.x, r.root.position.z, 0.34);
      for (const v of wld.vendors) bump(v.x, v.z, 0.9);
      wld.clampMap(wld.P);
      // walls, cars and people take the momentum: keep only what actually moved (a slide along a wall stays a slide)
      if (dt > 0 && wld.downT <= 0) {
        const ax = (wld.P.x - ox) / dt, az = (wld.P.z - oz) / dt, al = Math.hypot(ax, az);
        if (al < Math.hypot(wld.P.vx, wld.P.vz)) { wld.P.vx = ax; wld.P.vz = az; }
      }
      wld.footX = wld.P.x; wld.footZ = wld.P.z;
      const spA = Math.hypot(wld.P.vx, wld.P.vz);
      wld.save.walked += spA * dt;
      wld.mane.root.position.set(wld.P.x, wld.P.y, wld.P.z); wld.mane.root.rotation.set(0, wld.P.yaw, 0);
      // lean: forward with speed and when he digs in, back on a skid, banked into the turn
      let yr = wld.P.yaw - wld.lastYaw; while (yr > Math.PI) yr -= 2 * Math.PI; while (yr < -Math.PI) yr += 2 * Math.PI;
      wld.lastYaw = wld.P.yaw;
      const yawRate = dt > 0 ? yr / dt : 0;
      const lxW = !wld.P.grounded || wld.swimming ? 0.04 : wld.pivotT > 0 ? -0.26 : wld.stumbleT > 0 ? 0.32 : Math.max(-0.15, Math.min(0.3, (spA / 8.5) * 0.13 + fwdAcc * 0.006));
      const lzW = !wld.P.grounded || wld.swimming ? 0 : Math.max(-0.28, Math.min(0.28, -yawRate * spA * 0.018));
      wld.leanX += (lxW - wld.leanX) * Math.min(1, dt * 10); wld.leanZ += (lzW - wld.leanZ) * Math.min(1, dt * 8);
      wld.mane.body.rotation.set(wld.leanX, 0, wld.leanZ);
      // the stride follows how fast he's really going: longer and quicker into a run, arms pumping
      if (spA > 0.1 && wld.P.grounded) wld.P.phase += dt * spA * (2.3 - Math.min(1, spA / 8.5) * 0.6);
      animateWalk(wld.mane, wld.P.phase, wld.P.grounded ? Math.min(1.45, spA / 5.2) : 0.3, spA > 6 ? 0.1 : 0.08);
      for (const l of [wld.mane.legL, wld.mane.legR, wld.mane.armL, wld.mane.armR]) l.rotation.z = l.userData.rz ?? 0;
      if (wld.stumbleT > 0) { wld.mane.armL.rotation.z += 0.9; wld.mane.armR.rotation.z -= 0.9; } // arms out, catching his balance
      // footsteps, on each foot fall
      const side = Math.sign(Math.sin(wld.P.phase));
      if (side !== wld.stepSide) { wld.stepSide = side; if (wld.P.grounded && !wld.swimming && spA > 0.8) Sound.step(Math.min(1, spA / 8.5), spA > 6); }
      if (wld.swimming) {
        // a bouncy frog stroke when he's going, treading water when he stops (hands.ts poseSwim); a splash on each pull
        wld.swimMove += ((mag > 0.05 ? 1 : 0) - wld.swimMove) * Math.min(1, dt * 5);
        const was = wld.swimPh;
        wld.swimPh = (wld.swimPh + dt * (0.9 + mag * 0.5) * (wld.swimMove > 0.3 ? 1 : 0.6)) % 1;
        poseSwim(wld.mane, wld.swimPh, wld.swimMove, now / 1000);
        if (wld.swimMove > 0.5 && was < 0.55 && wld.swimPh >= 0.55) { Sound.sfx('splash', 0.22, 1.4 + Math.random() * 0.2); wld.water.splashAt(wld.P.x + Math.sin(wld.P.yaw) * 0.4, wld.P.y + 0.9, wld.P.z + Math.cos(wld.P.yaw) * 0.4, 10); }
        wld.guns.forEach((g) => (g.visible = false)); wld.pack.visible = false;
      }
      // stand still a few seconds and Mane gives a wave, like the mascot art
      wld.idleT = wld.P.grounded && !wld.swimming && spA < 0.2 ? wld.idleT + dt : 0;
      const wv = wld.idleT > 4 ? (wld.idleT - 4) % 9 : 9;
      if (wv < 2.2) {
        const up = Math.min(1, wv / 0.3, (2.2 - wv) / 0.3);
        wld.mane.armL.rotation.z = (wld.mane.armL.userData.rz ?? 0) + up * (2.3 + Math.sin(wv * 14) * 0.28);
        wld.mane.armL.rotation.x = 0;
      }
      if (!wld.P.grounded) { wld.mane.legL.rotation.x = -0.6; wld.mane.legR.rotation.x = 0.4; wld.mane.armL.rotation.x = -2.4; wld.mane.armR.rotation.x = -2.4; }
      if (wld.downT > 0) wld.downStep(dt);
      else if (wld.jack) wld.jackStep(dt);
      else if (!wld.swimming && !wld.sip.on) wld.blasters(dt, now);
      if (wld.downT > 0 || wld.jack || wld.swimming) { wld.moves.cancel(); wld.aimMode = false; wld.tgt = null; }
      const gun = wld.wpn >= 0 && wld.guns[wld.wpn].visible;
      setFist(wld.handR, wld.fistR || gun, gun ? wld.guns[wld.wpn].userData.rake : 0); setFist(wld.handL, wld.fistL);

      // what can I do here?
      const car = wld.nearestCar();
      if (car && 'home' in car.c) prompt = car.c.home ? 'GET IN BIG BLUE' : 'GET IN';
      else if (car) prompt = (car.c as Car).aether ? 'HAIL THE AETHERCAR' : (car.c as Car).spill ? 'PICK UP THE BIKE' : 'ASK FOR A RIDE';
      // a patrol unit sitting still (or crawling) right here: take it. That's a whole heat level, right now
      const unit = wld.heat.units.find((u) => !u.leave && Math.abs(u.v) < 3 && u.kind !== 'bastion' && Math.hypot(wld.P.x - u.x, wld.P.z - u.z) < u.model.length / 2 + 1.3);
      if (unit) prompt = 'TAKE THE CRUISER';
      const stand = wld.picks.find((k) => k.kind === 'stand' && near(k.x, k.z, 2.4));
      if (stand) prompt = stand.free ? 'FREE MEMPHYS WATER' : stand.shop ? `POWER UP $${wld.STAND_COST}` : `BUY MEMPHYS WATER $${wld.STAND_COST}`;
      const hm = wld.homeAt();
      if (hm) prompt = wld.save.owned.includes(hm.id) ? 'REST AND SAVE' : `BUY ${hm.name.replace('THE ', '')} $${hm.price}`;
      const patient = wld.services.near(wld.P.x, wld.P.z);
      if (patient) prompt = 'GIVE A COLD ONE';
      const vend = wld.vendors.find((v) => near(v.x, v.z, 2.6));
      if (vend) prompt = `${vend.what} $${vend.price}`;
      const ww = wld.wworks.find((w) => near(w.fx, w.fz, 2.4));
      if (ww) prompt = 'SHOP AT MEMPHYS WATERWORKS';
      const exAct = wld.explore?.interact(wld.P.x, wld.P.z) ?? wld.nino?.interact(wld.P.x, wld.P.z) ?? null;
      if (exAct) prompt = exAct.label;
      if (wld.shop && near(wld.shop.x, wld.shop.z, 2)) prompt = `SHOP AT ${SHOP_NAME}`;
      if (near(wld.uncleT.root.position.x, wld.uncleT.root.position.z, 3.2)) prompt = 'TALK TO UNCLE T';
      else if (near(wld.malik.root.position.x, wld.malik.root.position.z, 3.2)) prompt = 'TALK TO MALIK';
      // up on the I-40 bridge: any of its trucks and cars, 18-wheelers too
      const brg = !car && !unit && wld.world.bridgeTraffic && wld.liftOf(wld.mane.root, wld.P.x, wld.P.z) > 2 ? wld.world.bridgeTraffic.near(wld.P.x, wld.P.z, ((wld.mane.root.userData.standY as number | undefined) ?? 0) + wld.P.y, 1.6) : null;
      if (brg && !prompt) prompt = brg.semi ? 'TAKE THE 18-WHEELER' : 'GET IN';
      if (wld.downT > 0) prompt = '';
      if (Input.consume('action') && !wld.jack && wld.downT <= 0 && !wld.sip.on) {
        if (wld.shop && prompt === `SHOP AT ${SHOP_NAME}`) wld.openShop();
        else if (exAct && prompt === exAct.label) exAct.run();
        else if (prompt === 'TALK TO UNCLE T') wld.say('UNCLE T', wld.UNCLE_T[wld.tIdx++ % wld.UNCLE_T.length], () => wld.headPos(wld.uncleT.root, 2.4));
        else if (prompt === 'TALK TO MALIK') wld.say('MALIK', wld.MALIK[wld.mIdx++ % wld.MALIK.length], () => wld.headPos(wld.malik.root, 2.1));
        else if (patient && prompt === 'GIVE A COLD ONE') wld.giveCold(patient);
        else if (vend && prompt.startsWith(vend.what)) wld.buyVend(vend);
        else if (ww && prompt === 'SHOP AT MEMPHYS WATERWORKS') wld.openGear(ww);
        else if (hm) wld.useHome(hm);
        else if (stand) wld.buyWater(stand.free, stand.shop);
        else if (unit && prompt === 'TAKE THE CRUISER') wld.takeCruiser(unit);
        else if (car && 'home' in car.c) wld.enterCar(car.c as Veh);
        else if (car) wld.takeRide(car.c as Car);
        else if (brg) wld.takeBridge(brg);
      }
      // hydrants refill every tank
      wld.world.hydrants.forEach((h2, i) => {
        if (Math.hypot(wld.P.x - h2.x, wld.P.z - h2.z) < 1.8) {
          if (wld.hydrantLatch !== i) {
            wld.hydrantLatch = i;
            const low = wld.carried.filter((k) => BLASTERS[k].ammo === 'still' && wld.ammo[k] < BLASTERS[k].max / 2);
            if (low.length) {
              for (const k of low) wld.ammo[k] = Math.ceil(BLASTERS[k].max / 2);
              wld.showWeapon();
              wld.toast('TAP WATER: HALF A TANK', 'STILL BLASTERS ONLY. MEMPHYS WATER FILLS IT ALL THE WAY.', 1800); Sound.sfx('pour', 0.6);
              for (let k = 0; k < 40; k++) wld.water.shoot(h2.x, 0.8, h2.z, (Math.random() - 0.5) * 0.3, 1, (Math.random() - 0.5) * 0.3, 7 + Math.random() * 3, { spread: 0.25, size: 0.06 });
            }
          }
        } else if (wld.hydrantLatch === i) wld.hydrantLatch = -1;
      });
      // the hydrants you can see on the real map's sidewalks (streetprops.ts) do the same
      for (let i = 0; i < HYDRANTS.length; i++) {
        const h2 = HYDRANTS[i], li = 100000 + i;
        if (Math.abs(wld.P.x - h2.x) < 1.6 && Math.abs(wld.P.z - h2.z) < 1.6 && !h2.hit) {
          if (wld.hydrantLatch !== li) {
            wld.hydrantLatch = li;
            const low = wld.carried.filter((k) => BLASTERS[k].ammo === 'still' && wld.ammo[k] < BLASTERS[k].max / 2);
            if (low.length) {
              for (const k of low) wld.ammo[k] = Math.ceil(BLASTERS[k].max / 2);
              wld.showWeapon();
              wld.toast('TAP WATER: HALF A TANK', 'STILL BLASTERS ONLY. MEMPHYS WATER FILLS IT ALL THE WAY.', 1800); Sound.sfx('pour', 0.6);
            }
          }
        } else if (wld.hydrantLatch === li) wld.hydrantLatch = -1;
      }
      Sound.engine(false);
    } else if (wld.mode === 'board') {
      const ev = wld.sk.update(dt, { x: Input.x, y: Input.y, ollie: Input.consume('jump'), flip: Input.consume('fire'), grab: Input.isDown('swap'), grabPressed: Input.consume('swap') }, wld.C, wld.maneMode > 0 ? 1.25 : 1);
      // traffic and parked cars are solid
      wld.pondPush(wld.sk, 0.4);
      for (const c of wld.traffic.cars) wld.pushOut(wld.sk, c.x, c.z, c.yaw, 0.4, c.model);
      for (const v of wld.vehicles) if (v.model.root.visible) wld.pushOut(wld.sk, v.x, v.z, v.yaw, 0.4, v.model);
      for (const u of wld.heat.units) wld.pushOut(wld.sk, u.x, u.z, u.yaw, 0.4, u.model);
      wld.sk.x = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, wld.sk.x)); wld.sk.z = Math.max(BOUNDS.z0, Math.min(BOUNDS.z1, wld.sk.z));
      for (const e of ev) wld.skateEvent(e);
      // touching down: Mane's can squashes with it, a hard one kicks up dust and dips the camera
      if (wld.sk.landHit > 0) { const k = wld.sk.landHit; wld.sk.landHit = 0; wld.sqV -= Math.min(4, k * 0.35); if (k > 5) wld.footDust(wld.sk.x, wld.sk.z, Math.min(1, k / 12)); if (k > 7) wld.camKick.y -= Math.min(0.2, 0.04 + (k - 7) * 0.02); }
      wld.sk.apply(wld.mane, wld.board, now / 1000);
      wld.P.x = wld.sk.x; wld.P.z = wld.sk.z; wld.P.y = wld.sk.y; wld.P.yaw = wld.sk.yaw;
      // a board doesn't roll on the river or a lake: touch the water and Mane goes in, board and all, and swims
      // (Jack, 5 Dec 2026). The foot code picks up the swim next step
      if (!wld.sk.air && !wld.sk.grind && wld.inWater(wld.sk.x, wld.sk.z, wld.mane.root)) {
        wld.boardOff(); wld.P.vx *= 0.3; wld.P.vz *= 0.3;
        wld.water.splashAt(wld.P.x, 0.2, wld.P.z, 8);
        wld.toast('SPLASH!', 'BOARDS DON\'T FLOAT, MANE. SWIM FOR THE BANK.', 1800); wld.swimSaid = now + 20000;
      }
      $('trick').innerHTML = wld.parks.hud(wld.sk); // the combo (base X multiplier) and the MANE METER
      const bal = wld.sk.balance;
      $('bal').style.display = bal === null ? 'none' : 'block';
      if (bal !== null) ($('bal').firstElementChild as HTMLElement).style.left = (50 + Math.max(-1, Math.min(1, bal)) * 48) + '%';
      Input.consume('action');
      Sound.engine(false);
    } else {
      wld.driveCar(dt);
      const open = isTwo(wld.cur.model.style.kind) || isBoat(wld.cur.model.style.kind);
      if (open) {
        // Mane rides out in the open on bikes, scooters and boats
        wld.mane.root.visible = true;
        const seat = (wld.cur.model.root.userData.seat as number) ?? 0.8;
        wld.mane.root.position.set(wld.cur.x - Math.sin(wld.cur.yaw) * 0.2, wld.cur.y + seat - 0.42, wld.cur.z - Math.cos(wld.cur.yaw) * 0.2);
        wld.mane.root.rotation.set(wld.cur.pitch, wld.cur.yaw, wld.cur.roll, 'YXZ');
        wld.mane.body.rotation.set(0, 0, 0);
        wld.mane.legL.rotation.x = wld.mane.legR.rotation.x = -1.3; wld.mane.armL.rotation.x = wld.mane.armR.rotation.x = -1.2;
      }
      const os = wld.cur.model.root.userData.openSeat as { x: number; y: number; z: number } | undefined;
      if (os && !open) {
        // an open cart (the golf carts, golfcarts.ts): Mane at the wheel, hands on it
        const fx = Math.sin(wld.cur.yaw), fz = Math.cos(wld.cur.yaw);
        wld.mane.root.visible = true;
        wld.mane.root.position.set(wld.cur.x + fz * os.x + fx * os.z, wld.cur.y + os.y - 0.18, wld.cur.z - fx * os.x + fz * os.z);
        wld.mane.root.rotation.set(wld.cur.pitch, wld.cur.yaw, wld.cur.roll, 'YXZ');
        wld.mane.body.rotation.set(0, 0, 0);
        wld.mane.legL.rotation.x = wld.mane.legR.rotation.x = -1.45; wld.mane.armL.rotation.x = wld.mane.armR.rotation.x = -1.0;
      }
      if (wld.wipeout) {
        wld.wipeout = false; const sp = Math.abs(wld.cur.v);
        wld.exitCar(); wld.P.vy = 5; wld.P.grounded = false; wld.hurt(8);
        wld.toast('WIPEOUT!', 'DUST YOURSELF OFF, MANE. THE BIKE\'S RIGHT THERE.', 1600); Sound.sfx('crash', 0.5); wld.shake = Math.min(1, sp / 15);
      }
      if (wld.nino && wld.cur === wld.nino.veh) { wld.nino.ride(wld.mane, dt); prompt = wld.nino.menu ? '' : Math.abs(wld.cur.v) < 1.2 ? 'HOP OFF' : 'ASK NINO TO STOP'; }
      else {
        // (not while it's still rolling over: once it settles, on its wheels or stuck on its side or roof)
        const outOk = Math.abs(wld.cur.v) < 6 && !wld.cur.air && (!wld.cur.tumble || wld.cur.tumble.stuck);
        prompt = wld.mode === 'car' && outOk ? 'GET OUT' : '';
        if (Input.consume('action') && outOk) wld.exitCar();
      }
      if (Input.consume('radio')) wld.radio.next();
      if (Input.consume('radioPrev')) wld.radio.prev();
      if (Input.consume('horn')) {
        if (wld.cur.lights) { wld.cur.sirenOn = !wld.cur.sirenOn; wld.toast(wld.cur.sirenOn ? 'SIRENS ON' : 'SIRENS OFF', wld.cur.sirenOn ? 'TRAFFIC PULLS OVER FOR YOU' : '', 1200); if (!wld.cur.sirenOn) flash(wld.cur.lights, false, now); else wld.jobs.sirens(wld.cur); }
        else if (!wld.rideHorn(wld.cur)) Sound.sfx('horn', 0.5);
      }
      // R3 on a controller: start the ride's job (a fare, the shuttle, the ice cream chime) without honking
      // (and the side jobs, jobs.ts: Medic One, Engine 9, a patrol car, Big Blue and the delivery vans; again to quit)
      if (Input.consume('job') && !wld.jobs.key(wld.cur) && !wld.rideHorn(wld.cur)) wld.toast('NO JOB FOR THIS RIDE', 'TAXIS, MEDIC ONE, ENGINE 9, PATROL CARS, BIG BLUE, DELIVERY VANS, THE GATE SHUTTLE, THE ICE CREAM TRUCK AND THE RC VAN HAVE ONE', 2200);
      // drive-by soaking: hold LOOK left or right to lean out the window, FIRE to spray. No look: over the hood.
      const look = wld.mode !== 'car' || isTwo(wld.cur.model.style.kind) ? 0 : Input.isDown('lookL') ? -1 : Input.isDown('lookR') ? 1 : 0;
      wld.driveLook = look;
      if (wld.cur.hy && !look) wld.pumpHydraulics(wld.cur, dt);
      else if (wld.mode === 'car' && Input.isDown('fire') && (!wld.cur.cannon || look)) wld.driveBy(dt, look);
      else wld.fireT -= dt;
      // Engine 9's roof cannon: hold FIRE for a long, strong jet straight ahead
      if (wld.cur.cannon && !look && Input.isDown('fire')) {
        wld.cannonT -= dt;
        const q = new THREE.Vector3(); wld.cur.cannon.getWorldPosition(q);
        const fx = Math.sin(wld.cur.yaw), fz = Math.cos(wld.cur.yaw);
        for (let k = 0; k < 2; k++) wld.water.shoot(q.x + fx * 0.6, q.y + 0.1, q.z + fz * 0.6, fx, 0.16, fz, 26 + Math.abs(wld.cur.v) * 0.6, { spread: 0.035, size: 0.09 });
        if (wld.cannonT <= 0) { wld.cannonT = 0.35; Sound.sfx('spray', 0.35, 0.7); }
      }
      // still in it (not just stepped out above: he stands at the door exitSpot picked, not in the middle of the car)
      if (wld.mode === 'car') { wld.P.x = wld.cur.x; wld.P.z = wld.cur.z; }
    }
    if (wld.mode !== 'foot') wld.wasFoot = false;
    // squash and stretch: a spring on Mane's can, kicked by takeoffs and landings (on foot and on the board)
    wld.sqV += (-wld.sq * 240 - wld.sqV * 15) * dt; wld.sq = Math.max(-0.3, Math.min(0.22, wld.sq + wld.sqV * dt));
    if (wld.mode === 'car') { wld.sq = 0; wld.sqV = 0; }
    wld.mane.body.scale.set(1 - wld.sq * 0.45, 1 + wld.sq, 1 - wld.sq * 0.45);
    wld.dustStep(dt); wld.hitFadeStep(dt);
    Input.consume('jump'); Input.consume('radio'); Input.consume('radioPrev'); Input.consume('horn'); Input.consume('swap'); Input.consume('board'); Input.consume('job'); Input.consume('prevW'); Input.consume('nextW');
    if (wld.mode !== 'board') { $('trick').innerHTML = ''; $('bal').style.display = 'none'; wld.parks.hud(null); }
    wld.stage3cStep(dt);
    // cars sit where they were left
    for (const v of wld.vehicles) { const hy_ = v.model.root.userData.hopY ?? 0; v.model.root.position.set(v.x, v.y + hy_ - (v.model.root.userData.low ?? 0) + (v.model.root.userData.tipY ?? 0), v.z); v.model.root.rotation.set(v.pitch, v.yaw, v.roll + hy_ * 0.12, 'YXZ'); if (v.hy) wld.liftBody(v, dt); }
    if (wld.mode === 'car') wld.plantWheels(wld.cur, !!wld.cur.tumble);
    wld.slideStep(dt);
    wld.bumperStep(dt); wld.panelStep(dt); wld.backStep(dt, performance.now());
    wld.loopStep(dt);
    wld.aircraftStep(dt, now);
    wld.heliPadStep(dt);

    const actor = wld.actorPos();
    // Rib Run: step (or drive) into the red ring to start; you have to leave it before it'll start again
    const inRing = Math.hypot(actor.x - wld.runMarker.position.x, actor.z - wld.runMarker.position.z) < 3.2;
    if (!wld.run.on && !wld.jam.on && inRing && !wld.ringLatch) wld.startRun();
    wld.ringLatch = inRing;
    if (wld.run.on) {
      wld.run.time -= dt;
      const s = wld.run.stops[wld.run.i];
      $('timerT').textContent = clock(wld.run.time);
      $('timerS').textContent = `$${wld.run.cash} · ${Math.round(Math.hypot(s.x - actor.x, s.z - actor.z))} M`;
      ($('fresh').firstElementChild as HTMLElement).style.width = wld.run.fresh + '%';
      if (Math.hypot(s.x - actor.x, s.z - actor.z) < 4.5 && (wld.mode !== 'car' || Math.abs(wld.cur.v) < 5)) wld.deliver();
      else if (wld.run.time <= 0) wld.endRun(false);
    }
    // Skate Jam
    const inJam = !wld.REAL && Math.hypot(actor.x - JAM_SPOT.x, actor.z - JAM_SPOT.z) < 3 && wld.mode !== 'car';
    if (!wld.jam.on && !wld.run.on && !wld.parks.on && inJam && !wld.jamLatch) wld.startJam();
    wld.jamLatch = inJam;
    if (wld.jam.on) {
      wld.jam.time -= dt;
      $('timerT').textContent = clock(wld.jam.time);
      $('timerS').textContent = `SCORE ${wld.jam.score.toLocaleString()}`;
      if (wld.jam.time <= 0) wld.endJam();
    }
    wld.parks.step(dt, now);

    // Vinyl Records and the rest of the exploration layer
    wld.explore?.step(dt);

    // Pothole: trots after Mane when he's close, otherwise naps by the Pit
    {
      const dx = wld.P.x - wld.D.x, dz = wld.P.z - wld.D.z, d = Math.hypot(dx, dz);
      let sp = 0;
      wld.D.wet = Math.max(0, wld.D.wet - dt);
      if (wld.D.wet > 0) { wld.dog.body.rotation.z = Math.sin(wld.D.wet * 40) * 0.25; }
      else {
        wld.dog.body.rotation.z = 0;
        if (wld.mode !== 'car' && d < 16 && d > 2.2) { sp = Math.min(7, d * 1.4); wld.D.yaw = Math.atan2(dx, dz); }
        else if (d >= 16 && Math.hypot(366 - wld.D.x, 142 - wld.D.z) > 1) { sp = 3; wld.D.yaw = Math.atan2(366 - wld.D.x, 142 - wld.D.z); }
      }
      wld.D.x += Math.sin(wld.D.yaw) * sp * dt; wld.D.z += Math.cos(wld.D.yaw) * sp * dt;
      wld.C.resolve(wld.D, 0.4);
      wld.D.phase += sp * dt * 3;
      animateWalk(wld.dog, wld.D.phase, Math.min(1, sp / 3), 0.04);
      wld.dog.root.position.set(wld.D.x, heightAt(wld.D.x, wld.D.z), wld.D.z); wld.dog.root.rotation.y = wld.D.yaw;
      if (wld.mode === 'foot' && d < 5 && now > wld.D.barkAt) { wld.D.barkAt = now + 9000 + Math.random() * 6000; Sound.sfx('bark', 0.35); }
    }

    // traffic and people
    const threat = wld.mode === 'car' ? { x: wld.cur.x, z: wld.cur.z, vx: Math.sin(wld.cur.yaw) * wld.cur.v, vz: Math.cos(wld.cur.yaw) * wld.cur.v } : wld.mode === 'board' ? { x: wld.sk.x, z: wld.sk.z, vx: Math.sin(wld.sk.yaw) * wld.sk.v, vz: Math.cos(wld.sk.yaw) * wld.sk.v } : null;
    const others = wld.vehicles.map((v) => ({ x: v.x, z: v.z, r: v === wld.cur && wld.mode === 'car' ? 1.2 : -0.5 }));
    // Mane on foot is fair game: traffic doesn't stop for him (carHitsMane), only once he's down in the road
    if (wld.mode === 'board' || (wld.mode === 'foot' && wld.downT > 0)) others.push({ x: wld.P.x, z: wld.P.z, r: 0.5 });
    for (const u of wld.heat.units) others.push({ x: u.x, z: u.z, r: 1 });
    wld.updateSpills(dt);
    wld.wetLook.update(dt);
    if (wld.realTraffic) { wld.realTraffic.fx = wld.mode === 'car' ? wld.cur.x : wld.mode === 'board' ? wld.sk.x : wld.P.x; wld.realTraffic.fz = wld.mode === 'car' ? wld.cur.z : wld.mode === 'board' ? wld.sk.z : wld.P.z; }
    wld.control?.update(dt);
    if (wld.realTraffic) {
      // people walk around the cars that aren't traffic: yours (unless you're driving it at them), the parked ones, the police
      wld.realTraffic.solids.length = 0;
      // (the trolley always counts, even with Mane riding it: it drives itself and nobody walks through it)
      for (const v of wld.vehicles) if (v.model.root.visible && (v === wld.trolley || v.model.root.userData.selfDriven || !(v === wld.cur && wld.mode === 'car' && Math.abs(v.v) > 2))) { const [hl, hw] = footprint(v.model); wld.realTraffic.solids.push({ x: v.x, z: v.z, yaw: v.yaw, hl, hw }); }
      for (const u of wld.heat.units) if (Math.abs(u.v) < 2) { const [hl, hw] = footprint(u.model); wld.realTraffic.solids.push({ x: u.x, z: u.z, yaw: u.yaw, hl, hw }); }
      // a train at a crossing: the street waits (one up on a bridge overhead doesn't count)
      if (wld.trains) for (const c of wld.trains.cars) if (c.low) wld.realTraffic.solids.push({ x: c.x, z: c.z, yaw: c.yaw, hl: c.len / 2 + 0.6, hw: c.w / 2 });
    }
    wld.traffic.update(dt, others,
      (c: Car) => { if (Math.hypot(c.x - wld.P.x, c.z - wld.P.z) < 30) { Sound.sfx(c.aether ? 'recalc' : 'horn', 0.25, c.aether ? 1.3 : 1); wld.say(c.aether ? 'AETHERCAR' : 'DRIVER', c.aether ? 'RECALCULATING...' : 'MOVE, MANE!', () => new THREE.Vector3(c.x, 2.4, c.z), 1800); } },
      (p) => { if (Math.random() < 0.6) wld.say('', wld.DODGE[Math.floor(Math.random() * wld.DODGE.length)], () => new THREE.Vector3(p.x, 2.4, p.z), 1400); }, threat,
      // the police units are sirens too: traffic pulls over for them the same as for the engine and the medics, so they
      // don't drive the middle of the street straight through cars in both lanes
      [...wld.services.sirens, ...wld.heat.units.filter((u) => !u.parked && !u.leave && Math.abs(u.v) > 3).map((u) => ({ x: u.x, z: u.z, yaw: u.yaw })), ...(wld.mode === 'car' && wld.cur.sirenOn ? [{ x: wld.cur.x, z: wld.cur.z, yaw: wld.cur.yaw }] : [])]);
    // the light bar on any ride with its sirens on (Mane's, or one he left running) flashes; off, it goes dark
    for (const v of wld.vehicles) if (v.sirenOn && v.lights) flash(v.lights, true, now);
    wld.carHits(now);
    wld.carHitsMane(now);
    wld.streetStep(dt, now);
    wld.world.animate(now / 1000);
    // the I-40 bridge's traffic rolls on, and stops short for you if you're in its lane
    if (wld.world.bridgeTraffic) {
      const o = wld.mode === 'car' ? wld.cur.model.root : wld.mane.root, wx = wld.mode === 'car' ? wld.cur.x : wld.P.x, wz = wld.mode === 'car' ? wld.cur.z : wld.P.z;
      const wy = ((o.userData.standY as number | undefined) ?? 0) + (wld.mode === 'car' ? wld.cur.y : wld.P.y);
      const parked: { x: number; z: number; y: number; yaw: number; hl: number; hw: number }[] = [];
      for (const v of wld.vehicles) if (v.model.root.visible && !(wld.mode === 'car' && v === wld.cur) && nearBridge(v.x, v.z)) { const [hl, hw] = footprint(v.model); parked.push({ x: v.x, z: v.z, y: (v.model.root.userData.standY as number) + v.y, yaw: v.yaw, hl, hw }); }
      wld.world.bridgeTraffic.step(dt, { x: wx, z: wz, y: wy, stop: wld.mode !== 'foot' || wld.downT > 0 }, parked);
      if (wld.mode === 'foot' && wld.downT <= 0 && nearBridge(wld.P.x, wld.P.z)) { const h = wld.world.bridgeTraffic.strike(wld.P.x, wld.P.z, 0.45, wy); if (h) wld.runOver(h.vx, h.vz, h.sp, now); }
    }
    wld.crews.update(dt, wld.crewState());
    wld.potholes.update(dt, wld.mode === 'car' && !wld.cur.dead ? wld.cur : null);

    // water in the air
    wld.waterStop.x = wld.mode === 'car' ? wld.cur.x : wld.P.x; wld.waterStop.z = wld.mode === 'car' ? wld.cur.z : wld.P.z; wld.waterStop.y = wld.mode === 'car' ? wld.cur.y : wld.P.y + (wld.swimming ? 0.7 : 0);
    wld.waterStop.r = wld.mode === 'car' ? Math.max(1.1, wld.cur.model.width * 0.6) : 0.5; wld.waterStop.h = wld.mode === 'car' ? 2 : 1.5;
    wld.water.update(dt, wld.C, wld.wetHit, wld.waterStop);
    wld.litterStep(dt); wld.geyserStep(dt); wld.barkStep(dt); wld.wetStep(dt); wld.tireStep(dt); wld.outColdStep(dt); wld.sipStep(dt);

    // smoke
    for (const s of wld.smoke) {
      s.userData.t = (s.userData.t + dt * 0.12) % 1;
      const u = s.userData.t;
      s.position.set(wld.world.smoke.x + Math.sin(u * 7 + now / 900) * u * 2, wld.world.smoke.y + u * 12, wld.world.smoke.z - u * 4);
      s.scale.setScalar(1 + u * 5);
      (s.material as THREE.SpriteMaterial).opacity = 0.45 * (1 - u);
    }

    // zone card, prompt, buttons
    wld.showZone(wld.zoneHere(actor.x, actor.z) as Zone);
    $('prompt').style.display = prompt && !(isTouch && wld.mode === 'car') ? 'block' : 'none';
    $('prompt').textContent = (isTouch ? '' : 'E · ') + prompt;
    // in a ride the buttons say what they do there: the stick reads DRIVE / REVERSE, Action is EXIT, Jump the handbrake
    const boat = wld.mode === 'car' && isBoat(wld.cur.model.style.kind);
    document.body.classList.toggle('driving', wld.mode === 'car');
    const ride = boat ? 'boat' : wld.mode === 'car' && wld.isHeli(wld.cur) ? 'heli' : 'car';
    if (wld.mode === 'car' && $('stick').dataset.boat !== ride) { $('stick').dataset.boat = ride; $('stick').querySelector('.up')!.textContent = ride === 'boat' ? '▲ AHEAD' : ride === 'heli' ? '▲ TILT AHEAD' : '▲ DRIVE'; $('stick').querySelector('.dn')!.textContent = ride === 'boat' ? 'ASTERN ▼' : ride === 'heli' ? 'BACK ▼' : 'REVERSE ▼'; }
    $('bAction').textContent = prompt ? (prompt.startsWith('ASK') ? 'RIDE' : prompt.startsWith('HAIL') ? 'HAIL' : prompt.split(' ').slice(0, 2).join(' ')) : wld.mode === 'car' ? 'EXIT' : 'TALK';
    $('bJump').textContent = ride === 'heli' ? 'CLIMB' : wld.mode === 'car' ? 'HAND BRAKE' : wld.mode === 'board' ? 'OLLIE' : 'JUMP';
    $('bSprint').textContent = ride === 'heli' ? 'DESCEND' : wld.mode === 'car' ? (wld.cur.lights ? 'SIREN' : 'HORN') : 'RUN';
    $('bRadio').style.display = $('bRadioPrev').style.display = wld.mode === 'car' ? 'flex' : 'none';
    $('bJob').style.display = wld.mode === 'car' && (wld.jobs.on || wld.jobs.kindFor(wld.cur) !== '') ? 'flex' : 'none';
    $('bJob').textContent = wld.jobs.on ? 'QUIT' : 'JOB';
    $('bLookL').style.display = $('bLookR').style.display = wld.mode === 'car' && isTouch && !isTwo(wld.cur.model.style.kind) ? 'flex' : 'none';
    const low = wld.mode === 'car' && !!wld.cur.hy;
    $('bSwap').style.display = wld.mode === 'car' && !low ? 'none' : 'flex';
    $('bSwap').textContent = wld.mode === 'board' ? 'GRAB' : low ? 'BACK' : 'SWAP';
    $('bFire').style.display = 'flex';
    const aimable = wld.mode === 'foot' && wld.wpn >= 0 && BLASTERS[wld.wpn].kind !== 'slugger';
    $('bAim').style.display = aimable ? 'flex' : 'none'; $('bAim').classList.toggle('on', wld.aimMode);
    $('bShoulder').style.display = wld.aimMode ? 'flex' : 'none';
    $('bFire').textContent = wld.mode === 'board' ? 'FLIP' : wld.mode === 'car' ? (wld.cur.cannon ? 'HOSE' : low ? 'FRONT' : 'SPRAY') : wld.wpn < 0 ? 'PUNCH' : BLASTERS[wld.wpn].kind === 'slugger' ? 'SWING' : BLASTERS[wld.wpn].role === 'THROWN' || BLASTERS[wld.wpn].kind === 'charge' ? 'THROW' : 'FIRE';
    $('bBoard').style.display = wld.mode === 'car' ? 'none' : 'flex';
    $('bBoard').textContent = wld.mode === 'board' ? 'WALK' : 'BOARD';
    $('wIcon').style.opacity = wld.mode === 'foot' ? '1' : '0.5';
    if (wld.mode === 'car' && !wld.isHeli(wld.cur) && Input.isDown('sprint')) { Input.release('sprint'); Input.press('horn'); }
    wld.runMarker.rotation.y += dt; wld.dropBeam.rotation.y -= dt; wld.jamMarker.rotation.y += dt;

    wld.camera_(dt);
    wld.shake = Math.max(0, wld.shake - dt * 2);
  }

  const clock = (t: number) => `${Math.floor(Math.max(0, t) / 60)}:${String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0')}`;
}
