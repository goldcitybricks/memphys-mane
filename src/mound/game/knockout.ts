// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import * as THREE from 'three';
import { Input } from '../input';
import { Sound } from '../sound';
import { ITEMS } from '../wardrobe';
import { modCount } from '../customs';
import { type Car, type Ped } from '../traffic';
import { makeCar, makePerson, optimizeCar, type CarStyle } from '../models';
import { CAST_BY_ID, castLine } from '../cast';
import { BLASTERS } from '../blasters';
import { RAMPS } from '../stunts';
import { flash } from '../city';
import { makeVehicle } from '../vehicles';
import { COLLECTIBLE, ROSTER, styleOf } from '../roster';
import { MURALS_ON } from '../explore';
import { VINYL } from '../explore/vinyl';
import { GATE_SITES } from '../explore/splashgates';
import { type World, $, writeSave, type Incident, type Jack } from './ctx';

export function installKnockout(wld: World) {
  wld.knockOut = knockOut; wld.outColdStep = outColdStep; wld.startLitter = startLitter; wld.caughtLitterbug = caughtLitterbug; wld.startIncident = startIncident; wld.dropCash = dropCash; wld.streetStep = streetStep; wld.openNote = openNote; wld.homeStep = homeStep; wld.useHome = useHome; wld.autosave = autosave; wld.statsHtml = statsHtml;
  // ---------- knocked out cold: somebody Mane really put down (the bat, a ride, a beating while they're down, a
  // splash charge) stays down. Their pockets empty (cash, or the blaster they carried), the street reacts (some
  // scream and run, now and then somebody steps in to fight), and Medic One comes with the sirens on: a medic does
  // chest compressions till they come to. Get there first with a cold one and you bring them round yourself
  const outCold = new Map<Ped, { x: number; z: number; t: number; called: boolean }>(); wld.outCold = outCold;
  const soakDown = new WeakMap<Ped, number>(); wld.soakDown = soakDown;
  const SCREAM = ['AAAAH!', 'SOMEBODY CALL 911!', 'OH MY GOD!', 'HE KNOCKED THEM OUT!', 'RUN!'];
  const CAME_TO = ['WHAT... WHAT HAPPENED?', 'I\'M UP. I\'M UP.', 'MY HEAD... WHO GOT THE PLATE ON THAT CAN?', 'I SEE THE LIGHT... OH, IT\'S THE SIREN.'];
  let stepInAt = 0;
  function knockOut(p: Ped) {
    if (outCold.has(p) || p.down <= 0 || (wld.litter && wld.litter.ped === p)) return;
    outCold.set(p, { x: p.x, z: p.z, t: 0, called: false });
    // whatever's in their pockets
    if (!wld.downPaid.has(p)) { wld.downPaid.add(p); if (p.rig.root.userData.carry !== undefined) wld.dropCarry(p.rig, p.x, p.z); else dropCash(p.x + (Math.random() - 0.5), p.z + (Math.random() - 0.5), 3 + Math.floor(Math.random() * 10)); }
    wld.addHeat(1);
    // the people around: most get away from Mane, screaming; now and then one steps in
    const now = performance.now();
    let screams = 0;
    for (const q of wld.traffic.peds) {
      if (q === p || q.down > 0 || !q.rig.root.visible) continue;
      const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 16) continue;
      if (now > stepInAt && d > 3 && Math.random() < 0.18 && wld.mode === 'foot') {
        stepInAt = now + 30000;
        const rig = makePerson(Math.floor(Math.random() * 99999), {});
        wld.crews.stepIn(rig, q.x + (Math.random() - 0.5) * 2, q.z + (Math.random() - 0.5) * 2);
        continue;
      }
      if (Math.random() < 0.6) {
        q.flee = Math.max(q.flee, 5);
        if (screams++ < 2) { const b = q; window.setTimeout(() => wld.say('', SCREAM[Math.floor(Math.random() * SCREAM.length)], () => new THREE.Vector3(b.x, 2.4, b.z), 1400), 200 + screams * 450); }
      }
    }
  }
  function cameTo(p: Ped, by: 'you' | 'crew') {
    outCold.delete(p);
    if (p.down > 0.8) { p.down = 0.8; if (p.rx) p.rx.t = Math.max(p.rx.t, p.rx.dur - 0.8); }
    wld.say('', CAME_TO[Math.floor(Math.random() * CAME_TO.length)], () => new THREE.Vector3(p.x, 2.2, p.z), 2200);
    if (by === 'you') { wld.save.cash += 25; wld.save.earned += 25; wld.save.helped++; writeSave(wld.save); wld.toast('YOU BROUGHT THEM ROUND', 'A COLD ONE BEFORE THE MEDICS GOT THERE · +$25', 2400); Sound.sfx('ding', 0.6); }
  }
  function outColdStep(dt: number) {
    for (const [p, o] of outCold) {
      o.t += dt;
      const far = Math.hypot(p.x - wld.P.x, p.z - wld.P.z) > 170;
      // moved (pushed, recycled to another street), gone, or long forgotten: let them get up on their own
      if (p.rx?.fl && o.t < 2.5) { o.x = p.x; o.z = p.z; } // (still flying or skidding from the hit: out cold where they end up)
      if (!wld.traffic.peds.includes(p) || Math.hypot(p.x - o.x, p.z - o.z) > 4 || far || (!o.called && o.t > 75) || o.t > 100) { outCold.delete(p); continue; }
      if (p.down < 1.5) wld.traffic.hold(p, 2);
      if (!o.called && o.t > 4 && wld.services.revives < 2) {
        o.called = true;
        const c = wld.realTraffic?.curbAt(p.x, p.z);
        const curb = c ? { x: c.rx + (p.x - c.rx) * 0.4, z: c.rz + (p.z - c.rz) * 0.4 } : { x: p.x, z: p.z };
        if (!wld.services.startRevive(wld.P.x, wld.P.z, p.x, p.z, curb, (by) => cameTo(p, by), () => !outCold.has(p))) o.called = false;
        else if (o.t < 4.2) wld.toast('SOMEBODY CALLED IT IN', 'MEDIC ONE IS ON THE WAY · GET THEM A COLD ONE FIRST AND IT\'S ON YOU', 2200);
      }
    }
  }
  // the litterbug: drops a bag of trash and runs. Soak them before they get away.
  wld.litter = null; let litterAt = performance.now() + 90000;
  const bagM = new THREE.MeshStandardMaterial({ color: '#1a1a1e', roughness: 0.4 });
  function startLitter(force = false) {
    const a = wld.actorPos();
    const pool = wld.traffic.peds.filter((q) => q.rig.root.visible && q.wet <= 0 && q.hop <= 0 && q.kind !== 'skater' && Math.hypot(q.x - a.x, q.z - a.z) > (force ? 6 : 25) && Math.hypot(q.x - a.x, q.z - a.z) < 80);
    if (!pool.length) return false;
    const ped = pool.sort((p1, p2) => Math.hypot(p1.x - a.x, p1.z - a.z) - Math.hypot(p2.x - a.x, p2.z - a.z))[0];
    const bag = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), bagM); bag.scale.y = 0.8; bag.position.set(ped.x, 0.26, ped.z); wld.scene.add(bag);
    wld.litter = { ped, bag, until: performance.now() + 45000 };
    ped.dir = (Math.hypot(ped.x + Math.sin(ped.yaw) - a.x, ped.z + Math.cos(ped.yaw) - a.z) < Math.hypot(ped.x - a.x, ped.z - a.z) ? -ped.dir : ped.dir) as 1 | -1;
    wld.say('', 'NOBODY SAW THAT.', () => new THREE.Vector3(ped.x, 2.4, ped.z), 2000);
    wld.toast('LITTERBUG!', 'SOMEBODY JUST TRASHED THE BLOCK. SOAK THEM BEFORE THEY GET AWAY (GREEN ! ON THE MAP)', 3200);
    return true;
  }
  function endLitter() { if (!wld.litter) return; const b = wld.litter.bag; window.setTimeout(() => wld.scene.remove(b), 2500); wld.litter = null; litterAt = performance.now() + 120000 + Math.random() * 60000; }
  function caughtLitterbug() {
    if (!wld.litter) return;
    const p = wld.litter.ped; p.flee = 0; p.wet = 2.2;
    wld.say('', 'OK, OK! I\'LL PICK IT UP!', () => new THREE.Vector3(p.x, 2.4, p.z), 2200);
    wld.save.cash += 50; wld.save.earned += 50; wld.save.litter++; writeSave(wld.save);
    wld.toast('NEIGHBORHOOD HERO', 'LITTERBUG CAUGHT. KEEP ORANGE MOUND CLEAN · +$50', 2600); Sound.sfx('ding', 0.7); Sound.sfx('splash', 0.5);
    wld.respectPop();
    endLitter();
  }
  let incident: Incident | null = null, incidentAt = performance.now() + 50000;
  const ARGUE: [0 | 1, string][] = [[1, 'YOU STOPPED SHORT!'], [0, 'YOU WAS ON MY BUMPER!'], [1, 'IT WAS A TAP. A KISS!'], [0, 'MY GRANDMAMA\'S CAR, THOUGH!'], [1, '...WE GOOD?'], [0, 'WE GOOD. DRIVE SAFE.']];
  function startIncident(force = false) {
    const a0 = wld.actorPos();
    for (const a of wld.traffic.cars) {
      if (a.aether || a.hold > 0 || a.pull > 0) continue;
      const d = Math.hypot(a.x - a0.x, a.z - a0.z);
      if (d < (force ? 10 : 30) || d > 110) continue;
      let b = wld.traffic.cars.find((o) => o !== a && !o.aether && o.road === a.road && o.dir === a.dir && (!wld.realTraffic || wld.realTraffic.sameLane(a, o)) && (a.t - o.t) * a.dir > 3 && (a.t - o.t) * a.dir < 16);
      if (!b) {
        // nobody right behind: bring a car in from out of sight to be the one that tapped it
        const t2 = a.t - a.dir * 7.5;
        if (!wld.realTraffic && (t2 < a.road.a + 6 || t2 > a.road.b - 6)) continue;
        b = wld.traffic.cars.find((o) => o !== a && !o.aether && o.hold <= 0 && Math.hypot(o.x - a0.x, o.z - a0.z) > 90);
        if (!b) continue;
        if (wld.realTraffic) { if (!wld.realTraffic.placeBehind(b, a, 7.5)) continue; }
        else {
        b.road = a.road; b.dir = a.dir; b.t = t2; b.lane = a.lane; b.speed = 0;
        const q = a.road.axis === 'x' ? { x: t2, z: a.z } : { x: a.x, z: t2 };
        b.x = q.x; b.z = q.z; b.yaw = a.yaw;
        }
      }
      a.hold = b.hold = 11; b.bump = 0.5; a.bump = 0.5;
      const mk = (c: Car, s: number) => {
        const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
        const r = makePerson(Math.floor(Math.random() * 9999));
        r.root.position.set(c.x + fz * 1.7 * s + fx * (s > 0 ? 0 : 0), 0, c.z - fx * 1.7 * s); wld.scene.add(r.root);
        return r;
      };
      const ra = mk(a, -1), rb = mk(b, -1);
      // stand between the cars, facing each other
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), sx = -fz * 2, sz = fx * 2;
      ra.root.position.set(mx + sx + fx * 0.7, 0, mz + sz + fz * 0.7); rb.root.position.set(mx + sx - fx * 0.7, 0, mz + sz - fz * 0.7);
      ra.root.rotation.y = Math.atan2(-fx, -fz); rb.root.rotation.y = Math.atan2(fx, fz);
      incident = { a, b, ra, rb, t: 0, i: 0 };
      Sound.sfx('tonk', 0.5, 0.7);
      return true;
    }
    return false;
  }

  // dollar bills on the sidewalk: walk (or drive) over them to grab them; they blow away after half a minute
  // a folded bundle of bills with a paper band: thick and bright enough to read on any pavement
  const billM = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d')!;
    g.fillStyle = '#6cc46a'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#2f7a34'; g.lineWidth = 4; g.strokeRect(6, 6, 116, 52);
    g.fillStyle = '#2f7a34'; g.beginPath(); g.ellipse(64, 32, 13, 17, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f2ead2'; g.fillRect(52, 0, 24, 64); // the band
    g.fillStyle = '#2f7a34'; g.font = 'bold 18px Arial'; g.textAlign = 'center'; g.fillText('$', 64, 39);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, emissive: '#2a6a2a', emissiveIntensity: 0.35 });
  })();
  const billG = new THREE.BoxGeometry(0.5, 0.07, 0.25);
  const BILL_REST = 0.19; // rests on top of the sidewalk (0.14 high on the real map) instead of sinking into it
  const bills: { obj: THREE.Mesh; glow: THREE.Sprite; x: number; z: number; amt: number; until: number; vy: number; y: number }[] = []; wld.bills = bills;
  // a soft green halo around dropped money, so you can spot it on the pavement
  const cashGlowM = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(64, 64, 8, 64, 64, 62);
    gr.addColorStop(0, 'rgba(120,255,120,0.04)'); gr.addColorStop(0.55, 'rgba(110,255,110,0.12)'); gr.addColorStop(0.74, 'rgba(140,255,140,0.32)'); gr.addColorStop(0.88, 'rgba(90,230,90,0.10)'); gr.addColorStop(1, 'rgba(60,200,60,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
  })();
  function dropCash(x: number, z: number, amt: number) {
    const n = Math.min(4, Math.max(1, Math.round(amt / 2)));
    for (let i = 0; i < n; i++) {
      const obj = new THREE.Mesh(billG, billM); obj.castShadow = true;
      const bx = x + (Math.random() - 0.5) * 1.6, bz = z + (Math.random() - 0.5) * 1.6;
      obj.position.set(bx, 1.2, bz); obj.rotation.y = Math.random() * 6; wld.scene.add(obj);
      const glow = new THREE.Sprite(cashGlowM); glow.scale.setScalar(0.9); glow.position.set(bx, 1.2, bz); glow.renderOrder = 2; wld.scene.add(glow);
      bills.push({ obj, glow, x: bx, z: bz, amt: i === 0 ? amt - (n - 1) : 1, until: performance.now() + 30000, vy: 1.5, y: 1.2 });
    }
    Sound.sfx('pickup', 0.3, 1.4);
  }
  function billStep(dt: number, now: number, a: { x: number; z: number }) {
    for (let i = bills.length - 1; i >= 0; i--) {
      const b = bills[i];
      if (b.y > BILL_REST) { b.vy -= 6 * dt; b.y = Math.max(BILL_REST, b.y + b.vy * dt); b.obj.rotation.x = Math.sin(now / 120 + i) * 0.6; }
      else { b.obj.rotation.x = 0; b.obj.rotation.y += dt * 1.2; } // lands and slowly turns, like a pickup
      b.obj.position.y = b.y + (b.y <= BILL_REST ? 0.05 + Math.abs(Math.sin(now / 400 + i)) * 0.08 : 0);
      b.glow.position.y = b.obj.position.y + 0.05; b.glow.scale.setScalar(0.75 + Math.sin(now / 260 + i) * 0.05);
      b.glow.material.opacity = b.until - now < 5000 ? 0.5 + 0.5 * Math.sin(now / 90) : 1; // blinks before it blows away
      const got = Math.hypot(b.x - a.x, b.z - a.z) < (wld.mode === 'car' ? 3 : 1.5);
      if (got || now > b.until) {
        b.obj.removeFromParent(); b.glow.removeFromParent(); bills.splice(i, 1);
        if (got) {
          wld.save.cash += b.amt; wld.save.earned += b.amt; wld.save.tips += b.amt;
          if (b.amt > 1 || !bills.length) wld.toast(`+$${b.amt}`, 'A TIP FOR THE COOL-OFF', 900);
          Sound.sfx('ding', 0.3, 1.5);
        }
      }
    }
  }
  let castSaid = 0, castTick = 0;
  function streetStep(dt: number, now: number) {
    const a = wld.actorPos();
    billStep(dt, now, a);
    wld.services.update(dt, a.x, a.z, [...wld.traffic.cars, ...wld.vehicles.filter((v) => v !== wld.cur || wld.mode !== 'car')].map((o) => ({ x: o.x, z: o.z })), now, wld.heat.level > 0 || wld.run.on || wld.jam.on);
    // the district cast: someone in the guide says a word when Mane walks right up (one at a time), and every few
    // seconds one far-off walker is recast for where Mane is standing now and the hour
    if (wld.CAST_ON) {
      if (wld.mode === 'foot' && now > castSaid) for (const p of wld.traffic.peds) {
        const id = p.rig.root.userData.cast as string | undefined;
        if (!id || !p.rig.root.visible || p.down > 0 || p.wet > 0 || p.hop > 0 || now < (p.rig.root.userData.said ?? 0) || Math.hypot(p.x - a.x, p.z - a.z) > 3.2) continue;
        const c = CAST_BY_ID.get(id)!; p.rig.root.userData.said = now + 45000; castSaid = now + 5000;
        wld.say(c.name.toUpperCase(), castLine(c, Math.random), () => wld.headPos(p.rig.root, 2.3), 2600);
        break;
      }
      for (const p of wld.recastQ) { if (!wld.recast(p)) break; wld.recastQ.delete(p); }
      if (now > castTick) {
        castTick = now + 3000;
        const far = wld.traffic.peds.filter((p) => Math.hypot(p.x - a.x, p.z - a.z) > 55);
        if (far.length) wld.recastQ.add(far[Math.floor(Math.random() * far.length)]);
      }
    }
    // say hi when you pass
    for (const k of wld.locals) {
      const p = k.rig.root.getWorldPosition(new THREE.Vector3());
      if (now > k.said && Math.hypot(p.x - a.x, p.z - a.z) < 5.5 && wld.mode !== 'car') { k.said = now + 30000; wld.say(k.who, k.hi[Math.floor(Math.random() * k.hi.length)], () => wld.headPos(k.rig.root, 2.3), 2200); }
    }
    if (wld.engine.sirenOn && wld.cur !== wld.engine) { wld.engine.sirenOn = false; flash(wld.engine.lights!, false, now); }
    // the litterbug runs until you soak them or they get far enough away
    if (!wld.litter && now > litterAt && !wld.heat.level && !wld.run.on && !wld.jam.on) { if (!startLitter()) litterAt = now + 20000; }
    if (wld.litter) {
      const p = wld.litter.ped; p.rig.root.visible = true;
      if (p.wet <= 0) { p.flee = 2; p.speed = 1.6; }
      if (now > wld.litter.until || Math.hypot(p.x - a.x, p.z - a.z) > 150) { wld.toast('THE LITTERBUG GOT AWAY', 'NEXT TIME, MANE', 1600); endLitter(); }
    }
    // the fender bender plays out, then everybody drives on
    if (!incident && now > incidentAt) { incidentAt = now + 60000 + Math.random() * 60000; startIncident(); }
    if (incident) {
      const inc = incident; inc.t += dt;
      const step = Math.floor((inc.t - 0.8) / 1.6);
      if (step >= 0 && step < ARGUE.length && step >= inc.i) {
        inc.i = step + 1;
        const [who, line] = ARGUE[step], r = who ? inc.rb : inc.ra;
        if (Math.hypot(r.root.position.x - a.x, r.root.position.z - a.z) < 60) wld.say('DRIVER', line, () => wld.headPos(r.root, 2.3), 1500);
      }
      for (const r of [inc.ra, inc.rb]) { r.armL.rotation.x = -0.6 + Math.sin(inc.t * 7) * 0.5; r.armR.rotation.x = -0.6 - Math.sin(inc.t * 6) * 0.5; }
      inc.a.hold = inc.b.hold = Math.max(inc.a.hold, 0.5);
      if (inc.t > 0.8 + ARGUE.length * 1.6 + 0.6) { wld.scene.remove(inc.ra.root); wld.scene.remove(inc.rb.root); inc.a.hold = inc.b.hold = 0; incident = null; }
    }
  }

  // ---------- your own notes on the map: pick the flag, tap a spot, write a few words
  wld.pinMode = false; let noteAt: { x: number; z: number; i: number } | null = null;
  const NOTE_CHIPS = ['GOLD CAN?', 'JUMP', 'COME BACK', 'GOOD FOOD', 'SECRET', 'PARK HERE'];
  $('noteChips').innerHTML = NOTE_CHIPS.map((c) => `<button data-chip="${c}">${c}</button>`).join('');
  $('noteChips').addEventListener('click', (e) => { const c = (e.target as HTMLElement).dataset.chip; if (c) (($('noteText') as HTMLInputElement).value = c); });
  const closeNote = () => { $('noteBox').style.display = 'none'; noteAt = null; ($('noteText') as HTMLInputElement).blur(); };
  function openNote(x: number, z: number, i: number) {
    noteAt = { x, z, i };
    $('noteHead').textContent = i >= 0 ? 'YOUR NOTE' : 'PIN A NOTE HERE';
    ($('noteText') as HTMLInputElement).value = i >= 0 ? wld.save.notes[i].text : '';
    $('noteDel').style.display = i >= 0 ? '' : 'none';
    $('noteSave').textContent = i >= 0 ? 'SAVE' : 'PIN IT';
    $('noteBox').style.display = 'flex';
    if (!Input.touch) ($('noteText') as HTMLInputElement).focus();
  }
  $('zPin').addEventListener('click', () => { wld.pinMode = !wld.pinMode; $('zPin').classList.toggle('on', wld.pinMode); wld.refreshMap(); });
  $('noteSave').addEventListener('click', () => {
    if (!noteAt) return;
    const text = (($('noteText') as HTMLInputElement).value || 'NOTE').toUpperCase().slice(0, 20);
    if (noteAt.i >= 0) wld.save.notes[noteAt.i].text = text;
    else wld.save.notes.push({ x: Math.round(noteAt.x), z: Math.round(noteAt.z), text });
    if (wld.save.notes.length > 30) wld.save.notes.shift();
    writeSave(wld.save); closeNote(); wld.pinMode = false; $('zPin').classList.remove('on'); Sound.sfx('blip', 0.4); wld.refreshMap();
  });
  $('noteDel').addEventListener('click', () => { if (noteAt && noteAt.i >= 0) { wld.save.notes.splice(noteAt.i, 1); writeSave(wld.save); } closeNote(); Sound.sfx('whiff', 0.3); wld.refreshMap(); });
  $('noteCancel').addEventListener('click', closeNote);
  ($('noteText') as HTMLInputElement).addEventListener('keydown', (e) => { if (e.key === 'Enter') $('noteSave').click(); if (e.key === 'Escape') closeNote(); });
  // cars you left in your garages come back where you left them
  for (const h of wld.homes) {
    const g = wld.save.garage[h.id];
    if (!g || !wld.save.owned.includes(h.id)) continue;
    const kind = (['sedan', 'coupe', 'aether', 'van', 'boxy', 'suv', 'pickup'] as const).includes(g.kind as never) ? g.kind as CarStyle['kind'] : 'sedan';
    const gs = g.id ? ROSTER.find((r) => r.id === g.id && r.built && r.make) : undefined;
    const v = wld.addVeh(gs ? makeVehicle({ ...styleOf(gs), body: g.body }) : optimizeCar(makeCar({ body: g.body, kind })), h.bay.x, h.bay.z, wld.bayYaw(h.bay), 'YOURS');
    if (g.mods) { v.mods = { ...g.mods }; wld.modCar(v, v.mods); } // the custom shop's work comes back with it
    if (g.dmg && v.paint) { v.dmg = Math.min(99, g.dmg); v.paint.color.copy(v.paintBase).lerp(new THREE.Color('#5a5650'), v.dmg / 260); }
    h.stored = v;
  }
  const homeAt = () => wld.homes.find((h) => wld.mode === 'foot' && Math.hypot(wld.P.x - h.door.x, wld.P.z - h.door.z) < 2); wld.homeAt = homeAt;
  function homeStep() {
    for (const h of wld.homes) {
      if (!wld.save.owned.includes(h.id)) continue;
      // which car is parked in the bay (not one you're sitting in)
      const by = wld.bayYaw(h.bay), bfx = Math.sin(by), bfz = Math.cos(by);
      const inBay = wld.vehicles.find((v) => !v.home && !(wld.mode === 'car' && v === wld.cur) && Math.abs(v.v) < 0.5 && Math.abs((v.x - h.bay.x) * bfx + (v.z - h.bay.z) * bfz) < 3.4 && Math.abs((v.x - h.bay.x) * bfz - (v.z - h.bay.z) * bfx) < 1.8) ?? null;
      if (inBay !== h.stored) {
        h.stored = inBay;
        wld.save.garage[h.id] = inBay ? { kind: inBay.model.style.kind, body: inBay.model.style.body, dmg: Math.round(inBay.dmg), id: inBay.model.style.id, ...(modCount(inBay.mods) ? { mods: inBay.mods } : {}) } : null;
        writeSave(wld.save);
        if (inBay) { inBay.taken = 0; inBay.name = 'YOURS'; wld.toast('STORED IN THE GARAGE', `IT'LL BE HERE NEXT TIME · ${h.name}`, 1800); Sound.sfx('clang', 0.4, 0.7); }
      }
    }
  }
  function useHome(h: (typeof wld.homes)[number]) {
    if (!wld.save.owned.includes(h.id)) {
      if (wld.save.cash < h.price) { wld.toast(`$${h.price} TO MOVE IN`, 'RUN RIBS, WIN SKATE JAMS, SAVE UP', 2000); Sound.sfx('whiff', 0.4); return; }
      wld.save.cash -= h.price; wld.save.owned.push(h.id); writeSave(wld.save);
      h.bayObj.visible = true; wld.tagHome(h); wld.homeRewards();
      h.ring.children.forEach((c) => ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set('#3ae07a'));
      wld.toast(`WELCOME HOME: ${h.name}`, 'REST HERE TO SAVE. PARK A CAR IN THE GARAGE BAY TO KEEP IT.', 3000); Sound.sfx('ding', 0.7);
      return;
    }
    if (wld.heat.level) { wld.toast('NOT WITH THE PATROL OUTSIDE', 'LOSE THE HEAT FIRST', 1800); return; }
    // rest: six hours pass, you're topped off, and the game saves here
    wld.paused = true;
    const fade = $('fade'); fade.textContent = '6 HOURS LATER...'; fade.style.opacity = '1';
    setTimeout(() => {
      wld.gameMin = (wld.gameMin + 360) % 1440; wld.hyd = 100; wld.save.home = h.id; wld.save.clock = wld.gameMin; writeSave(wld.save);
      fade.style.opacity = '0'; wld.paused = false; Input.clearPressed();
      const hh = Math.floor(wld.gameMin / 60);
      wld.toast('SAVED', `RESTED AT ${h.name} · ${hh < 12 ? 'GOOD MORNING' : hh < 18 ? 'GOOD AFTERNOON' : 'GOOD EVENING'}, MANE`, 2200);
    }, 1300);
  }
  // every game starts Downtown on Beale, right by Uncle T at the pit (Jack's call); resting at a home still keeps the clock
  { const h = wld.homes.find((k) => k.id === wld.save.home && wld.save.owned.includes(k.id)); if (h && wld.save.clock >= 0) wld.gameMin = wld.save.clock; }
  // autosave: progress is written as it happens; this also keeps the clock and the time played
  let autoT = 0;
  function autosave(dt: number) {
    wld.save.played += dt; autoT += dt;
    if (autoT > 30) { autoT = 0; writeSave(wld.save); }
  }
  window.addEventListener('pagehide', () => writeSave(wld.save));

  // ---------- stats (pause menu)
  function statsHtml() {
    const t = Math.floor(wld.save.played), hh = Math.floor(t / 3600), mm = Math.floor((t % 3600) / 60);
    const e = wld.explore, js = e?.jumpStats, money = e?.ex.money ?? {};
    const groups: [string, [string, string][]][] = [
      ['EXPLORATION', [['VINYL RECORDS', `${e?.vinylCount ?? 0}/${VINYL.length}`], ['SPLASHGATES', `${e?.gateCount ?? 0}/${GATE_SITES.length}`], ['RIDES LIST', `${wld.save.driven.filter((d) => COLLECTIBLE.some((c) => c.id === d)).length}/${COLLECTIBLE.length}`],
        ['PLACES OWNED', `${wld.homes.filter((h) => wld.save.owned.includes(h.id)).length}/${wld.homes.length}`], ['GEAR STASHES', `${wld.save.stash?.length ?? 0}/${wld.stashes.length}`], ['WEAPONS', `${wld.carried.length}/${BLASTERS.length}`], ['WALKED', `${(wld.save.walked / 1609).toFixed(1)} MI`], ['DROVE', `${(wld.save.drove / 1609).toFixed(1)} MI`]]],
      ['CHALLENGES', [['MAYHEM', `${e?.mayhemCount ?? 0}/20 (${e?.mayhemLive ?? 0} PLAYABLE NOW)`], ['MAYHEM TRIES / FAILS', `${Object.values(e?.mayhemStats.tries ?? {}).reduce((a, n) => a + n, 0)} / ${e?.mayhemStats.fails ?? 0}`],
        ...((wld.REAL ? [['UNIQUE STUNT JUMPS', `${e?.jumpCount ?? 0}/${RAMPS.length}`], ['STUNT TRIES / MISSES', `${js?.tries ?? 0} / ${js?.fails ?? 0}`], ['STUNT BESTS', `${js?.bestDist ?? 0} M · ${js?.bestHeight ?? 0} M UP · ${js?.bestAir ?? 0} S`]] : [['STUNT SPOTS', `${wld.save.stunts.length}/${RAMPS.length}`]]) as [string, string][]),
        ['RIB RUNS', String(wld.save.runs)], ['BEST RIB RUN', `$${wld.save.bestRun}`], ['BEST SKATE JAM', wld.save.bestJam.toLocaleString()], ['BEST COMBO', wld.save.bestCombo.toLocaleString()],
        ['JUMPS', String(wld.save.jumps)], ['LONGEST JUMP', `${wld.save.bestJump} M`], ['MOST AIR', `${wld.save.bestAir} S`]]],
      ['EDUCATION', [['AQUIFER CARDS', `${e?.cardCount ?? 0}/50`], ['KNOWLEDGE', `${Math.round(((e?.cardCount ?? 0) / 50) * 100)}%`], ['HISTORICAL MARKERS', `${e?.markerCount ?? 0}/${e?.markers.length ?? 0}`], ...(MURALS_ON ? [['MURALS SEEN', `${e?.muralCount ?? 0}/${e?.murals.length ?? 0}`] as [string, string]] : [])]],
      ['ECONOMY', [['CASH ON HAND', `$${wld.save.cash}`], ['CASH EARNED', `$${wld.save.earned}`], ['TIPS PICKED UP', `$${wld.save.tips}`], ['STUNT MONEY', `$${(money.jumps ?? 0).toLocaleString()}`], ['MAYHEM MONEY', `$${(money.mayhem ?? 0).toLocaleString()}`]]],
      ['JOBS', [['PARAMEDIC', `LEVEL ${wld.save.jobs?.medic ?? 0}/10`], ['FIREFIGHTER', `LEVEL ${wld.save.jobs?.fire ?? 0}/10`], ['VIGILANTE', `LEVEL ${wld.save.jobs?.vigil ?? 0}/10`], ['MEMPHYS WATER RUNS', String(wld.save.jobs?.runs ?? 0)], ['STREET RACES WON', `${wld.save.jobs?.wins.length ?? 0}/4`], ['TAXI FARES', String(wld.save.fares ?? 0)]]],
      ['GENERAL', [['TIME IN THE CITY', `${hh}H ${String(mm).padStart(2, '0')}M`], ['PEOPLE COOLED OFF', String(wld.save.soaked)], ['RIDES BORROWED', String(wld.save.rides)], ['NEIGHBORS HELPED', String(wld.save.helped)], ['LITTERBUGS CAUGHT', String(wld.save.litter)],
        ['HIGHEST HEAT', String(wld.save.maxHeat)], ['TIMES WRITTEN UP', String(wld.save.writeups)], ['CAR WASHES', String(wld.save.washes)], ['CLOTHES OWNED', `${ITEMS.filter((i) => i.price && wld.save.closet?.includes(i.id)).length}/${ITEMS.filter((i) => i.price).length}`]]],
    ];
    const roam = e ? `<p class="sRoam">FREE ROAM COMPLETION <b>${e.freeRoam}%</b><small>${e.roamParts().map(([k, n, of]) => `${k} ${n}/${of}`).join(' · ')}</small></p>` : '';
    return roam + groups.map(([g, rows]) => `<h4>${g}</h4>${rows.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}`).join('');
  }
  $('mStats').addEventListener('click', () => {
    const on = $('statsBox').style.display !== 'grid';
    $('statsBox').style.display = on ? 'grid' : 'none'; $('mapBox').style.display = on ? 'none' : 'block'; $('exBox').style.display = 'none';
    $('mStats').textContent = on ? 'MAP' : 'STATS';
    if (on) $('statsBox').innerHTML = statsHtml(); else { wld.bigmap.fit(); wld.refreshMap(); }
  });

  // the AQUIFER CARD ALBUM (pause menu)
  $('mCards').addEventListener('click', () => { if (wld.explore) wld.explore.openAlbum(); else wld.toast('CARDS', 'THE CARD ALBUM IS ON THE REAL MAP', 1600); });
  $('mJournal').addEventListener('click', () => { if (wld.explore) wld.explore.openJournal(); else wld.toast('JOURNAL', 'THE HISTORY JOURNAL IS ON THE REAL MAP', 1600); });
  if (!MURALS_ON) $('mMurals').style.display = 'none'; // shelved until the real photos are in (murals.ts)
  $('mMurals').addEventListener('click', () => { if (wld.explore) wld.explore.openMurals(); else wld.toast('MURAL MAP', 'THE MURALS ARE ON THE REAL MAP', 1600); });
}
