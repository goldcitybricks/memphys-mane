// Water on the street: a pool spreads under someone knocked out and grows while you soak them; Mane walking through
// it leaves wet footprints that fade; a car rolling through it leaves damp tire tracks.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-wet.mjs [shots-dir]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, dir = process.argv[2] || '/tmp/wet';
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

// 1. knock somebody down next to Mane: a pool spreads under them, and soaking them makes it bigger
const r = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound; d.freeze(true);
  const p = m.traffic.peds.filter((q) => q.rig.root.visible && q.down <= 0).sort((a, b) => Math.hypot(a.x - m.P.x, a.z - m.P.z) - Math.hypot(b.x - m.P.x, b.z - m.P.z))[0];
  if (!p) return null;
  d.tp(p.x - 2.5, p.z); m.traffic.knock(p, p.x - 1, p.z);
  d.ff(0.8); const x = p.x, z = p.z, a = d.poolOf(p);
  // keep soaking them while they're down
  for (let k = 0; k < 8; k++) { if (p.down > 0) m.soak(p); d.ff(0.25); }
  d.ff(2); const b = d.poolOf(p);
  window.__ped = p;
  return { a, b, x, z };
});
ok('a pool spreads under someone knocked down', r && r.a > 0.1, r ? `(radius ${r.a.toFixed(2)} m)` : '(no ped)');
ok('soaking them makes the pool bigger', r && r.b > r.a + 0.15, r ? `(${r.a.toFixed(2)} -> ${r.b.toFixed(2)} m)` : '');
await page.evaluate(() => { window.__dev.cam([0.6, 4.5, 3.2, 0.3]); window.__dev.freeze(false); });
await page.waitForTimeout(700);
await page.screenshot({ path: `${dir}/1-pool-under-downed.png` });
await page.evaluate(() => { window.__dev.freeze(true); window.__dev.cam(null); });

// 2. Mane walks through it: wet footprints, fainter every step
const f = await page.evaluate(({ x, z }) => {
  const d = window.__dev, m = window.__mound; const p0 = d.wetness.prints;
  window.__s0 = [x - 1.5, z + 0.6]; d.tp(x - 1.5, z + 0.6); m.P.yaw = Math.PI / 2; m.setCam(-Math.PI / 2, 0.3);
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w' }));
  d.ff(1.5);
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w' }));
  d.ff(0.3);
  return { end: [m.P.x - x, m.P.z - z], prints: d.wetness.prints - p0, feet: d.wetness.feet, moved: Math.hypot(m.P.x - (x - 1.5), m.P.z - (z + 0.6)) };
}, r ?? { x: 0, z: 0 });
ok('wet footprints after stepping in the pool', f.prints >= 4, `(${f.prints} prints over ${f.moved.toFixed(1)} m, feet now ${f.feet})`);
ok('the prints run out (fading)', f.feet < 10);
await page.evaluate(() => { const P = window.__mound.P; P.yaw = Math.atan2(P.x - window.__s0[0], P.z - window.__s0[1]); window.__dev.cam([Math.PI, 2.5, 8, 0]); window.__dev.freeze(false); });
await page.waitForTimeout(700);
await page.screenshot({ path: `${dir}/2-wet-footprints.png` });
await page.evaluate(() => { window.__dev.freeze(true); window.__dev.cam(null); });

// 3. a car through a pool: damp tire tracks
const t = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound; m.enterCar(); d.ff(0.5);
  const c = m.car, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
  d.pool(c.x + fx * 6, c.z + fz * 6, 1.6); d.ff(4);
  const p0 = d.wetness.prints;
  d.ff(1.6, () => { c.v = 8; });
  c.v = 0; d.ff(0.5);
  return d.wetness.prints - p0;
});
ok('a car through a pool leaves damp tracks', t >= 6, `(${t} stripes)`);
await page.evaluate(() => { window.__dev.cam([2.8, 7, 4.5, 0]); window.__dev.freeze(false); });
await page.waitForTimeout(700);
await page.screenshot({ path: `${dir}/3-tire-tracks.png` });
ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
await browser.close();
