// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import * as THREE from 'three';
import { surfaceY } from '../terrain';
import { footprint } from '../realtraffic';
import { bridgeOpen, onDeck } from '../bridge';
import { Sound } from '../sound';
import { type Car } from '../traffic';
import { type CarModel } from '../models';
import { SIDEWALK } from '../layout';
import { flash } from '../city';
import { FAMILY_NAMES, isBoat, isTwo } from '../vehicles';
import { CAT_NAMES, COLLECTIBLE, specOf } from '../roster';
import { type World, $, writeSave, lowSpec, type Veh, type Panel, RIDE_TIPS } from './ctx';

export function installDamage(wld: World) {
  wld.feelHit = feelHit; wld.dentAt = dentAt; wld.panelStep = panelStep; wld.bumperStep = bumperStep; wld.shoveParked = shoveParked; wld.slideStep = slideStep; wld.knockCar = knockCar; wld.plantWheels = plantWheels; wld.damage = damage; wld.flatTire = flatTire; wld.blow = blow; wld.blastStep = blastStep; wld.repair = repair; wld.footDust = footDust; wld.dustStep = dustStep; wld.footLand = footLand; wld.tireSmoke = tireSmoke; wld.smokeStep = smokeStep; wld.doorPos = doorPos; wld.enterCar = enterCar; wld.exitCar = exitCar; wld.pushOut = pushOut;
  // ---------- crash feel: a beat of hit-stop, a shake as big as the hit, dents where it landed, a bumper that
  // comes loose, and rides that get shoved and spun instead of stopping dead
  wld.hitStop = 0; let hitStopCd = 0;
  const camKick = new THREE.Vector3(); wld.camKick = camKick;
  // force 0..1; (nx, nz) the way the hit pushed (the camera jolts that way)
  function feelHit(force: number, nx = 0, nz = 0) {
    wld.shake = Math.max(wld.shake, force);
    const now = performance.now();
    if (force > 0.25 && now > hitStopCd) { wld.hitStop = Math.max(wld.hitStop, 0.03 + force * 0.07); hitStopCd = now + 300; }
    camKick.x += nx * force * 0.5; camKick.z += nz * force * 0.5; camKick.y -= force * 0.2;
  }
  // crumple the body around a spot (world x, z), pushed along (nx, nz), k 0..1 how hard
  const dM = new THREE.Matrix4(), dP = new THREE.Vector3(), dN = new THREE.Vector3(), dA = new THREE.Vector3(), dB = new THREE.Vector3(), dC = new THREE.Vector3();
  function dentAt(v: Veh, wx: number, wz: number, nx: number, nz: number, k: number, ly = 0.7, ny = 0) {
    const kind = v.model.style.kind;
    if (k <= 0.03 || isBoat(kind)) return;
    const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw), fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    const dx = wx - v.x, dz = wz - v.z, lx = dx * rx + dz * rz, lz = dx * fx + dz * fz;
    // a few bits of trim and glass fly off
    for (let i = 0; i < (lowSpec ? 3 : 6) * Math.min(1, k * 2 + 0.3); i++) {
      const m = new THREE.Mesh(wld.bitG, wld.bitMs[i % 2]); m.position.set(wx, 0.5 + Math.random() * 0.7, wz); wld.scene.add(m);
      wld.bits.push({ m, vx: nx * (2 + Math.random() * 3) + (Math.random() - 0.5) * 3, vy: 1.5 + Math.random() * 3, vz: nz * (2 + Math.random() * 3) + (Math.random() - 0.5) * 3, t: 0 });
    }
    if (isTwo(kind)) return;
    // which end took it: enough hits there and the bumper hangs loose, more and it falls off
    const e = (v.ends ??= [0, 0]), end = lz >= 0 ? 0 : 1;
    if (Math.abs(lz) > v.model.length * 0.28) {
      e[end] += k * 30;
      if (!v.bumper && e[end] > 20) looseBumper(v, end ? -1 : 1);
      else if (v.bumper && v.bumper.end === (end ? -1 : 1) && e[end] > 52) dropBumper(v);
      // past that the hood (or the trunk lid) springs open and rattles, and one more big one tears it off
      const pn = (v.panels ??= [null, null, null])[end];
      if (!pn && e[end] > 38) springPanel(v, end as 0 | 1);
      else if (pn && !pn.gone && e[end] > 75) tearPanel(v, pn);
    } else if (Math.abs(lx) > v.model.width * 0.3 && lx > 0 && Math.abs(lz) < v.model.length * 0.3) {
      // the driver's side (+x): the door's knocked off its latch, then off its hinges
      v.sideHits = (v.sideHits ?? 0) + k * 30;
      const pn = (v.panels ??= [null, null, null])[2];
      if (!pn && v.sideHits > 40) springPanel(v, 2);
      else if (pn && !pn.gone && v.sideHits > 80) tearPanel(v, pn);
    }
    const R = 0.75 + k * 0.6, depth = Math.min(0.2, 0.05 + k * 0.16);
    const nlx = nx * rx + nz * rz, nlz = nx * fx + nz * fz;
    const skip = new Set<THREE.Object3D>([...v.model.wheels, v.door]); if (v.bumper) skip.add(v.bumper.g);
    for (const pn of v.panels ?? []) if (pn) { skip.add(pn.g); if (pn.bay) skip.add(pn.bay); }
    v.model.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || (mesh as unknown as THREE.InstancedMesh).isInstancedMesh) return;
      for (let q: THREE.Object3D | null = o; q && q !== v.model.root; q = q.parent) if (skip.has(q)) return;
      const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
      if (!pos || pos.count > 60000) return;
      // the mesh's own copy of its shape (models can share geometry)
      if (!mesh.userData.dentOwn) {
        mesh.geometry = mesh.geometry.clone(); mesh.userData.dentOwn = true;
        const n0 = mesh.geometry.getAttribute('normal');
        mesh.userData.dent0 = [(mesh.geometry.getAttribute('position').array as Float32Array).slice(), n0 ? (n0.array as Float32Array).slice() : null];
        dented.add(v);
      }
      const g = mesh.geometry, P_ = g.getAttribute('position') as THREE.BufferAttribute, N_ = g.getAttribute('normal') as THREE.BufferAttribute | undefined;
      // from the car's frame into the mesh's
      dM.identity(); for (let q: THREE.Object3D | null = o; q && q !== v.model.root; q = q.parent) { q.updateMatrix(); dM.premultiply(q.matrix); }
      const inv = dM.clone().invert();
      dP.set(lx, ly, lz).applyMatrix4(inv); dN.set(nlx, ny, nlz).transformDirection(inv);
      const moved: number[] = [];
      for (let i = 0; i < P_.count; i++) {
        const ax = P_.getX(i) - dP.x, ay = (P_.getY(i) - dP.y) * 0.75, az = P_.getZ(i) - dP.z;
        const d = Math.sqrt(ax * ax + ay * ay + az * az);
        if (d >= R) continue;
        const f = (1 - d / R) ** 2 * depth * (0.8 + Math.random() * 0.4);
        P_.setXYZ(i, P_.getX(i) + dN.x * f, P_.getY(i) - f * 0.25 + (ny ? dN.y * f : 0), P_.getZ(i) + dN.z * f);
        moved.push(i);
      }
      if (!moved.length) return;
      P_.needsUpdate = true;
      // the crumpled faces catch the light flat (non-indexed bodies: each triangle is three verts in a row)
      if (N_ && !g.index) {
        const tri = new Set(moved.map((i) => i - (i % 3)));
        for (const t of tri) {
          dA.fromBufferAttribute(P_, t); dB.fromBufferAttribute(P_, t + 1); dC.fromBufferAttribute(P_, t + 2);
          dB.sub(dA); dC.sub(dA); dB.cross(dC).normalize();
          for (let j = 0; j < 3; j++) N_.setXYZ(t + j, dB.x, dB.y, dB.z);
        }
        N_.needsUpdate = true;
      }
    });
  }
  const dented = new Set<Veh>();
  // the body shop: dents out, bumper back on
  function undent(v: Veh) {
    v.ends = [0, 0]; v.sideHits = 0;
    if (v.bumper) { v.bumper.g.removeFromParent(); v.bumper = null; }
    for (const pn of v.panels ?? []) if (pn) {
      if (pn.home) { // a real part back on its hinge
        const at = junk.findIndex((j) => j.m === pn.plate); if (at >= 0) junk.splice(at, 1);
        pn.plate.removeFromParent(); pn.home.parent.add(pn.plate); pn.plate.position.copy(pn.home.pos); pn.plate.rotation.copy(pn.home.rot);
        if (pn.end === 2) { v.door.visible = false; v.door.rotation.y = 0; }
        continue;
      }
      if (pn.end === 2) { if (pn.plate.parent !== v.door) { pn.plate.removeFromParent(); v.door.add(pn.plate); pn.plate.position.set(0.03, 0, -0.52); pn.plate.rotation.set(0, 0, 0); } v.door.visible = false; v.door.rotation.y = 0; }
      else { pn.g.removeFromParent(); pn.bay?.removeFromParent(); if (pn.plate.parent && pn.plate.parent !== pn.g) pn.plate.removeFromParent(); }
    }
    v.panels = [null, null, null];
    if (!dented.has(v)) return;
    dented.delete(v);
    v.model.root.traverse((o) => {
      const m = o as THREE.Mesh, d0 = m.userData?.dent0 as [Float32Array, Float32Array | null] | undefined;
      if (!d0) return;
      (m.geometry.getAttribute('position').array as Float32Array).set(d0[0]); m.geometry.getAttribute('position').needsUpdate = true;
      const n = m.geometry.getAttribute('normal'); if (n && d0[1]) { (n.array as Float32Array).set(d0[1]); n.needsUpdate = true; }
    });
  }
  const bumperM = new THREE.MeshStandardMaterial({ color: '#2a2a2e', roughness: 0.6 });
  function looseBumper(v: Veh, end: 1 | -1) {
    const W = v.model.width, L = v.model.length, side = Math.random() < 0.5 ? 1 : -1;
    const g = new THREE.Group();
    g.position.set(side * (W / 2 - 0.12), 0.42, end * (L / 2 + 0.05));
    const bar = new THREE.Mesh(new THREE.BoxGeometry(W * 0.9, 0.2, 0.16), v.paint ?? bumperM); bar.castShadow = true;
    bar.position.set(-side * W * 0.45, 0, 0); g.add(bar);
    g.userData.side = side;
    v.model.root.add(g);
    v.bumper = { g, end, a: 0.3, av: -2 };
    Sound.sfx('clang', 0.5, 0.75);
  }
  // ---------- hood, trunk lid and driver's door: sprung open on their hinges and rattling, then torn off into the street
  const bayM = new THREE.MeshStandardMaterial({ color: '#16171a', roughness: 0.8, metalness: 0.3 });
  const panelRay = new THREE.Raycaster();
  // the height of the body's top at a spot along it (local z), from above
  function bodyTop(v: Veh, lz: number) {
    const root = v.model.root, keep = [root.position.clone(), root.rotation.clone()];
    root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.updateMatrixWorld(true);
    panelRay.set(new THREE.Vector3(0, 5, lz), new THREE.Vector3(0, -1, 0));
    const skip = new Set<THREE.Object3D>([...v.model.wheels, v.door]);
    const hits = panelRay.intersectObject(root, true).filter((h) => { for (let q: THREE.Object3D | null = h.object; q; q = q.parent) if (skip.has(q)) return false; return (h.object as THREE.Mesh).isMesh; });
    root.position.copy(keep[0] as THREE.Vector3); root.rotation.copy(keep[1] as THREE.Euler); root.updateMatrixWorld(true);
    return hits.length ? hits[0].point.y : 0.95;
  }
  function springPanel(v: Veh, end: 0 | 1 | 2) {
    const L = v.model.length, W = v.model.width;
    let pn: Panel;
    const part = end === 2 ? v.realDoor : end === 0 ? v.model.parts?.hood : v.model.parts?.trunk;
    const home = part?.parent ? { parent: part.parent, pos: part.position.clone(), rot: part.rotation.clone() } : undefined;
    if (end === 2) {
      // the driver's door: the one that swings open to get in, now hanging open
      v.door.visible = true;
      pn = { g: v.door, plate: v.realDoor ?? v.door.children[0], end, a: 0.5, av: 2, gone: false, home };
    } else if (part) {
      // the 2027 cars: the real hood or trunk lid swings on its own hinge (the bay under it is built in)
      pn = { g: part, plate: part, end, a: 0.35, av: 3, gone: false, home };
    } else {
      // a lid in the paint color, hinged at the windshield (hood) or the rear glass (trunk), with the dark bay under it
      const s = end === 0 ? 1 : -1, hinge = s * L * 0.2, tip = s * (L / 2 - 0.12), len = Math.abs(tip - hinge);
      const y = bodyTop(v, (hinge + tip) / 2);
      const g = new THREE.Group(); g.position.set(0, y + 0.02, hinge);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(W * 0.84, 0.04, len), v.paint ?? bumperM); plate.position.set(0, 0, s * len / 2); plate.castShadow = true; g.add(plate);
      const bay = new THREE.Mesh(new THREE.BoxGeometry(W * 0.8, 0.03, len * 0.95), bayM); bay.position.set(0, y + 0.005, (hinge + tip) / 2);
      v.model.root.add(bay, g);
      pn = { g, plate, end, a: 0.35, av: 3, gone: false, bay };
    }
    (v.panels ??= [null, null, null])[end] = pn;
    Sound.sfx('clang', 0.45, 0.9);
  }
  function tearPanel(v: Veh, pn: Panel) {
    pn.gone = true;
    v.model.root.updateMatrixWorld(true);
    const m = pn.plate; wld.scene.attach(m);
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), sp = Math.abs(v.v), rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw);
    const out = pn.end === 2 ? 3 : 0; // a door goes out to the side
    junk.push({ m, vx: fx * v.v * 0.7 + rx * out + (Math.random() - 0.5) * 2, vy: 3.5 + sp * 0.12, vz: fz * v.v * 0.7 + rz * out + (Math.random() - 0.5) * 2, w: (Math.random() - 0.5) * 10, t: 0 });
    while (junk.length > 8) { const j = junk.shift()!; wld.scene.remove(j.m); }
    if (pn.end === 2) { v.door.rotation.y = 0; }
    Sound.sfx('clang', 0.8, 0.5); Sound.sfx('crash', 0.35, 1.3);
    if (wld.mode === 'car' && wld.cur === v) wld.toast(pn.end === 0 ? 'THERE GOES THE HOOD' : pn.end === 1 ? 'LOST THE TRUNK LID' : 'THERE GOES THE DOOR', 'THE SUDS CAN PUT IT BACK ON', 1300);
  }
  function panelStep(dt: number) {
    for (const v of wld.vehicles) if (v.realDoor && v.realDoor.parent === v.door.parent) v.realDoor.rotation.y = v.door.visible ? v.door.rotation.y : 0;
    for (const v of wld.vehicles) for (const pn of v.panels ?? []) {
      if (!pn || pn.gone) continue;
      const moving = wld.mode === 'car' && wld.cur === v ? Math.abs(v.v) : 0;
      // flaps on its hinge: bumps shake it, braking throws it forward, speed pushes it back down (the wind)
      const rest = pn.end === 2 ? 0.55 : 0.3 - Math.min(0.2, moving * 0.008);
      pn.av += (-(pn.a - rest) * 30 - pn.av * 2.4 + (Math.random() - 0.5) * moving * 5 - (v.pv ?? 0) * 8) * dt;
      pn.a = Math.max(0.05, Math.min(pn.end === 2 ? 1.2 : 0.9, pn.a + pn.av * dt));
      if (pn.end === 2) { if (v.doorOpen <= 0 && !wld.bust.on && !wld.jack) { v.door.visible = true; v.door.rotation.y = -pn.a; } }
      else pn.g.rotation.x = (pn.end === 0 ? -1 : 1) * pn.a;
    }
  }
  const junk: { m: THREE.Object3D; vx: number; vy: number; vz: number; w: number; t: number }[] = []; wld.junk = junk;
  function dropBumper(v: Veh) {
    const b = v.bumper; if (!b) return;
    v.bumper = null;
    const bar = b.g.children[0];
    v.model.root.updateMatrixWorld(true);
    wld.scene.attach(bar); b.g.removeFromParent();
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    junk.push({ m: bar, vx: fx * v.v * 0.6 + (Math.random() - 0.5) * 2, vy: 2.5, vz: fz * v.v * 0.6 + (Math.random() - 0.5) * 2, w: (Math.random() - 0.5) * 8, t: 0 });
    while (junk.length > 6) { const j = junk.shift()!; wld.scene.remove(j.m); }
    Sound.sfx('clang', 0.7, 0.6);
    if (wld.mode === 'car' && wld.cur === v) wld.toast('LOST A BUMPER', 'THE SUDS CAN PUT IT BACK ON', 1300);
  }
  function bumperStep(dt: number) {
    for (const v of wld.vehicles) {
      const b = v.bumper; if (!b) continue;
      const moving = wld.mode === 'car' && wld.cur === v ? Math.abs(v.v) : 0;
      // hangs off one corner on springs: the road shakes it, braking and pulling away swing it
      b.av += (-(b.a - 0.32) * 26 - b.av * 2.2 + (Math.random() - 0.5) * moving * 4 - (v.pv ?? 0) * b.end * 9) * dt;
      b.a = Math.max(0.04, Math.min(0.95, b.a + b.av * dt));
      b.g.rotation.z = (b.g.userData.side as number) * b.a;
    }
    for (let i = junk.length - 1; i >= 0; i--) {
      const j = junk[i]; j.t += dt;
      if (j.m.position.y > 0.1 || j.vy > 0) {
        j.vy -= 18 * dt; j.m.position.x += j.vx * dt; j.m.position.y += j.vy * dt; j.m.position.z += j.vz * dt; j.m.rotation.y += j.w * dt; j.m.rotation.z += j.w * 0.4 * dt;
        if (j.m.position.y <= 0.1) { j.m.position.y = 0.1; j.vy = Math.abs(j.vy) > 3 ? -j.vy * 0.25 : 0; j.vx *= 0.5; j.vz *= 0.5; j.w *= 0.4; j.m.rotation.z = 0; j.m.rotation.x = 0; }
      } else { j.vx *= Math.exp(-dt * 4); j.vz *= Math.exp(-dt * 4); j.m.position.x += j.vx * dt; j.m.position.z += j.vz * dt; }
      // a part flying into traffic knocks over whoever it hits
      if (Math.hypot(j.vx, j.vz) > 4 && j.m.position.y < 1.6) for (const p of wld.traffic.peds) if (p.down <= 0 && p.rig.root.visible && Math.abs(p.x - j.m.position.x) < 0.7 && Math.abs(p.z - j.m.position.z) < 0.7) { wld.traffic.knock(p, j.m.position.x - j.vx, j.m.position.z - j.vz, 'car'); wld.knockOut(p); wld.react(p.x, p.z, p, wld.SLAP_REACT); j.vx *= 0.5; j.vz *= 0.5; }
      if (j.t > 25) { wld.scene.remove(j.m); junk.splice(i, 1); }
    }
  }
  // a parked ride shoved by a crash: it slides and turns, scrubbing to a stop, and it can't go through walls
  const slides = new Map<Veh, { vx: number; vz: number; w: number }>(); wld.slides = slides;
  function shoveParked(v: Veh, dvx: number, dvz: number, w: number) {
    const s = slides.get(v) ?? { vx: 0, vz: 0, w: 0 };
    s.vx += dvx; s.vz += dvz; s.w += w; slides.set(v, s);
  }
  function slideStep(dt: number) {
    for (const [v, s] of slides) {
      if (wld.mode === 'car' && wld.cur === v) { slides.delete(v); continue; }
      v.x += s.vx * dt; v.z += s.vz * dt; v.yaw -= s.w * dt;
      const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), half = v.model.length / 2 - 0.95;
      for (const a of [half, -half]) {
        const p = { x: v.x + fx * a, z: v.z + fz * a }, ox = p.x, oz = p.z;
        const r = wld.C.resolve(p, isTwo(v.model.style.kind) ? 0.5 : 1.05, v.y + wld.liftOf(v.model.root, v.x, v.z));
        if (r.hit) { v.x += p.x - ox; v.z += p.z - oz; const vn = s.vx * r.nx + s.vz * r.nz; if (vn < 0) { s.vx -= 1.3 * vn * r.nx; s.vz -= 1.3 * vn * r.nz; } }
      }
      const k = Math.exp(-dt * 2.4); s.vx *= k; s.vz *= k; s.w *= Math.exp(-dt * 2.8);
      if (Math.hypot(s.vx, s.vz) < 0.15 && Math.abs(s.w) < 0.05) slides.delete(v);
    }
  }
  // a car in traffic knocked by Mane's ride: it slides and spins off its lane, sits a moment, then rejoins
  function knockCar(c: Car, dvx: number, dvz: number, w: number) {
    const k = c.kick ?? { vx: 0, vz: 0, w: 0, t: 0 };
    k.vx += dvx; k.vz += dvz; k.w += w; k.t = 1.2; c.kick = k;
    c.speed = 0; c.hold = Math.max(c.hold, 2.5);
  }
  // the body leans on its springs but the tires stay on the road
  function plantWheels(v: Veh, rest = false) {
    const kind = v.model.style.kind;
    if (isTwo(kind) || isBoat(kind)) return;
    const pb = rest ? 0 : (v.model.root.userData.pBody as number | undefined) ?? 0, sr = rest ? 0 : Math.sin(v.roll), sp = Math.sin(pb);
    v.model.wheels.forEach((w, i) => {
      const flatK = i === v.flat ? 0.72 : 1;
      const by = (w.userData.by as number | undefined) ?? (w.userData.by = w.position.y / flatK);
      w.position.y = by * flatK - w.position.x * sr + w.position.z * sp - (v.hy ? (w.position.z > 0 ? v.hy.f : v.hy.r) : 0); // (the hydraulics lift the body, not the wheels)
    });
  }

  // ---------- car damage: dents and duller paint, smoke from the hood, flats, and an engine that finally quits
  // quiet: a car Mane isn't in (no toasts for it)
  function damage(v: Veh, n: number, quiet = false) {
    if (v.dead || v.model.root.userData.selfDriven) return; // NINO's cart (activation.ts) shrugs it off
    const was = v.dmg;
    v.dmg = Math.min(100, v.dmg + n);
    if (v.paint) { v.paint.color.copy(v.paintBase).lerp(new THREE.Color('#5a5650'), v.dmg / 260); v.paint.roughness = 0.3 + v.dmg / 200; }
    if (was < 40 && v.dmg >= 40 && !quiet) wld.toast('SHE\'S SMOKING', 'GET IT FIXED AT A MANE ST SUDS, OR GRAB ANOTHER RIDE', 1600);
    if (v.dmg >= 100) {
      v.dead = true; v.v *= 0.5;
      if (quiet) { if (!burnt.has(v)) cook.set(v, 1.8 + Math.random() * 2.2); return; }
      Sound.sfx('crash', 0.6, 0.7); Sound.engine(false);
      // a wrecked engine cooks for a few seconds, pouring black smoke, then the radiator blows
      if (!burnt.has(v)) { cook.set(v, 5); wld.toast('SHE\'S GONNA BLOW!', 'THE RADIATOR IS ABOUT TO GO. GET OUT AND BACK UP!', 2600); }
      else wld.toast('ENGINE\'S DONE', v.home ? 'UNCLE T WILL HAVE BIG BLUE TOWED BACK TO THE PIT. GRAB ANOTHER RIDE.' : 'THIS ONE ISN\'T GOING ANYWHERE. GRAB ANOTHER RIDE.', 2600);
    }
  }
  function flatTire(v: Veh, i: number, quiet = false) {
    const k = i >= 0 ? Math.min(i, v.model.wheels.length - 1) : Math.floor(Math.random() * v.model.wheels.length);
    v.flat = k;
    const wh = v.model.wheels[k]; wh.scale.set(1, 0.72, 0.72); wh.position.y *= 0.72;
    Sound.sfx('burst', 0.5); if (!quiet) wld.toast('FLAT TIRE!', 'IT PULLS TO ONE SIDE. A MANE ST SUDS DELUXE FIXES IT.', 1600);
  }
  // the blowout: a flash, a big steam and smoke burst, the car hops and comes down charred. Nobody gets hurt worse than a soaking
  const cook = new Map<Veh, number>(), burnt = new Set<Veh>(); wld.burnt = burnt;
  const flashMat = new THREE.SpriteMaterial({ map: wld.puffTex, color: '#ffb050', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const boomFlash = new THREE.Sprite(flashMat); boomFlash.visible = false; wld.scene.add(boomFlash);
  const blast = Array.from({ length: lowSpec ? 10 : 20 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: wld.puffTex, transparent: true, depthWrite: false })); s.visible = false; wld.scene.add(s); return { s, t: 1, vx: 0, vy: 0, vz: 0 }; });
  let flashT = 0, hop: { v: Veh; t: number } | null = null;
  function blow(v: Veh) {
    cook.delete(v); burnt.add(v);
    Sound.sfx('crash', 1, 0.5); Sound.sfx('burst', 0.9, 0.55); Sound.sfx('splash', 0.6, 0.6);
    boomFlash.position.set(v.x, 1.6, v.z); boomFlash.visible = true; flashT = 0;
    blast.forEach((p, i) => {
      const a = (i / blast.length) * Math.PI * 2, sp = 2.5 + Math.random() * 3;
      p.s.position.set(v.x, 1 + Math.random(), v.z); p.t = 0; p.vx = Math.cos(a) * sp; p.vz = Math.sin(a) * sp; p.vy = 2 + Math.random() * 4; p.s.visible = true;
      (p.s.material as THREE.SpriteMaterial).color.set(i % 3 === 0 ? '#f4f0ea' : i % 3 === 1 ? '#9a928a' : '#3a3530');
    });
    if (v.paint) { v.paint.color.set('#2a2724'); v.paint.roughness = 0.95; }
    hop = { v, t: 0 };
    // the cars parked next to it catch: right up against it they start pouring smoke and go a few seconds later,
    // a little farther off they just get scorched and start smoking (and the next one can set off the next)
    for (const o of wld.vehicles) {
      if (o === v || burnt.has(o) || cook.has(o) || !o.model.root.visible) continue;
      const od = Math.hypot(o.x - v.x, o.z - v.z);
      if (od > 9) continue;
      const mine = wld.mode === 'car' && wld.cur === o;
      damage(o, od < 5.5 ? 100 : 45 + (9 - od) * 6, !mine);
    }
    const d = Math.hypot(v.x - wld.P.x, v.z - wld.P.z);
    wld.shake = Math.max(wld.shake, Math.max(0.3, 1 - d / 40));
    if (wld.mode === 'car' && wld.cur === v) { exitCar(); wld.hurt(30); wld.toast('BLOWN OUT!', 'MANE GOT TOSSED CLEAR. DUSTED OFF, A LITTLE SINGED, STILL THIRSTY', 2800); }
    else if (d < 7) { wld.hurt(12); wld.toast('TOO CLOSE!', 'THAT RADIATOR SPRAYED HOT STEAM EVERYWHERE', 1800); }
    else wld.toast('KABOOSH!', v.home ? 'BIG BLUE BLEW ITS RADIATOR. UNCLE T IS GONNA HEAR ABOUT THIS.' : 'THAT RIDE IS A WRECK NOW', 2000);
  }
  function blastStep(dt: number) {
    for (const [v, t] of cook) {
      if (!v.dead) { cook.delete(v); continue; }
      const n = t - dt; cook.set(v, n);
      if (n <= 0) blow(v);
    }
    if (boomFlash.visible) { flashT += dt; const k = flashT / 0.5; if (k >= 1) boomFlash.visible = false; else { boomFlash.scale.setScalar(4 + k * 14); flashMat.opacity = 1 - k; } }
    for (const p of blast) {
      if (!p.s.visible) continue;
      p.t += dt * 0.45;
      if (p.t >= 1) { p.s.visible = false; continue; }
      p.s.position.x += p.vx * dt; p.s.position.z += p.vz * dt; p.s.position.y += p.vy * dt;
      p.vx *= 1 - dt * 1.5; p.vz *= 1 - dt * 1.5; p.vy = Math.max(0.8, p.vy - dt * 3);
      p.s.scale.setScalar(1.5 + p.t * 6);
      (p.s.material as THREE.SpriteMaterial).opacity = 0.85 * (1 - p.t);
    }
    if (hop) { hop.t += dt; const y = Math.max(0, Math.sin(Math.min(1, hop.t / 0.7) * Math.PI) * 1.4); hop.v.model.root.userData.hopY = y; if (hop.t >= 0.7) { hop.v.model.root.userData.hopY = 0; hop = null; } }
  }
  function repair(v: Veh) {
    burnt.delete(v); cook.delete(v);
    v.dmg = 0; v.dead = false; undent(v);
    if (v.paint) { v.paint.color.copy(v.paintBase); v.paint.roughness = 0.3; }
    if (v.flat >= 0) { const wh = v.model.wheels[v.flat]; wh.position.y /= 0.72; wh.scale.set(1, 1, 1); v.flat = -1; }
  }
  // smoke from damaged hoods
  const puffMat = new THREE.SpriteMaterial({ map: wld.puffTex, color: '#cfcac4', transparent: true, opacity: 0.5, depthWrite: false });
  const puffs = Array.from({ length: lowSpec ? 16 : 32 }, () => { const s = new THREE.Sprite(puffMat.clone()); s.visible = false; wld.scene.add(s); return { s, t: 1, vx: 0, vz: 0 }; }); wld.puffs = puffs;
  wld.puffI = 0;
  // tire smoke off the back wheels in a slide
  const tirePuffs = Array.from({ length: lowSpec ? 12 : 26 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: wld.puffTex, color: '#e8e6e2', transparent: true, opacity: 0, depthWrite: false })); s.visible = false; wld.scene.add(s); return { s, t: 1, vx: 0, vz: 0 }; });
  let tireI = 0, tireT = 0;
  // a scuff of dust at Mane's feet: a skid, a hard landing, a board touching down
  const dust = Array.from({ length: lowSpec ? 6 : 10 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: wld.puffTex, color: '#d9d2c4', transparent: true, opacity: 0, depthWrite: false })); s.visible = false; wld.scene.add(s); return { s, t: 1, vx: 0, vz: 0, k: 0 }; });
  let dustI = 0;
  function footDust(x: number, z: number, k: number, n = 3) {
    for (let i = 0; i < n; i++) {
      const d = dust[dustI++ % dust.length], a = Math.random() * Math.PI * 2, sp = 0.8 + Math.random() * 1.2 * k;
      d.s.position.set(x + Math.cos(a) * 0.2, wld.P.y + 0.12, z + Math.sin(a) * 0.2); d.vx = Math.cos(a) * sp; d.vz = Math.sin(a) * sp; d.t = 0; d.k = k; d.s.visible = true;
    }
  }
  function dustStep(dt: number) {
    for (const d of dust) {
      if (!d.s.visible) continue;
      d.t += dt * 1.8;
      if (d.t >= 1) { d.s.visible = false; continue; }
      d.s.position.x += d.vx * dt; d.s.position.z += d.vz * dt; d.s.position.y += dt * 0.5;
      d.s.scale.setScalar(0.35 + d.t * 1.3);
      (d.s.material as THREE.SpriteMaterial).opacity = 0.5 * Math.min(1, d.k) * (1 - d.t);
    }
  }
  // touching down on foot: the harder the fall, the bigger the squash and the louder the land; a big drop puts
  // him into a stumble for a moment (slow, arms out) and dips the camera
  function footLand(impact: number) {
    if (impact < 2) return;
    wld.sqV -= Math.min(4.5, impact * 0.42);
    if (impact > 4) Sound.sfx('land', Math.min(0.6, 0.12 + impact * 0.03), impact > 11 ? 0.8 : 1);
    if (impact > 6.5) footDust(wld.P.x, wld.P.z, Math.min(1, impact / 14), impact > 11 ? 5 : 3);
    if (impact > 11.5) {
      wld.stumbleT = Math.min(0.6, 0.28 + (impact - 11.5) * 0.04); wld.P.vx *= 0.4; wld.P.vz *= 0.4;
      camKick.y -= Math.min(0.35, 0.1 + (impact - 11.5) * 0.03); wld.shake = Math.max(wld.shake, 0.12);
    } else if (impact > 7) camKick.y -= 0.05;
  }
  // a long fall (off a roof): a story is a hard landing; past that it hurts, and from way up it's DEHYDRATED. Jumps and curbs (under ~13 m/s, a 3.5 m drop) cost nothing
  function fallHurt(impact: number) {
    if (impact < 13 || wld.swimming) return;
    const n = Math.min(100, (impact - 13) * 4); // 6 m: a quarter of his water, 16 m: most of it, 25 m and up: out cold
    wld.hurt(n); wld.shake = Math.max(wld.shake, Math.min(0.8, 0.2 + n / 60));
    if (impact > 22 && wld.hyd > 0) wld.toast('OOF!', 'THAT WAS A LONG WAY DOWN, MANE', 1400);
  }
  wld.fallHurt = fallHurt;
  const BUMPED = ['WATCH IT!', 'EXCUSE YOU!', 'HEY! SIDEWALK\'S BIG ENOUGH!', 'MANE! SLOW DOWN!', 'WHOA THERE!', 'WHERE\'S THE FIRE?']; wld.BUMPED = BUMPED;
  wld.bumpSaid = 0;
  function tireSmoke(v: Veh, k: number, dt: number) {
    tireT -= dt;
    if (k > 0.2 && tireT <= 0 && !isTwo(v.model.style.kind)) {
      tireT = lowSpec ? 0.09 : 0.05;
      const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), back = -v.model.length / 2 + 0.8, sd = v.model.width / 2 - 0.2;
      for (const side of [-1, 1]) {
        const p = tirePuffs[tireI++ % tirePuffs.length];
        p.s.position.set(v.x + fx * back + fz * sd * side, 0.35, v.z + fz * back - fx * sd * side);
        p.t = 0; p.vx = (Math.random() - 0.5) * 1.2 - fx * v.v * 0.15; p.vz = (Math.random() - 0.5) * 1.2 - fz * v.v * 0.15; p.s.visible = true;
        p.s.userData.k = Math.min(1, k);
      }
    }
    for (const p of tirePuffs) {
      if (!p.s.visible) continue;
      p.t += dt * 0.8;
      if (p.t >= 1) { p.s.visible = false; continue; }
      p.s.position.x += p.vx * dt; p.s.position.z += p.vz * dt; p.s.position.y += dt * 0.7;
      p.s.scale.setScalar(0.8 + p.t * 3.2);
      (p.s.material as THREE.SpriteMaterial).opacity = 0.55 * (p.s.userData.k as number) * (1 - p.t);
    }
  }
  function smokeStep(dt: number) {
    blastStep(dt);
    for (const v of wld.vehicles) {
      if (v.dmg < 20 || Math.hypot(v.x - wld.P.x, v.z - wld.P.z) > 90) continue;
      v.smokeT -= dt;
      if (v.smokeT > 0) continue;
      // a thin wisp once it's been knocked around, white smoke when it's hurt, black when it's nearly done
      v.smokeT = cook.has(v) ? 0.04 : v.dmg >= 70 ? 0.08 : v.dmg >= 40 ? 0.2 : 0.55;
      const p = puffs[wld.puffI++ % puffs.length];
      const f = v.model.length / 2 - 0.7;
      p.s.position.set(v.x + Math.sin(v.yaw) * f, v.y + 1.1, v.z + Math.cos(v.yaw) * f);
      (p.s.material as THREE.SpriteMaterial).color.set(v.dmg >= 70 ? '#4a4540' : '#e4e0da');
      p.t = 0; p.vx = (Math.random() - 0.5) * 0.6; p.vz = (Math.random() - 0.5) * 0.6; p.s.visible = true;
    }
    for (const p of puffs) {
      if (!p.s.visible) continue;
      p.t += dt * 0.9;
      if (p.t >= 1) { p.s.visible = false; continue; }
      p.s.position.x += p.vx * dt; p.s.position.z += p.vz * dt; p.s.position.y += dt * 1.8;
      p.s.scale.setScalar(0.6 + p.t * 2.4);
      (p.s.material as THREE.SpriteMaterial).opacity = 0.7 * (1 - p.t);
    }
    // Big Blue gets towed home once you're well away from it
    if (wld.blue.dead && (wld.mode !== 'car' || wld.cur !== wld.blue) && Math.hypot(wld.blue.x - wld.P.x, wld.blue.z - wld.P.z) > 120) {
      repair(wld.blue); wld.blue.x = wld.world.carSpawn.x; wld.blue.z = wld.world.carSpawn.z; wld.blue.yaw = wld.world.carSpawn.yaw; wld.blue.v = 0; wld.blue.lat = 0;
      wld.toast('BIG BLUE IS BACK AT THE PIT', 'UNCLE T HAD IT TOWED AND FIXED. HE IS NOT HAPPY.', 2400);
    }
    // the car health bar
    if (wld.mode === 'car') { ($('carHp').firstElementChild as HTMLElement).style.width = (100 - wld.cur.dmg) + '%'; }
  }
  function doorPos(v: Veh) {
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), f = (v.model.root.userData.doorZ as number | undefined) ?? 0.3, sd = Math.max(1.5, v.model.width / 2 + 0.2);
    return { x: v.x + fz * sd + fx * f, z: v.z - fx * sd + fz * f };
  }
  function enterCar(v: Veh) {
    wld.hyOf(v);
    wld.cur = v; wld.mode = 'car'; wld.mane.root.visible = false; v.v = 0; v.lat = 0; v.doorT = 1.3; v.doorOpen = 0; v.door.visible = false;
    wld.guns.forEach((g) => (g.visible = false)); wld.pack.visible = false; wld.charge = 0; wld.jet = 0;
    $('speedo').style.display = 'block';
    Sound.sfx('select', 0.4);
    void Sound.music('');
    wld.radio.enter();
    wld.camYaw = v.yaw + Math.PI;
    if (isTwo(v.model.style.kind) || isBoat(v.model.style.kind)) v.doorT = 0;
    const spec = specOf(v.model.style);
    const own = v.model.root.userData.rideTip as [string, string] | undefined; // a ride's own family + tip (the golf carts)
    const nm = v.model.style.name ?? FAMILY_NAMES[v.model.style.kind], fam = own?.[0] ?? (spec ? CAT_NAMES[spec.cat] : FAMILY_NAMES[v.model.style.kind]), tip = own?.[1] ?? (spec ? spec.tip : RIDE_TIPS[v.model.style.kind] ?? '');
    // the RIDES list: every roster slot you've driven
    const rid = spec?.id ?? (v.cannon ? 'engine-9' : '');
    if (rid && spec?.ride !== false && !wld.save.driven.includes(rid)) { wld.save.driven.push(rid); writeSave(wld.save); if (!v.cannon) setTimeout(() => wld.toast('NEW RIDE', `${nm} · ${wld.save.driven.length}/${COLLECTIBLE.length} ON THE RIDES LIST`, 1800), 2100); }
    if (!v.home && v.name === 'PARKED') wld.toast(isTwo(v.model.style.kind) ? 'KEY WAS IN IT' : 'KEYS WERE IN THE VISOR', `${nm} · ${fam} · ${tip}. THE OWNER WAVED FROM THE PORCH. BRING IT BACK!`, 2600);
    else if (!v.home && !v.cannon && !v.model.root.userData.selfDriven) wld.toast(nm, `${fam} · ${tip}`, 2000);
    if (v.model.style.id === 'turnkey-afterhours' && !v.model.root.userData.found && (v.model.root.userData.found = true)) setTimeout(() => { wld.toast('WHY IS THE TRUNK FULL OF WATER?', 'THREE CASES OF MEMPHYS WATER BACK THERE. SOMEBODY WAS HYDRATING FOR THE WHOLE BLOCK. +25 HYDRATION', 3200); wld.hyd = Math.min(100, wld.hyd + 25); }, 2300);
    const hint = wld.ACT_HINT[spec?.id ?? ''] ?? (wld.jobs.hint(v) || undefined); if (hint && v !== wld.rc.car) setTimeout(() => { if (wld.mode === 'car' && wld.cur === v) wld.toast(nm, hint, 2600); }, 2400);
    if (v === wld.bus && !wld.loop.on) setTimeout(() => { if (wld.mode === 'car' && wld.cur === wld.bus && !wld.loop.on) wld.startLoop(); }, 2200);
  }
  function exitCar() {
    const v = wld.cur;
    if (wld.rc.car && v === wld.rc.car) { wld.endRC('BACK IN THE VAN', 'THE POCKET RUNNER IS PACKED AWAY'); return; }
    let d = doorPos(v);
    if (isBoat(v.model.style.kind)) {
      const out = wld.riverBoat(v) ? wld.riverExit(v.x, v.z) : wld.pondExit(v.x, v.z);
      if (!out) { wld.toast('NOT HERE', 'STEER TO THE DOCK OR THE SHORE TO GET OUT', 1400); return; }
      d = out;
    }
    else d = exitSpot(v, d);
    const vLift = wld.liftOf(v.model.root, v.x, v.z);
    wld.mode = 'foot'; wld.mane.root.visible = true; wld.P.x = d.x; wld.P.z = d.z; wld.P.yaw = v.yaw - Math.PI / 2; wld.P.y = wld.groundAt(d.x, d.z);
    // he steps out onto whatever the car was on: up on a bridge deck he's on the deck, not the river under it
    const vy = v.model.root.userData.standY as number | undefined;
    if (vy !== undefined) wld.mane.root.userData.standY = vy;
    // up on a roof (the Skymane set down on a building): he's on the roof, his feet that high over the ground, the
    // ground itself still what he stands over (so stepping off the edge is a fall, not a lift that vanishes)
    const roof = onRoof(v);
    if (roof > 0) { const r = wld.roofAt(d.x, d.z, roof + 0.6); wld.P.y = r > -Infinity ? r : roof; wld.P.vy = 0; wld.P.grounded = r > -Infinity; if (wld.REAL) wld.mane.root.userData.standY = surfaceY(d.x, d.z); }
    // and his body is there now too. Hidden in the car it stayed where he got in (down on the street), and the next
    // draw stood him on whatever was under THAT spot: the ground, so his first step out on the bridge was down
    // under the deck, often into the river
    wld.mane.root.position.set(wld.P.x, wld.P.y + (roof > 0 && wld.REAL ? surfaceY(d.x, d.z) : 0), wld.P.z);
    // at the car's height: up on a deck, what stands on the ground underneath (the ramp's walls, a building under the
    // bridge) is no wall to step away from (pushing him off it sent him over the side, down under the deck)
    wld.C.resolve(wld.P, 0.42, vLift);
    $('speedo').style.display = 'none';
    Sound.engine(false);
    wld.radio.exit();
    void Sound.music('music_pitstop', 0.18);
    if (!v.tumble) v.roll = 0; // (left on its side or roof, it stays that way)
    v.yr = 0; v.rv = 0; v.pv = 0; v.drift = 0; v.model.root.userData.pBody = 0; plantWheels(v, true); Sound.squeal(0);
    v.v = 0; v.lat = 0; v.door.visible = false; v.doorOpen = 0; v.model.brake.emissiveIntensity = 0.6; v.model.brake.color.set('#8a1010');
    wld.showWeapon();
  }
  // where Mane steps out: the driver's door if it's clear, else the other side, else out the back; never into a
  // wall, another car or somebody on the sidewalk
  // how high the roof a ride sits on is over the ground under it (0: not on a roof). Only the Skymane gets up there
  function onRoof(v: Veh) {
    if (v !== wld.heli.v) return 0;
    const lift = wld.liftOf(v.model.root, v.x, v.z) + v.y;
    if (lift < 2) return 0;
    const r = wld.roofAt(v.x, v.z, lift + 0.6);
    return r > 2 && Math.abs(r - lift) < 0.8 ? r : 0;
  }
  function exitSpot(v: Veh, d: { x: number; z: number }) {
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), [hl, hw] = footprint(v.model), o = hw + 0.6, f = (v.model.root.userData.doorZ as number | undefined) ?? 0.3;
    const vLift = wld.liftOf(v.model.root, v.x, v.z), vY = ((v.model.root.userData.standY as number | undefined) ?? 0) + v.y;
    // up on the I-40 bridge: only a spot between the parapets will do (a step out over the side is a long way down)
    const deck = wld.REAL && vLift > 1.5 && bridgeOpen(v.x, v.z), roof = onRoof(v);
    const level = (o2: THREE.Object3D, y = 0) => Math.abs(((o2.userData.standY as number | undefined) ?? 0) + y - vY) < 2.5;
    const tries = [{ x: v.x + fz * o + fx * f, z: v.z - fx * o + fz * f }, { x: v.x - fz * o + fx * f, z: v.z + fx * o + fz * f }, { x: v.x - fx * (hl + 0.7), z: v.z - fz * (hl + 0.7) }, { x: v.x + fx * (hl + 0.7), z: v.z + fz * (hl + 0.7) }];
    const clear = (p: { x: number; z: number }) => {
      if (wld.C.resolve({ x: p.x, z: p.z }, 0.42, vLift, true).hit) return false;
      if (deck && !onDeck(p.x, p.z)) return false;
      if (roof > 0 && Math.abs(wld.roofAt(p.x, p.z, roof + 0.6) - roof) > 0.7) return false; // off the edge of the roof
      const near = (x: number, z: number, yaw: number, m: CarModel) => { const [a, b] = footprint(m), dx = p.x - x, dz = p.z - z, f = Math.sin(yaw), g = Math.cos(yaw); return Math.abs(dx * f + dz * g) < a + 0.42 && Math.abs(dx * g - dz * f) < b + 0.42; };
      if (wld.vehicles.some((w) => w !== v && w.model.root.visible && level(w.model.root, w.y) && near(w.x, w.z, w.yaw, w.model))) return false;
      if (wld.traffic.cars.some((c) => level(c.model.root) && near(c.x, c.z, c.yaw, c.model))) return false;
      if (deck && wld.world.bridgeTraffic?.near(p.x, p.z, vY, 0.5)) return false;
      return true;
    };
    // nothing clear: on the bridge, whichever side is still on the deck (traffic or no); anywhere else, the door
    const ok = tries.find(clear) ?? (deck ? tries.find((p) => onDeck(p.x, p.z)) : undefined) ?? (roof > 0 ? { x: v.x, z: v.z } : d); // (a roof too small for the door: out right where it sits)
    // shoo anybody standing right there
    for (const q of wld.traffic.peds) { const dx = q.x - ok.x, dz = q.z - ok.z, dd = Math.hypot(dx, dz); if (dd < 0.8 && q.hop <= 0 && q.down <= 0) { const k = (0.8 - dd) / (dd || 1); q.x += (dd ? dx : 1) * k; q.z += (dd ? dz : 0) * k; } }
    return ok;
  }
  function pushOut(p: { x: number; z: number }, cx: number, cz: number, yaw: number, r: number, m?: CarModel) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const dx = p.x - cx, dz = p.z - cz;
    const lf = dx * fx + dz * fz, ls = dx * fz - dz * fx;
    const [L, W] = m ? footprint(m) : [2.5, 1];
    const hl = L + r, hw = W + r;
    if (Math.abs(lf) < hl && Math.abs(ls) < hw) {
      const pf = hl - Math.abs(lf), ps = hw - Math.abs(ls);
      if (pf < ps) { p.x += fx * pf * Math.sign(lf || 1); p.z += fz * pf * Math.sign(lf || 1); }
      else { p.x += fz * ps * Math.sign(ls || 1); p.z += -fx * ps * Math.sign(ls || 1); }
    }
  }
}
