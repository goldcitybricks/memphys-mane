// A cold one: Mane cracks a can out of his machine, drinks, pops with a splash and gets his refill; then hands one
// to somebody knocked out cold, who props up, drinks and springs back up before the medics get there.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-coldone.mjs [shots-dir]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, dir = process.argv[2] || '/tmp/coldone';
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
await page.goto(`http://localhost:${port}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(2500);
const ok = (name, pass, info = '') => { console.log(`${pass ? 'PASS' : 'FAIL'} ${name} ${info}`); if (!pass) process.exitCode = 1; };
const shot = async (name) => { await page.waitForTimeout(250); await page.screenshot({ path: `${dir}/${name}.png` }); };
await page.evaluate(() => { window.__dev.clock(13); window.__dev.freeze(true); });

// 1. Mane drinks one: frames along the way, the refill only lands on the last gulp
const cam = (yaw, d = 3.2, h = 1.6) => page.evaluate(([y, d, h]) => window.__dev.cam([y, d, h, 0.8]), [yaw, d, h]);
await page.evaluate(() => { window.__mound.hyd = 30; });
const a0 = await page.evaluate(() => { const d = window.__dev; d.coldOne(); return d.sip; });
ok('no refill before the gulp', await page.evaluate(() => window.__mound.hyd) < 50);
ok('drinking starts', a0 === 0);
await cam(0.7, 2.4, 1.3);
const times = [[0.25, '1-crack'], [0.55, '2-gulp'], [0.84, '3-pop'], [0.92, '4-flex']];
let prev = 0;
for (const [t, name] of times) { await page.evaluate((s) => window.__dev.ff(s), t - prev); prev = t; await shot(name); }
await page.evaluate(() => window.__dev.ff(0.4));
ok('hydration full after the drink', await page.evaluate(() => window.__mound.hyd) > 99);
ok('drink over in about a second', await page.evaluate(() => window.__dev.sip) === -1);

// 2. give one to somebody knocked out cold
const b = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound; const p = d.knock(); if (!p) return null; d.knockOut(p); window.__out = p;
  d.ff(5);
  const ux = p.x - m.P.x, uz = p.z - m.P.z, l = Math.hypot(ux, uz) || 1; m.P.x = p.x - ux / l * 1.3; m.P.z = p.z - uz / l * 1.3;
  d.ff(0.05);
  return { gave: d.giveOne(), down: p.down };
});
ok('GIVE A COLD ONE starts the hand-over', b && b.gave, JSON.stringify(b));
await page.evaluate(() => { const m = window.__mound, p = window.__out; window.__dev.cam([Math.PI / 2, 2.6, 1.5, 0.5]); m.P.yaw = Math.atan2(p.x - m.P.x, p.z - m.P.z); });
prev = 0;
for (const [t, name] of [[0.2, '5-hand-over'], [0.8, '6-they-drink'], [1.22, '7-spring-up']]) { await page.evaluate((s) => window.__dev.ff(s), t - prev); prev = t; await shot(name); }
const c = await page.evaluate(() => { const d = window.__dev; d.ff(1); const p = window.__out; return { cold: d.outCold.length, down: p.down, sip: d.sip }; });
ok('they are back up and the call is off', c.cold === 0 && c.down <= 0 && c.sip === -1, JSON.stringify(c));
ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
await browser.close();
