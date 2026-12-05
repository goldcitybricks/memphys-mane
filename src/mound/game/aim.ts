// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import * as THREE from 'three';
import { STOP } from '../bridge';
import { Input } from '../input';
import { Sound } from '../sound';
import { HAND_Y, type Rig } from '../models';
import { WATERWORKS } from '../gear';
import { AMMO, BLASTERS, FOREGRIP, makeBlaster, type WetHit } from '../blasters';
import { BAT_DUR, CHOP_DUR, reach } from '../hands';
import { heightAt } from '../skate';
import { type World, $, writeSave, type Tgt } from './ctx';

export function installAim(wld: World) {
  wld.batHitNow = batHitNow; wld.burstAt = burstAt; wld.dropCarry = dropCarry; wld.blasters = blasters; wld.wetHit = wetHit;
  // ---------- aim mode (GTA style): hold to aim (right mouse, L1 on a controller; the AIM button on a phone toggles it).
  // The camera tucks in over a shoulder with a crosshair and Mane walks while aiming; X, R3 or the phone's swap button
  // move the camera to the other shoulder. On a phone or a controller it locks on to the nearest person in view; with
  // the mouse it starts as free aim (the crosshair), and the wheel or Tab locks on. Tab turns lock-on off and on for
  // that kind of control; locked, a flick of the camera (mouse, right stick, a swipe) or the wheel steps to the next
  // one that way. With no lock the shots go to the crosshair.
  type Tgt = { o: object; at: () => { x: number; y: number; z: number } | null };
  const LOCK_R = 32;
  wld.aimMode = false; wld.aimLatch = false; let aimHeldT = 0; wld.shoulder = 1; let lockPad = true, lockMouse = false; wld.tgt = null; let tgtBlind = 0; wld.flick = 0; wld.flickIdle = 0; let flickCool = 0;
  const tv = new THREE.Vector3();
  const pickLog: { dir: number; from: number; to: number; wrap: boolean }[] = []; wld.pickLog = pickLog; // ?dev: the last few lock-on picks, in screen x
  function targets(): Tgt[] {
    const out: Tgt[] = [];
    for (const q of wld.traffic.peds) out.push({ o: q, at: () => q.rig.root.visible && q.hop <= 0 && q.down <= 0 ? { x: q.x, y: 1.1, z: q.z } : null });
    for (const o of wld.heat.officers) out.push({ o, at: () => o.down <= 0 ? { x: o.x, y: 1.15, z: o.z } : null });
    for (const w of wld.crews.who) out.push({ o: w, at: () => !w.quit && w.rig.root.visible ? { x: w.x, y: 1.1, z: w.z } : null });
    for (const l of wld.locals) out.push({ o: l, at: () => l.rig.root.visible && l.rig.root.parent === wld.scene ? { x: l.rig.root.position.x, y: 1.1, z: l.rig.root.position.z } : null });
    for (const c of wld.traffic.cars) out.push({ o: c, at: () => c.model.root.userData.riderRig && !c.spill ? { x: c.x, y: 1.25, z: c.z } : null });
    return out;
  }
  // where a target sits on screen, if it's in view, in reach and not behind a wall
  function onScreen(p: { x: number; y: number; z: number }) {
    const d = Math.hypot(p.x - wld.P.x, p.z - wld.P.z);
    if (d < 1 || d > LOCK_R) return null;
    tv.set(p.x, p.y, p.z).project(wld.camera);
    if (tv.z > 1 || Math.abs(tv.x) > 1 || Math.abs(tv.y) > 1) return null;
    const sx = tv.x, sy = tv.y;
    if (wld.C.ray(wld.P.x, wld.P.y + 1, wld.P.z, p.x, p.y, p.z, 0.05) < 0.95) return null;
    return { sx, sy, d };
  }
  // dir 0: whoever's nearest the middle of the view (a nearer one wins a close call); dir 1 / -1: the next one to the
  // right / left of the current lock, wrapping round to the far side when there's nobody further that way
  function pickTarget(dir: number): Tgt | null {
    const cp = wld.tgt?.at();
    const cs = cp ? (tv.set(cp.x, cp.y, cp.z).project(wld.camera), tv.x) : 0;
    let best: Tgt | null = null, bs = Infinity, wrap: Tgt | null = null, ws = Infinity, bx = 0, wx = 0;
    for (const t of targets()) {
      if (dir && wld.tgt && t.o === wld.tgt.o) continue;
      const p = t.at(); if (!p) continue;
      const s = onScreen(p); if (!s) continue;
      if (!dir) { const sc = Math.hypot(s.sx, s.sy * 0.6) + s.d / LOCK_R * 0.35; if (sc < bs) { bs = sc; best = t; bx = s.sx; } continue; }
      const dx = (s.sx - cs) * dir;
      if (dx > 0.005) { const sc = dx + Math.abs(s.sy) * 0.3; if (sc < bs) { bs = sc; best = t; bx = s.sx; } }
      else if (dx < ws) { ws = dx; wrap = t; wx = s.sx; }
    }
    pickLog.push({ dir, from: cs, to: best ? bx : wx, wrap: !best && !!wrap }); if (pickLog.length > 6) pickLog.shift();
    return best ?? wrap ?? (dir ? wld.tgt : null);
  }
  function aimStep(dt: number, aimable: boolean) {
    if (Input.consume('aimTog')) wld.aimLatch = !wld.aimLatch;
    const sw = Input.consume('shoulder') || Input.consume('behind'), lt = Input.consume('lockTog');
    const cyc = (Input.consume('cycleR') ? 1 : 0) - (Input.consume('cycleL') ? 1 : 0);
    const held = Input.isDown('aim');
    // a quick tap of L1 still swings the camera round behind him, as it did before it became the aim button
    if (!held && aimHeldT > 0 && aimHeldT < 0.2 && !Input.dragging && !wld.aimLatch) { wld.camYaw = wld.P.yaw + Math.PI; wld.camPitch = 0.28; }
    aimHeldT = held ? aimHeldT + dt : 0;
    if (!aimable) wld.aimLatch = false;
    const on = aimable && (held || wld.aimLatch);
    const lockPref = Input.rmb ? lockMouse : lockPad;
    if (on && !wld.aimMode) { wld.tgt = lockPref ? pickTarget(0) : null; wld.flick = 0; tgtBlind = 0; }
    wld.aimMode = on;
    if (!on) { wld.tgt = null; return; }
    if (sw) { wld.shoulder = -wld.shoulder; Sound.sfx('whiff', 0.15, 1.8); }
    if (lt) {
      const lk = !lockPref; if (Input.rmb) lockMouse = lk; else lockPad = lk;
      wld.tgt = lk ? pickTarget(0) : null; wld.toast(lk ? 'LOCK-ON' : 'FREE AIM', lk ? 'AIMING LOCKS ON TO THE NEAREST' : 'AIM AT THE CROSSHAIR', 1000);
    }
    wld.aimT = Math.max(wld.aimT, 0.15);
    wld.scopeWant = Math.max(wld.scopeWant, 0.5);
    flickCool -= dt;
    let st = cyc;
    if (!st && wld.tgt && flickCool <= 0 && Math.abs(wld.flick) > 60) st = Math.sign(wld.flick);
    if (st) { const n = wld.tgt ? pickTarget(st) : pickTarget(0); if (n && n !== wld.tgt) { wld.tgt = n; Sound.sfx('blip', 0.12, 2.2); } wld.flick = 0; flickCool = 0.3; }
    // the lock drops someone who's down, gone, out of reach or out of sight for a moment, and moves on to the next
    if (wld.tgt) {
      const p = wld.tgt.at();
      const lost = !p || Math.hypot(p.x - wld.P.x, p.z - wld.P.z) > LOCK_R * 1.25;
      tgtBlind = !lost && wld.C.ray(wld.P.x, wld.P.y + 1, wld.P.z, p!.x, p!.y, p!.z, 0.05) < 0.95 ? tgtBlind + dt : 0;
      if (lost || tgtBlind > 0.8) { wld.tgt = null; wld.tgt = lockPref ? pickTarget(0) : null; tgtBlind = 0; }
    }
    // locked: the camera swings round to keep them in front
    const tp = wld.tgt?.at();
    if (tp) {
      let d = Math.atan2(tp.x - wld.P.x, tp.z - wld.P.z) + Math.PI - wld.camYaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      wld.camYaw += d * Math.min(1, dt * 9);
    }
  }
  function softTarget(range: number, fx: number, fz: number) {
    const cone = Input.touch ? 0.93 : 0.96;
    let best: { x: number; y: number; z: number } | null = null, bs = -1;
    const consider = (x: number, y: number, z: number) => {
      const dx = x - wld.P.x, dz = z - wld.P.z, d = Math.hypot(dx, dz);
      if (d < 1 || d > range) return;
      const c = (dx * fx + dz * fz) / d;
      if (c < cone) return;
      if (wld.C.ray(wld.P.x, wld.P.y + 1, wld.P.z, x, y, z, 0.05) < 0.95) return; // a wall in the way: not a target
      const sc = c - d / range * 0.04; // the closer to the line wins, the nearer one breaks a tie
      if (sc > bs) { bs = sc; best = { x, y, z }; }
    };
    for (const q of wld.traffic.peds) if (q.rig.root.visible && q.hop <= 0) consider(q.x, q.down > 0 ? 0.3 : 1.1, q.z);
    for (const o of wld.heat.officers) consider(o.x, o.down > 0 ? 0.3 : 1.15, o.z);
    for (const w of wld.crews.who) if (!w.quit && w.rig.root.visible) consider(w.x, 1.1, w.z);
    for (const l of wld.locals) if (l.rig.root.visible && l.rig.root.parent === wld.scene) consider(l.rig.root.position.x, 1.1, l.rig.root.position.z);
    for (const c of wld.traffic.cars) if (c.model.root.userData.riderRig && !c.spill) consider(c.x, 1.25, c.z);
    return best as { x: number; y: number; z: number } | null;
  }
  // the swing itself is a pose over time (hands.ts); it connects partway through, as the bat comes across the front
  function batSwing() {
    const down = !!wld.downedAhead(2.8) && !wld.standingAhead(2.4);
    if (!wld.moves.swing(down)) return;
    wld.fireT = down ? CHOP_DUR : BAT_DUR;
    setTimeout(() => Sound.sfx('whiff', 0.55, 0.75), 120);
    wld.P.vx += Math.sin(wld.P.yaw) * 1.4; wld.P.vz += Math.cos(wld.P.yaw) * 1.4; // a stride into it
  }
  function batHitNow() {
    const { fx, fz } = wld.camForward(), mx = Math.sin(wld.P.yaw), mz = Math.cos(wld.P.yaw);
    if (wld.explore?.mayhemMelee(wld.P.x, wld.P.z, wld.P.yaw, 2.6)) { wld.feelHit(0.36); Sound.sfx('tonk', 0.8, 0.55); return; }
    if (wld.breakNear(wld.P.x + mx * 1.3, wld.P.z + mz * 1.3, 0.8, true, mx, mz)) wld.feelHit(0.3);
    if (wld.crews.slap(wld.P.x, wld.P.z, wld.P.yaw, true)) { wld.feelHit(0.36); Sound.sfx('tonk', 0.8, 0.55); return; }
    for (const o of wld.heat.officers) {
      if (o.down > 0) continue;
      const dx = o.x - wld.P.x, dz = o.z - wld.P.z, d = Math.hypot(dx, dz);
      if (d > 2.4 || dx * mx + dz * mz < d * 0.2) continue;
      wld.heat.knock(o, wld.P.x, wld.P.z, 6); wld.addHeat(4); Sound.sfx('tonk', 0.8, 0.55); wld.feelHit(0.36);
      wld.say('OFFICER', ['OFFICER DOWN!', 'WITH A BAT, MANE?!', 'MY BADGE!'][Math.floor(Math.random() * 3)], () => new THREE.Vector3(o.x, 1.6, o.z), 1400);
      return;
    }
    let n = 0;
    for (const q of wld.traffic.peds) {
      if (!q.rig.root.visible || q.down > 0 || q.hop > 0) continue;
      const dx = q.x - wld.P.x, dz = q.z - wld.P.z, d = Math.hypot(dx, dz);
      if (d < 2.4 && Math.max(dx * mx + dz * mz, dx * fx + dz * fz) > d * 0.2 && n < 2) { wld.bonk(q, true); n++; }
    }
    if (!n) for (const c of wld.traffic.cars) if (Math.hypot(c.x - wld.P.x, c.z - wld.P.z) < 3) { c.bump = 0.5; Sound.sfx('tonk', 0.4, 0.6); break; }
  }
  function throwIt(kind: 'bottle' | 'charge', power: number, mx: number, my: number, mz: number, fx: number, fz: number) {
    const obj = makeBlaster(kind); obj.scale.setScalar(1.6); obj.position.set(mx, my, mz); wld.scene.add(obj);
    const sp = kind === 'charge' ? 9 : 8 + power * 9;
    wld.thrown.push({ kind, obj, x: mx, y: my, z: mz, vx: fx * sp, vy: 3.5 + power * 2.5, vz: fz * sp, stuck: false, t: 0 });
    Sound.sfx('throw', 0.45, kind === 'bottle' ? 1.2 : 1.4);
  }
  // a splash charge or a shattered bottle: everything in reach gets soaked
  function burstAt(x: number, y: number, z: number, r: number) {
    wld.water.burst(x, Math.max(heightAt(x, z), y), z, r);
    wetHit({ x, y: 0.8, z, r, power: 4 });
    Sound.sfx('geyser', 0.45, 1.2); wld.shake = Math.max(wld.shake, Math.max(0, 0.3 - Math.hypot(x - wld.P.x, z - wld.P.z) * 0.01));
  }
  function thrownStep(dt: number) {
    for (let i = wld.thrown.length - 1; i >= 0; i--) {
      const t = wld.thrown[i]; t.t += dt;
      if (!t.stuck) {
        t.vy -= 11 * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt;
        t.obj.rotation.x += dt * 9;
        const g = heightAt(t.x, t.z) + 0.05, hitWall = t.y < 6 && !wld.C.free(t.x - 0.1, t.z - 0.1, t.x + 0.1, t.z + 0.1);
        if (t.y <= g || hitWall) {
          if (t.kind === 'bottle') {
            // the glass breaks and leaves a puddle that soaks whoever walks through for a few seconds
            burstAt(t.x, g, t.z, 2.2); Sound.sfx('clang', 0.4, 2.2);
            wld.puddles.push({ x: t.x, z: t.z, t: 7, tick: 0 });
            t.obj.removeFromParent(); wld.thrown.splice(i, 1); continue;
          }
          t.stuck = true; t.y = Math.max(g, t.y); t.obj.rotation.set(0, t.obj.rotation.y, 0); Sound.sfx('tonk', 0.3, 1.6);
        }
      }
      t.obj.position.set(t.x, t.y, t.z);
      if (t.kind === 'charge') { const light = t.obj.children[1] as THREE.Mesh | undefined; if (light) light.visible = Math.floor(t.t * 3) % 2 === 0; }
    }
    for (let i = wld.puddles.length - 1; i >= 0; i--) {
      const p = wld.puddles[i]; p.t -= dt; p.tick -= dt;
      if (p.t <= 0) { wld.puddles.splice(i, 1); continue; }
      if (p.tick <= 0) { p.tick = 0.4; wld.water.burst(p.x, heightAt(p.x, p.z), p.z, 0.6); quietHits = true; wetHit({ x: p.x, y: 0.5, z: p.z, r: 2.2, power: 4 }); quietHits = false; }
    }
  }
  // what people drop: a weapon lying on the ground for 40 seconds, yours if you walk over it
  const dropped: { b: number; obj: THREE.Object3D; x: number; z: number; until: number }[] = []; wld.dropped = dropped;
  function dropCarry(rig: Rig, x: number, z: number) {
    const b = rig.root.userData.carry as number | undefined;
    if (b === undefined) return;
    (rig.root.userData.carryObj as THREE.Object3D | undefined)?.removeFromParent();
    rig.root.userData.carry = undefined;
    const g = new THREE.Group();
    const m = makeBlaster(BLASTERS[b].kind); m.scale.setScalar(BLASTERS[b].max && BLASTERS[b].role === 'THROWN' ? 3.2 : 2); m.position.y = 0.55; g.add(m);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 4, 20), new THREE.MeshBasicMaterial({ color: '#5ce1ff' })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.2; g.add(ring);
    const px = x + (Math.random() - 0.5), pz = z + (Math.random() - 0.5);
    g.position.set(px, 0, pz); wld.scene.add(g);
    dropped.push({ b, obj: g, x: px, z: pz, until: performance.now() + 40000 });
  }
  function droppedStep(dt: number, now: number) {
    for (let i = dropped.length - 1; i >= 0; i--) {
      const d = dropped[i];
      d.obj.rotation.y += dt * 2;
      if (now > d.until) { d.obj.removeFromParent(); dropped.splice(i, 1); continue; }
      if (wld.mode !== 'foot' || Math.hypot(wld.P.x - d.x, wld.P.z - d.z) > 1.4) continue;
      const b = d.b, B = BLASTERS[b];
      if (wld.carried.includes(b)) { wld.ammo[b] = Math.min(B.max, wld.ammo[b] + Math.ceil(B.max / 2)); wld.toast(B.name, B.max ? `+${Math.ceil(B.max / 2)} ${AMMO[B.ammo].water}` : 'YOU ALREADY HAVE ONE', 1200); }
      else { wld.carried.push(b); wld.ammo[b] = B.max; wld.save.carried = wld.carried; writeSave(wld.save); wld.toast(`PICKED UP THE ${B.name}`, `${B.role} · ${B.tip} · ${wld.carried.length} OF ${BLASTERS.length} FOUND`, 2600); wld.equip(b, false); }
      Sound.sfx('pickup', 0.6); wld.showWeapon();
      d.obj.removeFromParent(); dropped.splice(i, 1);
    }
    // officers come armed: a pistol on patrol, an SMG once it heats up, a rifle at the top
    for (const o of wld.heat.officers) {
      if (o.rig.root.userData.armed) continue;
      o.rig.root.userData.armed = true; wld.armRig(o.rig, wld.heat.level >= 5 ? 8 : wld.heat.level >= 3 ? 7 : 0);
    }
  }
  function blasters(dt: number, _now: number) {
    thrownStep(dt); droppedStep(dt, performance.now());
    wld.scopeWant = 0;
    aimStep(dt, wld.wpn >= 0 && !wld.wheelOpen && BLASTERS[wld.wpn].kind !== 'slugger');
    if (wld.wpn < 0 || wld.wheelOpen) {
      wld.aimT = 0; wld.charge = 0; wld.jet = 0; wld.holdT = 0; wld.lockOn = null; wld.lockRing.visible = false; $('chg').style.display = 'none'; wld.guns.forEach((g) => (g.visible = false)); wld.pack.visible = false; wld.wasHeld = false;
      if (wld.wpn < 0 && !wld.wheelOpen) { wld.slap(dt); wld.movesStep(dt); if (wld.moves.posePunch(wld.mane)) wld.fistL = wld.fistR = wld.moves.guard > 0.2 || !!wld.moves.punch; }
      return;
    }
    if (BLASTERS[wld.wpn].kind !== 'slugger' && wld.moves.busy) wld.moves.cancel();
    wld.movesStep(dt);
    const b = BLASTERS[wld.wpn];
    const held = Input.isDown('fire'), pressed = held && !wld.wasHeld, released = !held && wld.wasHeld;
    wld.wasHeld = held;
    const heldFor = wld.holdT; wld.holdT = held ? wld.holdT + dt : 0;
    wld.fireT -= dt;
    wld.aimT = Math.max(0, wld.aimT - dt);
    let { fx, fz } = wld.camForward();
    let up = 0.1 + (0.3 - wld.camPitch) * 0.5;
    // the stream blasters: thrown at whoever's on the line (see softTarget), with the drop worked out
    const SOFT: Partial<Record<string, [number, number]>> = { drizzler: [24, 22], spritzer: [22, 20], triple: [21, 19], sprinkler: [18, 13], pack: [11, 7] };
    const sv = SOFT[b.kind];
    // free aim (see freeAim): every blaster but the bat and the two scoped ones (those aim down the camera, so on a
    // phone sliding off FIRE turns the camera instead)
    const scoped = b.kind === 'storm' || b.kind === 'cannon';
    let fa = b.kind !== 'slugger' && !scoped ? wld.freeAim() : null;
    // aim mode: at the locked target, or with no lock, through the crosshair
    const tp = wld.aimMode && !scoped ? wld.tgt?.at() : null;
    if (tp) { const x = tp.x - wld.P.x, z = tp.z - wld.P.z, d = Math.hypot(x, z) || 1; fa = { fx: x / d, fz: z / d, d, y: tp.y }; }
    else if (wld.aimMode && !scoped) fa = wld.freeAim([0, 0]);
    if (fa) {
      fx = fa.fx; fz = fa.fz; wld.aimYaw = Math.atan2(fx, fz);
      if (fa.d) { const ed = Math.min(fa.d, sv ? sv[1] : 24), v = sv ? sv[0] : 24; up = Math.max(-0.4, Math.min(0.6, (fa.y - wld.P.y - 0.95) / ed + 4.9 * ed / (v * v))); }
    } else if (pressed || (!held && wld.aimT <= 0)) wld.aimYaw = null;
    if (scoped && Input.aimOn) { Input.camDX += Input.aimX * 420 * dt; Input.camDY -= Input.aimY * 260 * dt; Input.lastDrag = performance.now(); }
    // the muzzle: in his hand, out the way he's shooting (he may still be turning to face it)
    const fy = wld.aimYaw ?? wld.P.yaw;
    const rx = -Math.cos(fy), rz = Math.sin(fy);
    const hs = FOREGRIP[b.kind] ? 0.13 : 0.36; // the long ones are held in to the middle of the chest
    const mx = wld.P.x + Math.sin(fy) * 0.75 + rx * hs, mz = wld.P.z + Math.cos(fy) * 0.75 + rz * hs, my = wld.P.y + 0.95;
    wld.soft = sv && !tp && (held || wld.aimT > 0) ? softTarget(sv[1], fx, fz) : null;
    wld.softYaw = null;
    if (wld.soft && sv) {
      const ex = wld.soft.x - mx, ez = wld.soft.z - mz, ed = Math.hypot(ex, ez) || 1;
      fx = ex / ed; fz = ez / ed; up = (wld.soft.y - my) / ed + 4.9 * ed / (sv[0] * sv[0]);
      wld.softYaw = Math.atan2(wld.soft.x - wld.P.x, wld.soft.z - wld.P.z);
    }
    const has = b.max === 0 || wld.ammo[wld.wpn] > 0;
    const use = () => { if (b.max > 0) wld.ammo[wld.wpn]--; wld.showWeapon(); };
    const empty = () => { if (wld.fireT < -0.4) { wld.toast(`OUT OF ${AMMO[b.ammo].water}`, `GRAB ${AMMO[b.ammo].grab} OR HIT A MEMPHYS MACHINE`, 1800); Sound.sfx('drain', 0.3); wld.fireT = 0.6; } };
    // where the scoped weapons point: straight down the camera's line of sight
    const aimDir = () => { wld.camera.getWorldDirection(wld.camDir); return { x: wld.camDir.x, y: wld.camDir.y + 0.02, z: wld.camDir.z }; };
    if (wld.swingT > 0) { wld.swingT = Math.max(0, wld.swingT - dt); wld.mane.armR.rotation.x = -Math.sin(Math.PI * (1 - wld.swingT / 0.32)) * 2.1; }
    let showCharge = 0;
    switch (b.kind) {
      case 'slugger':
        if (pressed && wld.fireT <= 0) batSwing();
        break;
      case 'drizzler': // single shot per tap
        if (pressed) { wld.aimT = 0.5; if (!has) empty(); else if (wld.fireT <= 0) { wld.fireT = 0.22; use(); for (let k = 0; k < 6; k++) wld.water.shoot(mx + fx * k * 0.08, my, mz + fz * k * 0.08, fx, up, fz, 24, { size: 0.07, spread: 0.015 }); Sound.sfx('spray', 0.3, 1.5); wld.recoil(0.4, 0.3); } }
        break;
      case 'spritzer': // full auto, light and a little loose
        if (held) { wld.aimT = 0.4; if (!has) empty(); else if (wld.fireT <= 0) { wld.fireT = 0.06; use(); wld.water.shoot(mx, my, mz, fx, up, fz, 22, { size: 0.06, spread: wld.soft ? 0.04 : 0.07 }); wld.recoil(0.1); if (Math.random() < 0.3) Sound.sfx('spray', 0.16, 1.4); } }
        break;
      case 'triple': // full auto, three streams
        if (held) { wld.aimT = 0.4; if (!has) empty(); else if (wld.fireT <= 0) { wld.fireT = 0.09; use(); wld.recoil(0.15); for (const o of [-0.09, 0, 0.09]) wld.water.shoot(mx + Math.cos(wld.P.yaw) * o * 2, my, mz - Math.sin(wld.P.yaw) * o * 2, fx + fz * o * 0.4, up, fz - fx * o * 0.4, 21, { size: 0.065, spread: 0.06 }); if (Math.random() < 0.3) Sound.sfx('spray', 0.18, 1.1); } }
        break;
      case 'sprinkler': // one big square blast, then a pump
        if (pressed) {
          wld.aimT = 0.5;
          if (!has) empty();
          else if (wld.fireT <= 0) {
            wld.fireT = 0.85; use(); wld.shake = Math.max(wld.shake, 0.12); wld.recoil(0.9, 2.2); wld.muzzle(mx, my, mz, fx, fz, 6);
            for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) { const a = i * 0.07, c = Math.cos(a), sn = Math.sin(a); wld.water.shoot(mx, my, mz, fx * c + fz * sn, up + j * 0.06, -fx * sn + fz * c, 18, { size: 0.085, spread: 0.03 }); }
            Sound.sfx('geyser', 0.35, 1.5); setTimeout(() => Sound.sfx('piston', 0.3, 1.2), 380);
          }
        }
        break;
      case 'pack': // a wide cloud of spray, up close
        if (held) { wld.aimT = 0.4; if (!has) empty(); else if (wld.fireT <= 0) { wld.fireT = 0.02; use(); wld.recoil(0.03); for (let k = 0; k < 3; k++) { const a = (Math.random() - 0.5) * 0.7, c = Math.cos(a), sn = Math.sin(a); wld.water.shoot(mx, my, mz, fx * c + fz * sn, up + (Math.random() - 0.3) * 0.25, -fx * sn + fz * c, 9 + Math.random() * 4, { size: 0.07, spread: 0.2, life: 0.75 }); } if (Math.random() < dt * 8) Sound.sfx('spray', 0.2, 0.8); } }
        break;
      case 'gulp': // a water bomb that flies straight and bursts big
        if (pressed) { wld.aimT = 0.6; if (!has) empty(); else if (wld.fireT <= 0) { wld.fireT = 1.2; use(); wld.water.shoot(mx, my + 0.1, mz, fx, up * 0.4, fz, 26, { ball: true, size: 0.34, spread: 0.005, grav: 0.22 }); Sound.sfx('geyser', 0.5, 0.8); wld.shake = Math.max(wld.shake, 0.15); wld.recoil(1, 2.8); wld.muzzle(mx, my, mz, fx, fz, 5); } }
        break;
      case 'storm': // hold to aim in, firing fast and true
        if (held) {
          wld.aimT = 0.4; wld.scopeWant = 0.55;
          if (!has) empty();
          else if (wld.fireT <= 0 && wld.scope > 0.3) { wld.fireT = 0.075; use(); wld.recoil(0.12, 0, 0.006); const d = aimDir(); wld.water.shoot(mx, my + 0.1, mz, d.x, d.y, d.z, 32, { size: 0.06, spread: 0.012, grav: 0.35 }); if (Math.random() < 0.3) Sound.sfx('spray', 0.18, 1.6); }
        }
        break;
      case 'cannon': // hold to scope in and lock on, let go to fire one long hard jet
        if (held) {
          wld.aimT = 0.4; wld.scopeWant = 1;
          if (!has) empty();
          else if (wld.scope > 0.5) wld.lockOn = wld.findLock();
        } else if (released && has && wld.scope > 0.5) {
          let d = aimDir();
          if (wld.lockOn) { const dx = wld.lockOn.x - mx, dy = wld.lockOn.y - my - 0.1, dz = wld.lockOn.z - mz, l = Math.hypot(dx, dy, dz); d = { x: dx / l, y: dy / l, z: dz / l }; }
          use(); wld.fireT = 0.9; wld.aimT = 0.6; wld.recoil(1.3, 4.2, 0.07); wld.muzzle(mx, my + 0.1, mz, d.x, d.z, 8);
          for (let k = 0; k < 6; k++) wld.water.shoot(mx + d.x * k * 0.25, my + 0.1 + d.y * k * 0.25, mz + d.z * k * 0.25, d.x, d.y, d.z, 75, { size: 0.1, spread: 0.002, grav: 0.04 });
          Sound.sfx('geyser', 0.5, 1.3); wld.shake = Math.max(wld.shake, 0.1);
        }
        if (!held) wld.lockOn = null;
        break;
      case 'balloon': case 'bottle': // hold to wind up, let go to throw
        if (held && has) { wld.aimT = 0.4; wld.charge = Math.min(1, wld.charge + dt * 1.2); showCharge = wld.charge; }
        else if (held && pressed) empty();
        if (released && wld.charge > 0) {
          use(); wld.aimT = 0.5; wld.swingT = 0.32; wld.P.vx += Math.sin(wld.P.yaw) * (1 + wld.charge * 1.5); wld.P.vz += Math.cos(wld.P.yaw) * (1 + wld.charge * 1.5); // steps into the throw
          if (b.kind === 'balloon') { wld.water.shoot(mx, my + 0.3, mz, fx, 0.45, fz, 8 + wld.charge * 10, { ball: true, size: 0.2, spread: 0.01 }); Sound.sfx('throw', 0.45, 1.3); }
          else throwIt('bottle', wld.charge, mx, my + 0.3, mz, fx, fz);
          wld.charge = 0;
        }
        break;
      // the big four (MEMPHYS WATERWORKS, gear.ts)
      case 'hog': { // hold to spin the barrels up, then a torrent from all six; let go and they spin down
        const spin = wld.guns[wld.wpn].userData.spin as THREE.Object3D | undefined;
        if (held && has) { wld.aimT = 0.4; wld.jet = Math.min(1, wld.jet + dt / 0.45); showCharge = wld.jet < 1 ? wld.jet : 0; if (wld.jet < 1 && Math.random() < dt * 10) Sound.sfx('piston', 0.12, 2.2); }
        else { wld.jet = Math.max(0, wld.jet - dt * 1.6); if (held && pressed) empty(); }
        if (spin) spin.rotation.z += dt * 40 * wld.jet;
        if (held && wld.jet >= 1) {
          if (!has) empty();
          else if (wld.fireT <= 0) {
            wld.fireT = 0.035; use(); wld.recoil(0.07, 0.35);
            for (let k = 0; k < 2; k++) { const a = (Math.random() - 0.5) * 0.08, c = Math.cos(a), sn = Math.sin(a); wld.water.shoot(mx, my, mz, fx * c + fz * sn, up + (Math.random() - 0.5) * 0.05, -fx * sn + fz * c, 25, { size: 0.085, spread: 0.05, r: 0.8 }); }
            wld.shake = Math.max(wld.shake, 0.04); if (Math.random() < 0.35) Sound.sfx('spray', 0.2, 0.9);
          }
        }
        break;
      }
      case 'flood': // one giant torpedo that flies flat and bursts like a broken water main
        if (pressed) {
          wld.aimT = 0.7;
          if (!has) empty();
          else if (wld.fireT <= 0) {
            wld.fireT = 1.6; use(); wld.recoil(1.4, 5, 0.05); wld.muzzle(mx, my + 0.15, mz, fx, fz, 10); wld.shake = Math.max(wld.shake, 0.25);
            wld.water.shoot(mx + fx * 0.6, my + 0.15, mz + fz * 0.6, fx, up * 0.3, fz, 30, { ball: true, size: 0.5, spread: 0.002, grav: 0.12, boom: 6.5, life: 1.4 });
            Sound.sfx('geyser', 0.6, 0.6); setTimeout(() => Sound.sfx('piston', 0.35, 0.8), 700);
          }
        }
        break;
      case 'hose': // a long hard stream: every few drops hits like a burst and knocks them off their feet
        if (held) {
          wld.aimT = 0.4;
          if (!has) empty();
          else if (wld.fireT <= 0) {
            wld.fireT = 0.022; use(); wld.recoil(0.05, 0.6); wld.hoseN++;
            wld.water.shoot(mx, my, mz, fx, up * 0.7, fz, 34, { size: 0.1, spread: 0.012, grav: 0.45, ...(wld.hoseN % 6 === 0 ? { pow: 4, r: 1 } : {}) });
            if (Math.random() < 0.3) Sound.sfx('spray', 0.24, 0.7);
          }
        }
        break;
      case 'slush': // a pump gun: a fan of iced slush, every chunk a little burst
        if (pressed) {
          wld.aimT = 0.5;
          if (!has) empty();
          else if (wld.fireT <= 0) {
            wld.fireT = 0.95; use(); wld.shake = Math.max(wld.shake, 0.14); wld.recoil(1, 2.6); wld.muzzle(mx, my, mz, fx, fz, 7);
            for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.075 + (Math.random() - 0.5) * 0.04, c = Math.cos(a), sn = Math.sin(a); wld.water.shoot(mx, my, mz, fx * c + fz * sn, up + (Math.random() - 0.4) * 0.12, -fx * sn + fz * c, 20, { size: 0.12, spread: 0.02, pow: 4, r: 1.1, life: 1.2 }); }
            Sound.sfx('geyser', 0.35, 1.9); setTimeout(() => Sound.sfx('piston', 0.3, 1.5), 400);
          }
        }
        break;
      case 'charge': { // tap to toss one, hold to set them all off
        const placed = wld.thrown.filter((t) => t.kind === 'charge');
        if (held && !wld.detonated && wld.holdT > 0.4 && placed.length) {
          for (const t of placed) { burstAt(t.x, t.y, t.z, 3.4); t.obj.removeFromParent(); wld.thrown.splice(wld.thrown.indexOf(t), 1); }
          wld.detonated = true; Sound.sfx('blip', 0.5, 0.7);
        } else if (released && !wld.detonated && heldFor < 0.4) {
          if (!has) empty();
          else if (placed.length >= 3) wld.toast('THREE OUT ALREADY', 'HOLD FIRE TO SET THEM OFF', 1400);
          else { use(); wld.swingT = 0.32; throwIt('charge', 0.3, mx, my + 0.3, mz, fx, fz); }
        }
        if (!held) wld.detonated = false;
        showCharge = held && !wld.detonated && placed.length ? Math.min(1, wld.holdT / 0.4) : 0;
        break;
      }
    }
    ($('chg').firstElementChild as HTMLElement).style.width = showCharge * 100 + '%';
    $('chg').style.display = showCharge > 0 ? 'block' : 'none';
    // the lock ring sits on whoever the long shot is locked onto
    const tgtP = wld.aimMode ? wld.tgt?.at() : null;
    const ring = wld.lockOn ?? tgtP ?? (wld.aimT > 0 ? wld.soft : null);
    wld.lockRing.visible = !!ring;
    if (ring) { wld.lockRing.position.set(ring.x, ring.y, ring.z); wld.lockRing.lookAt(wld.camera.position); wld.lockRing.scale.setScalar((wld.lockOn ? 1 : tgtP ? 0.75 : 0.45) * (1 + Math.sin(performance.now() / 90) * 0.08)); }
    // aim pose: the blaster arm comes up when you shoot, blending in quick and settling out slower; recoil kicks
    // the arm up and rocks the body back; a fresh blaster swings up from the hip; a throw winds back with the charge
    wld.rec *= Math.exp(-dt * 9); wld.climb *= Math.exp(-dt * 6); wld.drawT = Math.max(0, wld.drawT - dt);
    const aimWant = wld.aimT > 0 && wld.swingT <= 0 ? 1 : 0;
    wld.aimBlend += (aimWant - wld.aimBlend) * Math.min(1, dt * (aimWant ? 18 : 6));
    if (wld.swingT <= 0 && wld.aimBlend > 0.01) {
      const ax = -Math.PI / 2 + (wld.camPitch - wld.climb - 0.28) * 0.6 - 0.12;
      wld.mane.armR.rotation.x += (ax - wld.mane.armR.rotation.x) * wld.aimBlend; wld.mane.armL.rotation.x += (-1.1 - wld.mane.armL.rotation.x) * wld.aimBlend;
    }
    if ((b.kind === 'balloon' || b.kind === 'bottle') && wld.charge > 0) wld.mane.armR.rotation.x = -1.2 + wld.charge * 1.9;
    wld.mane.armR.rotation.x -= wld.rec * 0.5; wld.mane.body.rotation.x -= wld.rec * 0.09;
    if (wld.drawT > 0) { const u = wld.drawT / 0.28; wld.mane.armR.rotation.x += (0.5 - wld.mane.armR.rotation.x) * u * u; }
    // held down at his side: a long one comes forward to a low carry, muzzle down and ahead, just enough that it
    // stays clear of the ground (shoulder 0.93 up, the arm 0.47 to the fist, then tipL more down the same line)
    if (b.kind !== 'slugger') {
      const L = wld.guns[wld.wpn].userData.tipL as number, c = 0.83 / (-HAND_Y + L);
      if (c < 1) wld.mane.armR.rotation.x = Math.min(wld.mane.armR.rotation.x, -Math.acos(c));
    }
    wld.guns.forEach((g, i) => (g.visible = i === wld.wpn));
    wld.pack.visible = b.kind === 'pack' || b.kind === 'hose'; // BIG MUDDY's hose runs back to the same tanks
    // the bat rides on the shoulder and swings with both hands; the long blasters get the other hand under the barrel
    // once they come up to aim
    if (b.kind === 'slugger') { const { both } = wld.moves.poseBat(wld.mane); wld.fistL = both > 0.3; }
    const fg = FOREGRIP[b.kind];
    if (fg && wld.aimBlend > 0.05 && wld.swingT <= 0 && wld.drawT <= 0) {
      // shouldered: the gun comes in to the middle of the chest, pointed where he's aiming (kicked up by the recoil),
      // the right fist on the grip and the left hose stretched out to the barrel
      const e = -((wld.camPitch - wld.climb - 0.28) * 0.6 - 0.12) + wld.rec * 0.5;
      const fwd = new THREE.Vector3(0, Math.sin(e), Math.cos(e)), up = new THREE.Vector3(0, Math.cos(e), -Math.sin(e));
      reach(wld.handR, new THREE.Vector3(-0.13, 0.98, 0).addScaledVector(fwd, 0.44), fwd, up, wld.aimBlend);
      const g = wld.guns[wld.wpn];
      wld.mane.root.updateMatrixWorld(true);
      const at = wld.mane.body.worldToLocal(g.localToWorld(new THREE.Vector3(...fg))).addScaledVector(up, -0.05);
      reach(wld.handL, at, up, fwd, wld.aimBlend, true, 2.4);
      wld.fistL = wld.aimBlend > 0.3;
    }
  }

  const soakSaid = new WeakMap<object, number>(); wld.soakSaid = soakSaid;
  let quietHits = false; // a puddle soaking whoever stands in it: no hit marker
  function wetHit(h: WetHit): boolean {
    const now = performance.now();
    const burst = h.power >= 4;
    let struck = false;
    if (wld.services.wet(h.x, h.z, h.y)) return true;
    if (wld.jobs.wet(h)) { if (!quietHits) wld.hitConfirm(h.x, h.y, h.z, burst); return true; }
    if (h.y > 6 && wld.skyWet(h)) return true;
    if (wld.explore?.mayhemWet(h)) { if (!quietHits) wld.hitConfirm(h.x, h.y, h.z, burst); return true; }
    const mark = (x: number, z: number) => { if (!quietHits) wld.hitConfirm(x, h.y, z, burst); };
    if (wld.crews.wet(h.x, h.y, h.z, burst, h.r)) { mark(h.x, h.z); return true; }
    for (const k of wld.locals) if (Math.hypot(k.rig.root.position.x - h.x, k.rig.root.position.z - h.z) < (burst ? h.r : 0.55) && h.y < 2.1) {
      mark(k.rig.root.position.x, k.rig.root.position.z);
      if ((soakSaid.get(k) ?? 0) < now) { soakSaid.set(k, now + 3000); wld.say(k.who, k.wet[Math.floor(Math.random() * k.wet.length)], () => wld.headPos(k.rig.root, 2.3), 1800); Sound.sfx('splash', 0.3); }
      return true;
    }
    const lineFor = (key: object, who: string, line: string, pos: () => THREE.Vector3) => { if ((soakSaid.get(key) ?? 0) < now) { soakSaid.set(key, now + 2500); wld.say(who, line, pos, 1800); } };
    for (const p of wld.traffic.peds) {
      if (!p.rig.root.visible) continue;
      const d = Math.hypot(p.x - h.x, p.z - h.z);
      if (d < (burst ? h.r : 0.5) && h.y < 2.1) { wld.soak(p, burst); mark(p.x, p.z); struck = true; if (!burst) return true; }
    }
    for (const c of wld.traffic.cars) {
      // somebody on a scooter or a motorcycle: they wobble, and a full soak sends them off the back
      const rr = c.model.root.userData.riderRig as Rig | undefined;
      if (rr && !c.spill) {
        const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), dx = h.x - c.x, dz = h.z - c.z;
        if (h.y < 2.1 && Math.abs(dx * fx + dz * fz) < 1.1 + (burst ? 1 : 0) && Math.abs(dx * fz - dz * fx) < 0.55 + (burst ? 1 : 0)) { wld.riderHit(c, rr, burst); mark(c.x, c.z); struck = true; if (!burst) return true; }
        continue;
      }
      if (h.y < 1.8 && wld.insideCar(h.x, h.z, c.x, c.z, c.yaw, burst ? 1.5 : 0)) {
        wld.carShot(c, h, burst);
        if ((soakSaid.get(c) ?? 0) < now) wld.addHeat(0.3);
        lineFor(c, c.aether ? 'AETHERCAR' : 'DRIVER', c.aether ? 'MOISTURE DETECTED. RECALCULATING.' : ['WIPERS ON!', 'FREE CAR WASH, HUH?', 'MANE, I JUST WAXED IT!'][Math.floor(Math.random() * 3)], () => new THREE.Vector3(c.x, 2.4, c.z));
        if (c.aether && Math.random() < 0.05) Sound.sfx('recalc', 0.3);
        struck = true; if (!burst) return true;
      }
    }
    for (const v of wld.vehicles) if (h.y < 1.7 && wld.insideCar(h.x, h.z, v.x, v.z, v.yaw, 0)) { if (!(wld.mode === 'car' && wld.cur === v)) wld.vehTire(v, h, burst); return true; }
    for (const o of wld.heat.officers) {
      if (h.y > 2.1 || Math.hypot(o.x - h.x, o.z - h.z) > (burst ? h.r : 0.55)) continue;
      mark(o.x, o.z);
      if (o.down > 0) { wld.heat.knock(o, wld.P.x, wld.P.z, Math.max(o.down, burst ? 3 : 1)); if ((soakSaid.get(o) ?? 0) < now) { soakSaid.set(o, now + 2500); wld.addHeat(1); } if (!burst) return true; continue; }
      wld.wetLook.soak(o.rig); const n = (o.rig.root.userData.soaks ?? 0) + 1; o.rig.root.userData.soaks = n; if (n >= 12) dropCarry(o.rig, o.x, o.z);
      // fight back: a big splash knocks an officer flat, and so does every third hit of the stream. Down is down:
      // whatever grip they had on you is gone, and if you're long gone by the time they're up, they lose you
      if (burst || n % 3 === 0) {
        wld.heat.knock(o, wld.P.x, wld.P.z, burst ? 5.5 : 4.5); Sound.sfx('tonk', 0.5, 0.6);
        lineFor(o.rig, 'OFFICER', wld.DAZED[Math.floor(Math.random() * wld.DAZED.length)], () => new THREE.Vector3(o.x, 1.6, o.z));
      }
      if ((soakSaid.get(o) ?? 0) < now) { wld.addHeat(2); lineFor(o, 'OFFICER', ['NOT THE UNIFORM!', 'THAT\'S IT, YOU\'RE GETTING WRITTEN UP!', 'ASSAULT WITH A WET... NEVERMIND. STOP!'][Math.floor(Math.random() * 3)], () => new THREE.Vector3(o.x, 2.5, o.z)); }
      return true;
    }
    for (const u of wld.heat.units) {
      if (h.y < 2.4 && wld.insideCar(h.x, h.z, u.x, u.z, u.yaw, burst ? 1.5 : 0)) {
        if ((soakSaid.get(u) ?? 0) < now) { wld.addHeat(2); lineFor(u, 'OFFICER', ['HEY! THAT\'S A CITY VEHICLE!', 'WIPERS! WIPERS!'][Math.floor(Math.random() * 2)], () => new THREE.Vector3(u.x, 2.5, u.z)); }
        return true;
      }
    }
    for (const [rig, who, lines] of [[wld.uncleT, 'UNCLE T', ['Boy, I\'m by a FIRE. Thank you, actually.', 'Not on the ribs! Not on the ribs!']], [wld.malik, 'MALIK', ['Aye! Two can play that game!', 'I\'m telling Uncle T!']]] as const) {
      if (Math.hypot(rig.root.position.x - h.x, rig.root.position.z - h.z) < (burst ? h.r : 0.55) && h.y < 2.2) {
        lineFor(rig, who, lines[Math.floor(Math.random() * lines.length)], () => wld.headPos(rig.root, who === 'MALIK' ? 2.1 : 2.4)); return true;
      }
    }
    if (Math.hypot(wld.D.x - h.x, wld.D.z - h.z) < (burst ? h.r : 0.5) && h.y < 0.9) { if (wld.D.wet <= 0) { wld.D.wet = 1.2; Sound.sfx('bark', 0.4, 1.2); } return true; }
    if (burst && struck) Sound.sfx('splash', 0.5);
    return struck;
  }
}
