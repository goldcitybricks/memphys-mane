// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import * as THREE from 'three';
import { STOP } from '../bridge';
import { Sound } from '../sound';
import { animateWalk, makePerson, makeTag, type Rig } from '../models';
import { SKY } from '../sunset';
import { setPose } from '../people';
import { Water, type WetHit } from '../blasters';
import { flash, makeMedics } from '../city';
import { Jobs, EMPTY_JOBS, MEDIC_HOME } from '../jobs';
import { isBoat, makeVehicle } from '../vehicles';
import { SPEC, makeHeli, makeParcelHeavy, styleOf } from '../roster';
import { type World, $, writeSave, type Veh, type SkyHeli, type Stop, type Jack } from './ctx';

export function installAircraft(wld: World) {
  wld.skyWet = skyWet; wld.aircraftStep = aircraftStep;
  // ---------- the sky: the Parcel Heavy crossing over now and then, Channel Seven circling whatever's going on (you
  // flying the Skymane included), Metro Air over you once the heat gets high. The two helicopters can be soaked until
  // their engines flood, or rammed (Jack, 5 Dec 2026): then they go down spinning and lie smoking where they land
  const sky = {
    jet: null as THREE.Group | null, jetT: 25 + Math.random() * 30, jv: { x: 0, z: 0 }, jetPassed: false,
    news: makeHeli('news'), newsA: 0, newsC: { x: 0, z: 0 },
    air: makeHeli('police'), airA: 0, airOn: 0, airLost: 0,
    beam: null as THREE.Mesh | null,
  }; wld.sky = sky;
  {
    const c = sky.air.userData.cone as THREE.Mesh; sky.air.remove(c); sky.beam = c; c.position.set(0, 0, 0); c.visible = false; wld.scene.add(c);
    sky.air.visible = false; wld.scene.add(sky.news, sky.air);
    // where the news crew hangs out when nothing's on: the busiest part of town
    sky.newsC = wld.REAL ? { x: -4760, z: -1060 } : { x: 60, z: 60 };
    sky.news.position.set(sky.newsC.x, 70, sky.newsC.z);
  }
  const skyHeli = (g: THREE.Group, name: string): SkyHeli => ({ g, name, hp: 100, down: false, vy: 0, wreckT: 0, back: 0, px: g.position.x, py: g.position.y, pz: g.position.z, vx: 0, vyy: 0, vz: 0, smokeT: 0, bump: 0, heatAt: -1e9, said: -1e9 });
  const SKY_H = [skyHeli(sky.news, 'CHANNEL SEVEN'), skyHeli(sky.air, 'METRO AIR')]; wld.SKY_H = SKY_H;
  // how fast Metro Air can follow you (m/s) at each heat level: a fast car on a long street gets out of its light
  const AIR_TOP = [0, 0, 0, 0, 24, 28, 33];
  const skyPuff = (x: number, y: number, z: number, dark: boolean) => {
    const p = wld.puffs[wld.puffI++ % wld.puffs.length]; p.s.position.set(x, y, z);
    (p.s.material as THREE.SpriteMaterial).color.set(dark ? '#3a3632' : '#e4e0da');
    p.t = 0; p.vx = (Math.random() - 0.5) * 0.8; p.vz = (Math.random() - 0.5) * 0.8; p.s.visible = true;
  };
  // where a helicopter's body is: the cabin, and a point down the tail boom
  const skyParts = (s: SkyHeli) => { const q = s.g.position, yaw = s.g.rotation.y; return [[q.x, q.y, q.z, 2.4], [q.x - Math.sin(yaw) * 3.6, q.y + 0.3, q.z - Math.cos(yaw) * 3.6, 1.2]]; };
  // water on one: its engine takes it on. Returns true when the drop hit it
  function skyWet(h: WetHit) {
    for (const s of SKY_H) {
      if (!s.g.visible || s.down) continue;
      const burst = h.power >= 4;
      if (!skyParts(s).some(([x, y, z, r]) => (h.x - x) ** 2 + (h.y - y) ** 2 + (h.z - z) ** 2 < (r + (burst ? 1.2 : 0.2)) ** 2)) continue;
      const now = performance.now();
      s.hp -= burst ? 12 : h.power * 0.8;
      wld.hitConfirm(h.x, h.y, h.z, burst);
      if (now - s.said > 6000) { s.said = now; wld.toast(s.name, 'SOAKED! THEIR ENGINE IS TAKING ON WATER', 1400); }
      if (now - s.heatAt > 12000) { s.heatAt = now; wld.addHeat(2); }
      if (s.hp <= 0) skyDown(s, 'soak');
      return true;
    }
    return false;
  }
  function skyDown(s: SkyHeli, why: 'soak' | 'ram') {
    s.down = true; s.vy = Math.min(0, s.vyy); s.wreckT = 0; s.hp = 0;
    if (s.g === sky.air && sky.beam) sky.beam.visible = false;
    wld.toast(`${s.name} IS GOING DOWN!`, why === 'ram' ? 'MID-AIR HIT. BOTH BIRDS FELT THAT ONE' : 'WATER IN THE INTAKE. THE ENGINE QUIT', 2400);
    Sound.sfx('crash', 0.7, 0.6); Sound.sfx('drain', 0.5, 0.7);
    wld.addHeat(s.g === sky.air ? 12 : 6);
    // a helicopter takedown: slow motion as it starts down, and the fall can be watched again
    wld.cine.slow.fire('CHOPPER DOWN', 1800, 0.3, 20000, true);
    wld.cine.replay.mark(`${s.name} DOWN`, s.g, 2, 3.2);
  }
  // falling, then lying where it came down; gone and back on duty once you're well away
  function skyFall(s: SkyHeli, dt: number, now: number) {
    const g = s.g, q = g.position, a = wld.actorPos();
    if (s.wreckT === 0) {
      s.vy -= 12 * dt; q.y += s.vy * dt; q.x += s.vx * dt; q.z += s.vz * dt; s.vx *= 1 - dt * 0.4; s.vz *= 1 - dt * 0.4;
      g.rotation.y += dt * 4.5; g.rotation.z = Math.sin(now / 160) * 0.25; g.rotation.x = 0.25;
      (g.userData.rotor as THREE.Object3D).rotation.y += dt * 12;
      s.smokeT -= dt; if (s.smokeT <= 0) { s.smokeT = 0.05; skyPuff(q.x, q.y + 0.8, q.z, true); }
      if (q.y <= 1.35) {
        q.y = 1.35; s.wreckT = 0.001; g.rotation.set(0, g.rotation.y, 0.55);
        const d = Math.hypot(q.x - a.x, q.z - a.z);
        Sound.sfx('crash', Math.max(0.2, 1 - d / 120), 0.55); wld.water.burst(q.x, 0.6, q.z, 3); wld.shake = Math.max(wld.shake, Math.max(0, 0.9 - d / 60));
        if (wld.mode === 'foot' && d < 7) { wld.hurt(15); wld.toast('LOOK OUT!', `${s.name} CAME DOWN RIGHT BESIDE YOU`, 1600); }
        if (wld.world.waterAt?.(q.x, q.z)) s.wreckT = 20; // into the river: it sinks
        else wld.toast(`${s.name} IS DOWN`, 'SOAKED OUT OF THE SKY. NOBODY HURT, JUST WET AND EMBARRASSED', 2200);
      }
      return;
    }
    s.wreckT += dt;
    if (wld.world.waterAt?.(q.x, q.z)) { q.y -= dt * 1.5; if (q.y < -4) g.visible = false; }
    else { s.smokeT -= dt; if (s.smokeT <= 0) { s.smokeT = 0.18; skyPuff(q.x, 2.2, q.z, s.wreckT < 12); } }
    if (s.wreckT > 25 && Math.hypot(q.x - a.x, q.z - a.z) > 120) { g.visible = false; s.back = g === sky.news ? 40 : 1; s.wreckT = 0; s.down = false; s.hp = 100; g.rotation.set(0, 0, 0); s.dead = true; }
  }
  // the Skymane into one of them, mid-air: both take it
  function skyRam(s: SkyHeli, dt: number) {
    s.bump = Math.max(0, s.bump - dt);
    if (s.down || !s.g.visible || s.bump > 0 || wld.mode !== 'car' || !wld.isHeli(wld.cur) || !wld.cur.air || wld.cur.dead) return;
    const me = { x: wld.cur.x, y: wld.cur.y + 1.6, z: wld.cur.z };
    for (const [x, y, z, r] of skyParts(s)) {
      const dx = me.x - x, dy = me.y - y, dz = me.z - z, d = Math.hypot(dx, dy, dz), lim = r + 3.6;
      if (d >= lim) continue;
      const mvx = Math.sin(wld.cur.yaw) * wld.cur.v, mvz = Math.cos(wld.cur.yaw) * wld.cur.v;
      const rs = Math.hypot(mvx - s.vx, wld.cur.vy - s.vyy, mvz - s.vz);
      const n = d || 1;
      wld.cur.x += (dx / n) * (lim - d + 0.5); wld.cur.z += (dz / n) * (lim - d + 0.5); wld.cur.v *= -0.4; wld.cur.vy += (dy / n) * 3;
      s.bump = 0.8; wld.shake = 0.9; Sound.sfx('crash', 1, 0.8);
      s.hp -= 45 + rs * 3;
      wld.damage(wld.cur, 18 + rs * 2.2);
      if (s.hp <= 0) { s.vx -= mvx * 0.3; s.vz -= mvz * 0.3; skyDown(s, 'ram'); }
      else wld.toast('ROTOR CLASH!', `YOU CLIPPED ${s.name}. THEY FELT IT, AND SO DID YOU`, 1800);
      return;
    }
  }
  const spinHeli = (h: THREE.Group, dt: number, now: number) => {
    (h.userData.rotor as THREE.Object3D).rotation.y += dt * 28; (h.userData.tail as THREE.Object3D).rotation.x += dt * 40;
    const on = Math.floor(now / 450) % 2 === 0; (h.userData.red as THREE.MeshBasicMaterial).color.set(on ? '#ff2a2a' : '#300000'); (h.userData.blue as THREE.MeshBasicMaterial).color.set(on ? '#200000' : (h === sky.news ? '#ffffff' : '#2a6aff'));
  };
  function aircraftStep(dt: number, now: number) {
    const a = wld.actorPos();
    // the cargo jet: in from one side, low over the skyline, out the other
    if (!sky.jet) {
      sky.jetT -= dt;
      if (sky.jetT <= 0) {
        const g = makeParcelHeavy(), ang = Math.random() * Math.PI * 2, off = (Math.random() - 0.5) * 260;
        const dx = Math.sin(ang), dz = Math.cos(ang);
        g.position.set(a.x - dx * 1100 + dz * off, 150 + Math.random() * 40, a.z - dz * 1100 - dx * off);
        g.rotation.y = ang; wld.scene.add(g); sky.jet = g; sky.jv = { x: dx * 75, z: dz * 75 }; sky.jetPassed = false;
      }
    } else {
      const g = sky.jet; g.position.x += sky.jv.x * dt; g.position.z += sky.jv.z * dt;
      (g.userData.blink as THREE.MeshBasicMaterial).color.set(Math.floor(now / 600) % 2 ? '#ff2a2a' : '#300000');
      const d = Math.hypot(g.position.x - a.x, g.position.z - a.z);
      if (!sky.jetPassed && d < 260) { sky.jetPassed = true; Sound.sfx('boost', 0.22, 0.3); }
      if (sky.jetPassed && d > 1300) { wld.scene.remove(g); sky.jet = null; sky.jetT = 80 + Math.random() * 70; }
    }
    // the two helicopters: how fast each is going (for a ram), down and wrecked, back on duty
    const alt = wld.heliAlt();
    for (const s of SKY_H) {
      const q = s.g.position;
      s.vx = (q.x - s.px) / Math.max(dt, 1e-3); s.vyy = (q.y - s.py) / Math.max(dt, 1e-3); s.vz = (q.z - s.pz) / Math.max(dt, 1e-3);
      if (dt <= 0) s.vx = s.vyy = s.vz = 0;
      if (s.down) skyFall(s, dt, now);
      else if (s.dead) { s.back -= dt; if (s.back <= 0) { s.dead = false; if (s.g === sky.news) { s.g.visible = true; q.set(sky.newsC.x + 600, 75, sky.newsC.z + 600); } } }
      else {
        skyRam(s, dt);
        // soaked but still up: it smokes white, then dark
        if (s.hp < 60 && s.g.visible) { s.smokeT -= dt; if (s.smokeT <= 0) { s.smokeT = s.hp < 30 ? 0.08 : 0.25; skyPuff(q.x, q.y + 0.9, q.z, s.hp < 30); } }
      }
      s.px = q.x; s.py = q.y; s.pz = q.z;
    }
    const [newsS, airS] = SKY_H;
    // Channel Seven: over whatever's happening (a run, a jam, a chase, you up in the Skymane) or over downtown when it's quiet
    if (!newsS.down && !newsS.dead) {
      const ev = wld.run.on || wld.jam.on || wld.heat.level >= 2 || alt > 8 ? { x: a.x, z: a.z } : sky.newsC;
      sky.newsA += dt * (alt > 8 ? 0.3 : 0.18);
      const rr = alt > 8 ? 45 : 70, nx = ev.x + Math.sin(sky.newsA) * rr, nz = ev.z + Math.cos(sky.newsA) * rr;
      const h = sky.news.position, k = Math.min(1, dt * (alt > 8 ? 0.7 : 0.4));
      h.x += (nx - h.x) * k; h.z += (nz - h.z) * k; h.y += ((alt > 8 ? Math.max(30, alt + 14) : 75) - h.y) * Math.min(1, dt * 0.4);
      sky.news.rotation.y = sky.newsA + Math.PI / 2; sky.news.rotation.z = -0.12;
      spinHeli(sky.news, dt, now);
    }
    // Metro Air: heat 4 and up. It flies in from out of town and keeps its light on you. While the light's on you
    // (it's over you, within 40 m) you're seen: the stars don't cool off and the car wash won't take you. It flies no
    // faster than AIR_TOP for the heat level, so a fast car down a long street can outrun it, and soaking its engine
    // (skyWet) takes it out of the sky for a while
    const want = wld.heat.level >= 4 && !airS.down && !airS.dead;
    const had = wld.heat.spotted;
    wld.heat.spotted = false;
    if (airS.down || airS.dead) return;
    if (want && !sky.air.visible) { sky.air.visible = true; sky.air.position.set(a.x + 400, 60, a.z + 400); wld.toast('METRO AIR', 'THE PATROL HELICOPTER IS UP · OUTRUN ITS LIGHT OR SOAK IT DOWN', 2000); }
    if (sky.air.visible) {
      sky.airA += dt * 0.35;
      const tx = want ? a.x + Math.sin(sky.airA) * 22 : a.x + 900, tz = want ? a.z + Math.cos(sky.airA) * 22 : a.z + 900;
      const q = sky.air.position, kk = Math.min(1, dt * (want ? 0.7 : 0.25));
      const top = want ? AIR_TOP[Math.min(6, wld.heat.level)] : 60, mx = (tx - q.x) * kk, mz = (tz - q.z) * kk, m = Math.hypot(mx, mz), cap = top * dt;
      q.x += m > cap ? (mx / m) * cap : mx; q.z += m > cap ? (mz / m) * cap : mz; q.y += ((alt > 8 ? Math.max(30, alt + 10) : 48) - q.y) * kk;
      sky.air.rotation.y = Math.atan2(a.x - q.x, a.z - q.z); sky.air.rotation.x = 0.1 + Math.min(0.25, m / Math.max(dt, 1e-3) / 120);
      spinHeli(sky.air, dt, now);
      const b = sky.beam!, close = Math.hypot(q.x - a.x, q.z - a.z) < 40;
      b.visible = want && close;
      wld.heat.spotted = b.visible;
      if (wld.heat.spotted && !had && now > sky.airOn) { sky.airOn = now + 15000; wld.toast('EYES IN THE SKY', 'METRO AIR HAS ITS LIGHT ON YOU', 1300); }
      else if (had && !wld.heat.spotted && want && now > sky.airLost) { sky.airLost = now + 8000; wld.toast('OUT OF THE LIGHT', 'METRO AIR LOST YOU. KEEP GOING', 1300); }
      if (b.visible) {
        // the searchlight: from the helicopter's belly down onto you
        const top = new THREE.Vector3(q.x, q.y - 1.4, q.z), bot = new THREE.Vector3(a.x, 0, a.z), len = top.distanceTo(bot);
        b.position.copy(top).add(bot).multiplyScalar(0.5); b.scale.set(0.45, len / 50, 0.45);
        b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(bot).normalize());
      }
      if (!want && Math.hypot(q.x - a.x, q.z - a.z) > 800) sky.air.visible = false;
    }
  }
  const loop = { on: false, stops: [] as Stop[], i: 0, aboard: 0, doors: 0, cash: 0, done: 0, off: [] as { rig: Rig; t: number; dx: number; dz: number }[], board: [] as Rig[] }; wld.loop = loop;
  wld.bus = null;
  {
    const p = wld.curbNear(wld.REAL ? wld.world.playerSpawn : { x: 40, z: 40 }, 40, 260, 12);
    if (p) {
      wld.bus = wld.rosterVeh('city-loop', p.x, p.z, p.yaw);
      const t = makeTag('CITY LOOP · RUN THE ROUTE', '#9ff0e8'); t.position.set(p.x, 4.0, p.z); wld.scene.add(t);
      wld.bus.model.root.userData.tagObj = t;
    }
  }
  // ---------- stage 3c: the rides with something to do. Most of them start with the horn
  const ACT_HINT: Record<string, string> = {
    'yellow-fare': 'HONK TO SWITCH THE METER ON. FIVE FARES EARNS THE METER KING', 'corner-cab': 'HONK TO SWITCH THE METER ON', 'meter-king': 'HONK TO SWITCH THE METER ON',
    'gate-shuttle': 'HONK TO PICK UP A GROUP FOR THE FAIRGROUNDS', 'freezer-bell': 'STOP AND HONK TO RING THE CHIME',
    'pocket-circuit-van': 'STOP AND HONK TO SEND OUT THE RC CAR', fieldhopper: 'FULL THROTTLE DOWN A LONG STRAIGHT STREET TO TAKE OFF',
    'main-line-trolley': 'SIT BACK. IT DRIVES ITSELF. GET OFF WHEN IT STOPS',
    skymane: 'SPACE, X OR CLIMB GOES UP · SHIFT, SQUARE OR DESCEND COMES DOWN · THE STICK TILTS AND TURNS',
  }; wld.ACT_HINT = ACT_HINT;
  const FAIR = wld.REAL ? { x: 1900, z: 850 } : { x: -40, z: 130 }; wld.FAIR = FAIR;
  // a car with a name tag over it while it sits where it was put
  const tagged: { v: Veh; t: THREE.Sprite; x: number; z: number }[] = []; wld.tagged = tagged;
  const tagVeh = (v: Veh | null, text: string, color: string, h = 2.8) => { if (!v) return v; const t = makeTag(text, color); t.position.set(v.x, h, v.z); wld.scene.add(t); tagged.push({ v, t, x: v.x, z: v.z }); return v; }; wld.tagVeh = tagVeh;
  const placeNear = (id: string, a: { x: number; z: number }, d0: number, d1: number, len = 5.5) => { const p = wld.curbNear(a, d0, d1, len); return p ? wld.rosterVeh(id, p.x, p.z, p.yaw) : null; }; wld.placeNear = placeNear;
  const HOME = wld.REAL ? wld.world.playerSpawn : { x: 40, z: 40 };
  tagVeh(placeNear('yellow-fare', HOME, 30, 220), 'YELLOW FARE · TAKE FARES', '#ffe9a0');
  tagVeh(placeNear('gate-shuttle', HOME, 60, 320, 11), 'GATE SHUTTLE · FAIRGROUNDS RUNS', '#a8c8ff', 3.8);
  tagVeh(placeNear('freezer-bell', HOME, 80, 360, 6), 'FREEZER BELL · RING THE CHIME', '#ffd0e8', 3.4);
  tagVeh(placeNear('pocket-circuit-van', HOME, 80, 360, 6), 'POCKET CIRCUIT VAN · RC CAR', '#d8b8ff', 3.2);
  tagVeh(placeNear('fieldhopper', FAIR, 10, 300, 7), 'FIELDHOPPER · TAKE OFF DOWN THE STREET', '#ffe9a0', 3.4);
  if (wld.save.meterKing) tagVeh(placeNear('meter-king', HOME, 10, 200), 'METER KING · YOURS', '#f5c542');

  // ---------- side jobs (jobs.ts): paramedic, firefighter, vigilante, the MEMPHYS Water run, street races.
  // Medic One waits by Regional One with its light bar; Engine 9, the patrol cars and Big Blue are already out there
  wld.medicVeh = null;
  if (wld.REAL) {
    const p = wld.curbNear(MEDIC_HOME, 0, 220, 7);
    if (p) { const m = makeMedics(); wld.medicVeh = wld.addVeh(m.model, p.x, p.z, p.yaw, 'MEDIC ONE'); wld.medicVeh.lights = m.lights; flash(m.lights, false, 0); tagVeh(wld.medicVeh, 'MEDIC ONE · PARAMEDIC CALLS', '#ffb0b0', 3.4); }
  }
  wld.save.jobs = { ...EMPTY_JOBS(), ...wld.save.jobs };
  const jobs = new Jobs({
    scene: wld.scene, puff: wld.puffTex, real: !!wld.REAL && !!wld.realTraffic,
    toast: wld.toast, obj: (t) => { $('obj').textContent = t ?? wld.IDLE_OBJ; },
    pay: (n) => { wld.save.cash += n; wld.save.earned += n; writeSave(wld.save); },
    sfx: (n, v, r) => Sound.sfx(n as Parameters<typeof Sound.sfx>[0], v, r),
    say: (who, line, x, y, z, ms) => wld.say(who, line, () => new THREE.Vector3(x, y, z), ms),
    car: () => (wld.mode === 'car' ? wld.cur : null),
    busy: () => wld.bust.on ? 'YOU\'RE GETTING BUSTED' : wld.dry.on ? 'DRINK SOME WATER FIRST' : wld.fare.on ? 'THE METER\'S RUNNING' : loop.on ? 'FINISH THE LOOP FIRST' : wld.run.on ? 'FINISH THE RIB RUN FIRST' : wld.jam.on ? 'FINISH THE SKATE JAM FIRST' : wld.explore?.mayhemOn ? 'FINISH THE MAYHEM FIRST' : wld.mode === 'car' && (wld.isHeli(wld.cur) || isBoat(wld.cur.model.style.kind)) ? 'NOT IN THIS RIDE' : '',
    curbs: (a, r0, r1, len) => wld.curbPool(a, r1).filter((q) => { const d = Math.hypot(q.x - a.x, q.z - a.z); return d >= r0 && d <= r1 && wld.fitsCurb(q, len); }),
    path: (a, b, yaw) => (wld.realTraffic ? wld.realTraffic.path(a.x, a.z, b.x, b.z, yaw) : []),
    person: (seed) => makePerson(seed), pose: (r, p) => setPose(r, p), walk: (r, t) => animateWalk(r, t, 1), drop: (r) => { wld.scene.remove(r.root); wld.dropRig(r); },
    carModel: (id) => makeVehicle(styleOf(SPEC.get(id)!)),
    traffic: () => wld.traffic.cars.map((c) => ({ x: c.x, z: c.z, v: c.speed })),
    get save() { return wld.save.jobs!; }, write: () => writeSave(wld.save),
  }); wld.jobs = jobs;
}
