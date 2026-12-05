// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import * as THREE from 'three';
import { Sound } from '../sound';
import { GATE_COOL, GATE_FIND_R, GATE_SITES } from '../explore/splashgates';
import { type World, $, writeSave, type Gate, type Place } from './ctx';

export function installGates(wld: World) {
  wld.gateStep = gateStep; wld.gateTravel = gateTravel; wld.hurt = hurt; wld.thirsty = thirsty;
  // ---------- the Splashgates: swirling water portals on the sidewalk in eight neighborhoods (explore/splashgates.ts).
  // Get close and it's discovered; step in (on foot or in a car) and the destination menu lists every gate found.
  // Sealed during MAYHEM, a bust or DEHYDRATED, and for GATE_COOL seconds after a trip
  type Gate = { id: string; name: string; i: number; x: number; z: number; rx: number; rz: number; yaw: number; g: THREE.Group; swirl: THREE.ShaderMaterial; lb: THREE.Sprite };
  const gates: Gate[] = []; wld.gates = gates;
  let gateArmed = true, gateT = 0; wld.gateCool = 0; let gateSaid = 0;
  if (wld.REAL && wld.realTraffic) {
    const swirlSrc = {
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform float uT; varying vec2 vUv;
        void main(){ vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
          float a = atan(p.y, p.x) + uT * 1.6 + r * 5.0;
          float w = 0.5 + 0.5 * sin(a * 4.0 - uT * 3.0 + r * 8.0);
          vec3 c = mix(vec3(0.05, 0.35, 0.75), vec3(0.55, 0.95, 1.0), w * (1.0 - r * 0.5));
          float al = (0.55 + 0.4 * w) * (1.0 - smoothstep(0.75, 1.0, r)) + (1.0 - smoothstep(0.0, 0.35, r)) * 0.4;
          gl_FragColor = vec4(c * (1.2 - r * 0.4), al); }`,
    };
    const label = (txt: string) => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d')!;
      g.fillStyle = 'rgba(8,30,60,0.78)'; g.beginPath(); g.roundRect(8, 16, 496, 96, 24); g.fill();
      g.strokeStyle = '#7fe6ff'; g.lineWidth = 6; g.stroke();
      g.fillStyle = '#e8fbff'; g.font = 'bold 44px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 256, 66, 460);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); sp.scale.set(5, 1.25, 1); return sp;
    };
    const ringMat = new THREE.MeshBasicMaterial({ color: '#7fe6ff', toneMapped: false });
    const padMat = new THREE.MeshBasicMaterial({ color: '#3ab8ff', transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    GATE_SITES.forEach((site, i) => {
      const c = wld.realTraffic!.curbAt(site.x, site.z);
      const at = c && Math.hypot(c.x - site.x, c.z - site.z) < 40 ? c : { x: site.x, z: site.z, rx: site.x, rz: site.z, yaw: 0 };
      const g = new THREE.Group(); g.position.set(at.x, 0, at.z);
      const swirl = new THREE.ShaderMaterial({ ...swirlSrc, uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      const face = new THREE.Group(); face.position.y = 2.4; g.add(face);
      face.add(new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.18, 10, 40), ringMat));
      face.add(new THREE.Mesh(new THREE.CircleGeometry(2.0, 40), swirl));
      const pad = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.6, 40), padMat); pad.rotation.x = -Math.PI / 2; pad.position.y = 0.06; g.add(pad);
      const lb = label(`SPLASHGATE · ${site.name}`); lb.position.y = 5.4; g.add(lb);
      g.userData.face = face; wld.scene.add(g);
      gates.push({ id: site.id, name: site.name, i, x: at.x, z: at.z, rx: at.rx, rz: at.rz, yaw: at.yaw, g, swirl, lb });
    });
  }
  const gateFound = () => gates.filter((g) => wld.explore?.gateKnown(g.id)); wld.gateFound = gateFound;
  function gateStep(dt: number) {
    if (!gates.length) return;
    gateT += dt; wld.gateCool -= dt;
    const ax = wld.mode === 'car' ? wld.cur.x : wld.P.x, az = wld.mode === 'car' ? wld.cur.z : wld.P.z;
    let near = Infinity;
    for (const gt of gates) {
      const d = Math.hypot(ax - gt.x, az - gt.z); near = Math.min(near, d);
      if (d > 260) continue; // too far to see: skip the swirl
      gt.swirl.uniforms.uT.value = gateT;
      const face = gt.g.userData.face as THREE.Group;
      face.rotation.y = Math.atan2(wld.camera.position.x - gt.x, wld.camera.position.z - gt.z);
      face.position.y = 2.4 + Math.sin(gateT * 2) * 0.08;
      if (d < GATE_FIND_R && wld.explore && !wld.explore.gateKnown(gt.id)) wld.explore.gateFound(gt.id);
      if (!gateArmed || wld.mode === 'board' || d > (wld.mode === 'car' ? 3.6 : 1.9)) continue;
      gateArmed = false;
      const sealed = wld.explore?.mayhemOn ? 'SEALED WHILE MAYHEM IS ON' : wld.bust.on || wld.dry.on ? 'NOT NOW' : wld.gateCool > 0 ? `RECHARGING · ${Math.ceil(wld.gateCool)}s` : '';
      const dests = gateFound().filter((q) => q !== gt);
      if (sealed || !dests.length) { if (gateT > gateSaid) { gateSaid = gateT + 3; wld.toast(`SPLASHGATE · ${gt.name}`, sealed || 'FIND ANOTHER SPLASHGATE TO TRAVEL', 1800); } return; }
      if (wld.mode === 'car') wld.cur.v = 0;
      const hot = wld.heat.level > 0 || wld.heat.units.length > 0;
      wld.explore!.openGates(gt.i, { x: ax, z: az }, hot, (to) => { wld.closeMenu(); gateTravel(gt, gates[to]); });
      return;
    }
    if (!gateArmed && near > 7) gateArmed = true;
  }
  // through the water: out the far side, on foot a few steps down the sidewalk, in a car in the street headed down it
  function gateTravel(from: Gate, dest: Gate) {
    if (wld.explore?.mayhemOn || wld.bust.on || wld.dry.on) return;
    const ax = wld.mode === 'car' ? wld.cur.x : wld.P.x, az = wld.mode === 'car' ? wld.cur.z : wld.P.z;
    const ox = Math.sin(dest.yaw), oz = Math.cos(dest.yaw);
    let nx: number, nz: number;
    if (wld.mode === 'car') { nx = dest.rx + ox * 8; nz = dest.rz + oz * 8; wld.cur.yaw = dest.yaw; wld.cur.lat = 0; wld.cur.v = Math.min(wld.cur.v, 6); }
    else { nx = dest.x + ox * 4; nz = dest.z + oz * 4; wld.P.yaw = dest.yaw; }
    const dx = nx - ax, dz = nz - az;
    if (wld.mode === 'car') { wld.cur.x = nx; wld.cur.z = nz; } else { wld.P.x = nx; wld.P.z = nz; wld.P.y = wld.groundAt(nx, nz); wld.C.resolve(wld.P, 0.42); }
    wld.camPos.x += dx; wld.camPos.z += dz;
    gateArmed = false; wld.gateCool = GATE_COOL;
    wld.shake = Math.max(wld.shake, 0.25);
    Sound.sfx('splash', 0.7, 1.3); Sound.sfx('ding', 0.4, 1.5);
    // the water washes it all off: every wanted star and every club that was mad at you (never a MAYHEM run: sealed)
    const hot = wld.heat.level > 0 || wld.heat.units.length > 0, beef = [...wld.crews.beef.values()].some((t) => t > performance.now());
    wld.heat.clear(); wld.crews.clear();
    wld.toast('SPLASHGATE', `${from.name} → ${dest.name}${hot || beef ? ' · WASHED CLEAN: NO STARS, NO BEEF' : ''}`, hot || beef ? 2600 : 1800);
  }
  const HOSPITALS: Place[] = [{ name: 'LE BONHEUR', x: -2883, z: -1628 }, { name: 'METHODIST MIDTOWN', x: -121, z: -538 }, { name: 'CHRIST COMMUNITY ON BROAD', x: 3131, z: -1882 }];
  const PRECINCTS: Place[] = [{ name: '201 POPLAR', x: -4290, z: -2066 }, { name: 'CRUMP STATION', x: -2718, z: -147 }, { name: 'TILLMAN STATION', x: 3567, z: -1550 }, { name: 'THE ENTERTAINMENT DISTRICT UNIT', x: -4541, z: -1056 }]; wld.PRECINCTS = PRECINCTS;
  const nearestOf = (list: Place[], x: number, z: number) => list.reduce((a, q) => (Math.hypot(q.x - x, q.z - z) < Math.hypot(a.x - x, a.z - z) ? q : a)); wld.nearestOf = nearestOf;
  const DAZED = ['MY EYES! I CAN\'T SEE!', 'OK OK, TIMEOUT!', 'THAT\'S COLD!', 'IN MY EARS, MANE?!', 'OFFICER DOWN! ...WET!', 'I SLIPPED! I SLIPPED!']; wld.DAZED = DAZED;
  // ---------- hydration (health), ice (armor), cash, the clock
  wld.hyd = 100; wld.ice = 0; wld.gameMin = 10 * 60; wld.lowWarned = false;
  function hurt(n: number) { const a = Math.min(wld.ice, n); wld.ice -= a; wld.hyd = Math.max(0, wld.hyd - (n - a)); }
  function thirsty() {
    const lost = Math.min(wld.save.cash, 20); wld.save.cash -= lost; writeSave(wld.save);
    if (wld.mode === 'car') wld.exitCar(); if (wld.mode === 'board') wld.boardOff();
    if (wld.run.on) wld.endRun(false); if (wld.jam.on) wld.endJam(); wld.parks.end();
    // wake up at the nearest hospital, or at Uncle T's (the safehouse) when that's closer
    const home = { name: 'UNCLE T', x: wld.world.playerSpawn.x, z: wld.world.playerSpawn.z };
    const hs = wld.REAL ? nearestOf([...HOSPITALS, home], wld.P.x, wld.P.z) : home;
    if (hs !== home && wld.realTraffic) { const p = wld.realTraffic.sidewalkAt(hs.x, hs.z); wld.P.x = p.x; wld.P.z = p.z; wld.P.yaw = 0; }
    else { wld.P.x = wld.world.playerSpawn.x; wld.P.z = wld.world.playerSpawn.z; wld.P.yaw = wld.world.playerSpawn.yaw; }
    wld.P.y = 0; wld.C.resolve(wld.P, 0.42);
    // a clean slate: every wanted star and every crew that was after you is gone
    wld.hyd = 100; wld.ice = 0; wld.lowWarned = false; wld.crews.clear(); wld.heat.clear(); wld.heatShown = -1; wld.heatHud(performance.now());
    if (hs !== home) {
      wld.toast('DEHYDRATED', `THE NURSES AT ${hs.name} HOOKED YOU UP WITH FLUIDS${lost ? ` · -$${lost}` : ''}`, 3500);
      wld.say('NURSE', 'Drink some water, baby! It\'s hot out there.', () => new THREE.Vector3(wld.P.x + 1, 2.4, wld.P.z), 3500);
    } else {
      wld.toast('DEHYDRATED', `UNCLE T SAT YOU DOWN WITH A COLD ONE${lost ? ` · -$${lost}` : ''}`, 3500);
      wld.say('UNCLE T', 'Drink some water, nephew! It\'s hot out there.', () => wld.headPos(wld.uncleT.root, 2.4), 3500);
    }
  }
}
