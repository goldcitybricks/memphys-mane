// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import * as THREE from 'three';
import { footprint } from '../realtraffic';
import { STOP } from '../bridge';
import { Trains } from '../trains';
import { type RealData } from '../real';
import { zoneAt } from '../layout';
import { Sound } from '../sound';
import { Traffic, type Ped } from '../traffic';
import { signTex as signTexture } from '../textures';
import { animateWalk, makeBeam, makePerson, makeTag } from '../models';
import { SIDEWALK } from '../layout';
import { ActivationStation } from '../activation';
import { type World, $, writeSave, lowSpec, type Veh, type Local, type Vendor } from './ctx';

export function installTrains(wld: World) {
  wld.rideHorn = rideHorn; wld.stage3cStep = stage3cStep; wld.startLoop = startLoop; wld.loopStep = loopStep; wld.buyVend = buyVend; wld.react = react;
  // ---------- freight trains on the real map's railroad tracks (trains.ts)
  const trains = wld.REAL && wld.realData ? new Trains(wld.scene, (wld.realData as RealData).rails, lowSpec ? 1 : 2) : null; wld.trains = trains;
  let trainHitAt = 0;
  function trainStep(dt: number) {
    if (!trains) return;
    const a = wld.actorPos();
    trains.update(dt, a.x, a.z, lowSpec, (vol) => Sound.sfx('horn', 0.55 * vol, 0.42));
    const now = performance.now();
    // nobody stands on the tracks with a train on them: pushed out of the way, and it hurts if it's rolling
    const ay = ((wld.mode === 'car' ? wld.cur.model.root : wld.mane.root).userData.standY as number | undefined) ?? 0;
    // (by real height: a train car stands ~4.6 m tall from its rails, so a ride or Mane above that (the Skymane flying
    // over, a jump clearing it) or under a rail bridge doesn't touch it; the Skymane's own height is `cur.y` over its base)
    const my = ay + (wld.mode === 'car' ? wld.cur.y : wld.P.y), tall = wld.mode === 'car' ? 2 : 1.8;
    for (const T of trains.trains) for (const c of T.cars) {
      if (my > c.y + 4.6 || my + tall < c.y) continue;
      const who = wld.mode === 'car' ? wld.cur : wld.mode === 'board' ? wld.sk : wld.P, r = wld.mode === 'car' ? Math.max(wld.cur.model.width, wld.cur.model.length) * 0.4 : 0.42;
      const dx = who.x - c.x, dz = who.z - c.z; if (dx * dx + dz * dz > (c.len / 2 + 6) ** 2) continue;
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), lf = dx * fx + dz * fz, ls = dx * fz - dz * fx;
      const hl = c.len / 2 + r, hw = c.w / 2 + r;
      if (Math.abs(lf) >= hl || Math.abs(ls) >= hw) continue;
      const ps = hw - Math.abs(ls), sg = Math.sign(ls || 1);
      who.x += fz * (ps + 0.3) * sg; who.z += -fx * (ps + 0.3) * sg;
      if (T.v > 2 && now > trainHitAt) {
        trainHitAt = now + 1500; wld.shake = 0.6; Sound.sfx('crash', 0.6, 0.7);
        if (wld.mode === 'car') { wld.damage(wld.cur, 30); wld.cur.v *= 0.2; wld.toast('TRAIN!', 'IT ALWAYS WINS. WAIT AT THE CROSSING NEXT TIME.', 1600); }
        else { if (wld.mode === 'board') wld.boardOff(); wld.hurt(15); wld.P.vy = 6; wld.P.grounded = false; wld.toast('TRAIN!', 'STAY OFF THE TRACKS, MANE.', 1600); }
      }
    }
  }
  let troTag: THREE.Sprite | null = null;
  let troBell = 0;
  function trolleyStep(dt: number) {
    if (!wld.trolley) return;
    const riding = wld.mode === 'car' && wld.cur === wld.trolley;
    if (wld.tro.wait > 0) { wld.tro.wait -= dt; wld.tro.v = 0; }
    else {
      const next = wld.tro.dir > 0 ? wld.tro.stops.find((q) => q > wld.tro.s + 0.5) ?? wld.tro.L : [...wld.tro.stops].reverse().find((q) => q < wld.tro.s - 0.5) ?? 0;
      const d = Math.abs(next - wld.tro.s);
      // somebody in the way (you, a car, a cruiser, a parked ride, people, the police): it waits. Everything is
      // measured body to body: the trolley's own nose to the near edge of whatever is in front of it, across the
      // trolley's whole width, so a car crossing the track at an angle counts the moment any part of it is in the way
      const fx = Math.sin(wld.trolley.yaw), fz = Math.cos(wld.trolley.yaw), [thl, thw] = footprint(wld.trolley.model);
      const inPath = (x: number, z: number, along: number, across: number, gap: number) => {
        const dx = x - wld.trolley!.x, dz = z - wld.trolley!.z, f = dx * fx + dz * fz;
        return f + along > thl - 0.3 && f - thl - along < gap && Math.abs(dx * fz - dz * fx) < thw + across; // (alongside it doesn't count)
      };
      const boxIn = (x: number, z: number, yaw: number, m: Parameters<typeof footprint>[0], gap: number) => {
        const [l, w] = footprint(m), ca = Math.abs(Math.sin(yaw) * fx + Math.cos(yaw) * fz), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
        return inPath(x, z, l * ca + w * sa, l * sa + w * ca, gap);
      };
      const ped = (p: Ped, gap: number) => p.rig.root.visible && inPath(p.x, p.z, 0.4, 0.55, gap);
      const anyIn = (gap: number) => (wld.mode === 'foot' && inPath(wld.P.x, wld.P.z, 0.4, 0.55, gap)) || (wld.mode === 'board' && inPath(wld.sk.x, wld.sk.z, 0.6, 0.55, gap))
        || (wld.mode === 'car' && wld.cur !== wld.trolley && boxIn(wld.cur.x, wld.cur.z, wld.cur.yaw, wld.cur.model, gap))
        // anything parked on the track (your ride, left there), and the cruisers
        || wld.vehicles.some((v) => v !== wld.trolley && !(wld.mode === 'car' && v === wld.cur) && v.model.root.visible && boxIn(v.x, v.z, v.yaw, v.model, gap))
        || wld.heat.units.some((u) => boxIn(u.x, u.z, u.yaw, u.model, gap))
        // traffic whichever way it's headed: crossing at a junction, or coming the other way down the track (an
        // oncoming car blocked by the trolley turns around after a few seconds, so the two never stand off for good)
        || wld.traffic.cars.some((c) => boxIn(c.x, c.z, c.yaw, c.model, gap))
        // and it stops for people: anybody standing, crossing or lying on the track, and the police
        || wld.traffic.peds.some((p) => ped(p, gap))
        || wld.heat.officers.some((o) => inPath(o.x, o.z, 0.4, 0.55, gap)) || wld.crews.who.some((w) => inPath(w.x, w.z, 0.4, 0.55, gap));
      // (it looks further ahead the faster it's going: far enough to stop short at its usual braking)
      const look = Math.max(4.8, wld.tro.v * wld.tro.v / 10 + 1.8);
      const blocked = anyIn(look);
      // right up against something: it never rolls into it, however long it has been waiting
      const touching = blocked && anyIn(0.6);
      const person = wld.traffic.peds.some((p) => ped(p, look)) || wld.heat.officers.some((o) => inPath(o.x, o.z, 0.4, 0.55, look)) || wld.crews.who.some((w) => inPath(w.x, w.z, 0.4, 0.55, look))
        || (wld.mode === 'foot' && inPath(wld.P.x, wld.P.z, 0.4, 0.55, look)) || (wld.mode === 'board' && inPath(wld.sk.x, wld.sk.z, 0.6, 0.55, look));
      // a car that won't move gets a bell and then it creeps on through
      wld.tro.held = blocked ? wld.tro.held + dt : 0;
      if (wld.tro.held > 8 && wld.tro.held - dt <= 8) Sound.sfx('ding', 0.4, 1.1);
      // somebody who won't get off the track gets the bell over and over, but the trolley never rolls into a person
      if (person && wld.tro.held > 8 && Math.floor(wld.tro.held / 4) !== Math.floor((wld.tro.held - dt) / 4)) Sound.sfx('ding', 0.35, 1.1);
      // people see it coming: anybody on the track in the next block steps off it, to whichever side they're nearer,
      // briskly (a quick hop clear when it's right on them), with a ding of the bell to tell them. They used to
      // stand there until the trolley had sat waiting on them for six seconds
      let clearing = false;
      for (const p of wld.traffic.peds) {
        if (!p.rig.root.visible || p.down > 0 || p.hop > 0) continue;
        const dx = p.x - wld.trolley.x, dz = p.z - wld.trolley.z, f = dx * fx + dz * fz, sd = dx * fz - dz * fx;
        if (f < 0 || f > 22 || Math.abs(sd) > 2.4) continue;
        clearing = true;
        const ss = Math.sign(sd) || 1;
        if (f < 7 && Math.abs(sd) < 1.6 && wld.tro.v > 1.5) { p.hop = 0.5; p.hopX = fz * ss * 5; p.hopZ = -fx * ss * 5; continue; }
        const k = (person && wld.tro.held > 2 ? 3.2 : 2.6) * dt;
        p.x += fz * ss * k; p.z -= fx * ss * k; p.yaw = Math.atan2(fz * ss, -fx * ss); p.rig.root.rotation.y = p.yaw;
        p.rig.root.position.x = p.x; p.rig.root.position.z = p.z;
      }
      // the crews step off it too (somebody hanging out on the rails would hold it there for good otherwise)
      for (const w of wld.crews.who) {
        const dx = w.x - wld.trolley.x, dz = w.z - wld.trolley.z, f = dx * fx + dz * fz, sd = dx * fz - dz * fx;
        if (f < 0 || f > 22 || Math.abs(sd) > 2.4) continue;
        clearing = true;
        const ss = Math.sign(sd) || 1, k = 3 * dt;
        w.x += fz * ss * k; w.z -= fx * ss * k; w.rig.root.position.x = w.x; w.rig.root.position.z = w.z;
      }
      if (clearing && performance.now() > troBell) { troBell = performance.now() + 3500; Sound.sfx('ding', riding ? 0.4 : 0.25, 1.15); }
      const want = touching || (blocked && (wld.tro.held < 8 || person)) ? 0 : Math.min(wld.tro.held > 8 ? 3 : 8, Math.max(1.2, d * 0.45));
      wld.tro.v += Math.max(-6 * dt, Math.min(2 * dt, want - wld.tro.v));
      const step = wld.tro.v * dt;
      if (step >= d) {
        wld.tro.s = next; wld.tro.v = 0; wld.tro.wait = 6;
        Sound.sfx('ding', riding ? 0.5 : 0.25, 1.3);
        if (wld.tro.s >= wld.tro.L - 0.5 || wld.tro.s <= 0.5) wld.tro.dir = -wld.tro.dir;
        if (riding) wld.toast('MAIN LINE', `STOP ${wld.tro.stops.indexOf(wld.tro.s) + 1} OF ${wld.tro.stops.length}. GET OFF HERE OR RIDE ON.`, 1800);
      } else wld.tro.s += step * wld.tro.dir;
    }
    const at = wld.troAt(wld.tro.s);
    // double-ended: it faces the way the track runs, whichever way it's going
    let dy = at.yaw - wld.tro.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
    wld.tro.yaw += dy * Math.min(1, dt * 4);
    wld.trolley.x = at.x; wld.trolley.z = at.z; wld.trolley.yaw = wld.tro.yaw + (wld.tro.dir < 0 ? Math.PI : 0); wld.trolley.y = 0; wld.trolley.v = wld.tro.v; wld.trolley.pitch = 0; wld.trolley.roll = 0;
    for (const w of wld.trolley.model.wheels) w.rotation.x += wld.tro.v * dt / 0.36;
    // its body is solid: nobody ends up inside it (riders are in the car, not out on the street). The people, the crews
    // and the police on foot go out the nearer side; a cruiser nosed into it is pushed clear. Traffic cars and people walking
    // are kept out by the street itself (it's always one of realTraffic's solids), this catches the rest
    for (const p of wld.traffic.peds) if (p.rig.root.visible && (p.x - wld.trolley.x) ** 2 + (p.z - wld.trolley.z) ** 2 < 64) {
      const ox = p.x, oz = p.z; wld.pushOut(p, wld.trolley.x, wld.trolley.z, wld.trolley.yaw, 0.36, wld.trolley.model);
      if (p.x !== ox || p.z !== oz) { wld.C.resolve(p, 0.32); p.rig.root.position.x = p.x; p.rig.root.position.z = p.z; }
    }
    for (const o of wld.heat.officers) if ((o.x - wld.trolley.x) ** 2 + (o.z - wld.trolley.z) ** 2 < 64) wld.pushOut(o, wld.trolley.x, wld.trolley.z, wld.trolley.yaw, 0.4, wld.trolley.model);
    // the crews too (they walk their own corners, outside the traffic's people, so nothing else keeps them out of it)
    for (const w of wld.crews.who) if ((w.x - wld.trolley.x) ** 2 + (w.z - wld.trolley.z) ** 2 < 64) { const ox = w.x, oz = w.z; wld.pushOut(w, wld.trolley.x, wld.trolley.z, wld.trolley.yaw, 0.4, wld.trolley.model); if (w.x !== ox || w.z !== oz) { wld.C.resolve(w, 0.4); w.rig.root.position.x = w.x; w.rig.root.position.z = w.z; } }
    for (const u of wld.heat.units) if ((u.x - wld.trolley.x) ** 2 + (u.z - wld.trolley.z) ** 2 < 100) wld.pushOut(u, wld.trolley.x, wld.trolley.z, wld.trolley.yaw, footprint(u.model)[1], wld.trolley.model);
    if (!troTag) { troTag = makeTag('MAIN LINE TROLLEY · RIDE IT', '#bfffc8'); wld.scene.add(troTag); }
    troTag.position.set(wld.trolley.x, 4.4, wld.trolley.z); troTag.visible = !riding && wld.tro.wait > 0;
    if (riding) { $('obj').textContent = `MAIN LINE TROLLEY · ${wld.tro.wait > 0 ? 'AT THE STOP · GET OFF HERE' : 'NEXT STOP AHEAD'}`; Sound.engine(true, wld.tro.v / 30, 0.2); $('mph').textContent = String(Math.round(wld.tro.v * 2.237)); }
  }

  // horn in a ride with a job
  function rideHorn(v: Veh): boolean {
    const id = v.model.style.id ?? '';
    if (wld.TAXI.has(id)) wld.startFare('taxi');
    else if (id === 'gate-shuttle') wld.startFare('shuttle');
    else if (id === 'freezer-bell') wld.chime();
    else if (id === 'pocket-circuit-van') wld.launchRC();
    else return false;
    return true;
  }
  // ---- the ACTIVATION STATION: NINO's golf cart loops downtown; hail it for a ride (activation.ts)
  const nino: ActivationStation | null = wld.REAL && wld.realTraffic ? new ActivationStation({
    scene: wld.scene, low: lowSpec,
    addVeh: (m, x, z, yaw, name) => wld.addVeh(m, x, z, yaw, name),
    hour: () => wld.gameMin / 60,
    maneFoot: () => (wld.mode === 'foot' && !wld.swimming ? wld.P : null),
    maneAt: () => (wld.mode === 'car' ? wld.cur : wld.mode === 'board' ? wld.sk : wld.P),
    riding: () => wld.mode === 'car' && wld.cur === nino?.veh,
    board: () => { if (wld.mode === 'board') wld.boardOff(); wld.enterCar(nino!.veh as Veh); },
    getOff: () => { if (wld.mode === 'car' && wld.cur === nino?.veh) wld.exitCar(); },
    people: () => [...wld.traffic.peds.filter((q) => q.rig.root.visible), ...wld.heat.officers.map((o) => ({ x: o.x, z: o.z })), ...wld.crews.who, ...(wld.mode === 'foot' ? [wld.P] : wld.mode === 'board' ? [wld.sk] : [])],
    cars: () => [...[...wld.vehicles.filter((v) => v.model.root.visible && !(wld.mode === 'car' && v === wld.cur && wld.cur === nino?.veh)), ...wld.heat.units].map((v) => { const [hl, hw] = footprint(v.model); return { x: v.x, z: v.z, yaw: v.yaw, hl, hw }; }),
      ...wld.traffic.cars.map((c) => { const [hl, hw] = footprint(c.model); return { x: c.x, z: c.z, yaw: c.yaw, hl, hw }; })],
    say: wld.say, toast: wld.toast,
    hydrate: (n) => { wld.hyd = Math.min(100, wld.hyd + n); },
  }) : null; wld.nino = nino;
  function stage3cStep(dt: number) { wld.walkStep(dt); wld.fareStep(dt); wld.rcStep(); trolleyStep(dt); nino?.step(dt); trainStep(dt); wld.jobs.step(dt); }

  function clearLoop() {
    for (const s2 of wld.loop.stops) { wld.scene.remove(s2.beam, s2.tag); for (const r of s2.riders) wld.scene.remove(r.root); }
    wld.loop.stops = []; wld.loop.on = false; $('obj').textContent = wld.IDLE_OBJ;
  }
  function startLoop() {
    clearLoop();
    let at: { x: number; z: number } = { x: wld.cur.x, z: wld.cur.z };
    for (let k = 0; k < 5; k++) {
      const home = { x: wld.cur.x, z: wld.cur.z };
      const cands = wld.curbPool(at, 330).filter((q) => { if (!wld.fitsCurb(q, 12)) return false; const d = Math.hypot(q.x - at.x, q.z - at.z); return d > 110 && d < 320 && Math.hypot(q.x - home.x, q.z - home.z) > 60 && !wld.loop.stops.some((s2) => Math.hypot(s2.x - q.x, s2.z - q.z) < 90); });
      // the last stop heads back toward where the loop started; the others are anywhere up the road
      const p = k === 4 ? cands.sort((q, r) => Math.hypot(q.x - home.x, q.z - home.z) - Math.hypot(r.x - home.x, r.z - home.z))[0] : cands[Math.floor(Math.random() * cands.length)];
      if (!p) break;
      const beam = makeBeam('#5ce1d0'); beam.scale.set(0.8, 0.25, 0.8); beam.position.set(p.x, 0, p.z); beam.visible = false; wld.scene.add(beam);
      const tag = makeTag(`CITY LOOP STOP ${k + 1}`, '#9ff0e8'); tag.position.set(p.x, 3.2, p.z); tag.visible = false; wld.scene.add(tag);
      // riders wait on the sidewalk side of the curb
      const sx = Math.cos(p.yaw), sz = -Math.sin(p.yaw);
      const riders = Array.from({ length: 2 + Math.floor(Math.random() * 3) }, (_, j) => {
        const rig = makePerson(Math.floor(Math.random() * 9999));
        rig.root.position.set(p.x - sx * 2.4 + Math.sin(p.yaw) * (j - 1) * 0.9, 0, p.z - sz * 2.4 + Math.cos(p.yaw) * (j - 1) * 0.9);
        rig.root.rotation.y = p.yaw + Math.PI / 2; rig.root.visible = false; wld.scene.add(rig.root);
        return rig;
      });
      wld.loop.stops.push({ x: p.x, z: p.z, yaw: p.yaw, beam, tag, riders });
      at = p;
    }
    if (!wld.loop.stops.length) { wld.toast('NO ROUTE HERE', 'TRY THE CITY LOOP FROM A BUSIER STREET', 1600); return; }
    wld.loop.on = true; wld.loop.i = 0; wld.loop.cash = 0; wld.loop.aboard = 0;
    wld.toast('CITY LOOP', `${wld.loop.stops.length} STOPS. PULL UP AT EACH ONE AND STOP. THE DOORS OPEN, THEY GET ON.`, 3200);
    Sound.sfx('select', 0.6);
  }
  function loopStep(dt: number) {
    if (wld.bus) { const t = wld.bus.model.root.userData.tagObj as THREE.Object3D; t.visible = !(wld.mode === 'car' && wld.cur === wld.bus) && Math.hypot(wld.bus.x - t.position.x, wld.bus.z - t.position.z) < 4; }
    // riders who got off walk away from the bus and go on with their day
    for (let i = wld.loop.off.length - 1; i >= 0; i--) {
      const o = wld.loop.off[i]; o.t += dt; o.rig.root.position.x += o.dx * dt; o.rig.root.position.z += o.dz * dt; animateWalk(o.rig, o.t * 8, 1);
      if (o.t > 5) { wld.scene.remove(o.rig.root); wld.loop.off.splice(i, 1); }
    }
    if (!wld.loop.on) return;
    const s2 = wld.loop.stops[wld.loop.i];
    const near = Math.hypot(wld.P.x - s2.x, wld.P.z - s2.z) < 220;
    s2.beam.visible = true; s2.tag.visible = near; for (const r of s2.riders) r.root.visible = near;
    const inBus = wld.mode === 'car' && wld.cur === wld.bus;
    if (inBus) $('obj').textContent = `CITY LOOP STOP ${wld.loop.i + 1}/${wld.loop.stops.length} · ${Math.round(Math.hypot(wld.cur.x - s2.x, wld.cur.z - s2.z))} M · ${wld.loop.aboard} ABOARD · $${wld.loop.cash}`;
    // boarding: walk to the front door, then they're on
    if (wld.loop.doors > 0) {
      wld.loop.doors -= dt;
      const fx = Math.sin(wld.cur.yaw), fz = Math.cos(wld.cur.yaw);
      const door = { x: wld.cur.x + fx * 4.6 - Math.cos(wld.cur.yaw) * 1.6, z: wld.cur.z + fz * 4.6 + Math.sin(wld.cur.yaw) * 1.6 };
      for (let i = wld.loop.board.length - 1; i >= 0; i--) {
        const rig = wld.loop.board[i], q = rig.root.position, dx = door.x - q.x, dz = door.z - q.z, d = Math.hypot(dx, dz);
        if (d < 0.6) { wld.scene.remove(rig.root); wld.loop.board.splice(i, 1); wld.loop.aboard++; wld.loop.cash += 4; wld.save.cash += 4; wld.save.earned += 4; Sound.sfx('blip', 0.3); continue; }
        q.x += (dx / d) * 2.2 * dt; q.z += (dz / d) * 2.2 * dt; rig.root.rotation.y = Math.atan2(dx, dz); animateWalk(rig, performance.now() / 120, 1);
      }
      if (wld.loop.doors <= 0) for (const rig of wld.loop.board.splice(0)) { wld.scene.remove(rig.root); wld.loop.aboard++; wld.loop.cash += 4; wld.save.cash += 4; wld.save.earned += 4; }
      if (wld.loop.board.length === 0 && wld.loop.doors < 1.6) {
        wld.loop.doors = 0; Sound.sfx('clang', 0.3, 1.2);
        wld.scene.remove(s2.beam, s2.tag);
        wld.loop.i++;
        if (wld.loop.i >= wld.loop.stops.length) {
          const bonus = 20; wld.loop.cash += bonus; wld.save.cash += bonus; wld.save.earned += bonus; wld.loop.done++; writeSave(wld.save);
          wld.toast(`LOOP DONE: $${wld.loop.cash}`, `${wld.loop.aboard} RIDERS · +$${bonus} FOR THE FULL LOOP. GET BACK IN TO RUN IT AGAIN.`, 4000); Sound.sfx('ding', 0.7);
          wld.loop.stops = []; wld.loop.on = false; $('obj').textContent = wld.IDLE_OBJ;
        } else wld.toast('DOORS CLOSING', `NEXT: STOP ${wld.loop.i + 1}`, 1300);
      }
      return;
    }
    if (inBus && Math.hypot(wld.cur.x - s2.x, wld.cur.z - s2.z) < 9 && Math.abs(wld.cur.v) < 1.2) {
      // doors open: some get off, the waiting riders get on
      wld.loop.doors = 6; wld.loop.board = s2.riders.slice(); s2.riders = [];
      for (const r of wld.loop.board) r.root.visible = true;
      const off = Math.min(wld.loop.aboard, Math.floor(Math.random() * 3));
      wld.loop.aboard -= off;
      for (let k = 0; k < off; k++) {
        const rig = makePerson(Math.floor(Math.random() * 9999)), fx = Math.sin(wld.cur.yaw), fz = Math.cos(wld.cur.yaw), sx = -Math.cos(wld.cur.yaw), sz = Math.sin(wld.cur.yaw);
        rig.root.position.set(wld.cur.x + fx * (3.6 - k) + sx * 1.8, 0, wld.cur.z + fz * (3.6 - k) + sz * 1.8); wld.scene.add(rig.root);
        wld.loop.off.push({ rig, t: 0, dx: sx * 1.2 + fx * 0.5, dz: sz * 1.2 + fz * 0.5 });
        rig.root.rotation.y = Math.atan2(sx, sz);
      }
      Sound.sfx('clang', 0.35, 0.9); wld.toast('DOORS OPEN', `STOP ${wld.loop.i + 1} · ${wld.loop.board.length} GETTING ON${off ? ` · ${off} GETTING OFF` : ''}`, 1500);
    }
  }
  const locals: Local[] = []; wld.locals = locals;
  const CLERK_HI = ['COME ON IN, WE OPEN!', 'EVERYTHING IN THE WINDOW ON SALE!', 'HEY MANE! YOUR UNCLE WAS JUST IN HERE.', 'AC IS ON INSIDE, BABY.', 'WE GOT IT IF YOU NEED IT.'];
  const CLERK_WET = ['NOT THE WINDOWS, MANE!', 'I JUST SWEPT OUT HERE!', 'OK, THAT WAS REFRESHING.'];
  {
    const picks2: { x: number; z: number; yaw: number }[] = [];
    for (const sp of wld.world.shops) {
      const z = zoneAt(sp.x, sp.z);
      if (!/COOPER|SQUARE|MOUND|MIDTOWN/.test(z)) continue;
      if (picks2.some((q) => Math.hypot(q.x - sp.x, q.z - sp.z) < 45)) continue;
      if (!wld.C.free(sp.x - 0.4, sp.z - 0.4, sp.x + 0.4, sp.z + 0.4)) continue;
      picks2.push(sp);
      if (picks2.length >= (lowSpec ? 5 : 9)) break;
    }
    for (const [i, sp] of picks2.entries()) {
      const rig = makePerson(900 + i * 13, { apron: true });
      rig.root.position.set(sp.x, 0, sp.z); rig.root.rotation.y = sp.yaw; wld.scene.add(rig.root);
      locals.push({ rig, who: 'CLERK', hi: CLERK_HI, wet: CLERK_WET, said: 0 });
    }
  }
  const vendors: Vendor[] = []; wld.vendors = vendors;
  const VENDOR_SPOTS: [string, number, 1 | -1, string, number][] = [['PARK AVE', -60, -1, 'FREEZE CUP', 10], ['COOPER ST', -60, 1, 'HOT TAMALES', 5], ['AIRWAYS BLVD', 220, -1, 'FREEZE CUP', 10], ['MADISON AVE', -200, 1, 'HOT TAMALES', 5]];
  for (const [rn, t, side, what, price] of VENDOR_SPOTS) {
    const r = wld.roadNamed(rn), off = r.w / 2 + SIDEWALK * 0.55;
    const p = r.axis === 'x' ? { x: t, z: r.c + side * off } : { x: r.c + side * off, z: t };
    wld.C.resolve(p, 1);
    const yaw = r.axis === 'x' ? (side > 0 ? Math.PI : 0) : side > 0 ? -Math.PI / 2 : Math.PI / 2; // facing the street
    const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = yaw; wld.scene.add(g);
    const ice = what === 'FREEZE CUP';
    const cartM = new THREE.MeshStandardMaterial({ color: ice ? '#5ce1ff' : '#e07030', roughness: 0.5 });
    const cart = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 0.8), cartM); cart.position.y = 0.75; cart.castShadow = true; g.add(cart);
    for (const sx of [-0.6, 0.6]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1a1a1e' })); w.position.set(sx, 0.2, 0.42); g.add(w); }
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6), new THREE.MeshStandardMaterial({ color: '#d8d8e0' })); pole.position.set(0, 1.9, 0); g.add(pole);
    const umb = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.45, 10, 1, true), new THREE.MeshStandardMaterial({ color: ice ? '#f2f2f2' : '#f5c542', side: THREE.DoubleSide, roughness: 0.8 })); umb.position.y = 2.8; g.add(umb);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.36), new THREE.MeshBasicMaterial({ map: signTexture(what + 'S'.slice(ice ? 0 : 1), ice ? '#1c3f84' : '#7a1c10', '#ffffff') }));
    sign.position.set(0, 0.85, 0.41); g.add(sign);
    const rig = makePerson(700 + vendors.length * 29, { apron: true, cap: ice ? '#5ce1ff' : '#e07030' });
    rig.root.position.set(0, 0, -0.85); g.add(rig.root);
    wld.C.addBox(p.x - 0.9, p.z - 0.9, p.x + 0.9, p.z + 0.9, 1.2);
    const front = { x: p.x + Math.sin(yaw) * 1.4, z: p.z + Math.cos(yaw) * 1.4 };
    vendors.push({ x: front.x, z: front.z, what, price, rig });
    locals.push({ rig, who: ice ? 'FREEZE CUP MAN' : 'TAMALE LADY', hi: ice ? ['FREEZE CUPS! COLD FREEZE CUPS!', 'GOT RED, GOT GRAPE, GOT PINEAPPLE!', 'TOO HOT TO WALK, BABY. GET A FREEZE CUP.'] : ['HOT TAMALES! HOT TAMALES!', 'MADE \'EM THIS MORNING.', 'A DOZEN OR A HALF, BABY?'], wet: ['WATCH THE CART!', 'YOU GONNA PAY FOR THAT ICE?', 'BOY, I\'M WORKING!'], said: 0 });
  }
  function buyVend(v: Vendor) {
    if (wld.save.cash < v.price) { wld.toast(`NEED $${v.price}`, 'RUN RIBS OR WIN A SKATE JAM', 1500); Sound.sfx('whiff', 0.4); return; }
    wld.save.cash -= v.price; writeSave(wld.save);
    if (v.what === 'FREEZE CUP') { wld.ice = 100; wld.hyd = Math.min(100, wld.hyd + 15); wld.toast('FREEZE CUP', `ICE SHIELD FULL, +15 HYDRATION · -$${v.price}`, 1600); }
    else { wld.hyd = Math.min(100, wld.hyd + 40); wld.toast('HOT TAMALES', `+40 HYDRATION (THEY COME WITH A DRINK) · -$${v.price}`, 1600); }
    Sound.sfx('eat', 0.6);
  }

  // somebody nearby has something to say about what just happened
  const LAUGH = ['HA! THEY GOT YOU!', 'Y\'ALL SEE THAT?', 'NOT ME, MANE. NOT ME.', 'I\'M RECORDING THIS.', 'THAT\'S WHAT YOU GET!']; wld.LAUGH = LAUGH;
  const FAN_LAUGH = ['SPLASH ZONE! LET\'S GO!', 'THAT\'S A TOUCHDOWN, BABY!', 'DO IT AGAIN!']; wld.FAN_LAUGH = FAN_LAUGH;
  const WHOA = ['WHOA!', 'Y\'ALL SEE THAT?', 'SOMEBODY CALL THE BODY SHOP!', 'BIG BLUE GONNA NEED A MINUTE.']; wld.WHOA = WHOA;
  const RAMMED = ['WATCH IT, MANE!', 'MY BUMPER!', 'YOU GOT INSURANCE?!', 'I JUST GOT THIS CAR!']; wld.RAMMED = RAMMED;
  let reactAt = 0;
  function react(x: number, z: number, except: Ped | null, lines: string[]) {
    const now = performance.now(); if (now < reactAt) return;
    let best: Ped | null = null, bd = 12;
    for (const q of wld.traffic.peds) { if (q === except || !q.rig.root.visible || q.wet > 0 || q.hop > 0) continue; const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; best = q; } }
    if (!best || Math.random() < 0.35) return;
    reactAt = now + 2500;
    const b = best;
    wld.say('', lines[Math.floor(Math.random() * lines.length)], () => new THREE.Vector3(b.x, 2.4, b.z), 1600);
  }
}
