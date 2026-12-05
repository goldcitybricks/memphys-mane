// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import * as THREE from 'three';
import { realStreetLabels, REAL_WIDE, REAL_ZONES } from '../real';
import { SOUTH_UPTOWN_PLACES } from '../southuptown';
import { Sound } from '../sound';
import { SHOP as MOD_SHOP } from '../customs';
import { signTex as signTexture } from '../textures';
import { makeBeam, makeGoldCan, makeTag } from '../models';
import { SCANNER_R } from '../gear';
import { BLASTERS, makeAmmoCan, makeBlaster } from '../blasters';
import { JAM_SPOT } from '../skate';
import { type Unit } from '../heat';
import { BigMap, type MapIcon } from '../bigmap';
import { RAMPS } from '../stunts';
import { SPEC } from '../roster';
import { MAP_CATS, MURALS_ON, type MapCat } from '../explore';
import { VINYL } from '../explore/vinyl';
import { type World, $, type HomeDef, writeSave, type Veh, type CanReward, type Jack } from './ctx';

export function installBigmap(wld: World) {
  wld.mapIcons = mapIcons; wld.refreshMap = refreshMap; wld.showBigMap = showBigMap; wld.waypointStep = waypointStep; wld.tagHome = tagHome; wld.canReward = canReward; wld.paintAquifer = paintAquifer; wld.paintGold = paintGold; wld.lendBlaster = lendBlaster; wld.harborSpots = harborSpots; wld.exUnlock = exUnlock;
  // ---------- the full-city map (pause menu) and the waypoint
  wld.waypoint = null;
  const wpBeam = makeBeam('#fff1a8'); wpBeam.visible = false; wld.scene.add(wpBeam);
  const bigmap = new BigMap($('bigmap') as HTMLCanvasElement, wld.world.minimap); wld.bigmap = bigmap;
  if (wld.realData) {
    bigmap.real = { zones: REAL_ZONES, wide: REAL_WIDE, places: SOUTH_UPTOWN_PLACES(wld.realData), streets: realStreetLabels(wld.realData) };
    // the map data's credit, always on screen in this mode
    const cr = document.createElement('div'); cr.textContent = '© OpenStreetMap contributors';
    Object.assign(cr.style, { position: 'fixed', left: '6px', bottom: '4px', font: '600 10px system-ui, sans-serif', color: 'rgba(255,255,255,0.8)', textShadow: '0 1px 2px #000', pointerEvents: 'none', zIndex: '50' });
    document.body.appendChild(cr);
  }
  bigmap.onTap = (x, z, hit, note) => {
    if ($('noteBox').style.display === 'flex') return;
    if (note >= 0 && !hit) { wld.openNote(wld.save.notes[note].x, wld.save.notes[note].z, note); return; }
    if (wld.pinMode) { wld.openNote(x, z, -1); return; }
    if (hit) { wld.waypoint = null; Sound.sfx('whiff', 0.3); }
    else { wld.waypoint = { x, z }; Sound.sfx('blip', 0.4); }
    wpBeam.visible = !!wld.waypoint; if (wld.waypoint) wpBeam.position.set(wld.waypoint.x, 0, wld.waypoint.z);
    refreshMap();
  };
  $('zIn').addEventListener('click', () => bigmap.setZoom(bigmap.zoom * 1.5));
  $('zOut').addEventListener('click', () => bigmap.setZoom(bigmap.zoom / 1.5));
  $('zMe').addEventListener('click', () => { const a = wld.actorPos(); if (bigmap.zoom < 2) bigmap.zoom = 2.5; bigmap.center(a.x, a.z); bigmap.draw(); });
  const LEGEND: [string, string, string][] = [['#fff1a8', '', 'YOU'], ['#d43a3a', 'T', "UNCLE T'S PIT"], ['#b07cff', 'S', 'SKATE JAM'], ['#5ca0ff', 'B', 'BIG BLUE'], ['#5ce1ff', 'M', 'MEMPHYS MACHINE'], ['#ffffff', '+', 'BLASTER'], ['#3a7ae0', 'W', 'CAR WASH'], ['#b040ff', 'K', MOD_SHOP], ['#ff8ad8', 'F', 'FRESH FIT'], ['#3ae07a', 'H', 'HOME'], ['#9fe0ff', '$', 'FOR SALE'], ['#ff7a1a', '^', 'STUNT SPOT'], ['#ff5a1a', '!', 'CALL FOR HELP'], ['#b8e05a', '!', 'LITTERBUG'], ['#c8202a', '9', 'ENGINE 9'], ['#ffffff', '+', 'MEDIC ONE'], ['#ff3aa0', 'R', 'STREET RACE'], ['#1c9f98', 'L', 'CITY LOOP BUS'], ['#2a6a3a', '~', 'MUD ISLAND LAUNCH'], ['#ff2a2a', '', 'PATROL'], ['#7fe6ff', 'G', 'SPLASHGATE · LOSES THE HEAT'], ['#ff3a2a', '!', 'MAYHEM'], ['#3ae0a0', 'C', 'GAMESOVER CARDS'], ['#e8c070', '', 'HISTORICAL MARKER'], ...(MURALS_ON ? [['#ff6ad5', '', 'MURAL'] as [string, string, string]] : []), ['#6a6a72', '', 'FOUND']];
  // category toggles on the big map, saved
  function mapCats() {
    const hide = wld.save.mapHide ?? [];
    $('mapCats').innerHTML = MAP_CATS.map(([c, l]) => `<button class="${hide.includes(c) ? '' : 'on'}" data-c="${c}">${l}</button>`).join('');
    $('mapCats').querySelectorAll<HTMLElement>('button').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation(); const c = b.dataset.c!, h = wld.save.mapHide ?? [];
      wld.save.mapHide = h.includes(c) ? h.filter((q) => q !== c) : [...h, c]; writeSave(wld.save); mapCats(); refreshMap(); Sound.sfx('blip', 0.3);
    }));
  }
  if (wld.REAL) mapCats();
  $('mapLegend').innerHTML = LEGEND.map(([c, l, n]) => `<span><b style="background:${c}">${l}</b>${n}</span>`).join('');
  function mapIcons(): MapIcon[] {
    const show = (c: MapCat) => !wld.REAL || !(wld.save.mapHide ?? []).includes(c), places = show('PLACES');
    const out: MapIcon[] = [];
    if (places) out.push({ x: wld.world.pitCounter.x, z: wld.world.pitCounter.z, color: '#d43a3a', letter: 'T', r: 8 });
    if (places && !wld.REAL) out.push({ x: JAM_SPOT.x, z: JAM_SPOT.z, color: '#b07cff', letter: 'S', r: 8 });
    if (places) for (const k of wld.parks.icons()) out.push({ x: k.x, z: k.z, color: k.done ? '#f5c542' : '#b07cff', letter: 'S', r: 8 });
    if (places) for (const w of wld.washes) out.push({ x: w.x, z: w.z, color: '#3a7ae0', letter: 'W', r: 7 });
    if (places) for (const b of wld.modBays) out.push({ x: b.x, z: b.z, color: '#b040ff', letter: 'K', r: 7 });
    if (places) for (const h of homes) out.push({ x: h.door.x, z: h.door.z, color: wld.save.owned.includes(h.id) ? '#3ae07a' : '#9fe0ff', letter: wld.save.owned.includes(h.id) ? 'H' : '$', r: 8 });
    if (places) for (const f of wld.fits) out.push({ x: f.x, z: f.z, color: '#ff8ad8', letter: 'F', r: 6 });
    if (places && wld.shop) out.push({ x: wld.shop.x, z: wld.shop.z, color: '#f5c542', letter: 'C', r: 7 });
    if (places) for (const w of wld.wworks) out.push({ x: w.x, z: w.z, color: '#1c8fa8', letter: 'G', r: 8 });
    // gear stashes: the ones you've found, when they've got water again; with the STASH SCANNER, unfound ones near you
    { const a = wld.actorPos(); for (const s of wld.stashes) { const found = wld.save.stash!.includes(s.id); if (found ? wld.stocked(s.id) && places : wld.save.scanner && Math.hypot(a.x - s.x, a.z - s.z) < SCANNER_R) out.push({ x: s.x, z: s.z, color: found ? '#2a6ad4' : '#3ae0a0', letter: found ? 'S' : '?', r: 5 }); } }
    if (places) for (const k of wld.picks) if (k.kind === 'stand') out.push({ x: k.x, z: k.z, color: '#5ce1ff', letter: 'M', r: 6 }); else if (k.kind === 'blaster' && !wld.carried.includes(k.b!)) out.push({ x: k.x, z: k.z, color: '#ffffff', letter: '+', r: 5 });
    for (const c of wld.services.calls) if (c.state !== 'done') out.push({ x: c.x, z: c.z, color: c.kind === 'fire' ? '#ff5a1a' : '#ffffff', letter: '!', r: 7, ring: '#d42a2a' });
    if (wld.litter) out.push({ x: wld.litter.ped.x, z: wld.litter.ped.z, color: '#b8e05a', letter: '!', r: 6 });
    if (places) { if (wld.mode !== 'car' || !wld.cur.cannon) out.push({ x: wld.engine.x, z: wld.engine.z, color: '#c8202a', letter: '9', r: 6 }); }
    if (show('JUMPS')) for (const r of RAMPS) out.push({ x: r.x, z: r.z, color: (wld.REAL ? wld.explore?.jumpDone(r.id) : wld.save.stunts.includes(r.id)) ? '#8a8a90' : '#ff7a1a', letter: '^', r: 6 });
    if (places) { if (wld.mode !== 'car' || wld.cur !== wld.blue) out.push({ x: wld.blue.x, z: wld.blue.z, color: '#5ca0ff', letter: 'B', r: 6 }); }
    if (places) { if (wld.bus && (wld.mode !== 'car' || wld.cur !== wld.bus)) out.push({ x: wld.bus.x, z: wld.bus.z, color: '#1c9f98', letter: 'L', r: 6 }); }
    if (wld.loop.on) { const s2 = wld.loop.stops[wld.loop.i]; out.push({ x: s2.x, z: s2.z, color: '#5ce1d0', letter: String(wld.loop.i + 1), r: 7 }); }
    if (places) { if (wld.mudLaunch) out.push({ x: wld.mudLaunch.x, z: wld.mudLaunch.z, color: '#2a6a3a', letter: '~', r: 6 }); }
    if (wld.run.on) { const s = wld.run.stops[wld.run.i]; out.push({ x: s.x, z: s.z, color: '#f5c542', letter: '$', r: 8 }); }
    out.push(...wld.jobs.icons());
    if (places && wld.medicVeh && (wld.mode !== 'car' || wld.cur !== wld.medicVeh)) out.push({ x: wld.medicVeh.x, z: wld.medicVeh.z, color: '#ffffff', letter: '+', r: 6, ring: '#d42a2a' });
    for (const u of wld.heat.units) out.push({ x: u.x, z: u.z, color: u.parked ? '#ff8a8a' : '#ff2a2a', letter: '', r: 4.5, ring: '#2a6aff' });
    if (show('GATES')) for (const gt of wld.gateFound()) out.push({ x: gt.x, z: gt.z, color: '#7fe6ff', letter: 'G', r: 8, ring: '#1a6aff' });
    if (wld.explore) out.unshift(...wld.explore.mapIcons(show)); // under the places
    return out;
  }
  function refreshMap() {
    const a = wld.actorPos();
    bigmap.state = { you: { x: a.x, z: a.z, yaw: wld.mode === 'car' ? wld.cur.yaw : wld.mode === 'board' ? wld.sk.yaw : wld.P.yaw }, icons: mapIcons(), waypoint: wld.waypoint, notes: wld.save.notes };
    $('mapInfo').textContent = `${wld.zoneHere(a.x, a.z)}${wld.waypoint ? ` · WAYPOINT ${Math.round(Math.hypot(wld.waypoint.x - a.x, wld.waypoint.z - a.z))} M` : ` · ${wld.pinMode ? 'TAP WHERE THE NOTE GOES' : 'TAP THE MAP TO DROP A WAYPOINT'}`}`;
    bigmap.draw();
  }
  function showBigMap() {
    bigmap.zoom = 1;
    const a = wld.actorPos(); bigmap.center(a.x, a.z);
    requestAnimationFrame(() => { bigmap.fit(); refreshMap(); });
  }
  window.addEventListener('resize', () => { if ($('menu').style.display === 'flex') { bigmap.fit(); refreshMap(); } });
  function waypointStep(dt: number) {
    if (!wld.waypoint) return;
    wpBeam.rotation.y += dt;
    const a = wld.actorPos();
    if (Math.hypot(wld.waypoint.x - a.x, wld.waypoint.z - a.z) < 9) { wld.waypoint = null; wpBeam.visible = false; wld.toast('YOU MADE IT', '', 1000); Sound.sfx('ding', 0.4); }
  }
  void (null as unknown as Unit);

  // ---------- home base: places to rest (and save), each with a garage bay out front
  const homeTags = new Map<string, THREE.Sprite>();
  const homes = wld.HOME_DEFS.map((h) => {
    const ring = makeBeam(wld.save.owned.includes(h.id) ? '#3ae07a' : '#9fe0ff'); ring.scale.set(0.45, 0.08, 0.45); ring.position.set(h.door.x, 0, h.door.z); wld.scene.add(ring);
    // the garage bay: a painted box at the curb with GARAGE written in it
    const bay = new THREE.Group();
    const lineM = new THREE.MeshBasicMaterial({ color: '#f2f2f2' });
    const [bw, bl] = [2.8, 6.4]; // in the bay's own frame: long along the street
    for (const [w, l, x, z] of [[bw, 0.14, 0, -bl / 2], [bw, 0.14, 0, bl / 2], [0.14, bl, -bw / 2, 0], [0.14, bl, bw / 2, 0]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), lineM); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.07, z); bay.add(m); }
    const word = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: signTexture('GARAGE', '#00000000', '#f2f2f2'), transparent: true, depthWrite: false }));
    word.rotation.x = -Math.PI / 2; word.rotation.z = Math.PI / 2; word.position.y = 0.075; bay.add(word);
    bay.position.set(h.bay.x, 0, h.bay.z); bay.rotation.y = wld.bayYaw(h.bay); bay.visible = wld.save.owned.includes(h.id); wld.scene.add(bay);
    return { ...h, ring, bayObj: bay, stored: null as Veh | null };
  }); wld.homes = homes;
  function tagHome(h: (typeof homes)[number]) {
    homeTags.get(h.id)?.removeFromParent();
    const own = wld.save.owned.includes(h.id);
    const t = makeTag(own ? `HOME · ${h.name}` : `FOR SALE${h.size ? ` · ${h.size}` : ''} · $${h.price}`, own ? '#9ff0b8' : '#bff4ff'); t.position.set(h.door.x, 2.6, h.door.z); wld.scene.add(t); homeTags.set(h.id, t);
  }
  homes.forEach(tagHome);
  const CAN_REWARDS: CanReward[] = [
    { at: 10, text: 'YOUR OWN FREE MEMPHYS MACHINE (HYDRATION)', kind: 'stand' },
    { at: 20, text: 'A FREEZE CUP (A LITTLE ICE SHIELD)', kind: 'ice', amt: 50, name: 'FREEZE CUP' },
    { at: 30, text: 'A GOLD CAN: FULL HYDRATION', kind: 'mane' },
    { at: 40, text: 'A SPRINKLER BLASTER', kind: 'blaster', b: 2 },
    { at: 50, text: 'AN ICE VEST (FULL ICE SHIELD)', kind: 'ice', amt: 100, name: 'ICE VEST' },
    { at: 60, text: 'FREE REPAIRS AT EVERY MANE ST SUDS', unlock: 'repair' },
    { at: 70, text: 'A STORM RIFLE', kind: 'blaster', b: 9 },
    { at: 80, text: 'THE VINYL VELARI, PARKED AT HOME', unlock: 'velari' },
    { at: 90, text: 'A SUPPLY DROP: STILL, A CASE AND ICED', kind: 'ammo', t: 'still' },
    { at: 90, text: '', kind: 'ammo', t: 'case' },
    { at: 90, text: '', kind: 'ammo', t: 'iced' },
    { at: 99, text: 'ROYAL GOLD EDITION: $100,000, A GOLD BIG BLUE AND THE ROYAL FURNACE GT', cash: 100000, unlock: 'royal' },
  ]; wld.CAN_REWARDS = CAN_REWARDS;
  const homePicks = new Set<string>();
  function rewardObj(r: CanReward): THREE.Object3D {
    const g = new THREE.Group();
    if (r.kind === 'ammo') return makeAmmoCan(r.t!, wld.A.label);
    if (r.kind === 'blaster') { const m = makeBlaster(BLASTERS[r.b!].kind); m.scale.setScalar(2.4); m.position.y = 1.2; g.add(m); const beam = makeBeam('#5ce1ff'); beam.scale.set(0.35, 0.12, 0.35); g.add(beam); return g; }
    if (r.kind === 'mane') { const c = makeGoldCan(); c.scale.setScalar(0.8); return c; }
    if (r.kind === 'ice') {
      const vest = (r.amt ?? 100) >= 100;
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(vest ? 0.3 : 0.22, vest ? 0.2 : 0.15, 0.36, 14), new THREE.MeshStandardMaterial({ color: vest ? '#9fe0ff' : '#ffffff', roughness: 0.6 })); cup.position.y = 0.95; g.add(cup);
      const top = vest ? new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), new THREE.MeshStandardMaterial({ color: '#dff4ff', emissive: '#9fe0ff', emissiveIntensity: 0.8, roughness: 0.3 }))
        : new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.07, 14), new THREE.MeshStandardMaterial({ color: '#e8283c', emissive: '#ff4a5c', emissiveIntensity: 0.35, roughness: 0.25 })); // freeze cup: frozen red top
      top.position.y = vest ? 1.18 : 1.15; g.add(top);
      return g;
    }
    if (r.kind === 'fit') {
      const m = new THREE.MeshStandardMaterial({ color: '#ff8ad8', roughness: 0.8 });
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.7, 0.1), m); torso.position.y = 1.1; g.add(torso);
      for (const sx of [-1, 1]) { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.1), m); sl.position.set(sx * 0.4, 1.33, 0); sl.rotation.z = sx * -0.5; g.add(sl); }
      return g;
    }
    // your own MEMPHYS machine, in gold, with the same front as the street machines (Jack's art, 5 Dec 2026):
    // 0.9 x 1.8 keeps the art's 473:952 face unstretched
    const gold = new THREE.MeshStandardMaterial({ color: '#c8901e', roughness: 0.35, metalness: 0.4 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 0.8), [gold, gold, wld.vendBlackM, gold, wld.vendFrontM, gold]);
    body.position.y = 0.9; body.castShadow = true; g.add(body);
    return g;
  }
  // the rewards line up along the sidewalk in front of the door, walking away from the garage bay
  function homeSpot(h: HomeDef, k: number) {
    const fx = Math.sin(h.faceYaw), fz = Math.cos(h.faceYaw), sx = Math.cos(h.faceYaw), sz = -Math.sin(h.faceYaw);
    const away = -Math.sign((h.bay.x - h.door.x) * sx + (h.bay.z - h.door.z) * sz) || 1;
    const o = away * (1.8 + 1.5 * k);
    return { x: h.door.x + fx * 1.1 + sx * o, z: h.door.z + fz * 1.1 + sz * o };
  }
  // the exclusive rides the records unlock, parked by your first place (once a session; they're yours for good)
  const unlockedRides = new Set<string>();
  function parkUnlock(id: string, body: string, name: string) {
    if (unlockedRides.has(id) || !SPEC.get(id)) return;
    const h = homes.find((q) => wld.save.owned.includes(q.id)); if (!h) return;
    unlockedRides.add(id);
    const yaw = wld.bayYaw(h.bay), off = id === 'velari' ? 8 : id === 'bluff-v8' ? 22 : 15;
    const v = wld.rosterVeh(id, h.bay.x + Math.sin(yaw) * off, h.bay.z + Math.cos(yaw) * off, yaw, body);
    v.name = name; v.home = false;
  }
  function canReward(r: CanReward, fresh: boolean) {
    if (r.cash && fresh) { wld.save.cash += r.cash; wld.save.earned += r.cash; }
    if (r.unlock === 'royal' && !wld.save.goldBlue) { wld.save.goldBlue = true; paintGold(); }
    if (r.unlock === 'royal') parkUnlock('furnace-gt', '#e8b830', 'ROYAL FURNACE GT');
    if (r.unlock === 'velari') parkUnlock('velari', '#141418', 'VINYL VELARI');
    if (!r.kind) { writeSave(wld.save); return; }
    const k = CAN_REWARDS.filter((q) => q.kind).indexOf(r);
    for (const h of wld.HOME_DEFS) {
      const key = `${h.id}:${r.at}:${k}`;
      if (!wld.save.owned.includes(h.id) || homePicks.has(key)) continue;
      homePicks.add(key);
      const q = homeSpot(h, k), obj = rewardObj(r);
      if (r.kind === 'stand') { obj.rotation.y = h.faceYaw; wld.C.addBox(q.x - 0.6, q.z - 0.6, q.x + 0.6, q.z + 0.6, 1.8); }
      wld.addPick({ kind: r.kind, t: r.t, b: r.b, amt: r.amt, name: r.name, free: r.kind === 'stand', x: q.x, z: q.z }, obj, r.kind !== 'stand');
    }
  }
  // 60% Knowledge: Big Blue in deep aquifer blue with a pearl finish (the gold paint, if you have it, wins)
  function paintAquifer() {
    const c = '#14708e';
    if (wld.blue.paint) { wld.blue.paint.color.set(c); wld.blue.paint.metalness = 0.5; wld.blue.paint.roughness = 0.3; }
    wld.blue.paintBase.set(c);
  }
  function paintGold() {
    const c = '#e8b830';
    if (wld.blue.paint) { wld.blue.paint.color.set(c); wld.blue.paint.metalness = 0.7; wld.blue.paint.roughness = 0.25; }
    wld.blue.paintBase.set(c);
  }
  const vinylHave = () => wld.explore?.vinylCount ?? 0; wld.vinylHave = vinylHave;
  const homeRewards = () => { for (const r of CAN_REWARDS) if (vinylHave() >= r.at) canReward(r, false); if (wld.explore?.ex.unlocks.includes('veh:bluff-king')) exUnlock('veh:bluff-king'); }; wld.homeRewards = homeRewards;
  // MAYHEM lends a blaster for a run (and full water for it), then puts everything back the way it was. The lent one
  // never reaches the save: save.carried is left alone, and a run's end takes it back out of both lists
  let lent: { b: number; had: boolean; ammo: number; wpn: number } | null = null;
  function lendBlaster(b: number | null) {
    if (b === null) {
      if (!lent) return;
      const L = lent; lent = null;
      if (L.had) wld.ammo[L.b] = L.ammo;
      else { wld.carried = wld.carried.filter((q) => q !== L.b); wld.save.carried = wld.save.carried.filter((q) => q !== L.b); }
      if (wld.wpn !== L.wpn) wld.equip(L.wpn < 0 || wld.carried.includes(L.wpn) ? L.wpn : -1, false);
      return;
    }
    if (lent) lendBlaster(null);
    lent = { b, had: wld.carried.includes(b), ammo: wld.ammo[b], wpn: wld.wpn };
    if (!lent.had) wld.carried = [...wld.carried, b];
    wld.ammo[b] = BLASTERS[b].max; wld.equip(b, false);
  }
  // open harbor water off the Mud Island launch, for River Ruckus
  function harborSpots() {
    const out: { x: number; z: number }[] = [];
    if (!wld.mudLaunch || !wld.world.waterAt) return out;
    const w = wld.world.waterAt;
    for (let dz = -160; dz <= 160; dz += 40) for (let dx = -20; dx >= -80; dx -= 12) {
      const x = wld.mudLaunch.x + dx, z = wld.mudLaunch.z + dz;
      if ([[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]].every(([a, b]) => w(x + a, z + b))) { out.push({ x, z }); break; }
    }
    return out;
  }
  // the exploration layer's exclusive rides: all 36 Unique Stunt Jumps park the King of the Bluff V8 at your place
  function exUnlock(u: string) { if (u === 'veh:bluff-king') parkUnlock('bluff-v8', '#7a1020', 'KING OF THE BLUFF V8'); }
}
