// Car damage: the hood, trunk lid and driver's door spring open and rattle, then tear off; a pressure stream pops a
// traffic car's tire and spins it out; water through a windshield and the driver slumps on the horn or falls out.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-carparts.mjs [shots-dir]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, dir = process.argv[2] || '/tmp/carparts';
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
await page.goto(`http://localhost:${port}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(2500);
const ok = (name, pass, info = '') => { console.log(`${pass ? 'PASS' : 'FAIL'} ${name} ${info}`); if (!pass) process.exitCode = 1; };
await page.evaluate(() => window.__dev.clock(13));

// 1. Big Blue's panels: two hard ones at each end spring them, more tear them off
await page.evaluate(() => window.__mound.enterCar()); await page.waitForTimeout(600);
const a = await page.evaluate(() => { const d = window.__dev; for (const e of ['front', 'back', 'side']) { d.crash(e, 0.75); d.crash(e, 0.75); } return d.crash('front', 0.05); });
ok('panels spring open after a couple of hits', a.every((p) => p === 'ajar'), `(${a.join(', ')})`);
await page.evaluate(() => window.__dev.ff(0.5));
await page.evaluate(() => window.__dev.cam([2.3, 7, 3, 0.6])); await page.waitForTimeout(700);
await page.screenshot({ path: `${dir}/1-hood-trunk-door-ajar.png` });
const b = await page.evaluate(() => { const d = window.__dev; d.crash('front', 1); d.crash('back', 1.1); return d.crash('side', 1.2); });
ok('more hits tear them off', b.every((p) => p === 'gone'), `(${b.join(', ')})`);
await page.evaluate(() => { window.__dev.freeze(true); window.__dev.ff(0.35); window.__dev.freeze(false); }); await page.waitForTimeout(500);
await page.screenshot({ path: `${dir}/2-parts-flying.png` });
const c = await page.evaluate(() => { const d = window.__dev; d.fix(); return d.crash('front', 0.1); });
ok('the body shop puts them back', c.every((p) => p === '-'), `(${c.join(', ')})`);
await page.evaluate(() => { window.__dev.cam(null); window.__mound.exitCar(); }); await page.waitForTimeout(500);

// 2. a tire popped on a moving traffic car: it spins out
const t = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, P = m.P; d.freeze(true);
  const cars = m.traffic.cars.filter((c) => c.speed > 4 && !c.kick && !c.model.root.userData.riderRig && Math.hypot(c.x - P.x, c.z - P.z) < 150).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z));
  const c = cars[0]; if (!c) return null;
  const y0 = c.yaw; d.tp(c.x - 8, c.z - 8);
  d.shotAt(c, 'tire'); const sp = d.carShots.spinning;
  d.ff(0.8); const turned = Math.abs(c.yaw - y0);
  window.__popped = c;
  return { sp, turned };
});
ok('a popped tire spins the car out', t && t.sp > 0 && t.turned > 0.5, t ? `(spinning ${t.sp}, turned ${t.turned.toFixed(2)} rad)` : '(no moving car)');
await page.evaluate(() => { const c = window.__popped; window.__mound.P.x = c.x - 6; window.__mound.P.z = c.z - 6; window.__dev.cam([0.8, 9, 5, 0]); window.__dev.freeze(false); });
await page.waitForTimeout(700);
await page.screenshot({ path: `${dir}/3-tire-popped-spin.png` });
await page.evaluate(() => window.__dev.cam(null));

// 3. windshields: soak through the glass on a few cars; drivers slump on the horn or fall out
const g = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, P = m.P; d.freeze(true);
  const cars = m.traffic.cars.filter((c) => !c.model.root.userData.riderRig && !c.kick && c !== window.__popped).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)).slice(0, 6);
  const out = [];
  for (const c of cars) { const st = d.shotAt(c, 'glass'); out.push(st?.broke ? (st.horn > 0 ? 'horn' : 'out') : 'intact'); }
  d.ff(1);
  return { out, shots: d.carShots };
});
ok('the windshield gives and the driver reacts', g.out.length && g.out.every((o) => o !== 'intact'), `(${g.out.join(', ')}; on the horn ${g.shots.honking}, fell out ${g.shots.fallen})`);
await page.evaluate(() => { window.__dev.freeze(false); }); await page.waitForTimeout(600);
const f = await page.evaluate(() => { const d = window.__dev; return d.carShots.fallen; });
if (f) {
  await page.evaluate(() => { window.__dev.cam([2.4, 5, 3.2, 0.3]); }); await page.waitForTimeout(300);
}
await page.screenshot({ path: `${dir}/4-windshield.png` });
ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
await browser.close();
