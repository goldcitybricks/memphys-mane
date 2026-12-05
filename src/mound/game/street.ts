// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import * as THREE from 'three';
import { curbY } from '../terrain';
import { type Soft } from '../collide';
import { Sound } from '../sound';
import { trashModels, lidModel, plankModel, plankMaterial } from '../streetprops';
import { type Gust } from '../litter';
import { BLASTERS } from '../blasters';
import { heightAt } from '../skate';
import { isBoat, isTwo } from '../vehicles';
import { type World, lowSpec, type Veh } from './ctx';

export function installStreet(wld: World) {
  wld.knockProp = knockProp; wld.startGeyser = startGeyser; wld.geyserStep = geyserStep; wld.downPool = downPool; wld.wetStep = wetStep; wld.litterStep = litterStep; wld.barkStep = barkStep; wld.breakNear = breakNear; wld.canJunkStep = canJunkStep;
  // ---------- knocked-over signs: the post tips over the way the ride was going, slides a little, and lies there,
  // with a few bits of metal and glass flying off
  const wrecks: { s: Soft; t: number; dx: number; dz: number; m0: THREE.Matrix4[] }[] = []; wld.wrecks = wrecks;
  const bits: { m: THREE.Mesh; vx: number; vy: number; vz: number; t: number }[] = []; wld.bits = bits;
  const bitG = new THREE.BoxGeometry(0.12, 0.03, 0.09), bitMs = ['#8a8c90', '#d8dadc', '#c02020', '#1f6b3a'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.4 })); wld.bitG = bitG; wld.bitMs = bitMs;
  function knockProp(sp: Soft, car: Veh) {
    const sgn = Math.sign(car.v) || 1, dx = Math.sin(car.yaw) * sgn, dz = Math.cos(car.yaw) * sgn;
    const heavy = /truck|tow|van|boxy|suv|pickup/.test(car.model.style.kind);
    car.v *= isTwo(car.model.style.kind) ? 0.75 : heavy ? 0.95 : 0.88;
    wld.shake = Math.max(wld.shake, heavy ? 0.08 : 0.15);
    breakProp(sp, dx, dz, Math.abs(car.v));
  }
  // a street prop knocked flat (by a ride, or Mane's bat) going (dx, dz) at speed v: it tips over and lies there; a can
  // spills, a crate bursts into slats, a hydrant snaps off and gushes, a meter spits its coins
  function breakProp(sp: Soft, dx: number, dz: number, v: number) {
    if (sp.kind === 'crate') { smashCrate(sp, dx, dz, v); return; }
    if (sp.kind === 'can') spillCan(sp, v, dx, dz);
    if (sp.kind === 'hydrant') startGeyser(sp.x, sp.z);
    if (sp.kind === 'meter' && Math.random() < 0.6) wld.dropCash(sp.x + dx * 1.2, sp.z + dz * 1.2, 1 + Math.floor(Math.random() * 3));
    const parts = sp.kind === 'can' ? sp.parts.slice(0, 1) : sp.parts; // the can's lid flew off on its own
    wrecks.push({ s: { ...sp, parts }, t: 0, dx, dz, m0: parts.map(([im, i]) => { const m = new THREE.Matrix4(); im.getMatrixAt(i, m); return m; }) });
    Sound.sfx('clang', 0.5, 0.7 + Math.random() * 0.3);
    if (sp.kind && sp.kind !== 'meter' && sp.kind !== 'hydrant') return; // street furniture: no sign glass; a meter or a hydrant still sheds a few bits
    for (let k = 0; k < (lowSpec ? 5 : 9); k++) {
      const m = new THREE.Mesh(bitG, bitMs[k % bitMs.length]); m.position.set(sp.x, 0.4 + Math.random() * (sp.kind ? 0.6 : 1.6), sp.z); wld.scene.add(m);
      const sp2 = v * (0.25 + Math.random() * 0.35);
      bits.push({ m, vx: dx * sp2 + (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 3, vz: dz * sp2 + (Math.random() - 0.5) * 3, t: 0 });
    }
  }
  // ---------- a hydrant snapped off: a column of water for half a minute that soaks whoever walks into it, puddles
  // the street, and tops up Mane's blaster if he stands in it
  const geysers: { x: number; z: number; t: number; e: number; snd: number; acc?: number }[] = []; wld.geysers = geysers;
  const GEYSER_LINE = ['OH, IT\'S COLD!', 'WHO BROKE THE HYDRANT?!', 'FREE SHOWER, I GUESS!', 'MY HAIR, MANE! MY HAIR!'];
  function startGeyser(x: number, z: number) {
    if (geysers.length >= 4) geysers.shift();
    geysers.push({ x, z, t: 30, e: 0, snd: 0 });
    Sound.sfx('burst', 0.6, 0.8);
    wld.water.burst(x, 0.4, z, 1.2);
  }
  function geyserStep(dt: number) {
    for (let i = geysers.length - 1; i >= 0; i--) {
      const g = geysers[i]; g.t -= dt; g.e += dt; g.snd -= dt;
      if (g.t <= 0) { geysers.splice(i, 1); continue; }
      const d = Math.hypot(wld.P.x - g.x, wld.P.z - g.z);
      if (d > 120) continue; // too far to see: it keeps its time but sprays nothing
      // the jet: full strength, then dying down over the last few seconds
      // (a share of the blaster's drops: about 150 in the air on a phone, 300 on a computer, so a stream still has its own)
      const k = Math.min(1, g.t / 6); g.acc = (g.acc ?? 0) + (lowSpec ? 60 : 120) * k * dt;
      const n = Math.floor(g.acc); g.acc -= n;
      if (n) wld.water.jet(g.x, 0.75, g.z, n, 6 + 6 * k, 0.7, 0.11);
      if (g.e > 0.5) {
        g.e = 0; wld.water.wetSpot(g.x + (Math.random() - 0.5) * 3, g.z + (Math.random() - 0.5) * 3, 1.2 + Math.random() * 0.8);
        for (const p of wld.traffic.peds) if (p.rig.root.visible && Math.hypot(p.x - g.x, p.z - g.z) < 1.6) { wld.soak(p); if (Math.random() < 0.3) wld.say('', GEYSER_LINE[Math.floor(Math.random() * GEYSER_LINE.length)], () => new THREE.Vector3(p.x, 2.3, p.z), 1500); }
        if (wld.mode === 'foot' && d < 1.6) {
          const low = wld.carried.filter((b) => BLASTERS[b].ammo === 'still' && wld.ammo[b] < BLASTERS[b].max);
          for (const b of low) wld.ammo[b] = Math.min(BLASTERS[b].max, wld.ammo[b] + Math.ceil(BLASTERS[b].max / 8));
          if (low.length) wld.showWeapon();
        }
      }
      if (g.snd <= 0 && d < 40) { g.snd = 0.7; Sound.sfx('spray', 0.35 * k * (1 - d / 40), 0.8); }
    }
  }
  // ---------- water pooling under whoever's lying knocked out (growing while they lie there, faster while you keep
  // soaking them), Mane's wet footprints after he steps in it (fainter every step), and damp tracks off any tire that
  // rolls through a pool
  wld.feetWet = 0; let stepAcc = 0, footSide = 1, lastFX = NaN, lastFZ = NaN;
  const tireWet = new WeakMap<object, { x: number; z: number; wet: number }>();
  const groundAtCurb = (x: number, z: number) => curbY(x, z) + 0.025; wld.groundAtCurb = groundAtCurb;
  function downPool(key: object, x: number, z: number, grow: number) { wld.wetPrints.pool(key, x, z, groundAtCurb(x, z), grow, grow > 0.05 ? 1.7 : 1.0); }
  function wetStep(dt: number) {
    const cx = wld.mode === 'car' ? wld.cur.x : wld.P.x, cz = wld.mode === 'car' ? wld.cur.z : wld.P.z;
    for (const p of wld.traffic.peds) if (p.down > 0 && p.rig.root.visible && Math.abs(p.x - cx) < 80 && Math.abs(p.z - cz) < 80) downPool(p, p.x, p.z, dt * 0.06);
    for (const o of wld.heat.officers) if (o.down > 0 && Math.abs(o.x - cx) < 80 && Math.abs(o.z - cz) < 80) downPool(o, o.x, o.z, dt * 0.06);
    // Mane's feet: wet from a pool, a splash on the street, a gushing hydrant, or a swim
    if (wld.mode === 'foot') {
      if (wld.swimming) wld.feetWet = 12;
      else if (wld.wetPrints.wetAt(wld.P.x, wld.P.z) > 0.3 || wld.water.wetAt(wld.P.x, wld.P.z) || geysers.some((g) => Math.hypot(g.x - wld.P.x, g.z - wld.P.z) < 2.5)) wld.feetWet = 10;
      const moved = Number.isNaN(lastFX) ? 0 : Math.hypot(wld.P.x - lastFX, wld.P.z - lastFZ);
      if (moved < 3 && wld.P.grounded && !wld.swimming) stepAcc += moved;
      if (stepAcc > 0.7) {
        stepAcc = 0; footSide = -footSide;
        if (wld.feetWet > 0) {
          const yw = Math.atan2(wld.P.vx, wld.P.vz) || wld.P.yaw, sx = Math.cos(yw) * 0.13 * footSide, sz = -Math.sin(yw) * 0.13 * footSide;
          wld.wetPrints.step(wld.P.x + sx, groundAtCurb(wld.P.x + sx, wld.P.z + sz), wld.P.z + sz, yw, 0.3 + 0.7 * Math.min(1, wld.feetWet / 10));
          wld.feetWet--;
        }
      }
    }
    lastFX = wld.P.x; lastFZ = wld.P.z;
    // tires through a pool: the rear wheels lay down two damp stripes for 25 m or so, fading
    if (wld.wetPrints.poolCount || wld.mode === 'car') {
      const rides: { o: object; x: number; z: number; yaw: number; L: number; W: number }[] = [];
      if (wld.mode === 'car' && !isBoat(wld.cur.model.style.kind) && wld.cur.y < 2) rides.push({ o: wld.cur, x: wld.cur.x, z: wld.cur.z, yaw: wld.cur.yaw, L: wld.cur.model.length, W: wld.cur.model.width });
      if (wld.wetPrints.poolCount) for (const c of wld.traffic.cars) if (Math.abs(c.x - cx) < 50 && Math.abs(c.z - cz) < 50) rides.push({ o: c, x: c.x, z: c.z, yaw: c.yaw, L: c.model.length, W: c.model.width });
      for (const r of rides) {
        let w = tireWet.get(r.o);
        if (wld.wetPrints.wetAt(r.x, r.z) > 0.3 || wld.wetPrints.wetAt(r.x - Math.sin(r.yaw) * r.L * 0.3, r.z - Math.cos(r.yaw) * r.L * 0.3) > 0.3) { if (!w) { w = { x: r.x, z: r.z, wet: 0 }; tireWet.set(r.o, w); } w.wet = 25; }
        if (!w || w.wet <= 0) continue;
        const d = Math.hypot(r.x - w.x, r.z - w.z);
        if (d > 5) { w.x = r.x; w.z = r.z; continue; } // a teleport or a respawn
        if (d < 0.6) continue;
        const fx = Math.sin(r.yaw), fz = Math.cos(r.yaw), bx = r.x - fx * r.L * 0.32, bz = r.z - fz * r.L * 0.32, a = Math.min(1, w.wet / 25);
        for (const sd of [-1, 1]) { const tx = bx + fz * r.W * 0.4 * sd, tz = bz - fx * r.W * 0.4 * sd; wld.wetPrints.track(tx, groundAtCurb(tx, tz), tz, r.yaw, 0.22, d + 0.05, a * 0.9); }
        w.wet -= d; w.x = r.x; w.z = r.z;
      }
    }
    wld.wetPrints.update(dt);
  }
  // ---------- litter in the wind of whatever goes by fast: your ride, traffic, police, and Mane himself at a sprint
  const gusts: Gust[] = [];
  function litterStep(dt: number) {
    if (!wld.streetLitter) return;
    gusts.length = 0;
    const cx = wld.mode === 'car' ? wld.cur.x : wld.P.x, cz = wld.mode === 'car' ? wld.cur.z : wld.P.z;
    if (wld.mode === 'car' && !isBoat(wld.cur.model.style.kind) && wld.cur.y < 2) { const v = wld.cur.v; gusts.push({ x: wld.cur.x, z: wld.cur.z, vx: Math.sin(wld.cur.yaw) * v, vz: Math.cos(wld.cur.yaw) * v, r: 2.6 + Math.abs(v) * 0.08 }); }
    else if (wld.mode === 'foot') gusts.push({ x: wld.P.x, z: wld.P.z, vx: wld.P.vx, vz: wld.P.vz, r: 0.8 });
    else if (wld.mode === 'board') gusts.push({ x: wld.sk.x, z: wld.sk.z, vx: Math.sin(wld.sk.yaw) * wld.sk.v, vz: Math.cos(wld.sk.yaw) * wld.sk.v, r: 0.9 });
    for (const c of wld.traffic.cars) if (c.speed > 6 && Math.abs(c.x - cx) < 60 && Math.abs(c.z - cz) < 60) gusts.push({ x: c.x, z: c.z, vx: Math.sin(c.yaw) * c.speed, vz: Math.cos(c.yaw) * c.speed, r: 2.4 + c.speed * 0.07 });
    for (const u of wld.heat.units) if (Math.abs(u.v) > 6 && Math.abs(u.x - cx) < 60 && Math.abs(u.z - cz) < 60) gusts.push({ x: u.x, z: u.z, vx: Math.sin(u.yaw) * u.v, vz: Math.cos(u.yaw) * u.v, r: 2.6 + Math.abs(u.v) * 0.07 });
    wld.streetLitter.update(dt, cx, cz, gusts);
  }
  // ---------- a blaster hitting a tree: a dark wet splotch on the bark that dries over half a minute, and leaves
  // knocked loose from the crown (a splash charge brings a lot down)
  const BARK_MAX = lowSpec ? 20 : 48;
  const barkMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 10), new THREE.MeshStandardMaterial({ color: '#100c08', roughness: 0.15, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), BARK_MAX);
  barkMesh.count = 0; barkMesh.frustumCulled = false; wld.scene.add(barkMesh);
  const barks: { x: number; y: number; z: number; nx: number; nz: number; s: number; t: number }[] = []; wld.barks = barks;
  let barkDirty = false;
  // the FLOOD STAGE's torpedo: a burst like a water main, a ring of splashes round it, a geyser up the middle
  wld.booms = 0;
  wld.water.onBoom = (x, y, z, r) => {
    wld.booms++;
    wld.burstAt(x, y, z, r);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; wld.water.burst(x + Math.cos(a) * r * 0.6, y, z + Math.sin(a) * r * 0.6, 1.2); }
    wld.water.jet(x, Math.max(heightAt(x, z), y), z, 40, 9, 2.4, 0.11);
    wld.shake = Math.max(wld.shake, Math.max(0.1, 0.45 - Math.hypot(x - wld.P.x, z - wld.P.z) * 0.012));
  };
  wld.water.onBlock = (x, y, z, vx, vz, big) => {
    const t = wld.C.treeAt(x, z); if (!t) return;
    if (big) { wld.streetLitter?.drop(t.x, t.z, 6, 3, lowSpec ? 8 : 14); return; }
    if (Math.random() < 0.05) wld.streetLitter?.drop(t.x, t.z, 6, 2.5, 1);
    if (!t.tree || y > 3) return;
    // where the drop came from, on the trunk's face toward it
    let nx = x - t.x, nz = z - t.z; const l = Math.hypot(nx, nz);
    if (l < 1e-3) { const lv = Math.hypot(vx, vz) || 1; nx = -vx / lv; nz = -vz / lv; } else { nx /= l; nz /= l; }
    // a stream keeps hitting the same spot: grow that splotch instead of piling up new ones
    for (const b of barks) if (Math.abs(b.y - y) < 0.25 && Math.hypot(b.x - (t.x + nx * t.tree), b.z - (t.z + nz * t.tree)) < 0.12) { b.s = Math.min(t.tree * 0.9, b.s + 0.01); b.t = 30; barkDirty = true; return; }
    if (barks.length >= BARK_MAX) barks.shift();
    barks.push({ x: t.x + nx * (t.tree + 0.012), y, z: t.z + nz * (t.tree + 0.012), nx, nz, s: 0.06 + Math.random() * 0.04, t: 30 });
    barkDirty = true;
  };
  const barkO = new THREE.Object3D();
  function barkStep(dt: number) {
    if (!barks.length && !barkDirty) return;
    for (let i = barks.length - 1; i >= 0; i--) { barks[i].t -= dt; if (barks[i].t <= 0) barks.splice(i, 1); }
    barks.forEach((b, i) => {
      const f = Math.min(1, b.t / 10); // drying from the edges in
      barkO.position.set(b.x, b.y, b.z); barkO.lookAt(b.x + b.nx, b.y, b.z + b.nz); barkO.scale.set(b.s * f, b.s * 1.4 * f, 1); barkO.updateMatrix();
      barkMesh.setMatrixAt(i, barkO.matrix);
    });
    barkMesh.count = barks.length; barkMesh.instanceMatrix.needsUpdate = true; barkDirty = false;
  }
  // Mane's bat (or a punch, crates only) breaking what's in front of him: true if something broke
  function breakNear(x: number, z: number, r: number, bat: boolean, dx: number, dz: number) {
    const got = wld.C.smash(x, z, r, (s) => s.kind === 'crate' || (bat && (s.kind === 'can' || s.kind === 'meter' || s.kind === 'hydrant')));
    for (const sp of got) breakProp(sp, dx, dz, bat ? 6 : 4);
    if (got.length) { wld.shake = Math.max(wld.shake, 0.12); if (got.some((g) => g.kind !== 'crate')) wld.addHeat(0.5); }
    return got.length > 0;
  }
  // ---------- produce crates: the stack bursts into loose slats that scatter and lie there with the trash
  const PLANK = plankModel(), PLANK_M = plankMaterial();
  function smashCrate(sp: Soft, dx: number, dz: number, v: number) {
    for (const [im, i] of sp.parts) { im.getMatrixAt(i, tmpM4); tmpM4.scale(new THREE.Vector3(0, 0, 0)); im.setMatrixAt(i, tmpM4); im.instanceMatrix.needsUpdate = true; }
    const n = lowSpec ? 8 : 14;
    for (let k = 0; k < n; k++) {
      const sp2 = v * (0.2 + Math.random() * 0.4), m = new THREE.Mesh(PLANK, PLANK_M); m.castShadow = !lowSpec;
      addCanJunk(m, sp.x + (Math.random() - 0.5) * 0.8, sp.z + (Math.random() - 0.5) * 0.8, 0.2 + Math.random() * 0.7,
        dx * sp2 + (Math.random() - 0.5) * 4, 2 + Math.random() * 3.5, dz * sp2 + (Math.random() - 0.5) * 4, 0.02);
    }
    // a few of the cabbages and oranges roll out too (the trash models' paper balls and the box stand in)
    for (let k = 0; k < (lowSpec ? 3 : 6); k++) { const t = TRASH[k % 2 ? 6 : 1]; addCanJunk(new THREE.Mesh(t.g, t.m), sp.x, sp.z, 0.4, dx * v * 0.3 + (Math.random() - 0.5) * 3, 1.5 + Math.random() * 2, dz * v * 0.3 + (Math.random() - 0.5) * 3, 0.05); }
    Sound.sfx('crash', 0.3, 1.6 + Math.random() * 0.2); Sound.sfx('tonk', 0.35, 1.4);
  }
  // ---------- a trash can hit by a ride: the lid pops off and flies, the trash sprays out the way the ride was going and
  // lies in the street a while (up to CAN_JUNK_MAX pieces in the city at once; the oldest go first)
  const canJunk: { m: THREE.Mesh; vx: number; vy: number; vz: number; t: number; rest: boolean; h: number }[] = []; wld.canJunk = canJunk;
  const TRASH = trashModels(), LID = lidModel(), CAN_JUNK_MAX = lowSpec ? 60 : 160;
  const tmpCol = new THREE.Color(), tmpM4 = new THREE.Matrix4();
  function addCanJunk(m: THREE.Mesh, x: number, z: number, y: number, vx: number, vy: number, vz: number, h: number) {
    m.position.set(x, y, z); m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); wld.scene.add(m);
    canJunk.push({ m, vx, vy, vz, t: 0, rest: false, h });
    while (canJunk.length > CAN_JUNK_MAX) { const o = canJunk.shift()!; wld.scene.remove(o.m); if (o.m.geometry === LID) (o.m.material as THREE.Material).dispose(); }
  }
  function spillCan(sp: Soft, v: number, dx: number, dz: number) {
    const [lidIm, li] = sp.parts[1] ?? [];
    let tint = '#1c1d20';
    if (lidIm) {
      lidIm.getMatrixAt(li!, tmpM4); tmpM4.scale(new THREE.Vector3(0, 0, 0)); lidIm.setMatrixAt(li!, tmpM4); lidIm.instanceMatrix.needsUpdate = true; // the lid on the can is gone
      const [canIm, ci] = sp.parts[0]; if (canIm.instanceColor) { canIm.getColorAt(ci, tmpCol); tint = '#' + tmpCol.getHexString(); }
    }
    // the lid: up and away, spinning, a little off to one side
    const side = Math.random() < 0.5 ? -1 : 1, lm = new THREE.Mesh(LID, new THREE.MeshStandardMaterial({ color: tint, roughness: 0.5, metalness: 0.4 }));
    lm.castShadow = !lowSpec;
    addCanJunk(lm, sp.x, sp.z, 1.0, dx * v * 0.6 + dz * side * 2, 4 + v * 0.15, dz * v * 0.6 - dx * side * 2, 0.08);
    // the trash: a spray of paper, cups, a bag, a bottle, a box
    const n = lowSpec ? 12 : 20;
    for (let k = 0; k < n; k++) {
      const t = TRASH[Math.floor(Math.random() * TRASH.length)], sp2 = v * (0.25 + Math.random() * 0.45);
      addCanJunk(new THREE.Mesh(t.g, t.m), sp.x + (Math.random() - 0.5) * 0.4, sp.z + (Math.random() - 0.5) * 0.4, 0.5 + Math.random() * 0.5,
        dx * sp2 + (Math.random() - 0.5) * 3.5, 1.5 + Math.random() * 3, dz * sp2 + (Math.random() - 0.5) * 3.5, 0.05);
    }
    Sound.sfx('clang', 0.4, 1.25);
  }
  function canJunkStep(dt: number) {
    for (let i = canJunk.length - 1; i >= 0; i--) {
      const q = canJunk[i]; q.t += dt;
      if (!q.rest) {
        q.vy -= 18 * dt; q.m.position.x += q.vx * dt; q.m.position.y += q.vy * dt; q.m.position.z += q.vz * dt;
        q.m.rotation.x += q.vx * dt * 2; q.m.rotation.z += q.vz * dt * 2;
        if (q.m.position.y < q.h) {
          q.m.position.y = q.h; q.vy *= -0.25; q.vx *= 0.5; q.vz *= 0.5;
          if (Math.abs(q.vy) < 0.6 && Math.hypot(q.vx, q.vz) < 0.4) { q.rest = true; q.m.rotation.x = q.m.geometry === LID ? 0 : Math.PI / 2 * Math.round(q.m.rotation.x / (Math.PI / 2)); q.m.rotation.z = 0; }
        }
      }
      // it lies there a while (45 s), then it's swept up
      if (q.t > 45) { wld.scene.remove(q.m); if (q.m.geometry === LID) (q.m.material as THREE.Material).dispose(); canJunk.splice(i, 1); }
    }
  }
  const wrM = new THREE.Matrix4(), wrR = new THREE.Matrix4(), wrA = new THREE.Vector3(); wld.wrM = wrM; wld.wrR = wrR; wld.wrA = wrA;
}
