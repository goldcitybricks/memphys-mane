// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import * as THREE from 'three';
import { inLanes } from '../lanes';
import { REAL_ZONES, type RealData } from '../real';
import { Sound } from '../sound';
import { GearUI, STASH_BACK, STASH_CASH, WATERWORKS, makeStash, makeWaterworks, stashSpots } from '../gear';
import { AMMO, BLASTERS, WHEEL_GROUPS, makeBlaster } from '../blasters';
import { heightAt } from '../skate';
import { type World, $, writeSave, isTouch, type Jack } from './ctx';

export function installGear(wld: World) {
  wld.slotCycle = slotCycle; wld.renderWheel = renderWheel; wld.wheelPick = wheelPick; wld.openWheel = openWheel; wld.closeWheel = closeWheel; wld.equip = equip; wld.cycleWeapon = cycleWeapon; wld.openGear = openGear; wld.gearStep = gearStep;
  // ---------- the blaster wheel (GTA style, Jack 5 Dec 2026): eight slots, one kind of weapon each (WHEEL_GROUPS).
  // Point at a slot to pick it; a slot holding more than one cycles with ◀ ▶ (tap them on a phone), the mouse wheel
  // or L2/R2, and remembers what you picked there. 1-8 on the keyboard jump straight to a slot (again to cycle)
  wld.wheelOpen = false; wld.wheelSel = -1; wld.swapHeld = 0;
  const SLOTS = WHEEL_GROUPS;
  const slotPick = SLOTS.map((g) => g.items[0]); wld.slotPick = slotPick; // what each slot hands you
  const slotOf = (b: number) => SLOTS.findIndex((g) => g.items.includes(b));
  const have = (b: number) => b < 0 || wld.carried.includes(b);
  const inSlot = (i: number) => SLOTS[i].items.filter(have);
  const pickOf = (i: number) => { const h = inSlot(i); return h.includes(slotPick[i]) ? slotPick[i] : h[0] ?? SLOTS[i].items[0]; };
  const wheelEl = $('wheel');
  const slotEls = SLOTS.map((_, i) => {
    const el = document.createElement('div'); el.className = 'slot';
    el.innerHTML = '<em></em><img alt=""><span></span><i class="wPrev">◀</i><i class="wNext">▶</i><u></u>';
    // a touch on a slot holding more than one picks the slot first (its ◀ ▶ come up), a second touch takes it
    el.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); if (e.pointerType !== 'mouse' && wld.wheelSel !== i && inSlot(i).length > 1) { wld.wheelSel = i; renderWheel(); Sound.sfx('blip', 0.25, 1.2); return; } wld.wheelSel = i; renderWheel(); closeWheel(true); });
    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { wld.wheelSel = i; renderWheel(); } });
    for (const [c, d] of [['.wPrev', -1], ['.wNext', 1]] as const) el.querySelector(c)!.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); wld.wheelSel = i; slotCycle(d); });
    wheelEl.appendChild(el); return el;
  });
  function slotCycle(d: number) {
    const i = wld.wheelSel; if (i < 0) return;
    const h = inSlot(i); if (h.length < 2) return;
    slotPick[i] = h[(h.indexOf(pickOf(i)) + d + h.length) % h.length]; renderWheel(); Sound.sfx('blip', 0.25, 1.4);
  }
  wheelEl.addEventListener('pointerdown', (e) => { e.preventDefault(); closeWheel(false); });
  wheelEl.addEventListener('wheel', (e) => { e.preventDefault(); if (Math.abs(e.deltaY) > 3) slotCycle(e.deltaY > 0 ? 1 : -1); }, { passive: false });
  window.addEventListener('mousemove', (e) => { if (wld.wheelOpen) wheelPick(e.clientX - innerWidth / 2, e.clientY - innerHeight / 2, 40); });
  // 1-8: straight to a slot (pressed again, the next one in it)
  window.addEventListener('keydown', (e) => {
    const n = /^Digit([1-8])$/.exec(e.code); if (!n || e.repeat || wld.paused || wld.mode !== 'foot' || wld.jack || wld.downT > 0 || wld.sip.on) return;
    const i = +n[1] - 1, h = inSlot(i); if (!h.length) { wld.toast(SLOTS[i].name, 'NOTHING IN THIS SLOT YET. FIND ONE OR BUY ONE AT MEMPHYS WATERWORKS', 1500); return; }
    if (wld.wheelOpen) { wld.wheelSel = i; renderWheel(); return; }
    if (slotOf(wld.wpn) === i && h.length > 1) slotPick[i] = h[(h.indexOf(wld.wpn) + 1) % h.length];
    equip(pickOf(i));
  });
  $('wIcon').addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); if (wld.mode === 'foot' && !wld.paused) { if (wld.wheelOpen) closeWheel(false); else openWheel(); } });
  function layoutWheel() {
    const R = Math.min(150, innerHeight * 0.34, innerWidth * 0.36);
    wheelEl.style.setProperty('--wr', `${R * 2 + 100}px`);
    slotEls.forEach((el, i) => { const a = -Math.PI / 2 + (i * Math.PI * 2) / SLOTS.length; el.style.left = `calc(50% + ${Math.cos(a) * R}px)`; el.style.top = `calc(50% + ${Math.sin(a) * R}px)`; });
  }
  function renderWheel() {
    slotEls.forEach((el, i) => {
      const h = inSlot(i), b = pickOf(i);
      el.classList.toggle('off', !h.length); el.classList.toggle('sel', i === wld.wheelSel); el.classList.toggle('many', h.length > 1);
      (el.querySelector('em') as HTMLElement).textContent = `${i + 1} ${SLOTS[i].name}`;
      const img = el.querySelector('img') as HTMLImageElement, src = b < 0 ? wld.HAND_IMG : wld.icons[b] ?? '';
      if (img.getAttribute('src') !== src) img.src = src;
      (el.querySelector('span') as HTMLElement).textContent = !h.length ? '—' : b < 0 ? 'HANDS' : BLASTERS[b].name;
      (el.querySelector('u') as HTMLElement).textContent = h.length > 1 ? `${h.indexOf(b) + 1}/${h.length}` : '';
    });
    const i = wld.wheelSel, b = i >= 0 ? pickOf(i) : undefined, n = i >= 0 ? inSlot(i).length : 0;
    $('wMid').innerHTML = b === undefined ? '' : !n ? `${SLOTS[i].name}<small>NOTHING HERE YET. ${SLOTS[i].items.filter((k) => k >= 0).map((k) => BLASTERS[k].name).join(', ')}: OUT IN THE CITY, IN A GEAR STASH, OR AT MEMPHYS WATERWORKS</small>`
      : b < 0 ? `HANDS<small>FIRE TO PUNCH · TAP FOR A COMBO · ${wld.carried.length} OF ${BLASTERS.length} FOUND</small>`
      : `${BLASTERS[b].name}<small>${BLASTERS[b].role} · ${wld.ammoText(b)}${BLASTERS[b].max ? ` · ${AMMO[BLASTERS[b].ammo].water}` : ''}<br>${BLASTERS[b].tip}${n > 1 ? `<br><b>◀ ▶ ${isTouch ? 'FOR THE OTHER' : 'OR MOUSE WHEEL FOR THE OTHER'} ${n - 1}${isTouch ? ' · TAP AGAIN TO TAKE IT' : ''}</b>` : ''}</small>`;
  }
  function wheelPick(dx: number, dy: number, min = 0) {
    if (Math.hypot(dx, dy) < min) return;
    const step = (Math.PI * 2) / SLOTS.length;
    let a = Math.atan2(dy, dx) + Math.PI / 2; a = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const i = Math.round(a / step) % SLOTS.length;
    if (i !== wld.wheelSel) { wld.wheelSel = i; renderWheel(); }
  }
  function openWheel() { wld.wheelOpen = true; layoutWheel(); wld.wheelSel = slotOf(wld.wpn); if (wld.wheelSel >= 0) slotPick[wld.wheelSel] = wld.wpn; renderWheel(); wheelEl.style.display = 'block'; Sound.sfx('blip', 0.3); }
  function closeWheel(apply: boolean) {
    if (!wld.wheelOpen) return;
    wld.wheelOpen = false; wheelEl.style.display = 'none'; wld.swapHeld = 0;
    if (!apply || wld.wheelSel < 0 || !inSlot(wld.wheelSel).length) return;
    const b = pickOf(wld.wheelSel);
    if (b !== wld.wpn) equip(b);
  }
  function equip(b: number, say_ = true) {
    if (b !== wld.wpn) { wld.drawT = 0.28; wld.fireT = Math.max(wld.fireT, 0.15); }
    wld.wpn = b; wld.charge = 0; wld.jet = 0; wld.showWeapon(); Sound.sfx('clang', 0.3, 1.4);
    if (say_) wld.toast(b < 0 ? 'HANDS' : BLASTERS[b].name, b < 0 ? (isTouch ? 'PUNCH: TAP FOR JAB, CROSS, HOOK' : 'F TO PUNCH: TAP FOR JAB, CROSS, HOOK') : `${BLASTERS[b].tip} · ${AMMO[BLASTERS[b].ammo].water}`, 1400);
  }
  // Q tap / L2 R2: the next thing you carry, in wheel order
  function cycleWeapon(dir = 1) { const order = SLOTS.flatMap((g) => g.items.filter(have)); const b = order[(order.indexOf(wld.wpn) + dir + order.length) % order.length]; const i = slotOf(b); if (i >= 0) slotPick[i] = b; equip(b); }

  // ---------- WATER GEAR (gear.ts): MEMPHYS WATERWORKS, the gear shop, and the hidden gear stashes
  wld.save.stash ??= []; wld.save.stashAt ??= {};
  // which way the street is from a sidewalk spot (null off the real map, or nowhere near one)
  const streetDir = (x: number, z: number) => {
    if (!wld.realTraffic) return null;
    for (const d of [3.5, 6, 9]) for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; if (wld.realTraffic.offRoad(x + Math.sin(a) * d, z + Math.cos(a) * d)) return a; }
    return null;
  };
  const clear = (x: number, z: number, r: number) => wld.C.free(x - r, z - r, x + r, z + r) && !wld.world.waterAt?.(x, z);
  // the nearest open spot to (x, z): rings out to 4 m
  const openNear = (x: number, z: number, r: number) => {
    if (clear(x, z, r)) return { x, z };
    for (let d = 0.6; d <= 4; d += 0.6) for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, q = { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d }; if (clear(q.x, q.z, r)) return q; }
    return { x, z };
  };
  const rack = [12, 13, 14, 15, 1, 8, 3, 4].map((b) => ({ kind: BLASTERS[b].kind, make: () => makeBlaster(BLASTERS[b].kind) }));
  const wworks = WATERWORKS.map((w) => {
    let [x, z] = wld.REAL ? w.real : w.classic, yaw = 0;
    if (wld.realTraffic) {
      const p = wld.realTraffic.sidewalkAt(x, z), a = streetDir(p.x, p.z); x = p.x; z = p.z;
      if (a !== null) {
        yaw = a;
        // slide along the walk until the kiosk and the spot in front of it are clear (a tree, a lamp, a planter)
        const tx = Math.cos(a), tz = -Math.sin(a), bx = x - Math.sin(a) * 1.3, bz = z - Math.cos(a) * 1.3;
        const tries = [0, 4, -4, 8, -8, 12, -12, 16, -16, 20, -20, 24, -24, 28, -28, 32, -32, 36, -36, 40, -40];
        for (const t of tries) {
          const cx = bx + tx * t, cz = bz + tz * t;
          if ([-1.4, 0, 1.4].every((u) => clear(cx + tx * u, cz + tz * u, 0.5)) && clear(cx + Math.sin(a) * 1.5, cz + Math.cos(a) * 1.5, 0.45)) { x = cx; z = cz; break; }
          if (t === -40) { x = bx; z = bz; }
        }
      }
    } else { const p = { x, z }; wld.C.resolve(p, 2); x = p.x; z = p.z; }
    const g = makeWaterworks(rack); g.position.set(x, heightAt(x, z), z); g.rotation.y = yaw; wld.scene.add(g);
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    wld.C.addPoly([[-1.7, -1.05], [1.7, -1.05], [1.7, 0.5], [-1.7, 0.5]].flatMap(([a, b]) => [x + a * c + b * sn, z - a * sn + b * c]), 2.6);
    return { ...w, x, z, yaw, fx: x + sn * 1.5, fz: z + c * 1.5, g };
  }); wld.wworks = wworks;
  const gearUI = new GearUI($('exBox'), {
    cash: () => wld.save.cash,
    spend: (n) => { if (wld.save.cash < n) return false; wld.save.cash -= n; writeSave(wld.save); Sound.sfx('pickup', 0.4, 1.3); return true; },
    has: (b) => wld.carried.includes(b), ammo: (b) => wld.ammo[b], carried: () => wld.carried,
    give: (b) => { if (!wld.carried.includes(b)) wld.carried.push(b); wld.ammo[b] = BLASTERS[b].max; wld.save.carried = wld.carried; writeSave(wld.save); const i = slotOf(b); if (i >= 0) slotPick[i] = b; equip(b, false); },
    refill: (t) => { let n = 0; for (const b of wld.carried) if (BLASTERS[b].max && (t === 'all' || BLASTERS[b].ammo === t) && wld.ammo[b] < BLASTERS[b].max) { wld.ammo[b] = BLASTERS[b].max; n++; } wld.showWeapon(); return n; },
    scanner: () => !!wld.save.scanner, buyScanner: () => { wld.save.scanner = true; writeSave(wld.save); },
    stashes: () => ({ found: wld.save.stash!.length, of: stashes.length }),
    icon: (b) => wld.icons[b] ?? '',
    close: () => wld.closeMenu(),
  });
  function openGear(w: typeof wworks[number]) {
    if (wld.heat.level >= 3) { wld.toast('SHUTTERS DOWN', 'TOO MUCH HEAT OUT HERE. LOSE IT AND COME BACK', 1800); Sound.sfx('whiff', 0.4); return; }
    if (wld.wheelOpen) closeWheel(false);
    wld.openMenu();
    $('mapBox').style.display = 'none'; $('statsBox').style.display = 'none'; $('exBox').style.display = 'block'; $('mStats').textContent = 'MAP';
    gearUI.show(w.where);
  }
  // the stashes: a MEMPHYS cooler tucked off the street, no map icon (the STASH SCANNER shows the ones near you)
  const stashRing = new THREE.MeshBasicMaterial({ color: '#7fe6ff', transparent: true, opacity: 0.55 });
  const stashes = stashSpots(REAL_ZONES, !wld.REAL).map((s) => {
    let x = s.x, z = s.z;
    if (wld.realTraffic) {
      const p = wld.realTraffic.sidewalkAt(x, z), a = streetDir(p.x, p.z); x = p.x; z = p.z;
      if (a !== null) { const q = { x: x - Math.sin(a) * 2.2, z: z - Math.cos(a) * 2.2 }; wld.C.resolve(q, 0.6); if (clear(q.x, q.z, 0.45)) { x = q.x; z = q.z; } }
    } else { const p = { x, z }; wld.C.resolve(p, 0.8); x = p.x; z = p.z; }
    ({ x, z } = openNear(x, z, 0.45));
    // never left standing in a street's lanes (openNear can push it off the curb): step out to the nearest open spot off the road
    if (wld.realData && inLanes(wld.realData as RealData, x, z)) {
      search: for (let r = 1; r <= 8; r++) for (let a = 0; a < 16; a++) {
        const px = x + Math.sin(a * Math.PI / 8) * r, pz = z + Math.cos(a * Math.PI / 8) * r;
        if (!inLanes(wld.realData as RealData, px, pz) && clear(px, pz, 0.45)) { x = px; z = pz; break search; }
      }
    }
    wld.C.addCircle(x, z, 0.42); // solid: he grabs it from beside it, he doesn't stand in it
    const g = makeStash(); g.position.set(x, heightAt(x, z), z); g.rotation.y = (x * 7.3 + z) % 6.28; wld.scene.add(g);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.03, 4, 20), stashRing); ring.rotation.x = Math.PI / 2; ring.position.y = 0.08; g.add(ring);
    return { ...s, x, z, g, ring, lid: g.userData.lid as THREE.Object3D };
  }); wld.stashes = stashes;
  const stocked = (id: string) => (wld.save.stashAt![id] ?? 0) <= Date.now(); wld.stocked = stocked;
  function gearStep(dt: number) {
    const a = wld.actorPos();
    for (const s of stashes) {
      const d = Math.abs(a.x - s.x) + Math.abs(a.z - s.z);
      if (d > 80) continue;
      const full = stocked(s.id);
      s.lid.rotation.x += ((full ? 0 : -1.9) - s.lid.rotation.x) * Math.min(1, dt * 6);
      s.ring.visible = full; if (full) s.ring.rotation.z += dt;
      if (!full || wld.mode !== 'foot' || Math.hypot(wld.P.x - s.x, wld.P.z - s.z) > 1.5 || wld.downT > 0 || wld.jack) continue;
      const first = !wld.save.stash!.includes(s.id);
      if (first) { wld.save.stash!.push(s.id); wld.save.cash += STASH_CASH; wld.save.earned += STASH_CASH; }
      const gun = s.gun !== undefined && first && !wld.carried.includes(s.gun) ? s.gun : -1;
      for (const b of wld.carried) if (BLASTERS[b].max) wld.ammo[b] = BLASTERS[b].max;
      if (gun >= 0) { wld.carried.push(gun); wld.ammo[gun] = BLASTERS[gun].max; wld.save.carried = wld.carried; const i = slotOf(gun); if (i >= 0) slotPick[i] = gun; equip(gun, false); }
      wld.save.stashAt![s.id] = Date.now() + STASH_BACK; writeSave(wld.save);
      wld.hyd = Math.min(100, wld.hyd + 25); wld.showWeapon(); wld.stats();
      Sound.sfx(gun >= 0 ? 'maneMode' : 'pickup', 0.6);
      wld.toast(first ? `GEAR STASH ${wld.save.stash!.length} OF ${stashes.length}` : 'GEAR STASH',
        gun >= 0 ? `THE ${BLASTERS[gun].name}! ${BLASTERS[gun].role} · ${BLASTERS[gun].tip}` : first ? `+$${STASH_CASH} AND EVERY TANK FULL · ${s.zone}` : 'EVERY TANK FULL. IT FILLS BACK UP IN TEN MINUTES', 2800);
    }
  }
}
