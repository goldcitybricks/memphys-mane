// Jacked right back (main.ts comeBack/backStep): a driver Mane hauled out comes back for the ride. Three runs, every
// driver forced to come back (?dev backOdds 1) and none to fight on foot:
//   sit   Mane sits still: they get the door, haul him out (he's down on the pavement), drive off, and the car is gone
//   floor Mane floors it once they've got the door: they're shaken off, he keeps the ride
//   go    Mane drives off right away: he keeps the ride (they give up, or are shaken off if traffic held him up)
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-jackback.mjs [shots-dir]
import { createRequire } from 'node:module';
const { chromium } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, shots = process.argv[2];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: shots ? 960 : 320, height: shots ? 540 : 180 } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.goto(`http://localhost:${port}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(2500);
await page.evaluate(() => { const d = window.__dev, m = window.__mound; d.freeze(true); m.backOdds(1); m.crews.jacked = () => false; d.setTime?.(12); });
let fails = 0;
const run = (scen) => page.evaluate((scen) => {
  const d = window.__dev, m = window.__mound;
  if (m.bust?.on) d.ff(12);
  m.heat.clear(); if (m.cur) m.exitCar();
  d.ff(2.5);
  const key = (on) => window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: 'KeyW', key: 'w' }));
  // a car near Mane (not a bike or an AetherCar), and Mane at its driver's door
  const cars = m.traffic.cars.filter((c) => !['moto', 'scooter', 'bike', 'aether'].includes(c.model.style.kind) && !c.spill).sort((a, b) => Math.hypot(a.x - m.P.x, a.z - m.P.z) - Math.hypot(b.x - m.P.x, b.z - m.P.z));
  const c = cars[0]; if (!c) return { err: 'no car' };
  m.P.x = c.x + Math.cos(c.yaw) * 2.2; m.P.z = c.z - Math.sin(c.yaw) * 2.2;
  m.takeRide(c);
  const R = { scen, sts: [], yankT: 0, wasDown: false, gone: false, inCarEnd: false, nan: false, fleeM: 0, backEnd: null, vMax: 0, vGrab: -1 };
  let v = null, x0 = 0, z0 = 0, pressed = false;
  d.ff(1.3);
  v = m.cur; if (!v) return { err: 'not in the car after the jack' };
  if (scen === 'go') { key(true); pressed = true; }
  d.ff(10, (t) => {
    m.heat.clear();
    const b = m.back, st = b ? b.st : '-';
    if (R.sts[R.sts.length - 1] !== st) R.sts.push(st);
    if (st === 'yank') { R.yankT = Math.max(R.yankT, b.t); if (R.vGrab < 0) R.vGrab = +Math.abs(v.v).toFixed(1); }
    if (m.cur === v) R.vMax = Math.max(R.vMax, +Math.abs(v.v).toFixed(1));
    if (scen === 'floor' && st === 'yank' && b.t > 0.5 && !pressed) { key(true); pressed = true; }
    if (scen === 'go' && pressed && t > 2.5) { key(false); pressed = false; }
    if (m.downT > 0) R.wasDown = true;
    if (st === 'flee' && !x0) { x0 = v.x; z0 = v.z; }
    if (st === 'flee') R.fleeM = Math.hypot(v.x - x0, v.z - z0);
    if (![m.P.x, m.P.z, v.x, v.z, v.yaw].every(Number.isFinite)) R.nan = true;
  });
  if (pressed) key(false);
  d.ff(10);
  R.gone = !m.vehicles.includes(v); R.inCarEnd = m.cur === v; R.backEnd = m.back ? m.back.st : null;
  return R;
}, scen);
for (const scen of (process.env.SCEN || 'sit,floor,go').split(',')) {
  const r = await run(scen);
  const ok = r.err ? false : scen === 'sit' ? r.sts.includes('flee') && r.wasDown && r.gone && r.fleeM > 30 && !r.nan
    : scen === 'floor' ? r.sts.includes('yank') && !r.sts.includes('flee') && r.inCarEnd && !r.nan
    : !r.sts.includes('flee') && r.inCarEnd && !r.nan && r.backEnd === null;
  if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${scen.padEnd(5)} ${JSON.stringify(r)}`);
}
if (shots) {
  // pictures: the grab, and the getaway
  const snap = async (name, cond) => {
    const hit = await page.evaluate((cond) => { const f = new Function(`return ${cond}`); const tr = []; for (let i = 0; i < 900; i++) { if (f()) return true; const b = window.__mound.back, k = `${b?.st}/${!!window.__mound.cur}`; if (tr[tr.length - 1] !== k) tr.push(k); window.__dev.ff(1 / 60); } return tr.join(' '); }, cond);
    if (hit !== true) console.log(`no shot ${name}: ${hit} ${await page.evaluate(() => JSON.stringify({ bust: window.__mound.bust?.on, down: window.__mound.downT, st: window.__mound.back?.st, t: window.__mound.back?.t, cur: !!window.__mound.cur }))}`);
    await page.waitForTimeout(400); await page.screenshot({ path: `${shots}/${name}.png` });
  };
  console.log('shot setup', await page.evaluate(() => { const d = window.__dev, m = window.__mound; if (m.bust?.on) d.ff(12); m.heat.clear(); if (m.cur) m.exitCar(); d.ff(1);
    const c = m.traffic.cars.filter((c) => !['moto', 'scooter', 'bike', 'aether'].includes(c.model.style.kind)).sort((a, b) => Math.hypot(a.x - m.P.x, a.z - m.P.z) - Math.hypot(b.x - m.P.x, b.z - m.P.z))[0];
    m.P.x = c.x + Math.cos(c.yaw) * 2.2; m.P.z = c.z - Math.sin(c.yaw) * 2.2; m.takeRide(c); const j = !!m.jack; d.ff(1.3); return { j, down: m.downT, cur: !!m.cur, kind: c.model.style.kind, back: m.back && m.back.st, bust: m.bust?.on }; }));
  await snap('1-comes-back', "window.__mound.back?.st === 'up' && window.__mound.back.t > 0.45");
  await snap('2-grabs-door', "window.__mound.back?.st === 'yank' && window.__mound.back.t > 0.9");
  await snap('3-mane-out', "window.__mound.back?.st === 'flee' && window.__mound.back.t > 0.4");
  await snap('4-speeds-off', "window.__mound.back?.st === 'flee' && window.__mound.back.t > 2.2");
}
await browser.close();
process.exit(fails ? 1 : 0);
