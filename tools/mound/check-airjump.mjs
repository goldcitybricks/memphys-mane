// The board and the stunt ramps, and air control off them (Jack, 5 Dec 2026):
//   water  the board rolled onto the river: Mane must come off it and swim (it used to skate on the water)
//   ramp   the board rides up a stunt ramp and launches off the lip (it used to sink through the plywood)
//   car    a car off a stunt ramp: steer spins it in the air, gas flips it, handbrake + steer rolls it; landing judged
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-airjump.mjs [shots-dir]
import { createRequire } from 'node:module';
const { chromium } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, shots = process.argv[2];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.goto(`http://localhost:${port}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(2000);
let fails = 0;
const ok = (c, msg) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) fails++; };
const shot = async (name) => { if (!shots) return; await page.evaluate(() => { window.__dev.settle(); window.__dev.draw(); }); await page.screenshot({ path: `${shots}/${name}.png` }); };

// helpers in the page: hold keys, find water next to land, the ramps
await page.evaluate(() => {
  window.__k = (code, on) => window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code }));
  window.__dev.freeze(true);
});

// ---- water: roll the board from the bank into the river
const w = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound;
  // a dry spot 12 m from water, heading straight at it
  let spot = null;
  for (let x = -4300; x > -5600 && !spot; x -= 25) for (let z = -1500; z < 0 && !spot; z += 25) {
    if (d.wet(x, z)) continue;
    for (let a = 0; a < 8 && !spot; a++) { const yaw = a * Math.PI / 4, fx = Math.sin(yaw), fz = Math.cos(yaw); if (d.wet(x + fx * 14, z + fz * 14) && d.wet(x + fx * 30, z + fz * 30) && !d.wet(x + fx * 6, z + fz * 6)) spot = { x, z, yaw }; }
  }
  if (!spot) return { spot };
  d.tp(spot.x, spot.z); d.stream?.(spot.x, spot.z); m.boardOn();
  m.sk.start(spot.x, spot.z, spot.yaw, 9);
  let wasBoardOnWater = 0, swam = false;
  for (let i = 0; i < 240 && !(swam && i > 40); i++) d.ff(1 / 60, () => { d.settle(); if (m.mode === 'board' && d.wet(m.sk.x, m.sk.z) && !m.sk.air) wasBoardOnWater++; if (d.swim()) swam = true; });
  // swim on out a little so the picture shows him in the river
  d.ff(0.6, () => d.settle()); d.cam([2.6, 6, 3, 0]);
  return { spot, mode: m.mode, swam, wasBoardOnWater };
});
if (!w.spot) ok(false, 'water: found no bank next to the river to test from');
else {
  ok(w.mode === 'foot' && w.swam, `water: board into the river -> mode ${w.mode}, swimming ${w.swam}`);
  ok(w.wasBoardOnWater <= 1, `water: steps skating on the water ${w.wasBoardOnWater} (want 0 or 1)`);
  await shot('board-water');
  await page.evaluate(() => window.__dev.cam(null));
}

// ---- ramp: the board up a stunt ramp and off the lip
for (const i of [0, 10]) {
  const r = await page.evaluate((i) => {
    const d = window.__dev, m = window.__mound, R = m.RAMPS[i];
    if (m.mode === 'car') m.exitCar(); if (m.mode === 'board') m.boardOff();
    const yaw = Math.atan2(R.dx, R.dz), x = R.x - R.dx * 6, z = R.z - R.dz * 6;
    d.tp(x, z); d.stream?.(x, z); d.ff(0.5); m.boardOn(); m.sk.start(x, z, yaw, 10.5);
    if (m.mode !== 'board') return { name: R.name, h: R.h, maxY: 0, onRampMax: 0, launched: false, landed: false, bailed: false, note: 'could not get on the board' };
    window.__k('KeyW', true);
    let maxY = 0, onRampMax = 0, launched = false, landed = false, bailed = false, midShot = null;
    d.ff(4, () => {
      const s = m.sk; maxY = Math.max(maxY, s.y);
      if (!s.air) onRampMax = Math.max(onRampMax, s.y);
      if (s.air && s.y > R.h * 0.8) launched = true;
      if (launched && !s.air) landed = true;
      if (s.bail > 0) bailed = true;
      if (launched && !midShot && s.y > R.h) midShot = { x: s.x, z: s.z };
    });
    window.__k('KeyW', false);
    return { name: R.name, h: R.h, maxY: +maxY.toFixed(2), onRampMax: +onRampMax.toFixed(2), launched, landed, bailed };
  }, i);
  ok(r.onRampMax > r.h * 0.7 && r.launched, `ramp ${r.name}: rolled up to ${r.onRampMax} m of ${r.h}, launched ${r.launched}, peak ${r.maxY} m, landed ${r.landed}, bailed ${r.bailed}`);
}
// a picture of the board up on a ramp, mid-climb
await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, R = m.RAMPS[0];
  if (m.mode === 'board') m.boardOff();
  const yaw = Math.atan2(R.dx, R.dz), x = R.x - R.dx * 4, z = R.z - R.dz * 4;
  d.tp(x, z); m.boardOn(); m.sk.start(x, z, yaw, 9); d.ff(0.85);
  d.cam([Math.PI / 2, 8, 2.2, 1]);
});
await shot('board-ramp');
await page.evaluate(() => window.__dev.cam(null));

// ---- car: air control off a ramp
const runCar = async (keys, label, stop = 99) => page.evaluate(({ keys, label, stop }) => {
  const d = window.__dev, m = window.__mound, R = m.RAMPS[0];
  if (m.mode === 'board') m.boardOff(); if (m.mode !== 'car') m.enterCar();
  const c = m.car, yaw = Math.atan2(R.dx, R.dz);
  c.x = R.x - R.dx * 25; c.z = R.z - R.dz * 25; c.yaw = yaw; c.v = 0; c.lat = 0; c.y = 0; c.air = false; c.vy = 0; c.yr = 0; c.roll = 0; c.ap = 0; c.dmg = 0; c.dead = false; c.flat = -1;
  window.__k('KeyW', true);
  let airT = 0, maxSpin = 0, maxAp = 0, maxRoll = 0, held = false, landed = false, wasAir = false, dirOk = true, toast = '';
  let t0 = { x: 0, z: 0, vx: 0, vz: 0 };
  d.ff(7, () => {
    if (c.air && !wasAir) { // take-off: switch to the trick keys
      wasAir = true; t0 = { x: c.x, z: c.z, vx: Math.sin(c.yaw) * c.v + Math.cos(c.yaw) * c.lat, vz: Math.cos(c.yaw) * c.v - Math.sin(c.yaw) * c.lat };
      window.__k('KeyW', false); for (const k of keys) window.__k(k, true); held = true;
    }
    if (c.air && held && Math.abs(c.airYaw ?? 0) > stop) { for (const k of keys) window.__k(k, false); held = false; }
    if (c.air) { airT += 1 / 60; maxSpin = Math.max(maxSpin, Math.abs(c.airYaw ?? 0)); maxAp = Math.max(maxAp, Math.abs(c.ap ?? 0)); maxRoll = Math.max(maxRoll, Math.abs(c.airRoll ?? 0));
      // the flight line holds: the world velocity barely turns while the body spins
      const vx = Math.sin(c.yaw) * c.v + Math.cos(c.yaw) * c.lat, vz = Math.cos(c.yaw) * c.v - Math.sin(c.yaw) * c.lat;
      const turn = Math.abs(Math.atan2(vx * t0.vz - vz * t0.vx, vx * t0.vx + vz * t0.vz));
      if (turn > 0.5) dirOk = false;
    }
    if (wasAir && !c.air && !landed) { landed = true; if (held) for (const k of keys) window.__k(k, false); held = false; toast = document.getElementById('toast')?.innerText ?? ''; }
  });
  window.__k('KeyW', false); for (const k of keys) window.__k(k, false);
  return { label, airT: +airT.toFixed(2), spin: +maxSpin.toFixed(2), pitch: +maxAp.toFixed(2), roll: +maxRoll.toFixed(2), dirOk, landed, v: +c.v.toFixed(1), dmg: Math.round(c.dmg), toast: toast.replace(/\s+/g, ' ').slice(0, 90), nan: !Number.isFinite(c.x + c.z + c.yaw + c.v + c.roll + c.pitch) };
}, { keys, label, stop });
for (const [keys, label, check, stop] of [
  [[], 'no input', (r) => r.spin < 0.3 && r.pitch < 0.3],
  [['KeyD'], 'steer right: spin', (r) => r.spin > 1.5],
  [['KeyA'], 'steer left: spin', (r) => r.spin > 1.5],
  [['KeyW'], 'gas: nose down', (r) => r.pitch > 2],
  [['KeyS'], 'brake: nose up', (r) => r.pitch > 2],
  [['Space', 'KeyD'], 'handbrake + steer: roll', (r) => r.roll > 2 && r.spin < 0.5],
  [['KeyD'], 'a clean 180 (let go halfway round)', (r) => /180/.test(r.toast) && r.dmg === 0, 2.7],
]) {
  const r = await runCar(keys, label, stop);
  ok(r.landed && !r.nan && r.dirOk && check(r), `car ${label}: air ${r.airT} s, spun ${r.spin}, pitched ${r.pitch}, rolled ${r.roll} rad, line held ${r.dirOk}, after landing ${r.v} m/s dmg ${r.dmg} · "${r.toast}"`);
}
// pictures in the air: mid-spin, mid-roll
for (const [keys, name] of [[['KeyD'], 'car-spin'], [['Space', 'KeyD'], 'car-roll'], [['KeyW'], 'car-flip']]) {
  await page.evaluate((keys) => {
    const d = window.__dev, m = window.__mound, R = m.RAMPS[0], c = m.car, yaw = Math.atan2(R.dx, R.dz);
    c.x = R.x - R.dx * 25; c.z = R.z - R.dz * 25; c.yaw = yaw; c.v = 0; c.lat = 0; c.y = 0; c.air = false; c.vy = 0; c.roll = 0; c.ap = 0; c.yr = 0;
    window.__k('KeyW', true);
    for (let i = 0; i < 400; i++) { d.ff(1 / 60); if (c.air) break; }
    window.__k('KeyW', false); for (const k of keys) window.__k(k, true);
    for (let i = 0; i < 400 && c.air && c.airT < 0.75; i++) d.ff(1 / 60);
  }, keys);
  await shot(name);
  await page.evaluate((keys) => { for (const k of keys) window.__k(k, false); window.__dev.ff(3); }, keys);
}
console.log(fails ? `${fails} FAILED` : 'all ok');
await browser.close();
process.exit(fails ? 1 : 0);
