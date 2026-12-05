// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import * as THREE from 'three';
import { type RealData } from '../real';
import { Input } from '../input';
import { Sound } from '../sound';
import { makeTag } from '../models';
import { Water } from '../blasters';
import { nearestRoad } from '../heat';
import { RAMPS, makeRamp } from '../stunts';
import { Services, flash, makeEngine } from '../city';
import { VEHICLES, isBoat, isTwo, makeVehicle } from '../vehicles';
import { SPEC, makeFieldhopper, specOf, styleOf } from '../roster';
import { Explore } from '../explore';
import { VINYL } from '../explore/vinyl';
import { boxOf, faceDown, tipLift, tipStep, upY, type Face } from '../tumble';
import { type World, $, writeSave, unlocked, type Veh, HANDLING, type Jack } from './ctx';

export function installRides(wld: World) {
  wld.airLand = airLand; wld.tipDrive = tipDrive; wld.stuntLand = stuntLand; wld.curbNear = curbNear; wld.pumpHydraulics = pumpHydraulics; wld.liftBody = liftBody; wld.riverBoat = riverBoat; wld.riverExit = riverExit;
  // ---------- stunt ramps: hit one fast, fly, land it. Each spot pays once more the first time you clear it.
  for (const r of RAMPS) wld.scene.add(makeRamp(r));
  // touching down after air control: how it lands. Wheels down (within about 35 degrees) is a landing; on its side or
  // nose is a rough one (damage, speed gone); on the roof is a wreck of a landing. Spins, flips and rolls finished
  // before a wheels-down landing are tricks, paid with the jump
  const wrapPi = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
  function airLand(car: Veh, tough: number, hard = 0): { rough: boolean; trick: string; pay: number } {
    const tp = wrapPi(car.ap ?? 0), tr = wrapPi(car.roll), tilt = Math.max(Math.abs(tp), Math.abs(tr));
    const spins = Math.round(Math.abs(car.airYaw ?? 0) / Math.PI), flips = Math.round(Math.abs(car.airFlip ?? 0) / (Math.PI * 2)), rolls = Math.round(Math.abs(car.airRoll ?? 0) / (Math.PI * 2));
    // what's left of the spin when it lands: square to the way it's going (forward or backward) or skewed
    const yawOff = Math.abs(wrapPi(Math.abs(car.airYaw ?? 0) - spins * Math.PI));
    const arv = car.arv ?? 0, apv = car.apv ?? 0;
    car.ap = 0; car.apv = 0; car.arv = 0; car.airYaw = 0; car.airFlip = 0; car.airRoll = 0;
    car.tumble = undefined; car.model.root.userData.tipY = 0;
    // a car that comes down tipped over, still turning hard, or sliding sideways doesn't get put back on its tires:
    // it lands on whatever corner hits first and rocks, rolls or flips from there (Jack: "just like in GTA")
    const sideways = Math.abs(car.lat) > 11;
    if (canTip(car) && (tilt > 0.5 || Math.abs(arv) > 3 || Math.abs(apv) > 3.5 || sideways)) {
      startTip(car, tr, tp, arv * 0.6 - (sideways ? car.lat * 0.1 : 0), apv * 0.5, hard);
      if (car === wld.cur && (tilt > 1.2 || sideways)) wld.autoClip('BIG CRASH');
      return { rough: true, trick: '', pay: 0 };
    }
    car.roll = tr * 0.15; car.rv = 0; car.pv = (car.pv ?? 0) + tp * 2;
    if (tilt > 2.1) {
      Sound.sfx('crash', 0.7); wld.feelHit(1); wld.damage(car, 30 / tough); car.v *= 0.15; car.lat *= 0.2;
      if (car === wld.cur) { wld.autoClip('BIG CRASH'); if (isTwo(car.model.style.kind)) wld.wipeout = true; }
      wld.toast('WIPEOUT!', 'LAND IT WHEELS DOWN', 1800);
      return { rough: true, trick: '', pay: 0 };
    }
    if (tilt > 0.6) {
      Sound.sfx('crash', 0.5); wld.feelHit(0.6); wld.damage(car, (6 + tilt * 8) / tough); car.v *= 0.6; car.lat *= 0.5;
      if (!car.launch) wld.toast('ROUGH LANDING', 'LEVEL IT OUT BEFORE IT TOUCHES DOWN', 1400);
      return { rough: true, trick: '', pay: 0 };
    }
    const names: string[] = []; let pay = 0;
    if (spins > 0 && yawOff < 0.6) { names.push(`${spins * 180}`); pay += spins * 75; }
    if (flips > 0) { names.push(flips > 1 ? `${flips}X FLIP` : 'FLIP'); pay += flips * 200; }
    if (rolls > 0) { names.push(rolls > 1 ? `${rolls}X BARREL ROLL` : 'BARREL ROLL'); pay += rolls * 200; }
    return { rough: false, trick: names.join(' + '), pay };
  }
  // ---------- rollovers (tumble.ts): a car (not a bike, a boat or an aircraft) that lands tipped over rocks on its
  // edges and settles on whatever face it runs out of turn on. Every face it slaps dents that side of the body and
  // costs it health; stuck on its side or roof, steering rocks it back over (or get out)
  const canTip = (v: Veh) => !isTwo(v.model.style.kind) && !isBoat(v.model.style.kind) && !wld.isHeli(v) && !wld.flying.has(v) && v !== wld.trolley && v !== wld.rc.car && !v.model.root.userData.selfDriven; wld.canTip = canTip;
  function startTip(v: Veh, r: number, p: number, rv: number, pv: number, hard: number) {
    v.tumble = { rv, pv, still: 0, stuck: false, told: false };
    v.roll = r; v.ap = p; v.rv = 0;
    // the first touch: the corner it came down on
    tipHit(v, { w: hard / 3 + Math.abs(rv) * 0.4, ...faceDown(r, p) }, true);
  }
  function tipHit(v: Veh, h: { w: number; face: Face; side: number }, first = false) {
    const b = boxOf(v.model.root, v.model.width, v.model.length), H = (specOf(v.model.style)?.h ?? HANDLING[v.model.style.kind] ?? HANDLING.sedan).tough;
    const k = Math.min(1, h.w / 7), mine = v === wld.cur && wld.mode === 'car';
    if (h.w < 1 && !first) return;
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw);
    wld.damage(v, (2 + h.w * 2.6) / H, !mine);
    Sound.sfx('crash', Math.min(0.75, 0.2 + h.w / 14), 0.8 + Math.random() * 0.3);
    if (mine) { wld.feelHit(Math.min(1, h.w / 8)); if (h.w > 3) wld.hurt((h.w - 3) * 0.8); }
    if (h.face === 'side') wld.dentAt(v, v.x + rx * h.side * b.hw, v.z + rz * h.side * b.hw, -rx * h.side, -rz * h.side, k, 0.9);
    else if (h.face === 'roof') { for (const s of [0.5, -0.5]) wld.dentAt(v, v.x + fx * s, v.z + fz * s, 0, 0, k * 0.8, b.h - 0.1, -1); }
    else if (h.face === 'nose' || h.face === 'tail') { const e = h.face === 'nose' ? 1 : -1; wld.dentAt(v, v.x + fx * e * b.hl, v.z + fz * e * b.hl, -fx * e, -fz * e, k); }
    else if (h.w > 5 && v.flat < 0 && Math.random() < 0.35) wld.flatTire(v, -1, !mine);
  }
  // every frame in driveCar while it's rocking or stuck (steer: the player's steering, to rock it back over)
  function tipDrive(v: Veh, dt: number, steer: number, side: number) {
    const t = v.tumble!, b = boxOf(v.model.root, v.model.width, v.model.length), u = upY(v.roll, v.ap ?? 0);
    let rock = 0;
    if (u < 0.8 && Math.hypot(v.v, v.lat) < 4 && Math.abs(steer) > 0.2 && !v.dead) {
      // on its side either way of the stick rocks it back onto its wheels; on its roof the stick picks the way
      const d = u > -0.5 ? (Math.sign(-Math.sin(v.roll) * Math.cos(v.ap ?? 0)) || 1) : Math.sign(steer);
      rock = d * 13 * Math.abs(steer);
    }
    // skidding sideways on its wheels: the tires' grab (side, m/s2) acts low on the body and the high center of mass
    // keeps going, so it tips toward the skid; hard enough and it trips over
    const trip = Math.cos(v.roll) > 0.2 ? side * b.c / b.kr : 0;
    const o = tipStep(v, t, b, dt, { rock, trip });
    for (const h of o.hits) tipHit(v, h);
    v.rv = 0;
    v.model.root.userData.tipY = tipLift(b, v.roll, v.ap ?? 0);
    if (o.settled === 'wheels') endTip(v);
    else if (o.settled === 'stuck') {
      t.stuck = true;
      if (!t.told && v === wld.cur && wld.mode === 'car') {
        t.told = true; Sound.sfx('clang', 0.5, 0.6);
        const f = faceDown(v.roll, v.ap ?? 0).face;
        wld.toast(f === 'roof' ? 'ON ITS ROOF!' : f === 'side' ? 'ON ITS SIDE!' : 'STUCK!', v.dead ? 'THIS ONE ISN\'T GOING ANYWHERE. GET OUT.' : `STEER LEFT OR RIGHT TO ROCK IT BACK OVER${Input.touch ? '' : ' (A / D)'}, OR GET OUT`, 3200);
      }
    } else if (Math.abs(t.rv) + Math.abs(t.pv) > 0.4) t.stuck = false;
  }
  function endTip(v: Veh) {
    const was = v.tumble?.stuck;
    // flipped end over end and rolled back over: upright, just facing the other way round
    if (Math.cos(v.roll) < 0 && Math.cos(v.ap ?? 0) < 0) { v.yaw += Math.PI; v.v = -v.v; v.lat = -v.lat; }
    v.roll = 0; v.ap = 0; v.rv = 0; v.pv = 0; v.tumble = undefined; v.model.root.userData.tipY = 0;
    if (was && v === wld.cur && wld.mode === 'car') { wld.toast('BACK ON ITS WHEELS', '', 1200); Sound.sfx('land', 0.6); }
  }
  function stuntLand(car: Veh, hardness: number, how?: { rough: boolean; trick: string; pay: number }) {
    const L = car.launch; car.launch = null;
    // a trick off a small hop (no ramp, or too short to count as a jump) is still paid on its own
    const trickOnly = () => {
      if (!how || !how.trick || how.pay <= 0) return;
      wld.save.cash += how.pay; wld.save.earned += how.pay; writeSave(wld.save);
      wld.toast(how.trick, `CLEAN LANDING · +$${how.pay}`, 1800); Sound.sfx('pickup', 0.6);
    };
    if (!L) { trickOnly(); return; }
    const dist = Math.hypot(car.x - L.x, car.z - L.z), air = car.airT;
    // a Unique Stunt Jump (real map): judged and paid by the exploration layer, even when it falls short
    const unique = wld.REAL && L.ramp >= 0 && wld.explore ? wld.explore.jumpLand(L.ramp, dist, air, L.peak ?? 0) : '';
    if (air < 0.5 || dist < 8) { trickOnly(); return; }
    const clean = hardness < 13 && Math.abs(car.lat) < 4 && !how?.rough;
    let bonus = Math.round(dist * 1.5 + air * 30) + (how?.pay ?? 0);
    if (clean) bonus = Math.round(bonus * 1.5);
    wld.save.jumps++; wld.save.bestAir = Math.max(wld.save.bestAir, +air.toFixed(1)); wld.save.bestJump = Math.max(wld.save.bestJump, Math.round(dist));
    const ramp = wld.REAL ? undefined : RAMPS[L.ramp];
    let first = unique ? ` · ${unique}` : '';
    if (ramp && dist >= ramp.need && !wld.save.stunts.includes(ramp.id)) {
      wld.save.stunts.push(ramp.id); bonus += 100;
      first = ` · STUNT SPOT ${wld.save.stunts.length}/${RAMPS.length}: ${ramp.name} +$100`;
    }
    wld.save.cash += bonus; wld.save.earned += bonus; writeSave(wld.save);
    wld.toast(!wld.REAL && wld.save.stunts.length === RAMPS.length && first ? 'EVERY STUNT SPOT CLEARED!' : how?.trick ? `BIG AIR · ${how.trick}!` : clean ? 'BIG AIR, CLEAN LANDING!' : how?.rough ? 'BIG AIR, ROUGH LANDING' : 'BIG AIR!', `${air.toFixed(1)} S IN THE AIR · ${Math.round(dist)} M · +$${bonus}${first}`, first ? 3600 : 2400);
    Sound.sfx(first ? 'ding' : 'pickup', 0.6);
    if (car === wld.cur && (unique || air >= 1.2 || how?.trick)) wld.autoClip('STUNT JUMP');
  }

  // ---------- living streets: siren trucks on call, Engine 9, shop clerks and street vendors, the litterbug,
  // fender benders, and people reacting to what happens around them
  const services = new Services(wld.scene, wld.C, {
    say: (who, line, x, y, z, ms) => wld.say(who, line, () => new THREE.Vector3(x, y, z), ms ?? 2600),
    spray: (x, y, z, dx, dy, dz) => wld.water.shoot(x, y, z, dx, dy, dz, 10, { npc: true, size: 0.06, spread: 0.12 }),
    release: (rig, x, z) => {
      wld.scene.add(rig.root); rig.root.position.set(x, 0, z);
      const r = nearestRoad(x, z).road;
      const side = (Math.sign(r.axis === 'x' ? z - r.c : x - r.c) || 1) as 1 | -1;
      wld.traffic.addPed(rig, r, side, x, z);
    },
    reward: (kind, by) => {
      if (by !== 'you') return;
      const cash = kind === 'fire' ? 40 : 30;
      wld.save.cash += cash; wld.save.earned += cash; wld.save.helped++; writeSave(wld.save);
      wld.toast('GOOD LOOKING OUT', `${kind === 'fire' ? 'YOU PUT OUT THE GRILL BEFORE ENGINE 9 GOT THERE' : 'A COLD ONE FOR SOMEBODY WILTING IN THE HEAT'} · +$${cash}`, 2600);
      Sound.sfx('ding', 0.6);
    },
  }, wld.puffTex); wld.services = services;
  services.nav = wld.realTraffic; // and so do the siren trucks
  // Engine 9 waits on Carnes Ave: take it, hold FIRE for the roof cannon, HORN for the sirens
  const eng = makeEngine();
  const engine = wld.addVeh(eng.model, wld.ENGINE_SPOT.x, wld.ENGINE_SPOT.z, wld.ENGINE_SPOT.yaw, 'ENGINE 9'); wld.engine = engine;
  engine.cannon = eng.nozzle!; engine.lights = eng.lights; flash(eng.lights, false, 0);
  wld.cannonT = 0;
  { const t = makeTag('ENGINE 9 · BLUFF CITY FIRE', '#ffb0a0'); t.position.set(wld.ENGINE_SPOT.x, 4.0, wld.ENGINE_SPOT.z); wld.scene.add(t); }
  engine.model.style.id = 'engine-9';

  // ---------- roster rides with a job: the Porchlight lowrider, the City Loop bus, the Mudlark
  // a curb spot near `a`, between d0 and d1 meters away, with nothing parked on it (anything there is towed)
  const used: { x: number; z: number }[] = [wld.world.carSpawn, wld.ENGINE_SPOT];
  // the curbs to pick from: the whole real street grid on the real map, the parking spots on the old one
  const curbPool = (a: { x: number; z: number }, r: number) => (wld.realTraffic ? wld.realTraffic.curbs(a.x, a.z, 0, r) : wld.world.parking); wld.curbPool = curbPool;
  // a car this long fits here: nothing solid along its length, out to the curb side
  // the trolley's track (filled in once it's laid): nothing parks on it
  const trackCells = new Set<string>(); wld.trackCells = trackCells;
  const onTrack = (x: number, z: number) => trackCells.has(`${Math.round(x / 2)},${Math.round(z / 2)}`); wld.onTrack = onTrack;
  const fitsCurb = (p: { x: number; z: number; yaw: number }, len: number) => {
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), rx = -fz, rz = fx;
    for (let t = -len / 2; t <= len / 2 + 0.01; t += len / 4) if (onTrack(p.x + fx * t, p.z + fz * t)) return false;
    for (let t = -len / 2; t <= len / 2 + 0.01; t += len / 4) for (const sd of [-1.1, 0, 1.6]) {
      const x = p.x + fx * t + rx * sd, z = p.z + fz * t + rz * sd;
      if (!wld.C.free(x - 0.5, z - 0.5, x + 0.5, z + 0.5)) return false;
    }
    return true;
  }; wld.fitsCurb = fitsCurb;
  function curbNear(a: { x: number; z: number }, d0: number, d1: number, len = 5.5) {
    // the closest free curb out past d0 (as far as d1, or further out if the blocks near there are all full)
    let ok: typeof wld.world.parking = [];
    for (const k of [1, 3, 8]) { ok = curbPool(a, d1 * k).filter((p) => { const d = Math.hypot(p.x - a.x, p.z - a.z); return d > d0 && d < d1 * k && !used.some((u) => Math.hypot(u.x - p.x, u.z - p.z) < 14) && fitsCurb(p, len); }); if (ok.length) break; }
    const p = ok.sort((q, r) => Math.hypot(q.x - a.x, q.z - a.z) - Math.hypot(r.x - a.x, r.z - a.z))[0];
    if (!p) return null;
    used.push(p);
    for (let i = wld.vehicles.length - 1; i >= 0; i--) { const v = wld.vehicles[i]; if (v.name === 'PARKED' && Math.hypot(v.x - p.x, v.z - p.z) < 9) { wld.scene.remove(v.model.root); wld.vehicles.splice(i, 1); } }
    return p;
  }
  const rosterVeh = (id: string, x: number, z: number, yaw: number, body?: string) => {
    const sp = SPEC.get(id)!;
    return wld.addVeh(makeVehicle({ ...styleOf(sp), ...(body ? { body } : {}) }), x, z, yaw, sp.name);
  }; wld.rosterVeh = rosterVeh;
  // the exploration layer and the record rewards at home (here, once rosterVeh can park the unlocked rides)
  if (wld.REAL) {
    wld.explore = new Explore({
      scene: wld.scene, save: wld.save, write: () => writeSave(wld.save),
      actor: () => wld.mode === 'car' ? { x: wld.cur.x, z: wld.cur.z, h: wld.cur.y + wld.liftOf(wld.cur.model.root, wld.cur.x, wld.cur.z), mode: wld.mode } : wld.mode === 'board' ? { x: wld.sk.x, z: wld.sk.z, h: wld.sk.y + wld.liftOf(wld.mane.root, wld.sk.x, wld.sk.z), mode: wld.mode } : { x: wld.P.x, z: wld.P.z, h: wld.P.y + wld.liftOf(wld.mane.root, wld.P.x, wld.P.z), mode: wld.mode },
      resolve: (p, r) => wld.C.resolve(p, r),
      water: wld.world.waterAt ? (x, z) => wld.world.waterAt!(x, z) : undefined,
      pay: (n) => { wld.save.cash += n; wld.save.earned += n; },
      spend: (n) => { if (wld.save.cash < n) return false; wld.save.cash -= n; writeSave(wld.save); return true; },
      sidewalk: (x, z) => wld.realTraffic ? wld.realTraffic.sidewalkAt(x, z) : { x, z },
      offRoad: wld.realTraffic ? (x, z) => wld.realTraffic!.offRoad(x, z) : undefined,
      solid: (x, z, r) => { wld.C.addCircle(x, z, r); },
      unlocked: (u) => wld.exUnlock(u),
      // MAYHEM
      ride: () => wld.mode === 'car' ? { kind: isBoat(wld.cur.model.style.kind) ? 'boat' : 'car', v: wld.cur.v } : { kind: wld.mode === 'board' ? 'board' : 'foot', v: 0 },
      hurt: (n) => wld.hurt(n),
      down: () => wld.bust.on || wld.dry.on,
      lend: (b) => wld.lendBlaster(b),
      harbor: () => wld.harborSpots(),
      mayhemHud: (h) => { const el = $('mayhemHud'); el.innerHTML = h ?? ''; el.style.display = h ? 'block' : 'none'; document.body.classList.toggle('mayhem', !!h); },
      knowTier: (u) => { if (u === 'livery:aquifer' && !wld.save.goldBlue) wld.paintAquifer(); wld.stats(); },
      openPanel: () => {
        if (!wld.paused) wld.openMenu();
        $('mapBox').style.display = 'none'; $('statsBox').style.display = 'none'; $('exBox').style.display = 'block'; $('mStats').textContent = 'MAP';
        return $('exBox');
      },
      tier: (at, fresh) => {
        const rs = wld.CAN_REWARDS.filter((r) => r.at === at);
        for (const r of rs) wld.canReward(r, fresh);
        const head = rs.find((r) => r.text);
        if (fresh && head) wld.explore?.notify(`${at} VINYL RECORDS!`, at === 99 ? head.text : `NEW AT YOUR PLACE: ${head.text}`, '#ffe9a0', 3800);
        wld.stats();
      },
      changed: () => wld.stats(),
      teleport: (x, z) => { if (wld.mode === 'car') { wld.cur.x = x; wld.cur.z = z; wld.cur.v = 0; } else { if (wld.mode === 'board') wld.boardOff(); wld.P.x = x; wld.P.z = z; wld.P.y = wld.groundAt(x, z); wld.P.vx = wld.P.vz = 0; } },
    });
    wld.stats();
  }
  wld.homeRewards();
  if (wld.save.goldBlue) wld.paintGold();
  // the Porchlight: one parked where you'll find it early (Beale on the real map, the Square on the old one), more in
  // evening traffic. Any Porchlight you get in has its hydraulics
  {
    const p = curbNear(wld.REAL ? wld.world.playerSpawn : { x: -300, z: -255 }, 12, 160);
    if (p) {
      const v = rosterVeh('porchlight', p.x, p.z, p.yaw);
      const t = makeTag('PORCHLIGHT · HYDRAULICS', '#e0b8ff'); t.position.set(p.x, 2.4, p.z); wld.scene.add(t); v.model.root.userData.tagObj = t;
    }
  }
  // the Turnkey Afterhours: one, parked somewhere out of the way, its trunk up and packed with cases of MEMPHYS Water
  {
    const a2 = wld.REAL ? wld.world.playerSpawn : { x: 250, z: 150 };
    const ang = Math.random() * Math.PI * 2;
    const p = curbNear({ x: a2.x + Math.sin(ang) * 500, z: a2.z + Math.cos(ang) * 500 }, 0, 200);
    if (p) rosterVeh('turnkey-afterhours', p.x, p.z, p.yaw);
  }
  const HY_LIFT = 0.55, HY_WB = 3.6;
  function pumpHydraulics(v: Veh, dt: number) {
    const h = v.hy!;
    const f = Input.isDown('fire'), r = Input.isDown('swap');
    // a stiff spring toward up (held) or down (let go): let go from the top and it bounces
    const was = [h.f > HY_LIFT * 0.6, h.r > HY_LIFT * 0.6];
    h.fv += ((f ? HY_LIFT : 0) - h.f) * 140 * dt - h.fv * 6 * dt;
    h.rv += ((r ? HY_LIFT : 0) - h.r) * 140 * dt - h.rv * 6 * dt;
    if ((f && !was[0] && h.fv > 0 && h.f < 0.05) || (r && !was[1] && h.rv > 0 && h.r < 0.05)) Sound.sfx('clang', 0.3, 1.7);
    // both at once, then let go together: the whole car hops off the ground
    if (!f && !r && was[0] && was[1] && !v.air && Math.abs(v.v) < 12) { v.air = true; v.vy = 4.2; v.airT = 0; v.launch = null; Sound.sfx('boost', 0.35, 1.4); }
  }
  function liftBody(v: Veh, dt: number) {
    const h = v.hy!;
    if (v !== wld.cur || wld.mode !== 'car') { h.fv += -h.f * 140 * dt - h.fv * 6 * dt; h.rv += -h.r * 140 * dt - h.rv * 6 * dt; }
    h.f = Math.max(-0.06, Math.min(HY_LIFT + 0.12, h.f + h.fv * dt)); h.r = Math.max(-0.06, Math.min(HY_LIFT + 0.12, h.r + h.rv * dt));
    // the body rides up and tilts; the wheels stay planted
    v.model.root.position.y += (h.f + h.r) / 2;
    v.model.root.rotateX((h.r - h.f) / HY_WB);
    for (const w of v.model.wheels) w.position.y = (w.userData.y0 ?? 0.31) - (w.position.z > 0 ? h.f : h.r);
    const tag = v.model.root.userData.tagObj as THREE.Object3D | undefined; if (tag) tag.visible = !(wld.mode === 'car' && wld.cur === v) && Math.hypot(v.x - tag.position.x, v.z - tag.position.z) < 2;
  }
  // hydraulics come with the car, wherever you got it
  const hyOf = (v: Veh) => { if (v.model.root.userData.hydraulics && !v.hy) v.hy = { f: 0, r: 0, fv: 0, rv: 0 }; }; wld.hyOf = hyOf;

  // the Mudlark at the Mud Island launch (real map): a little dock on the harbor bank across from the island
  function riverBoat(v: Veh) { return !!wld.world.waterAt && isBoat(v.model.style.kind) && !wld.inRect(wld.POND, v.x, v.z, 2); }
  function riverExit(x: number, z: number) {
    for (let r = 2; r <= 7; r += 1) for (let a = 0; a < 16; a++) { const px = x + Math.sin(a / 16 * Math.PI * 2) * r, pz = z + Math.cos(a / 16 * Math.PI * 2) * r; if (!wld.world.waterAt!(px, pz)) return { x: px, z: pz }; }
    return null;
  }
  wld.mudLaunch = null;
  if (wld.REAL && wld.realData && wld.world.waterAt) {
    const mk = (wld.realData as RealData).pois.find((q) => /Mud Island/.test(q.n)) ?? { x: -5051, z: -1930 };
    // walk west from the marker to the water's edge
    let x = mk.x; const z = mk.z;
    for (let k = 0; k < 300 && !wld.world.waterAt(x, z); k++) x -= 1;
    if (wld.world.waterAt(x, z)) {
      const wood = new THREE.MeshStandardMaterial({ color: '#8a6a44', roughness: 0.9 });
      const dock = new THREE.Mesh(new THREE.BoxGeometry(9, 0.25, 2.6), wood); dock.position.set(x + 0.5, 0.2, z); dock.castShadow = dock.receiveShadow = true; wld.scene.add(dock);
      wld.addFloor([x - 4, z - 1.3, x + 5, z - 1.3, x + 5, z + 1.3, x - 4, z + 1.3], 0.33); // you walk out on it (and climb up onto it from the water)
      for (const dx of [-3.8, 0.5, 4.6]) for (const dz of [-1.2, 1.2]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.4), wood); post.position.set(x + dx, 0.3, z + dz); wld.scene.add(post); }
      const t = makeTag('MUD ISLAND LAUNCH · MUDLARK', '#bff4ff'); t.position.set(x + 4, 2.8, z); wld.scene.add(t);
      rosterVeh('mudlark', x - 6, z + 3.2, -Math.PI / 2);
      wld.mudLaunch = { x: x + 4, z };
    }
  }
  // the other boats: the Wake Breaker and River Watch tied up off the launch, the Backwater somewhere quieter down the bank
  if (wld.mudLaunch && wld.world.waterAt) {
    const wx = wld.mudLaunch.x - 10, wz = wld.mudLaunch.z;
    if (wld.world.waterAt(wx, wz - 3.4)) rosterVeh('wake-breaker', wx, wz - 3.4, -Math.PI / 2);
    if (wld.world.waterAt(wx - 9, wz)) rosterVeh('river-watch', wx - 9, wz, -Math.PI / 2);
    // the little boats tied up along the launch too
    for (const [i, nm] of ['BASS BOAT', 'DINGHY', 'PADDLE PUP'].entries()) {
      const bx = wx - 2, bz = wz + 5 + i * 3.6;
      if (wld.world.waterAt(bx, bz)) wld.addVeh(makeVehicle(VEHICLES.find((v) => v.name === nm)!), bx, bz, -Math.PI / 2, nm);
    }
    for (const dz of [2200, -2200, 1400, -1400]) {
      let x = wld.mudLaunch.x; const z = wld.mudLaunch.z + dz;
      for (let k = 0; k < 600 && !wld.world.waterAt(x, z); k++) x -= 1;
      // out past the shallows: open water all around the hull
      const bx = x - 20, wet = (px: number, pz: number) => wld.world.waterAt!(px, pz);
      if (wet(bx, z) && wet(bx + 8, z) && wet(bx - 8, z) && wet(bx, z + 6) && wet(bx, z - 6)) { rosterVeh('backwater', bx, z, -Math.PI / 2); break; }
    }
  } else if (!wld.REAL) wld.addVeh(makeVehicle(styleOf(SPEC.get('wake-breaker')!)), -100, 104, Math.PI, 'WAKE BREAKER');

  // ---------- off the road: a spot on the sidewalk side of a curb near `a`, clear of walls, for things that don't drive
  function offCurb(a: { x: number; z: number }, d1: number, room = 3.5) {
    const p = curbNear(a, 0, d1, 7);
    if (!p) return null;
    const sx = Math.cos(p.yaw), sz = -Math.sin(p.yaw);
    for (const k of [9, 7, 5]) {
      const x = p.x - sx * k, z = p.z - sz * k;
      if (wld.C.free(x - room, z - room, x + room, z + room) && !wld.world.waterAt?.(x, z)) return { x, z, yaw: p.yaw };
    }
    return p;
  }
  // the Fieldhopper Hull: a wrecked prop plane off by the Fairgrounds, left where it came down. Not a ride
  {
    const p = offCurb(wld.REAL ? { x: 1900, z: 850 } : { x: -40, z: 130 }, 260);
    if (p) {
      const m = makeFieldhopper(styleOf(SPEC.get('fieldhopper-hull')!), true);
      m.root.position.set(p.x, 0, p.z); m.root.rotation.y = p.yaw + 0.7; wld.scene.add(m.root);
      wld.C.addCircle(p.x, p.z, 2.2);
      const t = makeTag('FIELDHOPPER HULL', '#e8d7a0'); t.position.set(p.x, 3.4, p.z); wld.scene.add(t);
    }
  }
  // the Sandskipper: one dune buggy, parked off by the Fairgrounds lot
  {
    const p = curbNear(wld.REAL ? { x: 1900, z: 850 } : { x: -40, z: 130 }, 20, 300);
    if (p) rosterVeh('sandskipper', p.x, p.z, p.yaw);
  }
}
