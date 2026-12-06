// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import * as THREE from 'three';
import { surfaceY, decksAt, roofed } from '../terrain';
import { bridgeStrike, nearBridge, QX, QZ, STOP } from '../bridge';
import { inLanes } from '../lanes';
import { type RealData } from '../real';
import { Input } from '../input';
import { Sound } from '../sound';
import { animateWalk, makeBeam, makePerson, makeTag, type Rig } from '../models';
import { Water } from '../blasters';
import { makeVehicle } from '../vehicles';
import { SPEC, styleOf } from '../roster';
import { type World, $, writeSave, type Veh, type Gate, type Jack } from './ctx';

export function installSkymane(wld: World) {
  wld.heliStep = heliStep; wld.heliPadStep = heliPadStep; wld.walkStep = walkStep; wld.startFare = startFare; wld.fareStep = fareStep; wld.chime = chime; wld.launchRC = launchRC; wld.endRC = endRC; wld.rcStep = rcStep; wld.flyPlane = flyPlane; wld.troAt = troAt;
  // ---------- the Skymane: the MEMPHYS Water helicopter on its pad on Mud Island (Jack, 5 Dec 2026). Get in like any
  // ride; it spools up for a couple of seconds, then Space / X / CLIMB lifts it, Shift / Square / DESCEND brings it
  // down, the stick tilts it forward and back and turns it. Buildings, the bridge's steel and a hard landing hurt it;
  // a wreck falls, the river swallows it. Whatever happens to it, a fresh one is back on the pad once you're away.
  // Its height is its own (absolute, not riding the ground's lift each draw): `base` is the ground or deck it's over
  const heli = { v: null as Veh | null, pad: null as { x: number; z: number; yaw: number } | null, rpm: 0, base: 0, gone: 0, sunk: false, said: 0 }; wld.heli = heli;
  const isHeli = (v: Veh) => v === heli.v; wld.isHeli = isHeli;
  const heliAlt = () => (wld.mode === 'car' && heli.v && wld.cur === heli.v && wld.cur.air ? wld.cur.y : 0); wld.heliAlt = heliAlt;
  {
    const want = wld.REAL ? { x: -5210, z: -2490 } : { x: -40, z: 160 };
    const wet = (x: number, z: number) => !!wld.world.waterAt?.(x, z);
    const ok = (x: number, z: number) => {
      if (!wld.C.free(x - 11, z - 11, x + 11, z + 11)) return false;
      for (let a = 0; a < 8; a++) { const px = x + Math.sin(a * Math.PI / 4) * 14, pz = z + Math.cos(a * Math.PI / 4) * 14; if (wet(px, pz) || (wld.REAL && wld.realData && inLanes(wld.realData as RealData, px, pz))) return false; }
      return !wet(x, z) && !(wld.REAL && (nearBridge(x, z) || roofed(x, z))) && !(wld.REAL && wld.realData && inLanes(wld.realData as RealData, x, z));
    };
    let spot: { x: number; z: number } | null = null;
    for (let r = 0; r <= 300 && !spot; r += 6) for (let a = 0, n = r ? Math.ceil(r / 3) : 1; a < n && !spot; a++) { const x = want.x + Math.sin(a / n * Math.PI * 2) * r, z = want.z + Math.cos(a / n * Math.PI * 2) * r; if (ok(x, z)) spot = { x, z }; }
    if (spot) {
      const yaw = wld.REAL ? Math.PI * 0.5 : 0; // nose toward downtown across the harbor
      heli.pad = { ...spot, yaw };
      // the pad: a concrete disc, a yellow ring, the H, MEMPHYS WATER under it, green lights around the edge, a windsock
      const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d')!;
      g.fillStyle = '#8e8c88'; g.fillRect(0, 0, 256, 256);
      g.strokeStyle = '#f5c542'; g.lineWidth = 12; g.beginPath(); g.arc(128, 128, 104, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#f4f4f6'; g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 118, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#f4f4f6'; g.fillRect(84, 66, 22, 112); g.fillRect(150, 66, 22, 112); g.fillRect(106, 112, 44, 20);
      g.fillStyle = '#1f56c0'; g.font = '900 20px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.fillText('MEMPHYS WATER', 128, 206);
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
      const pad = new THREE.Group();
      const slab = new THREE.Mesh(new THREE.CylinderGeometry(9.4, 9.6, 0.16, 40), new THREE.MeshStandardMaterial({ color: '#7e7c78', roughness: 0.9 })); slab.position.y = 0.06; slab.receiveShadow = true; pad.add(slab);
      const top = new THREE.Mesh(new THREE.CircleGeometry(9.0, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.85 })); top.position.y = 0.145; top.rotation.y = -yaw; top.receiveShadow = true; pad.add(top);
      const lamp = new THREE.MeshBasicMaterial({ color: '#6aff8a', toneMapped: false }), lg = new THREE.BoxGeometry(0.22, 0.14, 0.22);
      const lights = new THREE.InstancedMesh(lg, lamp, 12);
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; lights.setMatrixAt(i, new THREE.Matrix4().makeTranslation(Math.sin(a) * 9.75, 0.1, Math.cos(a) * 9.75)); }
      pad.add(lights);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.2, 6), new THREE.MeshStandardMaterial({ color: '#c8ccd4', metalness: 0.6 })); pole.position.set(12.5, 2.1, 6); pad.add(pole);
      const sock = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2.0, 10, 1, true).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ff6a1a', roughness: 0.8, side: THREE.DoubleSide })); sock.position.set(13.5, 3.9, 6); sock.rotation.y = 0.6; pad.add(sock);
      pad.position.set(spot.x, 0, spot.z); pad.rotation.y = yaw; wld.scene.add(pad);
      wld.C.addCircle(spot.x + Math.cos(yaw) * 12.5 + Math.sin(yaw) * 6, spot.z - Math.sin(yaw) * 12.5 + Math.cos(yaw) * 6, 0.15);
      heli.v = wld.tagVeh(wld.rosterVeh('skymane', spot.x, spot.z, yaw), 'SKYMANE · MEMPHYS WATER HELICOPTER', '#9fd4ff', 6.2);
      if (heli.v) { const ud = heli.v.model.root.userData; delete ud.tilt; ud.abs = true; heli.base = surfaceY(spot.x, spot.z); }
    }
  }
  // what it's over: the ground (with its raised floors and stunt ramps), a bridge deck or a roof under it
  function heliFloor(x: number, z: number, A: number) {
    const sY = surfaceY(x, z);
    let f = sY + wld.groundAt(x, z);
    for (const d of decksAt(x, z)) if (d <= A + 0.6 && d > f) f = d;
    // or a roof: set it down on any building it's over (Jack, 6 Dec 2026), get out and walk around up there
    const r = wld.roofAt(x, z, A - sY + 0.6); if (sY + r > f) f = sY + r;
    return { sY, f };
  }
  function heliStep(car: Veh, dt: number) {
    const ud = car.model.root.userData, alive = !car.dead && !heli.sunk;
    ud.hitCool = Math.max(0, (ud.hitCool ?? 0) - dt);
    heli.rpm = Math.max(0, Math.min(1, heli.rpm + (alive ? dt / 2.2 : -dt / 3)));
    const spun = heli.rpm > 0.92;
    const up = alive && (Input.isDown('jump') || Input.isDown('brake') || Input.isDown('up'));
    const dn = Input.isDown('sprint') || Input.isDown('down');
    if (alive && !spun && (up || Math.abs(Input.y) > 0.3) && performance.now() - heli.said > 4000) { heli.said = performance.now(); wld.toast('SPOOLING UP', 'GIVE THE ROTOR A SECOND', 1200); }
    let A = heli.base + car.y;
    const { sY, f: floor0 } = heliFloor(car.x, car.z, A);
    const grounded = A <= floor0 + 0.02 && car.vy <= 0.01;
    // the stick: forward tips the nose down and it picks up speed, back slows it and backs it up; left/right turns
    const fwd = alive && spun && !grounded ? Input.y : 0, turn = alive && spun ? Input.x : 0;
    const vWant = fwd >= 0 ? fwd * 36 : fwd * 11;
    car.v += (vWant - car.v) * Math.min(1, dt * (grounded ? 5 : Math.abs(vWant) > Math.abs(car.v) ? 0.8 : 1.2));
    car.lat *= Math.exp(-dt * 1.8);
    if (!grounded || up) car.yaw -= turn * (1.5 - Math.min(0.65, Math.abs(car.v) / 50)) * dt;
    // up and down: holds its height with neither; a wreck drops like a stone, spinning
    // coming down it flares over the last few meters by itself, so DESCEND held all the way is a soft touchdown
    if (alive) car.vy += ((!spun ? -3 : up ? 8.5 : dn ? Math.max(-7, -(1.2 + (A - floor0) * 1.2)) : 0) - car.vy) * Math.min(1, dt * (up || dn ? 2.4 : 3.6));
    else { car.vy -= 14 * dt; car.yaw += dt * 3.2; }
    if (A - sY > 120) car.vy = Math.min(car.vy, 0); // the ceiling: the city's haze closes in up there
    // move
    car.x += (Math.sin(car.yaw) * car.v + Math.cos(car.yaw) * car.lat) * dt;
    car.z += (Math.cos(car.yaw) * car.v - Math.sin(car.yaw) * car.lat) * dt;
    wld.clampMap(car);
    A += car.vy * dt;
    const { f: floor } = heliFloor(car.x, car.z, A);
    // hits: the rotor against walls (the disc is ~5 m across each way), the bridge's steel
    if (A > floor + 0.4) {
      const p = { x: car.x, z: car.z }, yRel = A - surfaceY(car.x, car.z);
      const wall = wld.C.resolve(p, 4.4, yRel + 0.3, true);
      const u = wld.REAL ? bridgeStrike(car.x, car.z, A + 1.6, 3.8) : 0;
      if (wall.hit || u) {
        if (u) { car.x += QX * u * 1.2; car.z += QZ * u * 1.2; car.vy = Math.min(car.vy, -1.5); }
        else { car.x = p.x; car.z = p.z; }
        const hard = Math.abs(car.v) + Math.abs(car.vy) * 0.5;
        if (!(ud.hitCool > 0)) {
          ud.hitCool = 0.4;
          Sound.sfx('crash', Math.min(1, 0.35 + hard / 30)); wld.shake = Math.min(1, 0.3 + hard / 20);
          if (alive) {
            wld.damage(car, hard > 10 ? 30 + hard * 3 : 5 + hard * 2);
            if (!car.dead) wld.toast(hard > 10 ? 'ROTOR STRIKE!' : 'SCRAPED IT', hard > 10 ? 'ONE MORE LIKE THAT AND SHE\'S COMING DOWN' : 'GIVE THE BUILDINGS SOME ROOM', 1400);
            else wld.toast('GOING DOWN!', 'THE SKYMANE IS FINISHED. HOLD ON, MANE!', 2000);
          }
        }
        car.v *= -0.35; car.lat = 0;
      }
    }
    // down: the river swallows it; a wreck blows; too fast is a hard landing; easy is a touchdown
    if (A <= floor) {
      const water = wld.REAL && !!wld.world.waterAt?.(car.x, car.z) && floor <= sY + 0.3;
      if (!grounded) {
        const drop = -car.vy, slide = Math.abs(car.v);
        if (water) { heliDitch(car); return; }
        if (!alive) { car.y = 0; heli.base = floor; wld.blow(car); return; }
        if (drop > 9 || slide > 16) { Sound.sfx('crash', 0.9); wld.shake = 1; wld.damage(car, 20 + drop * 4 + slide * 1.6); if (!car.dead) wld.toast('HARD LANDING', 'THE SKIDS ARE BENT. EASY ON THE WAY DOWN', 1800); }
        else if (drop > 5 || slide > 9) { Sound.sfx('land', 0.7); wld.shake = 0.4; wld.damage(car, 8, true); wld.toast('BUMPY LANDING', 'SLOWER NEXT TIME', 1400); }
        else if (car.airT > 3) { Sound.sfx('land', 0.5); wld.toast('TOUCHDOWN', `${Math.round(car.airT)} S IN THE AIR. SMOOTH.`, 1600); }
      } else if (water) { heliDitch(car); return; }
      A = floor; car.vy = Math.max(0, car.vy); car.air = false; car.airT = 0;
      if (car.dead) { car.v = 0; }
      flying.delete(car);
    } else {
      car.air = A > floor + 0.25;
      if (car.air) { car.airT += dt; flying.add(car); }
    }
    // the body: nose down going forward, banked into a turn, a little wobble in a hover
    const t = performance.now() / 1000;
    car.pitch += ((car.air ? (car.v / 36) * 0.26 - Math.max(0, car.vy) * 0.008 + Math.sin(t * 1.3) * 0.012 : 0) - car.pitch) * Math.min(1, dt * 3);
    car.roll += ((car.air ? turn * (0.1 + Math.min(0.25, Math.abs(car.v) / 36 * 0.25)) + Math.sin(t * 1.7) * 0.012 : 0) - car.roll) * Math.min(1, dt * 3);
    heli.base = car.air ? sY : floor; car.y = A - heli.base;
    Sound.engine(alive, 0.3 + heli.rpm * 0.35 + Math.min(1, Math.abs(car.v) / 36) * 0.3, up ? 1 : dn ? 0.15 : 0.45);
    $('mph').textContent = String(Math.round(Math.abs(car.v) * 2.237));
    const unit = $('speedo').querySelector('small'); if (unit) unit.textContent = `MPH · ${Math.round((A - sY) * 3.281)} FT`;
  }
  // into the river: Mane's out and swimming, the Skymane goes under
  function heliDitch(car: Veh) {
    heli.sunk = true; heli.gone = 0; flying.delete(car); car.air = false; car.v = 0; car.vy = 0;
    car.y = 0; heli.base = surfaceY(car.x, car.z);
    Sound.sfx('splash', 1, 0.6); Sound.sfx('crash', 0.5, 0.7); wld.shake = 0.7;
    wld.water.splashAt(car.x, 0.4, car.z, 30);
    wld.exitCar();
    wld.toast('DITCHED IN THE RIVER!', 'SWIM FOR THE BANK, MANE. A FRESH SKYMANE WILL BE BACK ON THE PAD.', 2800);
  }
  // every frame: the rotor winds down when nobody's flying it, a wreck settles, it sinks, it comes back to the pad
  function heliPadStep(dt: number) {
    const v = heli.v, pd = heli.pad; if (!v || !pd) return;
    const root = v.model.root, ud = root.userData, mine = wld.mode === 'car' && wld.cur === v;
    if (!mine) {
      heli.rpm = Math.max(0, heli.rpm - dt / 4);
      flying.delete(v);
      if (heli.sunk) { v.y -= dt * 1.2; v.pitch += dt * 0.15; if (v.y < -6) root.visible = false; }
      else if (v.y > 0) { v.vy -= 14 * dt; v.y = Math.max(0, v.y + v.vy * dt); if (v.y === 0) { v.vy = 0; if (v.dead && !wld.burnt.has(v)) wld.blow(v); } } // left up there: it comes down
      const $u = $('speedo').querySelector('small'); if ($u && $u.textContent !== 'MPH') $u.textContent = 'MPH';
      // back to the pad, once Mane is well away from the wreck (or it's under the river) and the pad's out of sight
      const away = Math.hypot(v.x - pd.x, v.z - pd.z) > 12 || v.dead || heli.sunk;
      if (away) {
        heli.gone += dt;
        const a = wld.actorPos(), dW = Math.hypot(a.x - v.x, a.z - v.z), dP = Math.hypot(a.x - pd.x, a.z - pd.z);
        if (heli.gone > 6 && (dW > 60 || !root.visible) && (dP > 90 || heli.gone > 30) && dP > 14) {
          wld.repair(v); heli.sunk = false; heli.gone = 0; root.visible = true; ud.hopY = 0;
          v.x = pd.x; v.z = pd.z; v.yaw = pd.yaw; v.y = 0; v.v = 0; v.vy = 0; v.lat = 0; v.air = false; v.pitch = 0; v.roll = 0;
          heli.base = surfaceY(pd.x, pd.z);
          if (!wld.tagged.some((g) => g.v === v)) wld.tagVeh(v, 'SKYMANE · MEMPHYS WATER HELICOPTER', '#9fd4ff', 6.2);
        }
      } else heli.gone = 0;
    }
    // the rotor, the tail fan, the blur, the beacon; and its height is its own (no lift from the ground's draw)
    (ud.rotor as THREE.Object3D).rotation.y += dt * heli.rpm * 32;
    (ud.tail as THREE.Object3D).rotation.x += dt * heli.rpm * 48;
    const disc = ud.disc as THREE.Mesh; disc.visible = heli.rpm > 0.35; (disc.material as THREE.MeshBasicMaterial).opacity = Math.max(0, heli.rpm - 0.35) * 0.32;
    (ud.beacon as THREE.MeshBasicMaterial).color.set(heli.rpm > 0.05 && Math.floor(performance.now() / 500) % 2 ? '#ff2a2a' : '#3a0808');
    root.position.y = heli.base + v.y + ((ud.hopY as number | undefined) ?? 0);
    ud.standY = heli.base;
  }

  // people walking somewhere (to a cab door, to the ice-cream window), then gone
  const walkers: { rig: Rig; x: number; z: number; t: number; done: () => void }[] = []; wld.walkers = walkers;
  function walkStep(dt: number) {
    for (let i = walkers.length - 1; i >= 0; i--) {
      const w = walkers[i], q = w.rig.root.position, dx = w.x - q.x, dz = w.z - q.z, d = Math.hypot(dx, dz);
      w.t += dt;
      if (d < 0.6 || w.t > 9) { walkers.splice(i, 1); w.done(); continue; }
      q.x += (dx / d) * 2.4 * dt; q.z += (dz / d) * 2.4 * dt; w.rig.root.rotation.y = Math.atan2(dx, dz); animateWalk(w.rig, performance.now() / 120, 1);
    }
    for (let i = wld.tagged.length - 1; i >= 0; i--) { const g = wld.tagged[i]; if (Math.hypot(g.v.x - g.x, g.v.z - g.z) > 3) { wld.scene.remove(g.t); wld.tagged.splice(i, 1); } else g.t.visible = !(wld.mode === 'car' && wld.cur === g.v); }
  }
  // the sidewalk side of a car (curbs are on the right)
  const curbSide = (v: { x: number; z: number; yaw: number }, k: number) => ({ x: v.x - Math.cos(v.yaw) * k, z: v.z + Math.sin(v.yaw) * k });

  // ---- fares: the Yellow Fare (and the Corner Cab, and the Meter King) take one rider across town; the Gate Shuttle
  // takes a group to the Fairgrounds gate. Pull up and stop, they get in; get them there, they pay
  const TAXI = new Set(['yellow-fare', 'corner-cab', 'meter-king']); wld.TAXI = TAXI;
  const fare = { on: false, car: null as Veh | null, kind: 'taxi' as 'taxi' | 'shuttle', stage: 0, at: { x: 0, z: 0, yaw: 0 }, drop: { x: 0, z: 0 }, riders: [] as Rig[], n: 0, t: 0, dist: 0, board: 0, beam: null as THREE.Group | null, tag: null as THREE.Sprite | null }; wld.fare = fare;
  function fareMark(p: { x: number; z: number }, color: string, text: string) {
    if (fare.beam) wld.scene.remove(fare.beam); if (fare.tag) wld.scene.remove(fare.tag);
    fare.beam = makeBeam(color); fare.beam.scale.set(0.8, 0.25, 0.8); fare.beam.position.set(p.x, 0, p.z);
    fare.tag = makeTag(text, '#ffe9a0'); fare.tag.position.set(p.x, 3.2, p.z); wld.scene.add(fare.beam, fare.tag);
  }
  function endFare() {
    if (fare.beam) wld.scene.remove(fare.beam); if (fare.tag) wld.scene.remove(fare.tag); fare.beam = null; fare.tag = null;
    for (const r of fare.riders) wld.scene.remove(r.root); fare.riders = [];
    fare.on = false; $('obj').textContent = wld.IDLE_OBJ;
  }
  function startFare(kind: 'taxi' | 'shuttle') {
    if (fare.on) { wld.toast('METER\'S RUNNING', fare.stage ? 'GET THEM TO THE MARKER' : 'YOUR FARE IS WAITING AT THE MARKER', 1400); return; }
    const home = { x: wld.cur.x, z: wld.cur.z };
    const c = wld.curbPool(home, 320).filter((q) => { const d = Math.hypot(q.x - home.x, q.z - home.z); return d > 50 && d < 300 && wld.fitsCurb(q, kind === 'taxi' ? 6 : 11); });
    if (!c.length) { wld.toast('NO FARES HERE', 'TRY A BUSIER STREET', 1600); return; }
    const p = c[Math.floor(Math.random() * c.length)];
    fare.n = kind === 'taxi' ? 1 : 3 + Math.floor(Math.random() * 3);
    const s = curbSide(p, 2.4), ax = Math.sin(p.yaw), az = Math.cos(p.yaw);
    fare.riders = Array.from({ length: fare.n }, (_, j) => {
      const rig = makePerson(Math.floor(Math.random() * 9999));
      rig.root.position.set(s.x + ax * (j - fare.n / 2) * 0.9, 0, s.z + az * (j - fare.n / 2) * 0.9); rig.root.rotation.y = p.yaw - Math.PI / 2; wld.scene.add(rig.root);
      return rig;
    });
    if (kind === 'taxi') { const a = fare.riders[0]; a.root.userData.hail = true; }
    fareMark(p, '#ffd23a', kind === 'taxi' ? 'FARE WAITING' : `GROUP OF ${fare.n} WAITING`);
    Object.assign(fare, { on: true, car: wld.cur, kind, stage: 0, at: p, t: 0, board: 0 });
    wld.toast(kind === 'taxi' ? 'METER ON' : 'GATE SHUTTLE', kind === 'taxi' ? 'SOMEBODY\'S WAVING DOWN A CAB. PULL UP AND STOP.' : `${fare.n} HEADED TO THE FAIRGROUNDS. PULL UP AND STOP.`, 2400);
    Sound.sfx('select', 0.5);
  }
  function fareStep(dt: number) {
    if (!fare.on) return;
    if (wld.mode !== 'car' || wld.cur !== fare.car) { endFare(); wld.toast('METER OFF', 'YOU LEFT THE CAB', 1400); return; }
    const tgt = fare.stage === 0 ? fare.at : fare.drop, d = Math.round(Math.hypot(wld.cur.x - tgt.x, wld.cur.z - tgt.z));
    fare.t += dt;
    $('obj').textContent = fare.stage === 0 ? `PICK UP · ${d} M` : `${fare.kind === 'taxi' ? 'DROP OFF' : 'FAIRGROUNDS GATE'} · ${d} M · ${Math.round(fare.t)} S`;
    if (fare.board > 0) {
      fare.board -= dt;
      const door = curbSide(wld.cur, 1.4);
      for (let i = fare.riders.length - 1; i >= 0; i--) {
        const q = fare.riders[i].root.position, dx = door.x - q.x, dz = door.z - q.z, dd = Math.hypot(dx, dz);
        if (dd < 0.6) { wld.scene.remove(fare.riders[i].root); fare.riders.splice(i, 1); Sound.sfx('blip', 0.3); continue; }
        q.x += (dx / dd) * 2.4 * dt; q.z += (dz / dd) * 2.4 * dt; fare.riders[i].root.rotation.y = Math.atan2(dx, dz); animateWalk(fare.riders[i], performance.now() / 120, 1);
      }
      if (fare.board <= 0 || !fare.riders.length) {
        for (const r of fare.riders) wld.scene.remove(r.root); fare.riders = []; fare.board = 0;
        let drop: { x: number; z: number } | null = null;
        if (fare.kind === 'taxi') {
          const c = wld.curbPool(fare.at, 760).filter((q) => { const dd = Math.hypot(q.x - fare.at.x, q.z - fare.at.z); return dd > 250 && dd < 720 && wld.fitsCurb(q, 6); });
          drop = c[Math.floor(Math.random() * c.length)] ?? null;
        } else drop = wld.curbNear(wld.FAIR, 0, 240, 11);
        if (!drop) { wld.toast('NOWHERE TO GO', 'THEY CHANGED THEIR MIND', 1400); endFare(); return; }
        fare.drop = drop; fare.stage = 1; fare.t = 0; fare.dist = Math.hypot(drop.x - fare.at.x, drop.z - fare.at.z);
        fareMark(drop, '#5ce1d0', fare.kind === 'taxi' ? 'DROP OFF' : 'FAIRGROUNDS GATE');
        wld.toast(fare.kind === 'taxi' ? 'GOT A FARE' : 'ALL ABOARD', fare.kind === 'taxi' ? `${Math.round(fare.dist)} M ACROSS TOWN. QUICKER MEANS A BIGGER TIP.` : `${fare.n} RIDERS. GET THEM TO THE GATE.`, 2200);
      }
      return;
    }
    if (d > 9 || Math.abs(wld.cur.v) > 1.2) return;
    if (fare.stage === 0) { fare.board = 4; return; }
    // there: they pay and get out on the curb side
    let pay: number, tip = 0;
    if (fare.kind === 'taxi') { pay = 6 + Math.round(fare.dist / 30); tip = fare.t < fare.dist / 11 ? Math.round(pay * 0.5) : fare.t < fare.dist / 7 ? Math.round(pay * 0.2) : 0; pay += tip; }
    else pay = fare.n * 5 + 15;
    wld.save.cash += pay; wld.save.earned += pay; Sound.sfx('ding', 0.6);
    for (let k = 0; k < fare.n; k++) {
      const rig = makePerson(Math.floor(Math.random() * 9999)), s = curbSide(wld.cur, 1.7 + k * 0.3);
      rig.root.position.set(s.x + Math.sin(wld.cur.yaw) * (k - 1), 0, s.z + Math.cos(wld.cur.yaw) * (k - 1)); wld.scene.add(rig.root);
      wld.loop.off.push({ rig, t: 0, dx: -Math.cos(wld.cur.yaw) * 1.2, dz: Math.sin(wld.cur.yaw) * 1.2 });
    }
    if (fare.kind === 'taxi') {
      wld.save.fares = (wld.save.fares ?? 0) + 1;
      if (wld.save.fares >= 5 && !wld.save.meterKing) {
        wld.save.meterKing = true;
        wld.tagVeh(wld.placeNear('meter-king', wld.cur, 12, 120), 'METER KING · YOURS', '#f5c542');
        wld.toast('METER KING UNLOCKED', `FARE PAID: $${pay}. FIVE FARES DONE. THE GOLD-ROOF CAB IS PARKED UP THE BLOCK, AND IT'S YOURS.`, 4200);
      } else wld.toast(`FARE PAID: $${pay}`, `${tip ? `+$${tip} TIP · ` : ''}${wld.save.meterKing ? 'HONK FOR THE NEXT ONE' : `${wld.save.fares}/5 TO THE METER KING`}`, 2600);
    } else wld.toast(`GATE RUN: $${pay}`, `${fare.n} RIDERS AT THE FAIRGROUNDS. HONK FOR ANOTHER GROUP.`, 2600);
    writeSave(wld.save); endFare();
  }

  // ---- the Freezer Bell: stop and ring the chime; people come out to the service window, $3 a cone
  let chimeAt = 0;
  function chime() {
    if (Math.abs(wld.cur.v) > 1.5) { wld.toast('STOP FIRST', 'PARK UP, THEN RING THE CHIME', 1300); return; }
    const now = performance.now();
    if (now < chimeAt && Math.hypot(wld.cur.x - fare.at.x, wld.cur.z - fare.at.z) < 120) { wld.toast('THIS BLOCK\'S SERVED', 'MOVE ON TO ANOTHER STREET', 1400); return; }
    chimeAt = now + 25000; fare.at = { x: wld.cur.x, z: wld.cur.z, yaw: wld.cur.yaw };
    [1.5, 1.8, 1.6, 2.0, 1.5].forEach((r, i) => setTimeout(() => Sound.sfx('ding', 0.4, r), i * 240));
    const win = curbSide(wld.cur, 1.6), n = 2 + Math.floor(Math.random() * 3);
    let left = n;
    for (let k = 0; k < n; k++) {
      const rig = makePerson(Math.floor(Math.random() * 9999)), s = curbSide(wld.cur, 8 + Math.random() * 6), along = (Math.random() - 0.5) * 14;
      rig.root.position.set(s.x + Math.sin(wld.cur.yaw) * along, 0, s.z + Math.cos(wld.cur.yaw) * along); wld.scene.add(rig.root);
      walkers.push({ rig, x: win.x + Math.sin(wld.cur.yaw) * (k * 0.7 - 0.7), z: win.z + Math.cos(wld.cur.yaw) * (k * 0.7 - 0.7), t: -k * 0.8, done: () => {
        wld.save.cash += 3; wld.save.earned += 3; Sound.sfx('blip', 0.35);
        wld.loop.off.push({ rig, t: 0, dx: (rig.root.position.x - win.x) * 0.5, dz: (rig.root.position.z - win.z) * 0.5 });
        if (--left === 0) { wld.toast('SOLD OUT THE BLOCK', `${n} CONES · $${n * 3}`, 1800); writeSave(wld.save); }
      } });
    }
    wld.toast('FREEZER BELL', 'THE CHIME CARRIES DOWN THE BLOCK. HERE THEY COME.', 1800);
  }

  // ---- the Pocket Circuit Van: stop and send out the Pocket Runner, a little RC car you drive from the van.
  // Get out to put it away. Too far and you lose the signal
  const rc = { car: null as Veh | null, van: null as Veh | null }; wld.rc = rc;
  function launchRC() {
    if (Math.abs(wld.cur.v) > 1) { wld.toast('STOP FIRST', 'PARK UP, THEN SEND OUT THE RC CAR', 1300); return; }
    const van = wld.cur, fx = Math.sin(van.yaw), fz = Math.cos(van.yaw), back = van.model.length / 2 + 1.0;
    const v = wld.addVeh(makeVehicle(styleOf(SPEC.get('pocket-runner')!)), van.x - fx * back, van.z - fz * back, van.yaw + Math.PI, 'POCKET RUNNER');
    rc.car = v; rc.van = van;
    wld.enterCar(v);
    setTimeout(() => wld.toast('POCKET RUNNER', 'YOU\'RE DRIVING IT FROM THE VAN. GET OUT TO PUT IT AWAY. STAY WITHIN 150 M.', 2600), 400);
  }
  function endRC(title: string, line: string) {
    const v = rc.car!; wld.scene.remove(v.model.root); wld.vehicles.splice(wld.vehicles.indexOf(v), 1);
    wld.cur = rc.van!; rc.car = rc.van = null; wld.camYaw = wld.cur.yaw + Math.PI;
    wld.toast(title, line, 1600); Sound.sfx('select', 0.4);
  }
  function rcStep() {
    if (!rc.car) return;
    if (wld.mode === 'car' && wld.cur === rc.car && Math.hypot(rc.car.x - rc.van!.x, rc.car.z - rc.van!.z) > 150) endRC('SIGNAL LOST', 'THE POCKET RUNNER IS BACK IN THE VAN');
  }

  // ---- the Fieldhopper: full throttle down a straight to lift off. In the air, gas climbs, brake dives, steer banks.
  // Come down gently on a street or a field; too steep and it's a crash
  const flying = new Set<Veh>(); wld.flying = flying;
  function flyPlane(car: Veh, dt: number): boolean {
    const prop = car.model.root.userData.prop as THREE.Object3D | undefined; if (prop) prop.rotation.z += dt * (8 + Math.abs(car.v) * 2.5);
    if (!flying.has(car)) {
      if (car.v > 17 && Input.y > 0.5 && !car.air && !car.dead) {
        flying.add(car); car.air = true; car.vy = 3.5; car.airT = 0; car.launch = null;
        wld.toast('WHEELS UP', 'GAS CLIMBS, BRAKE DIVES, STEER TO BANK. LAND SLOW ON A STREET OR A FIELD.', 2600); Sound.sfx('boost', 0.4, 0.7);
      }
      return false;
    }
    const want = Input.y > 0.05 ? 30 : Input.y < -0.05 ? 19 : 25;
    car.v += (want - car.v) * dt * 0.6;
    car.steer += (Input.x - car.steer) * Math.min(1, dt * 4);
    car.yaw -= car.steer * 0.85 * dt;
    car.roll += (car.steer * 0.55 - car.roll) * Math.min(1, dt * 3);
    const vyWant = Input.y > 0.05 ? 6.5 : Input.y < -0.05 ? -7 : -0.8;
    car.vy += (vyWant - car.vy) * Math.min(1, dt * 1.8);
    if (car.y > 90) car.vy = Math.min(car.vy, 0);
    car.y += car.vy * dt; car.airT += dt;
    car.x += Math.sin(car.yaw) * car.v * dt; car.z += Math.cos(car.yaw) * car.v * dt;
    wld.clampMap(car);
    car.pitch += (-Math.atan2(car.vy, Math.max(8, car.v)) - car.pitch) * Math.min(1, dt * 4);
    const g = wld.groundAt(car.x, car.z);
    const r = wld.C.resolve({ x: car.x, z: car.z }, 1.2, car.y);
    const down = car.y <= g + 0.02;
    if (r.hit || down) {
      flying.delete(car); car.air = false; car.y = g; car.vy = Math.min(0, car.vy);
      const soft = !r.hit && car.vy > -4.5 && Math.abs(car.roll) < 0.35;
      if (soft) { Sound.sfx('land', 0.6); wld.toast('TOUCHDOWN', `${Math.round(car.airT)} S IN THE AIR. NICE AND EASY.`, 1800); car.v *= 0.8; }
      else { Sound.sfx('crash', 0.7); wld.shake = 1; wld.damage(car, 45 + Math.abs(car.vy) * 6); wld.toast('HARD LANDING', 'THE FIELDHOPPER HAS SEEN BETTER DAYS', 1800); car.v *= 0.2; }
      car.roll = 0; car.pitch = 0; car.vy = 0;
    }
    Sound.engine(true, Math.min(1, car.v / 30), Math.abs(Input.y));
    $('mph').textContent = String(Math.round(Math.abs(car.v) * 2.237));
    return true;
  }

  // ---- the Main Line Trolley: runs up and down Main Street by itself, stopping every few blocks. Get on at a stop
  wld.trolley = null;
  const tro = { held: 0, pts: [] as { x: number; z: number }[], acc: [] as number[], L: 0, s: 0, dir: 1, wait: 0, stops: [] as number[], v: 0, yaw: 0 }; wld.tro = tro;
  {
    let raw: { x: number; z: number }[] = [];
    if (wld.REAL && wld.realData) {
      // the Main Street line's own track (the map has the trolley rails): chain the pieces from the north end,
      // always moving on away from the start, so a crossover never sends it back up the other track
      const S0 = { x: -4570, z: -2410 };
      const pieces = (wld.realData as RealData).rails.filter((r) => r.t === 1).map((r) => r.p);
      const far = (x: number, z: number) => Math.hypot(x - S0.x, z - S0.z);
      let e = { ...S0 }; raw.push(e);
      const used = new Set<number>();
      for (let guard = 0; guard < 400; guard++) {
        let pick = -1, rev = false, best = far(e.x, e.z) + 5;
        pieces.forEach((p, i) => {
          if (used.has(i)) return;
          const n = p.length;
          if (Math.hypot(p[0] - e.x, p[1] - e.z) < 3 && far(p[n - 2], p[n - 1]) > best) { pick = i; rev = false; best = far(p[n - 2], p[n - 1]); }
          else if (Math.hypot(p[n - 2] - e.x, p[n - 1] - e.z) < 3 && far(p[0], p[1]) > best) { pick = i; rev = true; best = far(p[0], p[1]); }
        });
        if (pick < 0) break;
        used.add(pick); const p = pieces[pick];
        if (rev) for (let i = p.length - 4; i >= 0; i -= 2) raw.push({ x: p[i], z: p[i + 1] }); else for (let i = 2; i < p.length; i += 2) raw.push({ x: p[i], z: p[i + 1] });
        e = raw[raw.length - 1];
      }
      if (raw.length < 3) raw = [];
    } else for (let x = -460; x <= 460; x += 20) raw.push({ x, z: -160 });
    // even spacing, every 3 m
    for (let i = 1; i < raw.length; i++) {
      const a = raw[i - 1], b = raw[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 3));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) tro.pts.push({ x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n });
    }
    let L = 0; tro.acc = tro.pts.map((p, i) => (i ? (L += Math.hypot(p.x - tro.pts[i - 1].x, p.z - tro.pts[i - 1].z)) : 0)); tro.L = L;
    if (L > 300) {
      const nStops = Math.max(2, Math.round(L / 320));
      for (let k = 0; k <= nStops; k++) tro.stops.push(L * k / nStops);
      // the rails (the real map draws its own): two thin dark strips down the middle of the street
      const pos: number[] = [];
      if (!wld.REAL) for (let i = 1; i < tro.pts.length; i++) {
        const a = tro.pts[i - 1], b = tro.pts[i], d = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / d, nz = (b.x - a.x) / d;
        for (const off of [-0.72, 0.72]) {
          const o0 = off - 0.05, o1 = off + 0.05, y = 0.035;
          pos.push(a.x + nx * o0, y, a.z + nz * o0, b.x + nx * o0, y, b.z + nz * o0, b.x + nx * o1, y, b.z + nz * o1, a.x + nx * o0, y, a.z + nz * o0, b.x + nx * o1, y, b.z + nz * o1, a.x + nx * o1, y, a.z + nz * o1);
        }
      }
      const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.computeVertexNormals();
      wld.scene.add(new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: '#3a3a40', metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide })));
      // start at the stop nearest the player's start, but not on top of them
      const sp = wld.REAL ? wld.world.playerSpawn : wld.world.carSpawn;
      let bi = 0, bd2 = 1e9; tro.pts.forEach((p, i) => { const d = Math.hypot(p.x - sp.x, p.z - sp.z); if (d < bd2) { bd2 = d; bi = i; } });
      tro.s = Math.min(L - 1, tro.acc[bi] + 70);
      const at = troAt(tro.s);
      wld.trolley = wld.rosterVeh('main-line-trolley', at.x, at.z, at.yaw);
      tro.yaw = at.yaw;
      // mark the track, then move anything parked on it
      for (const q of tro.pts) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) wld.trackCells.add(`${Math.round(q.x / 2) + i},${Math.round(q.z / 2) + j}`);
      for (let i = wld.vehicles.length - 1; i >= 0; i--) {
        const v = wld.vehicles[i]; if (v === wld.trolley || v === wld.cur || !wld.onTrack(v.x, v.z)) continue;
        if (v.name === 'PARKED') { wld.scene.remove(v.model.root); wld.vehicles.splice(i, 1); continue; }
        const q = wld.curbNear(v, 0, 200, v.model.length + 0.5); if (!q) continue;
        for (const g of wld.tagged) if (g.v === v) { g.t.position.set(q.x, g.t.position.y, q.z); g.x = q.x; g.z = q.z; }
        if (v.model.root.userData.tagObj) (v.model.root.userData.tagObj as THREE.Object3D).position.set(q.x, (v.model.root.userData.tagObj as THREE.Object3D).position.y, q.z);
        v.x = q.x; v.z = q.z; v.yaw = q.yaw;
      }
    }
  }
  function troAt(s: number) {
    const a = tro.acc; let lo = 0, hi = a.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m] <= s) lo = m; else hi = m; }
    const p0 = tro.pts[lo], p1 = tro.pts[hi], t = (s - a[lo]) / Math.max(1e-6, a[hi] - a[lo]);
    return { x: p0.x + (p1.x - p0.x) * t, z: p0.z + (p1.z - p0.z) * t, yaw: Math.atan2(p1.x - p0.x, p1.z - p0.z) };
  }
}
