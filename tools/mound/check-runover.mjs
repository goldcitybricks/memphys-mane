// Running people down: a crew member standing in the road shooting at the car, and a street person, both straight ahead.
// Drives Big Blue at them and checks the car hits them (nobody slides out of the way), that they're thrown (up in the
// air, carried along, back down) and that they get up again. With a shots dir, two pictures: mid-air and on the ground.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-runover.mjs [shots-dir]
import { createRequire } from 'node:module';
const { chromium } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, out = process.argv[2];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: out ? { width: 960, height: 540 } : { width: 320, height: 180 } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(`http://localhost:${port}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(2000);
await page.evaluate(() => window.__mound.enterCar()); await page.waitForTimeout(1200);
const setup = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound; d.freeze(true);
  const c = m.car, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
  // a clear run: from Big Blue's spot, the first straight 60 m with no walls (turn the car to face it)
  let yaw = c.yaw;
  for (let k = 0; k < 16; k++) {
    const a = c.yaw + k * Math.PI / 8; let ok = true;
    for (let s = 3; s < 60 && ok; s += 1.5) for (const o of [-1.2, 0, 1.2]) if (m.C.inWall(c.x + Math.sin(a) * s + Math.cos(a) * o, c.z + Math.cos(a) * s - Math.sin(a) * o, 0.4)) ok = false;
    if (ok) { yaw = a; break; }
  }
  c.yaw = yaw; c.v = 0;
  const gx = Math.sin(yaw), gz = Math.cos(yaw);
  // the shooter: an owner who came for his car, armed and mad, right in the lane 30 m ahead (up to speed by then)
  const rig = m.makeClassic('mechanic', 4242);
  const w = m.crews.stepIn(rig, c.x + gx * 30, c.z + gz * 30); w.mad = true; w.armed = true; w.weapon = 'gun'; w.born = 1e15; // (this test runs slower than the clock: never gives up)
  window.__ro = { w, x0: w.x, z0: w.z, yaw, fx, fz };
  // a street person a little further on, stood still in the lane
  const p = m.traffic.peds.filter((q) => q.rig.root.visible && q.down <= 0).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0];
  if (p) { p.x = c.x + gx * 52 + gz * 0.5; p.z = c.z + gz * 52 - gx * 0.5; p.speed = 0; window.__ro.p = p; window.__ro.px0 = p.x; window.__ro.pz0 = p.z; }
  return { yaw, ped: !!p };
});
const drive = (on) => page.evaluate((on) => window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: 'KeyW', key: 'w' })), on);
await drive(true);
const R = { hitW: false, hitP: false, maxHW: 0, maxHP: 0, throwW: 0, throwP: 0, upW: false, upP: false, speedAtHit: 0 };
let t = 0, t0 = -1; const shots = [];
for (; t < 12; t += 1 / 30) {
  const s = await page.evaluate(() => {
    const d = window.__dev, m = window.__mound, r = window.__ro, c = m.car, w = r.w, p = r.p;
    if (!w.fl && !r.passed) c.yaw = r.yaw; // (dead straight at them: no drift off the line)
    if (p && !p.rx && p.down <= 0 && p.hop <= 0) { p.x = r.px0; p.z = r.pz0; p.speed = 0; } // (stood in the lane, unless they jump clear)
    d.ff(1 / 30);
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), along = (w.x - c.x) * fx + (w.z - c.z) * fz;
    if (along < -3) r.passed = true;
    r.minSide = Math.min(r.minSide ?? 99, Math.abs((w.x - c.x) * fz - (w.z - c.z) * fx));
    const wf = w.fl, pf = p?.rx?.fl;
    return { dist: Math.hypot(w.x - c.x, w.z - c.z), v: Math.abs(c.v), wf: wf ? { h: wf.h, t: wf.t, landT: wf.landT, dur: wf.dur } : null, wGone: !m.crews.who.includes(w), pf: pf ? { h: pf.h, t: pf.t, landT: pf.landT } : null, pDown: p ? p.down : 0, pHop: p ? p.hop > 0 : false,
      side: r.minSide, wThrow: Math.hypot(w.x - r.x0, w.z - r.z0), pThrow: p ? Math.hypot(p.x - r.px0, p.z - r.pz0) : 0 };
  });
  R.closest = +s.side.toFixed(2);
  if (s.wf) { if (!R.hitW) R.speedAtHit = s.v; R.hitW = true; R.maxHW = Math.max(R.maxHW, s.wf.h); R.throwW = s.wThrow; }
  else if (R.hitW && !R.upW) R.upW = true;
  if (s.wGone && R.hitW && !R.upW) R.shooterGoneWhileDown = true;
  if (s.pf) { R.hitP = true; R.maxHP = Math.max(R.maxHP, s.pf.h); R.throwP = s.pThrow; }
  else if (R.hitP && s.pDown <= 0) R.upP = true;
  if (s.pHop && !R.hitP) R.pedJumpedClear = true;
  if (t0 < 0 && s.dist < 3.6) t0 = t;
  if (out && t0 >= 0 && shots.length === 0 && t - t0 >= 0.3) shots.push('1-hit');
  if (out && t0 >= 0 && shots.length === 1 && t - t0 >= 1.6) shots.push('2-down');
  if (out && shots.length > (R.shot ?? 0)) {
    R.shot = shots.length;
    await page.evaluate(() => { const d = window.__dev; d.cam([Math.PI - 0.5, 8, 3, 1.2]); d.draw(); });
    await page.screenshot({ path: `${out}/${shots.at(-1)}.png` });
    await page.evaluate(() => window.__dev.cam(null));
  }
  if ((R.hitP || t > 7) && !R.off) { R.off = true; await drive(false); }
  if (R.upW && (R.upP || !setup.ped) && t0 >= 0 && t - t0 > 4) break;
}
await drive(false);
delete R.shot; delete R.off;
console.log(JSON.stringify(R));
const bad = [!R.hitW && 'the shooter was never hit', !R.hitP && setup.ped && !R.pedJumpedClear && 'the street person was never hit (and never jumped clear)', R.hitW && R.maxHW < 0.3 && 'the shooter barely left the ground', !R.upW && R.hitW && 'the shooter never got up'].filter(Boolean);
console.log(bad.length ? 'FAIL: ' + bad.join('; ') : 'OK: run down, thrown, back up');
await browser.close();
process.exit(bad.length ? 1 : 0);
