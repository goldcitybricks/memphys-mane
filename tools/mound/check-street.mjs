// Street details: litter lifted by a car's wind, a hydrant knocked off and gushing, a crate smashed, wet marks on a tree.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-street.mjs [shots-dir]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, dir = process.argv[2] || '/tmp/street';
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
await page.goto(`http://localhost:${port}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(2500);
const ok = (name, pass, info = '') => { console.log(`${pass ? 'PASS' : 'FAIL'} ${name} ${info}`); if (!pass) process.exitCode = 1; };
const key = (code, on) => page.evaluate(([c, o]) => window.dispatchEvent(new KeyboardEvent(o ? 'keydown' : 'keyup', { code: c, key: c })), [code, on]);

// 1. litter lies around Mane; a car going by fast lifts it
await page.evaluate(() => window.__dev.clock(14));
await page.waitForTimeout(800);
await page.screenshot({ path: `${dir}/1-litter-at-rest.png` });
const rest = await page.evaluate(() => window.__dev.litterFlying);
ok('litter lies still with nothing going by', rest >= 0 && rest < 5, `(flying ${rest})`);
await page.evaluate(() => window.__mound.enterCar()); await page.waitForTimeout(800);
// fixed steps: the car held at speed down Beale, counting what's in the air
const most = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound; d.freeze(true); let most = 0;
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w' }));
  d.ff(4, (t) => { if (t > 0.5) m.car.v = Math.max(m.car.v, 17); most = Math.max(most, d.litterFlying); });
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w' }));
  m.car.v = 0; d.ff(0.4); // stopped: the camera settles behind the car while the litter is still up
  return most;
});
await page.waitForTimeout(300);
await page.screenshot({ path: `${dir}/2-litter-in-car-wake.png` });
await page.evaluate(() => { window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w' })); window.__dev.cam(null); window.__dev.freeze(false); });
ok('a fast car lifts litter', most > 3, `(most in the air at once ${most})`);
await page.evaluate(() => window.__mound.exitCar()); await page.waitForTimeout(600);

// 2. a hydrant knocked off gushes
const h = await page.evaluate(() => { const P = window.__mound.P; return window.__dev.hydrants(P.x, P.z, 400).filter((q) => !q.hit)[0] ?? null; });
ok('hydrants stand on the sidewalks', !!h, h ? `(${h.x.toFixed(0)}, ${h.z.toFixed(0)})` : '');
if (h) {
  await page.evaluate(({ x, z }) => { const d = window.__dev; d.tp(x, z + 1.2); d.cam([2.4, 6, 2.6, 1.2]); }, h);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${dir}/3-hydrant-standing.png` });
  await page.evaluate(({ x, z }) => window.__dev.breakAt(x, z, 0.4), h);
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${dir}/4-hydrant-gushing.png` });
  const g = await page.evaluate(() => window.__dev.geysers);
  ok('knocked hydrant gushes', g > 0, `(geysers ${g})`);
}

// 2b. a stack of produce crates bursts into slats
const cr = await page.evaluate(() => window.__dev.furniture(600).filter((f) => f.kind === 'crate' && !f.hit)[0] ?? null);
ok('crates stand by the shops', !!cr);
if (cr) {
  await page.evaluate(({ x, z }) => { const d = window.__dev; d.tp(x - 1.5, z - 1.5); d.cam([2.4, 4.5, 2.2, 0.6]); }, cr);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${dir}/6-crates.png` });
  const before = await page.evaluate(() => window.__dev.canJunk);
  await page.evaluate(({ x, z }) => window.__dev.breakAt(x, z, 0.4), cr);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${dir}/7-crates-smashed.png` });
  const after = await page.evaluate(() => window.__dev.canJunk);
  ok('a smashed crate scatters slats', after > before, `(${before} -> ${after} pieces)`);
  await page.evaluate(() => window.__dev.cam(null));
}

// 3. a blaster on a tree trunk leaves a wet mark and knocks leaves loose
const t = await page.evaluate(() => { const P = window.__mound.P; return window.__dev.trees(P.x, P.z, 300).filter((q) => q.r > 0.2)[0] ?? null; });
ok('trees know their trunk size', !!t);
if (t) {
  await page.evaluate(({ x, z }) => { const d = window.__dev; d.tp(x - 1.7, z - 0.9); window.__mound.P.yaw = Math.PI / 2; d.cam([Math.PI + 0.9, 1.6, 1.5, 1.3]); }, t);
  await page.waitForTimeout(600);
  // a stream at chest height from 3 m off, then a splash charge
  await page.evaluate(({ x, z }) => { const d = window.__dev; d.freeze(true); for (let k = 0; k < 6; k++) { d.squirt(x - 3, 1.3 + k * 0.1, z + (k - 3) * 0.04, 1, 0.05, 0, 6); d.ff(0.25); } d.squirt(x - 3, 1.5, z, 1, 0.1, 0, 1, true); d.ff(1.2); d.freeze(false); }, t);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/5-tree-wet-marks.png` });
  const b = await page.evaluate(() => window.__dev.barks);
  ok('wet marks on the bark', b > 0, `(marks ${b})`);
}
ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
await browser.close();
