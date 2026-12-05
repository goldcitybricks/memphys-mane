// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import * as THREE from 'three';
import { footprint } from '../realtraffic';
import { Input } from '../input';
import { Sound } from '../sound';
import { dressMane, NO_WEAR, type Wear } from '../wardrobe';
import { animateWalk, makeOfficer, type CarModel, type Rig } from '../models';
import { reach, relaxHand, setFist } from '../hands';
import { HEAT_MAX, HEAT_TITLES, Heat, type Unit } from '../heat';
import { isBoat, isTwo } from '../vehicles';
import { streetClock } from '../traffic';
import { type World, $, writeSave, lowSpec, type Veh, type Jack } from './ctx';

export function installBusted(wld: World) {
  wld.addHeat = addHeat; wld.writtenUp = writtenUp; wld.startBust = startBust; wld.bustStep = bustStep; wld.startDry = startDry; wld.dryStep = dryStep; wld.heatHud = heatHud; wld.radioStep = radioStep; wld.heatStep = heatStep; wld.repaint = repaint; wld.washStep = washStep; wld.putOn = putOn; wld.fitStep = fitStep; wld.wearFit = wearFit;
  // ---------- HEAT: soak too much of the city and the Bluff City Patrol comes looking
  const heat = new Heat(wld.scene, wld.C, lowSpec); wld.heat = heat;
  heat.nav = wld.realTraffic; // police drive the real streets on the real map
  wld.heatShown = 0;
  function addHeat(n: number) {
    const up = heat.add(n);
    if (up) {
      wld.toast(`HEAT ${up}`, HEAT_TITLES[up] + (up === 1 ? ' · STAY OUT OF SIGHT, HIT A CAR WASH, OR GRAB A FRESH FIT' : ''), 2200);
      Sound.sfx(up >= 5 ? 'horn' : 'blip', 0.45, up >= 5 ? 0.7 : 0.9);
      if (up > wld.save.maxHeat) { wld.save.maxHeat = up; writeSave(wld.save); }
    }
  }
  function writtenUp() {
    const fine = Math.min(wld.save.cash, 20 + heat.level * 15);
    wld.save.cash -= fine; wld.save.writeups++; writeSave(wld.save);
    if (wld.mode === 'car') wld.exitCar(); if (wld.mode === 'board') wld.boardOff();
    if (wld.run.on) wld.endRun(false); if (wld.jam.on) wld.endJam(); wld.parks.end();
    for (const i of wld.carried) wld.ammo[i] = Math.floor(wld.ammo[i] / 2);
    heat.clear(); wld.showWeapon();
    // released outside the nearest station: 201 Poplar whenever you're caught Downtown
    const st = wld.REAL ? (wld.P.x < -3600 ? wld.PRECINCTS[0] : wld.nearestOf(wld.PRECINCTS.slice(1), wld.P.x, wld.P.z)) : null;
    if (st && wld.realTraffic) { const p = wld.realTraffic.sidewalkAt(st.x, st.z); wld.P.x = p.x; wld.P.z = p.z; } else { wld.P.x = 330; wld.P.z = 67; }
    wld.P.y = 0; wld.P.yaw = Math.PI; wld.C.resolve(wld.P, 0.42);
    wld.toast('RELEASED', `${st ? `${st.name} · ` : ''}A LONG TALK ABOUT WATER CONSERVATION${fine ? ` · FINE $${fine}` : ''} · TANKS HALF DRAINED`, 4200);
    wld.say('OFFICER', 'Every drop counts, Mane. Go on now. And hydrate.', () => new THREE.Vector3(wld.P.x + 1, 2.4, wld.P.z), 3800);
    Sound.sfx('whiff', 0.6);
  }
  // ---------- BUSTED: the arrest itself, before the cut to the station. Caught in a car (Jack, 4 Dec 2026): first an
  // officer walks up to the door, yanks it open and hauls Mane out onto the pavement (off the seat, on a bike), then
  // he's cuffed against his ride and walked to the cruiser's back door. Caught on foot: taken down flat, an officer
  // kneeling beside him with the cuffs, far enough out that nobody goes through anybody
  const PULL = 1.5;
  const bust = {
    on: false, t: 0, car: false, pre: 0, cop: null as Rig | null, own: false, x: 0, z: 0, y: 0, yaw: 0, cam: 0, fadeAt: 0,
    // out = the way out of the ride's side he's cuffed on; to = the cruiser's back door he's walked to (if one's close)
    ox: 1, oz: 0, door: false, dx: 0, dz: 0,
    // the haul out: the ride, where he comes out from, whether its driver's door swings, where the officer walks up from
    ride: null as Veh | null, two: false, swing: false, fx: 0, fy: 0, fz: 0, c0x: 0, c0z: 0,
  }; wld.bust = bust;
  const bustEl = document.createElement('div');
  Object.assign(bustEl.style, { position: 'fixed', left: '0', right: '0', top: '12%', textAlign: 'center', pointerEvents: 'none', zIndex: '24', opacity: '0', transition: 'opacity 0.35s, transform 0.35s', transform: 'scale(1.6)' });
  bustEl.innerHTML = '<div style="font:italic 900 min(18vw,120px)/1 ui-monospace,Menlo,monospace;color:#f5c542;letter-spacing:4px;-webkit-text-stroke:3px #000;text-shadow:0 6px 0 #8a1a1a,0 10px 18px rgba(0,0,0,.6)">BUSTED</div><div class="bz" style="margin-top:12px;font:800 min(5vw,26px) ui-monospace,Menlo,monospace;color:#fff;-webkit-text-stroke:1px #000;letter-spacing:3px;text-shadow:0 3px 0 #000"></div>';
  document.body.appendChild(bustEl);
  function startBust() {
    if (bust.on) return;
    const ride = wld.mode === 'car' ? wld.cur : null;
    // a boat (or the RC car) has nobody to haul out by hand: that's the old cut, cuffed beside the unit
    const pull = !!ride && !isBoat(ride.model.style.kind) && ride !== wld.rc.car;
    const px = wld.P.x, pz = wld.P.z;
    if (wld.mode === 'car') wld.exitCar(); if (wld.mode === 'board') wld.boardOff();
    if (wld.wheelOpen) wld.closeWheel(false);
    wld.guns.forEach((g) => (g.visible = false)); wld.pack.visible = false; wld.scope = 0; wld.scopeWant = 0;
    // the cruiser it ends at: the nearest unit
    let unit: Unit | null = null, ud = 40;
    for (const u of heat.units) { const d = Math.hypot(u.x - px, u.z - pz); if (d < ud) { ud = d; unit = u; } }
    // the officer: whoever's on you, or one who steps out of the unit
    let cop: Rig | null = null, od = 8;
    for (const o of heat.officers) { const d = Math.hypot(o.x - wld.P.x, o.z - wld.P.z); if (o.down <= 0 && d < od) { od = d; cop = o.rig; } }
    bust.own = !cop;
    if (!cop) { cop = makeOfficer(Math.floor(Math.random() * 9999)); wld.scene.add(cop.root); }
    bust.cop = cop;
    bust.car = !!ride && (pull || !!unit); bust.pre = 0; bust.ride = null; bust.door = false; bust.y = 0;
    const rearDoor = (c: { x: number; z: number; yaw: number; model: CarModel }) => {
      const sx = Math.cos(c.yaw), sz = -Math.sin(c.yaw), fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      return { x: c.x + sx * (c.model.width / 2 + 0.55) - fx * c.model.length * 0.15, z: c.z + sz * (c.model.width / 2 + 0.55) - fz * c.model.length * 0.15 };
    };
    if (pull) {
      const v = ride!, two = isTwo(v.model.style.kind), [, hw] = footprint(v.model), fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
      // exitCar put him on the clear side: that's the side he's hauled out of. He lands a step back from the door
      // line so the open door doesn't sweep through him
      const ox = wld.P.x - v.x, oz = wld.P.z - v.z, ol = Math.hypot(ox, oz) || 1;
      bust.ox = ox / ol; bust.oz = oz / ol;
      const side = bust.ox * fz - bust.oz * fx; // + = the driver's side (where the door is)
      bust.swing = !two && side > 0.5;
      bust.x = wld.P.x - (two ? 0 : fx * 0.35); bust.z = wld.P.z - (two ? 0 : fz * 0.35); bust.y = wld.P.y;
      bust.yaw = Math.atan2(-bust.ox, -bust.oz);
      bust.ride = v; bust.two = two; bust.pre = PULL;
      const seat = (v.model.root.userData.seat as number | undefined) ?? 0.8;
      if (two) { bust.fx = v.x - fx * 0.2; bust.fz = v.z - fz * 0.2; bust.fy = v.y + seat - 0.42; }
      else { bust.fx = v.x + bust.ox * Math.max(0, hw - 0.35); bust.fz = v.z + bust.oz * Math.max(0, hw - 0.35); bust.fy = v.y + 0.25; }
      // the officer walks up from wherever he is (if he's close), else from behind the ride
      const sx = bust.x + bust.ox * 0.8, sz = bust.z + bust.oz * 0.8;
      const cr = cop.root.position;
      if (!bust.own && Math.hypot(cr.x - sx, cr.z - sz) < 4) { bust.c0x = cr.x; bust.c0z = cr.z; }
      else { bust.c0x = sx - fx * 2.4; bust.c0z = sz - fz * 2.4; }
      if (unit) { const d = rearDoor(unit); if (Math.hypot(d.x - bust.x, d.z - bust.z) < 16) { bust.door = true; bust.dx = d.x; bust.dz = d.z; } }
      wld.mane.root.visible = two;
    } else if (bust.car) {
      // up against the side of the unit, facing it, then into its back seat
      const u = unit!, sx = Math.cos(u.yaw), sz = -Math.sin(u.yaw), o = u.model.width / 2 + 0.45;
      bust.ox = sx; bust.oz = sz;
      bust.x = u.x + sx * o; bust.z = u.z + sz * o; bust.yaw = Math.atan2(-sx, -sz);
      const d = rearDoor(u); bust.door = true; bust.dx = d.x; bust.dz = d.z;
    } else { bust.x = wld.P.x; bust.z = wld.P.z; bust.yaw = wld.P.yaw; }
    wld.P.x = bust.x; wld.P.z = bust.z; wld.P.y = bust.y; wld.P.vy = 0; wld.P.yaw = bust.yaw;
    if (pull) { wld.P.x = bust.fx; wld.P.z = bust.fz; }
    bust.on = true; bust.t = 0; bust.cam = wld.camYaw;
    ($('prompt') as HTMLElement).style.display = 'none';
    (bustEl.querySelector('.bz') as HTMLElement).textContent = `${wld.zoneHere(wld.P.x, wld.P.z)} · HEAT ${heat.level}`;
    Sound.sfx('horn', 0.4, 0.6); Sound.engine(false);
    wld.say('OFFICER', bust.car ? ['STEP OUT OF THE VEHICLE!', 'OUT OF THE CAR, MANE!', 'END OF THE ROAD, CAN MAN.'][Math.floor(Math.random() * 3)] : ['ON THE GROUND! NOW!', 'GOTCHA! STAY DOWN!', 'YOU HAVE THE RIGHT TO STAY HYDRATED.'][Math.floor(Math.random() * 3)], () => new THREE.Vector3(wld.P.x, 2.6, wld.P.z), 2200);
  }
  // the haul out of the ride (t from 0 to PULL): the officer walks up (to 0.45 s), the door swings open, he reaches
  // in (0.5-0.75), hauls Mane out in an arc onto his feet facing the ride (0.75-1.2), the door slams, the cuffs pose
  function pullStep(t: number, cop: Rig) {
    const v = bust.ride!, ox = bust.ox, oz = bust.oz;
    const sx = bust.x + ox * 0.8, sz = bust.z + oz * 0.8, faceCar = Math.atan2(-ox, -oz);
    const cl = (a: number) => Math.max(0, Math.min(1, a));
    const walk = cl(t / 0.45), reachK = cl((t - 0.5) / 0.25), haul = cl((t - 0.75) / 0.45), settle = cl((t - 1.2) / 0.3);
    // the officer
    const cx = bust.c0x + (sx - bust.c0x) * walk, cz = bust.c0z + (sz - bust.c0z) * walk;
    const yaw = walk < 1 ? Math.atan2(sx - bust.c0x, sz - bust.c0z) : faceCar;
    for (const l of [cop.legL, cop.legR, cop.armL, cop.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0);
    cop.body.rotation.set(0, 0, 0); cop.body.position.y = 0;
    if (walk < 1) animateWalk(cop, t * 12, 0.6, 0.05);
    else {
      const he = haul * haul * (3 - 2 * haul);
      const arm = haul > 0 ? -1.5 + he * 2.2 : -1.5 * reachK;
      const arms = settle > 0 ? arm + (-1.0 - arm) * settle : arm;
      cop.armL.rotation.x = arms; cop.armR.rotation.x = arms;
      cop.body.rotation.x = settle > 0 ? 0 : 0.22 * reachK - 0.4 * he;
      cop.legL.rotation.x = -0.3 * he * (1 - settle); cop.legR.rotation.x = 0.25 * he * (1 - settle);
    }
    // the door
    if (bust.swing) { v.door.visible = true; v.door.rotation.y = -1.25 * cl((t - 0.35) / 0.18) * (1 - cl((t - 1.25) / 0.12)); if (t > 1.37) v.door.visible = false; }
    if (t > 0.35 && t - frameDt <= 0.35 && bust.swing) Sound.sfx('clang', 0.3, 1.2);
    if (t > 1.25 && t - frameDt <= 1.25 && bust.swing) Sound.sfx('clang', 0.4, 0.8);
    // Mane: sat in the seat (in sight on a bike), then out in an arc, turning round to face the ride
    for (const l of [wld.mane.legL, wld.mane.legR, wld.mane.armL, wld.mane.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0);
    const e = haul * haul * (3 - 2 * haul);
    if (haul <= 0) {
      wld.mane.root.visible = bust.two;
      wld.P.x = bust.fx; wld.P.z = bust.fz;
      wld.mane.root.position.set(wld.P.x, bust.fy, wld.P.z); wld.mane.root.rotation.set(0, v.yaw, 0);
      // he's at the car's height (up on the bridge deck, not the ground under it) when they haul him out
      if (v.model.root.userData.standY !== undefined) wld.mane.root.userData.standY = v.model.root.userData.standY;
      wld.mane.body.rotation.set(0, 0, 0); wld.mane.body.position.y = 0;
      wld.mane.legL.rotation.x = wld.mane.legR.rotation.x = -1.3; wld.mane.armL.rotation.x = wld.mane.armR.rotation.x = -1.2 + reachK * 0.6;
    } else {
      wld.mane.root.visible = true;
      if (!wld.mane.root.userData.hauled) { wld.mane.root.userData.hauled = true; Sound.sfx('whiff', 0.55, 0.8); wld.say('MANE', ['HEY! WATCH THE LABEL!', 'EASY! I BRUISE!', 'I WAS PARKING!', 'OKAY OKAY OKAY!'][Math.floor(Math.random() * 4)], () => wld.headPos(wld.mane.root, 2), 1300); }
      wld.P.x = bust.fx + (bust.x - bust.fx) * e; wld.P.z = bust.fz + (bust.z - bust.fz) * e;
      const y = bust.fy + (bust.y - bust.fy) * e + Math.sin(e * Math.PI) * 0.55;
      // from facing along the ride round to facing it, the short way
      let dy = faceCar - v.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      wld.mane.root.position.set(wld.P.x, y, wld.P.z); wld.mane.root.rotation.set(0, v.yaw + dy * e, 0);
      wld.mane.body.rotation.set(-Math.sin(e * Math.PI) * 0.5 + settle * 0.3, 0, 0); wld.mane.body.position.y = 0;
      wld.mane.legL.rotation.x = -1.3 * (1 - e) + Math.sin(e * Math.PI) * 0.5; wld.mane.legR.rotation.x = -1.3 * (1 - e) - Math.sin(e * Math.PI) * 0.4;
      wld.mane.armL.rotation.x = wld.mane.armR.rotation.x = -0.6 - Math.sin(e * Math.PI) * 1.2 + settle * 1.35;
      if (haul >= 1 && !wld.mane.root.userData.landed) { wld.mane.root.userData.landed = true; Sound.sfx('land', 0.5, 0.8); wld.shake = Math.max(wld.shake, 0.15); }
    }
    cop.root.position.set(cx, bust.y, cz); cop.root.rotation.set(0, yaw, 0);
  }
  let frameDt = 0;
  function bustStep(dt: number, now: number) {
    bust.t += dt; frameDt = dt;
    const t = bust.t, cop = bust.cop!, tp = t - bust.pre;
    heatHud(now);
    for (const u of heat.units) { u.lights[0].color.set(Math.floor(now / 160) % 2 ? '#ff2a2a' : '#300808'); u.lights[1].color.set(Math.floor(now / 160) % 2 ? '#081030' : '#2a6aff'); }
    if (tp < 0) pullStep(t, cop);
    else {
      const fx = Math.sin(bust.yaw), fz = Math.cos(bust.yaw);
      wld.mane.root.rotation.set(0, bust.yaw, 0);
      for (const l of [wld.mane.legL, wld.mane.legR, wld.mane.armL, wld.mane.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0);
      cop.body.rotation.set(0, 0, 0);
      if (bust.ride && bust.swing) { bust.ride.door.visible = false; bust.ride.door.rotation.y = 0; } // shut, even after a long frame
      // hands behind the back
      wld.mane.armL.rotation.x = wld.mane.armR.rotation.x = 0.75; wld.mane.armL.rotation.z = (wld.mane.armL.userData.rz ?? 0) + 0.35; wld.mane.armR.rotation.z = (wld.mane.armR.userData.rz ?? 0) - 0.35;
      let copX: number, copZ: number, copYaw = bust.yaw;
      if (bust.car) {
        const ox = bust.ox, oz = bust.oz;
        // cuffed against the car, then walked to the cruiser's back door and put in the back seat
        let k = 0;
        if (bust.door) { const L = Math.hypot(bust.dx - bust.x, bust.dz - bust.z); k = Math.max(0, Math.min(1, ((tp - 2.0) * 2.5) / Math.max(2.5, L))); }
        wld.P.x = bust.x + (bust.dx - bust.x) * k; wld.P.z = bust.z + (bust.dz - bust.z) * k;
        const walking = k > 0 && k < 1;
        if (walking && Math.hypot(bust.dx - bust.x, bust.dz - bust.z) > 2) wld.mane.root.rotation.set(0, Math.atan2(bust.dx - bust.x, bust.dz - bust.z), 0);
        wld.mane.body.rotation.set(k > 0 ? 0 : Math.min(0.4, tp * 1.5), 0, 0); wld.mane.body.position.y = 0;
        if (walking) animateWalk(wld.mane, t * 9, 0.5, 0.08);
        wld.mane.armL.rotation.x = wld.mane.armR.rotation.x = 0.75;
        wld.mane.root.visible = !(bust.door && k >= 1);
        copX = wld.P.x + ox * 0.8; copZ = wld.P.z + oz * 0.8; copYaw = Math.atan2(-ox, -oz);
        for (const l of [cop.legL, cop.legR, cop.armL, cop.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0);
        cop.armR.rotation.x = -1.1; cop.armL.rotation.x = -0.9;
        if (walking) animateWalk(cop, t * 9, 0.5, 0.04);
      } else {
        // taken down: flat on the ground, face first. The officer kneels beside his middle, square on and far enough
        // out that his knees and boots stay clear of the can (radius 0.33, lying 0.28 up), hands down on the label
        const k = Math.min(1, tp / 0.35);
        wld.mane.body.rotation.set(k * Math.PI / 2, 0, 0); wld.mane.body.position.y = k * 0.36;
        const mx = wld.P.x + fx * 0.75, mz = wld.P.z + fz * 0.75; // the middle of the can, lying down
        copX = mx - fz * 1.05; copZ = mz + fx * 1.05; copYaw = Math.atan2(mx - copX, mz - copZ);
        for (const l of [cop.legL, cop.legR, cop.armL, cop.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0);
        // one knee down behind him, the other foot planted out front (short of the can)
        cop.body.position.y = -0.32; cop.body.rotation.x = 0.3; cop.legL.rotation.x = 1.15; cop.legR.rotation.x = -0.45;
        cop.armR.rotation.x = -1.05 - Math.sin(t * 7) * 0.12; cop.armL.rotation.x = -0.95;
      }
      cop.root.position.set(copX, bust.y, copZ); cop.root.rotation.set(0, copYaw, 0);
      wld.mane.root.position.set(wld.P.x, bust.y, wld.P.z);
    }
    // the title, then the cut to black
    bustEl.style.opacity = tp > 0.6 && tp < 4.1 ? '1' : '0'; bustEl.style.transform = tp > 0.6 ? 'scale(1)' : 'scale(1.6)';
    if (tp > 0.6 && tp - dt <= 0.6) Sound.sfx('crash', 0.35, 0.6);
    if (tp > 3.6 && tp - dt <= 3.6) { const f = $('fade'); f.textContent = ''; f.style.opacity = '1'; }
    // the camera swings slowly around the arrest
    const ang = bust.cam + t * 0.32, dist = bust.car ? 6.5 : 5;
    wld.camPos.set(wld.P.x + Math.sin(ang) * dist, bust.y + (bust.car ? 2.6 : 3.2), wld.P.z + Math.cos(ang) * dist);
    wld.camera.position.copy(wld.camPos); wld.camera.lookAt(wld.P.x, bust.y + 0.9, wld.P.z);
    if (tp > 4.2) {
      bust.on = false;
      wld.mane.root.visible = true; wld.mane.body.rotation.set(0, 0, 0); wld.mane.body.position.y = 0;
      wld.mane.root.userData.hauled = wld.mane.root.userData.landed = undefined;
      for (const l of [wld.mane.legL, wld.mane.legR, wld.mane.armL, wld.mane.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0);
      cop.body.position.y = 0; cop.body.rotation.set(0, 0, 0); for (const l of [cop.legL, cop.legR, cop.armL, cop.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0);
      if (bust.ride) { bust.ride.door.visible = false; bust.ride.door.rotation.y = 0; bust.ride = null; }
      if (bust.own) wld.scene.remove(cop.root);
      bust.cop = null;
      writtenUp();
      wld.camYaw = wld.P.yaw + Math.PI; wld.camPos.set(wld.P.x + Math.sin(wld.camYaw) * 5.5, 3, wld.P.z + Math.cos(wld.camYaw) * 5.5);
      setTimeout(() => { $('fade').style.opacity = '0'; }, 250);
      Input.clearPressed();
    }
  }
  // ---------- DEHYDRATED (Jack, 3 Dec 2026): a beat to see it happen before the cut. Mane's knees go, he wobbles,
  // topples onto his back in a puff of dust and lies there dried out: X'd-out eyes, stars going round, the last of
  // his water steaming off. Then the cut to black and he comes to at the hospital (or Uncle T's) with no stars and
  // nobody after him
  const dry = { on: false, t: 0, x: 0, z: 0, yaw: 0, cam: 0, fx: null as THREE.Group | null, puffs: [] as THREE.Mesh[], stars: [] as THREE.Mesh[], wisps: [] as THREE.Mesh[] }; wld.dry = dry;
  const dryEl = document.createElement('div');
  Object.assign(dryEl.style, { position: 'fixed', left: '0', right: '0', top: '14%', textAlign: 'center', pointerEvents: 'none', zIndex: '24', opacity: '0', transition: 'opacity 0.3s, transform 0.3s', transform: 'scale(1.5)' });
  dryEl.innerHTML = '<div style="font:italic 900 min(14vw,104px)/1 ui-monospace,Menlo,monospace;color:#e8c27a;letter-spacing:4px;-webkit-text-stroke:3px #000;text-shadow:0 6px 0 #7a4a1a,0 10px 18px rgba(0,0,0,.6)">DEHYDRATED</div><div class="dz" style="margin-top:12px;font:800 min(5vw,26px) ui-monospace,Menlo,monospace;color:#fff;-webkit-text-stroke:1px #000;letter-spacing:3px;text-shadow:0 3px 0 #000">BONE DRY</div>';
  document.body.appendChild(dryEl);
  // the X'd-out eyes, over the printed ones (where the face sits on the label), on the can itself
  const xEyes = (() => {
    const g = new THREE.Group(); g.visible = false;
    const cream = new THREE.MeshBasicMaterial({ color: '#e6dcc0' }), ink = new THREE.MeshBasicMaterial({ color: '#141010' });
    for (const u of [0.3975, 0.506]) {
      const th = Math.PI + u * Math.PI * 2, r = 0.338, e = new THREE.Group();
      e.position.set(r * Math.sin(th), 0.83, r * Math.cos(th)); e.rotation.y = th;
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.052, 16), cream); e.add(disc);
      for (const a of [Math.PI / 4, -Math.PI / 4]) { const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.022), ink); bar.rotation.z = a; bar.position.z = 0.002; e.add(bar); }
      g.add(e);
    }
    wld.mane.body.add(g); return g;
  })();
  function startDry() {
    if (dry.on) return;
    if (wld.mode === 'car') wld.exitCar(); if (wld.mode === 'board') wld.boardOff();
    if (wld.wheelOpen) wld.closeWheel(false);
    wld.moves.cancel(); wld.guns.forEach((g) => (g.visible = false)); wld.pack.visible = false; wld.scope = 0; wld.scopeWant = 0; wld.lockRing.visible = false;
    relaxHand(wld.handL); relaxHand(wld.handR); setFist(wld.handL, false); setFist(wld.handR, false);
    dry.on = true; dry.t = 0; dry.x = wld.P.x; dry.z = wld.P.z; dry.yaw = wld.P.yaw; dry.cam = wld.camYaw;
    wld.P.vx = wld.P.vz = 0; wld.P.vy = 0;
    ($('prompt') as HTMLElement).style.display = 'none'; clearTimeout(wld.toastTimer); $('toast').style.opacity = '0';
    (dryEl.querySelector('.dz') as HTMLElement).textContent = `${wld.zoneHere(wld.P.x, wld.P.z)} · BONE DRY`;
    Sound.engine(false); Sound.sfx('drain', 0.6, 0.7);
    // the effects: dust, stars, steam
    const fx = new THREE.Group(); wld.scene.add(fx); dry.fx = fx;
    const dust = new THREE.MeshBasicMaterial({ color: '#c9b48a', transparent: true, opacity: 0, depthWrite: false });
    dry.puffs = Array.from({ length: 9 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), dust.clone()); m.userData.a = (i / 9) * Math.PI * 2; fx.add(m); return m; });
    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, r = i % 2 ? 0.045 : 0.11; if (i) starShape.lineTo(Math.sin(a) * r, Math.cos(a) * r); else starShape.moveTo(0, r); }
    const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.025, bevelEnabled: false });
    const gold = new THREE.MeshBasicMaterial({ color: '#ffd84a' });
    dry.stars = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(starGeo, gold); m.visible = false; fx.add(m); return m; });
    const steam = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false });
    dry.wisps = Array.from({ length: 6 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), steam.clone()); m.userData.k = i / 6; fx.add(m); return m; });
  }
  function dryStep(dt: number, _now: number) {
    dry.t += dt;
    const t = dry.t;
    wld.guns.forEach((g) => (g.visible = false)); wld.pack.visible = false; setFist(wld.handL, false); setFist(wld.handR, false);
    heatHud(performance.now());
    const fx = Math.sin(dry.yaw), fz = Math.cos(dry.yaw);
    wld.mane.root.position.set(dry.x, wld.groundAt(dry.x, dry.z), dry.z); wld.mane.root.rotation.set(0, dry.yaw, 0);
    for (const l of [wld.mane.legL, wld.mane.legR, wld.mane.armL, wld.mane.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0);
    const by = wld.mane.root.position.y;
    if (t < 0.5) {
      // the knees go: a woozy wobble, sinking, arms hanging heavy
      const k = t / 0.5;
      wld.mane.body.rotation.set(-0.08 * k, 0, Math.sin(t * 15) * 0.16 * (1 - k * 0.4));
      wld.mane.body.position.set(0, -0.1 * k, 0);
      wld.mane.legL.rotation.x = -0.5 * k; wld.mane.legR.rotation.x = -0.35 * k;
      wld.mane.armL.rotation.z = (wld.mane.armL.userData.rz ?? 0) * (1 - k); wld.mane.armR.rotation.z = (wld.mane.armR.userData.rz ?? 0) * (1 - k);
      wld.mane.armL.rotation.x = wld.mane.armR.rotation.x = 0.15 * Math.sin(t * 15);
    } else {
      // over backward onto the ground with a little bounce, then flat out, arms and legs splayed
      const k = Math.min(1, (t - 0.5) / 0.3), fall = k * k;
      const bounce = t > 0.8 ? Math.max(0, Math.sin((t - 0.8) * 14) * Math.exp(-(t - 0.8) * 9)) * 0.12 : 0;
      wld.mane.body.rotation.set(-fall * (Math.PI / 2 - 0.06), 0, 0);
      wld.mane.body.position.set(0, -0.1 + fall * 0.44 + bounce, -fall * 0.3);
      wld.mane.legL.rotation.x = -0.5 - 0.5 * fall; wld.mane.legR.rotation.x = -0.35 - 0.7 * fall;
      wld.mane.legL.rotation.z = 0.5 * fall; wld.mane.legR.rotation.z = -0.5 * fall;
      wld.mane.armL.rotation.z = (wld.mane.armL.userData.rz ?? 0) + 1.2 * fall; wld.mane.armR.rotation.z = (wld.mane.armR.userData.rz ?? 0) - 1.2 * fall;
      // a last twitch of the foot
      if (t > 1.35 && t < 1.55) wld.mane.legR.rotation.x += Math.sin((t - 1.35) * 31) * 0.35;
      if (t - dt < 0.8 && t >= 0.8) { Sound.sfx('land', 0.7, 0.6); Sound.sfx('tonk', 0.4, 0.45); wld.shake = Math.max(wld.shake, 0.18); }
      // dried out: the can goes a little flat and the X eyes show
      const dk = Math.min(1, Math.max(0, (t - 0.85) / 0.5));
      wld.mane.body.scale.set(1 + dk * 0.05, 1 - dk * 0.03, 1 - dk * 0.12);
      xEyes.visible = t > 0.82;
    }
    // where his head is now (the top of the can), for the stars and the steam
    const hx = dry.x - fx * (t > 0.5 ? 1.2 : 0), hz = dry.z - fz * (t > 0.5 ? 1.2 : 0);
    const land = t - 0.8;
    for (const p of dry.puffs) {
      const m = p.material as THREE.MeshBasicMaterial;
      if (land < 0) { m.opacity = 0; continue; }
      const a = p.userData.a as number, r = 0.4 + land * 1.6;
      p.position.set(dry.x - fx * 0.5 + Math.cos(a) * r, by + 0.12 + land * 0.25, dry.z - fz * 0.5 + Math.sin(a) * r);
      p.scale.setScalar(1 + land * 2.2); m.opacity = Math.max(0, 0.55 - land * 0.6);
    }
    dry.stars.forEach((st, i) => {
      st.visible = land > 0.1;
      const a = t * 4.2 + (i / dry.stars.length) * Math.PI * 2;
      st.position.set(hx + Math.cos(a) * 0.42, by + 0.62 + Math.sin(a * 2) * 0.05, hz + Math.sin(a) * 0.42);
      st.lookAt(wld.camera.position);
    });
    for (const w of dry.wisps) {
      const m = w.material as THREE.MeshBasicMaterial, k = ((t * 0.9 + (w.userData.k as number)) % 1);
      if (land < 0.15) { m.opacity = 0; continue; }
      w.position.set(dry.x - fx * 0.45 + Math.sin(k * 9 + (w.userData.k as number) * 20) * 0.18, by + 0.55 + k * 1.1, dry.z - fz * 0.45 + Math.cos(k * 7) * 0.12);
      w.scale.setScalar(0.6 + k * 1.6); m.opacity = 0.32 * Math.sin(Math.PI * k);
    }
    // the title, then the cut to black
    dryEl.style.opacity = t > 0.55 && t < 2.35 ? '1' : '0'; dryEl.style.transform = t > 0.55 ? 'scale(1)' : 'scale(1.5)';
    if (t > 2.05 && t - dt <= 2.05) { const f = $('fade'); f.textContent = ''; f.style.opacity = '1'; }
    // the camera drifts round and looks down on him
    const ang = dry.cam + t * 0.35, dist = 3.6 - Math.min(1, t / 1.6) * 0.8;
    wld.camPos.set(dry.x + Math.sin(ang) * dist, by + 2.9 - Math.min(1, t / 1.6) * 0.6, dry.z + Math.cos(ang) * dist);
    wld.camera.position.copy(wld.camPos); wld.camera.lookAt(dry.x - fx * 0.8, by + 0.3, dry.z - fz * 0.8);
    if (t > 2.45) {
      dry.on = false;
      xEyes.visible = false; wld.mane.body.scale.set(1, 1, 1); wld.mane.body.rotation.set(0, 0, 0); wld.mane.body.position.set(0, 0, 0);
      for (const l of [wld.mane.legL, wld.mane.legR, wld.mane.armL, wld.mane.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0);
      dry.fx?.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
      dry.fx?.removeFromParent(); dry.fx = null; dry.puffs = []; dry.stars = []; dry.wisps = [];
      wld.thirsty();
      wld.camYaw = wld.P.yaw + Math.PI; wld.camPos.set(wld.P.x + Math.sin(wld.camYaw) * 5.5, 3, wld.P.z + Math.cos(wld.camYaw) * 5.5);
      setTimeout(() => { $('fade').style.opacity = '0'; }, 250);
      Input.clearPressed();
    }
  }
  const heatEl = $('heat');
  for (let i = 0; i < HEAT_MAX; i++) heatEl.appendChild(document.createElement('i'));
  function heatHud(now: number) {
    const blink = heat.cooling && Math.floor(now / 350) % 2 === 0;
    const key = heat.level * 2 + (blink ? 1 : 0);
    if (key === wld.heatShown) return; wld.heatShown = key;
    heatEl.style.display = heat.level ? 'flex' : 'none';
    Array.from(heatEl.children).forEach((el, i) => el.classList.toggle('on', i < heat.level && !blink));
  }
  const hosed = { k: 0, said: 0 };
  function radioStep(dt: number, now: number) {
    if (wld.heatWas > 0 && heat.level === 0) { wld.heatGoneAt = now; if (wld.heatWas >= 2 && wld.heatCooling && !bust.on && !dry.on) wld.autoClip('LOST THE PATROL'); }
    wld.heatCooling = heat.cooling;
    wld.heatWas = heat.level;
    const x = wld.mode === 'car' ? wld.cur.x : wld.P.x, z = wld.mode === 'car' ? wld.cur.z : wld.P.z;
    wld.radio.step(dt, { zone: wld.zoneHere(x, z), hour: streetClock.hour, rain: wld.weather === 'rain', heat: heat.level, afterHeat: now - wld.heatGoneAt < 60000 });
  }
  function heatStep(dt: number, now: number) {
    const a = wld.actorPos();
    const v = wld.mode === 'car' ? wld.cur.v : wld.mode === 'board' ? wld.sk.v : 0;
    const yaw = wld.mode === 'car' ? wld.cur.yaw : wld.mode === 'board' ? wld.sk.yaw : wld.P.yaw;
    hosed.k = 0;
    const res = heat.update(dt, { x: a.x, z: a.z, inCar: wld.mode === 'car', v, yaw, obstacles: wld.traffic.cars }, {
      say: (who, line, x, z, ms) => { if (Math.hypot(x - a.x, z - a.z) < 70) wld.say(who, line, () => new THREE.Vector3(x, 2.6, z), ms ?? 1800); },
      shoot: (x, y, z, dx, dy, dz, sp, o) => wld.water.shoot(x, y, z, dx, dy, dz, sp, o),
      hosed: (ux, uz, k) => {
        const dx = a.x - ux, dz = a.z - uz, d = Math.hypot(dx, dz) || 1;
        const nx = dx / d, nz = dz / d;
        if (wld.heliAlt() > 4) return; // the hose doesn't reach the Skymane
        hosed.k += k;
        if (wld.mode === 'car') { wld.cur.x += nx * k * 5; wld.cur.z += nz * k * 5; wld.cur.v *= 1 - Math.min(0.5, k * 0.9); }
        else if (wld.mode === 'board') { wld.sk.x += nx * k * 6; wld.sk.z += nz * k * 6; wld.sk.v *= 1 - Math.min(0.5, k); }
        else { wld.P.x += nx * k * 7; wld.P.z += nz * k * 7; }
      },
      sfx: (n, vol, rate) => Sound.sfx(n, vol, rate),
    });
    if (hosed.k > 0 && now > hosed.said) { hosed.said = now + 6000; wld.toast('HOSED DOWN!', 'THE HOSE PUSHES YOU AROUND. KEEP MOVING!', 1300); wld.hyd = Math.min(100, wld.hyd + 4); }
    if (res === 'caught' && wld.heliAlt() < 3) startBust(); // up in the Skymane they can only wait for you to land
    // siren: louder the closer the nearest moving unit is
    let near = Infinity;
    for (const u of heat.units) if (!u.parked && !u.leave) near = Math.min(near, Math.hypot(u.x - a.x, u.z - a.z));
    for (const t of wld.services.sirens) near = Math.min(near, Math.hypot(t.x - a.x, t.z - a.z) * 1.4);
    if (wld.mode === 'car' && wld.cur.sirenOn) near = 30;
    Sound.siren(near < 140 ? (1 - near / 140) * (wld.paused ? 0 : 1) : 0, near < 40);
    heatHud(now);
  }

  // car washes (drive through one to lose the heat and get new paint) and Fresh Fit racks (a new hat lowers the heat)
  const WASH_COST = 25;
  const signTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#1d2f66'; g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#f5c542'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 116);
    g.fillStyle = '#9fe0ff'; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(30 + i * 36, 112 - (i % 3) * 10, 9 + (i % 4) * 3, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#fff1a8'; g.font = 'italic 900 56px ui-monospace, Menlo, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('MANE ST SUDS', 256, 52);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  // built in the wash's own frame (local z runs along the street, local x across it), then turned to the street
  const washes = wld.WASH_SPOTS.map((ws) => {
    const g = new THREE.Group();
    const hw = ws.w / 2 + 0.4, fx = Math.sin(ws.yaw), fz = Math.cos(ws.yaw), nx = Math.cos(ws.yaw), nz = -Math.sin(ws.yaw);
    const at = (c: number, a: number) => ({ x: ws.x + nx * c + fx * a, z: ws.z + nz * c + fz * a });
    const frame = new THREE.MeshStandardMaterial({ color: '#f5c542', roughness: 0.4, metalness: 0.3 });
    const roofM = new THREE.MeshStandardMaterial({ color: '#1d2f66', roughness: 0.5 });
    for (const a of [-3.5, 3.5]) for (const c of [-hw, hw]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.6, 0.45), frame);
      post.position.set(c, 2.3, a); post.castShadow = true; g.add(post);
      const q = at(c, a); wld.C.addCircle(q.x, q.z, 0.35);
    }
    const roofG = new THREE.BoxGeometry(hw * 2 + 0.6, 0.5, 7.6);
    const roof = new THREE.Mesh(roofG, roofM); roof.position.y = 4.8; roof.castShadow = true; g.add(roof);
    for (const a of [-3.9, 3.9]) {
      const sw = Math.min(hw * 1.6, 10);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw / 4), new THREE.MeshStandardMaterial({ map: signTex, emissive: '#ffffff', emissiveMap: signTex, emissiveIntensity: 0.35 }));
      sign.position.set(0, 5.6, a);
      sign.rotation.y = a > 0 ? 0 : Math.PI;
      g.add(sign);
    }
    const brushM = new THREE.MeshStandardMaterial({ color: '#3a7ae0', roughness: 0.95 });
    const brushes: THREE.Mesh[] = [];
    for (const c of [-(ws.w / 2 - 0.9), ws.w / 2 - 0.9]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 3, 10, 1), brushM);
      b.position.set(c, 1.7, 0); g.add(b); brushes.push(b);
      // on the real map the street's traffic rolls on through, so the brushes there are only for show
      if (!wld.REAL) { const q = at(c, 0); wld.C.addCircle(q.x, q.z, 0.5); }
    }
    g.position.set(ws.x, 0, ws.z); g.rotation.y = ws.yaw;
    wld.scene.add(g);
    return { ...ws, fx, fz, nx, nz, brushes, inside: false };
  }); wld.washes = washes;
  const PAINTS = ['#d43a3a', '#2a8a4a', '#f5c542', '#7a3ab8', '#e07030', '#1a1a22', '#e8e8ee', '#2a8ad4', '#b8b8c0', '#8e2430'];
  function repaint(v: Veh, c = PAINTS[Math.floor(Math.random() * PAINTS.length)]) {
    const old = new THREE.Color(v.model.style.body);
    if (v.paint) v.paint.color.set(c);
    else v.model.root.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | THREE.MeshStandardMaterial[] | undefined;
      for (const mm of Array.isArray(m) ? m : m ? [m] : []) if (mm.color && mm.color.equals(old)) mm.color.set(c);
    });
    v.model.style = { ...v.model.style, body: c };
    v.paintBase.set(c);
  }
  function washStep(dt: number, now: number) {
    for (const w of washes) {
      for (const b of w.brushes) b.rotation.y += dt * 9;
      const a = wld.actorPos();
      const along = (a.x - w.x) * w.fx + (a.z - w.z) * w.fz, across = (a.x - w.x) * w.nx + (a.z - w.z) * w.nz;
      const inside = wld.mode === 'car' && Math.abs(along) < 3.6 && Math.abs(across) < w.w / 2;
      if (inside) for (let k = 0; k < 3; k++) wld.water.shoot(a.x + (Math.random() - 0.5) * 3, 4.4, a.z + (Math.random() - 0.5) * 3, 0, -1, 0, 4, { size: 0.07, spread: 0.3, npc: true });
      if (inside && !w.inside) {
        Sound.sfx('splash', 0.5); Sound.sfx('spray', 0.4);
        const fix = wld.cur.dmg > 5 || wld.cur.flat >= 0 || wld.cur.dead;
        if (!heat.level && !fix) wld.toast('MANE ST SUDS', 'FREE RINSE. LOOKING CLEAN, MANE.', 1600);
        else if (!heat.level) {
          // 60 Vinyl Records: repairs are on the house
          if (wld.vinylHave() >= 60) { wld.repair(wld.cur); wld.toast('GOOD AS NEW', 'MANE ST SUDS DELUXE · DENTS OUT, TIRES AIRED UP · FREE FOR A RECORD COLLECTOR', 2200); Sound.sfx('ding', 0.6); }
          else if (wld.save.cash < WASH_COST) wld.toast(`NEED $${WASH_COST} FOR THE DELUXE`, 'RUN RIBS FOR UNCLE T OR WIN A SKATE JAM', 1800);
          else { wld.save.cash -= WASH_COST; writeSave(wld.save); wld.repair(wld.cur); wld.toast('GOOD AS NEW', `MANE ST SUDS DELUXE · DENTS OUT, TIRES AIRED UP · -$${WASH_COST}`, 2200); Sound.sfx('ding', 0.6); }
        }
        else if (heat.units.some((u) => !u.leave && Math.hypot(u.x - a.x, u.z - a.z) < 30)) wld.toast('THEY SAW YOU PULL IN!', 'LOSE THE PATROL FIRST, THEN COME BACK', 1800);
        else if (heat.spotted) wld.toast('METRO AIR SAW YOU PULL IN!', 'GET OUT OF THE HELICOPTER\'S LIGHT FIRST, THEN COME BACK', 1800);
        else if (wld.save.cash < WASH_COST) wld.toast(`NEED $${WASH_COST} FOR THE DELUXE`, 'RUN RIBS FOR UNCLE T OR WIN A SKATE JAM', 1800);
        else {
          wld.save.cash -= WASH_COST; wld.save.washes++; writeSave(wld.save);
          repaint(wld.cur); wld.repair(wld.cur); heat.drop(heat.level); if (wld.cur.mods) { wld.cur.mods.paint = ''; wld.cur.mods.factory = wld.cur.model.style.body; }
          wld.toast('FRESH PAINT, NO HEAT', `MANE ST SUDS DELUXE · -$${WASH_COST} · THE PATROL IS LOOKING FOR A DIFFERENT CAR NOW`, 2600);
          Sound.sfx('ding', 0.6);
        }
      }
      w.inside = inside;
    }
    void now;
  }
  // Mane's bucket hat: the first Fresh Fit puts one on him, every one after that changes it
  const hatM = new THREE.MeshStandardMaterial({ color: wld.save.fit || '#f5c542', roughness: 0.85 });
  const hat = new THREE.Group();
  { const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.04, 20), hatM); brim.position.y = 1.27; const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.34, 0.24, 18), hatM); crown.position.y = 1.4; hat.add(brim, crown); hat.traverse((o) => (o.castShadow = true)); }
  wld.mane.body.add(hat);
  // the clothes he bought at the clothier on Beale (wardrobe.ts); a shop hat or hairdo takes the bucket hat's place
  const wearing = (): Wear => ({ ...NO_WEAR, ...(wld.save.wear ?? {}) }); wld.wearing = wearing;
  function putOn(w: Wear) { dressMane(wld.mane, w); hat.visible = !!wld.save.fit && !w.hat; }
  putOn(wearing());
  const FITS = ['#f5c542', '#d43a3a', '#2a8a4a', '#7a3ab8', '#e07030', '#2a8ad4', '#f2e6b8', '#1a1a22'];
  const FIT_SPOTS: [number, number][] = [[-392.5, -205], [200, 150.5], [-330, 53.5], [60, -7.5], [393, 20]];
  const fits = FIT_SPOTS.map(([x, z], i) => {
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: FITS[(i * 3 + 1) % FITS.length], roughness: 0.8 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.7, 0.1), m); torso.position.y = 1.1; g.add(torso);
    for (const sx of [-1, 1]) { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.1), m); sl.position.set(sx * 0.4, 1.33, 0); sl.rotation.z = sx * -0.5; g.add(sl); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 4, 20), new THREE.MeshBasicMaterial({ color: '#ff8ad8' })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; g.add(ring);
    const p = { x, z }; wld.C.resolve(p, 0.7);
    g.position.set(p.x, 0, p.z); wld.scene.add(g);
    return { g, x: p.x, z: p.z, back: 0, color: m.color.getStyle() };
  }); wld.fits = fits;
  function fitStep(dt: number, now: number) {
    const a = wld.actorPos();
    for (const f of fits) {
      f.g.visible = f.back <= now;
      if (!f.g.visible) continue;
      f.g.rotation.y += dt * 1.5;
      if (wld.mode === 'car' || Math.hypot(a.x - f.x, a.z - f.z) > 1.5) continue;
      f.back = now + 120000;
      wearFit();
    }
  }
  function wearFit() {
    const c = FITS[Math.floor(Math.random() * FITS.length)];
    hatM.color.set(c); wld.save.fit = c; wld.save.wear = { ...wearing(), hat: '' }; putOn(wearing()); writeSave(wld.save);
    const had = heat.level;
    if (had) heat.drop(2);
    wld.toast('FRESH FIT', had ? `NEW BUCKET HAT. THE PATROL DOESN'T RECOGNIZE YOU · HEAT ${had} → ${heat.level}` : 'NEW BUCKET HAT. LOOKING LIKE A MILLION DROPS.', 2200);
    Sound.sfx('pickup', 0.6);
  }
}
