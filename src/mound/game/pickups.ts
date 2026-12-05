// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import * as THREE from 'three';
import { Sound } from '../sound';
import { type Ped } from '../traffic';
import { makeBeam, makeTag, type Rig } from '../models';
import { AMMO, BLASTERS, CARRY, Water, makeAmmoCan, makeBlaster, type AmmoType } from '../blasters';
import { reach, setFist } from '../hands';
import { heightAt } from '../skate';
import { flash } from '../city';
import { PARTNERS, roadSpot, sideToward } from '../places';
declare const __BUILD__: string;
import { type World, $, writeSave, type Pick, type Jack } from './ctx';

export function installPickups(wld: World) {
  wld.updatePicks = updatePicks; wld.buyWater = buyWater; wld.giveCold = giveCold; wld.sipStep = sipStep;
  // ---------- pickups: MEMPHYS Water cans (ammo), blasters out in the city, freeze cups (ice), MEMPHYS machines (buy)
  type Pick = { kind: 'ammo' | 'blaster' | 'ice' | 'stand' | 'mane' | 'fit'; t?: AmmoType; b?: number; free?: boolean; shop?: string; amt?: number; name?: string; x: number; z: number; obj: THREE.Object3D; back: number };
  const picks: Pick[] = []; wld.picks = picks;
  const STAND_COST = 3; wld.STAND_COST = STAND_COST; // a MEMPHYS machine power-up (Jack, 1 Dec 2026)
  const addPick = (k: Omit<Pick, 'obj' | 'back'>, obj: THREE.Object3D, nudge = true) => {
    const p = { x: k.x, z: k.z }; if (nudge) wld.C.resolve(p, 0.7);
    obj.position.set(p.x, heightAt(p.x, p.z), p.z); wld.scene.add(obj);
    picks.push({ ...k, x: p.x, z: p.z, obj, back: 0 });
  }; wld.addPick = addPick;
  const TYPES: AmmoType[] = ['still', 'case', 'iced'];
  wld.world.hydrants.forEach((h, i) => { if (i % 2 === 0) { const t = TYPES[(i / 2) % 3]; addPick({ kind: 'ammo', t, x: h.x, z: h.z + 1.7 }, makeAmmoCan(t, wld.A.label)); } });
  addPick({ kind: 'ammo', t: 'still', x: 362, z: 151 }, makeAmmoCan('still', wld.A.label));
  addPick({ kind: 'ammo', t: 'case', x: 341, z: 151 }, makeAmmoCan('case', wld.A.label));
  // the blasters you don't start with wait at landmarks
  const BLASTER_SPOTS: [number, number, number][] = wld.realTraffic
    // on the real map they wait at the hero spots and landmarks, on the sidewalk
    ? ([[0, -4975, -1150], [1, -5270, -1236], [2, -4881, -1461], [3, 900, -731], [4, 811, 1144], [5, 1375, 2372], [6, -774, 747], [7, -4815, -1650], [8, -1304, -2440], [9, 2462, -65], [10, -100, -600], [11, -5000, -1500]] as [number, number, number][]).map(([b, x, z]) => { const p = wld.realTraffic!.sidewalkAt(x, z); return [b, p.x, p.z] as [number, number, number]; })
    : [[1, 281, 44], [2, -397, 44], [3, -322, -250], [4, -20, 140], [5, -300, -306], [0, 346, 151], [6, 300, 60], [7, -380, 60], [8, -300, -230], [9, 0, 120], [10, 330, 140], [11, -280, -290]];
  for (const [b, x, z] of BLASTER_SPOTS) {
    const g = new THREE.Group();
    const m = makeBlaster(BLASTERS[b].kind); m.scale.setScalar(2.4); m.position.y = 1.2; g.add(m);
    const beam = makeBeam('#5ce1ff'); beam.scale.set(0.35, 0.12, 0.35); g.add(beam);
    addPick({ kind: 'blaster', b, x, z }, g);
  }
  for (const [x, z] of [[372, 151], [-318, -246], [-392.5, 20], [0, 140], [60, 8]] as const) {
    const g = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.15, 0.36, 14), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 })); cup.position.y = 0.95; g.add(cup);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.07, 14), new THREE.MeshStandardMaterial({ color: '#e8283c', emissive: '#ff4a5c', emissiveIntensity: 0.35, roughness: 0.25 })); top.position.y = 1.15; g.add(top); // freeze cup: frozen red top
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 4, 20), new THREE.MeshBasicMaterial({ color: '#dff4ff' })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; g.add(ring);
    addPick({ kind: 'ice', x, z }, g);
  }
  // MEMPHYS machines: pay to fill every tank and top off your hydration. On the real map they stand outside the
  // MEMPHYS Water retail partners (places.ts), back to the shop, facing the street, with the shop's name over them
  const STANDS: [number, number, number, string?][] = wld.REAL && wld.realData
    ? PARTNERS.flatMap((d) => {
      const s = roadSpot(wld.realData!, d.road, d.at[0], d.at[1]); if (!s) return [];
      const n = sideToward(s, d.toward[0], d.toward[1]), out = s.w / 2 + 1.85;
      return [[s.x + n.nx * out, s.z + n.nz * out, Math.atan2(-n.nx, -n.nz), d.shop] as [number, number, number, string]];
    })
    : [[352, 150.2, Math.PI], [-344, -268.5, Math.PI], [41.5, 52, -Math.PI / 2], [-391.6, 70, Math.PI / 2]];
  // the MEMPHYS fridge-cooler sticker (Jack's art, 1 Dec 2026) on both sides of every machine
  const stickerTex = new THREE.TextureLoader().load(`assets/mound/memphys_cooler_sticker.jpg?v=${__BUILD__}`);
  stickerTex.colorSpace = THREE.SRGBColorSpace; stickerTex.anisotropy = 4;
  const stickerM = new THREE.MeshStandardMaterial({ map: stickerTex, emissive: '#ffffff', emissiveMap: stickerTex, emissiveIntensity: 0.2, roughness: 0.35 });
  // the front: ROYAL BY NATURE / GRAB COLD MEMPHYS HERE with the bill, coin and selection column (Jack's art, 5 Dec 2026;
  // 512x1024 jpg, mipmapped; the face is 473:952 so the box front is 1.04 x 2.1 and nothing stretches)
  const vendTex = new THREE.TextureLoader().load(`assets/mound/memphys_vending_front.jpg?v=${__BUILD__}`);
  vendTex.colorSpace = THREE.SRGBColorSpace; vendTex.anisotropy = 4;
  const vendFrontM = new THREE.MeshStandardMaterial({ map: vendTex, emissive: '#ffffff', emissiveMap: vendTex, emissiveIntensity: 0.25, roughness: 0.3 }); wld.vendFrontM = vendFrontM;
  const vendBlackM = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.55, metalness: 0.2 }); wld.vendBlackM = vendBlackM;
  for (const [x, z, yaw, shop] of STANDS) {
    const g = new THREE.Group();
    // shaped to Jack's art: the front is as wide as his vending-machine face (473:952), the sides as deep as his
    // fridge-cooler sticker (2:3) so it fits each side panel whole; the back is plain black
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.04, 2.1, 1.4), [stickerM, stickerM, vendBlackM, vendBlackM, vendFrontM, vendBlackM]);
    body.position.y = 1.05; body.castShadow = true; g.add(body); g.rotation.y = yaw;
    // solid where it's drawn: 1.04 wide, 1.4 deep, turned with the machine
    { const c = Math.cos(yaw), sn = Math.sin(yaw), hw = 0.54, hd = 0.72; wld.C.addPoly([[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].flatMap(([a, b]) => [x + a * c + b * sn, z - a * sn + b * c]), 2.1); }
    addPick({ kind: 'stand', x, z, shop }, g, false);
    if (shop) {
      const t1 = makeTag('MEMPHYS POWER UP', '#9fe0ff'); t1.position.set(x, 3.35, z); wld.scene.add(t1);
      const t2 = makeTag(shop, '#f5c542'); t2.position.set(x, 2.8, z); wld.scene.add(t2);
    }
  }
  function updatePicks(dt: number, now: number) {
    const a = wld.actorPos();
    for (const k of picks) {
      const vis = k.back <= now; k.obj.visible = vis;
      if (!vis || k.kind === 'stand') continue;
      k.obj.rotation.y += dt * 1.8;
      const d = Math.hypot(a.x - k.x, a.z - k.z);
      if (d > (wld.mode === 'car' ? 2.8 : 1.5) || (k.kind === 'blaster' && wld.mode === 'car')) continue;
      if (k.kind === 'ammo') {
        const t = k.t!;
        const fed = wld.carried.filter((i) => BLASTERS[i].ammo === t);
        for (const i of fed) wld.ammo[i] = Math.min(BLASTERS[i].max, wld.ammo[i] + Math.ceil(BLASTERS[i].max * 0.5));
        wld.hyd = Math.min(100, wld.hyd + 10);
        wld.toast(AMMO[t].name, fed.length ? `+WATER FOR ${fed.map((i) => BLASTERS[i].name).join(', ')}` : `NOTHING YOU CARRY TAKES ${AMMO[t].water}. +10 HYDRATION`, 1600);
        Sound.sfx('sip', 0.5); k.back = now + 45000; wld.showWeapon();
      } else if (k.kind === 'mane') {
        wld.maneMode = 10; wld.hyd = 100; wld.toast('MANE MODE', 'A GOLD CAN FROM THE STASH AT HOME: FULL HYDRATION AND 10 SECONDS OF EXTRA SPEED', 1600); Sound.sfx('maneMode', 0.5); k.back = now + 90000;
      } else if (k.kind === 'fit') {
        if (wld.mode === 'car') continue;
        wld.wearFit(); k.back = now + 120000;
      } else if (k.kind === 'ice') {
        wld.ice = Math.max(wld.ice, k.amt ?? 100); wld.toast(k.name ?? 'FREEZE CUP!', `ICE SHIELD${(k.amt ?? 100) < 100 ? ` +${k.amt}` : ''}: CRASHES AND BAILS COST LESS`, 1600); Sound.sfx('hydrate', 0.5); k.back = now + 60000;
      } else if (k.kind === 'blaster') {
        const b = k.b!;
        if (wld.carried.includes(b)) { wld.ammo[b] = BLASTERS[b].max; wld.toast(BLASTERS[b].name, 'TANK TOPPED OFF', 1200); }
        else if (wld.carried.length < CARRY) { wld.carried.push(b); wld.ammo[b] = BLASTERS[b].max; wld.toast(`GOT THE ${BLASTERS[b].name}`, `${BLASTERS[b].role} · ${BLASTERS[b].tip} · ${wld.carried.length} OF ${BLASTERS.length} FOUND`, 2600); }
        else {
          const out = wld.carried.includes(wld.wpn) ? wld.wpn : wld.carried[0];
          wld.carried[wld.carried.indexOf(out)] = b; wld.ammo[b] = BLASTERS[b].max;
          wld.toast(`SWAPPED ${BLASTERS[out].name} FOR ${BLASTERS[b].name}`, `YOU CAN CARRY ${CARRY}. THE ${BLASTERS[out].name} IS BACK WHERE YOU FOUND IT.`, 2600);
        }
        wld.save.carried = wld.carried; writeSave(wld.save);
        Sound.sfx('pickup', 0.6); k.back = now + 15000;
        if (wld.mode === 'foot') wld.equip(b, false);
      }
    }
  }
  function buyWater(free = false, shop?: string) {
    if (free) { drink(() => { for (const i of wld.carried) wld.ammo[i] = BLASTERS[i].max; wld.hyd = 100; wld.showWeapon(); wld.toast('MEMPHYS WATER, ON THE HOUSE', 'YOUR OWN MACHINE. EVERY TANK FULL. HYDRATION FULL.', 1800); }); return; }
    if (wld.save.cash < STAND_COST) { wld.toast(`NEED $${STAND_COST}`, 'RUN RIBS FOR UNCLE T OR WIN A SKATE JAM FOR CASH', 2000); Sound.sfx('whiff', 0.4); return; }
    wld.save.cash -= STAND_COST; writeSave(wld.save);
    drink(() => {
      for (const i of wld.carried) wld.ammo[i] = BLASTERS[i].max;
      wld.hyd = 100; wld.showWeapon();
      wld.toast(shop ? 'MEMPHYS POWER UP' : 'MEMPHYS WATER', `${shop ? `${shop} · ` : ''}EVERY TANK FULL. HYDRATION FULL. PURE ARTESIAN.`, 1800);
    });
  }

  // ---------- A COLD ONE (Jack, 5 Dec 2026): out of a machine Mane cracks the can, tips it back in a couple of gulps,
  // crushes it and pops with a splash of blue: the refill lands on the last gulp. Handed to somebody down (a heat
  // case on the curb, or one knocked out cold), the can goes over to them, they prop up and drink, then spring back
  // up in the same splash. Short on purpose (about a second): he can't walk while he drinks, nothing else waits on it
  const DRINK_T = 1.05, GIVE_T = 1.45, CAN_K = 1.5; // a cartoon can: a bit big in a cartoon glove
  type Give = { call: NonNullable<ReturnType<typeof wld.services.near>>; rig: Rig; ped: Ped | null; tilt: number };
  const sip = { on: false, t: 0, dur: 0, done: null as (() => void) | null, give: null as Give | null, yaw: 0, popped: false, cracked: false }; wld.sip = sip;
  const coldCan = (() => {
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: '#d8d8dc', metalness: 0.9, roughness: 0.25 });
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.21, 16), [new THREE.MeshStandardMaterial({ map: wld.A.label, roughness: 0.35, metalness: 0.2 }), metal, metal]);
    can.rotation.y = -Math.PI / 2; g.add(can);
    // cold: a frosty sheen and a few beads of water on it
    const frost = new THREE.Mesh(new THREE.CylinderGeometry(0.079, 0.079, 0.17, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#dff6ff', transparent: true, opacity: 0.22, depthWrite: false }));
    g.add(frost);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.077, 0.077, 0.03, 16, 1, true), new THREE.MeshStandardMaterial({ color: '#1c6fd6', emissive: '#1c6fd6', emissiveIntensity: 0.5, roughness: 0.4 })); band.position.y = -0.06; g.add(band);
    g.visible = false; g.userData.can = can;
    return g;
  })(); wld.coldCan = coldCan;
  // the fizz off the tab and the splash when it lands: one pool of little blue drops, one ring, one flash
  const popFx = (() => {
    const g = new THREE.Group(); g.visible = false; wld.scene.add(g);
    const blue = new THREE.MeshBasicMaterial({ color: '#5ce1ff', transparent: true, opacity: 1, depthWrite: false, toneMapped: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 32), blue); ring.rotation.x = Math.PI / 2; g.add(ring);
    const flash = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial({ color: '#bff3ff', transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false })); g.add(flash);
    const dropG = new THREE.SphereGeometry(0.06, 6, 4);
    const drops = Array.from({ length: 14 }, (_, i) => { const m = new THREE.Mesh(dropG, i % 3 ? blue : (flash.material as THREE.Material)); m.userData.v = new THREE.Vector3(); g.add(m); return m; });
    return { g, ring, flash, drops, t: 9, y: 1 };
  })();
  const fizz = (() => {
    const g = new THREE.Group(); wld.scene.add(g);
    const m = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false });
    const geo = new THREE.SphereGeometry(0.025, 5, 4);
    const bits = Array.from({ length: 8 }, () => { const b = new THREE.Mesh(geo, m); b.visible = false; b.userData.v = new THREE.Vector3(); b.userData.t = 9; g.add(b); return b; });
    return { bits, m };
  })();
  const _v = new THREE.Vector3();
  function crackFx(at: THREE.Vector3) {
    Sound.sfx('capPop', 0.6, 1.1);
    for (const b of fizz.bits) { b.position.copy(at); (b.userData.v as THREE.Vector3).set((Math.random() - 0.5) * 1.4, 1.2 + Math.random() * 1.4, (Math.random() - 0.5) * 1.4); b.userData.t = 0; b.visible = true; }
  }
  function coldPop(x: number, y: number, z: number, big = 1) {
    popFx.g.position.set(x, y, z); popFx.g.visible = true; popFx.t = 0; popFx.g.scale.setScalar(big);
    for (const [i, d] of popFx.drops.entries()) {
      const a = (i / popFx.drops.length) * Math.PI * 2 + Math.random() * 0.3;
      d.position.set(0, 0.6, 0); (d.userData.v as THREE.Vector3).set(Math.cos(a) * (2 + Math.random()), 2.6 + Math.random() * 2, Math.sin(a) * (2 + Math.random()));
    }
    Sound.sfx('hydrate', 0.55, 1.15); Sound.sfx('shine', 0.35, 1.2);
  }
  function fxStep(dt: number) {
    for (const b of fizz.bits) if (b.visible) { const v = b.userData.v as THREE.Vector3; b.userData.t += dt; v.y -= 6 * dt; b.position.addScaledVector(v, dt); if (b.userData.t > 0.45) b.visible = false; }
    if (!popFx.g.visible) return;
    popFx.t += dt; const t = popFx.t;
    const k = Math.min(1, t / 0.45);
    popFx.ring.scale.setScalar(0.2 + k * 1.3); popFx.ring.position.y = 0.1;
    (popFx.ring.material as THREE.MeshBasicMaterial).opacity = 1 - k;
    popFx.flash.position.y = 0.8; popFx.flash.scale.setScalar(0.3 + Math.min(1, t / 0.15) * 0.6);
    (popFx.flash.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.55 - t * 2.2);
    for (const d of popFx.drops) { const v = d.userData.v as THREE.Vector3; v.y -= 12 * dt; d.position.addScaledVector(v, dt); d.visible = d.position.y > 0; }
    if (t > 0.7) popFx.g.visible = false;
  }
  function holdCan(on: THREE.Object3D) {
    on.add(coldCan); coldCan.position.set(0.15, 0.02, 0); coldCan.rotation.set(-Math.PI / 2, 0, 0); coldCan.scale.setScalar(CAN_K); coldCan.visible = true;
  }
  function dropCan() { coldCan.visible = false; wld.scene.add(coldCan); coldCan.rotation.order = 'XYZ'; }
  function startSip(dur: number, done: (() => void) | null, give: Give | null) {
    if (sip.on) { sip.done?.(); endSip(); }
    Object.assign(sip, { on: true, t: 0, dur, done, give, yaw: wld.P.yaw, popped: false, cracked: false });
    wld.P.vx = wld.P.vz = 0; wld.moves.cancel();
    holdCan(wld.handR.socket);
    Sound.sfx('seal', 0.35, 1.4); // out of the chute / out of his pocket
  }
  function drink(done: () => void) {
    // in the water, mid-air, in a ride, down: no show, just the drink
    if (wld.mode !== 'foot' || wld.swimming || !wld.P.grounded || wld.downT > 0 || wld.jack) { done(); Sound.sfx('capPop', 0.6); Sound.sfx('pour', 0.4); return; }
    startSip(DRINK_T, done, null);
  }
  function giveCold(call: NonNullable<ReturnType<typeof wld.services.near>>) {
    let ped: Ped | null = null, rig = call.patient;
    if (!rig) for (const p of wld.outCold.keys()) if (Math.hypot(p.x - call.x, p.z - call.z) < 1.5) { ped = p; rig = p.rig; break; }
    if (!rig || wld.mode !== 'foot' || wld.swimming || wld.downT > 0) { wld.services.help(call); return; }
    startSip(GIVE_T, () => wld.services.help(call), { call, rig, ped, tilt: rig.body.rotation.x });
    const rp = rig.root.getWorldPosition(_v);
    sip.yaw = Math.atan2(rp.x - wld.P.x, rp.z - wld.P.z);
  }
  function endSip() {
    if (sip.give) { delete sip.give.rig.armR.children[0].userData.f; sip.give.rig.root.position.y = 0; }
    sip.on = false; sip.done = null; sip.give = null;
    dropCan(); wld.mane.body.scale.set(1, 1, 1); wld.showWeapon();
  }
  // after the walk/idle pose and after the crowd has posed the patient: this lays the drink over both
  function sipStep(dt: number) {
    fxStep(dt);
    if (!sip.on) return;
    // knocked down, in a ride, the call's gone: the drink still counts, the show stops
    if (wld.mode !== 'foot' || wld.downT > 0 || wld.bust.on || wld.dry.on || (sip.give && sip.give.call.state === 'done' && !sip.popped)) {
      if (!sip.popped && !(sip.give && sip.give.call.state === 'done')) sip.done?.();
      endSip(); return;
    }
    sip.t += dt;
    const t = sip.t, ease = (a: number, b: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
    wld.guns.forEach((g) => (g.visible = false));
    setFist(wld.handR, coldCan.visible && coldCan.parent === wld.handR.socket);
    let d = sip.yaw - wld.P.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    wld.P.yaw += d * Math.min(1, dt * 14); wld.mane.root.rotation.y = wld.P.yaw;
    const rz = (a: THREE.Object3D) => (a.userData.rz as number | undefined) ?? 0;
    wld.mane.legL.rotation.x = wld.mane.legR.rotation.x = 0; wld.mane.legL.rotation.z = rz(wld.mane.legL); wld.mane.legR.rotation.z = rz(wld.mane.legR);
    wld.mane.armL.rotation.set(0, 0, rz(wld.mane.armL)); wld.mane.armR.rotation.set(0, 0, rz(wld.mane.armR));
    const tip = () => coldCan.getWorldPosition(_v).add(new THREE.Vector3(0, 0.12, 0));
    if (!sip.give) {
      // up to the chest, crack (the other glove pops the tab), up to the mouth and tipped right back, two big gulps,
      // the can crushed flat in his fist, then the splash and a proud stretch
      const up = ease(0, 0.2), back = ease(0.28, 0.45), crush = ease(0.72, 0.8), flex = ease(0.8, 0.9) * (1 - ease(0.95, DRINK_T));
      wld.mane.armR.rotation.x = -1.15 * up - 0.95 * back * (1 - crush) - 0.3 * crush;
      wld.mane.armR.rotation.z = rz(wld.mane.armR) * (1 - up) + 0.5 * up * (1 - crush) + flex * -1.6;
      wld.mane.armR.rotation.x -= flex * 1.1;
      wld.mane.armL.rotation.x = -1.0 * ease(0.08, 0.18) * (1 - ease(0.24, 0.32)) - flex * 1.1;
      wld.mane.armL.rotation.z = rz(wld.mane.armL) - 0.6 * ease(0.08, 0.18) * (1 - ease(0.24, 0.32)) + flex * 1.6;
      const gulp = t > 0.45 && t < 0.72 ? Math.abs(Math.sin((t - 0.45) * Math.PI * 2 / 0.27 * 1)) : 0;
      wld.mane.body.rotation.set(-0.22 * back * (1 - crush) + 0.04 * gulp, 0, 0);
      wld.mane.body.position.y = 0.03 * gulp;
      // the pop: a squash then a stretch
      const pk = t > 0.8 ? Math.sin(Math.min(1, (t - 0.8) / 0.25) * Math.PI) : 0;
      wld.mane.body.scale.set(1 - pk * 0.05, 1 + pk * 0.1, 1 - pk * 0.05);
      coldCan.scale.set(CAN_K * (1 + crush * 0.25), CAN_K * (1 - crush * 0.6), CAN_K * (1 + crush * 0.25));
      // upright in his fist to crack it, then tipped bottom-up to his mouth
      coldCan.rotation.x = -0.42 - 1.27 * back * (1 - crush);
      if (!sip.cracked && t > 0.17) { sip.cracked = true; crackFx(tip()); }
      if (t - dt <= 0.46 && t > 0.46) Sound.sfx('pour', 0.45, 1.3);
      if (t - dt <= 0.6 && t > 0.6) Sound.sfx('sip', 0.5);
      if (t - dt <= 0.74 && t > 0.74) Sound.sfx('crinkle', 0.5, 1.2);
      if (!sip.popped && t > 0.8) { sip.popped = true; coldCan.visible = false; sip.done?.(); coldPop(wld.P.x, wld.P.y, wld.P.z); wld.mane.glow!.visible = true; }
      if (t > 0.8 && t < 0.98) wld.mane.glow!.visible = true;
    } else {
      // reach out with it, crack it for them, hand it over; they prop up, drink, and spring up
      const g = sip.give, r = g.rig;
      const reach = ease(0, 0.22) * (1 - ease(0.42, 0.6));
      wld.mane.armR.rotation.x = -1.35 * reach; wld.mane.armR.rotation.z = rz(wld.mane.armR) * (1 - reach) - 0.15 * reach;
      wld.mane.body.rotation.set(0.12 * reach, 0, 0);
      if (coldCan.parent === wld.handR.socket) coldCan.rotation.x = -0.22 - 0.4 * (1 - reach);
      if (!sip.cracked && t > 0.16) { sip.cracked = true; crackFx(tip()); }
      const drinkK = ease(0.36, 0.55) * (1 - ease(1.1, 1.18));
      if (t > 0.36 && !sip.popped) {
        // over to their hand (held in the world, at their hand, tipped back to their mouth as they drink)
        if (coldCan.parent !== wld.scene) { wld.scene.add(coldCan); coldCan.scale.setScalar(1.15); }
        // propped up off the pavement (a curb case already sits), the elbow folds the can to the mouth
        if (g.ped && g.ped.down > 0 && !g.ped.rx) r.body.rotation.x = -1.45 + 1.0 * drinkK;
        r.armR.rotation.set(-1.25 * drinkK - 0.3, 0, 0.25 * drinkK);
        r.armR.children[0].userData.f = -1.9 * drinkK;
        if (t > 0.6 && t < 1.1) r.armR.rotation.x -= Math.abs(Math.sin((t - 0.6) * 12)) * 0.12;
        const hb = r.human?.bones.hand_r ?? r.skin?.fistR;
        if (hb) hb.getWorldPosition(coldCan.position); else coldCan.position.copy(r.armR.localToWorld(_v.set(0, -0.6, 0)));
        coldCan.rotation.set(-0.3 - 1.7 * ease(0.5, 0.7) * drinkK, r.root.rotation.y, 0, 'YXZ');
        if (t - dt <= 0.62 && t > 0.62) Sound.sfx('pour', 0.4, 1.2);
        if (t - dt <= 0.85 && t > 0.85) Sound.sfx('sip', 0.45, 0.9);
      }
      if (!sip.popped && t > 1.1) {
        sip.popped = true; coldCan.visible = false;
        const rp = r.root.getWorldPosition(new THREE.Vector3());
        sip.done?.(); sip.done = null;
        if (g.ped) { g.ped.down = Math.min(g.ped.down, 0.01); }
        coldPop(rp.x, rp.y, rp.z, 1.1);
      }
      // springing up: a hop off the ground with arms thrown up
      if (sip.popped) {
        const k = Math.min(1, (t - 1.1) / (GIVE_T - 1.1));
        r.root.position.y = Math.sin(k * Math.PI) * 0.45;
        r.armL.rotation.x = r.armR.rotation.x = -2.6 * Math.sin(k * Math.PI);
        r.body.rotation.x = 0;
      }
    }
    if (t >= sip.dur) { if (!sip.popped) sip.done?.(); endSip(); }
  }
}
