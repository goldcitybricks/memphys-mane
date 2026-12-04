// Police on your bumper in a chase: you in a car parked (carstop), driving (drive) or stop-and-go (stopgo). Counts the
// pulsing: speed swinging up and down, speed knocked out by your car, overlapping your car, your car knocked back.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-chase.mjs [carstop|drive|stopgo]
import { createRequire } from 'node:module';
const { chromium } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, scen = process.argv[2] || 'drive';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
await page.goto(`http://localhost:${port}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(2000);
await page.evaluate(() => window.__mound.enterCar()); await page.waitForTimeout(1200);
const r = await page.evaluate((scen) => {
  const d = window.__dev, m = window.__mound; d.freeze(true); d.heat(4);
  const st = new Map(); const R = { close: 0, pulses: 0, knocks: 0, overlap: 0, carKnocks: 0 };
  let lastCarV = 0, key = false;
  const setKey = (on) => { if (on === key) return; key = on; window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: 'KeyW', key: 'w' })); };
  d.ff(60, (t) => {
    if (d.stars() < 3) d.heat(3);
    if (scen === 'drive') setKey(t > 3); else if (scen === 'stopgo') setKey(t > 3 && Math.floor(t / 2.5) % 2 === 0); else setKey(false);
    const c = m.car;
    const touching = d.heatU.units.some((u) => Math.hypot(u.x - c.x, u.z - c.z) < 6);
    if (key && touching && lastCarV - Math.abs(c.v) > 1.5) R.carKnocks++;
    lastCarV = Math.abs(c.v);
    for (const u of d.heatU.units) {
      if (u.parked) continue;
      const dd = Math.hypot(u.x - c.x, u.z - c.z), s = st.get(u) ?? {}; st.set(u, s);
      if (dd < 12) {
        R.close++;
        const a = u.v - (s.v ?? u.v);
        if (Math.abs(a) > 0.15) { if (s.sg && Math.sign(a) !== s.sg) R.pulses++; s.sg = Math.sign(a); }
        if ((s.v ?? 0) > 1 && u.v < s.v * 0.6) R.knocks++;
        // the unit's box against your car's (both about car-sized): overlapping
        const fx = Math.sin(u.yaw), fz = Math.cos(u.yaw), dx = c.x - u.x, dz = c.z - u.z;
        if (Math.abs(dx * fx + dz * fz) < u.model.length / 2 + 1.6 && Math.abs(dx * fz - dz * fx) < u.model.width / 2 + 0.6) R.overlap++;
      }
      s.v = u.v;
    }
  });
  setKey(false);
  return R;
}, scen);
console.log(`${scen.padEnd(7)} unit-steps on your bumper (<12 m) ${r.close}: speed pulses ${r.pulses}, speed knocked >40% ${r.knocks}, overlapping your car ${r.overlap}; your car knocked back ${r.carKnocks}`);
await browser.close();
